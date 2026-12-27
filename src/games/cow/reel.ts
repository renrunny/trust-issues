/**
 * The show on a phone: where the camera, everybody and everything is at every
 * moment. Pure arithmetic, like stage.ts, which does the same for the TV.
 *
 * A phone is too narrow for a bridge full of people, so there is a camera. It
 * stands close while somebody walks up, whips off the cloth and steps on. It
 * steps back for the moment before the last one, and again while the number
 * climbs. Then it goes over to the far bank with everybody, or down into the
 * river after whoever is to blame.
 *
 * World units: (0, 0) is where the bridge is tied to the near bank. One of
 * them is one unit of the phone's stage when the camera stands close, and it
 * never stands closer, so that nothing is ever blown up.
 */

import type { PlayerId } from "@/hub/contract";
import { easeBack, easeInOut, easeOut, lerp, ramp } from "@/party/time";
import type { View } from "./rules";
import { isCow } from "./stage";

type Show = NonNullable<View["show"]>;
type Kind = View["kind"];

/** The stage of every phone is this wide. */
export const WIDE = 390;
const BOARD = 52.75;

/* ------------------------------------------------------------------ */
/* The place                                                           */
/* ------------------------------------------------------------------ */

export interface Span {
  /** How many planks, and how wide each is. */
  planks: number;
  plank: number;
  /** How far it is to the other side. */
  long: number;
  /** How wide a person is. */
  size: number;
  /** After a snap so many planks stay tied to either bank. */
  own: number;
}

/** A bridge just long enough for everybody who is on it: `n` counts whatever was there already. */
export function span(n: number, kind: Kind): Span {
  const boards = n <= 2 ? 8 : n === 3 ? 9 : n === 4 ? 10 : n === 5 ? 12 : n === 6 ? 13 : n === 7 ? 15 : n === 8 ? 16 : 18;
  const big = kind === "big";
  const planks = big ? Math.ceil(boards / 2) : boards;
  const plank = big ? BOARD * 2 : BOARD;
  return { planks, plank, long: planks * plank, size: n <= 2 ? 138 : n === 3 ? 134 : n === 4 ? 130 : n === 5 ? 126 : n === 6 ? 122 : 118, own: big ? (planks < 6 ? 1 : 2) : 3 };
}

/** Shares of how far the bridge can go down: with nobody on it, with everybody, and where it breaks. */
const SAG = { empty: 0.16, full: 0.46 } as const;
/** So far down it breaks, in world units. On the screen that is about the same in every company. */
export const deepest = (long: number): number => 0.27 * long;

/** Height of the planks at x when the bridge hangs `sag` deep. */
export function planksAt(x: number, long: number, sag: number): number {
  const u = Math.min(1, Math.max(0, x / long));
  return sag * 4 * u * (1 - u);
}

/** The first plank with room for somebody: here the cloth comes off. */
export const SPOT = 122;

/** From one end to the other: whoever steps on first goes furthest. */
export function slots(n: number, long: number, size: number): number[] {
  if (n === 1) return [long / 2];
  const [from, to] = n === 2 ? [long * 0.72, long * 0.3] : [long - size * 0.5, size * 0.52 + 6];
  return Array.from({ length: n }, (_, i) => lerp(from, to, i / (n - 1)));
}

/** Rows of people that all fit on a phone, the back one first. */
function rows(n: number, most: number): number[] {
  return n <= most ? [n] : [Math.floor(n / 2), Math.ceil(n / 2)];
}
const across = (n: number, wide: number, pitch: number): number[] => Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * Math.min(pitch, wide / Math.max(1, n)));

export interface Place {
  x: number;
  y: number;
  /** The row further away. */
  back: boolean;
}

