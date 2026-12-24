"use client";

/** Keeping a phone behind the TV: what may be shown now, and what has to wait until the TV has shown it. */

import { useEffect, useEffectEvent, useState } from "react";
import type { RoomHandle } from "@/client/useRoom";
import { stepSeconds } from "@/game/pacing";
import type { ClientView } from "@/game/types";

/** The TV may hear about a new moment a little later than a phone does. */
const BEHIND = 0.35;

/** How long the moment on the TV has been going, in seconds. Known only while a clock is running: without one, it starts when this phone sees it. */
function secondsIn(view: ClientView, now: number): number {
  const total = stepSeconds(view);
  const left = view.pausedLeft ?? (view.deadline === null ? null : view.deadline - now);
  return total === null || left === null ? 0 : Math.max(0, total - left / 1000);
}

const passedAt = (marks: readonly number[], t: number) => marks.filter((m) => m <= 0 || m + BEHIND <= t).length;

/**
 * How many of these moments (in seconds, in order) the TV has reached in the
 * step that is on. Starts over with every step.
 */
export function useShown(room: RoomHandle, view: ClientView, marks: readonly number[]): number {
  const step = `${view.gameNo}:${view.seq}`;
  const { serverNow } = room;
  const now = () => passedAt(marks, secondsIn(view, serverNow()));
  const [state, setState] = useState(() => ({ step, passed: now() }));
  const list = marks.join();

  const arm = useEffectEvent(() => {
    const t = secondsIn(view, serverNow());
    // The first one also catches up after a new step, in which nothing may have been shown yet.
    return [0, ...marks.filter((m) => m > 0 && m + BEHIND > t)].map((m) => setTimeout(() => setState({ step, passed: m ? marks.filter((x) => x <= m).length : now() }), m ? (m + BEHIND - t) * 1000 : 0));
  });
  useEffect(() => {
    const timers = arm();
    return () => timers.forEach(clearTimeout);
  }, [step, list]);

  return state.step === step ? Math.min(state.passed, marks.length) : marks.filter((m) => m <= 0).length;
}
