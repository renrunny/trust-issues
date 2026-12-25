"use client";

/** What the TV's parts share: a cheap way to move things, what has happened so far, and who is new. */

import { useCallback, useEffect, useRef, useState } from "react";
import type { TableView } from "@/hub/contract";
import { useBeats } from "@/party";
import type { Beat } from "./stage";

/** Calm mode fades from one picture to the next. In milliseconds. */
export const FADE = 420;

const written = new WeakMap<Element, Record<string, string>>();

/** Sets a style of something on the page, but only when it differs from last time. */
export function put(el: HTMLElement | SVGElement | null | undefined, what: "transform" | "display" | "opacity" | "z-index", value: string): void {
  if (!el) return;
  let last = written.get(el);
  if (!last) written.set(el, (last = {}));
  if (last[what] === value) return;
  last[what] = value;
  el.style.setProperty(what, value);
}

/** Scene units as a CSS move. A tenth of a unit is finer than any TV. */
export const move = (x: number, y: number, extra = ""): string => `translate(${(x / 16).toFixed(3)}rem,${(y / 16).toFixed(3)}rem)${extra}`;

const APPEAR = [{ opacity: 0 }, { opacity: 1 }];

/** For calm mode, where the style sheets of the hub have switched every other movement off. */
export const fadeIn = (el: Element | null | undefined): void => void el?.animate?.(APPEAR, { duration: FADE });

/** Fades something in when it is new, and again whenever `key` changes. Only in calm mode. */
export function useFadeIn<T extends Element>(calm: boolean, key: string | number | boolean = ""): React.RefObject<T | null> {
  const ref = useRef<T>(null);
  useEffect(() => {
    if (calm) fadeIn(ref.current);
  }, [calm, key]);
  return ref;
}

/** Paper that doesn't matter any more goes gray. The style sheet does that by itself, except in calm mode, where it has to be a fade. */
export function useGray(ref: React.RefObject<Element | null>, calm: boolean, gray: boolean): void {
  const was = useRef(gray);
  useEffect(() => {
    if (was.current === gray) return;
    was.current = gray;
    const [from, to] = gray ? ["#fff1d6", "#bdb3a0"] : ["#bdb3a0", "#fff1d6"];
    if (calm) ref.current?.animate?.([{ background: from }, { background: to }], { duration: FADE });
  }, [ref, calm, gray]);
}

export type Refs<T> = React.RefObject<Record<string, T | null>>;
export const useRefs = <T,>(): Refs<T> => useRef<Record<string, T | null>>({});

/** Runs through a show. `past(name)` says whether a beat has been, and `onBeat` hears of each as it comes. */
export function useShow(table: TableView, beats: readonly Beat[], key: string, onBeat: (name: string) => void): (name: string) => boolean {
  const n = useBeats(
    table,
    beats.map((b) => b.at),
    (i) => onBeat(beats[i].name),
    key,
  );
  return (name) => beats.some((b, i) => i < n && b.name === name);
}

/** Calls back for whatever is new in a list. What was in it when the screen opened, isn't. */
export function useNews(list: readonly string[], onNew: (fresh: string[]) => void): void {
  const known = useRef<readonly string[] | null>(null);
  const call = useRef(onNew);
  useEffect(() => {
    call.current = onNew;
  });
  const key = list.join(" ");
  useEffect(() => {
    const now = key ? key.split(" ") : [];
    const before = known.current;
    known.current = now;
    if (!before) return;
    const fresh = now.filter((x) => !before.includes(x));
    if (fresh.length) call.current(fresh);
  }, [key]);
}

/** Timeouts that end with the component. */
export function useLater(): (seconds: number, then: () => void) => void {
  const running = useRef(new Set<ReturnType<typeof setTimeout>>());
  useEffect(() => {
    const all = running.current;
    return () => all.forEach(clearTimeout);
  }, []);
  return useCallback((seconds, then) => {
    const id = setTimeout(() => {
      running.current.delete(id);
      then();
    }, seconds * 1000);
    running.current.add(id);
  }, []);
}

/** The newest value that counted. For whatever has to stay on screen a little longer than the rules talk about it. */
export function useLast<T>(value: T, counts: boolean): T | null {
  const [last, setLast] = useState<T | null>(counts ? value : null);
  if (counts && last !== value) setLast(value);
  return counts ? value : last;
}
