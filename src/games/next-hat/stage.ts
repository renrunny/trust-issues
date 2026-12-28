/**
 * Where everything is on one phone, in the units of <PocketScene>: 390 wide,
 * and as high as the phone lets us be (525 on the smallest, about 620 on most).
 * Pure.
 *
 * From the top: the wall with the street door and everybody's face, the board,
 * and the bar with my coasters on it, where the thumb is.
 */

import { clamp } from "@/party/rules";

export const WIDE = 390;
/** So many things hang on the board. */
export const ROWS = 5;

/** The board: the outside of its frame, how thick that is, and how thick the ledge is on which the chalk lies. */
export const BOARD = { left: 3, right: 387, frame: 8, ledge: 13 } as const;
/** Inside a row, from the left: the price in its ring, the words, the coasters. */
export const COLUMN = { ring: 38, text: 69, wide: 219, coasters: 292, right: 375 } as const;

export interface Plan {
  h: number;
  /** The board, from the top of its frame to the bottom of its ledge. */
  top: number;
  /** Where the bar begins. */
  bar: number;
  /** The first row, and how high each is. */
  first: number;
  row: number;
}

export function planOf(h: number): Plan {
  const more = h - 525;
  const top = Math.round(clamp(80 + more * 0.13, 76, 102));
  const under = clamp(148 + more * 0.33, 140, 214);
  const row = clamp((h - top - BOARD.frame - BOARD.ledge - under) / ROWS, 50, 78);
  const first = top + BOARD.frame;
  return { h, top, first, row, bar: Math.round(first + row * ROWS + BOARD.ledge) };
}

export const rowTop = (plan: Plan, i: number): number => plan.first + plan.row * i;
export const rowMiddle = (plan: Plan, i: number): number => plan.first + plan.row * (i + 0.5);
export const ringSize = (plan: Plan): number => clamp(plan.row * 0.4, 20, 26);

interface Spot {
  x: number;
  y: number;
  /** How wide it is. */
  d: number;
}

/** The door takes the left corner of the wall. */
const DOOR = { wide: 88 } as const;

/** Everybody's face, side by side in the order they sit. Up to six leave the door free. */
export function facesOf(plan: Plan, n: number): Spot[] {
  const from = n > 6 ? 5 : DOOR.wide + 8;
  const slot = Math.min((WIDE - 5 - from) / Math.max(1, n), 62);
  const d = Math.min(slot - 8, 40, plan.top - 42);
  const left = from + (WIDE - 5 - from - slot * n) / 2;
  return Array.from({ length: n }, (_, i) => ({ x: left + slot * (i + 0.5), y: 5 + d / 2, d }));
}

/**
 * The coasters on a row, in the middle of its height at y = 0. They overlap
 * like a hand of cards, the last one on top; from five on there are two rows of
 * them, because the words next to them don't give way.
 */
export function fanOf(n: number, row: number): Spot[] {
  const room = COLUMN.right - COLUMN.coasters;
  const line = (k: number, d: number, y: number): Spot[] => {
    const step = k > 1 ? Math.min(d * 0.72, (room - d) / (k - 1)) : 0;
    return Array.from({ length: k }, (_, i) => ({ x: COLUMN.right - d / 2 - (k - 1 - i) * step, y, d }));
  };
  if (n <= 0) return [];
  if (n <= 4) return line(n, Math.min(row - 8, [44, 41, 38, 35][n - 1]), 0);
  const d = Math.min(31, row * 0.53);
  const y = (row - 3 - d) / 2;
  const above = Math.floor(n / 2);
  return [...line(above, d, -y), ...line(n - above, d, y)];
}

/** My two coasters on the bar, or the wet rings they have left there. The right half is for what the bar has to say. */
export function mineOf(plan: Plan): [Spot, Spot] {
  const room = plan.h - plan.bar;
  const d = Math.min(room - 62, 90);
  const y = plan.h - 17 - d / 2;
  const x = clamp((room - 140) * 0.2, 0, 8) + 12 + d / 2;
  return [
    { x, y: y - 3, d },
    { x: x + d * 0.94, y: y + 2, d },
  ];
}

/** Where a slip of paper lies: to the right of them, and under the two lines that my hand may need. */
export function slipOf(plan: Plan): { x: number; y: number; wide: number; high: number } {
  const [, two] = mineOf(plan);
  const [left, right] = [two.x + two.d / 2 + 9, WIDE - 7];
  const top = plan.bar + 46;
  return { x: (left + right) / 2, y: (top + plan.h - 10) / 2, wide: right - left, high: plan.h - 10 - top };
}

/* ------------------------------------------------------------------ */
/* Who gets what                                                       */
/* ------------------------------------------------------------------ */

interface Taker {
  x: number;
  /** Their feet. */
  y: number;
  /** How wide their figure is (200 figure units). */
  em: number;
  /** How high the number is that they get. */
  number: number;
}

/** From one digit to the next, in a number whose digits are 100 high. */
export const DIGIT = 78;
/** How wide a number is, outline and all, for each unit of its height. */
export const numeralWide = (n: number): number => (String(n).length * DIGIT + 26) / 100;

/** The people who share it stand in a row on the bar, as large as there is room, and so are the numbers over their heads. `each`: what they get. */
export function takersOf(plan: Plan, n: number, each: number): Taker[] {
  const em = [158, 136, 116, 94, 80, 70, 62][n - 1];
  const step = Math.min(em * 0.98, (WIDE - 12) / n);
  const number = Math.min([104, 94, 84, 74, 66, 58, 52][n - 1], step / numeralWide(each));
  return Array.from({ length: n }, (_, i) => ({ x: WIDE / 2 + (i - (n - 1) / 2) * step, y: plan.h - 6, em, number }));
}

/** Where the whole price hangs before it breaks. */
export const summit = (plan: Plan, n: number, each: number): { x: number; y: number } => {
  const [one] = takersOf(plan, n, each);
  return { x: WIDE / 2, y: one.y - one.em * 1.1 - one.number * 0.5 - 62 };
};
