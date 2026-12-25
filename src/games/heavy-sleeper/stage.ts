/**
 * Where everything is, in scene units: the people round the mattress, the
 * camera along the garden path, and how far up the mattress is. Pure numbers,
 * so that the TV's moving parts all agree.
 */

import type { PlayerId } from "@/hub/contract";
import { clamp } from "@/party/rules";
import { easeBack, ramp } from "@/party/time";
import type { Heave, ShowTimes } from "./engine";

/* ------------------------------------------------------------------ */
/* The way                                                             */
/* ------------------------------------------------------------------ */

/** From one place to the next, in scene units. The mattress never leaves the middle: the world moves. */
export const APART = 1100;
/** The garden is this much lower than the house. */
export const DROP = 84;
/** The clearing, one place after the last heave. */
export const CLEARING = 9;
/** Where the steps are, counted in places. */
const STEPS = [3.5, 3.58, 3.66] as const;

const smooth = (k: number): number => k * k * (3 - 2 * k);

/** What the camera looks at when they are at `place` (1 to 9, halves allowed). */
export function camera(place: number): { x: number; y: number } {
  return { x: (place - 1) * APART, y: STEPS.reduce((sum, at) => sum + smooth(ramp(place, at, at + 0.06)), 0) * (DROP / STEPS.length) };
}

/* ------------------------------------------------------------------ */
/* The mattress and the people round it                                */
/* ------------------------------------------------------------------ */

/** The bottom of the mattress, in the middle, when it lies on the ground. */
export const RAFT = { x: 608, y: 468 } as const;
/** How high they lift it. */
export const LIFTED = 46;
/** How high he floats when everybody lifted at once: far enough above their hands to be seen from the couch. */
const FLOAT = 104;

export interface Spot {
  /** Feet. */
  x: number;
  y: number;
  /** Width of the figure. */
  size: number;
  /** Behind the mattress, in front of it, or in front and on their knees. */
  row: "back" | "front" | "knees";
  /** Which way is the bear: 1 is to the right. */
  way: 1 | -1;
  /** Where their hands are, on the mattress: in raft units. */
  grip: readonly [readonly [number, number], readonly [number, number]];
}

const LEFT_FRONT: Spot = { x: 302, y: 494, size: 164, row: "front", way: 1, grip: [[-262, -22], [-214, -20]] };
const LEFT_BACK: Spot = { x: 190, y: 438, size: 156, row: "back", way: 1, grip: [[-304, -44], [-296, -82]] };
const LEFT_FAR: Spot = { x: 84, y: 480, size: 144, row: "back", way: 1, grip: [[-306, -30], [-304, -20]] };
const mirror = (s: Spot): Spot => ({ ...s, x: 2 * RAFT.x - s.x, way: -1, grip: [[-s.grip[0][0], s.grip[0][1]], [-s.grip[1][0], s.grip[1][1]]] });
const RIGHT_FRONT = mirror(LEFT_FRONT);
const RIGHT_BACK = mirror(LEFT_BACK);
const RIGHT_FAR = mirror(LEFT_FAR);
/** `k` of them kneel in front, on the long side. */
function kneeling(k: number): Spot[] {
  const gap = k <= 2 ? 172 : k === 3 ? 140 : 112;
  return Array.from({ length: k }, (_, i) => {
    const x = RAFT.x + (i - (k - 1) / 2) * gap;
    return { x, y: 500, size: k <= 2 ? 128 : 116, row: "knees", way: x <= RAFT.x ? 1 : -1, grip: [[x - RAFT.x - 38, -18], [x - RAFT.x + 38, -18]] } satisfies Spot;
  });
}

/** One spot for every seat, in the order of the seats: the four corners first, then the long side, then the ends. */
function spotsFor(n: number): Spot[] {
  const corners = [LEFT_FRONT, RIGHT_FRONT, LEFT_BACK, RIGHT_BACK];
  if (n <= 4) return corners.slice(0, n);
  const ends = n >= 9 ? [LEFT_FAR, RIGHT_FAR].slice(0, n - 8) : [];
  return [...corners, ...kneeling(n - 4 - ends.length), ...ends];
}

