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

const spread = (n: number, pitch: number): number[] => Array.from({ length: n }, (_, i) => 608 + (i - (n - 1) / 2) * pitch);

/** The middles of the frames on the big wall while the plates turn. */
export const framesAt = (n: number): number[] => spread(n, n >= 4 ? 236 : 262);

/**
 * While people read, the photos are all that matters, so they hang as large as
 * they go. The TV's own drawings can be a little smaller, because everybody at
 * the table stands below them. `k` is the size compared with FRAME.
 */
export function readingAt(n: number, warm: boolean): { xs: number[]; k: number; top: number } {
  const [w, pitch] = n >= 4 ? [240, 256] : warm ? [240, 276] : [264, 290];
  return { xs: spread(n, pitch), k: w / FRAME.w, top: 70 };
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

/**
 * Everybody who reads, below the frames. In the warm-up nobody else is there,
 * so they are bigger. Later two or three of them are as big as the photos leave
 * room for: four frames end a little higher up than three.
 */
export const readersAt = (n: number, letters: number, warm: boolean): Place[] => (warm ? row(n, 40, 1130, 542, 148) : row(n, 176, 1040, 542, n > 3 ? 112 : letters >= 4 ? 136 : 126));

/**
 * What people read in one frame, below it: a group for each letter, with so
 * many people in it. In rem, `high` is a group, `face` a person in it and
 * `step` how far it is from one face to the next. Four groups stand two by two,
 * and a crowd that agrees stands in two rows. Faces overlap as much as they
 * have to, but so that all of them can be seen. Before that they get smaller.
 */
export function groupsAt(sizes: readonly number[], width: number): { across: number; rows: number; high: number; face: number; step: number } {
  const across = sizes.length >= 4 ? 2 : 1;
  const down = Math.ceil(sizes.length / across);
  const most = Math.max(1, ...sizes);
  const rows = most > (across > 1 ? 2 : 4) && down <= 2 ? 2 : 1;
  /** Faces in a row after the first one. */
  const more = Math.ceil(most / rows) - 1;
  const part = rows > 1 ? 0.52 : 0.92;
  /** For one group: its letter, and then the faces. There is a gap between two of them. */
  const room = across > 1 ? (width - 0.6) / 2 : width;
  // There are 7 rem for all of them.
  const high = Math.min(rows > 1 ? 4 : 3.4, 6.9 / Math.max(1, down), room / (1.05 + part * (1 + 0.3 * more)));
  const face = high * part;
  return { across, rows, high, face, step: clamp((room - high * 1.05 - face) / Math.max(1, more), 0, face * 0.98) };
}

/** The photographers, left and right of their work, or below its ends if it has four letters. */
export function makersAt(n: number, letters: number): Place[] {
  const edge = letters >= 4 ? 70 : 92;
  const size = letters >= 4 ? 140 : 186;
  if (n <= 2) return [{ x: edge, y: FLOOR, size }, { x: 1216 - edge, y: FLOOR, size }].slice(0, n);
  return [{ x: edge, y: FLOOR, size }, { x: 1216 - edge - 40, y: FLOOR + 4, size: size * 0.8 }, { x: 1216 - edge + 32, y: FLOOR - 44, size: size * 0.74 }];
}

/** Once the word is out and there is nothing to argue about: everybody comes back, small enough to leave the plates in view. */
export const backAt = (n: number): Place[] => row(n, 180, 1036, 544, n <= 4 ? 126 : 114);

/** Where the argued photo ends up: in the middle, `k` times its size, and still creeping closer. */
export const FORWARD = { x: 608, y: 78, k: 1.24, creep: 0.05 } as const;

/** The argument: the photo has come forward, and these stand to one side of it, the first one closest. */
export function sideAt(n: number, side: -1 | 1): Place[] {
  const spots = (count: number, size: number, step: number, y: number, first: number): Place[] =>
    Array.from({ length: count }, (_, i) => ({ x: 608 + side * (first + i * step), y, size }));
  if (n <= 1) return spots(n, 208, 0, FLOOR, 292);
  if (n === 2) return spots(2, 188, 172, FLOOR, 270);
  if (n === 3) return spots(3, 158, 140, FLOOR, 250);
  if (n === 4) return spots(4, 130, 106, FLOOR, 240);
  const front = Math.ceil(n / 2);
  const step = Math.min(106, 320 / (front - 1));
  // The second row starts further out, so it has less room before the edge of the picture.
  return [...spots(front, 124, step, FLOOR, 240), ...spots(n - front, 110, Math.min(step, 265 / Math.max(1, n - front - 1)), FLOOR - 76, 282)];
}

/**
 * The two camps of the argument: those who saw something else, and whoever hung
 * it with those who agree. The one who hung it stays on the side they stand on
 * already, so that nobody walks through the picture.
 */
export function sides(reading: Reading, word: string, owner: PlayerId | null, makers: readonly PlayerId[]): { left: PlayerId[]; right: PlayerId[] } {
  const { slot } = reading.verdict;
  const groups = reading.tallies[slot];
  const wrong = groups.filter((g) => g.letter !== word[slot]).flatMap((g) => g.who);
  const right = [...(owner ? [owner] : []), ...makers.filter((id) => id !== owner), ...groups.filter((g) => g.letter === word[slot]).flatMap((g) => g.who)];
  // The TV hung it and nobody agrees with it: then they stand on both sides and point at it.
  if (!right.length) return { left: wrong.slice(0, Math.ceil(wrong.length / 2)), right: wrong.slice(Math.ceil(wrong.length / 2)) };
  return owner && makers.indexOf(owner) === 0 ? { left: right, right: wrong } : { left: wrong, right };
}

/* ------------------------------------------------------------------ */
/* The show, moment by moment                                          */
/* ------------------------------------------------------------------ */

/** One turn of a plate, and how long it takes until the right letter is there. */
const TURN = 0.115;
export const LAND = TURN * 3;
/** After its letter a misread frame drops off one nail. The last one takes its time. */
export const DROP = 0.05;
const LAST_DROP = 0.25;
/** And after that the hands come down. */
const HANDS = 0.65;
/** Somebody else points at the photo every so often... */
const POINTING = 0.8;
/** ...unless the question was "on three". Then the TV counts, this long after the question. */
const COUNTING = [1.6, 2.4, 3.2];

export type Moment = { at: number; what: "typed" | "hold" | "drop" | "hands" | "verdict" | "ask" | "points" } | { at: number; what: "turn" | "land" | "point" | "count"; k: number };

/** The seconds around the last plate: everything holds its breath, the letter is there, the frame gives way, the hands come down. Then nothing until the verdict. */
export function lastPlate({ flips }: ShowTimes): { hold: number; land: number; drop: number; hands: number } {
  const last = flips[flips.length - 1];
  // Not before the plate before it has come to rest.
  const hold = Math.max(last - 1.5, (flips[flips.length - 2] ?? 0) + LAND + 0.3);
  return { hold, land: last + LAND, drop: last + LAND + LAST_DROP, hands: last + LAND + HANDS };
}

/** Everything that happens in a show, in order. `counts`: the question to the room is one that is answered on three. */
export function momentsOf(times: ShowTimes, counts = false): Moment[] {
  const { hold, drop, hands } = lastPlate(times);
  const { ask, points } = times;
  const argument = (from: number): Moment[] =>
    counts ? COUNTING.map((after, k) => ({ at: from + after, what: "count", k })) : Array.from({ length: Math.floor((points - from) / POINTING) - 1 }, (_, k) => ({ at: from + (k + 1) * POINTING, what: "point", k }));
  const all: Moment[] = [
    { at: times.typed, what: "typed" },
    ...times.flips.flatMap((at, k): Moment[] => [{ at, what: "turn", k }, { at: at + LAND, what: "land", k }]),
    { at: hold, what: "hold" },
    { at: drop, what: "drop" },
    { at: hands, what: "hands" },
    { at: times.verdict, what: "verdict" },
    ...(ask === null ? [] : [{ at: ask, what: "ask" } as const, ...argument(ask)]),
    { at: points, what: "points" },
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

/** Where whoever keeps an eye on the nails stands while their partner hangs this one: on the other side of the stretch. */
export const besides = (home: Place, stretch: Stretch, slot: number): Place => ({ ...home, x: stretch.x + (stretch.spots[slot].x < stretch.x ? 1 : -1) * home.size * 0.95 });

/** How big people are on the wall, so that the largest team fits its stretch. */
export function huntersAt(stretch: Stretch, n: number, most: number): Place[] {
  const size = Math.min(188, stretch.w / (most >= 3 ? 2.75 : 2.05), stretch.w < 300 ? 112 : 999);
  // Two of them have the empty frame between them, the third stands beside it.
  const steps = n === 1 ? [0] : n === 2 ? [-0.66, 0.66] : [-1, 0.3, 1.02];
  return steps.map((k, i) => ({ x: stretch.x + k * size, y: FLOOR + (i === 2 ? -10 : 0), size }));
}

/**
 * How somebody carries a frame of this width under a cloth: in front of their
 * chest, small enough that their eyes show above it and their feet below.
 * `face` is where the face is, in figure units (200 to the width of a figure).
 * `up` is how high the middle of the frame is above the floor, `half` how far
 * it reaches to either side in figure units, for the hands.
 */
export function carrying(frame: number, size: number, face: { y: number; s: number }): { k: number; up: number; half: number } {
  const u = size / 200;
  const top = (222 - face.y - 17 * face.s) * u;
  const k = Math.min(0.62, (top - 16 * u) / tall(frame));
  return { k, up: top - (tall(frame) * k) / 2, half: (frame * k) / 2 / u };
}

/* ------------------------------------------------------------------ */
/* The last wall                                                       */
/* ------------------------------------------------------------------ */

interface Hanging {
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
    // Air between two words, or SANG PLOT reads like one.
    const air = across <= 3 ? 56 : 40;
    const frame = Math.min((W / across - air) / 4 - 7, (H / down - plate - 16) / 1.25, 104);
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

/** In front of the last wall: whoever won, beside where the photo of the evening will be, and the others in what is left of the floor. They fit under the photo. */
export function crowdAt(winners: number, rest: number): { winners: Place[]; rest: Place[] } {
  const beside = [371, 845, 221, 985];
  if (winners > beside.length) {
    // So many winners at once: one long row.
    const step = 950 / (winners + rest);
    const all = Array.from({ length: winners + rest }, (_, i) => ({ x: 60 + (i + 0.5) * step, y: 530, size: Math.min(118, step * 1.16) }));
    return { winners: all.slice(0, winners), rest: all.slice(winners) };
  }
  const size = winners > 2 ? 146 : 168;
  const won = beside.slice(0, winners).map((x) => ({ x, y: 532, size }));
  // The free stretches of floor, one after the other, as if they were one.
  const edges = [40, ...won.map((p) => p.x).sort((a, b) => a - b).flatMap((x) => [x - size * 0.6, x + size * 0.6]), 1020];
  const free = Array.from({ length: edges.length / 2 }, (_, i) => [edges[i * 2], edges[i * 2 + 1]] as const).filter(([a, b]) => b - a > 60);
  const step = free.reduce((sum, [a, b]) => sum + b - a, 0) / Math.max(1, rest);
  const along = (at: number): number => {
    for (const [a, b] of free) {
      if (at <= b - a) return a + at;
      at -= b - a;
    }
    return 1020;
  };
  return { winners: won, rest: Array.from({ length: rest }, (_, i) => ({ x: along((i + 0.5) * step), y: 526, size: Math.min(118, step * 1.16) })) };
}
