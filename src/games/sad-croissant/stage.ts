/**
 * Where everything hangs and stands, and how a picture comes down on its cord.
 * Pure arithmetic in scene units: the TV is 1216 wide and 640 high here,
 * because this game draws its players itself (`seating: "own"` in meta.ts).
 */

import type { PlayerId } from "@/hub/contract";
import { easeOut, ramp } from "@/party/time";

export const W = 1216;
export const H = 640;
const MIDDLE = W / 2;

/** Outer width of a picture at full size, wood included. */
export const FRAME = 226;
/** Width of a person at full size. They are about a fifth taller than that. */
export const FIGURE = 168;
/** The wall ends here and the floor begins. */
export const FLOOR = 452;
/** Tonight's collection stands on a ledge along the bottom of the TV. */
export const LEDGE = 636;
/** Up to this many people stand in one row and are drawn large. */
export const FEW = 6;

/** A place and a size. Pictures hang by the middle of their bottom edge, people stand on their feet. */
export interface Spot {
  x: number;
  y: number;
  k: number;
}

export interface Place {
  frame: Spot;
  who: Spot;
  /** Middle of the top edge of their name, and the room there is for it. */
  tag: { x: number; y: number; w: number };
}

/* ------------------------------------------------------------------ */
/* The wall                                                            */
/* ------------------------------------------------------------------ */

/**
 * How high everything hangs. As long as nothing has a name, nothing stands on
 * the ledge, and then the people and their pictures have the room to be larger.
 * `big` is the most that leaves the lamps below the line of text.
 */
const levels = (roomy: boolean) => (roomy ? { frame: 336, feet: 572, big: 1.04, tall: 1.2 } : { frame: 298, feet: 494, big: 0.9, tall: 1 });

/** With two rows, the first one stands on a landing. This is how high it is. */
export const landing = (roomy: boolean): number => levels(roomy).feet - (roomy ? 266 : 238);

/** Everybody in a row (in two rows if they are many), each below their own picture. */
export function row(n: number, roomy = false): Place[] {
  const at = levels(roomy);
  if (n <= FEW) {
    const cell = Math.min(n === 2 ? 380 : 304, W / Math.max(1, n));
    return Array.from({ length: n }, (_, i) => {
      const x = MIDDLE + (i - (n - 1) / 2) * cell;
      return {
        frame: { x, y: at.frame, k: Math.min(at.big, (cell - 26) / FRAME) },
        who: { x, y: at.feet, k: Math.min(at.tall, (cell - 12) / (FIGURE * 1.1)) },
        tag: { x, y: at.feet + 4, w: cell - 10 },
      };
    });
  }
  const columns = Math.ceil(n / 2);
  const cell = W / columns;
  return Array.from({ length: n }, (_, i) => {
    const second = i >= columns;
    const inRow = second ? n - columns : columns;
    const x = MIDDLE + (i - (second ? columns : 0) - (inRow - 1) / 2) * cell;
    const y = second ? at.feet : landing(roomy);
    return {
      frame: { x: x - 48, y: y - 18, k: 0.66 },
      who: { x: x + 66, y, k: 0.68 },
      tag: { x, y: y + 4, w: cell - 12 },
    };
  });
}

/** Everybody steps aside, half to the left and half to the right, because something large comes down in the middle. */
export function apart(n: number, roomy = false): Place[] {
  const at = levels(roomy);
  const left = Math.ceil(n / 2);
  const deep = n > FEW;
  const columns = deep ? Math.ceil(left / 2) : left;
  const room = 432;
  const cell = Math.min(224, room / Math.max(1, columns));
  return Array.from({ length: n }, (_, i) => {
    const onLeft = i < left;
    const place = onLeft ? i : i - left;
    const mine = onLeft ? left : n - left;
    const second = deep && place >= columns;
    const inRow = second ? mine - columns : Math.min(mine, columns);
    const x = (onLeft ? room / 2 : W - room / 2) + ((second ? place - columns : place) - (inRow - 1) / 2) * cell;
    if (deep) {
      const y = second ? at.feet : landing(roomy);
      return { frame: { x, y: y - 108, k: 0.42 }, who: { x, y, k: 0.52 }, tag: { x, y: y + 4, w: cell - 6 } };
    }
    return {
      frame: { x, y: at.frame, k: Math.min(0.86, (cell - 16) / FRAME) },
      who: { x, y: at.feet, k: Math.min(0.88, (cell - 8) / (FIGURE * 1.36)) },
      tag: { x, y: at.feet + 4, w: cell - 6 },
    };
  });
}

/** Bottom edge of the answer, when it comes down between them. It is drawn 312 units wide. */
export const answerAt = (roomy: boolean): { x: number; y: number } => ({ x: MIDDLE, y: roomy ? 452 : 418 });

/** "Christopher?" The one who has something else and what they had, close up on the right. Their name has everything to the left of x = 832. */
export const CLOSE_UP: { frame: Spot; who: Spot } = { frame: { x: 1030, y: 360, k: 1.35 }, who: { x: 1030, y: 590, k: 1.15 } };

/* ------------------------------------------------------------------ */
/* People around something in the middle                                */
/* ------------------------------------------------------------------ */

