/**
 * Where everybody and everything is at every moment. Pure arithmetic: Tv.tsx
 * asks for it sixty times a second and moves what is on the page.
 *
 * The place is wider than the TV. While people talk we look at the near bank,
 * with everybody on it, the things to carry on a rock in front of them, and
 * the start of the bridge. For the show we go a few steps to the right (`pan`
 * goes from 1 to 0) until the whole bridge is in the picture. If it holds we go
 * over with everybody, to the far bank; after a snap we come back for whoever
 * is climbing out. x and y are scene units as seen during the show.
 */

import type { PlayerId } from "@/hub/contract";
import { ems } from "@/hub/kit/text";
import { easeBack, easeInOut, easeOut, lerp, ramp } from "@/party/time";
import type { View } from "./rules";

type Show = NonNullable<View["show"]>;

/* ------------------------------------------------------------------ */
/* The place                                                           */
/* ------------------------------------------------------------------ */

/** The grass at both ends of the bridge. */
export const LAND = 344;
/** Where the bridge is tied up. */
export const LEFT = 206;
export const RIGHT = 1050;
export const SPAN = RIGHT - LEFT;
/** The middle of the bridge, and whoever is standing there already. */
export const MIDDLE = 620;
/** How far the near bank is from the bridge, for the camera. */
export const PAN = 520;
/** How far we go with them if it holds, the other way. */
const BEYOND = -0.8;
/** At the end of the evening the camera stands somewhere in between, or further back if there is no bridge left to sit on. */
export const evening = (broken: boolean): number => (broken ? 1.1 : 0.6);
/** The top of the trees at the bottom of the gorge, and of the rock in the foreground. */
export const TREES = 518;
export const LEDGE = 456;
/** The measuring board on the far bank, where everybody on the bridge can see it: 0 is down in the gorge, and there is room for a third more than 100. */
export const GAUGE = { x: 1140, wide: 80, foot: 474, full: 240, most: 1.3 } as const;
/** The middle and the top of the sign that says what the bridge holds. It clears two lines of text above it. */
export const SIGN = { x: 70, y: 132 } as const;

/** Type for the word on the luggage crossing's paper sign, in rem. The longest word decides: the paper is 9.5 rem wide. */
export const noteType = (unit: string): number => Math.min(1.45, 10 / Math.max(...unit.split(" ").map(ems)));

/** How many lines a text breaks into when they may be `wide` ems long. */
export function linesOf(text: string, wide: number): number {
  let lines = 1;
  let x = 0;
  for (const word of text.split(" ").map(ems)) {
    if (x > 0 && x + 0.33 + word > wide) {
      lines++;
      x = 0;
    }
    x += word + (x > 0 ? 0.33 : 0);
  }
  return lines;
}
/** Type for the name under a crate, in rem, with `room` rem to itself. There is only space for two lines above the hub's row of players. */
export const nameType = (name: string, room: number): number => [1.55, 1.5, 1.45].find((size) => linesOf(name, room / size) <= 2 && Math.max(...name.split(" ").map(ems)) * size <= room) ?? 1.4;

/** How deep the bridge hangs in the middle when nobody is on it. */
const EMPTY = 34;
/** How much further it goes for a moment under the heaviest thing. */
const DEEPEST = 46;
/** Every person is worth one notch, whatever they carry, so that nobody can read a weight off the bridge. All together never more than NOTCHES. */
const NOTCH = 25;
const NOTCHES = 92;

/** Height of the planks at x when the bridge hangs `sag` deep. */
export function hang(x: number, sag: number): number {
  const u = Math.min(1, Math.max(0, (x - LEFT) / SPAN));
  return LAND + sag * 4 * u * (1 - u);
}

/**
 * Where a plank is once the ropes have gone and what is left hangs down
 * against the rock. `end` says which bank, `nth` counts from there, `own` is
 * how many are left, `w` how wide they are. The angle is in radians.
 */
export function dangling(end: -1 | 1, nth: number, own: number, w: number, bend: number): Spot & { turn: number } {
  const b = bend * (1 - 0.1 * (own - nth - 1));
  const [c, s] = [Math.cos(b) * w, Math.sin(b) * w];
  return end < 0 ? { x: LEFT + c * nth, y: LAND + s * nth, turn: b } : { x: RIGHT - c * (nth + 1), y: LAND + s * (nth + 1), turn: -b };
}
/** How they hang when they have stopped swinging. */
export const LIMP = 1.5;

