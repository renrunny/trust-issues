/**
 * Where everybody is at every moment of a ride, on a phone held upright. Pure
 * arithmetic, like stage.ts, and by the same clock (engine.ts), so that all
 * phones on the bar show the same thing at the same instant.
 *
 * The boat leaves for the horizon. In the first shot everybody stands in the
 * lake below it, and whoever hangs on is pulled away into the distance. In the
 * second we follow behind: the boat is far off at the top, and the chain comes
 * down the phone towards us. The further back somebody hangs, the bigger they
 * are and the more they get.
 */

import type { PlayerId } from "@/hub/contract";
import { clamp } from "@/party/rules";
import { easeInOut, easeOut, lerp, ramp } from "@/party/time";
import { BRIDGE_FROM, isBoat, showTimes, WAVE_HALF, WHIP_SECONDS, type Hold, type Timeline } from "./engine";
import { buildOf, FLIGHT, type BoatId, type Cue, type Pose } from "./stage";

/** Every phone is this many units wide (POCKET_W in src/party/pocket.tsx). */
export const WIDE = 390;

/* ------------------------------------------------------------------ */
/* The place                                                           */
/* ------------------------------------------------------------------ */

/** The lake on a phone of this height. All measured from the top. */
export interface Shore {
  tall: number;
  horizon: number;
  /** Where the boat meets the water while it waits, and how large it is then. */
  dock: number;
  boat: number;
  /** Where it is while we follow it, and where the first and the last of its riders are. */
  far: number;
  first: number;
  last: number;
}

export function shoreOf(tall: number): Shore {
  const horizon = Math.round(clamp(tall * 0.235, 112, 180));
  const roomy = ramp(tall, 500, 700);
  return { tall, horizon, dock: horizon + Math.round(60 + 14 * roomy), boat: 0.7 + 0.12 * roomy, far: horizon + 36, first: horizon + 92, last: tall - 24 };
}

/** The lake on an iPhone SE with its address bar, in units. */
export const SMALLEST = 525;

/** Room at the bottom for a button, while something is asked. */
export const FOOT = 80;
/** A name tag. */
export const TAG = 21;

/* ------------------------------------------------------------------ */
/* People                                                              */
/* ------------------------------------------------------------------ */

/** What a stage has to know about one member of the cast. Heights are above the feet, in parts of the figure's width. */
export interface Shape {
  sink: number;
  ring: number;
  ringSink: number;
  top: number;
  brow: number;
  chin: number;
  /** Where their arms begin. */
  arm: number;
  half: number;
}

export function shapeOf(m: { face: { y: number; s: number }; crown: { y: number }; arms: { l: number; r: number; y: number } }): Shape {
  const up = (y: number) => (222 - y) / 200;
  return { ...buildOf(m.face), top: up(m.crown.y - 10), brow: up(m.face.y - 32 * m.face.s), chin: up(m.face.y + 38 * m.face.s), arm: up(m.arms.y), half: (m.arms.r - m.arms.l) / 400 + 0.05 };
}
const PLAIN: Shape = shapeOf({ face: { y: 100, s: 1 }, crown: { y: 28 }, arms: { l: 52, r: 148, y: 132 } });

/** Where somebody stands in the lake: where they meet the water, and how large they are. */
export interface Spot {
  x: number;
  y: number;
  size: number;
  /** For a name: up to the next one in the same row. */
  room: number;
}

/** So much of a figure can be above the water. */
const HEAD = 0.68;
/** The row at the back is a little further away. */
const BEHIND = 0.9;

/**
 * Everybody in the water, from left to right as they sit, every other one a
 * step back: then their faces can be twice as large as in one row. `halves` is
 * half of each one's width, as a part of their size.
 */
