"use client";

/** Keeping a phone behind the TV: what may be shown now, and what has to wait until the TV has shown it. */

import { useEffect, useEffectEvent, useState } from "react";
import type { RoomHandle } from "@/client/useRoom";
import { stepSeconds } from "@/game/pacing";
import type { ClientView } from "@/game/types";

/**
 * How much later than a phone the TV may hear about a new moment, in seconds.
 * Without live pings every screen asks for news now and then, so by the time
 * the TV has asked, a phone may have known for a while.
 */
const BEHIND = { live: 0.5, asking: 1.9 } as const;

/** How long the moment on the TV has been going, in seconds. Known only while a clock is running: without one, it starts when this phone sees it. */
function secondsIn(view: ClientView, now: number): number {
  const total = stepSeconds(view);
  const left = view.pausedLeft ?? (view.deadline === null ? null : view.deadline - now);
  return total === null || left === null ? 0 : Math.max(0, total - left / 1000);
}

const passedAt = (marks: readonly number[], t: number, behind: number) => marks.filter((m) => m <= 0 || m + behind <= t).length;

/**
 * How many of these moments (in seconds, in order) the TV has reached in the
 * step that is on. Starts over with every step.
 */
export function useShown(room: RoomHandle, view: ClientView, marks: readonly number[]): number {
  const step = `${view.gameNo}:${view.seq}`;
  const { serverNow } = room;
  const behind = room.live ? BEHIND.live : BEHIND.asking;
  const now = () => passedAt(marks, secondsIn(view, serverNow()), behind);
  const [state, setState] = useState(() => ({ step, passed: now() }));
  const list = marks.join();

  const arm = useEffectEvent(() => {
    const t = secondsIn(view, serverNow());
    // The first one also catches up after a new step, in which nothing may have been shown yet.
    return [0, ...marks.filter((m) => m > 0 && m + behind > t)].map((m) => setTimeout(() => setState({ step, passed: m ? marks.filter((x) => x <= m).length : now() }), m ? (m + behind - t) * 1000 : 0));
  });
  useEffect(() => {
    const timers = arm();
    return () => timers.forEach(clearTimeout);
  }, [step, list, behind]);

  return state.step === step ? Math.min(state.passed, marks.length) : marks.filter((m) => m <= 0).length;
}
