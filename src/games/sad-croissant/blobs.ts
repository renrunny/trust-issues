/**
 * Blobs: from a number to a creature. Pure, so that the rules, both screens
 * and the tests all mean the same thing by "417" and by "417+hat".
 *
 * A blob is written as a string: the seed, and after a plus the one thing
 * that is different about a lookalike. The string is all that is ever stored
 * or sent; drawing() turns it into shapes, and Blob.tsx paints those.
 */

import { pickOne, seededRng, type Rng } from "@/game/rng";
import { ARMS, BACKS, BODIES, FRONTS, HAT, LEGS, round, TOPS, type Body, type Piece, type Pt, type Spot } from "./parts";

/** "417", or "417+hat" for a lookalike. */
export type BlobId = string;

/** What can be different about a lookalike. Each can be said in two words across a room. */
export const TWISTS = ["hat", "mirror", "asleep", "leg", "upside", "mustache", "spots"] as const;
export type Twist = (typeof TWISTS)[number];

export interface Recipe {
  body: number;
  top: string | null;
  front: string | null;
  back: string | null;
  legs: string | null;
  arm: string | null;
  mark: "creases" | "hole" | "spots" | null;
  face: "plain" | "asleep" | "worried" | "mustache";
  /** The eye is in the middle of the body instead of where a head would be. */
  eye: "head" | "belly";
  /** Looking right instead of left. */
  flip: boolean;
}

const keys = (o: object) => Object.keys(o);

/** The same seed always gives the same creature. Neighbouring seeds get different bodies. */
export function recipe(seed: number): Recipe {
  const rng = seededRng(seed * 7919 + 13);
  const maybe = (chance: number, list: string[]): string | null => {
    const yes = rng() < chance;
    const one = pickOne(list, rng);
    return yes ? one : null;
  };
  const r: Recipe = {
    body: seed % BODIES.length,
    top: maybe(0.4, keys(TOPS)),
    front: maybe(0.5, keys(FRONTS)),
    back: maybe(0.45, keys(BACKS)),
    legs: maybe(0.7, keys(LEGS)),
    arm: maybe(0.14, keys(ARMS)),
    mark: null,
    face: rng() < 0.16 ? "worried" : "plain",
    eye: "head",
    flip: rng() < 0.5,
  };
  const mark = rng();
  if (mark < 0.34 && BODIES[r.body].creases.length) r.mark = "creases";
  else if (mark < 0.44 && !r.arm) r.mark = "hole";
  else if (mark < 0.5 && !r.arm) r.mark = "spots";
  trim(r, rng);
  if (!r.arm && !r.mark && rng() < 0.25) r.eye = "belly";
  return r;
}

/** Three things on one body is a creature, four is a mess, none is a potato. */
function trim(r: Recipe, rng: Rng): void {
  const slots = ["top", "front", "back", "legs", "arm"] as const;
  const used = () => slots.filter((s) => r[s]);
  while (used().length > 3) r[pickOne(used(), rng)] = null;
  if (used().length === 0) r.legs = pickOne(keys(LEGS), rng);
  if (used().length === 1 && !r.mark) r.back ??= pickOne(keys(BACKS), rng);
}

/* ------------------------------------------------------------------ */
/* Reading and writing blob names                                      */
/* ------------------------------------------------------------------ */

export const seedOf = (id: BlobId): number => Number.parseInt(id, 10);

export function twistOf(id: BlobId): Twist | null {
  const t = id.split("+")[1];
  return TWISTS.find((x) => x === t) ?? null;
}

/** Whether two blobs are the same creature, or one is a lookalike of the other. */
export const related = (a: BlobId, b: BlobId): boolean => seedOf(a) === seedOf(b);

/** Which way it looks: 1 is to the right. Lying on its back turns it round, and so does a mirror. */
export const facing = (id: BlobId): 1 | -1 => (recipe(seedOf(id)).flip !== (twistOf(id) === "mirror") !== (twistOf(id) === "upside") ? 1 : -1);

const twistCache = new Map<number, readonly Twist[]>();

/** The lookalikes this creature can have: only those that somebody across the room could tell apart. */
export function twistsFor(seed: number): readonly Twist[] {
  let known = twistCache.get(seed);
  if (!known) twistCache.set(seed, (known = findTwists(seed)));
  return known;
}

function findTwists(seed: number): Twist[] {
  const r = recipe(seed);
  const body = BODIES[r.body];
  return TWISTS.filter((t) => {
    // One thing different, not two: a hat may not replace the ears it was named after. A knob fits under it.
    if (t === "hat") return !r.top || r.top === "knob";
    if (t === "mirror") return !SYMMETRIC.has(body.id) || !!r.front || !!r.back;
    if (t === "spots") return r.mark === null && !r.arm;
    if (t === "mustache") return !r.front && r.face === "plain" && MUSTACHE.every(([x, y]) => inside(body, x + eyeOf(r)[0], y + eyeOf(r)[1]));
    // A third leg disappears among tentacles, and on a rocker or a lamp stand.
    if (t === "leg") return !r.legs || !["tentacles", "rocker", "stand"].includes(r.legs);
    return true;
  });
}

