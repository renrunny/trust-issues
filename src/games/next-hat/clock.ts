"use client";

/**
 * Bar time on this phone. The board hangs there for a quarter of an hour, so
 * nothing may tick while nothing changes: a component names the moments at
 * which it looks different, sleeps until the next one, and only runs frames
 * between two that belong to a movement.
 */

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { TableView } from "@/hub/contract";
import { useFrames, usePlayhead } from "@/party";

export interface Clock {
  table: TableView;
  /** Seconds since the board went up. */
  read: () => number;
  base: number;
}

/** `held`: it is over, and the time stays what it was. */
export function useClock(table: TableView, base: number, held = false): Clock {
  const playhead = usePlayhead(table);
  const from = useRef({ base, held });
  // Together with the playhead, which is moved to the new clock at the same moment.
  useLayoutEffect(() => {
    from.current = { base, held };
  }, [base, held]);
  const read = useCallback(() => from.current.base + (from.current.held ? 0 : playhead()), [playhead]);
  return useMemo(() => ({ table, base, read }), [table, base, read]);
}

const passed = (moments: readonly number[], t: number) => moments.filter((m) => m <= t).length;

/**
 * Bar time as it was when the last of these moments went by. Asleep in between.
 * Name all of them and don't leave out those that are over: which ones have
 * gone by is worked out in here, and one that a late picture has dropped from
 * the list never happens.
 */
export function useNow(clock: Clock, moments: readonly number[]): number {
  const { read, base, table } = clock;
  const { paused } = table;
  const deadline = table.clock?.deadline ?? 0;
  const [t, setT] = useState(read);
  // Exactly as they are. Whoever asks compares with the same numbers, and rounded ones can go by a little earlier.
  const key = moments.join(" ");
  useLayoutEffect(() => {
    const list = key ? key.split(" ").map(Number) : [];
    let timer: ReturnType<typeof setTimeout> | undefined;
    const look = () => {
      clearTimeout(timer);
      const now = read();
      setT((was) => (passed(list, was) === passed(list, now) && now >= was ? was : now));
      const next = paused ? undefined : list.filter((m) => m > now).sort((a, b) => a - b)[0];
      if (next !== undefined) timer = setTimeout(look, (next - now) * 1000 + 6);
    };
    look();
    // A phone that has slept has slept through its alarm as well.
    const wake = () => document.hidden || look();
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("pageshow", wake);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("pageshow", wake);
    };
  }, [read, base, deadline, paused, key]);
  return t;
}

/**
 * Something that moves between `from` and `to` and stands still otherwise.
 * `draw` gets the bar time: sixty times a second while it moves, and once
 * whenever this is drawn anew, so it has to know both of its resting places.
 */
export function useMotion(clock: Clock, from: number, to: number, draw: (t: number) => void): boolean {
  const { table, read } = clock;
  const t = useNow(clock, [from, to]);
  const on = t >= from && t < to;
  useFrames(table, () => draw(read()), on);
  useLayoutEffect(() => {
    if (!on) draw(read());
  });
  return on;
}

/** Calls once for each of these moments when it goes by, and not for one that is long past. */
export function useCues(clock: Clock, cues: readonly (readonly [number, () => void])[], key: string): void {
  const { read, base, table } = clock;
  const { paused } = table;
  const deadline = table.clock?.deadline ?? 0;
  const list = useRef(cues);
  const done = useRef<{ key: string; n: Set<number> }>({ key, n: new Set() });
  useEffect(() => {
    list.current = cues;
  });
  useEffect(() => {
    if (done.current.key !== key) done.current = { key, n: new Set() };
    if (paused) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const look = () => {
      const now = read();
      list.current.forEach(([at, call], i) => {
        if (at > now || done.current.n.has(i)) return;
        done.current.n.add(i);
        if (now - at < 0.6) call();
      });
      const next = list.current.filter(([at], i) => at > now && !done.current.n.has(i)).map(([at]) => at);
      if (next.length) timer = setTimeout(look, (Math.min(...next) - now) * 1000 + 2);
    };
    look();
    return () => clearTimeout(timer);
  }, [read, base, deadline, paused, key]);
}

const written = new WeakMap<Element, Record<string, string>>();

/** Sets a style of something on the page, but only when it differs from last time. */
export function put(el: HTMLElement | SVGElement | null | undefined, what: "transform" | "opacity", value: string): void {
  if (!el) return;
  let last = written.get(el);
  if (!last) written.set(el, (last = {}));
  if (last[what] === value) return;
  last[what] = value;
  el.style[what] = value;
}

/** Stage units as a length. */
export const u = (n: number): string => `${(n / 16).toFixed(4)}rem`;
/** Stage units as a CSS move. */
export const move = (x: number, y: number, extra = ""): string => `translate(${(x / 16).toFixed(3)}rem,${(y / 16).toFixed(3)}rem)${extra}`;
