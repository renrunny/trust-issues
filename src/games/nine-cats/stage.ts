/**
 * The back of the house on a phone held upright: what goes where, in the units
 * of <PocketScene> (390 wide, whatever height is left). Pure arithmetic.
 *
 * Two places. While somebody types, we stand in front of our own window: the
 * question in the night above the roof, everybody's little window under the
 * roof, and ours, whose panes are the keys. From the count on we are down in
 * the alley: the house, the fence, and at the bottom the thumb.
 *
 * Whoever sits left of me has the window left of mine, in every picture.
 */

import { ems } from "@/hub/kit";

export const WIDE = 390;
const MIDDLE = WIDE / 2;
/** A phone with less room than this is a small one. */
const SMALL = 560;

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const middleOf = ({ x, w }: Box): number => x + w / 2;

/** The type size in units at which `text` fits a box, in at most `lines` lines. */
export function sizeFor(text: string, width: number, { most, least = 16, lines = 1 }: { most: number; least?: number; lines?: number }): number {
  // Two lines are never equally long, so a little of the second one is lost.
  const size = (width * lines * (lines > 1 ? 0.86 : 0.97)) / (ems(text) || 1);
  return Math.max(least, Math.min(most, size));
}

/** The type size at which `text` fits a box when it is broken between words, as the browser does it. A list of sentences: each stays together if it can. */
export function fitIn(text: string | readonly string[], { w, h }: Pick<Box, "w" | "h">, { most, least = 16 }: { most: number; least?: number }): number {
  const said = measured(text);
  const longest = Math.max(...said.flat());
  for (let size = most; size > least; size -= 0.5) {
    if (linesOf(said, w / size) * size * 1.08 <= h && longest * size <= w) return size;
  }
  return least;
}
const SPACE = 0.27;
const measured = (text: string | readonly string[]): number[][] => [text].flat().map((sentence) => sentence.split(" ").map((word) => ems(word)));
function linesOf(said: readonly (readonly number[])[], width: number): number {
  let [lines, at] = [0, Infinity];
  for (const words of said) {
    const long = words.reduce((sum, word) => sum + SPACE + word, -SPACE);
    if (at + SPACE + long <= width) at += SPACE + long;
    else [lines, at] = [lines + linesAt(words, width), long > width ? Infinity : long];
  }
  return lines;
}
function linesAt(words: readonly number[], width: number): number {
  let [lines, at] = [1, 0];
  for (const word of words) {
    if (at > 0 && at + SPACE + word > width) [lines, at] = [lines + 1, word];
    else at += (at > 0 ? SPACE : 0) + word;
  }
  return lines;
}
/** How high it is then. */
export const highAt = (text: string | readonly string[], width: number, size: number): number => linesOf(measured(text), width / size) * size * 1.08;

/** A number that fills a box. The digits of our display type are this wide and this high, in ems. */
const DIGIT = 0.64;
export function numberSize(text: string, { w, h }: Pick<Box, "w" | "h">): number {
  const wide = [...text].reduce((sum, c) => sum + (c === "," ? 0.28 : DIGIT), 0);
  return Math.min(w / wide, h / 0.76);
}

/** The same on one of the two boards, beside its label. One digit is no larger than two. */
export const onBoard = (digits: string, { w, h }: Pick<Box, "w" | "h">): number => numberSize("0".repeat(Math.max(2, digits.length)), { w: w - 74, h: h - 20 });

/* ------------------------------------------------------------------ */
/* In front of my window                                               */
/* ------------------------------------------------------------------ */

export interface AskPlan {
  ask: Box;
  note: number;
  /** The top edge of the roof. */
  roof: number;
  /** Everybody's windows. */
  minis: Box[];
  /** The opening of my own window: a wide pane for what I type, and below it the keys. */
  mine: Box;
  /** How much of it the wide pane takes. */
  top: number;
  /** The sill, which is the button. */
  sill: Box;
}

