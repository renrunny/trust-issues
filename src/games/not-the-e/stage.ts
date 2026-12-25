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
export const NAME_Y = 230;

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

/** Everybody behind the counter: one row, or two when it gets crowded. The usual size leaves room to jump under the line of text. */
export function rowOf(n: number, tall = 184): Spot[] {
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

/**
 * Everybody watching the fire, larger. Four people stand a little to the right
 * of where they usually do: the peg of the E, which is up in nearly every game,
 * would run down between the eyes of the first one.
 */
export function watchersOf(n: number): Spot[] {
  const row = rowOf(n, 232);
  return n === 4 ? row.map((s, i) => ({ ...s, x: 632 + (i - 1.5) * 262 })) : row;
}

export type Side = "left" | "right";

/**
 * Where the writers of the clues being read stand. Two take one end each. One
 * alone stands where fewer letters rise: on the right as long as everybody
 * needs the E, on the left once people are down to X, Y and Z. `standing` are
 * the clues that rise during this one. It gives nothing away, because they are
 * all on screen.
 */
export function sidesOf(reading: readonly Written[], standing: readonly Written[]): Side[] {
  if (reading.length > 1) return ["left", "right"];
  const uses = (ends: string) => standing.reduce((n, c) => n + [...c.text].filter((x) => ends.includes(x)).length, 0);
  return [uses("VWXYZ") > uses("ABCDE") ? "left" : "right"];
}

/** Whoever wrote the clue being read, beside it. */
export function writerSpot(side: Side, alone: boolean): Spot {
  if (side === "left") return behind(92, alone ? 186 : 168);
  return alone ? behind(1068, 186) : behind(1040, 168);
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

/** The clue or clues being read, block by block in reading order. `side` is where the writer of a single one stands. */
export function blocksOf(clues: readonly Written[], side: Side = "right"): Block[] {
  const one = clues.length < 2;
  const gap = one ? 7 : 3;
  // Two clues share the room between their writers, and must never look like one word.
  const [from, to, apart] = [194, 952, 62];
  const letters = clues.reduce((n, c) => n + c.text.length, 0);
  const size = one ? 112 : Math.min(84, (to - from - apart) / letters - gap);
  const spare = (to - from - apart - letters * (size + gap)) * 0.3;
  return clues.flatMap(({ by, text }, clue) => {
    const half = (text.length * (size + gap)) / 2;
    const middle = one ? (side === "left" ? 636 : 580) : clue === 0 ? from + spare + half : to - spare - half;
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
export function railOf(blocks: readonly Block[], clue: number, side: Side): { from: number; to: number; hand: number } {
  const xs = blocks.filter((b) => b.clue === clue).map((b) => b.x);
  const half = (blocks[0]?.size ?? 0) / 2 + 12;
  if (side === "left") return { from: 172, to: Math.max(...xs) + half, hand: 180 };
  return { from: Math.min(...xs) - half, to: 974, hand: 966 };
}

export interface Skyline {
  uses: Record<string, number>;
  /** Height of one use. Shrinks as somebody gets greedy, so that nothing grows into what is above it. */
  per: number;
  /** The letter everybody should be looking at, as soon as it has been used twice. */
  leader: string | null;
}

/**
 * How much room there is above the case: next to nothing while a clue is being
 * read, more when it has been counted and the rail is empty, and the whole
 * wall for the fire.
 */
const ROOMS = { reading: { per: 8, most: 40 }, count: { per: 16, most: 110 }, fire: { per: 30, most: 230 } } as const;

export function skyline(clues: readonly Written[], room: keyof typeof ROOMS): Skyline {
  const list = tally(clues);
  const most = list[0]?.uses ?? 1;
  return { uses: Object.fromEntries(list.map((t) => [t.letter, t.uses])), per: Math.min(ROOMS[room].per, ROOMS[room].most / most), leader: most > 1 ? list[0].letter : null };
}

/**
 * Where the letters stand that are about to burn. They get larger, so even one
 * that nobody used is lifted clear of the case, and those from neighboring
 * slots at about the same height lean away from each other.
 */
export function doomedSpots(sky: Skyline, letters: readonly string[]): Record<string, { rise: number; lean: number }> {
  const spots = letters.map((letter) => ({ letter, at: ALPHABET.indexOf(letter), rise: Math.max(46, (sky.uses[letter] ?? 0) * sky.per), lean: 0 })).sort((a, b) => a.at - b.at);
  for (let from = 0, to = 1; from < spots.length; from = to++) {
    while (to < spots.length && spots[to].at === spots[to - 1].at + 1 && Math.abs(spots[to].rise - spots[to - 1].rise) < 95) to++;
    const crowd = spots.slice(from, to);
    const step = Math.min(16, 40 / Math.max(1, crowd.length - 1));
    // The A stands at the edge of the screen, where a TV may crop the picture: it leans in, and the others make room.
    const first = crowd[0].at === 0 ? 22 : (-(crowd.length - 1) / 2) * step;
    crowd.forEach((spot, i) => (spot.lean = first + i * step));
  }
  return Object.fromEntries(spots.map(({ letter, rise, lean }) => [letter, { rise, lean }]));
}
