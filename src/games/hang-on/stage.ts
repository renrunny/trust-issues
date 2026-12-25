/**
 * Where everybody is at every moment of a ride. Pure arithmetic: Tv.tsx asks
 * for a pose sixty times a second and moves what is on the page.
 *
 * A ride is two shots. In the first everybody stands in the lake, arms go
 * out, and the boat drags off whoever hangs on it. Then a wave crosses the
 * screen, and behind it the riders are under way in the order of their chain.
 */

import type { PlayerId } from "@/hub/contract";
import { easeInOut, easeOut, ramp } from "@/party/time";
import { BRIDGE_FROM, isBoat, showTimes, WAVE_HALF, WHIP_SECONDS, type Hold, type Ride, type Sign, type Timeline } from "./engine";

export type BoatId = "boat" | "boat2";

/** Up to this many people are drawn large. */
const FEW = 4;
/** How deep they stand in the lake, in figure units: up to the chest. */
const SINK = 84;
/** Where the middle of a rubber ring is on whoever is in one, and how deep they sit then. */
const RING = 138;
const RING_SINK = 44;

/** The three numbers above, for one member of the cast. */
interface Build {
  sink: number;
  ring: number;
  ringSink: number;
}
const PLAIN: Build = { sink: SINK, ring: RING, ringSink: RING_SINK };
/** Some of the cast have their face near the floor. They stand higher in the water, so that everybody can be seen making one. */
export function buildOf(face: { y: number; s: number }): Build {
  const chin = face.y + 38 * face.s;
  const off = Math.min(36, Math.max(0, chin - 132));
  return { sink: Math.min(SINK, 222 - chin - 2), ring: RING + off, ringSink: RING_SINK - off };
}

/** Scene units a second at which the lake goes by. */
export const SPEED = 640;
/** The bridge and the ramp come in from here. */
const COMING = 1570;

export interface Place {
  /** Where they meet the water. */
  x: number;
  y: number;
  /** Width of the figure. */
  size: number;
  /** Room for a name, in scene units. */
  room: number;
}

export interface Pose {
  /** Where they meet the water, or would if they came down. */
  x: number;
  y: number;
  size: number;
  /** On top of the size, for whatever only lasts a moment. */
  k: number;
  /** Height above the water, in scene units. */
  lift: number;
  /** Depth in the water, in figure units. */
  sink: number;
  /** Degrees around the feet, and around the middle. */
  turn: number;
  flip: number;
  /** Squashed: across and up. */
  wide: number;
  tall: number;
  /** In the water, so cut off at its surface. */
  wet: boolean;
  /** Not in this shot. */
  out: boolean;
}

/** The bridge or the ramp, as one of the boats meets it. */
interface Obstacle {
  boat: BoatId;
  y: number;
  /** Everything about it is in proportion to the people it is meant for. */
  size: number;
}

/** Where the wave in the middle of a show is, so many seconds after its first drop. hang-on.css sends the one between two rides the same way. */
export const waveX = (since: number): number => 1408 - 4640 * (since / (2 * WAVE_HALF));

/** Sizes of the bridge and the ramp, as parts of a skier's width. */
export const BRIDGE = { wide: 1.06, from: 1.28, to: 1.74, pier: 0.4 } as const;
export const RAMP = { wide: 1.15, high: 0.36 } as const;
/** How high a skier is who won't fit under the bridge. */
const TOO_HIGH = 0.66;
/** Flat against the bridge for this long, then down into the water. */
const FLAT = 0.22;
const DROP = 0.42;
/** From the edge of the ramp back to the water. */
export const FLIGHT = 1.05;
const HOP = 0.36;

/** Waiting in the water: one row, or two when it gets crowded. */
function waitingPlaces(n: number): Place[] {
  const row = (count: number, x: number, y: number, size: number, gap: number): Place[] => Array.from({ length: count }, (_, i) => ({ x: x + (i - (count - 1) / 2) * gap, y, size, room: gap }));
  if (n <= FEW) return row(n, 410, 424, 190, 200);
  if (n <= 6) return row(n, 430, 404, 128, Math.min(148, 700 / (n - 1)));
  const back = Math.ceil(n / 2);
  return [...row(back, 424, 316, 104, 166), ...row(n - back, 432, 438, 122, 166)];
}

export function boatPlace(which: BoatId, boats: 1 | 2, people: number): { x: number; y: number; k: number } {
  if (boats === 2) return which === "boat" ? { x: 880, y: 440, k: 0.95 } : { x: 905, y: 300, k: 0.78 };
  return people <= FEW ? { x: 868, y: 404, k: 1.1 } : { x: 868, y: 396, k: 1 };
}

