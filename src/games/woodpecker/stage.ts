/** Where everybody stands, and what the show knows about time. Pure: no drawing, no songs. */

import type { PlayerId } from "@/hub/contract";
import type { View } from "./rules";

/** A place on the stump: feet at (x, y), `size` is the width of a figure. All in scene units. */
export interface Spot {
  x: number;
  y: number;
  size: number;
  /** Stands behind the front row. */
  back?: boolean;
  /** How much room they have to themselves, from left to right. */
  room: number;
}

/** Figures are drawn at this size and scaled down from there, so that nothing is painted twice. */
export const FIGURE = 210;

/** Two rows from this many people on. */
const ONE_ROW = 6;

/**
 * Everybody in a line along the front of the stump, with room for a crate at
 * their side. `low`: the titles hang above, so the figures have to stay small.
 */
export function lineup(n: number, low: boolean): Spot[] {
  const tall = low ? 156 : 206;
  if (n <= ONE_ROW) {
    const room = Math.min(300, 1130 / n);
    return Array.from({ length: n }, (_, i) => ({ x: 616 + (i - (n - 1) / 2) * room - room * 0.13, y: 498, size: Math.min(tall, room * 0.72), room }));
  }
  const back = Math.ceil(n / 2);
  const room = 1130 / back;
  const row = (count: number, y: number, tall: number, behind: boolean): Spot[] =>
    Array.from({ length: count }, (_, i) => ({ x: 616 + (i - (count - 1) / 2) * room - room * 0.13, y, size: Math.min(tall, room * 0.54), room, ...(behind ? { back: true } : {}) }));
  return [...row(back, low ? 412 : 396, low ? 106 : 128, true), ...row(n - back, 520, low ? 100 : 116, false)];
}

/** Beside somebody: where their crate stands, and how big it is. */
export const beside = (s: Spot): { x: number; y: number; k: number } => ({ x: s.x + s.size * 0.4 + 56 * Math.min(0.95, s.size / 190), y: s.y + 6, k: Math.min(0.95, s.size / 190) });

/** The others, on and around the fallen log. `low`: under the titles, or under what they had heard. */
export function bench(n: number, low: boolean): Spot[] {
  const from = 520;
  const wide = 690;
  const row = (count: number, of: number, y: number, size: number, shift: number): Spot[] =>
    Array.from({ length: count }, (_, i) => ({ x: from + (wide / of) * (i + 0.5 + shift), y, size, room: wide / of }));
  if (n <= 5) return row(n, Math.max(n, 3), 494, Math.min(low ? 156 : 194, (wide / n) * (low ? 1.06 : 1.16)), n < 3 ? (3 - n) / 2 : 0);
  const back = Math.ceil(n / 2);
  const size = Math.min(low ? 108 : 118, (wide / back) * 0.82);
  return [...row(back, back, 416, size, 0).map((s) => ({ ...s, back: true })), ...row(n - back, back, 522, size * 0.92, back > n - back ? 0.5 : 0.25)];
}

/** Behind the table. */
export const SEAT = { x: 240, size: 200 } as const;
/** The bird's three places: at the table, on its podium, and the hole (see HOLE in world.tsx). */
export const PERCH = { desk: { x: 164, y: 384 }, podium: { x: 330, y: 300 } } as const;

/** Who stands where in this phase. */
export function places(view: View, ids: readonly PlayerId[]): { shot: "lineup" | "turn" | "round"; at: Record<PlayerId, Spot> } {
  const { phase, performer, last } = view;
  if (last || phase === "last") {
    // The richest on the left, as on any other table.
    const order = ids.slice().sort((a, b) => (view.scores[b] ?? 0) - (view.scores[a] ?? 0) || ids.indexOf(a) - ids.indexOf(b));
    const spots = lineup(order.length, true);
    return { shot: "round", at: Object.fromEntries(order.map((id, i) => [id, spots[i]])) };
  }
  if (phase === "voice" || phase === "song" || !performer) {
    const spots = lineup(ids.length, false);
    return { shot: "lineup", at: Object.fromEntries(ids.map((id, i) => [id, spots[i]])) };
  }
  const others = ids.filter((id) => id !== performer);
  const spots = bench(others.length, phase === "replay" || phase === "tail" || phase === "reveal");
  return { shot: "turn", at: { ...Object.fromEntries(others.map((id, i) => [id, spots[i]])), [performer]: { x: SEAT.x, y: 452, size: SEAT.size, room: 300 } } };
}

/** Which note is sounding at `t`, or -1. `at` in seconds, ascending. */
export function current(at: readonly number[], t: number): number {
  let i = -1;
  while (i + 1 < at.length && at[i + 1] <= t) i++;
  return i;
}

/** What people took it for: one bubble a title, the most popular mistakes first. */
export function mistakes(instead: Readonly<Record<PlayerId, string>>, order: readonly PlayerId[]): { title: string; who: PlayerId[] }[] {
  const by = new Map<string, PlayerId[]>();
  for (const id of order) if (instead[id]) by.set(instead[id], [...(by.get(instead[id]) ?? []), id]);
  return [...by].map(([title, who]) => ({ title, who })).sort((a, b) => b.who.length - a.who.length);
}

/** "Jin-", "gle", "bells": the words, each with its syllables and the number of its first one. */
export function wordsOf(syllables: readonly string[]): { from: number; parts: string[] }[] {
  const words: { from: number; parts: string[] }[] = [];
  syllables.forEach((s, i) => {
    if (i > 0 && syllables[i - 1].endsWith("-")) words[words.length - 1].parts.push(s);
    else words.push({ from: i, parts: [s] });
  });
  return words;
}

/** Only one light is on: everybody listens to a phone. It ends with the first note that the room hears. */
export const isDark = (view: View): boolean => view.phase === "live" && !(view.pass === 2 && !!view.begun && !!view.performer && !view.quiet.includes(view.performer));
