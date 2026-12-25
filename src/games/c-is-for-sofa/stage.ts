/**
 * Where everything hangs and stands, in scene units (1216 x 528, see
 * src/party/tv.tsx), and how a plate turns. Pure numbers, so that the scenes
 * can be read without a calculator.
 */

import type { PlayerId } from "@/hub/contract";
import { clamp } from "@/party/rules";
import { showTimes, type Reading, type ShowTimes } from "./engine";

/** A frame on the big wall. Every frame anywhere has this shape: 4 to 5. */
export const FRAME = { w: 216, h: 270, top: 66 } as const;
/** Height of a frame that is `w` wide. */
export const tall = (w: number): number => w * 1.25;

/** What the thermostat needs at the right end of the wall, and where somebody stands who admires it. */
export const THERMOSTAT = { x: 1164, y: 206 } as const;
export const admirer = (size: number): Place => ({ x: 1096 + Math.max(0, 150 - size) * 0.5, y: 530, size: Math.min(150, size) });

/** Where feet are. */
export const FLOOR = 530;

/** Somebody on the floor: the middle of their feet, and how wide they are. */
export interface Place {
  x: number;
  y: number;
  size: number;
}

/** Just outside the picture, on the nearer side. */
export const outside = (p: Place): Place => ({ ...p, x: p.x < 608 ? -190 : 1406 });

/** The middles of the frames on the big wall. */
export function framesAt(n: number): number[] {
  const pitch = n >= 4 ? 236 : 262;
  return Array.from({ length: n }, (_, i) => 608 + (i - (n - 1) / 2) * pitch);
}

/* ------------------------------------------------------------------ */
/* A reading                                                           */
/* ------------------------------------------------------------------ */

function row(n: number, from: number, to: number, y: number, most: number): Place[] {
  const step = Math.min(most * 1.24, (to - from) / Math.max(1, n));
  const size = Math.min(most, step * 1.16);
  const mid = (from + to) / 2;
  return Array.from({ length: n }, (_, i) => ({ x: mid + (i - (n - 1) / 2) * step, y, size }));
}

/** Everybody who reads, below the frames. In the warm-up nothing else is there, so they are big. */
export const readersAt = (n: number, warm: boolean): Place[] => (warm ? row(n, 40, 1130, 542, 172) : row(n, 176, 1040, 542, 134));

/** The photographers, left and right of their work. `tight`: four frames, or a crowd that reads. */
export function makersAt(n: number, tight: boolean): Place[] {
  const edge = tight ? 72 : 116;
  const size = tight ? 164 : 186;
  if (n <= 2) return [{ x: edge, y: FLOOR, size }, { x: 1216 - edge, y: FLOOR, size }].slice(0, n);
  return [{ x: edge, y: FLOOR, size }, { x: 1216 - edge - 40, y: FLOOR + 4, size: size * 0.8 }, { x: 1216 - edge + 32, y: FLOOR - 44, size: size * 0.74 }];
}

/** Once the word is out and there is nothing to argue about: everybody comes back, small enough to leave the plates in view. */
export const backAt = (n: number): Place[] => row(n, 180, 1036, 544, n <= 4 ? 126 : 114);

/** The argument: the photo has come forward, and these stand to one side of it, the first one closest. */
export function sideAt(n: number, side: -1 | 1): Place[] {
  const spots = (count: number, size: number, step: number, y: number, first: number): Place[] =>
    Array.from({ length: count }, (_, i) => ({ x: 608 + side * (first + i * step), y, size }));
  if (n <= 1) return spots(n, 208, 0, FLOOR, 292);
  if (n === 2) return spots(2, 188, 172, FLOOR, 270);
  if (n === 3) return spots(3, 158, 140, FLOOR, 250);
  if (n === 4) return spots(4, 130, 112, FLOOR, 232);
  const front = Math.ceil(n / 2);
  return [...spots(front, 124, 106, FLOOR, 232), ...spots(n - front, 110, 106, FLOOR - 76, 282)];
}

