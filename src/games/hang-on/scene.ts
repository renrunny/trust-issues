"use client";

/** What the TV's screens share: which picture is up, what has happened in it, and a cheap way to move things. */

import { useEffect, useState } from "react";
import type { TableView } from "@/hub/contract";
import { useBeats } from "@/party";
import { WAVE_HALF } from "./engine";
import type { View } from "./rules";

/** Calm mode fades from one picture to the next. This is the way out; the way in takes as long. */
export const FADE_HALF = 0.18;

/** A ride, or the end. Between two of them a wave washes over the screen. */
const sceneOf = (view: View): number => (view.phase === "over" ? view.rides + 1 : view.ride);

/**
 * The screen to draw. When the next ride has begun it goes on showing the last
 * one for a quarter of a second, until the wave covers everything. The lake and
 * the people in it both ask this, so they change behind the same wave.
 */
export function useScene(view: View, table: TableView): { view: View; table: TableView; scene: number; changing: boolean } {
  const scene = sceneOf(view);
  const [now, setNow] = useState({ view, table, scene });
  const [old, setOld] = useState<{ view: View; table: TableView; scene: number } | null>(null);
  if (now.view !== view || now.table !== table) {
    // The lab's Again starts at ride 1: that is not a change of ride, but it washes over all the same.
    if (now.scene !== scene) setOld(now);
    setNow({ view, table, scene });
  }
  const { calm } = table;
  useEffect(() => {
    if (!old) return;
    const timer = setTimeout(() => setOld(null), (calm ? FADE_HALF : WAVE_HALF) * 1000);
    return () => clearTimeout(timer);
  }, [old, calm]);
  return { ...(old ?? { view, table, scene }), changing: old !== null };
}

export interface Moment {
  at: number;
  /** "go", "arm:2", "hit:p3". */
  name: string;
  /** From now on this is the line on the TV. Null takes it away. */
  say?: string | null;
}

/** Runs through a ride's moments. `past(name)` says whether one has been, and `onMoment` hears of each as it comes. */
export function useMoments(table: TableView, moments: readonly Moment[], key: string, onMoment: (name: string) => void): { past: (name: string) => boolean; line: string | null } {
  const n = useBeats(
    table,
    moments.map((m) => m.at),
    (i) => onMoment(moments[i].name),
    key,
  );
  const been = moments.slice(0, n);
  return { past: (name) => been.some((m) => m.name === name), line: been.findLast((m) => m.say !== undefined)?.say ?? null };
}

const written = new WeakMap<Element, Record<string, string>>();

/** Sets a style (or an attribute) of something on the page, but only when it differs from last time. */
export function put(el: HTMLElement | SVGElement | null | undefined, what: "transform" | "display" | "font-size" | "opacity" | "z-index" | "d" | "at" | "data-wet" | "data-air", value: string): void {
  if (!el) return;
  let last = written.get(el);
  if (!last) written.set(el, (last = {}));
  if (last[what] === value) return;
  last[what] = value;
  if (what === "at") el.setAttribute("transform", value);
  else if (what === "d" || what.startsWith("data-")) el.setAttribute(what, value);
  else el.style.setProperty(what, value);
}

/** Scene units as a CSS move. A tenth of a unit is finer than any TV. */
export const move = (x: number, y: number, extra = ""): string => `translate(${(x / 16).toFixed(3)}rem,${(y / 16).toFixed(3)}rem)${extra}`;