/** How deep it hangs before the show. The passenger counts as one. */
export const restSag = (passenger: boolean): number => EMPTY + (passenger ? NOTCH : 0);

/* ------------------------------------------------------------------ */
/* Who stands where                                                    */
/* ------------------------------------------------------------------ */

export interface Spot {
  x: number;
  y: number;
}

/** On the near bank, while people talk: one row, or two when it gets crowded. */
export function homes(n: number): { size: number; at: Spot[] } {
  const row = (count: number, from: number, to: number, y: number): Spot[] => Array.from({ length: count }, (_, i) => ({ x: (count === 1 ? (from + to) / 2 : from + ((to - from) * i) / (count - 1)) - PAN, y }));
  if (n <= 3) return { size: 164, at: row(n, 84, 400, LAND + 8) };
  if (n <= 5) return { size: n === 4 ? 152 : 126, at: row(n, 48, 430, LAND + 8) };
  // Everybody in the far row looks out between two people in the near one.
  const back = Math.floor(n / 2);
  const half = 400 / (n - 1);
  return { size: n <= 6 ? 128 : 106, at: [...row(back, 42 + half, 442 - (n % 2 ? half : 0), LAND - 26), ...row(n - back, 42, 442 - (n % 2 ? 0 : half), LAND + 16)] };
}

/** On the bridge, in the order they step on: the first one goes furthest. */
function slots(n: number, passenger: boolean): { x: number[]; size: number } {
  const crowd = n > 6;
  // Not too close to the posts: the bridge is high there, and what they hold up would touch the line at the top.
  const far = crowd ? 996 : passenger ? 952 : 934;
  const near = crowd ? 288 : passenger ? 334 : 350;
  const line = (count: number, from: number, to: number) => Array.from({ length: count }, (_, i) => (count === 1 ? (from + to) / 2 : from + ((to - from) * i) / (count - 1)));
  let x: number[];
  if (passenger) {
    const gap = crowd ? 84 : 128;
    const right = Math.ceil(n / 2);
    x = n === 1 ? [820] : n === 2 ? [820, 420] : [...line(right, far, MIDDLE + gap), ...line(n - right, MIDDLE - gap, near)];
  } else x = n === 1 ? [MIDDLE] : n === 2 ? [770, 470] : n === 3 ? [860, MIDDLE, 380] : line(n, far, near);
  const gaps = x.slice(1).map((b, i) => x[i] - b);
  return { x, size: Math.min(146, Math.max(88, 1.2 * Math.min(200, ...gaps))) };
}

/** What somebody's number is written on: where its middle is at the moments that count (null before it hangs there), and its size. */
export interface Label {
  x: number;
  y: readonly (number | null)[];
  wide: number;
  high: number;
}

/** This much of a label is edge. There is nothing on it that anybody has to read. */
const EDGE = 10;

/**
 * In a crowd a long number is wider than whoever carries it, and would cover
 * the first digit of the next one. So some hang higher: this is how much, for
 * everybody from right to left. Of all the ways to clear them it takes the one
 * that moves them least. Simply taking turns wouldn't do, because near the
 * posts the bridge is so steep that the next one is higher or lower anyway.
 */
export function lifts(labels: readonly Label[]): number[] {
  const steps = Array.from({ length: 25 }, (_, k) => k * 5);
  /** For every height the last one could have: the best way to hang all of them up to there. */
  let ways = steps.map((up) => ({ cost: up ** 2, ups: [up] }));
  for (let i = 1; i < labels.length; i++) {
    const [a, b] = [labels[i - 1], labels[i]];
    const beside = a.x - b.x >= (a.wide + b.wide) / 2 - EDGE;
    const clear = (upA: number, upB: number) =>
      beside ||
      a.y.every((ya, t) => {
        const yb = b.y[t];
        return ya === null || yb === null || Math.abs(ya - upA - (yb - upB)) >= (a.high + b.high) / 2;
      });
    ways = steps.map((up) => {
      // If nothing helps, anything will do, but at a price.
      const best = ways.filter((w) => clear(w.ups[i - 1], up)).reduce((x, y) => (y.cost < x.cost ? y : x), { cost: ways[0].cost + 1e6, ups: ways[0].ups });
      return { cost: best.cost + up ** 2, ups: [...best.ups, up] };
    });
  }
  return ways.reduce((x, y) => (y.cost < x.cost ? y : x)).ups.slice(0, labels.length);
}

