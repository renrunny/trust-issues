"use client";

/** What the screens share: a cheap way to move things, and the picture that is still leaving when the next one is there. */

import { useEffect, useState } from "react";

type Style = "transform" | "opacity" | "visibility" | "font-size" | `data-${string}`;
const written = new WeakMap<Element, Record<string, string>>();

/** Sets a style (or an attribute that starts with data-) of something on the page, but only when it differs from last time. */
export function put(el: Element | null | undefined, what: Style, value: string): void {
  if (!el) return;
  let last = written.get(el);
  if (!last) written.set(el, (last = {}));
  if (last[what] === value) return;
  last[what] = value;
  if (what.startsWith("data-")) el.setAttribute(what, value);
  else (el as HTMLElement).style.setProperty(what, value);
}

/** Words and numbers that have to be there on the beat. Whatever is written like this stays empty in React, which would be a tenth of a second late. */
export function write(el: Element | null | undefined, text: string): void {
  if (el && el.textContent !== text) el.textContent = text;
}

/** Scene units as a CSS move, for whatever stands on the stage. */
export const move = (x: number, y: number, extra = ""): string => `translate(${(x / 16).toFixed(3)}rem,${(y / 16).toFixed(3)}rem)${extra}`;
/** The same for a group inside a drawing, where a unit is a pixel. */
export const shift = (x: number, y: number, extra = ""): string => `translate(${x.toFixed(2)}px,${y.toFixed(2)}px)${extra}`;
export const turn = (deg: number): string => ` rotate(${deg.toFixed(2)}deg)`;
export const size = (x: number, y = x): string => ` scale(${x.toFixed(3)},${y.toFixed(3)})`;
export const see = (k: number): string => k.toFixed(3);

/** A size or a place in units, for a style. */
export const u = (n: number): string => `${(n / 16).toFixed(4)}rem`;
export const boxed = ({ x, y, w, h }: { x: number; y: number; w: number; h: number }) => ({ left: u(x), top: u(y), width: u(w), height: u(h) });

export interface Parts {
  at: (name: string) => Element | null | undefined;
  hold: (name: string) => (el: Element | null) => void;
}
/** Many things under one name each, for whatever is drawn in a list and moved one by one. */
export function useParts(): Parts {
  const [parts] = useState((): Parts => {
    const all: Record<string, Element | null> = {};
    const holders: Record<string, (el: Element | null) => void> = {};
    return { at: (name) => all[name], hold: (name) => (holders[name] ??= (el) => void (all[name] = el)) };
  });
  return parts;
}

/** How a picture goes: null while it stays. Up is what my window does when we look down into the alley, and a cut is somebody at the light switch. */
export type Leaving = "up" | "down" | "fade" | "cut" | null;

/** What was drawn before `key` changed, for so many ms more. */
export function useLeaving<T extends { key: string }>(now: T, ms: number): T | null {
  const [shown, setShown] = useState(now);
  const [old, setOld] = useState<T | null>(null);
  if (shown !== now) {
    if (shown.key !== now.key) setOld(shown);
    setShown(now);
  }
  useEffect(() => {
    if (!old) return;
    const timer = setTimeout(() => setOld(null), ms);
    return () => clearTimeout(timer);
  }, [old, ms]);
  return old;
}
