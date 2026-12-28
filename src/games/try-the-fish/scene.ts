"use client";

/** What the screens share: which picture is up while the light goes out between two of them, and a cheap way to move things. */

import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import type { TableView } from "@/hub/contract";
import type { View } from "./rules";

/** The light goes out, and comes on again in the next picture. In seconds, each. */
export const DARK = 0.17;

/** The jobs of a meal, its plates, and every page to read are pictures of their own. */
const sceneOf = (v: View): string => {
  const part = v.phase === "seat" || v.phase === "sell" ? "bar" : v.phase === "lock" || v.phase === "lift" ? "table" : v.phase;
  return part === "bill" || part === "over" ? part : `${v.meal}:${part}`;
};

/** The view to draw: the last picture's until it is dark. */
export function useScene(view: View, table: TableView): { view: View; table: TableView; scene: string; dark: boolean } {
  const scene = sceneOf(view);
  const [now, setNow] = useState({ view, table, scene });
  const [old, setOld] = useState<{ view: View; table: TableView; scene: string } | null>(null);
  if (now.view !== view || now.table !== table) {
    // The lids come down fast: that is a cut, not a fade.
    if (now.scene !== scene && !scene.endsWith("table")) setOld(now);
    setNow({ view, table, scene });
  }
  useEffect(() => {
    if (!old) return;
    const timer = setTimeout(() => setOld(null), DARK * 1000);
    return () => clearTimeout(timer);
  }, [old]);
  return { ...(old ?? { view, table, scene }), dark: old !== null };
}

/** Keeps the opacity of something at `to` and fades there when that changes. Calm mode switches CSS transitions off, and a fade is what it wants, so this goes past them. */
export function useFade<E extends HTMLElement | SVGElement>(to: number, seconds = 0.3, from?: number): RefObject<E | null> {
  const ref = useRef<E>(null);
  const was = useRef<number | null>(from ?? null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || was.current === to) return;
    const start = was.current === null ? to : el.style.opacity === "" ? was.current : Number(getComputedStyle(el).opacity);
    was.current = to;
    el.style.opacity = String(to);
    if (start !== to) el.animate?.([{ opacity: start }, { opacity: to }], { duration: seconds * 1000 });
  }, [to, seconds]);
  return ref;
}

const written = new WeakMap<Element, Record<string, string>>();

/** Sets a style (or, with `at`, the transform of a piece of a drawing) of something on the page, but only when it differs from last time. */
export function put(el: HTMLElement | SVGElement | null | undefined, what: "transform" | "opacity" | "visibility" | "at", value: string): void {
  if (!el) return;
  let last = written.get(el);
  if (!last) written.set(el, (last = {}));
  if (last[what] === value) return;
  last[what] = value;
  if (what === "at") el.setAttribute("transform", value);
  else el.style.setProperty(what, value);
}

/** Units of the stage, 16 to the rem. */
export const u = (n: number): string => `${(n / 16).toFixed(4)}rem`;
export const at = (x: number, y: number, more = ""): string => `translate(${u(x)}, ${u(y)})${more}`;