/* ------------------------------------------------------------------ */
/* The camera                                                          */
/* ------------------------------------------------------------------ */

/** Calm mode after it held: this long after the verdict everybody is on the other side. */
export const OVER = 0.6;
/** And after a snap: this long until the bridge and everybody on it have faded away. */
export const FADE = 0.35;

/** When the show turns to the things nobody carried. */
export const turnTo = (show: Show): number => show.times.left[0] ?? show.times.fact ?? show.times.end - 3;

const AWAY_BY = 0.85;

/** Where to look, if nothing came in between: see look() in scene.ts. */
export function gaze(view: Pick<View, "phase" | "from" | "kind" | "show">, t: number, calm: boolean): { pan: number; ledge: number } {
  if (view.phase === "over") return { pan: evening(!!view.show?.trip.snapped), ledge: 0 };
  if (view.phase === "pack" || (view.phase === "lock" && view.from === "pack")) return { pan: 1, ledge: 0 };
  if (view.phase !== "show" || !view.show) return { pan: 1, ledge: 1 };
  const { trip, left } = view.show;
  const back = turnTo(view.show);
  // On the luggage crossing the rock comes up with everybody's suitcase on it, carried or not. And a wet cow has to stand somewhere.
  const rock = left.length > 0 || view.kind === "luggage" || wetCows(trip) > 0;
  const away = calm ? 0 : 1 - easeInOut(ramp(t, 0, AWAY_BY));
  if (!trip.walk.length) return { pan: away, ledge: away };
  const home = calm ? (t >= back ? 1 : 0) : easeInOut(ramp(t, back - 0.85, back));
  const V = view.show.times.verdict;
  const over = calm ? (t >= V + OVER ? 1 : 0) : easeInOut(ramp(t, V + 0.42, V + 1.3));
  return { pan: away + (trip.snapped ? home : BEYOND * over), ledge: (calm ? 0 : 1 - easeInOut(ramp(t, 0, 0.7))) + (rock ? home : 0) };
}

/* ------------------------------------------------------------------ */
/* The show                                                            */
/* ------------------------------------------------------------------ */

export interface Pose extends Spot {
  /** Degrees, around the feet. */
  turn: number;
  /** Their legs go. */
  walk: boolean;
  /** Not in the picture. */
  out: boolean;
}

export interface Thing extends Spot {
  turn: number;
  scale: number;
  out: boolean;
}

export const isCow = (what: string | null | undefined): boolean => what === "cow" || what === "g-cow";

/** How many of her end up in the river. Whoever has the umbrella keeps theirs dry. */
export const wetCows = (trip: Show["trip"]): number => (trip.snapped ? trip.walk.filter((w) => isCow(w.what) && w.id !== trip.saved).length : 0);

/**
 * After the verdict: the ropes go one after the other, everybody hangs in the
 * air long enough to be looked at, and then they don't. `last` is for whatever
 * is to blame, and any cow: that stays up there until the line has said whose
 * it was.
 */
export const SNAP = { ropes: 4, rope: 0.12, open: 1.1, drop: 1.05, each: 0.05, last: 2.1, fall: 0.56, fold: 0.2, let: 0.75 } as const;
/** The end of the umbrella, counted from when the camera is back: feet on the grass, umbrella shut, and then they put the crate down and cheer. */
export const LANDING = { feet: 0.35, cheer: 0.4 } as const;
/** After it held: one big jump, all together, then a walk to the other side, and down with the crates. */
export const HELD = { up: 0.04, land: 0.5, set: 0.52, walk: 0.95, down: 1.6, high: 70 } as const;
/** The measuring board has done its job by now, and sinks behind the trees. */
const SINK = { from: 0.5, to: 0.85, by: 392 } as const;
/** The camera takes this long to turn the page to the next crossing. */
export const SEAM = 0.25;

