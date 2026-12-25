/**
 * Where everything is, in scene units: the people round the mattress, the
 * camera along the garden path, and how far up the mattress is. Pure numbers,
 * so that the TV's moving parts all agree.
 */

import type { PlayerId } from "@/hub/contract";
import { clamp } from "@/party/rules";
import { ZONES, type Heave, type ShowTimes } from "./engine";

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

const ramp = (t: number, from: number, to: number): number => clamp((t - from) / (to - from), 0, 1);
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
/** Somebody who has been given the heavy end squeezes in here. */
const HEAVY_END: readonly Spot[] = [RIGHT_FAR];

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

/**
 * Who stands where. The heavy end is on the right, so whoever has it goes
 * there. If that would leave nobody at the other end, or if it is full, they
 * swap with somebody instead.
 */
export function crew(ids: readonly PlayerId[], heavy: readonly PlayerId[]): Record<PlayerId, Spot> {
  const spots = spotsFor(ids.length);
  const at = Object.fromEntries(ids.map((id, i) => [id, spots[i]]));
  const free = ids.length >= 9 ? [] : [...HEAVY_END];
  for (const id of heavy) {
    if (!at[id] || at[id].x > RAFT.x + 200) continue;
    const left = ids.filter((o) => at[o].x < RAFT.x - 200);
    const room = free[0];
    if (room && (left.length > 1 || !left.includes(id))) {
      at[id] = room;
      free.shift();
      continue;
    }
    const other = ids.find((o) => at[o].x > RAFT.x + 200 && !heavy.includes(o));
    if (other) [at[id], at[other]] = [at[other], at[id]];
  }
  return at;
}

/** Where a spot in raft units is in the scene, while the mattress is `up` units high and turned by `turn` degrees. */
export function onRaft(p: readonly [number, number], raft: { x: number; up: number; turn: number }): { x: number; y: number } {
  const a = (raft.turn * Math.PI) / 180;
  return { x: raft.x + p[0] * Math.cos(a) - p[1] * Math.sin(a), y: RAFT.y - raft.up + p[0] * Math.sin(a) + p[1] * Math.cos(a) };
}

/* ------------------------------------------------------------------ */
/* The heave                                                           */
/* ------------------------------------------------------------------ */

/** A corner goes up this fast, and a little too far. */
const JERK = 0.2;
const back = (k: number): number => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2;

/** When each corner goes up: at their tick, or with the rangers, who are smooth. */
export function liftOf(id: PlayerId, r: Heave, times: ShowTimes): { at: number; ranger: boolean } {
  const i = r.strip.findIndex((s) => s.id === id);
  if (i >= 0) return { at: times.ticks[i], ranger: false };
  return { at: times.ticks[0] ?? times.strain, ranger: true };
}

/** How far up a corner is at `t`: 0 on the ground, 1 all the way. */
export function raised(t: number, lift: { at: number; ranger: boolean }): number {
  return lift.ranger ? smooth(ramp(t, lift.at, lift.at + 0.9)) : back(ramp(t, lift.at, lift.at + JERK));
}

/** The whole mattress at `t` of the show: up on the side where they have lifted, down where they are still thinking about it. */
export function heaved(t: number, ids: readonly PlayerId[], spots: Readonly<Record<PlayerId, Spot>>, r: Heave, times: ShowTimes): { up: number; turn: number } {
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
  return { up: (LIFTED * (l + rr)) / 2, turn: (l - rr) * 8.5 + (r.tier === "perfect" ? 0 : sway) };
}

/** Where they duck when he sits up: behind the ends of the mattress, so that only their eyes show. */
export function hideout(ids: readonly PlayerId[], spots: Readonly<Record<PlayerId, Spot>>): Record<PlayerId, { x: number; y: number }> {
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

/** Where he goes to sulk: the left edge of this place. */
export const SULK = -322;

/** What he does when he has woken up, in seconds after the "bear" beat. The first time he moves out; the second time he stays and folds his arms. */
export const AWAKE = { sees: 0.75, stares: 1.35, leaves: 2.35, lies: 3.2 } as const;

/* ------------------------------------------------------------------ */
/* The washing line                                                    */
/* ------------------------------------------------------------------ */

/** How long a second is on it. Tenths have to be visible from the couch. */
const SECOND = 700;
/** The line itself. */
export const ROPE = 38;
/** From the line to the first row of portraits. */
export const STRING = 16;

export interface Pegs {
  size: number;
  /** `x`: the moment, where the peg is. `to`: where the portrait hangs, next to the others and not on top of them. Both are middles. */
  at: { id: string; x: number; to: number; row: 0 | 1 }[];
  /** Units per second: less than SECOND when somebody was very far off. */
  scale: number;
  /** The bottom of it all. */
  bottom: number;
}

/** From where to where a hand is worth the same, in seconds from the middle. */
function zoneOf(at: number): [number, number] {
  const off = Math.abs(at);
  const { gold, near } = ZONES;
  if (off <= gold.within) return [-gold.within, gold.within];
  const [from, to] = off <= near.within ? [gold.within, near.within] : [near.within, Infinity];
  return at < 0 ? [-to, -from] : [from, to];
}

/** Moves these apart until each has `gap` to itself, and as little as possible. They are in order. */
function spread(xs: readonly number[], gap: number): number[] {
  const groups: { sum: number; n: number; start: number }[] = [];
  xs.forEach((x, i) => {
    groups.push({ sum: x - i * gap, n: 1, start: i });
    while (groups.length > 1) {
      const [a, b] = groups.slice(-2);
      if (a.sum / a.n <= b.sum / b.n) break;
      groups.splice(-2, 2, { sum: a.sum + b.sum, n: a.n + b.n, start: a.start });
    }
  });
  return groups.flatMap((g) => Array.from({ length: g.n }, (_, k) => g.sum / g.n + (g.start + k) * gap));
}

/** Every peg is at its true moment. Portraits that would cover each other hang in two rows, like keys on a ring. */
export function pegs(r: Pick<Heave, "strip" | "tier">): Pegs {
  const n = r.strip.length;
  const size = n <= 5 ? 58 : n <= 7 ? 52 : 44;
  const gap = size + 5;
  const scale = Math.min(SECOND, 520 / Math.max(0.01, ...r.strip.map((s) => Math.abs(s.at))));
  const last = [-Infinity, -Infinity];
  const at = r.strip.map((s) => {
    const x = RAFT.x + s.at * scale;
    const row: 0 | 1 = x - last[0] >= gap || last[0] <= last[1] ? 0 : 1;
    last[row] = x;
    return { id: s.id, x, to: x, row };
  });
  for (const row of [0, 1]) {
    const here = at.filter((p) => p.row === row);
    spread(here.map((p) => p.x), gap).forEach((to, i) => (here[i].to = to));
  }
  // Nobody hangs in front of a color that isn't theirs.
  if (r.tier !== "perfect") {
    at.forEach((p, i) => {
      const [from, to] = zoneOf(r.strip[i].at).map((edge, side) => RAFT.x + edge * scale + (side ? -14 : 14));
      p.to = from > to ? p.x : Math.max(from, Math.min(to, p.to));
    });
  }
  return { size, at, scale, bottom: ROPE + STRING + size + (at.some((p) => p.row === 1) ? size + 3 : 0) };
}
