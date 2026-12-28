/**
 * Where everything is in the dining car, and how it moves. Pure: numbers in,
 * numbers out, so that every phone draws the same thing at the same instant and
 * one that was opened in the middle lands in the right place.
 *
 * Units of <PocketScene>: 390 across, y goes down. A tower is measured in half
 * trays (engine.ts) and drawn with `k` units to one of those.
 */

import { clamp } from "@/party/rules";
import { easeInOut, easeOut, lerp, ramp } from "@/party/time";
import { reachOf } from "./cargo";
import { dread, falling, FALL_SECONDS, lastDown, LIMIT, poseOf, SHOW, TRAY, weightOf, type Layer, type Pose, type Spot } from "./engine";
import { thing } from "./things";

export const WIDE = 390;
export const MID = WIDE / 2;

/* ------------------------------------------------------------------ */
/* The room                                                            */
/* ------------------------------------------------------------------ */

export interface Plan {
  h: number;
  /** How high the two things at the bottom are. */
  cards: number;
  /** The counter: what stands on it has its feet here. */
  floor: number;
  /** The rail that the hook runs on. */
  rail: number;
  /** From the one to the other, for the tower and what hangs above it. The same on all but the smallest phones, and so are the towers. */
  room: number;
}

/** The narrow band at the top about who gets this next, and the line of words below it. */
export const NEXT = { top: 9, h: 52 } as const;
export const LINE = { top: 63, h: 45 } as const;

const RAIL = 113;

export function planOf(h: number): Plan {
  const cards = Math.round(clamp(114 + (h - 525) * 0.3, 110, 176));
  const floor = h - cards - 17;
  return { h, cards, floor, rail: RAIL, room: Math.min(345, floor - RAIL) };
}

/* ------------------------------------------------------------------ */
/* A tower                                                             */
/* ------------------------------------------------------------------ */

/** So many units to half a tray at most. */
const BIG = 66;
/** A trolley, a hook and a bit of air. */
const HOOK = 34;
/** The largest thing on its ropes, in half trays. */
const HUNG = 1.45;

/** As large as it can be with something hanging above it. It depends on the tower, so it is as large on the next phone as on this one. */
export const scaleOf = (layers: readonly Layer[], plan: Plan): number => Math.min(BIG, (plan.room - HOOK) / (topOf(poseOf(layers, 0)).y + HUNG));
export const topOf = (pose: Pose): Spot => pose.trays[pose.trays.length - 1];

/** Something drawn at (x, y), turned, with `k` units to half a tray. */
export interface Put {
  x: number;
  y: number;
  turn: number;
  k: number;
}

/** A spot of a tower in the units of the stage. `dx`: how far the whole tower has slid. */
export const onStage = (s: Spot, k: number, plan: Plan, dx = 0): Put => ({ x: MID + dx + s.x * k, y: plan.floor - TRAY * k - s.y * k, turn: s.turn, k });

/* ------------------------------------------------------------------ */
/* Swaying                                                             */
/* ------------------------------------------------------------------ */

type Dread = ReturnType<typeof dread>;
const SWAY: Record<Dread, number> = { 0: 0.4, 1: 0.7, 2: 1.05, 3: 1.4, 4: 1.9 };

/** Everything on a train moves a little. `now`: seconds that never start again, the same on all phones. */
export const sway = (now: number, how: Dread): number => SWAY[how] * (0.72 * Math.sin(now * 2.3) + 0.28 * Math.sin(now * 5.9 + 1));

/** From one lean to another, too far, and back. `s`: seconds since the bump. */
export const settle = (from: number, to: number, s: number): number => (s <= 0 ? from : to + (from - to) * Math.exp(-5 * s) * Math.cos(9 * s));

/** In the slide the top stays behind at first, and then doesn't want to stop. `t`: seconds of the show. */
export const haul = (t: number): number => -5 * Math.sin(1.5 * Math.PI * ramp(t, SHOW.slide, SHOW.dock));
/** The tower has stopped. Its top goes on for a bit, comes back, and goes again. `s`: seconds since then. */
export const jolt = (s: number): number => (s <= 0 || s > 2.4 ? 0 : Math.exp(-3.1 * s) * (5 * Math.cos(6.8 * s) + 9 * Math.sin(6.8 * s)));