/** On the grass over there: x from the middle of the picture, y from the ground in front. Four stand two by two, because that is how they are biggest. */
export function meadow(n: number, h: number): { size: number; gap: number; land: number; at: Place[] } {
  const all = rows(n, n === 3 ? 2 : 3);
  const size = n <= 1 ? 170 : n === 2 ? 158 : n <= 4 ? 134 : n <= 6 ? 116 : 95;
  // As far apart as a small phone allows, with room for the words above.
  const gap = Math.min(size * 1.14 + 76, h - 172 - size * 1.14);
  const spare = Math.max(0, h - 60 - 100 - (all.length > 1 ? gap : 0) - size * 1.14 - 30);
  const at = all.flatMap((count, r) => across(count, 376, 188).map((x): Place => ({ x, y: all.length > 1 && r === 0 ? -gap : 6, back: all.length > 1 && r === 0 })));
  return { size, gap, land: h - 54 - spare * 0.45, at };
}

/** In the river: x on the stage, y as a share of its height, where the water reaches them. Four stand two by two, because that is how they are biggest. */
export function river(n: number): { size: number; at: Place[] } {
  const all = rows(n, 3);
  const size = n <= 1 ? 160 : n === 2 ? 146 : n === 3 ? 122 : n === 4 ? 126 : n <= 6 ? 116 : 98;
  return { size, at: all.flatMap((count, r) => across(count, 376, n === 4 ? 156 : 188).map((x): Place => ({ x: WIDE / 2 + x + (n === 4 ? (r ? 14 : -14) : 0), y: all.length === 1 ? 0.84 : r === 0 ? 0.665 : 0.9, back: all.length > 1 && r === 0 }))) };
}

/* ------------------------------------------------------------------ */
/* Timing                                                              */
/* ------------------------------------------------------------------ */

/** After the verdict, in seconds. The rules know when the points come: see POCKET in engine.ts. */
export const FALL = {
  /** The ropes go one after the other. */
  ropes: 4,
  rope: 0.11,
  /** Everybody hangs in the air for this long, and then they don't. */
  hang: 1,
  each: 0.05,
  /** The camera goes up to whoever is to blame. The line comes a moment later. */
  close: 1.05,
  /** And then it is their turn. */
  last: 3,
  /** This much later everything arrives in the river. */
  splash: 0.98,
} as const;
export const OVER = { jump: 0.04, land: 0.5, go: 0.62, walk: 1.05, down: 1.95, set: 0.3, high: 52 } as const;
/** After the points: the umbrella shuts, and whoever shared it falls in. */
export const SHUT = { fold: 0.25, drop: 0.7 } as const;
/** How far down the river is, and how fast one gets there. */
const DEPTH = 1000;
const GRAVITY = 2600;
/** Before somebody's cloth comes off, they walk up to the bridge for at most this long. */
const WALK_UP = 1.1;
/** Calm mode: a veil goes up and down again in this time, twice. */
const VEIL = 0.3;

/* ------------------------------------------------------------------ */
/* The show                                                            */
/* ------------------------------------------------------------------ */

export interface Shot {
  /** World x in the middle of the picture. */
  x: number;
  /** Where on the stage the grass is. */
  land: number;
  k: number;
}

export interface Pose {
  x: number;
  y: number;
  turn: number;
  scale: number;
  walk: boolean;
  /** 0 is not in the picture. In between only in calm mode. */
  seen: number;
}

export interface Reel extends Span {
  n: number;
  /** walk[i] ends up here on the bridge. */
  at: number[];
  /** Whoever was there first stands at the far end. */
  guest: number | null;
  /** Everybody on the grass over there, and whoever comes out of the water, in rows. */
  grass: { size: number; gap: number; middle: number; at: Record<PlayerId, Place> };
  water: { size: number; at: Record<PlayerId, Place> };
  /** Whoever is up on the ropes until the camera has seen them. */
  lingers: boolean[];
  camera(t: number): Shot & { /** How far the camera has fallen. */ fall: number; /** 0 to 1, in calm mode when the picture changes. */ veil: number };
  /** Where the river is on its way up, in stage units: 0 when we are there. */
  below(t: number): number;
  sag(t: number, idle: number): number;
  deck(x: number, t: number, idle: number): number;
  person(id: PlayerId, t: number, idle: number): Pose;
  /** What walk[i] carries, from its middle at the bottom. */
  thing(i: number, t: number, idle: number): Pose;
  /** 0 while it is covered, 1 when the cloth has gone. */
  open(i: number, t: number): number;
  /** The number on the board. */
  count(t: number): number;
  /** When each of them is counted, whatever was there before included; the last one is not in here. */
  lands: number[];
  /** From here on nobody knows where it stops. */
  creeps: number;
}

