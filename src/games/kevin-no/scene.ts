"use client";

/** What the TV and the phones share: the size of the picture, which picture is up, and a cheap way to move things. */

import { useEffect, useState } from "react";
import type { TableView } from "@/hub/contract";
import { useBeats } from "@/party";
import { FIELD, type Spot } from "./field";
import type { View } from "./rules";

/** The field on the TV, in scene units (1/16 rem). */
export const VIEW = { w: 880, h: 587 } as const;
/** One field unit in scene units. */
export const K = VIEW.w / FIELD.w;

export interface At {
  x: number;
  y: number;
}
export const toView = ([x, y]: Spot): At => ({ x: x * K, y: y * K });
/** How high Kevin is on the TV, with his hat on. */
export const TALL = 118;

/** Some wool goes past the camera and wipes one field away for the next. It covers everything after this many seconds, and it is gone as fast. */
export const WIPE_HALF = 0.34;
/** In between it stops for this long, with the name of the next field on it. */
export const WOOL_HOLDS = 0.9;

const sceneOf = (view: View): number => (view.phase === "over" ? view.field.of + 1 : view.field.no);

/**
 * The screen to draw. When the next field has begun it goes on showing the
 * last one until the wool covers it. In calm mode there is nothing to wait for.
 */
export function useShown(view: View, table: TableView): { view: View; table: TableView; scene: number; changed: boolean } {
  const scene = sceneOf(view);
  const [now, setNow] = useState({ view, table, scene });
  const [old, setOld] = useState<{ view: View; table: TableView; scene: number } | null>(null);
  const [first] = useState(scene);
  if (now.view !== view || now.table !== table) {
    if (now.scene !== scene && !table.calm) setOld(now);
    setNow({ view, table, scene });
  }
  useEffect(() => {
    if (!old) return;
    const timer = setTimeout(() => setOld(null), WIPE_HALF * 1000);
    return () => clearTimeout(timer);
  }, [old]);
  return { ...(old ?? { view, table, scene }), changed: scene !== first };
}

export interface Moment {
  at: number;
  /** "woof", "in:4", "met:p3". */
  name: string;
}

/** Runs through the moments of a show. `past(name)` says whether one has been, `onMoment` hears of each as it comes. */
export function useMoments(table: TableView, moments: readonly Moment[], key: string, onMoment: (what: string, of: string) => void): (name: string) => boolean {
  const n = useBeats(
    table,
    moments.map((m) => m.at),
    (i) => {
      const [what, of = ""] = moments[i].name.split(":");
      onMoment(what, of);
    },
    key,
  );
  return (name) => moments.some((m, i) => i < n && m.name === name);
}

const written = new WeakMap<Element, Record<string, string>>();

/** Sets a style, or an attribute if the name begins with "data-", but only when it differs from last time. */
export function put(el: HTMLElement | SVGElement | null | undefined, what: "transform" | "display" | "opacity" | "z-index" | "will-change" | `--${string}` | `data-${string}`, value: string): void {
  if (!el) return;
  let last = written.get(el);
  if (!last) written.set(el, (last = {}));
  if (last[what] === value) return;
  last[what] = value;
  if (what.startsWith("data-")) el.setAttribute(what, value);
  else el.style.setProperty(what, value);
}

/** Scene units as a CSS move. */
export const move = (x: number, y: number, extra = ""): string => `translate(${(x / 16).toFixed(3)}rem,${(y / 16).toFixed(3)}rem)${extra}`;

/** The same "random" number between 0 and 1 for the same two numbers. For looks only. */
export function whim(a: number, b = 0): number {
  let h = (Math.imul(a + 1, 374761393) ^ Math.imul(b + 1, 668265263)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
