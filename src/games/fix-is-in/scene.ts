"use client";

/** What the TV's screens share: which picture is up, and a cheap way to move things. */

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { TableView } from "@/hub/contract";
import { useFrames, usePlayhead } from "@/party";
import type { View } from "./rules";

/** Half the time a cloth takes to go by. Whatever changes, changes behind it. */
const HALF = 0.24;

export type Place = "paddock" | "track" | "board" | "parade";

/** The place, and which race: when this changes, a cloth goes by. */
export function sceneOf(view: Pick<View, "phase" | "race">): { place: Place; key: string } {
  const place: Place = view.phase === "race" || view.phase === "replay" ? "track" : view.phase === "points" ? "board" : view.phase === "over" ? "parade" : "paddock";
  return { place, key: `${place}:${view.race}` };
}

/**
 * The screen to draw. When the next scene has begun it goes on showing the
 * last one for a quarter of a second, until the cloth covers everything. The
 * place and the people in it both ask this, so they change together.
 */
export function useScene(view: View, table: TableView): { view: View; table: TableView } {
  const { key } = sceneOf(view);
  const [now, setNow] = useState({ view, table, key });
  const [old, setOld] = useState<{ view: View; table: TableView } | null>(null);
  if (now.view !== view || now.table !== table) {
    if (now.key !== key) setOld(now);
    setNow({ view, table, key });
  }
  useEffect(() => {
    if (!old) return;
    const timer = setTimeout(() => setOld(null), HALF * 1000);
    return () => clearTimeout(timer);
  }, [old]);
  return old ?? { view, table };
}

/**
 * useFrames, and once more right after React has put something on the page:
 * a new scene must never be seen for a frame with everybody in one corner, nor
 * be moved for a frame by the rules of the one before.
 */
export function useDrawing(table: TableView, draw: (t: number) => void): void {
  const playhead = usePlayhead(table);
  const latest = useRef(draw);
  useLayoutEffect(() => {
    latest.current = draw;
    draw(playhead());
  });
  useFrames(table, (t) => latest.current(t));
}

/** Seconds on a clock that only goes forward, for whatever moves without meaning anything by it. */
export const ticking = (): number => performance.now() / 1000;

type What = "transform" | "display" | "opacity" | "z-index" | "d" | "at" | "stroke";
const written = new WeakMap<Element, Partial<Record<What, string>>>();

/** Sets a style (or an attribute) of something on the page, but only when it differs from last time. */
export function put(el: HTMLElement | SVGElement | null | undefined, what: What, value: string): void {
  if (!el) return;
  let last = written.get(el);
  if (!last) written.set(el, (last = {}));
  if (last[what] === value) return;
  last[what] = value;
  if (what === "at") el.setAttribute("transform", value);
  else if (what === "d" || what === "stroke") el.setAttribute(what, value);
  else el.style.setProperty(what, value);
}

/** Scene units as a CSS move. A tenth of a unit is finer than any TV. */
export const move = (x: number, y: number, extra = ""): string => `translate(${(x / 16).toFixed(3)}rem,${(y / 16).toFixed(3)}rem)${extra}`;
