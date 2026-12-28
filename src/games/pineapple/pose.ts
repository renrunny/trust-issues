/**
 * How a paper card on two legs behaves. It has no face, so everything it thinks
 * is in its knees and its shoes: a pose says where the feet are, how low the
 * paper hangs and which way the knees go, and poseCard() bends the legs to fit.
 * Every pose is a function of time, so all phones see the same knees knock.
 *
 * Units of the stage. The middle between the feet is (0, 0), and up is minus.
 */

import { easeInOut, easeOut, lerp, ramp } from "./ease";
import { put, shift, turn, whim, type Parts } from "./scene";

export interface Figure {
  /** The paper. */
  w: number;
  p: number;
  /** From the ground to the lower edge of the paper. */
  leg: number;
  /** How large the shoes are: 1 is 28 units from heel to toe. */
  k: number;
}

interface Foot {
  /** From where it stands by itself, to the right. */
  x: number;
  /** Off the ground. Less than nothing if it hangs over an edge. */
  y: number;
  /** The toe goes up, in degrees. */
  toe: number;
  /** Where the knee goes when the leg is bent: 1 out, -1 in, over the other one. */
  knee: number;
}

export interface Pose {
  x: number;
  /** So much lower than when it stands up straight. */
  dip: number;
  /** In degrees, to the right. */
  lean: number;
  l: Foot;
  r: Foot;
}

const foot = (x = 0, y = 0, toe = 0, knee = 1): Foot => ({ x, y, toe, knee });
const pose = (o: Partial<Pose> = {}): Pose => ({ x: 0, dip: 0, lean: 0, l: foot(), r: foot(), ...o });

const mixFoot = (a: Foot, b: Foot, k: number): Foot => ({ x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), toe: lerp(a.toe, b.toe, k), knee: lerp(a.knee, b.knee, k) });
export function mix(a: Pose, b: Pose, k: number): Pose {
  if (k <= 0) return a;
  if (k >= 1) return b;
  return { x: lerp(a.x, b.x, k), dip: lerp(a.dip, b.dip, k), lean: lerp(a.lean, b.lean, k), l: mixFoot(a.l, b.l, k), r: mixFoot(a.r, b.r, k) };
}

/** Half the way between the hips, and between the feet when nobody is looking. */
const stance = (f: Figure): number => f.w * 0.15;
/** The top of a shoe, where the leg goes in. */
const ANKLE = 11;

/** One leg, from the hip to the top of the shoe. */
function legPath(f: Figure, side: -1 | 1, { x, dip, lean }: Pose, { x: fx, y, knee }: Foot): string {
  const a = (lean / 180) * Math.PI;
  const s = stance(f);
  const [hx, hy] = [x + side * s * Math.cos(a), -f.leg + dip + side * s * Math.sin(a) - 1];
  const [ax, ay] = [side * s * 1.12 + fx, -y - ANKLE * f.k];
  const bone = (f.leg - ANKLE * f.k) * 0.515;
  const far = Math.hypot(ax - hx, ay - hy) || 1;
  const out = Math.sqrt(Math.max(0, bone * bone - (far * far) / 4)) * knee * side;
  const [kx, ky] = [(hx + ax) / 2 + ((ay - hy) / far) * out, (hy + ay) / 2 - ((ax - hx) / far) * out];
  return `M${hx.toFixed(1)} ${hy.toFixed(1)}L${kx.toFixed(1)} ${ky.toFixed(1)}L${ax.toFixed(1)} ${ay.toFixed(1)}`;
}

