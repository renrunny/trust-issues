"use client";

/** What the TV's screens share: which question is up while the curtain closes, and a cheap way to move things. */

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from "react";
import type { PlayerId, TableView } from "@/hub/contract";
import { useFrames, usePlayhead } from "@/party";
import type { View } from "./rules";

/** The curtain takes this long to close, and the same to open again. In seconds. */
export const CURTAIN = 0.42;
/** Calm mode fades to the dark curtain instead. */
export const FADE = 0.22;

/** The sound check and question 1 are one scene; then one for every question, and one for the end. */
const sceneOf = (view: View): number => (view.phase === "over" ? view.of + 1 : view.n);

/**
 * The screen to draw. When the next question has begun it goes on showing the
 * last one until the curtain is shut, so that people get clean faces and whole
 * fridges where nobody sees it.
 */
export function useScene(view: View, table: TableView): { view: View; table: TableView; scene: number; changing: boolean } {
  const scene = sceneOf(view);
  const [now, setNow] = useState({ view, table, scene });
  const [old, setOld] = useState<{ view: View; table: TableView; scene: number } | null>(null);
  if (now.view !== view || now.table !== table) {
    if (now.scene !== scene) setOld(now);
    setNow({ view, table, scene });
  }
  const { calm } = table;
  useEffect(() => {
    if (!old) return;
    const timer = setTimeout(() => setOld(null), (calm ? FADE : CURTAIN) * 1000);
    return () => clearTimeout(timer);
  }, [old, calm]);
  return { ...(old ?? { view, table, scene }), changing: old !== null };
}

/**
 * The playhead a few times a second, for text that follows the clock. A clock
 * that has only just started reads 0 here at once, and not for one more
 * picture what the old one left behind.
 */
export function useSecond(view: View, table: TableView, on: boolean): number {
  const key = `${view.n}:${view.phase}:${view.from}`;
  const playhead = usePlayhead(table);
  const [now, setNow] = useState({ key, t: 0 });
  useEffect(() => {
    if (!on) return;
    let last = -1;
    const read = () => {
      const t = Math.floor(playhead() * 4) / 4;
      if (t !== last) setNow({ key, t: (last = t) });
    };
    const timer = setInterval(read, 50);
    return () => clearInterval(timer);
  }, [on, key, playhead]);
  return now.key === key ? now.t : 0;
}

/**
 * Whether the hub has put the names below the stage in two rows. It does that
 * for many people and for long names, by a rule of its own, so we look.
 */
export function useTwoRows(table: TableView): boolean {
  const names = table.seats.map((s) => s.name).join(" ");
  const [two, setTwo] = useState(table.seats.length > 8);
  useEffect(() => {
    const row = document.querySelectorAll<HTMLElement>('[data-testid^="player-"]');
    const [first, last] = [row[0], row[row.length - 1]];
    // At the end the names are somewhere else, and nobody has to stand above theirs.
    if (!first) return;
    const watch = new ResizeObserver(() => last.isConnected && setTwo(last.offsetTop > first.offsetTop + first.offsetHeight / 2));
    watch.observe(last);
    return () => watch.disconnect();
  }, [names]);
  return two;
}

/** Who has joined a list within the last second. `onNew` hears about it; `first` is true for a list that was there when the screen opened. */
export function useFresh(list: readonly PlayerId[], onNew: (first: boolean) => void): PlayerId[] {
  const key = list.join(" ");
  const [fresh, setFresh] = useState<string>("");
  const seen = useRef<string[] | null>(null);
  const call = useRef(onNew);
  useEffect(() => {
    call.current = onNew;
  });
  useEffect(() => {
    const all = key ? key.split(" ") : [];
    const news = all.filter((id) => !seen.current?.includes(id));
    const first = seen.current === null;
    seen.current = all;
    if (!news.length) return;
    call.current(first);
    if (first) return;
    const timers = [setTimeout(() => setFresh(news.join(" ")), 0), setTimeout(() => setFresh((f) => (f === news.join(" ") ? "" : f)), 1000)];
    return () => timers.forEach(clearTimeout);
  }, [key]);
  return useMemo(() => (fresh ? fresh.split(" ") : []), [fresh]);
}

/** A whole number that follows the clock, and only draws again when it changes. */
export function useSeconds(table: TableView, read: () => number): number {
  const [n, setN] = useState(0);
  const last = useRef(0);
  useFrames(table, () => {
    const now = read();
    if (now === last.current) return;
    last.current = now;
    setN(now);
  });
  return n;
}

/** Keeps the opacity of something at `to` and fades there when that changes. Calm mode switches CSS transitions off, and a lamp that fades is what it wants, so this goes past them. */
export function useFade<E extends HTMLElement | SVGElement>(to: number, seconds = 0.35): RefObject<E | null> {
  const ref = useRef<E>(null);
  const was = useRef<number | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || was.current === to) return;
    const from = was.current === null ? to : Number(getComputedStyle(el).opacity);
    was.current = to;
    el.style.opacity = String(to);
    if (from !== to) el.animate?.([{ opacity: from }, { opacity: to }], { duration: seconds * 1000 });
  }, [to, seconds]);
  return ref;
}

const written = new WeakMap<Element, Record<string, string>>();

/** Sets a style (or an attribute that starts with data-) of something on the page, but only when it differs from last time. */
export function put(el: HTMLElement | SVGElement | null | undefined, what: "transform" | "opacity" | "z-index" | `data-${string}`, value: string): void {
  if (!el) return;
  let last = written.get(el);
  if (!last) written.set(el, (last = {}));
  if (last[what] === value) return;
  last[what] = value;
  if (what.startsWith("data-")) el.setAttribute(what, value);
  else el.style.setProperty(what, value);
}

/** Station units (16 to the em) as a CSS move. */
export const shift = (x: number, y: number, extra = ""): string => `translate(${(x / 16).toFixed(3)}em,${(y / 16).toFixed(3)}em)${extra}`;