export function lay(halves: readonly number[], top: number, floor: number): Spot[] {
  const n = halves.length;
  const high = floor - top;
  if (n <= 2) {
    const size = Math.min(200, (high - TAG - 6) / HEAD);
    return halves.map((_, i) => ({ x: WIDE * (n === 1 ? 0.5 : i ? 0.73 : 0.27), y: top + (high - TAG + HEAD * size) / 2, size, room: 180 }));
  }
  /** Whoever is right below the boat stands in front, clear of the rope. */
  const isBack = (i: number) => (n % 4 === 1 ? i % 2 === 1 : i % 2 === 0);
  // Two lines under a name in a crowd, so that they can be large.
  const names = n > 6 ? 2 * TAG - 4 : TAG;
  const tallest = (high - 2 * names - 12) / (HEAD * (1 + BEHIND));
  /** Neighbours in a row may touch, and a little more than that. */
  const places = (size: number): number[] | null => {
    const k = (i: number) => (isBack(i) ? BEHIND : 1) * size;
    /** From the edge of the phone. A hat can be wider than whoever wears it. */
    const rim = (i: number) => Math.max(halves[i], 0.42) * k(i) + 2;
    const xs = halves.map((_, i) => EDGE + (i / (n - 1)) * (WIDE - 2 * EDGE));
    // The wide ones step in, and push the next in their row along.
    for (const row of [0, 1]) {
      const all = halves.map((_, i) => i).filter((i) => i % 2 === row);
      const apart = (a: number, b: number) => (halves[a] * k(a) + halves[b] * k(b)) * 0.94;
      all.forEach((i, j) => (xs[i] = Math.max(xs[i], j ? xs[all[j - 1]] + apart(all[j - 1], i) : rim(i))));
      for (let j = all.length - 1; j >= 0; j--) xs[all[j]] = Math.min(xs[all[j]], j < all.length - 1 ? xs[all[j + 1]] - apart(all[j], all[j + 1]) : WIDE - rim(all[j]));
      if (xs[all[0]] < rim(all[0]) - 0.5) return null;
    }
    return xs;
  };
  let size = Math.min(tallest, 190);
  let xs = places(size);
  while (!xs && size > 44) xs = places((size -= 2));
  const at = xs ?? halves.map((_, i) => EDGE + (i / (n - 1)) * (WIDE - 2 * EDGE));
  const spare = Math.max(0, high - 2 * names - 12 - size * HEAD * (1 + BEHIND));
  return halves.map((_, i) => {
    const back = isBack(i);
    const next = [at[i - 2], at[i + 2]].filter((x) => x !== undefined).map((x) => Math.abs(x - at[i]));
    // Up to halfway to the next name. At the edge of the phone a name moves in, so there it can be longer than twice the way to the edge.
    const near = Math.min(190, ...next);
    return { x: at[i], y: back ? top + HEAD * BEHIND * size + spare * 0.3 : floor - names - 6 - spare * 0.25, size: back ? size * BEHIND : size, room: Math.min(near - 4, Math.min(at[i], WIDE - at[i]) + near / 2 - 3) };
  });
}
/** The first and the last in the row are so far from the edge of the phone, if they aren't too wide for it. */
const EDGE = 46;

/** One boat waits in the middle, two side by side. */
export function dockOf(which: BoatId, boats: 1 | 2, shore: Shore): { x: number; y: number; k: number } {
  return boats === 1 ? { x: WIDE / 2, y: shore.dock, k: shore.boat } : { x: which === "boat" ? 103 : 287, y: shore.dock, k: shore.boat * 0.86 };
}

/* ------------------------------------------------------------------ */
/* The formation                                                       */
/* ------------------------------------------------------------------ */

/** Somebody's place behind the boat. */
export interface Slot {
  x: number;
  /** Their feet. */
  y: number;
  size: number;
  depth: number;
  /** 0 is the first of the chain and 1 the last place on the phone. When the bridge reaches somebody depends on this alone, so it is the same on every phone. */
  v: number;
}

interface Rider {
  id: PlayerId;
  depth: number;
}

/** Things get smaller with the distance, but not as fast as they really do: the first in line has a face as well. */
export const nearness = (v: number): number => 0.66 + 0.34 * v;
/** On the day of the bridge the back of the line is off the water, by so many widths. */
const TOO_HIGH = 0.58;

interface Box {
  l: number;
  r: number;
  t: number;
  b: number;
}
const cross = (a: Box, b: Box) => a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t;

/** Where a rider's name hangs: over the shins, below every chin. */
export const shin = (size: number): number => clamp(0.2 * size, 9, 32);

/** The middle of a name that is half this wide. At the edge of the phone it moves in. */
export const nameAt = (x: number, half: number): number => clamp(x, half + 3, WIDE - half - 3);

/** Nobody covers anybody's face, and neither does a name. */
function clear(line: readonly { slot: Slot; shape: Shape; tag: number; lift: number }[]): boolean {
  const all = line.map(({ slot, shape, tag, lift }) => {
    const { x, size } = slot;
    const y = slot.y - lift;
    return {
      y: slot.y,
      body: { l: x - shape.half * size, r: x + shape.half * size, t: y - shape.top * size, b: y },
      face: { l: x - 0.24 * size, r: x + 0.24 * size, t: y - shape.brow * size, b: y - shape.chin * size },
      tag: { l: nameAt(x, tag) - tag, r: nameAt(x, tag) + tag, t: y - shin(size), b: y - shin(size) + TAG },
    };
  });
  for (const a of all) {
    if (a.body.l < 4 || a.body.r > WIDE - 4) return false;
    for (const b of all) {
      if (a === b) continue;
      if (cross(a.tag, b.face)) return false;
      if (a.y > b.y && cross(a.body, b.face)) return false;
      if (a.y >= b.y && cross(a.tag, b.tag)) return false;
      if (a.y === b.y && cross(a.body, b.body)) return false;
    }
  }
  return true;
}