const lane = (which: BoatId, boats: 1 | 2, people: number): { y: number; size: number } =>
  boats === 2 ? (which === "boat" ? { y: 456, size: 108 } : { y: 308, size: 90 }) : { y: 414, size: people <= FEW ? 172 : 138 };

export interface Cue {
  holds: Readonly<Record<PlayerId, Hold>>;
  result: Ride & { order: readonly PlayerId[] };
  sign: Sign;
}

export interface Stage {
  /** Everybody's place in the lake. */
  home: Record<PlayerId, Place>;
  /** The riders' places behind their boat. */
  slot: Record<PlayerId, Place & { depth: number }>;
  /** Where the bridge leaves whoever it hits. */
  washed: Record<PlayerId, Place>;
  riding: PlayerId[];
  times: Timeline | null;
  /** The last one in line, if they get to swing round the outside. */
  tail: PlayerId | null;
  obstacles: Obstacle[];
  /** When each of them hits the bridge, or gets back to the water behind the ramp. */
  hits: Record<PlayerId, number>;
  lands: Record<PlayerId, number>;
  /** In calm mode the show is a few still pictures: this one stands for the moment t. */
  still(t: number): number;
  /** When one still gives way to the next. */
  cuts: number[];
  /** Null while the boat is out of the picture. */
  boat(which: BoatId, t: number, calm?: boolean): { x: number; y: number; k: number; turn: number } | null;
  obstacleX(t: number, calm?: boolean): number;
  /** `idle` is any clock: it only makes them bob. */
  pose(id: PlayerId, t: number, idle: number, calm?: boolean): Pose;
}

