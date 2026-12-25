/**
 * What people took the song for: bubbles over their heads or, when there are
 * too many, a list. It is worked out here and not by the browser, because their
 * faces are right below it and the words of the song right above. Pure.
 */

import type { PlayerId } from "@/hub/contract";
import { ems } from "@/hub/kit";
import type { Spot } from "./stage";

/** One title, and everybody who had it. */
export interface Mistake {
  title: string;
  who: PlayerId[];
}

/** The most popular ones first. */
export function mistakes(instead: Readonly<Record<PlayerId, string>>, order: readonly PlayerId[]): Mistake[] {
  const by = new Map<string, PlayerId[]>();
  for (const id of order) if (instead[id]) by.set(instead[id], [...(by.get(instead[id]) ?? []), id]);
  return [...by].map(([title, who]) => ({ title, who })).sort((a, b) => b.who.length - a.who.length);
}

/* ------------------------------------------------------------------ */
/* Bubbles                                                             */
/* ------------------------------------------------------------------ */

/** Their type in rem. Then, in units: what is around the words, a line, how wide one may get, how far to the right its middle may be, and how far aside it may move for a neighbor. */
export const BUBBLE = { type: 1.45, air: 40, line: 26, widest: 290, right: 1096, aside: 14 } as const;
/** With less room than this, somebody's bubble may be as wide as it likes and goes over the next one. */
const TIGHT = 190;

/** The tail points at (x, y). */
export interface Bubble {
  id: PlayerId;
  x: number;
  y: number;
  lines: string[];
}

const wide = (lines: readonly string[]) => Math.max(...lines.map(ems)) * BUBBLE.type * 16 + BUBBLE.air;
const high = ({ lines }: Bubble) => lines.length * BUBBLE.line + 26;

/** In as few lines as fit into a bubble this wide, three at most, broken where the widest is narrowest. CSS would balance them too, but leave the bubble as wide as before. */
function folded(title: string, width: number): string[] {
  const words = title.split(" ");
  const cut = (from: number, lines: number): string[] =>
    lines === 1 || from >= words.length - 1
      ? [words.slice(from).join(" ")]
      : Array.from({ length: words.length - from - 1 }, (_, i) => [words.slice(from, from + i + 1).join(" "), ...cut(from + i + 1, lines - 1)]).reduce((a, b) => (wide(b) < wide(a) ? b : a));
  const all = [1, 2, 3].map((n) => cut(0, n));
  return all.find((lines) => wide(lines) <= width) ?? all[2];
}

/** One for everybody who was wrong, clear of the others'. */
export function bubbles(wrong: readonly Mistake[], spots: Readonly<Record<PlayerId, Spot>>): Bubble[] {
  const all = wrong.flatMap(({ title, who }) => who.map((id) => ({ id, title, ...spots[id] }))).sort((a, b) => a.x - b.x);
  const out = all.map(({ id, title, x, y, size, room }): Bubble => ({ id, x: Math.min(BUBBLE.right, x), y: y - size - 4, lines: folded(title, room < TIGHT ? BUBBLE.widest : Math.min(BUBBLE.widest, room * 0.98)) }));
  /** The air between two of them. */
  const between = (a: Bubble | undefined, b: Bubble | undefined) => (a && b ? b.x - a.x - (wide(a.lines) + wide(b.lines)) / 2 : Infinity);
  out.forEach((one, i) => {
    // Two lines are better than three, if the neighbors leave enough room.
    const wider = { ...one, lines: folded(all[i].title, BUBBLE.widest) };
    const [left, right] = [between(out[i - 1], wider), between(wider, out[i + 1])];
    const aside = Math.max(0, -left) - Math.max(0, -right);
    if (wider.lines.length < one.lines.length && left + right >= 0 && Math.abs(aside) <= BUBBLE.aside && one.x + aside <= BUBBLE.right) out[i] = { ...wider, x: one.x + aside };
    const before = out[i - 1];
    if (before && before.y === out[i].y && between(before, out[i]) < -0.5) out[i].y -= high(before) + 4;
  });
  return out;
}

/** Where the highest of them ends. */
export const topOf = (all: readonly Bubble[]): number => Math.min(...all.map((b) => b.y - high(b)));

/* ------------------------------------------------------------------ */
/* The list                                                            */
/* ------------------------------------------------------------------ */

/** As wide as this (units), no longer than three lines, and "and 2 more" needs room as well. */
export const LIST = { width: 726, gap: 5, lines: 3, more: 150 } as const;

const across = (line: readonly Mistake[]) => line.reduce((n, { title, who }) => n + 52 + 10 * Math.min(2, who.length - 1) + ems(title) * 23.5 + LIST.gap, 0);

/** Line by line, and how many are left over. */
export function listOf(wrong: readonly Mistake[]): { lines: Mistake[][]; more: number } {
  const lines: Mistake[][] = [];
  for (const m of wrong) {
    const last = lines.at(-1);
    if (last && across([...last, m]) <= LIST.width) last.push(m);
    else lines.push([m]);
  }
  if (lines.length <= LIST.lines) return { lines, more: 0 };
  const shown = lines.slice(0, LIST.lines);
  const last = shown[LIST.lines - 1];
  while (last.length > 1 && across(last) + LIST.more > LIST.width) last.pop();
  return { lines: shown, more: wrong.length - shown.flat().length };
}