/** How far down the phone each row is. Two rows of people who hold the same thing are closer together. Before those who hang in the air (from row `high` on) there is `gap` times as much room, because they hang up into it. */
function rowsAt(depths: readonly number[], down: number, high: number, gap: number): number[] {
  const steps = depths.map((d, i): number => (i === 0 ? 0 : (d === depths[i - 1] ? 0.7 : 1) * (i === high ? gap : 1)));
  const whole = steps.reduce((a, b) => a + b, 0);
  const from = whole === 0 ? 0.7 : Math.max(down, whole <= 1 ? 0.34 : whole <= 2 ? 0.1 : 0);
  const to = whole === 0 ? 0.7 : whole <= 1 ? 0.94 : 1;
  let at = 0;
  return steps.map((s) => from + (to - from) * (whole ? (at += s) / whole : 0));
}

/** How a chain hangs: so many side by side at most, so far to each side of the middle, on which side the first one is, how far down, and how much room there is above those in the air. */
interface Way {
  cap: number;
  amp: number;
  start: 1 | -1;
  down: number;
  gap: number;
}

/** The part of the phone behind one boat. */
interface Part {
  x: number;
  half: number;
}

/** Behind which boat it is. */
export interface Lane extends Part {
  boat: BoatId;
}

interface Chain {
  line: readonly Rider[];
  part: Part;
  shape: (id: PlayerId) => Shape;
  tag: (id: PlayerId) => number;
  high: (depth: number) => boolean;
}

/** Everybody's place, if they were this large and hung this way. */
function build({ line, part, high }: Chain, { cap, amp, start, down, gap }: Way, size: number, shore: Shore): Record<PlayerId, Slot> {
  const rows: Rider[][] = [];
  for (const d of [...new Set(line.map((r) => r.depth))].sort((a, b) => a - b)) {
    const level = line.filter((r) => r.depth === d);
    const n = Math.ceil(level.length / cap);
    // The fuller row is the nearer one.
    for (let i = 0, at = 0; i < n; i++) {
      const take = Math.floor((level.length - at) / (n - i));
      rows.push(level.slice(at, at + take));
      at += take;
    }
  }
  const at = rowsAt(rows.map((r) => r[0].depth), down, rows.findIndex((r) => high(r[0].depth)), gap);
  const out: Record<PlayerId, Slot> = {};
  let side = start;
  rows.forEach((row, k) => {
    const v = at[k];
    const s = size * nearness(v);
    const y = lerp(shore.first, shore.last, v);
    const wide = row.length === 1 ? 0 : row.length === 2 ? amp * part.half : Math.min(part.half - 0.36 * s, 0.5 * (row.length - 1) * 1.3 * s);
    row.forEach((r, i) => {
      const x = row.length === 1 ? part.x + side * amp * part.half : part.x + (i / (row.length - 1)) * 2 * wide - wide;
      out[r.id] = { x, y, size: s, depth: r.depth, v };
    });
    if (row.length === 1) side = side === 1 ? -1 : 1;
  });
  return out;
}

const hung = (chain: Chain, slots: Readonly<Record<PlayerId, Slot>>) => chain.line.map((r) => ({ slot: slots[r.id], shape: chain.shape(r.id), tag: chain.tag(r.id), lift: chain.high(r.depth) ? TOO_HIGH * slots[r.id].size : 0 }));

const fits = (chain: Chain, slots: Readonly<Record<PlayerId, Slot>>, shore: Shore): boolean =>
  clear(hung(chain, slots)) &&
  // The first in line is behind the boat, not in it.
  chain.line.every((r) => r.depth > 1 || slots[r.id].y - chain.shape(r.id).brow * slots[r.id].size > shore.far + 6);

const most = (n: number): number => (n === 1 ? 226 : n === 2 ? 200 : n <= 4 ? 176 : 150);
const LEAST = 44;

/** The best of a few hundred ways to hang a chain down a phone: the one in which everybody is largest. Each has to beat the best so far, so most of them are tried only once. */
function bestWay(chain: Chain, shore: Shore): Way {
  const n = chain.line.length;
  const lifted = chain.line.some((r) => chain.high(r.depth));
  let best: Way = { cap: 4, amp: 0.5, start: 1, down: 0, gap: 1 };
  let size = LEAST - 4;
  for (const down of [0, 0.07, 0.14, 0.21])
    for (const gap of lifted ? [1.4, 1, 1.9, 2.4] : [1])
      for (const cap of [2, 3, 4, 1])
        for (const amp of n === 1 ? [0.14] : [0.42, 0.5, 0.58, 0.34, 0.66])
          for (const start of [1, -1] as const) {
            const way = { cap, amp, start, down, gap };
            while (size < most(n) && fits(chain, build(chain, way, size + 4, shore), shore)) [best, size] = [way, size + 4];
          }
  return best;
}

