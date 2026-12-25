"use client";

/** Keeping a phone behind the TV: what may be shown now, and what has to wait until the TV has shown it. */

import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { RoomHandle } from "@/client/useRoom";
import { stepSeconds } from "@/game/pacing";
import type { ClientView } from "@/game/types";

/**
 * How much later than a phone the TV may hear about a new moment, in seconds.
 * Without live pings every screen asks for news now and then, so by the time
 * the TV has asked, a phone may have known for a while.
 */
const BEHIND = { live: 0.5, asking: 1.9 } as const;

/** Once a clock is over by this much, the TV has missed the moment, and gets a new one for it as soon as it is back (see the tick action in game/engine.ts). */
const MISSED_S = 6;

/** How long the moment on the TV has been going, in seconds. Known only while a clock is running: without one, it starts when this phone sees it. */
export function secondsIn(view: ClientView, now: number): number {
  const total = stepSeconds(view);
  const left = view.pausedLeft ?? (view.deadline === null ? null : view.deadline - now);
  return total === null || left === null || left / 1000 < -MISSED_S ? 0 : Math.max(0, total - left / 1000);
}

const passedAt = (marks: readonly number[], t: number, behind: number) => marks.filter((m) => m <= 0 || m + behind <= t).length;

/**
 * How many of these moments (in seconds, in order) the TV has reached in the
 * step that is on. Starts over with every step. While the TV is away nothing
 * new is given out, and when it is back, whatever is left of the moment is
 * counted as if it had just begun: a little late is fine, early never is.
 */
export function useShown(room: RoomHandle, view: ClientView, marks: readonly number[]): number {
  const step = `${view.gameNo}:${view.seq}`;
  const { serverNow } = room;
  const { deadline } = view;
  const away = view.tvAway === true;
  const behind = room.live ? BEHIND.live : BEHIND.asking;
  const list = marks.join();
  const [state, setState] = useState(() => ({ step, list, passed: passedAt(marks, away ? 0 : secondsIn(view, serverNow()), behind) }));
  /** The step in which the TV was missing. */
  const missed = useRef("");

  const arm = useEffectEvent(() => {
    if (away) missed.current = step;
    const t = missed.current === step ? 0 : secondsIn(view, serverNow());
    // What has been shown once stays, even if the TV drops out for a moment.
    const show = (passed: number) => setState((was) => ({ step, list, passed: was.step === step && was.list === list ? Math.max(was.passed, passed) : passed }));
    // The first one also catches up after a new step, in which nothing may have been shown yet.
    const first = setTimeout(() => show(passedAt(marks, t, behind)), 0);
    const later = away ? [] : marks.filter((m) => m > 0 && m + behind > t).map((m) => setTimeout(() => show(marks.filter((x) => x <= m).length), (m + behind - t) * 1000));
    return [first, ...later];
  });
  useEffect(() => {
    const timers = arm();
    return () => timers.forEach(clearTimeout);
  }, [step, list, behind, away, deadline]);

  return state.step === step ? Math.min(state.passed, marks.length) : marks.filter((m) => m <= 0).length;
}