/** `aboard` are standing in the boat (the winners, at the very end). */
export function direct(ids: readonly PlayerId[], boats: 1 | 2, cue: Cue | null, aboard: readonly PlayerId[] = [], builds: Readonly<Record<PlayerId, Build>> = {}): Stage {
  const n = ids.length;
  const build = (id: PlayerId) => builds[id] ?? PLAIN;
  const rest = waitingPlaces(n);
  const home = Object.fromEntries(ids.map((id, i) => [id, rest[i]]));
  const result = cue?.result ?? null;
  const holds = cue?.holds ?? {};
  const times = result && cue ? showTimes(result, cue.sign) : null;
  const riding = result ? ids.filter((id) => result.depth[id] !== undefined) : [];
  const lanes = (boats === 2 ? (["boat2", "boat"] as const) : (["boat"] as const)).filter((b) => riding.some((id) => result!.boat[id] === b));

  // On the day of the bridge the back of the line is off the water altogether.
  const highOn = (depth: number) => cue?.sign === "bridge" && depth >= BRIDGE_FROM;

  /** From the front of the line to the back. Among equals, whoever was nearest the boat goes first. */
  const inTurn = (a: PlayerId, b: PlayerId) => result!.depth[a] - result!.depth[b] || home[b].x - home[a].x;

  /* The formation: a step back for everybody who holds the person in front, most of a step for the next one on the same person. */
  const slot: Stage["slot"] = {};
  for (const which of lanes) {
    const { y, size } = lane(which, boats, n);
    // Each a little further out on the lake than the one in front.
    const out = (boats === 2 ? 0.045 : 0.075) * size;
    const line = riding.filter((id) => result!.boat[id] === which).sort(inTurn);
    let at = 0;
    const steps = line.map((id, i) => (at += i > 0 && result!.depth[line[i - 1]] === result!.depth[id] ? 0.76 : 1));
    // Closer together on the day of the bridge, so that the last one meets it on screen.
    const gap = cue?.sign === "bridge" ? Math.min(145, 580 / at) : Math.min(165, 660 / at);
    const beside: Record<number, number> = {};
    line.forEach((id, i) => {
      const depth = result!.depth[id];
      const nth = (beside[depth] = (beside[depth] ?? -1) + 1);
      slot[id] = { x: 815 - steps[i] * gap, y: y - (nth % 2) * size * 0.16 - (highOn(depth) ? 0 : Math.min(depth - 1, 5) * out), size, depth, room: gap };
    });
  }

  /** Whose turn it is to be yanked off. */
  const turnOf: Record<PlayerId, number> = {};
  for (const which of lanes)
    riding
      .filter((id) => result!.boat[id] === which)
      .sort(inTurn)
      .forEach((id, i) => (turnOf[id] = i));
  const most = Math.max(0, ...Object.values(turnOf));

  /* What is on the water ahead. Its near edge meets each of them in turn. */
  const obstacles: Obstacle[] = cue?.sign ? lanes.map((boat) => ({ boat, ...lane(boat, boats, n) })) : [];
  const obstacleX = (t: number, calm?: boolean) => {
    if (!times || times.sign === null) return 9999;
    if (calm) return t >= after ? 330 : 9999;
    return COMING - (t - times.sign) * SPEED;
  };
  const meets = (s: Place, half: number) => (times?.sign ?? 0) + (COMING - half * s.size - s.x) / SPEED;
  const hits: Record<PlayerId, number> = {};
  const lands: Record<PlayerId, number> = {};
  const climb = (s: Place) => (RAMP.wide * s.size) / SPEED;
  for (const id of result?.bonked ?? []) hits[id] = meets(slot[id], BRIDGE.wide / 2 + 0.16);
  for (const id of result?.flew ?? []) lands[id] = meets(slot[id], RAMP.wide / 2) + climb(slot[id]) + FLIGHT;

  /* Where the bridge leaves them: a row at the left, clear of whoever is still skiing. */
  const washed: Record<PlayerId, Place> = {};
  for (const which of lanes) {
    const off = (result?.bonked ?? []).filter((id) => result!.boat[id] === which).sort((a, b) => slot[a].x - slot[b].x);
    if (!off.length) continue;
    const { y, size } = lane(which, boats, n);
    const free = Math.min(...riding.filter((id) => result!.boat[id] === which && !off.includes(id)).map((id) => slot[id].x)) - size * 0.95;
    const gap = off.length > 1 ? Math.min(size * 0.8, (free - 96) / (off.length - 1)) : size * 0.8;
    off.forEach((id, i) => (washed[id] = { x: 96 + i * gap, y, size: size * 0.7, room: gap }));
  }

  const tail = times?.whip != null ? ([...riding].sort(inTurn).at(-1) ?? null) : null;
  const go = times?.go ?? Infinity;
  const cut = times?.cut ?? null;
  const alone = riding.length === 0;
  const quiet = alone || (result?.left.length ?? 0) > 0;
  /** The moment by which the bridge or the ramp is over. */
  const after = times?.sign != null ? times.sign + 1.7 : Infinity;

  /** When somebody's hand lands on them. */
  const slapped: Record<PlayerId, number[]> = {};
  result?.order.forEach((id, i) => {
    const on = holds[id];
    if (!isBoat(on)) (slapped[on] ??= []).push(times!.arms[i] + 0.24);
  });

  const inLake = (id: PlayerId, t: number, idle: number, calm?: boolean): Pose => {
    const h = home[id];
    const i = ids.indexOf(id);
    const adrift = result !== null && holds[id] === undefined;
    let tall = 1;
    if (!calm) for (const at of slapped[id] ?? []) tall -= 0.14 * Math.sin(ramp(t, at, at + 0.32) * Math.PI);
    let sink = adrift ? build(id).ringSink : build(id).sink;
    // Nobody rode: the wash of the boat goes over them, one after the other, from the right.
    if (alone && !calm) {
      const at = go + 0.9 + ((1216 - h.x) / 1216) * 0.6;
      sink += 52 * Math.sin(ramp(t, at, at + 0.45) * Math.PI);
    }
    return { x: h.x, y: h.y + (calm ? 0 : Math.sin(idle * 2.1 + i * 1.7) * 4), size: h.size, k: 1, lift: 0, sink, turn: 0, flip: 0, wide: 1, tall, wet: true, out: false };
  };

  const pose: Stage["pose"] = (id, t, idle, calm) => {
    if (aboard.includes(id)) {
      const b = boatPlace("boat", 1, n);
      const nth = aboard.indexOf(id);
      return { x: b.x + (nth ? 236 : 42) * b.k, y: b.y - 22, size: 150, k: 1, lift: calm ? 0 : Math.sin(idle * 9) * 1.5, sink: 0, turn: 0, flip: 0, wide: 1, tall: 1, wet: false, out: false };
    }
    const lake = inLake(id, t, idle, calm);
    if (t < go) return lake;
    const since = t - go;
    const s = slot[id];
    if (cut === null || t < cut) {
      if (!s) return lake;
      if (calm) return { ...lake, out: quiet && since > 0.4 };
      // Yanked out of the picture after the boat, one behind the other, so that nobody leaves through anybody.
      const from = 0.08 + Math.min(0.17, 0.6 / most) * turnOf[id];
      const k = ramp(since, from, from + 0.5);
      return { ...lake, x: lake.x + (1420 - lake.x) * k ** 1.9, sink: lake.sink - 34 * easeOut(ramp(k, 0, 0.4)), turn: 25 * easeOut(ramp(k, 0, 0.35)), out: k >= 1 };
    }
    if (!s) return { ...lake, out: true };

    // Under way: the further back, the wider they swing.
    const swing = calm ? 0 : Math.sin((t - cut) * 3.1 - s.depth * 0.85);
    const high = highOn(s.depth);
    const y = s.y - (high ? 0 : swing * (0.02 + 0.025 * Math.min(s.depth, 5)) * s.size);
    const p: Pose = { x: s.x, y, size: s.size, k: 1, lift: high ? (TOO_HIGH + swing * 0.03) * s.size : 0, sink: 0, turn: -7 - swing * (2 + s.depth * 1.6), flip: 0, wide: 1, tall: 1, wet: false, out: false };

    const hit = hits[id];
    if (hit !== undefined && t >= hit) {
      const w = washed[id];
      const down = ramp(t, hit + FLAT, hit + FLAT + DROP);
      const bob = calm ? 0 : Math.sin(idle * 2.1 + s.depth * 1.7) * 3;
      if (down >= 1) return { ...p, x: w.x, y: w.y + bob, size: w.size, lift: 0, sink: build(id).sink, turn: 0, wet: true };
      const pushed = s.x - Math.min(t - hit, FLAT) * SPEED;
      const drop = easeInOut(down);
      return {
        ...p,
        x: pushed + (w.x - pushed) * drop,
        y: w.y,
        k: 1 - 0.3 * drop,
        lift: p.lift * (1 - down * down),
        sink: build(id).sink * ramp(down, 0.6, 1),
        turn: -34 * Math.sin(down * Math.PI),
        wide: 0.55 + 0.45 * down,
        tall: 1.06 - 0.06 * down,
        wet: down > 0.6,
      };
    }
    if (cue!.sign === "ramp") {
      const up = climb(s);
      const met = t - meets(s, RAMP.wide / 2);
      if (met > 0 && calm !== true) {
        const top = RAMP.high * s.size;
        const flying = result!.flew.includes(id);
        if (met < up) return { ...p, lift: p.lift + top * (met / up), turn: -20 };
        const air = (met - up) / (flying ? FLIGHT : HOP);
        if (air < 1 && flying) return { ...p, lift: p.lift + top * (1 - air) + 4 * (boats === 2 ? 0.7 : 0.8) * s.size * air * (1 - air), turn: -10, flip: -360 * easeInOut(air) };
        if (air < 1) return { ...p, lift: p.lift + top * (1 - air * air) };
      }
    }
    if (id === tail && !calm) {
      const k = Math.sin(ramp(t, times!.whip!, times!.whip! + WHIP_SECONDS) * Math.PI);
      return { ...p, x: p.x - 26 * k, y: p.y + (s.y + 0.18 * p.size - p.y) * k, k: 1 + 0.25 * k, turn: p.turn - 22 * k };
    }
    return p;
  };

  const boat: Stage["boat"] = (which, t, calm) => {
    const b = boatPlace(which, boats, n);
    if (t < go) return { ...b, turn: 0 };
    const since = t - go;
    if (cut === null || t < cut) {
      if (calm) return quiet && since > 0.4 ? null : { ...b, turn: 0 };
      return since > 1 ? null : { ...b, x: b.x + 1300 * ramp(since, 0, 0.95) ** 2, turn: -8 * easeOut(ramp(since, 0, 0.4)) };
    }
    if (!lanes.includes(which)) return null;
    return { ...b, y: b.y + (calm ? 0 : Math.sin((t - cut) * 9) * 3), turn: -2 };
  };

  /* Calm: arms out, (the lake without the boat,) the formation, and how it ended. */
  const cuts = [...(quiet && times ? [go + 0.4] : []), ...(cut !== null ? [cut] : []), ...(after < Infinity ? [after] : [])];
  const still = (t: number) => {
    if (t < (cuts[0] ?? Infinity)) return Math.min(t, go);
    if (cut === null || t < cut) return go + 0.7;
    return t < after ? cut + 0.01 : (times?.points ?? t);
  };

  return { home, slot, washed, riding, times, tail, obstacles, hits, lands, still, cuts, boat, obstacleX, pose };
}

/** Where a spot on a figure (in figure units, feet at 222) is in the scene. */
export function onScene(p: Pose, spot: { x: number; y: number }): { x: number; y: number } {
  const u = (p.size * p.k) / 200;
  let x = (spot.x - 100) * p.wide;
  let y = (spot.y - 222) * p.tall;
  if (p.flip) {
    const a = (p.flip * Math.PI) / 180;
    [x, y] = [x * Math.cos(a) - (y + 111) * Math.sin(a), x * Math.sin(a) + (y + 111) * Math.cos(a) - 111];
  }
  const a = (p.turn * Math.PI) / 180;
  return { x: p.x + (x * Math.cos(a) - y * Math.sin(a)) * u, y: p.y - p.lift + (x * Math.sin(a) + y * Math.cos(a) + p.sink) * u };
}