/** And how large they can be on this one. */
function largest(chain: Chain, way: Way, shore: Shore): number {
  for (let size = most(chain.line.length); size >= LEAST; size -= 4) if (fits(chain, build(chain, way, size, shore), shore)) return size;
  return LEAST;
}

/** Each chain as well as it can hang. If two of them are in each other's way, one is hung the other way round, or closer to the middle of its own half. */
function bestWays(chains: readonly Chain[], shore: Shore): Way[] {
  const ways = chains.map((c) => bestWay(c, shore));
  if (chains.length < 2) return ways;
  const sizeFor = (w: readonly Way[]) => Math.min(...chains.map((c, i) => largest(c, w[i], shore)));
  const apart = (w: readonly Way[], size: number) => clear(chains.flatMap((c, i) => hung(c, build(c, w[i], size, shore))));
  if (apart(ways, sizeFor(ways))) return ways;
  const other = (w: Way): Way[] => [w, { ...w, start: w.start === 1 ? -1 : 1 }, { ...w, amp: 0.34 }, { ...w, amp: 0.2 }];
  let [best, most] = [ways, 0];
  for (const a of other(ways[0]))
    for (const b of other(ways[1])) {
      const size = sizeFor([a, b]);
      if (size > most && apart([a, b], size)) [best, most] = [[a, b], size];
    }
  return best;
}

/* ------------------------------------------------------------------ */
/* What comes the other way                                            */
/* ------------------------------------------------------------------ */

/** Seconds from the horizon to the first in line, and from there to the last. */
const COMING = 1.15;
const PASSING = 0.95;
/** How much of its speed it has when it gets to the first. */
const BRISK = 0.5;
/** So long after it has come into sight does it reach somebody at v. */
export const meets = (v: number): number => COMING + (PASSING * (Math.sqrt(BRISK * BRISK + 4 * (1 - BRISK) * v) - BRISK)) / (2 * (1 - BRISK));

/** The bridge or the ramp, so many seconds after it came into sight: where its foot is, and how large it is, as a part of somebody in the last place. */
export function coming(since: number, shore: Shore): { y: number; k: number } {
  if (since < COMING) {
    const u = Math.max(0, since / COMING) ** 2.4;
    return { y: lerp(shore.horizon + 2, shore.first, u), k: nearness(0) * (0.03 + 0.97 * u) };
  }
  const u = (since - COMING) / PASSING;
  const past = Math.max(0, u - 1);
  const v = u <= 1 ? BRISK * u + (1 - BRISK) * u * u : 1 + (2 - BRISK) * past + past * past;
  return { y: lerp(shore.first, shore.last, v), k: nearness(v) };
}

/** Sizes of the bridge and the ramp, as parts of a skier's width. */
export const DECK = { from: 1.18, to: 1.62 } as const;
export const SLOPE = 0.4;
/** Flat against the bridge for this long, then down into the water. */
const FLAT = 0.24;
const DROP = 0.42;
/** Up the ramp. */
const CLIMB = 0.16;
const HOP = 0.4;

export interface Slant {
  x: number;
  /** Half of its width, as a part of a skier's width where it is. */
  half: number;
}

/* ------------------------------------------------------------------ */
/* The whole show                                                      */
/* ------------------------------------------------------------------ */

export interface PocketStage {
  shore: Shore;
  times: Timeline | null;
  /** Everybody's place while something is asked, and while the arms go out. */
  ask: Record<PlayerId, Spot>;
  home: Record<PlayerId, Spot>;
  riding: PlayerId[];
  /** The boats that have somebody on their rope, and which part of the phone is theirs in the second shot. */
  lanes: Lane[];
  slot: Record<PlayerId, Slot>;
  tail: PlayerId | null;
  ramps: Slant[];
  hits: Record<PlayerId, number>;
  lands: Record<PlayerId, number>;
  /** In calm mode the show is a few still pictures: this one stands for the moment t, and they change at `cuts`. */
  still(t: number): number;
  cuts: number[];
  /** Null once a boat is gone. `t` null: something is being asked. */
  boat(which: BoatId, t: number | null, calm?: boolean): { x: number; y: number; k: number } | null;
  lake(id: PlayerId, t: number | null, idle: number, calm?: boolean): Pose;
  ride(id: PlayerId, t: number, idle: number, calm?: boolean): Pose;
  /** The bridge or the ramps. Null while there is nothing to see of them. */
  ahead(t: number, calm?: boolean): { y: number; k: number } | null;
}

/** The size that a figure in the last place would have; everything on the water ahead goes by it. */
export const sizeOf = (stage: Pick<PocketStage, "slot">): number => {
  const [one] = Object.values(stage.slot);
  return one ? one.size / nearness(one.v) : 120;
};

