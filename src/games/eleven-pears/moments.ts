"use client";

/** What the TV's pictures share: a list of named moments to hang words, faces and sounds on, and a cheap way to move things. */

import type { TableView } from "@/hub/contract";
import { useBeats } from "@/party";

export interface Moment {
  at: number;
  /** "drum:0", "lid:2", "points". */
  name: string;
  /** From now on this is the line on the TV. Null takes it away. */
  say?: string | null;
}

/** Runs through a list of moments. `past(name)` says whether one has been, and `onMoment` hears of each as it comes. */
export function useMoments(table: TableView, moments: readonly Moment[], key: string, onMoment: (name: string) => void): { past: (name: string) => boolean; line: string | null | undefined } {
  const n = useBeats(
    table,
    moments.map((m) => m.at),
    (i) => onMoment(moments[i].name),
    key,
  );
  const been = moments.slice(0, n);
  return { past: (name) => been.some((m) => m.name === name), line: been.findLast((m) => m.say !== undefined)?.say };
}

const written = new WeakMap<Element, Record<string, string>>();

/** Sets a style (or `d`, or an SVG transform as "at") of something on the page, but only when it differs from last time. */
export function put(el: HTMLElement | SVGElement | null | undefined, what: "transform" | "opacity" | "d" | "at", value: string): void {
  if (!el) return;
  let last = written.get(el);
  if (!last) written.set(el, (last = {}));
  if (last[what] === value) return;
  last[what] = value;
  if (what === "at") el.setAttribute("transform", value);
  else if (what === "d") el.setAttribute("d", value);
  else el.style.setProperty(what, value);
}
