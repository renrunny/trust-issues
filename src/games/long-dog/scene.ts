"use client";

/** A cheap way to move things, and a cheap way to change one of them without drawing the others again. */

import { useState, useSyncExternalStore } from "react";

type Drawn = HTMLElement | SVGElement | null;

const written = new WeakMap<Element, Record<string, string>>();

/** Sets a style (or an attribute, with data-) of something on the page, but only when it differs from last time. */
export function put(el: Drawn | undefined, what: "transform" | "opacity" | "visibility" | `data-${string}`, value: string): void {
  if (!el) return;
  let last = written.get(el);
  if (!last) written.set(el, (last = {}));
  if (last[what] === value) return;
  last[what] = value;
  if (what.startsWith("data-")) el.setAttribute(what, value);
  else el.style.setProperty(what, value);
}

export const show = (el: Drawn | undefined, on: boolean): void => put(el, "visibility", on ? "visible" : "hidden");
/** Points on the glass, not rem: the dog has to be equally high on all phones, whatever size of type somebody likes. */
export const move = (x: number, y: number, more = ""): string => `translate(${x.toFixed(2)}px,${y.toFixed(2)}px)${more}`;

/** Everything on the page that moves, by name. */
export interface Parts {
  on: Record<string, Drawn>;
  hold: (name: string) => (el: Drawn) => void;
}
export function useParts(): Parts {
  const [parts] = useState((): Parts => {
    const on: Record<string, Drawn> = {};
    const refs: Record<string, (el: Drawn) => void> = {};
    return { on, hold: (name) => (refs[name] ??= (el) => void (on[name] = el)) };
  });
  return parts;
}

/**
 * Something that changes a few times in a walk, such as a rider's face. The
 * frame loop may set it sixty times a second: only what looks at it is drawn
 * again, and only when it is different, and then in the same frame.
 */
export class Cell<T> {
  private readonly ears = new Set<() => void>();
  constructor(public now: T) {}
  set(next: T): void {
    if (Object.is(next, this.now)) return;
    this.now = next;
    for (const ear of this.ears) ear();
  }
  readonly hear = (ear: () => void): (() => void) => {
    this.ears.add(ear);
    return () => void this.ears.delete(ear);
  };
  readonly read = (): T => this.now;
}
export const useNow = <T,>(cell: Cell<T>): T => useSyncExternalStore(cell.hear, cell.read, cell.read);