type Crew = Record<PlayerId, Spot>;
const same = (a: Spot, b: Spot): boolean => a.x === b.x && a.y === b.y;

/**
 * Who stands where. The heavy end is on the right, so whoever has it goes
 * there: from five to eight people they squeeze in as one more, otherwise they
 * swap with somebody. Everybody else stays where they were in the last heave
 * (`before`), and whoever squeezed in goes back once it isn't theirs any more.
 */
export function crew(ids: readonly PlayerId[], heavy: readonly PlayerId[], before?: Readonly<Crew>): Crew {
  const spots = spotsFor(ids.length);
  const known = before && Object.keys(before).length === ids.length && ids.every((id) => before[id]);
  const at: Crew = Object.fromEntries(ids.map((id, i) => [id, known ? before[id] : spots[i]]));
  const extra = ids.length >= 5 && ids.length <= 8 ? RIGHT_FAR : null;
  const guest = extra && ids.find((id) => same(at[id], extra));
  if (guest && !heavy.includes(guest)) at[guest] = spots.find((s) => !ids.some((id) => same(at[id], s))) ?? at[guest];
  for (const id of heavy) {
    if (!at[id] || at[id].x > RAFT.x + 200) continue;
    const left = ids.filter((o) => at[o].x < RAFT.x - 200);
    if (extra && !ids.some((o) => same(at[o], extra)) && (left.length > 1 || !left.includes(id))) {
      at[id] = extra;
      continue;
    }
    const other = ids.find((o) => at[o].x > RAFT.x + 200 && !heavy.includes(o));
    if (other) [at[id], at[other]] = [at[other], at[id]];
  }
  return at;
}

/** Moves these apart until each has its `width` to itself, and as little as possible. They are in order. */
function spread(xs: readonly number[], widths: readonly number[]): number[] {
  const offs: number[] = [];
  widths.forEach((w, i) => offs.push(i ? offs[i - 1] + (widths[i - 1] + w) / 2 : 0));
  const groups: { sum: number; n: number }[] = [];
  xs.forEach((x, i) => {
    groups.push({ sum: x - offs[i], n: 1 });
    while (groups.length > 1) {
      const [a, b] = groups.slice(-2);
      if (a.sum / a.n <= b.sum / b.n) break;
      groups.splice(-2, 2, { sum: a.sum + b.sum, n: a.n + b.n });
    }
  });
  const middles = groups.flatMap((g) => Array<number>(g.n).fill(g.sum / g.n));
  return middles.map((m, i) => m + offs[i]);
}

/** Height of a name tag, with a little air. */
export const TAG = 34;

/**
 * Where everybody's name hangs, so that no two cover each other: the middle of
 * its top edge. `width` is how long each name is. Along the front there may be
 * six people elbow to elbow, and then every other kneeling one has it a little
 * higher, across the knees.
 */
export function tagsFor(ids: readonly PlayerId[], spots: Readonly<Crew>, width: Readonly<Record<PlayerId, number>>): Record<PlayerId, { x: number; y: number }> {
  const out: Record<PlayerId, { x: number; y: number }> = {};
  for (const id of ids) if (spots[id].row === "back") out[id] = { x: spots[id].x - spots[id].way * 12, y: spots[id].y + 2 };
  const front = ids.filter((id) => spots[id].row !== "back").sort((a, b) => spots[a].x - spots[b].x);
  const hang = (line: readonly PlayerId[], y: number): number => {
    const xs = spread(line.map((id) => spots[id].x), line.map((id) => width[id] + 6));
    line.forEach((id, i) => (out[id] = { x: xs[i], y }));
    return Math.max(0, ...line.map((id) => Math.abs(out[id].x - spots[id].x)));
  };
  const low = 497;
  if (hang(front, low) <= 14) return out;
  let odd = false;
  const high = front.filter((id) => spots[id].row === "knees" && (odd = !odd));
  // Two rows of names: the upper one under their chins, the lower one above the hub's own row of players.
  hang(front.filter((id) => !high.includes(id)), low + 16);
  hang(high, low + 16 - TAG);
  return out;
}

