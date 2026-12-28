/**
 * Where everything is, and how his body moves. Pure arithmetic, for the phones
 * and for the tests.
 *
 * Two rules make him ONE dog. All heights are points from the lower edge of the
 * phone, because that is where people line phones up. And the height of his
 * back is a function of where on the DOG somebody looks, never of the phone:
 * `g` counts phones from the head end of the row, so 2.5 is the middle of the
 * third phone. My right edge and my neighbour's left edge ask for the same g
 * and get the same height. What only my own thumb does (a hop, lying flat) is
 * added on top, and is nothing at both of my edges.
 *
 * Everything is drawn with the head on the left. If he walks to the right the
 * whole stage is mirrored.
 */

import { bounce, easeInOut, easeOut, ramp } from "@/party/time";
import { clamp } from "@/party/rules";
import { away, FLOP, HANG, LEGS_AT, momentOf, settledAt, type Plan, type Press } from "./engine";

/* ------------------------------------------------------------------ */
/* Measures, in points                                                  */
/* ------------------------------------------------------------------ */

/** His paws stand this far above the lower edge. Below that is the thumb. */
export const GROUND = 100;
/** How thick he is, without the outline. */
export const THICK = 84;
export const LINE = 4.5;
/** The middle of his body over the ground when he stands and when he lies. */
export const STANDS = 98;
export const LIES = 44;
/** A hop lifts him by this, and folds his legs away. */
const HUMP = 25;
/** From the middle of his body to his back. */
export const TOP = THICK / 2 + LINE;
/** Where things overhead hang: lower than a rider's nose while he stands, and just clear of them when he lies flat. */
export const OVERHEAD = GROUND + STANDS + TOP + 26;
/** Eyes in the dark are all at this height, whoever they belong to: where one can look through between his legs. */
export const EYES = GROUND + 31;
/** Everybody rides at this size: 200 units of a figure are this many times as many points. */
export const RIDER = 0.72;
/** On a phone this low there is less room between his back and the roof, and riders are so much smaller. */
export const LOW = 570;
export const LESS = 0.86;
/** The canvas that he is painted on is this high. */
export const PAPER = 400;

/** Between the hub's bar and the hats of the riders on the strip. */
export const AIR = 9;
/** What hangs from above: the strip with the whole dog on it, and one line of words. */
export interface Top {
  /** The lower edge of the dark part, from the top of the stage. */
  high: number;
  strip: number;
  words: { y: number; h: number };
}
/**
 * How far down that comes. He needs room for a rider and for what flies over
 * his back. When he lies there is more, and when nobody sits on him yet there
 * is a lot.
 */
export function topOf(h: number, n: number, he: "walks" | "lies" | "bare" = "walks"): Top {
  const strip = clamp((h - 362) * 0.42, 58, n <= 4 ? 84 : 66);
  const least = AIR + strip + clamp(84 - (570 - h) * 0.1, 78, 84) + Math.max(0, h - 616) * 0.45;
  const high = he === "walks" ? least : he === "lies" ? clamp(h - 336, least, 330) : clamp(h - 278, least, 380);
  return { high, strip, words: { y: AIR + strip + 2, h: high - AIR - strip - 20 } };
}

/* ------------------------------------------------------------------ */
/* His back                                                            */
/* ------------------------------------------------------------------ */

const smooth = (k: number): number => k * k * (3 - 2 * k);
/** Up and down again around the middle, flat at both ends. */
const bump = (d: number): number => (Math.abs(d) >= 1 ? 0 : (1 + Math.cos(Math.PI * d)) / 2);

/** The wave that runs through him while he walks, from the head to the tail. */
const WAVE = 4.5;
export const waveAt = (g: number, t: number, step: number): number => WAVE * Math.sin(2 * Math.PI * (0.9 * g - (2 * t) / step));

