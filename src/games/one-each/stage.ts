/**
 * Where everybody is at every moment of a set. Pure arithmetic: Tv.tsx asks
 * for a pose sixty times a second and moves what is on the page.
 *
 * Up to four people wait in the wings, left and right of the chairs. A crowd
 * waits along the front of the stage, with the chairs behind them.
 */

import type { PlayerId } from "@/hub/contract";
import { easeInOut, easeOut, ramp } from "@/party/time";
import { decides, showTimes, UNROLL, type Beat } from "./engine";

/** What the stage needs to know about somebody's body, in figure units (200 to the em). */
export interface Body {
  /** Where it ends below, which is what sits down. */
  hip: number;
  /** The top of the head. */
  crown: number;
}

export interface Spot {
  x: number;
  y: number;
}

export interface Floor {
  /** Waiting along the front instead of in the wings. */
  crowd: boolean;
  /** Width of a figure in scene units. */
  size: number;
  /** Chairs are drawn for a figure of 165. */
  k: number;
  /** The middle of each chair's feet, from the left. */
  chairs: Spot[];
  /** The feet of everybody who waits, in seat order. */
  homes: Spot[];
  /** Up to four people have their names in one row along the front of the stage. */
  names: number;
  /** Names that stand side by side take turns: high, low, high. */
  stagger: boolean;
  /** The lower rim of the lamps. */
  lamp: number;
  /** The middle of the sign over chair i. In a big crowd they take turns, too. */
  hook: (i: number) => number;
  /** How wide such a sign may be, and on how many lines. */
  sign: number;
  lines: 1 | 2;
}

const MIDDLE = 608;
/** The chairs were drawn for somebody this wide. */
const DRAWN = 165;

export function floorPlan(chairs: number, people: number): Floor {
  const n = Math.max(1, chairs);
  const row = (count: number, gap: number, y: number): Spot[] => Array.from({ length: count }, (_, i) => ({ x: MIDDLE + (i - (count - 1) / 2) * gap, y }));
  if (Math.max(n, people) <= 4) {
    const size = n <= 3 ? 200 : 188;
    const gap = n <= 3 ? 210 : 188;
    const left = Math.ceil(people / 2);
    const homes = Array.from({ length: people }, (_, i) => {
      const [k, all] = i < left ? [i, left] : [people - 1 - i, people - left];
      const [x, y] = all === 1 ? [120, 480] : k ? [174, 452] : [68, 484];
      return { x: i < left ? x : 2 * MIDDLE - x, y };
    });
    return { crowd: false, size, k: size / DRAWN, chairs: row(n, gap, 474), homes, names: 495, stagger: false, lamp: 146, hook: () => 189, sign: gap - 4, lines: 2 };
  }
  const gap = Math.min(172, 1096 / n);
  const size = Math.min(130, gap * 0.95);
  const wait = Math.min(186, 1140 / Math.max(1, people));
  const turns = gap < 165;
  const head = 386 - (size / DRAWN) * 80 - size * 0.84;
  return {
    crowd: true,
    size,
    k: size / DRAWN,
    chairs: row(n, gap, 386),
    homes: row(people, wait, people > 6 ? 484 : 500),
    names: 0,
    stagger: people > 6,
    lamp: turns ? 130 : 152,
    hook: (i) => head - 20 - (turns && i % 2 ? 58 : 0),
    sign: turns ? gap * 1.9 : gap - 6,
    lines: turns ? 1 : 2,
  };
}

/* ------------------------------------------------------------------ */
/* Poses                                                               */
/* ------------------------------------------------------------------ */

type Legs = "stand" | "sit" | "floor";

export interface Pose {
  /** The point their body ends at below, in scene units. */
  x: number;
  y: number;
  /** Degrees, and squashed: across and up. Around the feet of whoever stands, around the seat of everybody else. */
  turn: number;
  wide: number;
  tall: number;
  legs: Legs;
  walking: boolean;
  /** In front of what. */
  z: number;
}

const still = { turn: 0, wide: 1, tall: 1, walking: false };

/** How far the body of somebody standing is above the floor, in ems. */
export const legsOf = (b: Body): number => (222 - b.hip) / 200;

export function standing(at: Spot, b: Body, size: number, idle = 0): Pose {
  const breath = Math.sin(idle * 2.3 + at.x) * 0.012;
  return { ...still, x: at.x, y: at.y - legsOf(b) * size, wide: 1 - breath, tall: 1 + breath, legs: "stand", z: Math.round(at.y) };
}

