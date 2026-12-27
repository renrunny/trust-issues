/**
 * Where everything goes when there is no TV: the same race and the same tape,
 * framed for a phone that is held upright. Pure arithmetic, like track.ts.
 *
 * The stage is 390 units wide on every phone and as high as there is room for:
 * about 440 on the smallest phone with a clock, 700 on a large one.
 */

import type { PlayerId } from "@/hub/contract";
import { easeInOut, lerp, ramp } from "@/party/time";
import { SHOW, type Course, type Run, type RunnerId, type Trick } from "./engine";
import { direct, OFFER, type Lane, type Shot, type Stage } from "./track";

export const W = 390;

/* ------------------------------------------------------------------ */
/* Who sits where                                                      */
/* ------------------------------------------------------------------ */

export type Way = "left" | "right";

/** Which way to look from my stool to find somebody. Null for myself, for a computer and for whoever has left: nobody sits there. */
export function wayTo(seats: readonly { id: PlayerId; bot: boolean; gone: boolean }[], me: PlayerId, who: PlayerId): Way | null {
  const them = seats.find((s) => s.id === who);
  if (who === me || !them || them.bot || them.gone) return null;
  return seats.findIndex((s) => s.id === who) < seats.findIndex((s) => s.id === me) ? "left" : "right";
}

/**
 * The same things in another order on every phone, and in the same order for as
 * long as `key` stays the same: whoever watches somebody's thumb learns nothing.
 */
export function shuffledFor<T>(list: readonly T[], key: string): T[] {
  let seed = 2166136261;
  for (const c of key) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619);
  const next = () => {
    seed = Math.imul(seed ^ (seed >>> 15), 2246822507);
    seed = Math.imul(seed ^ (seed >>> 13), 3266489909);
    seed ^= seed >>> 16;
    return (seed >>> 0) / 4294967296;
  };
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Rows and columns                                                    */
/* ------------------------------------------------------------------ */