/** Before anybody knows: the groaning. All towers do the same, whatever is going to happen. `t`: seconds of the show. */
export function creak(t: number, lean: number, now: number): number {
  const k = ramp(t, 0.1, SHOW.tip);
  if (k === 0 || t >= SHOW.tip) return 0;
  return (Math.sign(lean) || 1) * 1.7 * k * k + k * (0.55 * Math.sin(now * 31) + 0.8 * Math.sin(now * 9));
}

/** A tower that stands takes one deep nod and is still. One that has been saved swings up through straight first. `s`: seconds since they decided. */
export function nod(s: number, lean: number, saved: boolean): number {
  if (s <= 0 || s > 2) return 0;
  const side = Math.sign(lean) || 1;
  const left = side * 1.7 * Math.exp(-7 * s);
  return left + (saved ? -(lean + side * 5) * 2.6 * Math.exp(-2.9 * s) * Math.sin(5.2 * s) : side * 13 * Math.exp(-4.4 * s) * Math.sin(6.6 * s));
}

/** The trays below give in when something lands. A factor for all heights in the tower. `s`: seconds since the bump. */
export const give = (s: number, weight: number): number => (s <= 0 || s > 0.9 ? 1 : 1 - (0.035 + 0.02 * weight) * Math.exp(-6.5 * s) * Math.cos(21 * s));

/* ------------------------------------------------------------------ */
/* The slide                                                           */
/* ------------------------------------------------------------------ */

/** How far the towers have got, from 0 to 1. */
export const slideAt = (t: number): number => easeInOut(ramp(t, SHOW.slide, SHOW.dock));

/* ------------------------------------------------------------------ */
/* Whoever stands behind the counter                                   */
/* ------------------------------------------------------------------ */

/** What the scene has to know of a body, in units: how high above the counter the eyes are and the top of the head, and how large the eyes are, from the middle of the face and up from their own. */
export interface Body {
  eyes: number;
  head: number;
  wide: number;
  round: number;
}

/** They stand where the tower leans to. That is where it will come down, and they know it. */
export const sideOf = (lean: number): -1 | 1 => (lean > 0.9 ? 1 : -1);
/** So far from the edge of the tray they can still hold on to it. */
export const REACHING = 62;
/** How far from the edge of the tray they stand, and how far they lean away from it, in degrees. The more it comes over to them the more, or nobody would see the face they make. `wide`: with both arms out, for which there is only room on the phone beside a tower that stands. */
export function aside(lean: number, wide: boolean): { off: number; tilt: number } {
  const k = ramp(Math.abs(lean), LIMIT / 2, LIMIT);
  return { off: lerp(wide ? 44 : 58, 72, k), tilt: 8 * k * sideOf(lean) };
}
/** How flat they get. */
const SQUASHED = 0.86;

/* ------------------------------------------------------------------ */
/* Coming down                                                         */
/* ------------------------------------------------------------------ */

/** From leaving the tower to somebody's head. */
const FLIGHT = 0.32;
/** And from there to where it stays. */
const ROLL = 0.17;
/** From the moment it falls until the last thing has landed. It takes its time: everything else has been lying there for a good half second. */
export const LAST = 1.5;

/** When each thing hits, in seconds since the fall began, in the order of the layers. The heaviest first, a gasp, and then the rest one on top of the other. Of two that are equal the upper one comes first: it has further to go. */
export function hitsOf(layers: readonly Layer[]): { hits: number[]; order: number[]; last: number } {
  const last = lastDown(layers);
  const order = layers.map((_, i) => i).filter((i) => i !== last);
  order.sort((a, b) => weightOf(layers[b]) - weightOf(layers[a]) || b - a);
  const hits = layers.map(() => LAST);
  order.forEach((i, nth) => (hits[i] = FLIGHT + (nth && 0.22 + (nth - 1) * Math.min(0.1, 0.3 / (order.length - 2 || 1)))));
  return { hits, order, last };
}

/** A place in the heap: from the person's middle, and up from the counter. */
interface Slot {
  x: number;
  up: number;
  turn: number;
}

export interface Fall {
  layers: readonly Layer[];
  lean: number;
  k: number;
  /** Which side it came down on. */
  side: -1 | 1;
  /** Where whoever is under it stands. */
  x: number;
  /** As in hitsOf(). */
  hits: number[];
  last: number;
  slots: Slot[];
  /** So large are the things once they are down here with us. */
  near: number;
  body: Body;
  /** How far up from the counter the heap goes. */
  high: number;
}