export function askPlan(h: number, people: number): AskPlan {
  const small = h < SMALL;
  const ask = { x: 14, y: small ? 27 : 32, w: WIDE - 28, h: small ? 60 : 74 };
  const note = ask.y + ask.h + 1;
  const roof = note + 23;
  const size = Math.min(small ? 38 : 48, 338 / people - 9);
  const gap = Math.min(22, (354 - people * size) / people);
  const first = MIDDLE - (people * size + (people - 1) * gap) / 2;
  const minis = Array.from({ length: people }, (_, i) => ({ x: first + i * (size + gap), y: roof + 24, w: size, h: small ? 38 : 50 }));
  const sill = { x: 14, y: h - (small ? 68 : 82), w: WIDE - 28, h: 58 };
  const top = minis[0].y + minis[0].h + (small ? 28 : 34);
  return { ask, note, roof, minis, mine: { x: 27, y: top, w: WIDE - 54, h: sill.y - top }, top: small ? 46 : 58, sill };
}

/* ------------------------------------------------------------------ */
/* Down in the alley                                                   */
/* ------------------------------------------------------------------ */

/** A cat that sits is this high. */
export const CAT = 62;
/** No count has more of them. */
export const CATS = 15;
/** Where they sit, from the left end of the fence, in the order in which they come: each where there is still room. */
const SEATS = [5, 10, 2, 8, 13, 0, 6, 11, 3, 14, 7, 1, 12, 4, 9];
export const seatOf = (i: number): { x: number; z: number } => ({ x: 24 + SEATS[i % CATS] * 24.4, z: SEATS[i % CATS] % 2 });

/** How far the fence has given way at `x` under so many cats. */
export const sagAt = (x: number, cats: number): number => cats * 1.5 * (1 - ((x - MIDDLE) / 250) ** 2);

export interface AlleyPlan {
  small: boolean;
  /** The one line that says what is going on. */
  words: Box;
  roof: number;
  windows: Box[];
  /** The front of a sill, with the name on it. */
  sill: number;
  /** The top of the fence while the button is there, and without it. */
  high: number;
  low: number;
  /** The sheet, and what is written on it. */
  sheet: Box;
  start: Box;
  number: Box;
  unit: Box;
  button: Box;
  /** Two boards on the fence: what was said, and what there is. */
  claim: Box;
  total: Box;
}

export function alleyPlan(h: number, people: number): AlleyPlan {
  const small = h < SMALL;
  const words = { x: 12, y: 5, w: WIDE - 24, h: small ? 56 : 66 };
  const roof = words.y + words.h + 4;
  const low = h - (small ? 108 : 132);
  const sill = people > 4 ? 19 : 24;
  const columns = people <= 4 ? people : people <= 6 ? 3 : 4;
  const rows = people > 4 ? 2 : 1;
  const [from, to] = [roof + 25, low - CAT - 6];
  const between = rows > 1 ? 19 : 0;
  const w = columns <= 2 ? 156 : columns === 3 ? 108 : 78;
  const room = (to - from - rows * sill - between) / rows;
  const tall = Math.min(room, columns <= 2 ? 330 : columns === 3 ? 250 : 222);
  const spare = (to - from) - rows * (tall + sill) - between;
  const windows = Array.from({ length: people }, (_, i) => {
    const row = Math.floor(i / columns);
    const here = Math.min(columns, people - row * columns);
    const gap = columns <= 2 ? 26 : 16.5;
    const first = MIDDLE - (here * w + (here - 1) * gap) / 2;
    return { x: first + (i % columns) * (w + gap), y: from + spare * 0.62 + row * (tall + sill + between), w, h: tall };
  });

  const button = { x: 12, y: h - 130, w: WIDE - 24, h: 120 };
  const high = button.y - (small ? 60 : 74);
  const sheet = { x: 13, y: 13, w: WIDE - 26, h: high - 26 };
  const start = { x: 30, y: sheet.y + 14, w: WIDE - 60, h: small ? 46 : 60 };
  const unitHigh = small ? 34 : 44;
  const last = high - CAT - 4;
  const number = { x: 26, y: start.y + start.h, w: WIDE - 52, h: last - unitHigh - start.y - start.h };
  const nailed = low + (small ? 24 : 33);
  const board = h - nailed - (small ? 9 : 12);
  return {
    small,
    words,
    roof,
    windows,
    sill,
    high,
    low,
    sheet,
    start,
    number,
    unit: { x: 26, y: last - unitHigh, w: WIDE - 52, h: unitHigh },
    button,
    claim: { x: 19, y: nailed, w: 168, h: board },
    total: { x: 203, y: nailed, w: 168, h: board },
  };
}