const eyeOf = (r: Recipe) => (r.eye === "belly" ? BODIES[r.body].belly : BODIES[r.body].eye);

/** Whether a point is on the body itself, leaving out whatever sticks out of it. */
function inside(body: Body, x: number, y: number): boolean {
  return body.pieces.some((p) => {
    if ("fill" in p) {
      const ring = trace(p.fill, true);
      let odd = false;
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [a, b] = [ring[i], ring[j]];
        if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) odd = !odd;
      }
      return odd;
    }
    return "line" in p && trace(p.line, !!p.loop).some((q) => Math.hypot(q[0] - x, q[1] - y) < p.w / 2);
  });
}

/** Bodies that look the same in a mirror unless something sticks out. */
const SYMMETRIC = new Set(["arch", "smile", "pear", "loaf", "dome", "wedge", "tooth", "cloud", "ring", "peanut", "star", "onion", "bucket", "bell", "bulb", "crown", "kite", "magnet", "humps", "house"]);

/* ------------------------------------------------------------------ */
/* Drawing                                                             */
/* ------------------------------------------------------------------ */

export interface Stroke {
  d: string;
  /** Width of a fat line, or 0 for a closed shape. */
  w: number;
}

export interface Drawing {
  /** Painted twice: all of it with a dark outline, then all of it without, so that it melts into one creature. */
  base: Stroke[];
  /** Painted on top, each with its own outline. */
  over: Stroke[];
  /** Thin dark lines. */
  ink: Stroke[];
  /** Filled with the outline colour. */
  dark: string[];
  /** The hat, painted last, in its own colour. */
  hat: string | null;
  eye: { x: number; y: number } | null;
  /** The smallest box around it, outline included. */
  box: { x: number; y: number; w: number; h: number };
}

/** How far the outline sticks out around everything. */
export const OUTLINE = 4.5;

const n = (x: number) => Math.round(x * 10) / 10;

/** One soft curve through all the points (Catmull-Rom, written as Béziers). Corners stay sharp. */
function bezier(pts: readonly Pt[], closed: boolean): { from: readonly [number, number]; c: [number, number, number, number, number, number] }[] {
  const count = pts.length;
  const at = (i: number): Pt => (closed ? pts[(i + count) % count] : pts[Math.min(count - 1, Math.max(0, i))]);
  const out = [];
  for (let i = 0; i < (closed ? count : count - 1); i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const k = 1 / 6;
    const out1 = b[2] ? [0, 0] : [(c[0] - a[0]) * k, (c[1] - a[1]) * k];
    const in2 = c[2] ? [0, 0] : [(d[0] - b[0]) * k, (d[1] - b[1]) * k];
    out.push({ from: [b[0], b[1]] as const, c: [b[0] + out1[0], b[1] + out1[1], c[0] - in2[0], c[1] - in2[1], c[0], c[1]] as [number, number, number, number, number, number] });
  }
  return out;
}

function path(pts: readonly Pt[], closed: boolean): string {
  const segments = bezier(pts, closed);
  return `M${n(pts[0][0])} ${n(pts[0][1])}${segments.map((s) => `C${s.c.map(n).join(" ")}`).join("")}${closed ? "Z" : ""}`;
}

/** Points along the curve, for measuring. */
function trace(pts: readonly Pt[], closed: boolean, steps = 6): [number, number][] {
  const along = bezier(pts, closed).flatMap(({ from, c }) =>
    Array.from({ length: steps }, (_, i): [number, number] => {
      const t = (i + 1) / steps;
      const u = 1 - t;
      const mix = (p: number, a: number, b: number, q: number) => u * u * u * p + 3 * u * u * t * a + 3 * u * t * t * b + t * t * t * q;
      return [mix(from[0], c[0], c[2], c[4]), mix(from[1], c[1], c[3], c[5])];
    }),
  );
  // Each curve gives its end, so an open line would be missing its beginning.
  return closed ? along : [[pts[0][0], pts[0][1]], ...along];
}

/** A piece moved to where it joins the body. `mirror` turns it over first, so that -x stays towards the floor. */
function placed(pieces: readonly Piece[], [x, y, turn]: Spot, mirror = false): Piece[] {
  const a = (turn * Math.PI) / 180;
  const move = (p: Pt): Pt => {
    const px = mirror ? -p[0] : p[0];
    const q = [x + px * Math.cos(a) - p[1] * Math.sin(a), y + px * Math.sin(a) + p[1] * Math.cos(a)] as const;
    return p[2] ? [q[0], q[1], 1] : [q[0], q[1]];
  };
  return pieces.map((p) => mapped(p, move));
}

function mapped(p: Piece, move: (p: Pt) => Pt): Piece {
  if ("fill" in p) return { ...p, fill: p.fill.map(move) };
  if ("line" in p) return { ...p, line: p.line.map(move) };
  if ("ink" in p) return { ...p, ink: p.ink.map(move) };
  return { dark: p.dark.map(move) };
}