const still = { k: 1, lift: 0, turn: 0, flip: 0, wide: 1, tall: 1, out: false } as const;

export function directPocket(ids: readonly PlayerId[], boats: 1 | 2, cue: Cue | null, tall: number, shapes: Readonly<Record<PlayerId, Shape>> = {}, tags: Readonly<Record<PlayerId, number>> = {}): PocketStage {
  const shore = shoreOf(tall);
  const shape = (id: PlayerId) => shapes[id] ?? PLAIN;
  const top = shore.dock + 20;
  const halves = ids.map((id) => shape(id).half);
  const [asking, watching] = [lay(halves, top, tall - FOOT), lay(halves, top, tall - 12)];
  const ask = Object.fromEntries(ids.map((id, i) => [id, asking[i]]));
  const home = Object.fromEntries(ids.map((id, i) => [id, watching[i]]));

  const result = cue?.result ?? null;
  const holds: Readonly<Record<PlayerId, Hold>> = cue?.holds ?? {};
  const sign = cue?.sign ?? null;
  const times = result ? showTimes(result, sign) : null;
  const riding = result ? ids.filter((id) => result.depth[id] !== undefined) : [];
  const lanes = (["boat", "boat2"] as const).filter((b) => riding.some((id) => result!.boat[id] === b));
  const high = (depth: number) => sign === "bridge" && depth >= BRIDGE_FROM;

  /* The formation. Two chains share the phone, and everybody in both is the same size. */
  const slot: Record<PlayerId, Slot> = {};
  /** The boat with more people behind it gets more of the phone. */
  const share = clamp(riding.filter((id) => result!.boat[id] === "boat").length / Math.max(1, riding.length), 0.34, 0.66);
  const parts = lanes.map((boat): Lane => (lanes.length === 1 ? { boat, x: WIDE / 2, half: WIDE / 2 } : boat === "boat" ? { boat, x: (WIDE * share) / 2, half: (WIDE * share) / 2 } : { boat, x: (WIDE * (1 + share)) / 2, half: (WIDE * (1 - share)) / 2 }));
  /** Whoever holds the same person stands together. */
  const inTurn = (a: PlayerId, b: PlayerId) => result!.depth[a] - result!.depth[b] || ids.indexOf(holds[a] as PlayerId) - ids.indexOf(holds[b] as PlayerId) || ids.indexOf(a) - ids.indexOf(b);
  const chains = lanes.map((b, i): Chain => ({ line: riding.filter((id) => result!.boat[id] === b).sort(inTurn).map((id) => ({ id, depth: result!.depth[id] })), part: parts[i], shape, tag: (id) => tags[id] ?? 34, high }));
  // Worked out for the smallest phone, and then the same on all of them: the bridge has to meet everybody everywhere at once.
  const ways = bestWays(chains, shoreOf(SMALLEST));
  const size = Math.min(...chains.map((c, i) => largest(c, ways[i], shore)));
  chains.forEach((c, i) => Object.assign(slot, build(c, ways[i], size, shore)));

  /** Whose turn it is to be yanked off. */
  const turnOf: Record<PlayerId, number> = {};
  for (const b of lanes)
    riding
      .filter((id) => result!.boat[id] === b)
      .sort(inTurn)
      .forEach((id, i) => (turnOf[id] = i));
  const most = Math.max(1, ...Object.values(turnOf));

  const go = times?.go ?? Infinity;
  const cut = times?.cut ?? null;
  const from = times?.sign ?? Infinity;
  const alone = riding.length === 0;
  const quiet = alone || (result?.left.length ?? 0) > 0;
  /** The moment by which the bridge or the ramp is over. */
  const after = times?.sign != null ? from + 2.2 : Infinity;

  /* The bridge meets whoever is in the air. The ramp stands in the way of whoever is second. */
  const hits: Record<PlayerId, number> = {};
  const lands: Record<PlayerId, number> = {};
  for (const id of result?.bonked ?? []) hits[id] = from + meets(slot[id].v);
  for (const id of result?.flew ?? []) lands[id] = from + meets(slot[id].v) + CLIMB + FLIGHT;
  const ramps: Slant[] =
    sign !== "ramp"
      ? []
      : lanes.map((b, i) => {
          const seconds = (result?.flew ?? []).filter((id) => result!.boat[id] === b).map((id) => slot[id]);
          if (!seconds.length) return { x: parts[i].x, half: 0.6 };
          const xs = seconds.map((s) => s.x);
          return { x: (Math.min(...xs) + Math.max(...xs)) / 2, half: (Math.max(...xs) - Math.min(...xs)) / 2 / Math.min(...seconds.map((s) => s.size)) + 0.52 };
        });

  const tail = times?.whip != null ? ([...riding].sort((a, b) => slot[a].depth - slot[b].depth || slot[a].y - slot[b].y).at(-1) ?? null) : null;

  /** When somebody's hand lands on them. */
  const slapped: Record<PlayerId, number[]> = {};
  result?.order.forEach((id, i) => {
    const on = holds[id];
    if (!isBoat(on)) (slapped[on] ??= []).push(times!.arms[i] + 0.24);
  });

  /** Everything that leaves gets smaller around the point where the sun goes down. */
  const away = (p: { x: number; y: number }, k: number) => ({ x: WIDE / 2 + (p.x - WIDE / 2) * k, y: shore.horizon + 3 + (p.y - shore.horizon - 3) * k });

  const lake: PocketStage["lake"] = (id, t, idle, calm) => {
    const [a, h] = [ask[id], home[id]];
    const i = ids.indexOf(id);
    const s = shape(id);
    const adrift = result !== null && holds[id] === undefined;
    // From where the question was to where the show is: the button at the bottom has gone.
    const near = t === null ? 0 : calm ? 1 : easeInOut(ramp(t, 0, 0.6));
    const p: Pose = { ...still, x: h.x, y: lerp(a.y, h.y, near) + (calm ? 0 : Math.sin(idle * 2.1 + i * 1.7) * 2.5), size: h.size, k: lerp(a.size / h.size, 1, near), sink: adrift ? s.ringSink : s.sink, wet: true };
    if (t === null) return p;
    if (!calm) for (const at of slapped[id] ?? []) p.tall -= 0.14 * Math.sin(ramp(t, at, at + 0.32) * Math.PI);
    // Nobody rode: the wash of the boat comes back and goes over them, first over those at the back.
    if (alone && !calm) {
      const at = washAt(go, (h.y - shore.horizon) / (tall - shore.horizon));
      p.sink += 52 * Math.sin(ramp(t, at - 0.12, at + 0.4) * Math.PI);
    }
    if (t < go || !slot[id]) return p;
    if (calm) return { ...p, out: t > go + 0.4 };
    // Pulled away after the boat, one behind the other.
    const start = 0.08 + Math.min(0.17, 0.6 / most) * turnOf[id];
    const u = ramp(t - go, start, start + 0.62);
    const k = 1 / (1 + 26 * u ** 2.1);
    return { ...p, ...away(p, k), k: p.k * k, sink: p.sink - 46 * easeOut(ramp(u, 0, 0.3)), turn: (h.x < WIDE / 2 ? 1 : -1) * 16 * easeOut(ramp(u, 0, 0.3)), out: u >= 1 };
  };

  const boat: PocketStage["boat"] = (which, t, calm) => {
    const b = dockOf(which, boats, shore);
    if (t === null || t < go) return b;
    if (calm) return quiet && t > go + 0.4 ? null : b;
    const u = ramp(t - go, 0, 1.05);
    const k = 1 / (1 + 16 * u ** 2);
    return u >= 1 ? null : { ...away(b, k), k: b.k * k };
  };

  const ahead: PocketStage["ahead"] = (t, calm) => {
    if (times?.sign == null || t < from) return null;
    if (calm) return t >= after ? { y: lerp(shore.first, shore.last, 0.44), k: nearness(0.44) } : null;
    const c = coming(t - from, shore);
    // Gone when its upper edge has left the phone.
    return c.y - DECK.to * size * c.k > tall + 10 ? null : c;
  };

  const ride: PocketStage["ride"] = (id, t, idle, calm) => {
    const s = slot[id];
    const side = s.x < WIDE / 2 ? 1 : -1;
    const swing = calm || cut === null ? 0 : Math.sin((t - cut) * 2.6 - s.depth * 0.9);
    const up = high(s.depth);
    const p: Pose = { ...still, x: s.x + swing * Math.min(9, 2 + s.depth * 1.6), y: s.y, size: s.size, lift: up ? (TOO_HIGH + swing * 0.03) * s.size : calm ? 0 : Math.max(0, Math.sin(idle * 7 + s.depth)) * 2, sink: 0, turn: side * -5 + swing * (2 + Math.min(4, s.depth)), wet: false };

    const hit = hits[id];
    if (hit !== undefined && t >= hit) {
      const w = shape(id);
      const down = calm ? 1 : ramp(t, hit + FLAT, hit + FLAT + DROP);
      const bob = calm ? 0 : Math.sin(idle * 2.1 + s.depth * 1.7) * 3;
      const bed = Math.min(s.y + 4, tall - TAG - 10);
      if (down >= 1) return { ...p, x: s.x, y: bed + bob, k: 0.86, lift: 0, sink: w.sink, turn: 0, wet: true };
      // It carries them along towards us, then lets go of them.
      const c = coming(Math.min(t - hit, FLAT) + meets(s.v), shore);
      const k = (size * c.k) / s.size;
      const drop = easeInOut(down);
      return { ...p, x: s.x, y: lerp(Math.min(c.y, tall + 24), bed, drop), k: lerp(k, 0.86, drop), lift: TOO_HIGH * s.size * (1 - down * down), sink: w.sink * ramp(down, 0.6, 1), turn: -34 * Math.sin(down * Math.PI), wide: 1.22 - 0.22 * down, tall: 0.86 + 0.14 * down, wet: down > 0.6 };
    }
    if (sign === "ramp" && !calm) {
      const met = t - from - meets(s.v);
      const flies = lands[id] !== undefined;
      if (met > 0 && (flies || ramps.some((r) => Math.abs(r.x - s.x) < (r.half + 0.12) * s.size))) {
        const edge = SLOPE * s.size;
        if (met < CLIMB) return { ...p, lift: edge * (met / CLIMB), turn: 0 };
        const air = (met - CLIMB) / (flies ? FLIGHT : HOP);
        if (air < 1 && flies) return { ...p, lift: edge * (1 - air) + 3.4 * s.size * air * (1 - air), turn: 0, flip: -360 * easeInOut(air), k: 1 + 0.18 * Math.sin(air * Math.PI) };
        if (air < 1) return { ...p, lift: edge * (1 - air * air) };
      }
    }
    if (id === tail && !calm) {
      const u = ramp(t, times!.whip!, times!.whip! + WHIP_SECONDS);
      const k = Math.sin(u * Math.PI);
      // Right across the phone in front of everybody, and back.
      const other = s.x < WIDE / 2 ? Math.min(WIDE - 78, s.x + 220) : Math.max(78, s.x - 220);
      return { ...p, x: lerp(p.x, other, easeInOut(k)), y: s.y + 6 * k, k: 1 + 0.3 * k, turn: p.turn + side * 24 * Math.cos(u * Math.PI) * k };
    }
    return p;
  };

  const cuts = [...(quiet && times ? [go + 0.4] : []), ...(cut !== null ? [cut] : []), ...(after < Infinity ? [after] : [])];
  const stillAt = (t: number) => {
    if (t < (cuts[0] ?? Infinity)) return Math.min(t, go);
    if (cut === null || t < cut) return go + 0.7;
    return t < after ? cut + 0.01 : (times?.points ?? t);
  };

  return { shore, times, ask, home, riding, lanes: parts, slot, tail, ramps, hits, lands, still: stillAt, cuts, boat, lake, ride, ahead };
}