function sitting(at: Spot, seat: number, idle: number, z: number): Pose {
  const breath = Math.sin(idle * 2.1 + at.x) * 0.012;
  return { ...still, x: at.x, y: at.y - seat, wide: 1 - breath, tall: 1 + breath, legs: "sit", z };
}

/** From here to there on foot, in small hops. */
function walking(from: Spot, to: Spot, k: number, b: Body, size: number, strides: number): Pose {
  const step = k * strides * Math.PI;
  const p = standing({ x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k }, b, size);
  const on = k > 0 && k < 1;
  // Nobody walks behind a chair, or the best faces of the night would be hidden by a kitchen chair.
  return { ...p, y: p.y - Math.abs(Math.sin(step)) * size * 0.07, turn: Math.sin(step) * 5 + Math.sign(to.x - from.x) * 4, walking: on, z: on ? Math.round(545 + p.y / 14) : p.z };
}

/** Sat down with a bump at 0. */
const bump = (since: number): number => (since < 0 || since > 0.5 ? 0 : Math.sin(since * 20) * Math.exp(-since * 9) * 0.2);

/* ------------------------------------------------------------------ */
/* Heaps                                                               */
/* ------------------------------------------------------------------ */

interface Slump {
  /** From the middle of the chair, in ems. */
  dx: number;
  up: number;
  turn: number;
  /** Rows from the floor up. */
  row: number;
}

/** Everybody who wanted the same chair, on the floor in front of it. The last one lands on top, across the others. */
export function heap(people: number): Slump[] {
  if (people === 2) return [
    { dx: -0.3, up: 0, turn: -20, row: 0 },
    { dx: 0.32, up: 0, turn: 24, row: 0 },
  ];
  const rows: number[] = [];
  // Four on one chair sit closer, or they would hide behind the chairs beside it.
  const spread = people === 4 ? 0.4 : 0.52;
  let left = people - 1;
  // Wide enough at the bottom to carry the rest.
  let wide = people <= 3 ? 2 : people <= 5 ? 3 : 4;
  while (left > 0) {
    rows.push(Math.min(left, wide));
    left -= wide;
    wide = Math.max(1, wide - 1);
  }
  const out = rows.flatMap((count, row) =>
    Array.from({ length: count }, (_, i): Slump => {
      const off = i - (count - 1) / 2;
      return { dx: off * spread, up: row * 0.46, turn: off * 20 + (((i * 5 + row * 3) % 4) - 1.5) * 5, row };
    }),
  );
  out.push({ dx: -0.42, up: 0.8 + (rows.length - 1) * 0.46, turn: 80, row: rows.length });
  return out;
}
/** How high a heap is, in ems. */
const heapTop = (people: number): number => (people === 2 ? 0.8 : heap(people).at(-1)!.up + 0.46);
/** And from its middle to its edge. */
const heapHalf = (people: number): number => 0.36 + Math.max(...heap(people).map((s) => Math.abs(s.dx)));

/**
 * How far each crash moves aside: away from a chair that will be lit up empty
 * in a moment, and so that two heaps beside each other stay two heaps.
 */
export function heapShifts(beats: readonly ShowBeat[], floor: Floor): Record<number, number> {
  const empty = beats.find((b) => b.kind === "empty")?.chairs ?? [];
  const seated = beats.flatMap((b) => (b.kind === "sit" ? b.chairs : []));
  const gap = floor.chairs.length > 1 ? floor.chairs[1].x - floor.chairs[0].x : 0;
  const list = beats
    .flatMap((b, beat) => {
      if (b.kind !== "crash" || b.denies) return [];
      const [chair] = b.chairs;
      const from = floor.chairs[chair].x;
      const half = heapHalf(b.who.length) * floor.size;
      const over = Math.min(floor.size * 0.5, Math.max(0, half + floor.size * 0.46 - gap));
      const push = (side: number) => (empty.includes(chair + side) ? 1 : seated.includes(chair + side) ? 0.4 : 0);
      return [{ beat, from, x: from + (push(-1) - push(1)) * over, half }];
    })
    .sort((a, b) => a.x - b.x);
  for (let round = 0; round < 8; round++) {
    for (let i = 1; i < list.length; i++) {
      const over = list[i - 1].x + list[i - 1].half + list[i].half - list[i].x;
      if (over <= 0) continue;
      list[i - 1].x -= over / 2;
      list[i].x += over / 2;
    }
    for (const h of list) h.x = Math.min(1200 - h.half, Math.max(16 + h.half, h.x));
  }
  return Object.fromEntries(list.map((h) => [h.beat, h.x - h.from]));
}

