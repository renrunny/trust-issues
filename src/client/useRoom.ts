"use client";

/**
 * Trust Issues' own hold on the room: its view, its actions and its clock.
 *
 * The connection itself belongs to the hub (src/hub/client/useHub.ts). This
 * adds what only the show needs: the step number stamped on every action, and
 * a clock that waits for Polly to finish a sentence.
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import { isInputStep } from "@/game/pacing";
import type { Action, ClientView } from "@/game/types";
import { FUSE_ASK_MS, type Hub, type RoomPhase, type SendResult } from "@/hub/client/useHub";

export type { RoomPhase, SendResult };

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
/** An action without its step number; the hook stamps the current one on. */
export type Outgoing = DistributiveOmit<Action, "seq">;

export interface RoomHandle {
  view: ClientView | null;
  phase: RoomPhase;
  /** False while requests are failing; screens show a "reconnecting" hint. */
  online: boolean;
  /** True while live pings are connected and arriving (otherwise the screen is polling quickly). */
  live: boolean;
  /** The public address players should use, when the server knows it. */
  site: string | null;
  send: (action: Outgoing) => Promise<SendResult>;
  /** The server's clock, as best this device can tell. Use for countdowns. */
  serverNow: () => number;
  refresh: () => void;
}

const NEEDS_SEQ = new Set<string>([
  "next",
  "skip",
  "extend",
  "pause",
  "resume",
  "tick",
  "prophecy",
  "lie",
  "pick",
  "like",
  "ratVote",
  "read",
  "trust",
  "answer",
  "dilemma",
  "borrow",
  "memo",
  "memoVote",
  "joke",
  "faceVote",
  "faceGuess",
  "door",
  "sort",
  "gotit",
  "throw",
  "hide",
  "seek",
  "pitch",
  "take",
  "swear",
  "call",
]);

/**
 * How long the TV may hold a moment past its clock while the host finishes a
 * sentence. Must stay under the server's idea of "the TV was away" (see the
 * tick action in game/engine.ts), or the moment would be played again.
 */
const MAX_HOLD_MS = 3500;
/** After zero, an answer that was tapped just in time gets this long to arrive before the TV ends the step. */
const LATE_POST_MS = 600;

/**
 * The show, seen through the hub's connection.
 *
 * `talking` is asked before a watched moment is turned over: while it returns
 * true, the TV waits a little rather than cutting the host off.
 */
export function useShowRoom(hub: Hub, talking?: () => boolean): RoomHandle {
  const { show: view, session, phase, online, live, site, send: sendRaw, serverNow, peek, refresh } = hub;

  const send = useCallback(
    async (action: Outgoing): Promise<SendResult> => {
      const current = peek()?.view;
      if (!current) return { ok: false, code: "forbidden", message: "You're not in this room yet." };
      const full = (NEEDS_SEQ.has(action.type) ? { ...action, seq: current.seq } : action) as Action;
      return sendRaw({ action: full });
    },
    [sendRaw, peek],
  );

  // When the clock runs out, tell the server. Whoever gets there first wins;
  // the server checks the time itself and ignores everyone else. Moments that
  // are only watched are turned over by the TV alone, so phones leave them be.
  const seq = view?.seq;
  const deadline = view?.deadline;
  const isHost = session?.who === "host";
  const asking = view !== null && isInputStep(view);
  const mayTick = session !== null && (isHost || asking);
  useEffect(() => {
    if (!mayTick || seq === undefined || deadline === null || deadline === undefined) return;
    // The TV asks first; phones follow a moment later in case the TV is asleep.
    const jitter = (asking ? LATE_POST_MS : 0) + (isHost ? 0 : 400 + Math.random() * 1200);
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;
    const arm = (delay: number) => {
      timer = setTimeout(
        () => {
          if (stopped) return;
          const current = peek()?.view;
          if (!current || current.seq !== seq || current.deadline === null) return;
          const left = current.deadline - serverNow();
          if (left > 0) {
            arm(left + jitter);
            return;
          }
          if (left > -MAX_HOLD_MS && !isInputStep(current) && talking?.()) {
            arm(200);
            return;
          }
          void send({ type: "tick" }).then(() => {
            if (!stopped) arm(2000 + Math.random() * 1500);
          });
        },
        Math.max(0, delay),
      );
    };
    arm(deadline - serverNow() + jitter);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [seq, deadline, isHost, asking, mayTick, send, serverNow, peek, talking]);

  const fuse = view?.fuse === true && view.pausedLeft === null;
  useEffect(() => {
    if (!mayTick || !fuse) return;
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;
    const ask = () => {
      timer = setTimeout(
        () => {
          void send({ type: "tick" }).then(() => {
            if (!stopped) ask();
          });
        },
        isHost ? FUSE_ASK_MS.host : FUSE_ASK_MS.phone + Math.random() * 1500,
      );
    };
    ask();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [fuse, seq, isHost, mayTick, send]);

  return useMemo(() => ({ view, phase, online, live, site, send, serverNow, refresh }), [view, phase, online, live, site, send, serverNow, refresh]);
}

/* ------------------------------------------------------------------ */

export interface Countdown {
  /** Whole seconds left, rounded up. Null when the step is untimed. */
  seconds: number | null;
  /** Milliseconds left. Null when the step is untimed. */
  ms: number | null;
  paused: boolean;
}

/** Ticks a few times a second while a clock is running. */
export function useCountdown(room: RoomHandle): Countdown {
  const { view, serverNow } = room;
  const deadline = view?.deadline ?? null;
  const pausedLeft = view?.pausedLeft ?? null;
  const [ms, setMs] = useState<number | null>(null);

  useEffect(() => {
    if (deadline === null) return;
    const update = () => setMs(Math.max(0, deadline - serverNow()));
    const first = setTimeout(update, 0);
    const timer = setInterval(update, 200);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [deadline, serverNow]);

  if (pausedLeft !== null) return { seconds: Math.ceil(pausedLeft / 1000), ms: pausedLeft, paused: true };
  if (deadline === null || ms === null) return { seconds: null, ms: null, paused: false };
  return { seconds: Math.ceil(ms / 1000), ms, paused: false };
}