/** The heap: some lie in front of whoever is under it, some hang on their shoulders, the rest is on their head. Between them two eyes, and nothing lies on those. */
export function fallOf(layers: readonly Layer[], lean: number, body: Body, plan: Plan): Fall {
  const [k, side] = [scaleOf(layers, plan), sideOf(lean)];
  // Under it, and not beside it. There is also more room on the phone for whatever comes down.
  const x = MID + side * Math.min(98, k + 45);
  const near = layers.length > 6 ? 46 : layers.length > 3 ? 54 : 62;
  const { hits, order, last } = hitsOf(layers);
  const reach = (i: number, way: -1 | 1) => (reachOf(layers[i].id)[way < 0 ? 0 : 1] * near) / 100;
  const tall = (i: number) => thing(layers[i].id).tall * near;
  const eyes = body.eyes * SQUASHED - 6;
  const brow = eyes + body.round + 4;

  const slots: Slot[] = layers.map(() => ({ x: 0, up: 0, turn: 0 }));
  /** Two of them, one on each side. The wide one lies where the phone has more room. `least`: how far out at least. */
  const pair = ([a, b]: number[], up: number, least: number, turn: number) => {
    const wider = b === undefined || reach(a, -1) + reach(a, 1) >= reach(b, -1) + reach(b, 1);
    for (const [i, way] of [[wider ? a : b, -side], [wider ? b : a, side]] as [number | undefined, -1 | 1][])
      if (i !== undefined) slots[i] = { x: way * (up + tall(i) > eyes - body.round ? Math.max(least, body.wide + 0.9 * reach(i, -way as -1 | 1)) : least), up, turn: way * turn };
  };
  const front = Math.min(2, Math.max(0, order.length - 2));
  const beside = Math.min(2, Math.max(0, order.length - 4));
  pair(order.slice(0, front), 0, 40, 7);
  pair(order.slice(front, front + beside), eyes - 22, 78, 24);
  let up = brow;
  order.slice(front + beside).forEach((i, nth) => {
    slots[i] = { x: [0, -7, 6][nth] ?? 0, up, turn: [4, -8, 6][nth] ?? 0 };
    up += tall(i) * 0.94;
  });
  if (layers.length) slots[last] = { x: 5, up: up - 1, turn: 11 };
  return { layers, lean, k, side, x, hits, last, slots, near, body, high: layers.length ? up + tall(last) : 0 };
}

/** Where thing `i` is, `s` seconds after the tower gave way. */
export function thingFalls(f: Fall, i: number, s: number, plan: Plan): Put {
  const { hits, slots, side, near, x } = f;
  const hit = hits[i];
  const go = i === f.last ? 0.16 : hit - FLIGHT;
  const from = onStage(poseOf(f.layers, collapse(f, Math.min(s, go))).things[i], f.k, plan);
  if (s <= go) return from;
  const slot = slots[i];
  const rest: Put = { x: x + slot.x, y: plan.floor - slot.up, turn: slot.turn, k: near };
  if (i === f.last) {
    if (s >= hit) return rest;
    const q = (s - go) / (hit - go);
    // Something light finds its own way down, after a moment out of the picture. Anything else has been up to the ceiling.
    if (weightOf(f.layers[i]) === 1) {
      const y = q < 0.22 ? lerp(from.y, plan.rail + 10, easeOut(q / 0.22)) : lerp(plan.rail + 10, rest.y, ((q - 0.22) / 0.78) ** 1.5);
      const wave = Math.sin((q - 0.22) * 11) * (1 - q);
      return { x: lerp(from.x, rest.x, easeOut(Math.min(1, q * 1.5))) + wave * 46, y, turn: lerp(from.turn, rest.turn, q) + wave * 34, k: lerp(from.k, near, Math.min(1, q * 2)) };
    }
    const y = q < 0.3 ? lerp(from.y, -90, easeOut(q / 0.3)) : q < 0.76 ? -90 : lerp(-90, rest.y, ((q - 0.76) / 0.24) ** 2);
    return { x: lerp(from.x, rest.x, Math.min(1, q * 2)), y, turn: rest.turn + (1 - q) * 300 * side, k: near };
  }
  // Onto the head, not beside it, and from there to where there is room.
  const head = plan.floor - f.body.head * SQUASHED - 4;
  if (s < hit) {
    const q = (s - go) / FLIGHT;
    const arc = Math.max(0, from.y - head + 46);
    const y = from.y + (head - from.y) * q * q - arc * 4 * q * (1 - q) * 0.8;
    return { x: lerp(from.x, x, q), y, turn: lerp(from.turn, from.turn + side * 34, q), k: lerp(from.k, near, q) };
  }
  const q = Math.min(1, (s - hit) / ROLL);
  // The heap gives a little under everything that still comes.
  const jump = hits.reduce((sum, h) => (s > h && h > hit ? sum + 5 * Math.exp(-14 * (s - h)) : sum), 0);
  return { x: lerp(x, rest.x, q), y: lerp(head, rest.y, q * q) - 16 * q * (1 - q) + jump, turn: lerp(from.turn + side * 34, rest.turn, easeOut(q)), k: near };
}