const GRAVITY = 2300;
/** Whoever was on the bridge first waits here afterwards, between the people and the sign. The cow is longer than a crate, and her head is on this side. */
const DRY = 30;
const DRY_COW = 100;
/** Out of the picture on the left, and the last spot on firm ground. */
const AWAY = -110;
const GATE = LEFT + 44;
const LEAD = 0.72;
/** The last one comes in, stops at the post with everybody watching, and only then steps on. */
export const LAST = { lead: 1.7, stop: 1.25, go: 0.5, x: LEFT + 20 } as const;
/** Whoever is across stands on the grass from here to there, crate included. */
const FAR = { from: 1120, to: 1632, gone: 1790 } as const;
/** Crates that don't sit on a head are carried a little smaller. */
const LOW = 0.74;

/** One person on the measuring board, in shares of what the bridge can hold. */
export interface Block {
  /** Null for whatever was on the bridge already. */
  id: PlayerId | null;
  from: number;
  to: number;
}

/** Nobody can see a hair's breadth from the couch, so the board makes it a finger's. */
const plain = (share: number): number => (share <= 1 ? Math.min(share, 0.965) : Math.max(share, 1.06));

export interface Stage {
  show: Show;
  size: number;
  /** walk[i] stands here on the bridge. */
  x: number[];
  /** Height of the planks at x. */
  deck(x: number, t: number, idle: number): number;
  person(id: PlayerId, t: number, idle: number): Pose;
  /** What walk[i] carries. */
  thing(i: number, t: number, idle: number): Thing;
  passenger(t: number, idle: number): Thing;
  /** Whoever takes the long way round: a tiny figure on the other side of the gorge. */
  distant(id: PlayerId, t: number): Pose;
  /** The hand that holds the umbrella, and how far it is open. Null if there is none in the picture. */
  umbrella(t: number, idle: number): (Spot & { open: number; turn: number }) | null;
  /** Who hangs on to the umbrella, from left to right, and how far apart. */
  under: PlayerId[];
  bunch: number;
  /** The far row, if there are two on the other side. */
  behind(id: PlayerId): boolean;
  blocks: Block[];
  /** The blocks before the one that decides it land at these times. */
  lands: number[];
  /** And that one starts to grow here, to be done at the verdict. */
  rises: number;
  /** 0 to 1 and beyond: how much of the load the measuring board shows. */
  load(t: number): number;
  /** How far the measuring board has sunk. */
  sunk(t: number): number;
  /** When walk[i] and what they carry reach the bottom. Null if they never do. */
  splash: { person: number | null; thing: number | null }[];
  /** Somebody is back on the near bank from here on. */
  back: number;
}

