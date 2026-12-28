/**
 * The room on a phone held upright: what goes where, in the units of
 * <PocketScene> (390 wide, whatever height is left). Pure arithmetic.
 *
 * From the top: the question beside the lamp, the committee on the wall, the
 * candidates on their steps, and at the bottom the near edge of the bar with my
 * coaster on it, under my thumb.
 */

import { ems } from "@/hub/kit/text";
import type { Figure } from "./pose";

export const WIDE = 390;

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
/** One of the steps: the ground its cards stand on, and from where to where it goes. */
export interface Riser {
  y: number;
  x: number;
  w: number;
}
/** Where a card stands: the middle between its feet. `side` is the side on which we see its back, towards the middle of the room. */
export interface Slot {
  x: number;
  y: number;
  side: -1 | 1;
}

const clamp = (n: number, low: number, high: number): number => Math.min(high, Math.max(low, n));

/* ------------------------------------------------------------------ */
/* Words                                                               */
/* ------------------------------------------------------------------ */

const SPACE = 0.27;
/** How high a line is, of its type size. */
export const LINE = 1.1;

function linesAt(words: readonly number[], width: number): number {
  let [lines, at] = [1, 0];
  for (const word of words) {
    if (at > 0 && at + SPACE + word > width) [lines, at] = [lines + 1, word];
    else at += (at > 0 ? SPACE : 0) + word;
  }
  return lines;
}
/** ems() comes out a little short for whole sentences. */
const measured = (text: string): number[] => text.split(" ").map((word) => ems(word) * 1.05);
export const linesOf = (text: string, w: number, size: number): number => linesAt(measured(text), w / size);

/** The largest type at which these sentences fit a box, each beginning on a line of its own. */
export function fitIn(sentences: string | readonly string[], { w, h }: Pick<Box, "w" | "h">, most: number, least = 13): number {
  const said = [sentences].flat().map(measured);
  const longest = Math.max(...said.flat());
  for (let size = most; size > least; size -= 0.5) {
    if (longest * size <= w && said.reduce((n, words) => n + linesAt(words, w / size), 0) * size * LINE <= h) return size;
  }
  return least;
}

/* ------------------------------------------------------------------ */
/* The room                                                            */
/* ------------------------------------------------------------------ */

/** The portraits: one line of frames, and the names on one line, on two where eight long ones hang, or left off. */
export interface RowPlan {
  /** The middle of the frames. */
  y: number;
  w: number;
  h: number;
  x: number[];
  names: { text: string; size: number; x: number; y: number }[];
  /** Where the last line ends. */
  under: number;
}

/** Below this a name is only a smudge. */
const SMALLEST = 11.5;

function rowPlan(top: number, high: number, names: readonly string[]): RowPlan {
  const n = names.length;
  const cell = Math.min(92, (WIDE - 12) / n);
  const left = WIDE / 2 - (cell * (n - 1)) / 2;
  const wide = (text: string) => ems(text) * 1.05;
  const two = names.some((text) => (cell - 5) / wide(text) < SMALLEST);
  const line = 14;
  const most = ((cell - 11) / 0.8) | 0;
  const named = Math.min(high - 11 - line * (two ? 2 : 1), most);
  // On a short phone a crowd is easier to tell by its faces than by names that nobody can read.
  const bare = two && named < 34;
  const h = bare ? Math.min(high - 12, most) : named;
  const y = top + 9 + h / 2;
  return {
    y,
    w: h * 0.8,
    h,
    x: names.map((_, i) => left + cell * i),
    names: bare
      ? []
      : names.map((text, i) => {
          const size = Math.min(14, (two ? 1.6 * cell : cell - 5) / wide(text));
          const half = (wide(text) * size) / 2;
          return { text, size, x: clamp(left + cell * i, 4 + half, WIDE - 4 - half), y: y + h / 2 + 5 + (two && i % 2 ? line - 1 : 0) };
        }),
    under: y + h / 2 + (bare ? 0 : 5 + line * (two ? 2 : 1)),
  };
}