/** The lean runs away. */
const collapse = (f: Fall, s: number): number => f.lean + (Math.sign(f.lean) || 1) * (1.7 + 26 * s + 120 * s * s);

/** Trays have nobody to land on. The lowest one slips, rattles, and is the empty one that goes on to the neighbor. */
export function trayFalls(f: Fall, i: number, s: number, plan: Plan): Put {
  const go = i === 0 ? 0 : 0.05 + i * 0.03;
  const from = onStage(poseOf(f.layers, collapse(f, Math.min(s, go))).trays[i], f.k, plan);
  if (i === 0) {
    const away = Math.exp(-4.6 * Math.max(0, s - 0.16)) * ramp(s, 0, 0.16);
    const home = onStage({ x: 0, y: 0, turn: 0 }, lerp(f.k, BIG, easeOut(ramp(s, 0.3, 0.9))), plan);
    return { ...home, x: home.x - f.side * 34 * away, y: home.y - 9 * away * Math.abs(Math.cos(24 * s)), turn: s <= 0 ? from.turn : lerp(from.turn, 0, ramp(s, 0, 0.2)) + 17 * away * Math.sin(24 * s) };
  }
  const q = Math.max(0, s - go);
  const way = (i % 2 ? -1 : 0.35) * f.side;
  return { x: from.x + way * (130 + ((i * 53) % 90)) * q, y: from.y - (120 + ((i * 71) % 130)) * q + 760 * q * q, turn: from.turn + way * (260 + ((i * 97) % 200)) * q, k: from.k };
}

/** How flat somebody is, `s` seconds after the tower gave way: every hit counts. */
export function flat(f: Fall, s: number): number {
  const first = Math.min(...f.hits);
  if (s < first) return 1;
  const now = f.hits.reduce((sum, h, i) => (s > h ? sum + (0.03 + 0.045 * weightOf(f.layers[i])) * Math.exp(-13 * (s - h)) : sum), 0);
  return Math.max(0.6, SQUASHED - now);
}
/** What that does to the whole car, in units. */
export const crash = (f: Fall, s: number): number => f.hits.reduce((sum, h, i) => (s > h && s < h + 0.4 ? sum + (1 + 1.3 * weightOf(f.layers[i])) * Math.exp(-12 * (s - h)) * Math.cos(40 * (s - h)) : sum), 0);

/** So much larger is everything while somebody lies under it all. */
const CLOSE = 1.45;
/**
 * How close we look, `s` seconds after the tower gave way: at the first hit we
 * jump up to whoever is under it, and are there for two eyes and a long nothing.
 * What is still on its way comes into the picture from above. Back out for the
 * bill, because the peanuts go to other people.
 */
export const closeUp = (s: number): number => lerp(1, CLOSE, easeOut(ramp(s, FLIGHT, FLIGHT + 0.4)) - easeInOut(ramp(s, SHOW.tell - SHOW.tip - 0.05, SHOW.tell - SHOW.tip + 0.45)));

/** When the heap goes over the edge, and whoever was under it comes up again. In seconds of the show. */
export const CLEAR = SHOW.slide - 0.46;
/** Behind the counter with it, one after the other: how far down, and whether it is behind the counter by now. */
export function clearAt(i: number, t: number): { down: number; behind: boolean } {
  const q = t - CLEAR - (i % 4) * 0.045;
  if (q <= 0) return { down: 0, behind: false };
  return { down: -150 * q + 1350 * q * q, behind: q > 0.1 };
}

/* ------------------------------------------------------------------ */
/* A thing that lands                                                  */
/* ------------------------------------------------------------------ */

