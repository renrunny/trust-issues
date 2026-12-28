/**
 * Gin: where every card of a hand lies on a phone, in widths of a card. My own
 * hand has two rows, sets and runs first; a hand that is shown has one.
 */

import type { Card } from "@/cards/cards";

export interface Spot {
  card: Card;
  x: number;
  row: number;
  /** Which set or run it belongs to. Null for a loose card. */
  meld: number | null;
}

/** What holds a set or a run together: from where, and how wide. */
export interface Clasp {
  x: number;
  w: number;
  row: number;
}

export interface Laid {
  spots: Spot[];
  clasps: Clasp[];
}

interface Bunch {
  cards: readonly Card[];
  meld: number | null;
}

/** How wide a phone is, in cards: my own are larger than those that are shown. */
export const HAND_WIDE = 5.9;
export const SHOWN_WIDE = 7.1;
/** Kept free at the end of my second row, for the number of loose points. */
export const NUMBER_WIDE = 1.5;
const GAP = 0.32;
/** What holds a set together is this much larger than its cards. */
export const RIM = 0.08;

/** From one card of a bunch to the next, if all of them have to fit. */
function stepFor(row: readonly Bunch[], wide: number, most: number): number {
  const more = row.reduce((n, b) => n + b.cards.length - 1, 0);
  return more ? Math.min(most, (wide - 2 * RIM - row.length - (row.length - 1) * GAP) / more) : most;
}

function layRow(row: readonly Bunch[], at: number, wide: number, most: number, centred: boolean): Laid {
  const step = stepFor(row, wide, most);
  const spots: Spot[] = [];
  const clasps: Clasp[] = [];
  let x = 0;
  for (const { cards, meld } of row) {
    cards.forEach((card, i) => spots.push({ card, x: x + i * step, row: at, meld }));
    const w = 1 + (cards.length - 1) * step;
    if (meld !== null) clasps.push({ x, w, row: at });
    x += w + GAP;
  }
  const off = centred ? Math.max(0, (wide - (x - GAP)) / 2) : RIM;
  return { spots: spots.map((s) => ({ ...s, x: s.x + off })), clasps: clasps.map((c) => ({ ...c, x: c.x + off })) };
}

const bunches = (melds: readonly (readonly Card[])[], loose: readonly Card[]): Bunch[] => [...melds.map((cards, meld) => ({ cards, meld })), ...(loose.length ? [{ cards: loose, meld: null }] : [])];

const both = (a: Laid, b: Laid): Laid => ({ spots: [...a.spots, ...b.spots], clasps: [...a.clasps, ...b.clasps] });

/** Every way to cut a hand in two rows without tearing a set or a run apart. */
function cuts(all: readonly Bunch[]): [Bunch[], Bunch[]][] {
  const out: [Bunch[], Bunch[]][] = all.map((_, i) => [all.slice(0, i), all.slice(i)]);
  const last = all.at(-1);
  if (last?.meld === null) for (let i = 1; i < last.cards.length; i++) out.push([[...all.slice(0, -1), { cards: last.cards.slice(0, i), meld: null }], [{ cards: last.cards.slice(i), meld: null }]]);
  return out.filter(([first]) => first.length);
}

const MOST = 0.8;

/** My own hand. Loose cards have the second row to themselves whenever that leaves enough of every card to see. */
export function layHand(melds: readonly (readonly Card[])[], loose: readonly Card[]): Laid {
  const all = bunches(melds, loose);
  const second = HAND_WIDE - NUMBER_WIDE;
  const worth = ([a, b]: [Bunch[], Bunch[]]) => Math.min(stepFor(a, HAND_WIDE, MOST), stepFor(b, second, MOST)) + (a.every((x) => x.meld !== null) && b.every((x) => x.meld === null) ? 0.15 : 0);
  const ways = cuts(all);
  if (!ways.length) return layRow(all, 0, HAND_WIDE, MOST, true);
  const [a, b] = ways.reduce((best, way) => (worth(way) > worth(best) + 1e-9 ? way : best));
  return both(layRow(a, 0, HAND_WIDE, MOST, true), layRow(b, 1, second, MOST, true));
}

/** So little of a card still tells what it is. */
const LEAST = 0.32;

/** How many cards wide the phone has to be for this hand: more than usual, so with smaller cards, if a lot has been laid off on it. */
export function widthOf(melds: readonly (readonly Card[])[], loose: readonly Card[]): number {
  const all = bunches(melds, loose);
  const more = all.reduce((n, b) => n + b.cards.length - 1, 0);
  return Math.max(SHOWN_WIDE, 2 * RIM + all.length + (all.length - 1) * GAP + more * LEAST);
}

/** A hand on the table: one row, from the left. */
export const layShown = (melds: readonly (readonly Card[])[], loose: readonly Card[], row: number, wide: number): Laid => layRow(bunches(melds, loose), row, wide, 0.6, false);