/* ------------------------------------------------------------------ */
/* The show                                                            */
/* ------------------------------------------------------------------ */

export type ShowBeat = Omit<Beat, "names"> & { labels: string[]; faces: PlayerId[]; line: string };

/** What somebody does in the show, and when. */
type Act =
  /** `stop` is when they have reached the chair. Whoever decides everything takes a look around there first. */
  | { kind: "sit"; beat: number; chair: number; go: number; stop: number; land: number; gold: boolean }
  /** They step forward, have nothing to show, and go `back`. */
  | { kind: "noise"; beat: number; go: number; land: number; back: number }
  /** `order`: who gets there first. `hit` is when they meet somebody, `down` when they are on the floor. */
  | { kind: "crash"; beat: number; chair: number; go: number; hit: number; down: number; order: number; of: number }
  /** Two people in an open set, one of whom says there was nobody else: they sit, and the other lands on their lap. */
  | { kind: "denies"; beat: number; chair: number; go: number; land: number; hit: number }
  | { kind: "lap"; beat: number; chair: number; go: number; hit: number }
  | { kind: "stay" };

interface Turn {
  at: number;
  end: number;
  /** The moment that counts: they sit, they collide, the name of the empty chair unrolls. */
  hit: number;
  /** When its sentence goes up. Never before the picture has said it. */
  say: number;
  /** When the last of a heap is down. */
  down?: number;
}

/** How long the stage holds its breath before the last one walks. */
const HOLD = 0.8;
/** From the floor onto a chair. */
const JUMP = 0.2;

export interface Script {
  acts: Record<PlayerId, Act>;
  /** One for each beat of the show. */
  turns: Turn[];
  points: number;
  end: number;
}

/** `xOf`: where somebody waits, so that two people who collide come from their own side. */
export function direct(beats: readonly ShowBeat[], xOf: (id: PlayerId) => number): Script {
  const { at, points, end } = showTimes(beats);
  const acts: Record<PlayerId, Act> = {};
  const turns = beats.map((b, beat): Turn => {
    const from = at[beat];
    const to = at[beat + 1] ?? points;
    const long = to - from;
    if (b.kind === "sit") {
      const slow = decides(beats, beat);
      // Nobody moves. Then the walk, a stop, one look to the left and one to the right.
      const go = from + (slow ? HOLD : 0);
      const land = slow ? go + 1.16 : from + Math.min(0.58, long * 0.95);
      const stop = slow ? go + 0.6 : land - JUMP;
      acts[b.who[0]] = { kind: "sit", beat, chair: b.chairs[0], go, stop, land, gold: b.gold };
      return { at: from, end: to, hit: land, say: land + (slow ? 0.05 : 0) };
    }
    if (b.kind === "noise") {
      for (const id of b.who) acts[id] = { kind: "noise", beat, go: from, land: from + 0.35, back: to - 0.1 };
      return { at: from, end: to, hit: from + 0.4, say: from + 0.55 };
    }
    if (b.kind === "crash") {
      const f = Math.min(1, long / 1.9);
      const chair = b.chairs[0];
      if (b.denies) {
        const [other] = b.who.filter((id) => id !== b.denies);
        const hit = from + 1.05 * f;
        acts[b.denies] = { kind: "denies", beat, chair, go: from, land: from + 0.5 * f, hit };
        acts[other] = { kind: "lap", beat, chair, go: from + 0.55 * f, hit };
        return { at: from, end: to, hit, say: hit + 0.1 };
      }
      const hit = from + 0.5 * f;
      let last = hit;
      const [one, two, ...others] = b.who;
      [...[one, two].sort((x, y) => xOf(x) - xOf(y)), ...others].forEach((id, order) => {
        // Two run. The rest run after them, and one comes strolling in.
        const stroll = order === b.who.length - 1 && order > 1;
        const meets = hit + (order < 2 ? 0 : (stroll ? 0.7 : (0.42 * (order - 1)) / (b.who.length - 1)) * f);
        const down = meets + (order < 2 ? 0.56 : 0.3) * f;
        last = Math.max(last, down);
        acts[id] = { kind: "crash", beat, chair, go: from + (stroll ? 0.2 * f : 0), hit: meets, down, order, of: b.who.length };
      });
      return { at: from, end: to, hit, say: last + 0.1, down: last };
    }
    if (b.kind === "empty") return { at: from, end: to, hit: from + 1.35, say: from + 1.55 + UNROLL * Math.max(0, b.labels.length - 1) };
    // Whoever has just filled the last chair keeps their sentence a little longer.
    return { at: from, end: to, hit: from + 0.12, say: from + 0.6 };
  });
  return { acts, turns, points, end };
}

