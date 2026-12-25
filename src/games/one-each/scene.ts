"use client";

/** What the TV's screens share: which picture is up, what has happened in it, and a cheap way to move things. */

import { useEffect, useState } from "react";
import type { TableView } from "@/hub/contract";
import { useBeats } from "@/party";
import type { View } from "./rules";

/** From the moment the curtain starts to close until it covers everything. See one-each.css. */
const CLOSED = 0.3;
/** Calm mode has no curtain: the old picture waits this long, and what is new in the next one fades in. */
const CALM_CUT = 0.05;
/** And how long that takes. */
const FADE = 0.35;

/** The warm-up, a set, or the end. Between two of them the curtain closes. */
export const sceneOf = (view: View): number => (view.phase === "over" ? view.of + 1 : view.n);

/**
 * The screen to draw. When the next set has begun it goes on showing the last
 * one until the curtain is closed, so that everything changes behind it.
 */
export function useScene(view: View, table: TableView): { view: View; table: TableView; scene: number } {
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
    const timer = setTimeout(() => setOld(null), (calm ? CALM_CUT : CLOSED) * 1000);
    return () => clearTimeout(timer);
  }, [old, calm]);
  return old ?? { view, table, scene };
}

export interface Moment {
  at: number;
  /** "drum:1", "hit:2", "down:p3". */
  name: string;
  /** From now on this is the line on the TV. */
  say?: string;
}

/**
 * Runs through a phase's moments. `past(name)` says whether one has been, and
 * `onMoment` hears of each as it comes. `until` is when the next one is due:
 * nothing should be drawn beyond it, or a TV that is late would show the end of
 * the story with the faces from its beginning.
 */
export function useMoments(table: TableView, moments: readonly Moment[], key: string, onMoment: (name: string) => void): { past: (name: string) => boolean; count: (start: string) => number; line: string | null; until: number } {
  const n = useBeats(
    table,
    moments.map((m) => m.at),
    (i) => onMoment(moments[i].name),
    key,
  );
  const been = moments.slice(0, n);
  return {
    past: (name) => been.some((m) => m.name === name),
    count: (start) => been.filter((m) => m.name.startsWith(start)).length,
    line: been.findLast((m) => m.say !== undefined)?.say ?? null,
    until: moments[n]?.at ?? Infinity,
  };
}

const written = new WeakMap<Element, Record<string, string>>();

/** Sets a style (or a data attribute) of something on the page, but only when it differs from last time. True if it has changed, and wasn't just set for the first time. */
export function put(el: HTMLElement | SVGElement | null | undefined, what: "transform" | "visibility" | "z-index" | `data-${string}`, value: string): boolean {
  if (!el) return false;
  let last = written.get(el);
  if (!last) written.set(el, (last = {}));
  const was = last[what];
  if (was === value) return false;
  last[what] = value;
  if (what.startsWith("data-")) el.setAttribute(what, value);
  else el.style.setProperty(what, value);
  return was !== undefined;
}

/** Calm mode: whatever is in a new place fades in there, and nothing else changes. */
export const appear = (el: HTMLElement | null | undefined): void => void el?.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: FADE * 1000 });

/** Scene units as a CSS move. A tenth of a unit is finer than any TV. */
export const move = (x: number, y: number, extra = ""): string => `translate(${(x / 16).toFixed(3)}rem,${(y / 16).toFixed(3)}rem)${extra}`;

/** The same number for the same things, from 0 up to `of`. Decides who looks at whom, on every screen alike. */
export function pick(of: number, ...seeds: (number | string)[]): number {
  let h = 2166136261;
  for (const c of seeds.join(":")) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return ((h ^ (h >>> 15)) >>> 0) % Math.max(1, of);
}

/** Pushes the names of a row apart until none covers another, and all of them are on the TV. One with `near` stays that close to its place, or it would seem to be somebody else's. */
export function makeRoom(row: { x: number; wide: number; near?: number }[]): void {
  const wanted = new Map(row.map((r) => [r, r.x]));
  row.sort((a, b) => a.x - b.x);
  for (let round = 0; round < 12; round++) {
    for (let i = 1; i < row.length; i++) {
      const over = row[i - 1].x + row[i - 1].wide / 2 + 6 - (row[i].x - row[i].wide / 2);
      if (over > 0) {
        row[i - 1].x -= over / 2;
        row[i].x += over / 2;
      }
    }
    for (const r of row) {
      if (r.near !== undefined) r.x = Math.min(wanted.get(r)! + r.near, Math.max(wanted.get(r)! - r.near, r.x));
      r.x = Math.min(1232 - r.wide / 2, Math.max(r.wide / 2 - 16, r.x));
    }
  }
}

/** "Theresa" for "Aunt Theresa", "Samantha" for "Samantha Jones", unless that could be somebody else. Then the whole name, whatever it takes. */
export function shortName(name: string, everybody: readonly string[]): string {
  const words = name.split(" ").filter(Boolean);
  if (words.length < 2) return name;
  const short = /^(aunt|auntie|uncle|grandma|grandpa|granny|gramps|nana|papa|cousin|the)$/i.test(words[0]) ? words[1] : words[0];
  return everybody.some((n) => n !== name && n.split(" ").includes(short)) ? name : short;
}