/** "Carry on" lies over the last units of a picture that waits for people. */
export const CARRY = 9;

/** So far a number that is too wide pushes the sides of its window apart, at the top. */
export const PUSHED = 11;
export const pushed = (h: number): number => (Math.atan(PUSHED / h) * 180) / Math.PI;

/** How large somebody is in a window: 200 units of the figure are so many of the scene. */
export function figureIn({ w, h }: Pick<Box, "w" | "h">): number {
  return Math.min(w * 1.42, h * 0.74);
}

/* ------------------------------------------------------------------ */
/* Whoever has some explaining to do, and the end                      */
/* ------------------------------------------------------------------ */

export interface StoryPlan {
  words: Box;
  roof: number;
  /** The one window that matters. */
  window: Box;
  sill: number;
  /** What everybody asks: the room for it, and where its lower edge is. */
  question: { x: number; w: number; most: number; bottom: number };
  /** The top of the fence. Below it is how everybody stands. */
  fence: number;
  /** Me, with my flashlight, if I am not the one. My feet are behind the fence. */
  asker: { x: number; size: number } | null;
  /** How large the others are when they stand at the fence and look up at me. */
  crowd: number;
}

/**
 * `side` is where that person really sits, seen from me: -1 is left. Then their
 * window is on that side of my phone and my light goes that way, so that all
 * lights along the bar meet at one real person. 0 puts the window in the
 * middle: it's me, or there is more than one of them. `n` is how many. `line`
 * is room for one more line at the very bottom.
 */
export function storyPlan(h: number, side: -1 | 0 | 1, n: number, { last = false, line = false } = {}): StoryPlan {
  const small = h < 470;
  const words = { x: 12, y: 5, w: WIDE - 24, h: small ? 58 : 72 };
  const roof = words.y + words.h + 3;
  const fence = h - (small ? 68 : 80) - (line ? 24 : 0);
  const from = roof + (small ? 27 : 32);
  const sill = 26;
  if (side) {
    // The largest person in the picture is the one in the light, so I am a little smaller, and nobody else is there.
    const w = small ? 168 : 180;
    const window = { x: side > 0 ? WIDE - w - 16 : 16, y: from, w, h: fence - from - sill - 16 };
    const size = small ? 120 : 150;
    const free = WIDE - w - 46;
    const bottom = fence - size * 0.86 - 14;
    return { words, roof, window, sill, question: { x: side > 0 ? 8 : WIDE - 8 - free, w: free, most: bottom - roof - 16, bottom }, fence, asker: { x: side > 0 ? 80 : WIDE - 80, size }, crowd: 0 };
  }
  const w = last ? Math.min(WIDE - 44, 64 + n * 112) : WIDE - 40;
  const crowd = small ? 68 : 92;
  const most = small ? 60 : 68;
  const bottom = fence - crowd * 0.72 - 16;
  const ends = last ? fence - sill - 74 : bottom - most - sill - 8;
  return { words, roof, window: { x: MIDDLE - w / 2, y: from, w, h: ends - from }, sill, question: { x: 20, w: WIDE - 40, most, bottom }, fence, asker: null, crowd };
}