/** Where somebody stands to show that they have nothing to show: in front of the chairs. */
export const noiseSpot = (floor: Floor, home: Spot): Spot => (floor.crowd ? { x: home.x, y: home.y + 10 } : { x: home.x + (home.x < MIDDLE ? 58 : -58), y: 494 });

export interface Cast {
  floor: Floor;
  /** Height of the seat of chair i above the floor, before scaling. */
  seat: (chair: number) => number;
  home: (id: PlayerId) => Spot;
  body: (id: PlayerId) => Body;
  /** See heapShifts(). */
  shift: (beat: number) => number;
}

/** Everybody at `t` seconds into the show. `idle` is any clock: it only makes them breathe. */
export function poseIn(script: Script, id: PlayerId, t: number, idle: number, cast: Cast): Pose {
  const { floor, home, body } = cast;
  const { size, k } = floor;
  const b = body(id);
  const from = home(id);
  const act = script.acts[id];
  const wait = standing(from, b, size, idle);
  if (!act || act.kind === "stay" || t < act.go) return wait;

  if (act.kind === "noise") {
    const front = noiseSpot(floor, from);
    if (t < act.back) return walkTo(from, front, ramp(t, act.go, act.land), b, size, 2, idle);
    return walkTo(front, from, ramp(t, act.back, act.back + 0.35), b, size, 2, idle);
  }

  const chair = floor.chairs[act.chair];
  const seat = cast.seat(act.chair) * k;
  const front = { x: chair.x, y: chair.y + 14 * k };
  const seated = sitting(chair, seat, idle, chair.y + 2);

  if (act.kind === "sit" || act.kind === "denies") {
    const jump = act.land - JUMP;
    if (t < jump) return walkTo(from, front, easeInOut(ramp(t, act.go, act.kind === "sit" ? act.stop : jump)), b, size, 4, idle);
    if (t < act.land) {
      const j = ramp(t, jump, act.land);
      const up = standing(front, b, size);
      return { ...seated, y: up.y + (seated.y - up.y) * j - Math.sin(j * Math.PI) * size * 0.16, legs: j < 0.45 ? "stand" : "sit" };
    }
    const since = t - act.land;
    const p = { ...seated, wide: seated.wide + bump(since) * 0.6, tall: seated.tall - bump(since) };
    if (act.kind === "sit" || t < act.hit) return p;
    // Somebody has landed on them, and they are not going to mention it.
    return { ...p, x: p.x - size * 0.2, turn: -7, tall: p.tall - 0.05 - bump(t - act.hit), wide: p.wide + 0.03 };
  }

  if (act.kind === "lap") {
    const jump = act.hit - 0.22;
    const lap = { ...seated, x: chair.x + size * 0.24, y: seated.y - size * 0.17, z: seated.z + 1 };
    if (t < jump) return walkTo(from, { x: front.x + size * 0.5, y: front.y }, ramp(t, act.go, jump), b, size, 5, idle);
    const j = ramp(t, jump, act.hit);
    if (j < 1) return { ...lap, x: front.x + size * 0.5 + (lap.x - front.x - size * 0.5) * j, y: lap.y - Math.sin(j * Math.PI) * size * 0.3 + (1 - j) * size * 0.2, turn: 20 * j };
    return { ...lap, turn: 10, wide: lap.wide + bump(t - act.hit) * 0.6, tall: lap.tall - bump(t - act.hit) };
  }

  /* A crash. Everybody arrives in the air above the chair, hangs there for a moment, and goes down. */
  const slump = heap(act.of)[act.order];
  const side = act.order ? 1 : -1;
  const down: Pose = {
    ...still,
    x: chair.x + cast.shift(act.beat) + slump.dx * size,
    y: chair.y + (slump.row ? 0 : 12 * k) - slump.up * size - 4,
    turn: slump.turn,
    legs: slump.row && slump.turn < 60 ? "sit" : "floor",
    z: chair.y + 30 + slump.row * 2 + (Math.abs(slump.dx) < 0.1 ? 1 : 0),
  };
  if (act.order >= 2) {
    const beside = { x: chair.x + (from.x < chair.x ? -1 : 1) * size * 0.9, y: chair.y + 22 * k };
    const jump = act.hit - 0.12;
    if (t < jump) return walkTo(from, beside, ramp(t, act.go, jump), b, size, 4, idle);
    const j = ramp(t, jump, act.down);
    const up = standing(beside, b, size);
    if (j < 1) return { ...down, x: up.x + (down.x - up.x) * j, y: up.y + (down.y - up.y) * j - Math.sin(j * Math.PI) * size * 0.5, turn: down.turn * j, legs: j < 0.4 ? "stand" : down.legs, z: down.z + 20 };
    return { ...down, wide: 1 + bump(t - act.down) * 0.6, tall: 1 - bump(t - act.down) };
  }
  const run = act.hit - 0.16;
  const near = { x: chair.x + side * size * 0.66, y: chair.y + 10 * k };
  // Side by side and leaning into each other, so that both faces can be seen.
  const air = { x: chair.x + side * size * 0.4, y: seated.y - size * 0.3 };
  if (t < run) return walkTo(from, near, ramp(t, act.go, run), b, size, 4, idle);
  if (t < act.hit) {
    const j = easeOut(ramp(t, run, act.hit));
    const up = standing(near, b, size);
    return { ...up, x: up.x + (air.x - up.x) * j, y: up.y + (air.y - up.y) * j, turn: -side * 12 * j, z: down.z };
  }
  const freeze = act.hit + (act.down - act.hit) * 0.42;
  if (t < freeze) return { ...still, ...air, turn: -side * 14, wide: 0.84, tall: 1.1, legs: "sit", z: down.z };
  if (t < act.down) {
    const j = ramp(t, freeze, act.down);
    return { ...down, x: air.x + (down.x - air.x) * easeOut(j), y: air.y + (down.y - air.y) * j * j, turn: -side * 14 + (down.turn + side * 14) * j, legs: j < 0.5 ? "sit" : down.legs };
  }
  // And again, a little, for everybody who lands on them.
  let press = bump(t - act.down);
  for (const other of Object.values(script.acts)) if (other.kind === "crash" && other.beat === act.beat && other.order >= 2) press += bump(t - other.down) * 0.7;
  return { ...down, wide: 1 + press * 0.6, tall: 1 - press };
}

