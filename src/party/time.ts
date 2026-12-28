"use client";

/**
 * Live moments. Everything that moves in real time is a function of the
 * "playhead": seconds since the running clock started. Every screen works it
 * out from the server's clock, so the TV and all phones agree to within a
 * few hundredths of a second without sending anything, and a pause simply
 * holds it still.
 */

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { TableView } from "@/hub/contract";

type Clocked = Pick<TableView, "clock" | "serverNow" | "paused">;

/**
 * A function that tells the seconds since the running clock started. 0 when no
 * clock runs. It is the same function for as long as the component lives: news
 * from the server, a pause or an extra fifteen seconds never restart anything
 * that is running on it.
 */
export function usePlayhead(table: Clocked): () => number {
  const { clock, serverNow, paused } = table;
  const deadline = clock?.deadline ?? null;
  const total = clock?.total ?? 0;
  const now = useRef({ deadline, total, serverNow, held: null as number | null });
  const read = useCallback(() => {
    const { deadline: end, total: long, serverNow: server, held } = now.current;
    return held ?? (end === null ? 0 : Math.max(0, (long - (end - server())) / 1000));
  }, []);

  useLayoutEffect(() => {
    const { held } = now.current;
    now.current = { deadline, total, serverNow, held: null };
    if (!paused) return;
    // The server moves the deadline along while a pause lasts; we stay where we stopped. What it says is never early, only late.
    // So if it says that much less, somebody has left and the rules have started another clock.
    const t = read();
    now.current.held = held === null || t < held - 0.5 ? t : held;
  }, [deadline, total, serverNow, paused, read]);

  return read;
}

/** Calls `draw` before every repaint with the playhead, for as long as `on`. Move things with refs in here, not with state. */
export function useFrames(table: Clocked, draw: (t: number) => void, on = true): void {
  const playhead = usePlayhead(table);
  const latest = useRef(draw);
  // Once before anybody sees the new picture, so that nothing shows up in the corner first or finishes the last scene's walk.
  useLayoutEffect(() => {
    latest.current = draw;
    if (on) draw(playhead());
  });
  useEffect(() => {
    if (!on) return;
    let frame = 0;
    const loop = () => {
      // Asked for first, so that one drawing that fails doesn't stop all the later ones.
      frame = requestAnimationFrame(loop);
      latest.current(playhead());
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [on, playhead]);
}

/** The playhead as state, refreshed `perSecond` times a second. For counters and simple scenes. */
export function useT(table: Clocked, perSecond = 30, on = true): number {
  const playhead = usePlayhead(table);
  const [t, setT] = useState(0);
  useEffect(() => {
    if (!on) return;
    let frame = 0;
    let last = -1;
    const loop = () => {
      const step = Math.floor(playhead() * perSecond);
      if (step !== last) {
        last = step;
        setT(step / perSecond);
      }
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [on, perSecond, playhead]);
  return t;
}

/** A beat that this screen gets round to later than this, in seconds, isn't called any more. */
const STALE = 1;

/**
 * Runs through a list of moments once: `moments[i]` is when beat i happens, in
 * seconds on the playhead. Returns how many have happened, and calls `onBeat`
 * for each as it passes. Beats that were already over when the screen opened
 * are counted but not called, so a reloaded TV doesn't play them all at once,
 * and neither does one whose tab was hidden for a while.
 * Nothing is called twice or during a pause, also not on a TV that opens in one. A screen that was asleep when the
 * show began has missed the calls: whatever must be on it in the end has to
 * follow from the count, not from a call. Pass a `key` that changes with every
 * new show (`table.step` will do). After the last beat it rests until the next
 * news, because a phone may lie on the bar with nothing going on for minutes.
 */
export function useBeats(table: Clocked, moments: readonly number[], onBeat?: (i: number) => void, key: string | number = ""): number {
  const playhead = usePlayhead(table);
  const [state, setState] = useState<{ key: string | number; n: number }>({ key, n: 0 });
  const call = useRef(onBeat);
  const list = useRef(moments);
  const current = useRef(key);
  const still = useRef(table.paused);
  const wake = useRef<() => void>(undefined);
  // Together with the playhead's own clock, so that no frame sees a new clock with the old list.
  useLayoutEffect(() => {
    call.current = onBeat;
    list.current = moments;
    current.current = key;
    still.current = table.paused;
    // A new clock or another list means that there may be something to do again.
    wake.current?.();
  });
  useEffect(() => {
    let frame = 0;
    /** So many have been called, or were too old for it. */
    let n = -1;
    let counted = -1;
    const loop = () => {
      frame = 0;
      // A new show can be on the screen a frame before this loop is stopped. Its beats belong to the next loop.
      if (current.current !== key) return;
      const t = playhead();
      const now = list.current.filter((m) => m <= t).length;
      if (now !== n && !still.current) {
        // Just opened, or a new clock has started: beats from the last half second still count as "now".
        if (now < n || n === -1) {
          for (let i = 0; i < now; i++) if (t - list.current[i] < 0.5) call.current?.(i);
        } else for (let i = n; i < now; i++) if (t - list.current[i] < STALE) call.current?.(i);
        n = now;
      }
      if (now !== counted) {
        counted = now;
        setState({ key, n: now });
      }
      if (now < list.current.length) frame = requestAnimationFrame(loop);
    };
    wake.current = () => {
      frame ||= requestAnimationFrame(loop);
    };
    wake.current();
    return () => {
      cancelAnimationFrame(frame);
      wake.current = undefined;
    };
  }, [playhead, key]);
  return state.key === key ? state.n : 0;
}

export const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;
/** 0 before `from`, 1 after `to`, straight in between. */
export const ramp = (t: number, from: number, to: number): number => (to <= from ? (t >= to ? 1 : 0) : Math.min(1, Math.max(0, (t - from) / (to - from))));
/** Fast, then settling. */
export const easeOut = (k: number): number => 1 - (1 - k) ** 3;
/** Slow, fast, slow. */
export const easeInOut = (k: number): number => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2);
/** Goes a little too far and comes back. */
export const easeBack = (k: number): number => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2;
/** Falls and bounces. */
export function bounce(k: number): number {
  if (k < 1 / 2.75) return 7.5625 * k * k;
  if (k < 2 / 2.75) return 7.5625 * (k - 1.5 / 2.75) ** 2 + 0.75;
  if (k < 2.5 / 2.75) return 7.5625 * (k - 2.25 / 2.75) ** 2 + 0.9375;
  return 7.5625 * (k - 2.625 / 2.75) ** 2 + 0.984375;
}