/** Who stands where in the argument: those who saw something else on the left, whoever hung it and those who agree on the right. */
export function sides(reading: Reading, word: string, owner: PlayerId | null, makers: readonly PlayerId[]): { left: PlayerId[]; right: PlayerId[] } {
  const { slot } = reading.verdict;
  const groups = reading.tallies[slot];
  const wrong = groups.filter((g) => g.letter !== word[slot]).flatMap((g) => g.who);
  const right = [...(owner ? [owner] : []), ...makers.filter((id) => id !== owner), ...groups.filter((g) => g.letter === word[slot]).flatMap((g) => g.who)];
  // The TV hung it and nobody agrees with it: then they stand on both sides and point at it.
  if (!right.length) return { left: wrong.slice(0, Math.ceil(wrong.length / 2)), right: wrong.slice(Math.ceil(wrong.length / 2)) };
  return { left: wrong, right };
}

/* ------------------------------------------------------------------ */
/* The show, moment by moment                                          */
/* ------------------------------------------------------------------ */

/** One turn of a plate, and how long it takes until the right letter is there. */
const TURN = 0.115;
export const LAND = TURN * 3;
/** Before the last plate turns, everything holds its breath for this long. */
export const HOLD = 1.05;
/** Somebody else points at the photo every so often. */
const POINTING = 0.8;

export type Moment = { at: number; what: "typed" | "hold" | "verdict" | "ask" | "points" } | { at: number; what: "turn" | "land" | "point"; k: number };

/** Everything that happens in a show, in order. */
export function momentsOf(times: ShowTimes): Moment[] {
  const last = times.flips[times.flips.length - 1];
  const pointing = times.ask === null ? 0 : Math.floor((times.points - times.ask - 0.8) / POINTING);
  const all: Moment[] = [
    { at: times.typed, what: "typed" },
    ...times.flips.flatMap((at, k): Moment[] => [{ at, what: "turn", k }, { at: at + LAND, what: "land", k }]),
    { at: last - HOLD, what: "hold" },
    { at: times.verdict, what: "verdict" },
    ...(times.ask === null ? [] : [{ at: times.ask, what: "ask" } as const, ...Array.from({ length: pointing }, (_, k): Moment => ({ at: times.ask! + 0.8 + k * POINTING, what: "point", k }))]),
    { at: times.points, what: "points" },
  ];
  return all.sort((a, b) => a.at - b.at);
}

export const timesOf = (show: { word: string; teams: number; reading: Reading }): ShowTimes => showTimes(show.word.length, show.teams, show.reading.verdict.kind);

/**
 * The letters a plate runs through before it stops at the right one. What
 * people thought it was comes last: for a tenth of a second they are right.
 */
export function flicker(reading: Reading, word: string, slot: number): [string, string] {
  const right = word[slot];
  const wrong = reading.tallies[slot].find((t) => t.letter && t.letter !== right)?.letter;
  const others = [..."MESHLOTRAPEN"].filter((l) => l !== right && l !== wrong);
  const a = others[(slot * 5 + right.charCodeAt(0)) % others.length];
  const b = wrong ?? others[(slot * 3 + right.charCodeAt(0) + 1) % others.length];
  return a === b ? [others[(others.indexOf(a) + 1) % others.length], b] : [a, b];
}

/** What a plate shows `t` seconds after it began to turn, and how open it is (0 is edge on). */
export function plateAt(t: number, letters: readonly [string, string], right: string, calm: boolean): { face: string; open: number } {
  if (t < 0) return { face: "", open: 1 };
  if (calm) return { face: t < LAND / 2 ? "" : right, open: 1 };
  const faces = ["", ...letters, right];
  const turn = Math.floor(t / TURN);
  if (turn >= 3) return { face: right, open: 1 };
  const k = t / TURN - turn;
  return { face: k < 0.5 ? faces[turn] : faces[turn + 1], open: Math.max(0.04, Math.abs(Math.cos(k * Math.PI))) };
}