/** One more leg than there ought to be: between the others, or all alone. */
function extraLeg(f: readonly [number, number], b: readonly [number, number], legs: string | null): Pt[] {
  const [x, y] = [(f[0] + b[0]) / 2, Math.max(f[1], b[1])];
  const long = legs && legs !== "noodles" && legs !== "kick" ? 24 : 29;
  return [[x, y - 14], [x + 1, y + long / 2], [x, y + long - 1], [x - 10, y + long]];
}

const MUSTACHE: readonly Pt[] = [[-1, 8], [-8, 7], [-15, 13], [-17, 8, 1], [-18, 16], [-8, 16], [-1, 12], [6, 16], [16, 16], [15, 8, 1], [13, 13], [6, 7]];

const SPOTS: readonly (readonly [number, number, number])[] = [[-9, -5, 3.4], [6, -8, 2.8], [1, 6, 3.6], [13, 5, 2.6]];

/** All the pieces of one blob, in the order they are painted. */
function pieces(id: BlobId): { list: Piece[]; hat: Piece | null; eye: readonly [number, number] | null } {
  const r = recipe(seedOf(id));
  const twist = twistOf(id);
  const body = BODIES[r.body];
  const list: Piece[] = [...body.pieces];
  let hat: Piece | null = null;
  const top = twist === "hat" ? null : r.top;
  if (top) list.push(...placed(TOPS[top], body.top));
  if (twist === "hat") hat = placed(HAT, [body.top[0], body.top[1] + 2, body.top[2] - 10])[0];
  if (r.front) list.push(...placed(FRONTS[r.front], body.front));
  if (r.back) list.push(...placed(BACKS[r.back], body.back, true));
  const [f, b] = body.feet;
  if (r.legs) list.push(...LEGS[r.legs](f, b));
  if (twist === "leg") list.push({ line: extraLeg(f, b, r.legs), w: 6 });
  const mark = twist === "spots" ? "spots" : r.mark;
  const [bx, by] = body.belly;
  if (mark === "creases") for (const c of body.creases) list.push({ ink: c });
  if (mark === "hole") list.push({ dark: round(bx, by, 6.5, 8) });
  if (mark === "spots") for (const [x, y, s] of SPOTS) list.push({ dark: round(bx + x, by + y, s) });
  if (r.arm) list.push(...placed(ARMS[r.arm], [bx, by, 0]));
  const face = twist === "asleep" ? "asleep" : twist === "mustache" ? "mustache" : r.face;
  const [ex, ey] = eyeOf(r);
  if (face === "worried") list.push({ ink: [[ex - 7, ey - 5], [ex - 1, ey - 9], [ex + 3, ey - 13]], w: 3 });
  if (face === "asleep") list.push({ ink: [[ex - 8, ey - 2], [ex, ey + 3.5], [ex + 8, ey - 2]], w: 4 });
  if (face === "mustache") list.push({ dark: MUSTACHE.map((p): Pt => (p[2] ? [ex + p[0], ey + p[1], 1] : [ex + p[0], ey + p[1]])) });
  const asleep = face === "asleep";
  // Everything is drawn looking left, then turned round if this one looks right.
  const side = facing(id) * -1;
  const down = twist === "upside" ? -1 : 1;
  const turn = (p: Pt): Pt => (p[2] ? [p[0] * side, p[1] * down, 1] : [p[0] * side, p[1] * down]);
  const eye = turn([ex, ey]);
  return { list: list.map((p) => mapped(p, turn)), hat: hat && mapped(hat, turn), eye: asleep ? null : [eye[0], eye[1]] };
}

const cache = new Map<BlobId, Drawing>();

export function drawing(id: BlobId): Drawing {
  const known = cache.get(id);
  if (known) return known;
  const { list, hat, eye } = pieces(id);
  const out: Drawing = { base: [], over: [], ink: [], dark: [], hat: null, eye: eye && { x: n(eye[0]), y: n(eye[1]) }, box: { x: 0, y: 0, w: 0, h: 0 } };
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  const grow = (pts: readonly Pt[], closed: boolean, edge: number) => {
    for (const [x, y] of trace(pts, closed)) {
      x0 = Math.min(x0, x - edge);
      y0 = Math.min(y0, y - edge);
      x1 = Math.max(x1, x + edge);
      y1 = Math.max(y1, y + edge);
    }
  };
  for (const p of list) {
    if ("fill" in p) {
      (p.over ? out.over : out.base).push({ d: path(p.fill, true), w: 0 });
      grow(p.fill, true, OUTLINE);
    } else if ("line" in p) {
      (p.over ? out.over : out.base).push({ d: path(p.line, !!p.loop), w: p.w });
      grow(p.line, !!p.loop, OUTLINE + p.w / 2);
    } else if ("ink" in p) out.ink.push({ d: path(p.ink, false), w: p.w ?? 3.2 });
    else {
      out.dark.push(path(p.dark, true));
      grow(p.dark, true, 0);
    }
  }
  if (hat && "dark" in hat) {
    out.hat = path(hat.dark, true);
    grow(hat.dark, true, OUTLINE);
  }
  out.box = { x: n(x0), y: n(y0), w: n(x1 - x0), h: n(y1 - y0) };
  cache.set(id, out);
  return out;
}
