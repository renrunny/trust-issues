"use client";

/** Units of the stage, and a cheap way to move things in them. */

import type { CSSProperties } from "react";

/** 16 units to the rem. */
export const u = (n: number): string => `${(n / 16).toFixed(4)}rem`;
export const at = (x: number, y: number, more = ""): string => `translate(${u(x)}, ${u(y)})${more}`;
/** A box in units of the stage. */
export const box = (x: number, y: number, w: number, h: number): CSSProperties => ({ position: "absolute", top: 0, left: 0, width: u(w), height: u(h), transform: at(x, y) });

const written = new WeakMap<Element, Record<string, string>>();

/** Sets a style of something on the page, but only when it differs from last time. */
export function put(el: HTMLElement | SVGElement | null | undefined, what: "transform" | "opacity" | "visibility", value: string): void {
  if (!el) return;
  let last = written.get(el);
  if (!last) written.set(el, (last = {}));
  if (last[what] === value) return;
  last[what] = value;
  el.style.setProperty(what, value);
}