/** A frame that has lost a nail: how many degrees it hangs askew `t` seconds later. */
export function askew(t: number, slot: number, calm: boolean): number {
  if (t <= 0) return 0;
  const way = slot % 2 ? -1 : 1;
  const rest = 7 + (slot % 3) * 1.4;
  return way * (calm ? rest : rest * (1 - Math.exp(-3.4 * t) * Math.cos(t * 11)));
}

/* ------------------------------------------------------------------ */
/* The wall during the hunt                                            */
/* ------------------------------------------------------------------ */

export interface Stretch {
  /** The middle of this team's stretch of wall, and how wide it is. */
  x: number;
  w: number;
  /** The frames: width, and the middle of each one's top edge. */
  frame: number;
  spots: { x: number; y: number }[];
}

/** The plaque with a team's names and their catch, above their frames. */
export const PLAQUE = { top: 64 } as const;
export const plaqueHigh = (teams: number): number => (teams <= 2 ? 122 : teams === 3 ? 130 : teams === 4 ? 194 : 216);

/** One long wall, one stretch of it for each team. The right end belongs to the thermostat. */
export function stretches(letters: readonly number[]): Stretch[] {
  const n = letters.length;
  const from = 16;
  const each = (1092 - from) / Math.max(2, n);
  const start = n === 1 ? from + each / 2 : from;
  // Four or five teams have narrow plaques, which need all the height they can get for the catch.
  const w = each - 20;
  const most = Math.max(...letters, 1);
  const gap = n <= 2 ? 16 : n === 3 ? 9 : 7;
  const frame = n <= 2 ? 112 : Math.floor(Math.min(n === 3 ? 78 : 60, (w - (most - 1) * gap) / most));
  const top = PLAQUE.top + plaqueHigh(n) + (n <= 3 ? 14 : 12);
  return letters.map((count, i) => {
    const x = start + each * (i + 0.5);
    return { x, w, frame, spots: Array.from({ length: count }, (_, k) => ({ x: x + (k - (count - 1) / 2) * (frame + gap), y: top })) };
  });
}

/** How big people are on the wall, so that the largest team fits its stretch. */
export function huntersAt(stretch: Stretch, n: number, most: number): Place[] {
  const size = Math.min(188, stretch.w / (most >= 3 ? 2.75 : 2.05), stretch.w < 300 ? 112 : 999);
  // Two of them have the empty frame between them, the third stands beside it.
  const steps = n === 1 ? [0] : n === 2 ? [-0.66, 0.66] : [-1, 0.3, 1.02];
  return steps.map((k, i) => ({ x: stretch.x + k * size, y: FLOOR + (i === 2 ? -10 : 0), size }));
}

/* ------------------------------------------------------------------ */
/* The last wall                                                       */
/* ------------------------------------------------------------------ */

export interface Hanging {
  /** Width of each small frame. */
  frame: number;
  /** Per word: the middle and top of its row of frames. */
  spots: { x: number; y: number }[];
  plate: number;
}

/** Everything of the evening on one wall: as many words side by side as make the pictures largest. */
export function exhibition(words: number): Hanging {
  const W = 1090;
  // The winner stands below it, with a glass that nobody should hold in front of a photo.
  const H = 292;
  const plate = 32;
  let best = { frame: 0, across: 1 };
  for (let across = 1; across <= 6; across++) {
    const down = Math.ceil(words / across);
    const frame = Math.min((W / across - 26) / 4 - 7, (H / down - plate - 16) / 1.25, 104);
    if (frame > best.frame) best = { frame, across };
  }
  const { across } = best;
  const frame = clamp(best.frame, 30, 104);
  const down = Math.ceil(words / across);
  const high = H / Math.max(1, down);
  return {
    frame,
    plate,
    spots: Array.from({ length: words }, (_, i) => {
      const line = Math.floor(i / across);
      const here = Math.min(across, words - line * across);
      return { x: 553 + ((i % across) - (here - 1) / 2) * (W / across), y: 62 + line * high + (high - tall(frame) - plate - 8) / 2 };
    }),
  };
}