export interface Setting {
  kind: Kind;
  passenger: boolean;
  /** Everybody at the table, in the order they sit. */
  seats: readonly PlayerId[];
  /** The height of the stage. */
  h: number;
  calm: boolean;
  /** How high everybody's crown is, in figure widths. */
  heads: Readonly<Record<PlayerId, number>>;
}

/** Where the trees at the bottom of the gorge begin. Their tops reach up to 50 units higher. */
export const woods = (shot: Shot, h: number): number => Math.max(h * 0.9, shot.land + 250 * shot.k);

/** Rows of things on the rock in front while people choose, and how high the rock is. */
export const pitch = (h: number): number => 118 + Math.min(18, Math.max(0, (h - 484) * 0.16));
export const ledge = (h: number): number => h - 2 * pitch(h) - 12;
/** The picture in which people choose: see PocketPick.tsx. The show starts from there. */
export const lookout = (h: number): Shot => ({ x: -108, land: ledge(h) - 14, k: 0.62 });

/** Everybody else on the near bank meanwhile, in stage units; those at the back first. */
export function bank(n: number, h: number): { size: number; at: Place[] } {
  const { land } = lookout(h);
  const all = rows(n, 4);
  const wide = 216 / Math.max(...all);
  const size = Math.min((land - (all.length > 1 ? 137 : 122)) / 1.62, all.length > 1 ? 72 : 96, wide * 1.3);
  return {
    size,
    at: all.flatMap((count, r) => {
      const back = all.length > 1 && r === 0;
      return across(count, 216, 76).map((x): Place => ({ x: 128 + x + (all.length > 1 && all[0] === all[1] ? (back ? 10 : -10) : 0), y: land + (all.length === 1 ? 4 : back ? -13 : 8), back }));
    }),
  };
}

