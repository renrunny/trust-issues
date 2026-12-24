"use client";

/** Things a phone has to survive: bad reception, the lock screen, a thrown-away tab, and a careless swipe back. */

import { useEffect, useEffectEvent, useState, type RefObject } from "react";

/* ------------------------------------------------------------------ */
/* Reconnecting                                                        */
/* ------------------------------------------------------------------ */

const GRACE_MS = 1500;

/**
 * True once the connection has really been gone for a moment while somebody was
 * looking. A phone that has just been unlocked, or missed a beat in a lift,
 * sorts itself out before anyone needs to hear about it.
 */
export function useTrouble(online: boolean): boolean {
  const [trouble, setTrouble] = useState(false);
  useEffect(() => {
    if (online) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const wait = () => {
      clearTimeout(timer);
      if (!document.hidden) timer = setTimeout(() => setTrouble(true), GRACE_MS);
    };
    const look = () => {
      setTrouble(false);
      wait();
    };
    wait();
    document.addEventListener("visibilitychange", look);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", look);
      setTrouble(false);
    };
  }, [online]);
  return trouble;
}

/* ------------------------------------------------------------------ */
/* Half-written answers                                                */
/* ------------------------------------------------------------------ */

type Field = HTMLInputElement | HTMLTextAreaElement;

const fieldsIn = (root: HTMLElement | null) => [...(root?.querySelectorAll<Field>("textarea, input:not([type]), input[type=text]") ?? [])];

/** Types into a field the way a person would, so that the screen it belongs to hears about it. */
function fill(field: Field, value: string): void {
  const proto = field instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, "value")?.set?.call(field, value);
  field.dispatchEvent(new Event("input", { bubbles: true }));
  // Whoever taps back into it goes on where they stopped.
  field.setSelectionRange(value.length, value.length);
}

/**
 * Phones throw a page away when they need the memory, usually while its owner
 * is reading a message halfway through writing something. This keeps what was
 * typed in the current step, in this tab only, and puts it back.
 */
export function useDrafts(root: RefObject<HTMLElement | null>, seat: string, step: string): void {
  const slot = `ti:draft:${seat}`;
  const read = useEffectEvent((): Record<string, string> => {
    try {
      const kept = JSON.parse(sessionStorage.getItem(slot) ?? "null") as { step: string; text: Record<string, string> } | null;
      return kept?.step === step ? kept.text : {};
    } catch {
      return {};
    }
  });
  const keep = useEffectEvent((text: Record<string, string>) => {
    try {
      if (Object.keys(text).length) sessionStorage.setItem(slot, JSON.stringify({ step, text }));
      else sessionStorage.removeItem(slot);
    } catch {
      // No room, or not allowed. Then it is only as safe as it always was.
    }
  });

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const kept = read();
    fieldsIn(el).forEach((field, i) => {
      if (kept[i] && !field.value && !field.disabled) fill(field, kept[i]);
    });
    const onInput = () => keep(Object.fromEntries(fieldsIn(el).flatMap((field, i) => (field.value ? [[i, field.value]] : []))));
    el.addEventListener("input", onInput);
    return () => el.removeEventListener("input", onInput);
  }, [root, slot, step]);
}

/* ------------------------------------------------------------------ */
/* Swiping back                                                        */
/* ------------------------------------------------------------------ */

const REARM_MS = 4000;

/**
 * A thumb that swipes in from the edge goes "back", out of the game. The first
 * time only says so; going back again soon after really leaves. The seat is
 * kept either way.
 */
export function useBackGuard(): boolean {
  const [warned, setWarned] = useState(false);
  useEffect(() => {
    let resting: ReturnType<typeof setTimeout> | undefined;
    const guarded = () => (window.history.state as { tiGuard?: boolean } | null)?.tiGuard === true;
    // Browsers skip history entries that nobody tapped for, so this waits for a tap.
    const arm = () => {
      if (!resting && !guarded()) window.history.pushState({ ...window.history.state, tiGuard: true }, "");
    };
    const onPop = () => {
      if (guarded()) return;
      setWarned(true);
      clearTimeout(resting);
      resting = setTimeout(() => {
        resting = undefined;
        setWarned(false);
      }, REARM_MS);
    };
    window.addEventListener("click", arm);
    window.addEventListener("popstate", onPop);
    return () => {
      clearTimeout(resting);
      window.removeEventListener("click", arm);
      window.removeEventListener("popstate", onPop);
    };
  }, []);
  return warned;
}
