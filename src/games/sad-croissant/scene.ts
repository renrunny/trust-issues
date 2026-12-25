"use client";

/** What the TV's screens share: which picture is up, what has happened in it, and a cheap way to move things. */

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { TableView } from "@/hub/contract";
import { useBeats } from "@/party";
import { newsreel } from "./news";
import type { View } from "./rules";

/** Between two scenes somebody switches the light off and on again. This is how long the switching off takes. */
const DARK_HALF = 0.2;

/** Scenes change behind the dark. A hunt, its reveal and the final are one scene each, however many steps they have. */
function sceneOf({ phase, round }: View): string {
  if (phase === "deal" || phase === "hunt" || phase === "lock" || phase === "reveal") return `round:${round}`;
  if (phase === "ready" || phase === "final") return "final";
  return `${phase}:${round}`;
}

/** The screen to draw. When the next scene has begun it goes on showing the last one until the light is off. */
export function useScene(view: View, table: TableView): { view: View; table: TableView; scene: string; dark: boolean } {
  const scene = sceneOf(view);
  const [now, setNow] = useState({ view, table, scene });
  const [old, setOld] = useState<{ view: View; table: TableView; scene: string } | null>(null);
  if (now.view !== view || now.table !== table) {
    if (now.scene !== scene) setOld(now);
    setNow({ view, table, scene });
  }
  useEffect(() => {
    if (!old) return;
    const timer = setTimeout(() => setOld(null), DARK_HALF * 1000);
    return () => clearTimeout(timer);
  }, [old]);
  return { ...(old ?? { view, table, scene }), dark: old !== null };
}

export interface Moment {
  at: number;
  /** "drop:2", "verdict", "points". */
  name: string;
}

/** Runs through the moments of a scene. `past(name)` says whether one has been, and `onMoment` hears of each as it comes. */
export function useMoments(table: TableView, moments: readonly Moment[], key: string, onMoment: (name: string) => void): (name: string) => boolean {
  const list = [...moments].sort((a, b) => a.at - b.at);
  const n = useBeats(
    table,
    list.map((m) => m.at),
    (i) => onMoment(list[i].name),
    key,
  );
  return (name) => list.slice(0, n).some((m) => m.name === name);
}

/**
 * Something the server counts has gone up: calls `onNews` once, and returns
 * how many of the `steps` (in seconds) have gone by since this TV heard of it.
 * A TV that has just been opened has no news: all of them have gone by.
 */
export function useNews(count: number, steps: readonly number[], onNews: () => void): number {
  const [stage, setStage] = useState(steps.length);
  const tell = useRef(onNews);
  const reel = useRef<ReturnType<typeof newsreel> | null>(null);
  useLayoutEffect(() => {
    tell.current = onNews;
  });
  useLayoutEffect(() => {
    reel.current ??= newsreel(steps, setStage, () => tell.current());
    reel.current.hear(count);
    // The steps are the same all night.
  }, [count]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => reel.current?.stop(), []);
  return stage;
}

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

/** Scene units as a CSS move. */
export const move = (x: number, y: number, extra = ""): string => `translate(${(x / 16).toFixed(3)}rem,${(y / 16).toFixed(3)}rem)${extra}`;