/** Puts a card that was drawn by <TentCard name> into a pose. */
export function poseCard(parts: Parts, name: string, f: Figure, p: Pose): void {
  const s = stance(f) * 1.12;
  put(parts.at(`${name}:paper`), "transform", shift(p.x, -f.leg + p.dip, turn(p.lean)));
  put(parts.at(`${name}:legL`), "d", legPath(f, -1, p, p.l));
  put(parts.at(`${name}:legR`), "d", legPath(f, 1, p, p.r));
  put(parts.at(`${name}:shoeL`), "transform", shift(-s + p.l.x, -p.l.y, turn(p.l.toe)));
  put(parts.at(`${name}:shoeR`), "transform", shift(s + p.r.x, -p.r.y, turn(-p.r.toe)));
}

/* ------------------------------------------------------------------ */
/* What they do                                                        */
/* ------------------------------------------------------------------ */

const PI = Math.PI;
/** 0, up to 1, and back to 0. */
const hump = (k: number): number => (k <= 0 || k >= 1 ? 0 : Math.sin(k * PI));

/** Up straight, heels together. */
export const attention = (f: Figure): Pose => pose({ dip: -0.5 * f.k, l: foot(stance(f) * 0.42), r: foot(-stance(f) * 0.42) });

/** The way a lodge says yes: one foot behind the other, and down. `k` from 0 to 1. */
export function curtsy(f: Figure, k: number): Pose {
  const d = hump(k) ** 0.8;
  return pose({ dip: d * f.leg * 0.4, lean: d * 4, r: foot(-d * stance(f) * 1.5, d * 2, -d * 14, 1), l: foot(0, 0, 0, 1) });
}

/** Knees that know something. `much` from 0 to 1. */
export function knock(f: Figure, t: number, much: number): Pose {
  const q = Math.sin(t * 41);
  return pose({ x: q * 0.9 * much * f.k, dip: f.leg * 0.13 * much, lean: q * 0.6 * much, l: foot(-1.5 * much * f.k, 0, 0, lerp(1, -0.95 - 0.35 * q, much)), r: foot(1.5 * much * f.k, 0, 0, lerp(1, -0.95 + 0.35 * q, much)) });
}

/** A ball has just hit the shoe on that side. `t` in seconds since then. */
export function flinch(f: Figure, side: -1 | 1, t: number): Pose {
  const k = t < 0 ? 0 : t < 0.07 ? t / 0.07 : Math.max(0, 1 - (t - 0.07) / 0.3) ** 2;
  const hurt = foot(-side * 2 * k * f.k, 11 * k * f.k, 26 * k, 1);
  return pose({ x: -side * 4 * k * f.k, dip: 1.5 * k * f.k, lean: -side * 5 * k, ...(side < 0 ? { l: hurt } : { r: hurt }) });
}

/** Walking on the spot at `beat` steps; whoever calls this moves the card. `way` is where to. */
export function walk(f: Figure, beat: number, way: -1 | 1): Pose {
  const a = beat * PI;
  const step = (b: number, side: -1 | 1): Foot => {
    const up = Math.max(0, Math.sin(b));
    return foot(-Math.cos(b) * way * f.leg * 0.24, up * f.leg * 0.3, way * side * (Math.cos(b) * 16), way * side);
  };
  return pose({ dip: Math.abs(Math.cos(a)) * f.leg * 0.07, lean: way * 2.5 + Math.sin(a) * 2.2, l: step(a, -1), r: step(a + PI, 1) });
}

/** One shoe polished on the other leg. */
export function polish(f: Figure, t: number, side: -1 | 1 = 1): Pose {
  const rub = Math.sin(t * 17) * f.leg * 0.09;
  const lifted = foot(-side * stance(f) * 2.05, f.leg * 0.3 + rub, side * 8, 1);
  return pose({ x: -side * stance(f) * 0.62, dip: f.leg * 0.04, lean: -side * 3.5, ...(side > 0 ? { r: lifted } : { l: lifted }) });
}

