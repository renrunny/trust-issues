"use client";

/** A cheap way to move things, and one way for everything to get from one picture to the next. */

import { useRef, useState } from "react";
import { easeInOut, easeOut } from "@/party";

type Drawn = HTMLElement | SVGElement | null;

/** Everything on the page that moves, by name. */
export function useProps(): { on: Record<string, Drawn>; ref: (name: string) => (el: Drawn) => void } {
  const [props] = useState(() => {
    const on: Record<string, Drawn> = {};
    const refs: Record<string, (el: Drawn) => void> = {};
    return { on, ref: (name: string) => (refs[name] ??= (el) => void (on[name] = el)) };
  });
  return props;
}

const written = new WeakMap<Element, Record<string, string>>();

/** Sets a style of something on the page, but only when it differs from last time. */
export function put(el: Drawn | undefined, what: "transform" | "opacity" | "visibility", value: string): void {
  if (!el) return;
  let last = written.get(el);
  if (!last) written.set(el, (last = {}));
  if (last[what] === value) return;
  last[what] = value;
  el.style.setProperty(what, value);
}

export const show = (el: Drawn | undefined, on: boolean): void => put(el, "visibility", on ? "visible" : "hidden");

/** Which picture this is: the counter, the rafters, the whole barn, or whoever has won. */
export type Mode = "pick" | "look" | "show" | "over";

/** How long it takes to get there, in seconds. Letting go is faster than anybody can peek. */
const TAKES = (from: Mode, to: Mode): number => (from === "look" ? 0.12 : to === "look" ? 0.2 : 0.42);

/** How far on the way from the last picture to this one, from 0 to 1. A phone that has just opened is there already, and calm mode cuts. */
export function useWay(mode: Mode, calm: boolean): () => { from: Mode; k: number } {
  const way = useRef({ from: mode, to: mode, since: -1e9 });
  return () => {
    const now = performance.now() / 1000;
    const it = way.current;
    if (it.to !== mode) way.current = { from: it.to, to: mode, since: now };
    const { from, since } = way.current;
    const k = calm ? 1 : Math.min(1, (now - since) / TAKES(from, mode));
    return { from, k: from === "look" || mode === "look" ? easeOut(k) : easeInOut(k) };
  };
}