/** `heads` is how high everybody's crown is, in figure widths. */
export function direct(show: Show, seats: readonly PlayerId[], passenger: string | null, heads: Readonly<Record<PlayerId, number>>, calm: boolean): Stage {
  const { trip, times } = show;
  const { walk, snapped, saved } = trip;
  const n = walk.length;
  const last = n - 1;
  const { x, size } = slots(n, passenger !== null);
  const V = times.verdict;
  const back = turnTo(show);
  const rest = homes(seats.length);
  const home = (id: PlayerId): Spot => rest.at[seats.indexOf(id)] ?? rest.at[0];
  const index: Record<PlayerId, number | undefined> = Object.fromEntries(walk.map((w, i) => [w.id, i]));
  const far = seats.filter((id) => index[id] === undefined);
  const notch = Math.min(NOTCH, NOTCHES / Math.max(1, n + (passenger ? 1 : 0)));
  const dips = walk.map((w) => DEEPEST * Math.min(1, w.weight / trip.limit / 0.6) ** 1.1);
  const lingers = walk.map((w) => trip.blamed.includes(w.id) || isCow(w.what));

  /** On the grass over there, from left to right: the last one stands at the post. Whoever walked round comes from the other side. Six and more stand in two rows. */
  const across = (() => {
    const all = [...walk.map((w) => w.id).reverse(), ...far];
    const two = all.length > 5;
    const gap = Math.min(two ? size * 0.62 : 125, (FAR.to - 0.74 * size - FAR.from) / Math.max(1, all.length - 1));
    return Object.fromEntries(all.map((id, k) => [id, { x: FAR.from + k * gap, y: LAND + (!two ? 8 : k % 2 ? -26 : 20), behind: two && k % 2 === 1 }]));
  })();

  /** After the snap nothing moves the ropes any more: this is the last moment that counts for them. */
  const hold = snapped ? V - 0.001 : Infinity;

  const sag = (time: number, idle: number): number => {
    const t = Math.min(time, hold);
    const none = restSag(passenger !== null);
    let s = none;
    walk.forEach((_, i) => {
      const since = t - times.on[i];
      if (since < -0.05) return;
      s += notch * (calm ? 1 : easeBack(ramp(since, -0.05, 0.3)));
      if (!calm && since > 0) s += dips[i] * (since < 0.17 ? easeOut(since / 0.17) : Math.exp(-3 * (since - 0.17)) * Math.cos(8 * (since - 0.17)));
    });
    // Everybody jumps, and then nobody is on it any more.
    if (n && t > V) s -= (s - none) * (calm ? 1 : easeBack(ramp(t, V, V + 0.3)) * 0.4 + 0.6 * easeInOut(ramp(t, V + 0.6, V + 1.5)));
    return s + (calm || time > hold ? 0 : Math.sin(idle * 1.3) * 1.6 * (times.hush === null ? 1 : 1 - ramp(t, times.hush, times.hush + 0.15) + ramp(t, times.on[last] ?? 0, (times.on[last] ?? 0) + 0.5)));
  };

  const deck: Stage["deck"] = (at, time, idle) => {
    const t = Math.min(time, hold);
    const u = Math.min(1, Math.max(0, (at - LEFT) / SPAN));
    let y = hang(at, sag(time, idle));
    // Every step sends a wave down the planks.
    if (!calm)
      walk.forEach((_, i) => {
        const s = t - times.on[i];
        if (s > 0 && s < 2.4) y += (2 + dips[i] * 0.26) * Math.exp(-2 * s) * Math.sin((s * 1.7 - u * 1.8) * 2 * Math.PI) * 4 * u * (1 - u);
      });
    return y;
  };

  /** When the bridge goes, everybody stays exactly where they were. For the moment. */
  const hung = x.map((at) => deck(at, V, 0));
  const under = (saved ? [saved] : [...trip.tied]).sort((a, b) => x[index[a]!] - x[index[b]!]);
  const bunch = Math.min(size * 0.6, 400 / Math.max(1, under.length));
  const middle = calm ? MIDDLE : under.length ? Math.min(RIGHT - 96 - ((under.length - 1) * bunch) / 2, under.reduce((sum, id) => sum + x[index[id]!], 0) / under.length) : 0;
  /** Under the umbrella everybody's feet are at least this low, or the top of it gets in the way of what the TV says. */
  const low = LAND + (saved ? 64 : 92);
  const nth = (id: PlayerId) => under.indexOf(id) - (under.length - 1) / 2;
  const fallsAt = (i: number) => V + SNAP.drop + SNAP.each * (last - i);
  const thingFallsAt = (i: number) => (lingers[i] ? V + SNAP.last + 0.06 * (last - i) : fallsAt(i) + 0.06);
  const fall = (since: number) => 0.5 * GRAVITY * since * since;

  /** The feet of whoever hangs on the umbrella, before they are spread out under it. */
  const float = (t: number, idle: number): Spot & { turn: number } => {
    const y0 = under.length ? Math.min(...under.map((id) => hung[index[id]!])) : 0;
    const up = 8 * easeOut(ramp(t, V + SNAP.open, V + SNAP.open + 0.45));
    const bob = calm ? 0 : Math.sin(idle * 2) * 4;
    const turn = calm ? 0 : Math.sin(idle * 1.6) * 3.4 * ramp(t, V + 1.3, V + 1.8);
    const y = lerp(y0 - up, Math.max(y0 - up, low), easeInOut(ramp(t, V + SNAP.open, V + 2)));
    if (!saved) {
      const down = t - times.pay - SNAP.let;
      return { x: middle, y: y + bob + (down > 0 ? fall(down) : 0), turn };
    }
    // Very slowly to where the camera waits, and home together with it.
    const land = back + LANDING.feet;
    const to = home(saved);
    const drift = lerp(x[index[saved]!], 330, easeInOut(ramp(t, V + 1.3, back - 0.6)));
    const k = easeInOut(ramp(t, back - 0.85, land));
    return { x: lerp(drift, to.x, k), y: lerp(y, to.y, k) + bob * (1 - k), turn: turn * (1 - k) };
  };

  /** Up the rocks and onto the grass, one after the other. */
  const climb = (id: PlayerId, t: number): Pose => {
    const at = home(id);
    const from = back - 0.1 + 0.11 * seats.indexOf(id);
    const k = calm ? 1 : easeOut(ramp(t, from, from + 0.55));
    return { x: at.x, y: at.y + 240 * (1 - k) - 14 * Math.sin(ramp(t, from + 0.4, from + 0.65) * Math.PI), turn: 0, walk: k < 1, out: t < (calm ? back : from) };
  };

  /** Off to the right, whoever is nearest the edge first. */
  const leaves = times.end - 0.6;

  const person: Stage["person"] = (id, t, idle) => {
    const i = index[id];
    const flat = (at: number, walks = false): Pose => ({ x: at, y: deck(at, t, idle) - (walks ? Math.abs(Math.sin(idle * 13)) * 5 : 0), turn: 0, walk: walks, out: false });
    const nowhere: Pose = { x: AWAY, y: LAND, turn: 0, walk: false, out: true };
    /** On the grass on the other side, and then off to wherever they were going. */
    const there = (jumps = 0): Pose => {
      const at = across[id];
      const start = leaves + (FAR.to - at.x) / 2600;
      const k = calm ? 0 : ramp(t, start, start + 0.55);
      return { x: at.x + (FAR.gone - at.x) * k * k, y: at.y - (k > 0 ? Math.abs(Math.sin(idle * 13)) * 5 : jumps), turn: 0, walk: k > 0, out: k >= 1 };
    };
    if (i === undefined) {
      // The long way round. They turn up on the other side, late.
      const from = times.pay + 0.4;
      if (!n || snapped || t < from) return nowhere;
      const k = calm ? 1 : easeOut(ramp(t, from, from + 1.2));
      const p = there();
      return k < 1 ? { ...p, x: lerp(FAR.gone, p.x, k), y: p.y - Math.abs(Math.sin(idle * 13)) * 5, walk: k < 0.97 } : p;
    }
    const on = times.on[i];
    const slowly = i === last && n > 1;
    const from = on - (slowly ? LAST.lead : LEAD);
    if (calm) {
      if (t < on - (slowly ? LAST.stop : 0.3)) return nowhere;
      if (t < V) return flat(x[i]);
      if (!snapped) return t < V + OVER ? flat(x[i]) : there();
      // They fade away with the bridge, and whoever has the umbrella comes back under it.
      if (t < V + FADE) return { ...flat(x[i]), out: true };
      if (under.includes(id) && (saved || t < times.pay + SNAP.let)) {
        const f = t < back ? { x: middle, y: low } : home(id);
        return { x: f.x + nth(id) * bunch, y: f.y, turn: 0, walk: false, out: false };
      }
      return t < back ? { ...flat(x[i]), out: true } : climb(id, t);
    }
    if (t < from) return nowhere;
    if (t < on) {
      // The first one may set off while the camera is still on its way.
      const start = AWAY - PAN * (1 - easeInOut(ramp(from, 0, AWAY_BY)));
      if (!slowly) return flat(lerp(start, GATE, ramp(t, from, on)), true);
      const moves = t < on - LAST.stop || t > on - LAST.go;
      return flat(t < on - LAST.go ? lerp(start, LAST.x, easeOut(ramp(t, from, on - LAST.stop))) : lerp(LAST.x, GATE, easeInOut(ramp(t, on - LAST.go, on))), moves);
    }
    const walks = Math.min(0.95, Math.max(0.2, (x[i] - GATE) / 800));
    const go = on + 0.2;
    if (t < V) {
      const k = ramp(t, go, go + walks);
      const p = flat(lerp(GATE, x[i], easeInOut(k)), k > 0.02 && k < 0.98);
      // The heavier the next one, the higher everybody else hops.
      for (let j = i + 1; j < n; j++) p.y -= dips[j] * 0.75 * Math.sin(ramp(t, times.on[j] + 0.1, times.on[j] + 0.46) * Math.PI);
      return p;
    }
    if (!snapped) {
      const set = V + HELD.set + 0.04 * i;
      if (t < set) return { ...flat(x[i]), y: deck(x[i], t, idle) - HELD.high * Math.sin(ramp(t, V + HELD.up, V + HELD.land) * Math.PI) };
      const k = ramp(t, set, set + HELD.walk);
      if (k >= 1) return there(t > V + HELD.down + 0.3 ? Math.abs(Math.sin((idle + i * 0.23) * 4.4)) * 13 : 0);
      const to = across[id];
      const at = lerp(x[i], to.x, easeInOut(k));
      // Off the last plank and onto the grass.
      const p = flat(at, k < 0.96);
      return { ...p, y: p.y + (to.y - LAND) * ramp(at, RIGHT - 20, RIGHT + 60) };
    }
    if (under.includes(id) && (saved || t < times.pay + SNAP.let + SNAP.fall)) {
      const f = float(t, idle);
      const k = easeInOut(ramp(t, V + SNAP.open - 0.1, V + SNAP.open + 0.25));
      return { x: lerp(x[i], f.x + nth(id) * bunch, k), y: k === 0 ? hung[i] : f.y, turn: f.turn, walk: false, out: false };
    }
    const since = t - fallsAt(i);
    if (since < 0) return { x: x[i], y: hung[i], turn: 0, walk: false, out: false };
    if (since < SNAP.fall && !under.includes(id)) return { x: x[i], y: hung[i] + fall(since), turn: (i % 2 ? -1 : 1) * 30 * since, walk: false, out: false };
    return climb(id, t);
  };

  /** On their head. She hangs a bit lower, with a leg on either side. */
  const onHead = (p: Pose, id: PlayerId, what: string): Thing => {
    const lean = (p.turn * Math.PI) / 180;
    const high = size * (heads[id] - (isCow(what) ? 0.24 : 0.03));
    return { x: p.x + Math.sin(lean) * high, y: p.y - Math.cos(lean) * high, turn: p.turn, scale: 1, out: p.out };
  };

  const thing: Stage["thing"] = (i, t, idle) => {
    const { id, what } = walk[i];
    if (!snapped) {
      const p = person(id, t, idle);
      const head = onHead(p, id, what);
      // Phew. It stands on the grass beside them now.
      const k = calm ? (t >= V + OVER ? 1 : 0) : easeInOut(ramp(t, V + HELD.down, V + HELD.down + 0.3));
      if (!k) return head;
      const at = across[id];
      return { ...head, x: lerp(head.x, p.x + size * 0.42, k), y: lerp(head.y, at.y + (at.behind ? 3 : 9), k) - 20 * Math.sin(k * Math.PI), scale: lerp(1, isCow(what) ? 0.62 : LOW, k) };
    }
    if (t < V) return onHead(person(id, t, idle), id, what);
    const still = onHead({ x: x[i], y: hung[i], turn: 0, walk: false, out: false }, id, what);
    if (saved === id) {
      // One hand for the umbrella, one arm for this.
      const k = calm ? (t >= V + FADE ? 1 : 0) : easeInOut(ramp(t, V + SNAP.open - 0.1, V + SNAP.open + 0.3));
      const q = person(id, t, idle);
      const now = onHead(q, id, what);
      // And down beside them, once there is grass again. In a crowd that is in front of the near row, and at the edge of the picture on the other side.
      const down = calm ? (t >= back ? 1 : 0) : easeInOut(ramp(t, back + LANDING.cheer, back + LANDING.cheer + 0.25));
      const side = home(id).x < 90 - PAN ? 0.42 : -0.42;
      const grass = LAND + (seats.length > 5 ? 25 : 15);
      return { x: lerp(now.x, q.x + size * lerp(-0.36, side, down), k), y: lerp(now.y, lerp(q.y - size * (isCow(what) ? 0 : 0.1), grass, down), k), turn: q.turn, scale: lerp(1, isCow(what) ? 0.62 : LOW, k), out: q.out };
    }
    if (calm) return { ...still, out: t >= V + (lingers[i] ? SNAP.last : 0) };
    const at = thingFallsAt(i);
    const since = t - at;
    const cow = isCow(what);
    // A crate in the air tips a little before it goes. A cow in the air does nothing about it.
    const tip = cow || !lingers[i] ? 0 : 6 * Math.sin(ramp(t, V + 1.2, at) * 10) * ramp(t, V + 1.2, at);
    if (since < 0) return { ...still, turn: tip };
    return { ...still, y: still.y + fall(since), turn: cow ? 0 : tip + (i % 2 ? 1 : -1) * 150 * since * since, out: since > 0.8 };
  };

  const passengerAt: Stage["passenger"] = (t, idle) => {
    const y = deck(MIDDLE, t, idle);
    const on: Thing = { x: MIDDLE, y, turn: 0, scale: 1, out: false };
    if (!snapped || t < V) return on;
    // Dry, and with the same face.
    if (t >= back - 0.75) return { ...on, x: isCow(passenger) ? DRY_COW : DRY, y: LAND + 30 };
    if (calm) return { ...on, out: t >= V + (isCow(passenger) ? SNAP.last : 0) };
    const since = t - (isCow(passenger) ? V + SNAP.last : V + SNAP.drop + 0.24);
    return since < 0 ? on : { ...on, y: y + fall(since), out: since > 0.8 };
  };

  const distant: Stage["distant"] = (id, t) => {
    const k = far.indexOf(id);
    const start = 0.5 + k * (n ? 0.35 : Math.min(0.3, 1.6 / Math.max(1, far.length)));
    const until = n ? times.pay - 0.3 : times.end + 2.4;
    const way = ramp(t, start, until + k * 0.2);
    return { x: lerp(150, 1090, way), y: 0, turn: 0, walk: !calm, out: k < 0 || way <= 0 || way >= 1 || (snapped && t > back - 0.6) };
  };

  const umbrella: Stage["umbrella"] = (t, idle) => {
    if (!snapped || !under.length || t < V + (calm ? FADE : SNAP.open)) return null;
    if (!saved && t > times.pay + SNAP.let + (calm ? 0 : SNAP.fall)) return null;
    const away = saved ? back + LANDING.feet - 0.12 : times.pay + SNAP.fold;
    const fold = calm ? 0 : ramp(t, away, away + 0.12);
    if (saved && (calm ? t >= back : fold >= 1)) return null;
    const p = calm ? { x: middle, y: low, turn: 0 } : float(t, idle);
    return { ...p, open: Math.max(0.16, calm ? 1 : easeBack(ramp(t, V + SNAP.open, V + SNAP.open + 0.22)) * (1 - fold)) };
  };

  /** The blocks on the board, in the order in which they step on. The one that decides it is the first that is too much, or the last. */
  const blocks = (() => {
    let sum = 0;
    return [...(trip.already ? [{ id: null, weight: trip.already }] : []), ...walk].map((p): Block => {
      const from = sum ? plain(sum / trip.limit) : 0;
      sum += p.weight;
      return { id: p.id, from, to: plain(sum / trip.limit) };
    });
  })();
  const early = n ? (trip.already ? 1 : 0) + (trip.over ?? last) : 0;
  const pace = Math.min(0.3, 0.9 / Math.max(1, early));
  const lands = blocks.slice(0, early).map((_, j) => times.climb + 0.9 - pace * (early - 1 - j));
  const rises = early ? V - 0.95 : times.climb + 0.35;
  const load: Stage["load"] = (t) => {
    if (!n || t < times.climb) return 0;
    if (calm) return GAUGE.most;
    const one = blocks[early];
    if (t < rises) return lands.reduce((h, at, j) => Math.max(h, t < at - 0.12 ? 0 : lerp(blocks[j].from, blocks[j].to, easeOut(ramp(t, at - 0.12, at)))), 0);
    // Slowly, always at one speed, and nobody knows where it stops.
    if (t < V) return lerp(one.from, snapped ? 1 : one.to, ramp(t, rises, V));
    return snapped ? lerp(1, blocks[blocks.length - 1].to, easeOut(ramp(t, V, V + 0.35))) : one.to;
  };
  const sunk: Stage["sunk"] = (t) => (snapped || !n ? 0 : SINK.by * (calm ? (t >= V + OVER ? 1 : 0) : ramp(t, V + SINK.from, V + SINK.to) ** 2));

  const splash: Stage["splash"] = walk.map((w, i) => {
    if (!snapped || calm) return { person: null, thing: null };
    const dry = under.includes(w.id);
    return { person: dry ? null : fallsAt(i) + 0.42, thing: saved === w.id ? null : thingFallsAt(i) + 0.52 };
  });

  return { show, size, x, deck, person, thing, passenger: passengerAt, distant, umbrella, under, bunch, behind: (id) => across[id]?.behind ?? false, blocks, lands, rises, load, sunk, splash, back };
}