/** The tray for the next thing comes down so long after the bump. */
export const TRAY_AFTER = 0.42;
const TRAY_DROP = 0.2;
/** How far above its place it is, `s` seconds after the bump. Null: not there yet. */
export function trayDrops(s: number): number | null {
  const q = s - TRAY_AFTER + TRAY_DROP;
  if (q < 0) return null;
  if (q < TRAY_DROP) return 74 * (1 - (q / TRAY_DROP) ** 2);
  const b = q - TRAY_DROP;
  return b < 0.16 ? 7 * Math.sin((b / 0.16) * Math.PI) : 0;
}

/** From where it hung to where it lands. `s`: seconds since the thumb. */
export function dropAt(from: Put, to: Put, s: number): Put {
  const q = clamp(s / FALL_SECONDS, 0, 1);
  return { x: lerp(from.x, to.x, q), y: lerp(from.y, to.y, q * q), turn: lerp(from.turn, to.turn, q ** 3), k: lerp(from.k, to.k, q) };
}

/** Past the edge: it bounces off the rim and lies there in front of the tower, on its head. If the tower is about to need the room (`off`), it goes over the edge of the counter. `s`: seconds since the thumb. */
export function missAt(id: string, from: Put, x: number, off: boolean, s: number, plan: Plan): Put {
  const side = Math.sign(x) || 1;
  const edge: Put = { x: from.x, y: plan.floor - 8, turn: side * 10, k: from.k };
  if (s <= FALL_SECONDS) return dropAt(from, edge, s);
  const q = Math.min(1, (s - FALL_SECONDS) / 0.46);
  const high = thing(id).tall * from.k;
  const rest = { x: clamp(MID + side * 132, 56, WIDE - 56), y: plan.floor + 9 - high };
  const over = off ? Math.max(0, s - FALL_SECONDS - 0.4) : 0;
  return { x: lerp(edge.x, rest.x, q), y: lerp(edge.y, rest.y, q) - 170 * q * (1 - q) + 900 * over + 1300 * over ** 2, turn: side * lerp(10, 186, easeOut(q)), k: from.k };
}

/* ------------------------------------------------------------------ */
/* Peanuts                                                             */
/* ------------------------------------------------------------------ */

/** The bowl on the counter, as far from everybody's mouth as the phone allows: what is in it is mine. */
export const BOWL = 366;
/** The first one leaves at once, and the last one is not kept waiting. */
export const peanutGap = (n: number): number => Math.min(0.09, 0.62 / Math.max(1, n));

/** One peanut on its way, `s` seconds after it set off, or null before that and after it has arrived. */
export function peanutAt(way: "in" | "out" | "home", from: { x: number; y: number }, s: number, plan: Plan): { x: number; y: number; turn: number } | null {
  if (s < 0) return null;
  const roll = plan.floor + 3;
  if (way === "in") {
    // From the neighbor's phone, along the counter and up into the bowl.
    const q = s / 0.42;
    if (q >= 1) return null;
    const x = lerp(WIDE + 26, BOWL, q);
    return { x, y: q < 0.35 ? roll : roll - 74 * ((q - 0.35) / 0.65) + 52 * ((q - 0.35) / 0.65) ** 2, turn: -q * 420 };
  }
  if (way === "home") {
    const q = s / 0.62;
    if (q >= 1) return null;
    const goal = plan.floor - 22;
    return { x: lerp(from.x, BOWL, q), y: lerp(from.y, goal, q) - 4 * q * (1 - q) * (70 + Math.max(0, from.y - goal) * 0.4), turn: q * 540 };
  }
  // Off the left edge, to whoever sent all this.
  const hop = 0.24;
  if (s < hop) {
    const q = s / hop;
    return { x: from.x - 14 * q, y: lerp(from.y, roll, q * q) - 60 * q * (1 - q), turn: -90 * q };
  }
  const x = from.x - 14 - 560 * (s - hop);
  return x < -26 ? null : { x, y: roll - Math.abs(Math.sin((s - hop) * 17)) * 7 * Math.exp(-3 * (s - hop)), turn: -90 - (s - hop) * 1500 };
}
/** How long the longest of them is on its way, for counting them as they arrive. */
export const arrives = (way: "in" | "home"): number => (way === "in" ? 0.42 : 0.62);

/* ------------------------------------------------------------------ */
/* What shows how bad it is                                            */
/* ------------------------------------------------------------------ */

/** Before the show nobody may read off a face that a drop has just ruined a tower. */
export const hushed = (lean: number): Dread => (falling(lean) ? 3 : dread({ lean }));