export interface RoomPlan {
  title: Box & { size: number };
  /** What to do, or what has happened. */
  say: Box;
  row: RowPlan;
  risers: Riser[];
  f: Figure;
  slots: Slot[];
  /** What a thumb may hit. */
  hits: Box[];
  /** The far edge of the bar. */
  bar: number;
  lamp: { x: number; cord: number; k: number };
  /** Where the paneling begins. */
  wood: number;
  /** How far beside the middle of its card a crown sits. */
  crown: number;
}

/** So much of the phone is the near edge of the bar, with the coaster. */
const barHigh = (h: number): number => clamp(h * 0.152, 78, 100);

/** `crown`: which card wears leaves, or -1. */
export function roomPlan(h: number, cards: number, names: readonly string[], title: string, crown = -1): RoomPlan {
  const tight = h < 570;
  const rows = Math.ceil(cards / 2);
  const w = 286;
  const lines = linesOf(title, w, tight ? 23 : 26) > 1 ? 2 : 1;
  const top = tight ? 11 : 15;
  const titleBox = { x: 16, y: top, w, h: lines === 2 ? (tight ? 50 : 60) : 32 };
  const say = { x: 16, y: titleBox.y + titleBox.h + (tight ? 2 : 4), w, h: (tight ? 68 : 80) + (lines === 1 ? 12 : 0) };
  const bar = h - barHigh(h);
  const under = say.y + say.h + 2;
  const row = rowPlan(under, clamp((h - 525) * 0.17 + 61, 58, 92), names);
  // Leaves in the back row grow between two names, or below all of them.
  const slotX = crown % 2 ? WIDE - 102 : 102;
  const between = row.x.slice(1).map((x, i) => (x + row.x[i]) / 2).find((x) => Math.abs(x - slotX) < 40);
  const roomy = names.length <= 4 && between !== undefined;
  const atBack = crown === 0 || crown === 1;
  const from = row.under + (atBack && !roomy ? 22 : 5);
  const last = bar - (rows > 3 ? 11 : 15);
  // On a tall phone the rest of the room goes between the wall and the steps.
  const pitch = Math.min(132, (last - from) / rows);
  const high = pitch - 9;
  const leg = high * (rows > 3 ? 0.32 : 0.325);
  const f: Figure = { w: 160, p: high - leg, leg, k: clamp(leg / 31, 0.6, 1.15) };
  const risers = Array.from({ length: rows }, (_, i) => {
    const inset = (rows - 1 - i) * (rows > 3 ? 8 : 11);
    return { y: last - (rows - 1 - i) * pitch, x: -3 + inset, w: WIDE + 6 - 2 * inset };
  });
  const slots = Array.from({ length: cards }, (_, i): Slot => {
    const { y, x } = risers[i >> 1];
    const from = clamp(99 + (x + 3) * 0.2, 99, 106);
    return i % 2 ? { x: WIDE - from, y, side: -1 } : { x: from, y, side: 1 };
  });
  return {
    title: { ...titleBox, size: fitIn(title, titleBox, tight ? 26 : 30, 18) },
    say,
    row,
    risers,
    f,
    slots,
    hits: slots.map(({ y }, i) => ({ x: i % 2 ? WIDE / 2 + 1 : 4, y: y - high - 1, w: WIDE / 2 - 5, h: pitch - 1 })),
    bar,
    lamp: { x: 346, cord: tight ? 6 : 14, k: tight ? 0.68 : 0.8 },
    wood: risers[0].y - high * 0.62,
    crown: atBack && roomy ? between - slotX : crown % 2 ? 6 : -6,
  };
}

/* ------------------------------------------------------------------ */
/* Balls                                                               */
/* ------------------------------------------------------------------ */

export const ballSize = (f: Figure): number => clamp(f.leg * 0.2, 3.8, 8);