/* ------------------------------------------------------------------ */
/* Room in a crowd                                                     */
/* ------------------------------------------------------------------ */

/** What somebody takes up on the phone, so many seconds into the show, if nothing sways. */
function taken(stage: PocketStage, id: PlayerId, t: number, shape: Shape, tag: number) {
  const p = stage.ride(id, t, 0, true);
  const s = p.size * p.k;
  const feet = p.y - p.lift + (p.sink / 200) * s;
  const name = p.wet ? p.y + 3 : p.y - p.lift - shin(s);
  return {
    x: p.x,
    y: p.y,
    s,
    feet,
    name,
    face: { l: p.x - 0.26 * s, r: p.x + 0.26 * s, t: feet - shape.brow * s, b: feet - shape.chin * s },
    body: { l: p.x - shape.half * s, r: p.x + shape.half * s, t: feet - shape.top * s, b: Math.min(feet, p.y) },
    tag: { l: nameAt(p.x, tag) - tag, r: nameAt(p.x, tag) + tag, t: name, b: name + TAG },
  };
}

/** What the arm that holds nothing can do without a hand in somebody's face: out to the side, up in the air, or down. */
export function freeArm(stage: PocketStage, shapes: Readonly<Record<PlayerId, Shape>>, id: PlayerId, side: 1 | -1): "out" | "up" | "hang" {
  const t = stage.times?.cut ?? 0;
  const shape = (who: PlayerId) => shapes[who] ?? PLAIN;
  const me = taken(stage, id, t, shape(id), 0);
  const others = stage.riding.filter((o) => o !== id).map((o) => taken(stage, o, t, shape(o), 0)).filter((o) => o.y <= me.y);
  const reach = (from: number, to: number, low: number, high: number): Box => {
    const [a, b] = [me.x + side * from * me.s, me.x + side * to * me.s];
    return { l: Math.min(a, b), r: Math.max(a, b), t: me.feet - (shape(id).arm + high) * me.s, b: me.feet - (shape(id).arm + low) * me.s };
  };
  const { half } = shape(id);
  if (!others.some((o) => cross(reach(half - 0.05, half + 0.36, -0.09, 0.13), o.face))) return "out";
  return others.some((o) => cross(reach(half - 0.05, half + 0.2, 0, 0.44), o.face)) ? "hang" : "up";
}