export function direct(show: Show, { kind, passenger, seats, h, calm, heads }: Setting): Reel {
  const { trip, times } = show;
  const { walk, snapped } = trip;
  const n = walk.length;
  const last = n - 1;
  const V = times.verdict;
  const here = n + (passenger ? 1 : 0);
  const sp = span(Math.max(1, here), kind);
  const { long, size } = sp;
  const all = slots(Math.max(1, here), long, size);
  const guest = passenger ? all[0] : null;
  const at = passenger ? all.slice(1) : n ? all : [];
  const down = deepest(long);
  const index: Record<PlayerId, number | undefined> = Object.fromEntries(walk.map((w, i) => [w.id, i]));
  const lingers = walk.map((w) => trip.blamed.includes(w.id));
  const dips = walk.map((w) => 4 + 20 * Math.min(1, w.weight / trip.limit / 0.6));

  /* ---- where everybody ends up ---- */
  const field = meadow(seats.length, h);
  // The last one to step on stands nearest to the bridge. Whoever walked round is there already.
  const order = [...walk.map((w) => w.id).reverse(), ...seats.filter((id) => index[id] === undefined)];
  const middle = long + 40 + WIDE / 2;
  const grass: Reel["grass"] = { size: field.size, gap: field.gap, middle, at: Object.fromEntries(order.map((id, i) => [id, field.at[i]])) };
  const wet = walk.filter((w) => w.id !== trip.saved).map((w) => w.id);
  const pool = river(wet.length);
  // In the order they sit, so that people find each other.
  const water: Reel["water"] = { size: pool.size, at: Object.fromEntries(seats.filter((id) => wet.includes(id)).map((id, i) => [id, pool.at[i]])) };

  /* ---- the camera ---- */
  /** All of it from `from` to `to`, with everybody's heads and what is on them in the picture. */
  const whole = (from: number, to: number): Shot => {
    const k = Math.min(0.9, WIDE / (to - from));
    return { x: (from + to) / 2, land: Math.min(h * 0.63, Math.max(h * 0.5, 168 + size * 1.62 * k)), k };
  };
  const gate: Shot = { x: SPOT + 6, land: Math.min(h * 0.8, Math.max(h * 0.7, 150 + size * 2)), k: 1 };
  /** Where the cloth comes off: the last one finds the others in the way, and stops sooner. */
  const spot = walk.map((_, i) => (i === last && n > 1 ? Math.min(SPOT, at[i]) : SPOT));
  const wide = whole(-28, long + 28);
  const hush = whole(-size * 1.02, long + 16);
  const mean = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
  const guilty = at.filter((_, i) => lingers[i]);
  const spread = guilty.length ? Math.max(...guilty) - Math.min(...guilty) : 0;
  const near: Shot = { x: mean(guilty), land: h * 0.66, k: Math.min(1, WIDE / (spread + size * 1.5)) };
  // If half the party is to blame, some of them hang low. Nobody hides behind a tree.
  const low = Math.max(0, ...guilty.map((x) => planksAt(x, long, down))) * near.k + 60;
  if (low > 250 * near.k) near.land = Math.min(near.land, h * 0.9 - low);
  const cuts: { from: number; long: number; to: Shot }[] = [];
  const cut = (from: number, takes: number, to: Shot) => cuts.push({ from, long: takes, to });
  const start = lookout(h);
  if (!n) cut(0.1, 1.1, wide);
  else {
    if (guest !== null) {
      cut(0, 0.8, { x: guest, land: h * 0.72, k: 1 });
      cut(times.on[0] - 1.25, 0.65, gate);
    } else cut(0, 0.8, gate);
    if (times.hush !== null) {
      cut(times.hush, 0.65, hush);
      cut(times.on[last] - 1.05, 0.65, { ...gate, x: spot[last] + 26 });
    }
    cut(times.on[last] + 0.85, 0.65, wide);
    if (snapped) cut(V + FALL.close - 0.1, 0.5, near);
    else cut(V + OVER.go + 0.25, 0.95, { x: middle, land: field.land, k: 1 });
  }
  const landed = V + FALL.last + FALL.splash;
  const camera: Reel["camera"] = (t) => {
    let shot = start;
    let veil = 0;
    for (const c of cuts) {
      if (calm) {
        const mid = c.from + c.long / 2;
        if (t >= mid) shot = c.to;
        veil = Math.max(veil, 1 - Math.abs(t - mid) / VEIL);
      } else {
        const e = easeInOut(ramp(t, c.from, c.from + c.long));
        if (e > 0) shot = e >= 1 ? c.to : { x: lerp(shot.x, c.to.x, e), land: lerp(shot.land, c.to.land, e), k: shot.k ** (1 - e) * c.to.k ** e };
      }
    }
    let fall = 0;
    if (n && snapped) {
      if (calm) {
        fall = t >= landed - 0.5 ? DEPTH : 0;
        veil = Math.max(veil, 1 - Math.abs(t - landed + 0.5) / VEIL);
      } else fall = Math.min(DEPTH, 0.5 * GRAVITY * Math.max(0, t - V - FALL.last - 0.1) ** 2);
    }
    return { ...shot, fall, veil: Math.max(0, veil) };
  };
  const below: Reel["below"] = (t) => (n && snapped ? DEPTH - camera(t).fall : DEPTH);

  /* ---- the bridge ---- */
  const hold = snapped ? V - 0.001 : Infinity;
  const total = n ? walk[last].load : trip.already;
  /** Who decides it: the first one too many, or the last. */
  const decides = trip.over ?? last;
  const sums = [...(passenger ? [trip.already] : []), ...walk.slice(0, Math.max(0, decides)).map((w) => w.load)];
  const pace = Math.min(0.3, 1 / Math.max(1, sums.length));
  const lands = n ? sums.map((_, j) => times.climb + 0.12 + pace * j) : [];
  const creeps = n ? times.climb + 0.12 + pace * sums.length : V;
  const count: Reel["count"] = (t) => {
    if (!n || t < times.climb) return 0;
    let from = 0;
    if (t < creeps) {
      sums.forEach((sum, j) => {
        from = lerp(from, sum, calm ? (t >= lands[j] ? 1 : 0) : easeOut(ramp(t, lands[j], lands[j] + pace * 0.85)));
      });
      return from;
    }
    from = sums.at(-1) ?? 0;
    // Always at one speed, and up to the last moment never more than it holds.
    if (t < V) return Math.min(trip.limit, lerp(from, snapped ? trip.limit : total, ramp(t, creeps, V)));
    return snapped ? lerp(trip.limit, total, calm ? 1 : easeOut(ramp(t, V, V + 0.4))) : total;
  };

  const sag: Reel["sag"] = (time, idle) => {
    const t = Math.min(time, hold);
    const notch = (SAG.full - SAG.empty) / Math.max(1, here);
    let s = SAG.empty + (passenger ? notch : 0);
    let extra = 0;
    walk.forEach((_, i) => {
      const since = t - times.on[i];
      if (since < -0.05) return;
      s += notch * (calm ? 1 : easeBack(ramp(since, -0.05, 0.3)));
      // The heavier, the deeper for a moment.
      if (!calm && since > 0) extra += dips[i] * (since < 0.17 ? easeOut(since / 0.17) : Math.exp(-3 * (since - 0.17)) * Math.cos(8 * (since - 0.17)));
    });
    // While the number climbs, the ropes give: right down to the red line if it is going to be too much.
    if (n) {
      const share = count(t) / trip.limit;
      if (t >= times.climb) s = lerp(s, 1, (snapped || share < 0.96 ? Math.min(1, share) : 0.96) ** 1.6);
      if (!snapped && t > V) s = lerp(s, SAG.empty, calm ? 1 : easeBack(ramp(t, V, V + 0.35)));
    }
    const sway = calm || time > hold ? 0 : Math.sin(idle * 1.3) * 1.6;
    return s * down + extra + sway;
  };
  const deck: Reel["deck"] = (x, t, idle) => planksAt(x, long, sag(t, idle));
  /** When it goes, everybody stays where they were. For the moment. */
  const hung = at.map((x) => deck(x, V, 0));
  const falls = (since: number) => 0.5 * GRAVITY * Math.max(0, since) ** 2;

  /* ---- people ---- */
  const lead = times.on.map((on, i) => (i === 0 ? Math.min(WALK_UP, on - 0.15) : Math.min(WALK_UP, (on - times.on[i - 1]) * 0.7)));
  const away = -size * 1.75;
  const waits = -size * 0.5;
  const gone: Pose = { x: away, y: 0, turn: 0, scale: 1, walk: false, seen: 0 };
  const steps = (idle: number, i: number) => Math.abs(Math.sin(idle * 13 + i)) * 5;

  const person: Reel["person"] = (id, t, idle) => {
    const i = index[id];
    const there = grass.at[id];
    const over: Pose = { x: middle + there.x, y: there.y, turn: 0, scale: field.size / size, walk: false, seen: 1 };
    if (i === undefined) return { ...over, seen: n && !snapped && t > V + 0.3 ? 1 : 0 };
    const on = times.on[i];
    const slowly = i === last && n > 1 && times.hush !== null;
    const stand = (x: number, walks: boolean, seen = 1): Pose => ({ x, y: deck(x, t, idle) - (walks && !calm ? steps(idle, i) : 0), turn: 0, scale: 1, walk: walks && !calm, seen });
    /** They make room as soon as the next one comes. */
    const next = i === last ? on + 0.8 : i === last - 1 && times.hush !== null ? times.hush - 0.15 : times.on[i + 1] - lead[i + 1] + 0.05;
    const far = Math.abs(at[i] - spot[i]);
    const takes = i === last ? 0.65 : Math.min(1, Math.max(0.3, far / 480));
    if (t < V) {
      if (calm) {
        const comes = slowly ? times.hush! + 0.35 : on - lead[i];
        if (t < comes) return gone;
        const x = slowly && t < on - 0.7 ? waits : t < next ? spot[i] : at[i];
        return stand(x, false, Math.min(ramp(t, comes, comes + 0.2), t < next ? 1 : ramp(t, next, next + 0.2)));
      }
      if (slowly) {
        const comes = times.hush! + 0.1;
        if (t < comes) return gone;
        if (t < on - 1) return stand(lerp(away, waits, easeOut(ramp(t, comes, comes + 0.85))), t < comes + 0.75);
      } else if (t < on - lead[i]) return gone;
      if (t < on) {
        const from = slowly ? on - 1 : on - lead[i];
        const k = ramp(t, from, on - 0.12);
        return stand(lerp(slowly ? waits : away, spot[i], slowly ? easeInOut(k) : easeOut(k)), k < 0.96);
      }
      const k = ramp(t, next, next + takes);
      const p = stand(lerp(spot[i], at[i], easeInOut(k)), far > 4 && k > 0.02 && k < 0.98);
      // The heavier the next one, the higher everybody else hops.
      for (let j = i + 1; j < n; j++) p.y -= dips[j] * 0.8 * Math.sin(ramp(t, times.on[j] + 0.06, times.on[j] + 0.42) * Math.PI);
      return p;
    }
    if (!snapped) {
      const go = V + OVER.go + 0.05 * (last - i);
      if (calm) return t < V + OVER.go + 0.72 ? stand(at[i], false) : over;
      if (t < go) {
        const jump = Math.sin(ramp(t, V + OVER.jump, V + OVER.land) * Math.PI);
        return { ...stand(at[i], false), y: deck(at[i], t, idle) - OVER.high * jump };
      }
      const k = ramp(t, go, go + OVER.walk);
      if (k >= 1) return { ...over, y: over.y - (t > V + OVER.down + OVER.set ? Math.abs(Math.sin((idle + i * 0.23) * 4.4)) * 9 : 0) };
      const x = lerp(at[i], over.x, easeInOut(k));
      const off = ramp(x, long, long + 90);
      return { x, y: lerp(deck(x, t, idle), over.y, off) - steps(idle, i), turn: 0, scale: lerp(1, over.scale, off), walk: k < 0.96, seen: 1 };
    }
    // It has gone, and nobody has told them yet.
    const drops = V + (lingers[i] ? FALL.last : FALL.hang) + FALL.each * (last - i);
    const since = calm ? 0 : t - drops;
    const kicks = calm || since > 0 ? 0 : Math.sin(idle * 9 + i * 2) * 2;
    return { x: at[i], y: hung[i] + falls(since) + kicks, turn: since > 0 ? (i % 2 ? -1 : 1) * 34 * since : 0, scale: 1, walk: false, seen: since > 1 ? 0 : calm && !lingers[i] ? 1 - ramp(t, drops, drops + 0.3) : 1 };
  };

  /** On their head. She hangs a bit lower, with a leg on either side. */
  const thing: Reel["thing"] = (i, t, idle) => {
    const { id, what } = walk[i];
    const p = person(id, t, idle);
    const lean = (p.turn * Math.PI) / 180;
    const high = size * p.scale * (heads[id] - (isCow(what) ? 0.24 : 0.03));
    const head: Pose = { ...p, x: p.x + Math.sin(lean) * high, y: p.y - Math.cos(lean) * high };
    if (snapped || t < V) return head;
    // Phew. It stands on the grass in front of them now.
    const from = V + OVER.down;
    const k = calm ? (t >= from - 0.3 ? 1 : 0) : easeInOut(ramp(t, from, from + OVER.set));
    if (!k) return head;
    const there = grass.at[id];
    return { ...head, x: lerp(head.x, middle + there.x, k), y: lerp(head.y, there.y + 8, k) - 16 * Math.sin(k * Math.PI), scale: p.scale * lerp(1, isCow(what) ? 0.6 : 0.72, k) };
  };

  const open: Reel["open"] = (i, t) => (calm ? (t >= times.on[i] ? 1 : 0) : ramp(t, times.on[i] - 0.02, times.on[i] + 0.55));

  return { ...sp, n, at, guest, grass, water, lingers, camera, below, sag, deck, person, thing, open, count, lands, creeps };
}