/** [how far from the shoe, how high], in balls. The first ones lean against the outer shoe, and a heap grows on them. */
const HEAP = [
  [0, 0],
  [1, 0],
  [0.5, 1],
  [2, 0],
  [1.5, 1],
  [1, 2],
] as const;
/** Where ball `j` of a pile lies, from the middle between the feet. Balls come from the nearer edge of the phone, which is on the other side than `side`. */
export function pileAt(f: Figure, side: -1 | 1, j: number): { x: number; y: number } {
  const r = ballSize(f);
  const [d, up] = [r * 2 + 0.6, r * 1.72];
  const shoe = f.w * 0.168 + 20.5 * f.k + r;
  if (j < 12) {
    const [out, high] = HEAP[j % 6];
    return { x: (j < 6 ? -side : side) * (shoe + out * d), y: -r - high * up };
  }
  const [x, high] = ([[-0.52, 0], [0.52, 0], [0, 1], [-0.52, 2], [0.52, 2]] as const)[(j - 12) % 5];
  return { x: x * d, y: -r - high * up };
}

/* ------------------------------------------------------------------ */
/* The last two                                                        */
/* ------------------------------------------------------------------ */

/** The steps have gone, and the last two stand on the bar. While something is asked we look straight at them; for the ruling the bar tilts up, with room in front of them for faces. */
export interface LastPlan {
  /** The two of them, big. */
  f: Figure;
  /** Where they stand from left to right. */
  x: [number, number];
  /** So far the winner comes in from the side, to make room for its frame. */
  aside: number;
  /** The ground, while we ask and during the ruling. */
  ask: number;
  rule: number;
  /** What it is about, small. */
  topic: { y: number; h: number };
  /** "Last call." */
  call: Box;
  rules: Box;
  row: RowPlan;
  /** "The best pizza topping is" */
  title: Box & { size: number };
  /** The rail on the wall that the lamp hangs from, above the ground. */
  rail: number;
  lamp: { cord: number; k: number };
  hits: [Box, Box];
  bar: number;
  /** Where the faces go, and the last word. */
  floor: Box;
  words: Box;
}

/** `crown`: one of them wears leaves, and they stay clear of what is said above. */
export function lastPlan(h: number, names: readonly string[], title: string, crown = false): LastPlan {
  const tight = h < 570;
  const bar = h - barHigh(h);
  const topic = { y: tight ? 9 : 14, h: 20 };
  const call = { x: 14, y: topic.y + topic.h + 1, w: WIDE - 28, h: tight ? 84 : 104 };
  // A line for each half of the rule, where there is room.
  const rules = { x: 14, y: call.y + call.h + 2, w: WIDE - 28, h: tight ? 18 : 36 };
  const row = rowPlan(rules.y + rules.h + (tight ? 2 : 8), clamp((h - 525) * 0.17 + 59, 56, 90), names);
  const under = row.under + 6;
  const ask = bar - 20;
  // The sentence gets longer when it is official, and two lines of it are enough for all of them.
  const titleBox = { x: 14, y: tight ? 7 : 16, w: WIDE - 28, h: tight ? 54 : 62 };
  // As high as they can be in both pictures.
  const leaves = crown ? 24 : 0;
  const high = Math.min(ask - under - 14, clamp((h - 525) * 0.36 + 176, 172, 230)) - leaves;
  // More leg than paper: all the acting is down there.
  const leg = high * 0.47;
  // The frame rises over the card that it lands on.
  const rule = titleBox.y + titleBox.h + (tight ? 32 : 35) + leaves + high;
  const words = { x: 12, y: h - (tight ? 68 : 82), w: WIDE - 24, h: tight ? 60 : 68 };
  const f: Figure = { w: 156, p: high - leg, leg, k: clamp(leg / 40, 1.3, 2.1) };
  return {
    f,
    x: [90, WIDE - 90],
    aside: 24,
    ask,
    rule,
    topic,
    call,
    rules,
    row,
    title: { ...titleBox, size: fitIn(title, titleBox, tight ? 26 : 29, 18) },
    rail: high + 11,
    lamp: { cord: 8, k: clamp(high / 215, 0.72, 0.95) },
    hits: [
      { x: 5, y: ask - high - 6, w: WIDE / 2 - 8, h: high + 24 },
      { x: WIDE / 2 + 3, y: ask - high - 6, w: WIDE / 2 - 8, h: high + 24 },
    ],
    bar,
    floor: { x: 6, y: rule + 16, w: WIDE - 12, h: words.y - rule - 14 },
    words,
  };
}

