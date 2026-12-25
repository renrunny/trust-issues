/** Where everything is on the TV, in scene units (1216 x 528, see src/party/tv.tsx). Pure, safe for the client. */

import type { PlayerId } from "@/hub/contract";
import { ALPHABET, tally, type Written } from "./engine";

/** The back edge of the counter. People stand behind it. */
export const COUNTER = 440;

/** The type-case: 26 slots in one row. `floor` is the bottom of a tile at rest. */
export const CASE = { left: -20, pitch: 44, tile: 41, floor: 495 } as const;
/** The middle of a letter's slot. */
export const slotX = (letter: string): number => CASE.left + (ALPHABET.indexOf(letter) + 0.5) * CASE.pitch;

/** The ash bucket, at the end of the case. `y` is what it stands on. */
export const BUCKET = { x: 1187, y: 503, rim: 414 } as const;

/** The wall: eight sheets, two pairs of columns with the lamp between them. */
export const SHEET = { w: 264, h: 80 } as const;
const COLUMNS = [116, 394, 822, 1100] as const;
/** The middle of a sheet's top edge. */
export const sheetAt = (i: number): { x: number; y: number } => ({ x: COLUMNS[i % 4], y: i < 4 ? 4 : 101 });

/** The one line of text, below the wall. */
export const LINE_Y = 208;

/** The writer's name, over the head and under the wall. */
export const NAME_Y = 227;

/** The clue: big blocks standing on a rail that its writer holds up. */
export const RAIL_Y = 384;

export interface Spot {
  /** The feet, which are behind the counter. */
  x: number;
  y: number;
  /** Width of the figure. */
  size: number;
}

/** How much of a figure the counter hides. */
const SUNK = 0.17;
const behind = (x: number, size: number): Spot => ({ x, y: COUNTER + SUNK * size, size });

/** From this many people on they stand in two rows. */
export const CROWD = 7;

/** Everybody behind the counter: one row, or two when it gets crowded. */
export function rowOf(n: number, tall = 204): Spot[] {
  const middle = 584;
  if (n < CROWD) {
    const pitch = Math.min(272, 1130 / n);
    const size = Math.min(tall, pitch * 1.02);
    return Array.from({ length: n }, (_, i) => behind(middle + (i - (n - 1) / 2) * pitch, size));
  }
  const step = Math.min(125, 1010 / (n - 1));
  // They take turns between back and front, so that neighbours at the table stay neighbours here.
  return Array.from({ length: n }, (_, i) => {
    const x = middle + (i - (n - 1) / 2) * step;
    return i % 2 ? { x, y: COUNTER - 16, size: step * 1.32 } : behind(x, step * 1.5);
  });
}

/** One writer stands on the right, where few letters rise. The E needs the room on the left. Of two, the first one has to go there. */
export const onTheRight = (i: number, of: number): boolean => of === 1 || i === 1;

/** Whoever wrote the clue being read, beside it. */
export function writerSpot(i: number, of: number): Spot {
  return of === 1 ? behind(1068, 186) : behind(onTheRight(i, of) ? 1040 : 92, 168);
}

export interface Block {
  letter: string;
  by: PlayerId;
  /** Which clue, and which letter of it. */
  clue: number;
  i: number;
  /** The middle of the block. */
  x: number;
  y: number;
  size: number;
  /** The letter comes more than once in this clue. */
  again: boolean;
}

/** The clue or clues being read, block by block in reading order. */
export function blocksOf(clues: readonly Written[]): Block[] {
  const one = clues.length < 2;
  const gap = one ? 7 : 3;
  // Two clues share the room between their writers, and must never look like one word.
  const [from, to, apart] = [194, 952, 62];
  const letters = clues.reduce((n, c) => n + c.text.length, 0);
  const size = one ? 112 : Math.min(58, (to - from - apart) / letters - gap);
  const spare = (to - from - apart - letters * (size + gap)) * 0.3;
  return clues.flatMap(({ by, text }, clue) => {
    const half = (text.length * (size + gap)) / 2;
    const middle = one ? 580 : clue === 0 ? from + spare + half : to - spare - half;
    return [...text].map((letter, i) => ({
      letter,
      by,
      clue,
      i,
      x: middle + (i - (text.length - 1) / 2) * (size + gap),
      y: RAIL_Y - size / 2 - 2,
      size,
      again: text.indexOf(letter) !== text.lastIndexOf(letter),
    }));
  });
}

/** A writer's rail, from a little beyond the last block to the hand that holds it. */
export function railOf(blocks: readonly Block[], clue: number, of: number): { from: number; to: number; hand: number } {
  const xs = blocks.filter((b) => b.clue === clue).map((b) => b.x);
  const half = (blocks[0]?.size ?? 0) / 2 + 12;
  if (!onTheRight(clue, of)) return { from: 172, to: Math.max(...xs) + half, hand: 180 };
  return { from: Math.min(...xs) - half, to: 974, hand: 966 };
}

export interface Skyline {
  uses: Record<string, number>;
  /** Height of one use. Shrinks as somebody gets greedy, so that nothing grows into the clue. The fire has the whole wall to itself. */
  per: number;
}

export function skyline(clues: readonly Written[], room: "reading" | "fire"): Skyline {
  const list = tally(clues);
  const most = list[0]?.uses ?? 1;
  return { uses: Object.fromEntries(list.map((t) => [t.letter, t.uses])), per: room === "fire" ? Math.min(30, 230 / most) : Math.min(8, 40 / most) };
}