/** The mattress right now: `up` units high and turned by `turn` degrees. */
interface Raft {
  x: number;
  up: number;
  turn: number;
}
/** Where a spot in raft units is in the scene. */
export function onRaft(p: readonly [number, number], raft: Raft): { x: number; y: number } {
  const a = (raft.turn * Math.PI) / 180;
  return { x: raft.x + p[0] * Math.cos(a) - p[1] * Math.sin(a), y: RAFT.y - raft.up + p[0] * Math.sin(a) + p[1] * Math.cos(a) };
}

/** Where a paw lies on somebody with feet at (x, y): low enough to touch their head, high enough to leave their eyes free. `crown` is the top of it, in figure units. */
export const onHead = (at: { x: number; y: number; size: number }, crown: number): { x: number; y: number } => ({ x: at.x, y: at.y - ((222 - crown) / 200) * at.size * 0.96 - 22 });

/** Whoever is at his own head he can reach past his ear, everybody else only right across his belly. */
export const acrossBelly = (to: { x: number }): boolean => to.x >= RAFT.x - 200;

/**
 * His arm to this place in the scene, in raft units: the path, and where the
 * paw is. It comes from above, so that nobody's face is behind it. The paw
 * stays where it is while he goes up and down: then the arm gets longer.
 */
export function pawOn(to: { x: number; y: number }, raft: Raft): { d: string; x: number; y: number; turn: number } {
  const a = (-raft.turn * Math.PI) / 180;
  const dx = to.x - raft.x;
  const dy = to.y - (RAFT.y - raft.up);
  const x = dx * Math.cos(a) - dy * Math.sin(a);
  const y = dx * Math.sin(a) + dy * Math.cos(a);
  const path = (...at: number[]) => at.map((n) => n.toFixed(1)).join(" ");
  return acrossBelly(to)
    ? { d: `M-108 -122C${path(x * 0.2 - 60, -320, x * 0.8, y - 120, x - 6, y - 10)}`, x, y, turn: 70 }
    : { d: `M-170 -120Q${path(x * 0.75, y - 84, x + 14, y - 8)}`, x: x + 6, y, turn: 130 };
}

/* ------------------------------------------------------------------ */
/* The heave                                                           */
/* ------------------------------------------------------------------ */

/** A corner goes up this fast, and a little too far. */
const JERK = 0.2;

/** When each corner goes up: at their tick, or with the rangers, who are smooth. */
export function liftOf(id: PlayerId, r: Heave, times: ShowTimes): { at: number; ranger: boolean } {
  const i = r.strip.findIndex((s) => s.id === id);
  if (i >= 0) return { at: times.ticks[i], ranger: false };
  return { at: times.ticks[0] ?? times.strain, ranger: true };
}

/** How far up a corner is at `t`: 0 on the ground, 1 all the way. */
export function raised(t: number, lift: { at: number; ranger: boolean }): number {
  return lift.ranger ? smooth(ramp(t, lift.at, lift.at + 0.9)) : easeBack(ramp(t, lift.at, lift.at + JERK));
}

/** After a perfect heave he goes on rising, perfectly level, hangs there, and sinks back into their hands with the next snore. 0 to 1. */
export function floating(t: number, r: Heave, times: ShowTimes): number {
  return r.tier === "perfect" ? smooth(ramp(t, times.line - 0.1, times.line + 0.75)) * (1 - smooth(ramp(t, times.bear + 0.15, times.bear + 1.35))) : 0;
}

/**
 * The whole mattress at `t` of the show: up on the side where they have
 * lifted, down where they are still thinking about it. `hands` is how high they
 * hold it. After a perfect heave it goes on without them, and is `up` higher.
 */