export interface Cell {
  /** The middle of it. */
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Air at both sides of the picture. */
const SIDE = 6;

/** Two next to each other, or three: whichever leaves more room for each of them, if `words` of its height go to what is written below. */
export function columnsFor(n: number, height: number, words: number): number {
  const size = (columns: number) => Math.min((W - 2 * SIDE) / columns, height / Math.ceil(n / columns) - words);
  return size(2) >= size(3) ? 2 : 3;
}

/** `n` places between `top` and `bottom`, in rows of so many. A last row that isn't full stands in the middle. */
export function cells(n: number, top: number, bottom: number, columns: number): Cell[] {
  const rows = Math.ceil(n / columns);
  const w = (W - 2 * SIDE) / columns;
  const h = (bottom - top) / rows;
  return Array.from({ length: n }, (_, i) => {
    const row = Math.floor(i / columns);
    const here = Math.min(columns, n - row * columns);
    return { x: W / 2 + ((i % columns) - (here - 1) / 2) * w, y: top + (row + 0.5) * h, w, h };
  });
}

/* ------------------------------------------------------------------ */
/* The race                                                            */
/* ------------------------------------------------------------------ */

/** Units for one percent of the track. */
export const PER = 13;
/** Where in the picture the middle of a racer is: at the gate, in the lead, with somebody else's glove on the way, and at the line. */
const START = 122;
const LEAD = 252;
const VICTIM = 112;
const LUCKY = 190;
const LINE = 196;
const WINNER = 204;
/** How much closer the camera goes for a trip, and for whoever wins. */
const CLOSER = 0.16;
const CLOSEST = 0.34;
/** What the commentator says ends here. */
const SPOKEN = 74;
/** How high somebody's flag is, as in race.tsx. */
const clothOf = (size: number): number => size * 0.37 + 12;
/** The camera is on its way this long before the glove. */
const EARLY = 0.6;

export interface Ground {
  /** The far edge of the dirt, with the rail on it, and the near one, where the grass begins. */
  far: number;
  near: number;
}

export const raceGround = (h: number): Ground => ({ far: Math.round(162 + 0.2 * (h - 480)), near: h - 92 });

const lean = (y: number, { far, near }: Ground): number => ((far + near) / 2 - y) * 0.3;

/** From the back to the front, over the whole height of the dirt. */
export function phoneLanes(n: number, h: number): Lane[] {
  const ground = raceGround(h);
  const tall = Math.min(1, Math.max(0, (h - 480) / 200));
  const [back, front] = n <= 4 ? [102, 122] : n === 5 ? [92, 112] : [84, 104];
  const grow = 1 + 0.14 * tall;
  const top = ground.far + back * grow * 0.5;
  return Array.from({ length: n }, (_, i) => {
    const y = lerp(top, ground.near - 10, i / (n - 1));
    return { i, y, dx: lean(y, ground), size: lerp(back, front, i / (n - 1)) * grow };
  });
}

export function phoneShot(n: number, h: number): Shot {
  const ground = raceGround(h);
  return { per: PER, lanes: phoneLanes(n, h), lean: (y) => lean(y, ground), hop: 0.44, astray: { y: ground.far - 12, k: 0.72, bow: 30, most: Infinity } };
}

export interface PhoneStage extends Stage {
  ground: Ground;
  leanAt(y: number): number;
  /** 1 most of the time, a little more while somebody is being tripped, and for whoever has won. */
  zoom(t: number): number;
  /** The point in the picture that stays where it is when the camera comes closer. */
  eye(t: number): { x: number; y: number };
}

type What = "x" | "close" | "eyeX" | "eyeY";
const WHATS: readonly What[] = ["x", "close", "eyeX", "eyeY"];
/** So many pictures of the camera's way are worked out before the race; in between it goes straight. */
const FILM = 20;

/**
 * The same race as on the TV, seen from closer by. There is no room for
 * everybody all of the time, so the camera goes where something happens: to
 * the front of the pack, to whoever is about to be tripped, to the rocket, and
 * to the line. It never jumps.
 */
export function directPhone(field: readonly RunnerId[], run: Run, course: Course, h: number): PhoneStage {
  const shot = phoneShot(field.length, h);
  const stage = direct(field, run, course, 2, shot);
  const { times, lanes, along, star } = stage;
  const ground = raceGround(h);
  const rocket = run.rocket && { id: run.rocket.runner, from: times.at(run.rocket.at) - OFFER, to: times.at(run.rocket.at) + 0.9 };

  const [winner] = run.order;
  const middle = { eyeX: W / 2, eyeY: (ground.far + ground.near) / 2 };
  const goal = (t: number): Record<What, number> => {
    const front = Math.max(...field.map((id) => along(id, Math.min(t, times.first))));
    const pack = front - lerp(START, LEAD, easeInOut(ramp(t, SHOW.gate + 0.2, SHOW.gate + 5)));
    const end = 100 * PER - LINE;
    /** Closer to one of them, and their flag still under what the commentator says: for whoever runs at the back the camera looks up a little. */
    const on = (id: RunnerId, close: number, crown = 0) => {
      const { y, size, dx } = lanes[id];
      const feet = Math.min(ground.near - 14, Math.max(y, SPOKEN + (size * (1.1 + crown) + clothOf(size)) * (1 + close)));
      return { x: along(id, t) + dx, close, eyeY: ((1 + close) * y - feet) / close };
    };
    // Once somebody is nearly home, nothing else counts.
    if (t >= times.called + 0.1) {
      const { x, ...how } = on(winner, CLOSEST, 0.4);
      return { x: x - WINNER, eyeX: WINNER, ...how };
    }
    const victim = star(t + EARLY) ?? star(t);
    if (victim && along(victim, t) < 100 * PER) {
      const { x, ...how } = on(victim, CLOSER);
      return t < times.second ? { x: x - VICTIM, eyeX: W * 0.45, ...how } : { x: end, close: 0, ...middle };
    }
    if (rocket && t > rocket.from - EARLY && t < rocket.to) return { x: along(rocket.id, t) + lanes[rocket.id].dx - LUCKY, close: 0, ...middle };
    return { x: Math.min(pack, end), close: 0, ...middle };
  };

  // Twice the average of what is around: that starts and stops as softly as a hand does.
  const frames = Math.ceil(times.end * FILM) + 2;
  let film = Array.from({ length: frames }, (_, i) => goal(i / FILM));
  const reach = Math.round(0.36 * FILM);
  for (let pass = 0; pass < 2; pass++) {
    film = film.map((_, i) => {
      const sum: Record<What, number> = { x: 0, close: 0, eyeX: 0, eyeY: 0 };
      for (let d = -reach; d <= reach; d++) {
        const f = film[Math.min(frames - 1, Math.max(0, i + d))];
        for (const what of WHATS) sum[what] += f[what] / (2 * reach + 1);
      }
      return sum;
    });
  }
  const at = (t: number, what: What): number => {
    const f = Math.min(frames - 1, Math.max(0, t * FILM));
    const i = Math.min(frames - 2, Math.floor(f));
    return lerp(film[i][what], film[i + 1][what], f - i);
  };

  return { ...stage, ground, leanAt: shot.lean, cam: (t) => at(t, "x"), zoom: (t) => 1 + at(t, "close"), eye: (t) => ({ x: at(t, "eyeX"), y: at(t, "eyeY") }), slope: () => 0 };
}

/* ------------------------------------------------------------------ */
/* The tape                                                            */
/* ------------------------------------------------------------------ */

export interface Spot {
  id: PlayerId;
  x: number;
  y: number;
  size: number;
  z: number;
}

/** The picture moved and enlarged, around its upper left corner. */
export interface Frame {
  x: number;
  y: number;
  k: number;
}

export interface TapeStage {
  /** Where the racer and the hedge stand, and how large they are. */
  floor: number;
  far: number;
  size: number;
  victim: number;
  hide: number;
  /** The gang, around the hedge. The first one has a hand on the banana. */
  culprits: Spot[];
  /** Whose racer it was, in front of the picture, and whomever they blamed. */
  owners: Spot[];
  accused: (Spot & { right: boolean })[];
  /** How the picture has to be moved and enlarged (around 0, 0) so that nothing but the gang is in it. */
  close: Frame;
  /** And how for the fall: whoever flies or lies down needs more room than there was. */
  rest: Frame;
}

/** From the middle of a racer to the middle of a hedge, in widths of a racer. */
const AHEAD = 1.35;
/** Half of the sign that somebody holds up when they are pointed at, in widths of whoever holds it. */
const EDGE = 0.54;
/** How much room each trick needs above the ground, in heights of a racer: a banana sends them up. */
const FLIES: Record<Trick, number> = { banana: 1.5, nap: 1.1, wrong: 1.22 };
/** The sign with the names, and what is said over it, end here. */
const headroom = (culprits: number): number => (culprits <= 2 ? 82 + culprits * 54 : culprits === 3 ? 226 : culprits === 4 ? 176 : 84 + Math.ceil(culprits / 2) * 38);

export function tapeStage(clip: { trick: Trick; culprits: readonly PlayerId[]; blames: readonly { by: PlayerId; who: PlayerId }[]; promise: unknown }, owners: readonly PlayerId[], h: number): TapeStage {
  const tall = Math.min(1, Math.max(0, (h - 480) / 160));
  const size = lerp(146, 158, tall);
  // Nobody stands in front if it was nobody's racer, so everything can come a little closer to the lower edge.
  const floor = Math.round(h * (owners.length ? lerp(0.62, 0.6, tall) : 0.69));
  const victim = lerp(82, 86, tall);
  const hide = victim + AHEAD * size;

  // The more there are, the smaller they get, and from four on some look over the others' shoulders.
  const n = clip.culprits.length;
  const front = n <= 3 ? n : Math.ceil(n / 2);
  // As many behind as in front: then they stand in the gaps.
  const aside = n > 3 && n % 2 === 0 ? 0.25 : 0;
  const each = size * (n === 1 ? 1.04 : n === 2 ? 0.9 : n === 3 ? 0.76 : n === 4 ? 0.78 : 0.6);
  const gap = each * (n === 2 || n === 4 ? 0.66 : 0.58);
  const half = ((front - 1) / 2 + aside) * gap + each * 0.42;
  const middle = Math.min(hide, W - 6 - half);
  const culprits = clip.culprits.map((id, i): Spot => {
    const back = i >= front;
    const row = back ? n - front : front;
    return { id, x: middle + ((back ? i - front : i) - (row - 1) / 2 + (back ? aside : -aside)) * gap, y: floor - (back ? each * 0.42 : 0), size: each, z: back ? 9 : 12 - i };
  });

  // As tall as fits between the sign with the names and the bottom edge, and as wide as the phone.
  const top = headroom(n);
  const down = h - lerp(30, 54, tall);
  const high = each * (n > 3 ? 1.5 : 1.1);
  const k = Math.min(2.1, (down - top) / high, (W - 16) / (2 * half));
  const close = { x: W / 2 - middle * k, y: down - floor * k, k };
  // One joke at a time. Somebody innocent is a better one than somebody who was there anyway.
  const blamed = clip.promise ? [] : [...new Set(clip.blames.map((b) => b.who))].sort((a, b) => Number(clip.culprits.includes(a)) - Number(clip.culprits.includes(b))).slice(0, 1);
  const crowd = owners.length;
  const s = Math.min(lerp(138, 196, tall), (W - 20) / ((crowd - 1) * 0.56 + (blamed.length ? 1.06 + 0.4 + EDGE : 0.8)));
  const step = s * 0.56;
  const wide = (crowd - 1) * step + (blamed.length ? s * 1.06 : 0);
  // Under whoever they have come to look at, or in the middle if there are many.
  let x = Math.max(8 + s * 0.4, Math.min(crowd === 1 && !blamed.length ? 96 : W / 2 - wide / 2, W - 8 - s * (blamed.length ? EDGE : 0.4) - wide));
  const foot = h + s * 0.2;
  const own = owners.map((id, i): Spot => ({ id, x: x + i * step, y: foot, size: s, z: 40 + i }));
  x += Math.max(0, crowd - 1) * step + s * 1.06;

  // The fall happens between the sign and the heads in front, however high somebody flies.
  const bottom = Math.max(floor, crowd ? h - s * (blamed.length ? 1 : 0.8) : h - 60);
  const reach = size * FLIES[clip.trick];
  const right = Math.max(...culprits.map((c) => c.x + c.size * 0.62));
  // Feet where they were, and a head on a pillow this far to the left of them.
  const left = victim - size * 1.2;
  const less = Math.min(1, Math.max(0.7, (bottom - top) / reach), clip.trick === "nap" ? (W - 12) / (right - left) : 1);
  const feet = Math.min(bottom, Math.max(floor, top + reach * less));
  const rest = { x: clip.trick === "nap" ? (W - (left + right) * less) / 2 : (W * (1 - less)) / 2, y: feet - floor * less, k: less };

  return { floor, far: Math.round(floor - size * 0.92), size, victim, hide, culprits, owners: own, accused: blamed.map((id) => ({ id, x, y: foot, size: s, z: 40 + crowd, right: clip.culprits.includes(id) })), close, rest };
}