/** So much of the first box is under the second. */
const under = (a: Box, b: Box): number => (Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t))) / ((a.r - a.l) * (a.b - a.t));

/** Where the points of a ride are written: at the upper corner of whoever gets them, or wherever they cover the least. */
export interface Mark {
  /** From where they meet the water. */
  dx: number;
  dy: number;
  /** Of the letters, in units. */
  size: number;
}

export function marksOf(stage: PocketStage, shapes: Readonly<Record<PlayerId, Shape>>, tags: Readonly<Record<PlayerId, number>>, digits: Readonly<Record<PlayerId, number>>, large: PlayerId): Record<PlayerId, Mark> {
  const { riding, times } = stage;
  if (!times) return {};
  const all = riding.map((id) => ({ id, shape: shapes[id] ?? PLAIN, wing: tags[id] ?? 34, ...taken(stage, id, times.points, shapes[id] ?? PLAIN, tags[id] ?? 34) }));
  const chosen: Record<PlayerId, { mark: Mark; box: Box }> = {};
  // Twice: the second time everybody knows where the others are.
  for (let round = 0; round < 2; round++)
    for (const one of all) {
      const { id, x, y, s, feet, shape, wing, name } = one;
      const out = x < WIDE / 2 ? -1 : 1;
      const full = clamp(s * 0.276, 22, 42) * (id === large ? 1.25 : 1);
      let least = Infinity;
      for (const [step, k] of [1, 0.88, 0.78, 0.66].entries()) {
        const size = Math.max(17, full * k);
        const wide = (0.62 * (digits[id] ?? 2) + 0.32) * size;
        const beside = wing + wide / 2 + 3;
        const places = [
          { x: x + out * 0.4 * s, y: feet - (shape.top - 0.14) * s },
          { x: x - out * 0.4 * s, y: feet - (shape.top - 0.14) * s },
          { x, y: feet - shape.top * s - 0.2 * size },
          { x: nameAt(x, wing) + out * beside, y: name + TAG / 2 + 0.2 * size },
          { x: nameAt(x, wing) - out * beside, y: name + TAG / 2 + 0.2 * size },
          { x: x + out * (shape.half * s + 0.3 * wide), y: feet - 0.42 * s },
          { x: x - out * (shape.half * s + 0.3 * wide), y: feet - 0.42 * s },
          { x: x + out * 0.5 * s, y: feet - (shape.top + 0.02) * s },
          { x: x - out * 0.5 * s, y: feet - (shape.top + 0.02) * s },
          // Over the board, below the name.
          { x: x + out * 0.2 * s, y: name + TAG + 0.9 * size },
          { x: x - out * 0.2 * s, y: name + TAG + 0.9 * size },
        ];
        places.forEach((at, i) => {
          const [cx, cy] = [clamp(at.x, wide / 2 + 3, WIDE - wide / 2 - 3), at.y];
          // It rises a little while it is there.
          const box = { l: cx - wide / 2, r: cx + wide / 2, t: cy - 0.88 * size, b: cy + 0.52 * size };
          // Smaller is better than on top of a name, and even a corner of one counts.
          const spoils = (b: Box, least = 0.5) => (cross(box, b) ? least + 4 * under(box, b) : 0);
          // Right above them is where the arm goes that holds on to something.
          let cost = 0.12 * step + 0.015 * i + (i === 2 ? 0.1 : 0) + spoils(one.face, 0.3) + spoils(one.tag, 1) + (box.b > stage.shore.tall - 2 ? 2 : 0);
          // Whose they are has to be plain: nearer to their owner than to anybody else.
          const far = (o: { face: Box }) => Math.hypot(cx - (o.face.l + o.face.r) / 2, cy - (o.face.t + o.face.b) / 2);
          for (const o of all) {
            if (o === one) continue;
            if (far(o) < far(one)) cost += 0.45;
            cost += spoils(o.face) + spoils(o.tag) + 0.5 * under(box, o.body);
            if (chosen[o.id]) cost += spoils(chosen[o.id].box);
          }
          if (cost < least) {
            least = cost;
            chosen[id] = { mark: { dx: cx - x, dy: cy - y, size }, box };
          }
        });
      }
    }
  return Object.fromEntries(Object.entries(chosen).map(([id, { mark }]) => [id, mark]));
}

/* ------------------------------------------------------------------ */
/* Waves                                                               */
/* ------------------------------------------------------------------ */

/** The big one that changes the picture is this high, without its crests. */
export const WAVE = 1240;
/** Where its upper edge is, so many seconds after its first drop: it comes from the horizon and goes over us. */
export const waveY = (since: number, tall: number): number => -WAVE - 70 + (WAVE + tall + 140) * (since / (2 * WAVE_HALF));

/** The little one, when nobody rode: 0 at the horizon, 1 at the bottom of the phone. */
export const washOf = (t: number, go: number): number => ramp(t, go + 0.8, go + 1.75);
const washAt = (go: number, far: number): number => go + 0.8 + 0.95 * far;