/** When the cat is at this point of the dog. The last thing there is, so from then on that part of him has nothing more to do. */
export const catUnder = (plan: Pick<Plan, "things" | "step">, g: number): number => plan.things[plan.things.length - 1].at + (g - LEGS_AT) * plan.step;
/** So long he takes to come to a stop. */
export const HALT = 0.75;
/** 1 while this part of him walks, 0 when the cat has gone by, or when all of him stops at `halt`. Not by the phone, so that nothing breaks at an edge. */
export function walking(plan: Pick<Plan, "things" | "step">, g: number, t: number, go: number, halt = Infinity): number {
  const stop = Math.min(halt, catUnder(plan, g) + 0.2);
  return ramp(t, go, go + 0.5) * (1 - ramp(t, stop, stop + HALT));
}

/** Something that runs through him from one place to both ends: news of a trip, or a fright. */
export interface Ripple {
  /** When and where it starts. */
  at: number;
  g: number;
  kind: "trip" | "fright";
}
/** Phones a second. */
const RUNS = 3.4;
/** A fright is at both his ends after this many seconds, however long he is. */
const FRIGHT = 0.35;
/** Since when it has been at `g`. Negative: not there yet. */
const since = (r: Ripple, g: number, n: number, t: number): number => t - r.at - (r.kind === "fright" ? (FRIGHT * Math.abs(g - r.g)) / n : Math.abs(g - r.g) / RUNS);
export function rippleAt(all: readonly Ripple[], g: number, n: number, t: number): number {
  let y = 0;
  for (const r of all) {
    const k = since(r, g, n, t) / 0.4;
    if (k > 0 && k < 1) y += (r.kind === "fright" ? 15 : 10) * Math.sin(k * Math.PI * 3.4) * (1 - k) ** 2;
  }
  return y;
}
/** How much his hair stands on end, from 0 to 1: up in a wave, and down again slowly. */
export function hairAt(all: readonly Ripple[], g: number, n: number, t: number): number {
  let k = 0;
  for (const r of all) {
    const s = r.kind === "fright" ? since(r, g, n, t) : -1;
    if (s > 0) k = Math.max(k, easeOut(ramp(s, 0, 0.12)) * (1 - ramp(s, 0.9, 1.6)));
  }
  return k;
}
/** From the tail to the head he lets go of his breath, between these two seconds of a scene. */
const SIGH = { from: 0.05, to: 0.7 } as const;
export function sighAt(g: number, n: number, t: number): number {
  if (t > SIGH.to + 0.5) return 0;
  const d = g - n * (1 - ramp(t, SIGH.from, SIGH.to));
  return 9 * Math.exp(-(d * d) / 0.18) * ramp(t, 0, 0.1);
}

/* ------------------------------------------------------------------ */
/* My own legs                                                         */
/* ------------------------------------------------------------------ */

/** What my part of him is doing: 1 is all of it. */
export interface Act {
  hop: number;
  flat: number;
}

/** Legs fold in this many seconds: about three pictures. The first one after a tap already shows half of it. */
const UP = 0.06;
const upBy = (t: number, down: number): number => ramp(t, down - UP / 2, down + UP / 2);
const DOWN = 0.11;
/** He hangs in the air, and then he drops. By FLOP he has to be down, because that is when it counts. */
const DROPS = FLOP - 0.07;

/**
 * From my thumbs alone, so the picture after a tap already shows it. `over`:
 * until when something is still underneath, so that he doesn't come down on it.
 */
