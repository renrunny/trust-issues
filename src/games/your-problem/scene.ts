"use client";

/** What the screens share: a cheap way to move many things, each under its name. */

import { useState } from "react";

type Style = "transform" | "opacity" | "visibility" | "z-index";
const written = new WeakMap<Element, Record<string, string>>();

/** Sets a style of something on the page, but only when it differs from last time. */
export function put(el: Element | null | undefined, what: Style, value: string): void {
  if (!el) return;
  let last = written.get(el);
  if (!last) written.set(el, (last = {}));
  if (last[what] === value) return;
  last[what] = value;
  (el as HTMLElement).style.setProperty(what, value);
}
export const show = (el: Element | null | undefined, on: boolean): void => put(el, "visibility", on ? "visible" : "hidden");
export const fade = (el: Element | null | undefined, k: number): void => put(el, "opacity", k.toFixed(3));

/** Numbers that count on the beat. Whatever is written like this stays empty in React, which would be a tenth of a second late. */
export function write(el: Element | null | undefined, text: string): void {
  if (el && el.textContent !== text) el.textContent = text;
}

/** Units of the stage, 16 to the rem. */
export const u = (n: number): string => `${(n / 16).toFixed(4)}rem`;
export const at = (x: number, y: number, more = ""): string => `translate(${(x / 16).toFixed(3)}rem,${(y / 16).toFixed(3)}rem)${more}`;
export const turn = (deg: number): string => ` rotate(${deg.toFixed(2)}deg)`;
export const size = (x: number, y = x): string => ` scale(${x.toFixed(4)},${y.toFixed(4)})`;

export interface Parts {
  at: (name: string) => Element | null | undefined;
  hold: (name: string) => (el: Element | null) => void;
}
/** Everything on the page that moves, by name. The refs stay the same, so nothing is taken down and hung up again when React draws. */
export function useParts(): Parts {
  const [parts] = useState((): Parts => {
    const all: Record<string, Element | null> = {};
    const holders: Record<string, (el: Element | null) => void> = {};
    return { at: (name) => all[name], hold: (name) => (holders[name] ??= (el) => void (all[name] = el)) };
  });
  return parts;
}

/** Numbers that follow a goal and are never there at once. The first time they are, so that a phone that was opened in the middle starts in the right place. */
export interface Glide {
  /** Once for every picture. */
  tick: () => void;
  /** `pace`: how much of the way they make in a second, more or less. */
  to: (name: string, goal: number, pace: number) => number;
}
export function useGlide(calm: boolean): Glide {
  const [glide] = useState(() => {
    const at: Record<string, number> = {};
    let last = 0;
    let dt = 0;
    return {
      tick: () => {
        const now = performance.now() / 1000;
        dt = Math.min(0.1, now - last);
        last = now;
      },
      to: (name: string, goal: number, pace: number) => (at[name] = name in at ? goal + (at[name] - goal) * Math.exp(-pace * dt) : goal),
      jump: (name: string, goal: number) => (at[name] = goal),
    };
  });
  return calm ? { tick: glide.tick, to: glide.jump } : glide;
}