/** The one who thinks of a name stands next to it, all the others watch from both sides. */
export function around(ids: readonly PlayerId[], first: PlayerId | null): Record<PlayerId, Spot> {
  const out: Record<PlayerId, Spot> = {};
  const { feet } = levels(false);
  if (first !== null) out[first] = { x: 372, y: feet, k: 1.08 };
  const rest = ids.filter((id) => id !== first);
  const right = Math.round(rest.length * 0.6);
  Object.assign(out, crowd(rest.slice(0, right), feet, 800, W), crowd(rest.slice(right), feet, 0, first === null ? 400 : 262));
  return out;
}

/** The dark on both sides of the little stage, with their heads below the plank that leads up to it. */
export function audience(ids: readonly PlayerId[]): Record<PlayerId, Spot> {
  const half = Math.ceil(ids.length / 2);
  return { ...crowd(ids.slice(0, half), 508, 0, 232, 0.6), ...crowd(ids.slice(half), 508, W - 232, W, 0.6) };
}

/** Fills a stretch of floor with people, in two rows if there are more than fit in one. */
function crowd(ids: readonly PlayerId[], feet: number, from: number, to: number, most = 0.94): Record<PlayerId, Spot> {
  const n = ids.length;
  const wide = to - from;
  const front = n * 120 <= wide || n < 3 ? n : Math.ceil(n / 2);
  const cell = wide / Math.max(1, front);
  const k = Math.min(most, (cell - 4) / (FIGURE * 1.1));
  return Object.fromEntries(
    ids.map((id, i): [PlayerId, Spot] => {
      const back = i >= front;
      const at = back ? i - front + 0.5 * (2 * front - n) : i;
      return [id, { x: from + (at + 0.5) * cell, y: back ? feet - 118 * k : feet, k: back ? k * 0.92 : k }];
    }),
  );
}

/** The bottom of the TV in the final: the wall belongs to the names. */
export function floor(n: number): { who: Spot; tag: { x: number; y: number; w: number } }[] {
  const cell = Math.min(262, W / Math.max(1, n));
  const k = Math.min(0.84, (cell - 8) / (FIGURE * 1.08));
  return Array.from({ length: n }, (_, i) => {
    const x = MIDDLE + (i - (n - 1) / 2) * cell;
    // Many people have narrow names, with their points on a line of their own.
    const y = n > FEW ? 574 : 592;
    return { who: { x, y, k }, tag: { x, y: y + 4, w: cell - 6 } };
  });
}

/** Tonight's creatures next to each other: the middle of each, and the room it has. */
export function line(n: number, wide = W, most = 380): { x: number; w: number }[] {
  const w = Math.min(most, wide / Math.max(1, n));
  return Array.from({ length: n }, (_, i) => ({ x: MIDDLE + (i - (n - 1) / 2) * w, w }));
}

/** Where the collection stands on the ledge, oldest on the left. It grows to the right. A night rarely has more than four. */
export function shelf(i: number, n: number): { x: number; w: number } {
  const w = W / Math.max(4, n);
  return { x: i * w, w };
}
/** Size of a picture on the ledge. */
export const SMALL = 0.4;

/* ------------------------------------------------------------------ */
/* Pictures on their cords                                             */
/* ------------------------------------------------------------------ */

export interface Hang {
  /** Up from where it belongs, in scene units: 0 is in place. */
  up: number;
  /** Swinging, in degrees around the rail. */
  turn: number;
}

/** High enough to be out of sight, also for a picture that belongs to the lower of two rows. */
const GONE = 640;
/** The last picture is held here for a moment. Only its feet are showing. */
const PEEK = 128;

/** A picture that lands `at` this moment. Falls, is caught by its cord, and swings until it has had enough. */
export function drop(t: number, at: number, swing = 2.4): Hang {
  if (t < at) return { up: GONE * (1 - ramp(t, at - 0.36, at) ** 2), turn: 0 };
  const s = t - at;
  return { up: 9 * Math.abs(Math.sin(s * 12)) * Math.exp(-6.5 * s), turn: swing * Math.sin(s * 7.6) * Math.exp(-1.7 * s) };
}

/** How long after its moment the picture that is held back really lands. */
export const LATE = 0.2;

/** The last one: it stops halfway, where only the lower half of its shadow can be seen, and then it comes down. */
export function heldDrop(t: number, at: number): Hang {
  if (t < at) return { up: PEEK + (GONE - PEEK) * (1 - easeOut(ramp(t, at - 0.62, at - 0.28))), turn: 0.7 * Math.sin((t - at) * 30) * ramp(t, at - 0.28, at) };
  if (t < at + LATE) return { up: PEEK * (1 - ramp(t, at, at + LATE) ** 2), turn: 0 };
  return drop(t, at + LATE, 4.2);
}

/** Up and away, when hands are off. */
export const hoist = (t: number): number => GONE * ramp(t, 0.34, 0.86) ** 2;

/* ------------------------------------------------------------------ */
/* Glory                                                               */
/* ------------------------------------------------------------------ */

/** How far a creature leans forward `s` seconds into its bow, in degrees: too far, and then it has to catch itself. */
export function bow(s: number, deep: number): number {
  if (s <= 0) return 0;
  if (s < 0.34) return deep * easeOut(s / 0.34);
  if (s < 0.62) return deep + 5 * Math.sin((s - 0.34) * 40) * (1 - (s - 0.34) / 0.28);
  const back = s - 0.62;
  return deep * Math.cos(back * 9) * Math.exp(-6 * back);
}