/** Down on the edge of the step, with the feet hanging. */
export function sit(f: Figure, t: number, seed: number): Pose {
  const swing = (o: number) => Math.sin(t * 1.7 + seed * 9 + o);
  return pose({ dip: f.leg - 3, lean: Math.sin(t * 0.9 + seed * 5) * 0.8, l: foot(-3 * f.k + swing(0) * 2, -13 * f.k, 8 + swing(0) * 9, 0.5), r: foot(3 * f.k + swing(2) * 2, -13 * f.k, 8 + swing(2) * 9, 0.5) });
}

/** The only one left standing, and everybody is looking. */
export function awkward(f: Figure, t: number): Pose {
  const s = stance(f);
  const acts: Pose[] = [
    pose({ dip: f.leg * 0.05, l: foot(s * 0.5, 0, 0, -0.8), r: foot(-s * 0.5, 0, 0, -0.8) }),
    pose({ x: -s * 0.4, lean: -2, r: foot(s * 0.7, 0, 34 * Math.max(0, Math.sin(t * 9)), 0.6) }),
    pose({ dip: f.leg * 0.1, l: foot(-s * 0.6, 0, 0, 1), r: foot(s * 0.6, 0, 0, 1) }),
    polish(f, t),
    pose({ x: s * 0.2, lean: 1.5, l: foot(s * 1.7, 0, -6, 1), r: foot(-s * 1.2, 0, 0, 1) }),
  ];
  const at = Math.max(0, t) / 0.62;
  const i = Math.floor(at);
  return mix(acts[i % acts.length], acts[(i + 1) % acts.length], easeInOut(ramp(at - i, 0.55, 1)));
}

/** While nobody does anything to them: now and then one of them shifts, taps or looks at its shoes. `nerves` from 0 to 1 is how much it has been through. */
export function idle(f: Figure, t: number, seed: number, nerves: number): Pose {
  const long = 4.6 + seed * 2.6 - nerves * 1.6;
  const at = t / long + seed * 11;
  const slot = Math.floor(at);
  const s = (at - slot) * long;
  const rest = pose({ dip: 0, lean: (seed - 0.5) * 1.6 });
  const act = Math.floor(whim(`${slot}:${seed.toFixed(3)}`) * 7);
  const inOut = (from: number, to: number) => easeInOut(ramp(s, from, from + 0.28)) * (1 - easeInOut(ramp(s, to, to + 0.3)));
  const st = stance(f);
  if (act === 0) return mix(rest, pose({ x: st * 0.5, lean: 2.2, l: foot(-2, 0, 0, 1), r: foot(0, 0, 0, 1) }), inOut(0.1, 1.8));
  if (act === 1) return mix(rest, pose({ x: -st * 0.4, lean: -1.6, r: foot(st * 0.35, 0, 30 * Math.max(0, Math.sin(s * 10)), 1) }), inOut(0.1, 1.5));
  if (act === 2) return mix(rest, pose({ dip: f.leg * 0.17 * hump(ramp(s, 0.2, 0.9)), l: foot(0, 0, 0, 1), r: foot(0, 0, 0, 1) }), 1);
  if (act === 3) return mix(rest, polish(f, s), inOut(0.1, 1.2));
  if (act === 4) return mix(rest, pose({ dip: f.leg * 0.04, l: foot(st * 0.55, 0, 0, -0.7), r: foot(-st * 0.55, 0, 0, -0.7) }), inOut(0.1, 1.6));
  if (nerves > 0.4 && act === 5) return mix(rest, knock(f, s, 0.8), inOut(0.1, 0.9));
  return rest;
}

/** It bows: down, and back up. `k` from 0 to 1. */
export function bow(f: Figure, k: number): Pose {
  const d = easeOut(ramp(k, 0, 0.35)) * (1 - easeInOut(ramp(k, 0.7, 1)));
  return pose({ dip: d * f.leg * 0.22, lean: d * 9, l: foot(-d * stance(f) * 0.5, 0, 0, 1), r: foot(d * stance(f) * 0.7, 0, d * 26, 1) });
}

export const standing = (seed: number): Pose => pose({ lean: (seed - 0.5) * 1.6 });
