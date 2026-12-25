"use client";

/**
 * What somebody is typing, kept safe.
 *
 * The words are written down on the phone at every key press, so a reload, a
 * locked screen or a lost connection costs nothing. And when the clock runs
 * out on a half-finished masterpiece, it is handed in as it is: a second and a
 * half before the deadline by the server's clock, and once more just before
 * the end if the first try didn't get through. Nothing typed, nothing sent.
 * Answers that are put together from a few taps are handed in the same way.
 *
 * Each seat has one slot per room, stamped with the step it belongs to, so the
 * next question always starts empty and nothing piles up.
 */

import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { readRaw, useStoredRaw, writeRaw } from "@/client/storage";
import type { RoomHandle, SendResult } from "@/client/useRoom";
import type { ClientView } from "@/game/types";

interface Draft {
  /** Which game and which step this was written for. */
  step: string;
  text: string;
  at: number;
  /** The clock ran out and we handed it in. */
  took?: true;
}

const PREFIX = "ti:draft:";
/** Longer than any show. */
const KEEP_MS = 4 * 60 * 60 * 1000;
/** How long before the deadline we hand it in, and when we try again. */
const HAND_IN_MS = [1500, 600];
/** A phone that goes dark this close to the end isn't coming back in time. */
const LAST_LOOK_MS = 10_000;
/** The next question has to be there within this time to say so as well. */
const NOTE_MS = 8000;

const slotOf = (view: ClientView) => `${PREFIX}${view.code}:${view.me.id ?? ""}`;
const stepOf = (view: ClientView) => `${view.gameNo}:${view.seq}`;

function parse(raw: string | null | undefined): Draft | null {
  if (!raw) return null;
  try {
    const d = JSON.parse(raw) as Partial<Draft>;
    if (typeof d.step !== "string" || typeof d.text !== "string" || typeof d.at !== "number") return null;
    return d as Draft;
  } catch {
    return null;
  }
}

/** Throws out what was left behind in rooms that are long over. */
function sweep(keep: string): void {
  try {
    const old: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (!key?.startsWith(PREFIX) || key === keep) continue;
      const draft = parse(readRaw(key));
      if (!draft || Date.now() - draft.at > KEEP_MS) old.push(key);
    }
    for (const key of old) writeRaw(key, null);
  } catch {
    // No storage, nothing to sweep.
  }
}

/** Calls `handIn` just before the clock runs out, and when the phone goes dark close to the end. */
function useLastCall(room: RoomHandle, view: ClientView, handIn: () => void): void {
  const { serverNow, online } = room;
  // Null while the host has paused the clock, and moved along when they add time.
  const deadline = view.pausedLeft === null ? view.deadline : null;
  const now = useEffectEvent(handIn);
  useEffect(() => {
    if (deadline === null) return;
    const left = deadline - serverNow();
    const timers = HAND_IN_MS.map((early) => setTimeout(() => now(), Math.max(0, left - early)));
    const onHide = () => {
      if (document.visibilityState === "hidden" && deadline - serverNow() < LAST_LOOK_MS) now();
    };
    document.addEventListener("visibilitychange", onHide);
    return () => {
      timers.forEach(clearTimeout);
      document.removeEventListener("visibilitychange", onHide);
    };
    // Back online: if the time is nearly up, the timers above fire at once.
  }, [deadline, serverNow, online]);
}

export interface DraftHandle {
  text: string;
  setText: (text: string) => void;
  /** Forgets it. Call once the answer is in. */
  clear: () => void;
}

/**
 * `submit` hands the (trimmed) text in and says what the server made of it.
 * `ready` is whether the server would take it: the same test the send button
 * uses, so that running out of time never sends what a tap could not.
 */
export function useDraft({
  room,
  view,
  busy,
  ready = () => true,
  submit,
}: {
  room: RoomHandle;
  view: ClientView;
  busy: boolean;
  ready?: (text: string) => boolean;
  submit: (text: string) => Promise<SendResult>;
}): DraftHandle {
  const slot = slotOf(view);
  const step = stepOf(view);
  const raw = useStoredRaw(slot);
  const draft = useMemo(() => parse(raw), [raw]);
  const text = draft?.step === step ? draft.text : "";

  const setText = useCallback((next: string) => writeRaw(slot, next ? JSON.stringify({ step, text: next, at: Date.now() } satisfies Draft) : null), [slot, step]);
  const clear = useCallback(() => writeRaw(slot, null), [slot]);

  useEffect(() => sweep(slot), [slot]);

  // What the server has already turned down. Asking again won't change its mind.
  const refused = useRef<string | null>(null);

  useLastCall(room, view, async () => {
    const typed = text.trim();
    if (!typed || busy || draft?.took || typed === refused.current || !ready(typed)) return;
    const res = await submit(typed);
    if (res.ok) {
      // Unchanged means that a thumb was quicker after all.
      writeRaw(slot, !res.changed ? null : JSON.stringify({ step, text: typed, at: Date.now(), took: true } satisfies Draft));
    } else if (res.code !== "offline") {
      refused.current = typed;
    }
  });

  return { text, setText, clear };
}

/**
 * The same for an answer of a few taps and a button: once every part of it is
 * chosen (`ready`), running out of time presses the button. A phone on which
 * nothing was chosen still says nothing.
 */
export function useHandIn({ room, view, busy, ready, submit }: { room: RoomHandle; view: ClientView; busy: boolean; ready: boolean; submit: () => Promise<SendResult> }): void {
  const slot = slotOf(view);
  const step = stepOf(view);
  const settled = useRef(false);
  useLastCall(room, view, async () => {
    if (!ready || busy || settled.current) return;
    const res = await submit();
    settled.current = res.ok || res.code !== "offline";
    if (res.ok && res.changed) writeRaw(slot, JSON.stringify({ step, text: "", at: Date.now(), took: true } satisfies Draft));
  });
}

/**
 * "took" when this phone's answer was handed in by the clock rather than by a
 * thumb: for the rest of that step, and all through the next one if that came
 * right after. "lost" all through the next step when something was still being
 * written and never got in, because the phone was asleep. It never goes away
 * by itself, because everything below it would jump, and some of that can only
 * be tapped once.
 *
 * Screens are mounted anew for every step, which is when "right after" is decided.
 */
export function useTook(view: ClientView): "took" | "lost" | null {
  const slot = slotOf(view);
  const draft = parse(useStoredRaw(slot));
  const [before] = useState(() => {
    const was = parse(readRaw(slot));
    if (was?.took) return Date.now() - was.at < NOTE_MS ? "took" : null;
    return was?.text.trim() && was.step === `${view.gameNo}:${view.seq - 1}` ? "lost" : null;
  });
  if (draft?.took) return before === "took" || draft.step === stepOf(view) ? "took" : null;
  return before === "lost" ? "lost" : null;
}