export function heaved(t: number, ids: readonly PlayerId[], spots: Readonly<Crew>, r: Heave, times: ShowTimes): { up: number; hands: number; turn: number } {
  let left = 0;
  let right = 0;
  let onLeft = 0;
  let onRight = 0;
  for (const id of ids) {
    const u = clamp((spots[id].x - RAFT.x) / 290, -1, 1);
    const k = raised(t, liftOf(id, r, times));
    left += (k * (1 - u)) / 2;
    onLeft += (1 - u) / 2;
    right += (k * (1 + u)) / 2;
    onRight += (1 + u) / 2;
  }
  const l = onLeft > 0 ? left / onLeft : 0;
  const rr = onRight > 0 ? right / onRight : 0;
  // He goes on rolling for a moment, the more the worse they were.
  const last = times.ticks[times.ticks.length - 1] ?? times.strain;
  const since = t - last - JERK;
  const sway = since > 0 && r.gap ? Math.min(3.4, r.gap * 4) * Math.exp(-since * 2.1) * Math.sin(since * 8) : 0;
  const hands = (LIFTED * (l + rr)) / 2;
  return { up: hands + (FLOAT - LIFTED) * floating(t, r, times), hands, turn: (l - rr) * 8.5 + (r.tier === "perfect" ? 0 : sway) };
}

/** Where they duck when he sits up: behind the ends of the mattress, so that only their eyes show. */
export function hideout(ids: readonly PlayerId[], spots: Readonly<Crew>): Record<PlayerId, { x: number; y: number }> {
  const out: Record<PlayerId, { x: number; y: number }> = {};
  for (const side of [-1, 1] as const) {
    const here = ids.filter((id) => (side < 0 ? spots[id].x <= RAFT.x : spots[id].x > RAFT.x)).sort((a, b) => Math.abs(spots[a].x - RAFT.x) - Math.abs(spots[b].x - RAFT.x));
    const gap = Math.min(66, 76 / Math.max(1, here.length - 1));
    here.forEach((id, i) => {
      out[id] = { x: RAFT.x + side * (190 + i * gap), y: RAFT.y - (side < 0 ? 44 : 20) + (i % 2) * 12 };
    });
  }
  return out;
}

/** And where they stand once he has taken the mattress with him to the left: all of them on the right, watching him go. */
export function leftover(ids: readonly PlayerId[], hidden: Readonly<Record<PlayerId, { x: number; y: number }>>): Record<PlayerId, { x: number; y: number }> {
  const gap = Math.min(116, 440 / Math.max(1, ids.length - 1));
  return Object.fromEntries([...ids].sort((a, b) => hidden[a].x - hidden[b].x).map((id, i) => [id, { x: 700 + i * gap, y: RAFT.y + (i % 2) * 16 }]));
}

/** Where he goes to sulk: the left edge of this place. */
export const SULK = -322;

/* ------------------------------------------------------------------ */
/* The washing line                                                    */
/* ------------------------------------------------------------------ */

/** How long a second is on it. Tenths have to be visible from the couch. */
const SECOND = 700;
/** Nobody hangs further from the middle than this: beside the last one there has to be room for the gap in figures. */
const REACH = 470;
/** The line sags a little. */
export const ropeAt = (x: number): number => 97 + 9 * (1 - ((x - RAFT.x) / (RAFT.x + 40)) ** 2);

interface Pegs {
  size: number;
  /** `x`: the moment, where the peg is. `to`: where the portrait hangs, next to the others and not on top of them. Both are middles. `drop`: from the line to its top. */
  at: { id: string; x: number; to: number; drop: number }[];
  /** Units per second: less than SECOND when somebody was very far off. */
  scale: number;
}

/** Every peg is at its true moment. The portraits hang side by side on strings, and in a crowd in two rows. */
export function pegs(r: Pick<Heave, "strip">): Pegs {
  const n = r.strip.length;
  const crowd = n > 6;
  const size = crowd ? 46 : 58;
  const scale = Math.min(SECOND, REACH / Math.max(0.01, ...r.strip.map((s) => Math.abs(s.at))));
  const at = r.strip.map((s, i) => ({ id: s.id, x: RAFT.x + s.at * scale, to: 0, drop: 15 + (crowd && i % 2 ? size + 3 : 0) }));
  for (const drop of new Set(at.map((p) => p.drop))) {
    const row = at.filter((p) => p.drop === drop);
    spread(row.map((p) => p.x), row.map(() => size + 6)).forEach((to, i) => (row[i].to = to));
  }
  return { size, at, scale };
}
