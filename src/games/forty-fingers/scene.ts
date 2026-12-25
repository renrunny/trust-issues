"use client";

/** Small tools for the TV: running through the moments of a step, and moving things without React. */

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { TableView } from "@/hub/contract";
import { useBeats } from "@/party";
import type { View } from "./rules";
import type { Moment } from "./show";
import { roomFor, type Room } from "./stage";

/** A beat that is called again this soon, in ms, is the same one. After a pause the stare begins anew, and then its drums are meant. */
const TWICE = 700;

/** Runs through a step's moments. `past(name)` says whether one has been, and `onMoment` hears of each as it comes. */
export function useMoments(table: TableView, moments: readonly Moment[], key: string, onMoment: (name: string) => void): (name: string) => boolean {
  const called = useRef<Record<string, number>>({});
  const n = useBeats(
    table,
    moments.map((m) => m.at),
    (i) => {
      const { name } = moments[i];
      const now = performance.now();
      // The first beats of a step can come twice: once from the loop of the last step, and once from the new one. Three drums have to be three.
      if (now - (called.current[`${key} ${name}`] ?? -Infinity) < TWICE) return;
      called.current[`${key} ${name}`] = now;
      onMoment(name);
    },
    key,
  );
  return (name) => {
    const i = moments.findIndex((m) => m.name === name);
    return i >= 0 && i < n;
  };
}

/** Scene units as a CSS move. A tenth of a unit is finer than any TV. */
export const move = (x: number, y: number, extra = ""): string => `translate(${(x / 16).toFixed(3)}rem,${(y / 16).toFixed(3)}rem)${extra}`;

/** Goes a little too far and comes back, less than easeBack: these are hands and not rubber balls. */
const overshoot = (k: number): number => 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2;

/**
 * Glides from the last list of numbers to this one and calls `draw` on the
 * way. Nothing runs in between, and the first time it is simply there, so a
 * screen that opens in the middle is right at once.
 */
export function useGlide(target: readonly number[], draw: (now: readonly number[]) => void, seconds: number): void {
  const now = useRef<number[] | null>(null);
  const latest = useRef(draw);
  useLayoutEffect(() => {
    latest.current = draw;
  });
  const key = target.map((n) => Math.round(n * 100) / 100).join(" ");
  useLayoutEffect(() => {
    const to = key.split(" ").map(Number);
    const from = now.current;
    if (!from || seconds <= 0) {
      now.current = to;
      latest.current(to);
      return;
    }
    const start = performance.now();
    let frame = 0;
    const loop = () => {
      const k = Math.min(1, (performance.now() - start) / (seconds * 1000));
      now.current = from.map((a, i) => a + ((to[i] ?? a) - a) * (k >= 1 ? 1 : overshoot(k)));
      latest.current(now.current);
      if (k < 1) frame = requestAnimationFrame(loop);
    };
    loop();
    return () => cancelAnimationFrame(frame);
  }, [key, seconds]);
}

/** The room for these people. The same object for as long as they are the same people. */
export function useRoom(view: View): Room {
  const seated = view.sides.map((s) => s.ids.join(" ")).join("|");
  return useMemo(() => roomFor(seated.split("|").map((ids) => ids.split(" ").filter(Boolean))), [seated]);
}

/** Goes up by one every so many seconds while `on`, and holds still in a pause. By the wall clock, because on the last question nobody may know how long it has been. */
export function useTurns({ paused }: Pick<TableView, "paused">, on: boolean, seconds: number): number {
  const [n, setN] = useState(0);
  const running = on && !paused;
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setN((x) => x + 1), seconds * 1000);
    return () => clearInterval(timer);
  }, [running, seconds]);
  return on ? n : 0;
}

/** Keeps refs to many things by name. */
export function useRefs<T extends Element>(): { at: (name: string) => T | null; set: (name: string) => (el: T | null) => void } {
  const all = useRef<Record<string, T | null>>({});
  const at = useCallback((name: string) => all.current[name] ?? null, []);
  const set = useCallback((name: string) => (el: T | null) => void (all.current[name] = el), []);
  return { at, set };
}
