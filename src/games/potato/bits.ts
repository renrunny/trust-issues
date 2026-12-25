"use client";

/** What the TV's pieces share: the moments of each show, and a cheap way to move things. */

import { useEffect, useRef, useState } from "react";
import type { TableView } from "@/hub/contract";
import { useBeats } from "@/party";

export interface Moment {
  at: number;
  /** "up", "vote:2", "call:0". */
  name: string;
}

/** Runs through the moments of the show that is on. `past(name)` says whether one has been, and `onMoment` hears of each as it comes. */
export function useMoments(table: TableView, moments: readonly Moment[], key: string, onMoment: (what: string, i: number) => void): (name: string) => boolean {
  const n = useBeats(
    table,
    moments.map((m) => m.at),
    (i) => {
      const [what, of] = moments[i].name.split(":");
      onMoment(what, Number(of ?? 0));
    },
    key,
  );
  const been = moments.slice(0, n);
  return (name) => been.some((m) => m.name === name);
}

/** Calls `then` when `on` becomes true while the screen is open. A screen that opens later missed it. */
export function useTurn(on: boolean, then: () => void): void {
  const was = useRef(on);
  const call = useRef(then);
  useEffect(() => {
    call.current = then;
  });
  useEffect(() => {
    if (on && !was.current) call.current();
    was.current = on;
  }, [on]);
}

/**
 * Whole seconds left on the clock of step `key`, or null without a clock. The hub's useClock tells the time of the step before
 * until its first tick, and on this TV that would be a zero in red and a buzzer the moment everybody is sent running.
 */
export function useSeconds({ clock, paused, serverNow }: TableView, key: string): number | null {
  const deadline = clock?.deadline ?? null;
  const [seen, setSeen] = useState({ key: "", left: 0 });
  useEffect(() => {
    if (deadline === null || paused) return;
    const update = () => {
      const left = Math.ceil(Math.max(0, deadline - serverNow()) / 1000);
      // Four looks out of five change nothing, and then nothing is drawn again.
      setSeen((was) => (was.key === key && was.left === left ? was : { key, left }));
    };
    const first = setTimeout(update, 0);
    const timer = setInterval(update, 200);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [deadline, paused, serverNow, key]);
  if (!clock) return null;
  return seen.key === key ? seen.left : Math.ceil(clock.total / 1000);
}

const written = new WeakMap<Element, Record<string, string>>();

/** Sets a style of something on the page, but only when it differs from last time. */
export function put(el: HTMLElement | null | undefined, what: "transform" | "display" | "opacity", value: string): void {
  if (!el) return;
  let last = written.get(el);
  if (!last) written.set(el, (last = {}));
  if (last[what] === value) return;
  last[what] = value;
  el.style.setProperty(what, value);
}

/** Scene units as a CSS move. A tenth of a unit is finer than any TV. */
export const move = (x: number, y: number, extra = ""): string => `translate(${(x / 16).toFixed(3)}rem,${(y / 16).toFixed(3)}rem)${extra}`;

export const rem = (units: number): string => `${(units / 16).toFixed(3)}rem`;