/** How large the name of the one at `i` can be: a long one may use the room that a short one beside it leaves. */
export function nameSize(names: readonly string[], at: readonly Seated[], i: number, most: number): number {
  const half = (k: number) => (ems(names[k]) * 1.04 * most) / 2;
  const { x, y } = at[i];
  const edge = (Math.min(x, WIDE - x) - 3) / half(i);
  const beside = at.map((p, k) => (k === i || Math.abs(p.y - y) > 1 ? 1 : (Math.abs(p.x - x) - 5) / (half(i) + half(k))));
  return most * Math.min(1, edge, ...beside);
}

/** A face that has just come out is held right in front of us, over everything on the bar: how large, from the middle to the edge, and how low. `r` is what it will be in its place. */
export function closeUp({ rule, words }: LastPlan, r: number): { r: number; y: number } {
  const bottom = words.y + words.h;
  /** With its name and with a hat, of its size. */
  const [below, above] = [1 + 20 / r, 1.45];
  const near = Math.min((bottom - rule - 14) / (below + above), Math.max(66, r * 2.2));
  return { r: near, y: bottom - near * below };
}

export interface Seated {
  x: number;
  y: number;
}
/** So many coasters' room between those of the left card and those of the right one: anybody has to see at once who is under what. */
const BETWEEN = 0.9;
/** Where every coaster comes to rest in front of the last two: on the side of its own card, in one row or in two. `cards` is where each comes from, 0 left and 1 right. */
export function facesPlan(floor: Box, cards: readonly (0 | 1)[]): { r: number; at: Seated[] } {
  const each = [cards.filter((c) => c === 0).length, cards.filter((c) => c === 1).length];
  const name = 17;
  /** So much of a hat is over the edge, and in the second row it stays clear of the names in the first. */
  const hat = 0.7;
  const tries = [1, 2].map((deep) => {
    const columns = each.map((n) => Math.ceil(n / deep));
    const all = Math.max(2, columns[0] + columns[1] + (each[0] && each[1] ? BETWEEN : 0));
    return { deep, columns, all, r: Math.min(58, floor.w / all / 2 - 3, (floor.h / deep - name) / (2 + hat)) };
  });
  const { deep, columns, all, r } = tries[1].r > tries[0].r ? tries[1] : tries[0];
  const cell = Math.min(2 * r + 26, floor.w / all);
  const line = Math.min((floor.h - 2) / deep, 2 * r + hat * r + name + 12);
  const top = floor.y + (floor.h - line * deep) / 2;
  const seen = [0, 0];
  const at = cards.map((c): Seated => {
    const i = seen[c]++;
    const n = each[c];
    const row = Math.floor(i / columns[c]);
    const inRow = Math.min(columns[c], n - row * columns[c]);
    const wide = columns[c] * cell;
    // As close to its own card as the others allow.
    const middle = clamp(c ? floor.x + floor.w * 0.77 : floor.x + floor.w * 0.23, floor.x + wide / 2, floor.x + floor.w - wide / 2);
    return { x: middle + ((i % columns[c]) - (inRow - 1) / 2) * cell, y: top + line * row + hat * r + r };
  });
  // Many on one side push the few on the other away.
  const [l, right] = [Math.max(-Infinity, ...at.filter((_, i) => cards[i] === 0).map((p) => p.x)), Math.min(Infinity, ...at.filter((_, i) => cards[i] === 1).map((p) => p.x))];
  const clash = l + Math.min(cell * (1 + BETWEEN), 2 * r + 75) - right;
  if (clash > 0) {
    const give = columns[0] > columns[1] ? 1 : columns[0] < columns[1] ? 0 : null;
    at.forEach((p, i) => {
      if (give === null) p.x += cards[i] ? clash / 2 : -clash / 2;
      else if (cards[i] === give) p.x += give ? clash : -clash;
    });
  }
  return { r, at };
}
