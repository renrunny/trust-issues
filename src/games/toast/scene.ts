"use client";

/** A cheap way to move things: everything on the page that moves has a name, and is only touched when it really differs. */

import { useState } from "react";

type Drawn = HTMLElement | SVGElement | null;

export interface Props {
  on: Record<string, Drawn>;
  ref: (name: string) => (el: Drawn) => void;
}

/** Everything that moves, by name. */
export function useProps(): Props {
  const [props] = useState(() => {
    const on: Record<string, Drawn> = {};
    const refs: Record<string, (el: Drawn) => void> = {};
    return { on, ref: (name: string) => (refs[name] ??= (el) => void (on[name] = el)) };
  });
  return props;
}

const written = new WeakMap<Element, Record<string, string>>();

/** Sets a style of something on the page, or its place in a drawing ("at"), its words ("text") or what tests can see of it ("state"), but only when it differs from last time. */
export function put(el: Drawn | undefined, what: "transform" | "opacity" | "visibility" | "z-index" | "at" | "text" | "state", value: string): void {
  if (!el) return;
  let last = written.get(el);
  if (!last) written.set(el, (last = {}));
  if (last[what] === value) return;
  last[what] = value;
  if (what === "at") el.setAttribute("transform", value);
  else if (what === "text") el.textContent = value;
  else if (what === "state") el.setAttribute("data-state", value);
  else el.style.setProperty(what, value);
}

/** Not "visible": that would shine through a parent that is hidden. */
export const show = (el: Drawn | undefined, on: boolean): void => put(el, "visibility", on ? "inherit" : "hidden");

/** The current drawing, for whoever can't wait for the next frame: a finger. */
export function useDrawing(): { now: (t: number) => void; is: (draw: (t: number) => void) => void } {
  const [drawing] = useState(() => {
    let current: (t: number) => void = () => {};
    return { now: (t: number) => current(t), is: (draw: (t: number) => void) => void (current = draw) };
  });
  return drawing;
}
