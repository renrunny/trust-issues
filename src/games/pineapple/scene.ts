"use client";

/** What the screens share: a cheap way to move things, and the picture that is still leaving when the next one is there. */

import { useEffect, useState } from "react";

type Style = "transform" | "opacity" | "visibility" | "clip-path" | "d" | `data-${string}`;
const written = new WeakMap<Element, Record<string, string>>();

/** Sets a style (or `d`, or an attribute that starts with data-) of something on the page, but only when it differs from last time. */
export function put(el: Element | null | undefined, what: Style, value: string): void {
  if (!el) return;
  let last = written.get(el);
  if (!last) written.set(el, (last = {}));
  if (last[what] === value) return;
  last[what] = value;
  if (what === "d" || what.startsWith("data-")) el.setAttribute(what, value);
  else (el as HTMLElement).style.setProperty(what, value);
}

/** There, or not there. Never "visible": that would show through something hidden that it is a part of. */
export const show = (el: Element | null | undefined, on: boolean): void => put(el, "visibility", on ? "inherit" : "hidden");

/** Units of the stage as a CSS move, for whatever stands on it. */
export const move = (x: number, y: number, extra = ""): string => `translate(${(x / 16).toFixed(3)}rem,${(y / 16).toFixed(3)}rem)${extra}`;
/** The same for a group inside a drawing, where a unit is a pixel. */
export const shift = (x: number, y: number, extra = ""): string => `translate(${x.toFixed(2)}px,${y.toFixed(2)}px)${extra}`;
export const turn = (deg: number): string => ` rotate(${deg.toFixed(2)}deg)`;
export const size = (x: number, y = x): string => ` scale(${x.toFixed(3)},${y.toFixed(3)})`;
export const see = (k: number): string => k.toFixed(3);

/** This phone's own clock, for whatever nobody has to do at the same moment as the others. */
export const seconds = (): number => performance.now() / 1000;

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

/** Always the same number from 0 to 1 for the same words: how crooked something hangs, how a letter leans. */
export function whim(key: string): number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}