/** Calm mode: nobody walks. They are where they were, then where they are going, and this is the time to draw them for. */
export function stillAt(act: Act | undefined, t: number): number {
  if (!act || act.kind === "stay") return t;
  if (act.kind === "noise") return t < act.land ? 0 : t < act.back ? act.land : 1e6;
  if (act.kind === "denies") return t < act.land ? 0 : t < act.hit ? act.hit - 0.01 : 1e6;
  return t < ("hit" in act ? act.hit : act.land) ? 0 : 1e6;
}

/** Not on their way anywhere, so their name can hang below them. Three or more in a heap have no names: nobody could say whose is whose. */
export function settled(act: Act | undefined, t: number): boolean {
  if (!act || act.kind === "stay" || t < act.go) return true;
  if (act.kind === "crash") return act.of < 3 && t >= act.down;
  if (act.kind === "lap") return t >= act.hit;
  if (act.kind === "noise") return t >= act.land && (t < act.back || t >= act.back + 0.35);
  return t >= act.land;
}

/** Still where they stood when the set began. */
export function waits(act: Act | undefined, t: number): boolean {
  return !act || act.kind === "stay" || act.kind === "noise" || t < act.go + 0.3;
}

function walkTo(from: Spot, to: Spot, k: number, b: Body, size: number, strides: number, idle: number): Pose {
  return k >= 1 ? standing(to, b, size, idle) : walking(from, to, k, b, size, strides);
}

/** Where the sign of a crash comes to rest: on top of everybody, not quite straight. In a crowd people are smaller and the sign is not, so it stays clear of two faces. */
export function onHeap(floor: Floor, chair: number, people: number, laps: boolean, shift: number): Spot & { turn: number } {
  const c = floor.chairs[chair];
  return { x: c.x + shift + (laps ? 0 : people === 2 ? 2 : floor.size * 0.12), y: c.y - (laps ? 1.3 : heapTop(people) + (floor.crowd && people === 2 ? 0.16 : 0)) * floor.size, turn: people % 2 ? 9 : -8 };
}