export function actOf(presses: readonly Press[], t: number, over = 0): Act {
  let act: Act = { hop: 0, flat: 0 };
  for (let i = presses.length - 1; i >= 0 && i >= presses.length - 3; i--) {
    const p = presses[i];
    if (p.down > t) continue;
    const up = p.up ?? Infinity;
    const drops = p.down + DROPS;
    if (up > drops) {
      const flat = ramp(t, drops, p.down + FLOP) * (1 - ramp(t, up, up + 0.16));
      const hop = upBy(t, p.down) * (1 - ramp(t, drops, p.down + FLOP));
      act = { hop: Math.max(act.hop, hop), flat: Math.max(act.flat, smooth(flat)) };
    } else {
      const lands = Math.max(p.down + HANG, over);
      act = { hop: Math.max(act.hop, upBy(t, p.down) * (1 - ramp(t, lands, lands + DOWN))), flat: act.flat };
    }
  }
  return act;
}
/** Legs that walk in their sleep do all of it perfectly. */
export function sleepAct(plan: Plan, place: number, t: number): Act {
  for (const thing of plan.things) {
    const at = momentOf(plan, thing, place);
    if (t < at - 0.7 || t > at + 0.5) continue;
    if (thing.kind === "high") return { hop: 0, flat: smooth(ramp(t, at - 0.55, at - 0.3) * (1 - ramp(t, at + 0.24, at + 0.46))) };
    return { hop: ramp(t, at - 0.2, at - 0.1) * (1 - ramp(t, at + 0.17, at + 0.28)), flat: 0 };
  }
  return { hop: 0, flat: 0 };
}

/** What that does to his back at `x`, a share of the phone from its head side. Nothing at an edge behind which somebody else has him. */
export function bend(x: number, act: Act, ends: { head: boolean; tail: boolean }): number {
  const hop = act.hop ? act.hop * HUMP * bump((x - LEGS_AT) / (1 - LEGS_AT)) : 0;
  if (!act.flat) return hop;
  const front = ends.head ? 1 : smooth(ramp(x, 0.03, 0.42));
  const back = ends.tail ? 1 : 1 - smooth(ramp(x, 0.79, 1));
  return hop - act.flat * (STANDS - LIES) * Math.min(front, back);
}

/* ------------------------------------------------------------------ */
/* What comes                                                          */
/* ------------------------------------------------------------------ */

/** Half of what lies on the ground is about this wide, in phones. With its near edge it touches his paws. */
const REACH = 0.1;
/** Where something is on my phone, as a share of its width from the head side. */
export const across = (plan: Plan, thing: Plan["things"][number], place: number, t: number): number => LEGS_AT - away(plan, thing, place, t);
/**
 * The same for something on the ground that nobody has hopped over yet: it
 * stops at his paws for as long as a late thumb still counts, and then it
 * catches up. `cleared`: since when it is, or null.
 */
export function stopped(plan: Plan, thing: Plan["things"][number], place: number, t: number, cleared: number | null): number {
  const x = across(plan, thing, place, t);
  const at = momentOf(plan, thing, place);
  const stop = LEGS_AT - REACH * 0.35;
  const from = Math.max(at, cleared ?? settledAt(at));
  if (x <= stop || (cleared !== null && cleared <= at)) return x;
  return t < from ? stop : stop + (x - stop) * easeOut(ramp(t, from, from + 0.15));
}

/** He is on his way in at the door: how many phones he has gone since he set off. */
export const goneIn = (n: number, t: number, from: number, to: number): number => (n + 0.4) * easeInOutSoft(ramp(t, from, to));
const easeInOutSoft = (k: number): number => 0.35 * k + 0.65 * easeInOut(k);

/** Whoever climbs on comes up from behind him. */
export const climb = (s: number): number => (s <= 0 ? 0 : s >= 0.55 ? 1 : 1 - (1 - s / 0.55) ** 3 + 0.16 * Math.sin((Math.PI * s) / 0.55));
/** Somebody is thrown into the air and comes down on his back again. */
export const thrown = (s: number, long = 0.8): number => (s <= 0 || s >= long ? 0 : s < long * 0.38 ? easeOut(s / (long * 0.38)) : 1 - bounce((s - long * 0.38) / (long * 0.62)));

/** So long a trip lasts on the phone on which it happens. */
export const TANGLE = 0.9;
/** What everybody else sees of a trip starts this much after it, on all phones together: by then the news is there. The cat keeps one eye open for as long, and then she screams on her own phone and is heard on all the others. */
export const NEWS_AFTER = 0.95;
