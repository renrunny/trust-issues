/**
 * Where everybody stands and when things happen. Pure arithmetic in scene
 * units (1216 x 528): Tv.tsx asks, and moves what is on the page.
 *
 * The room never changes: door, bench, stand, and the board on the right. The
 * jury is the hub's row of players below the scene, so that is where people
 * hop up from and where they go back to.
 */

import type { PlayerId } from "@/hub/contract";
import { ems, sentences } from "@/hub/kit";
import { easeInOut, easeOut, lerp, ramp } from "@/party/time";
import { stampTimes, verdictTimes, type Case, type Ruling, type Verdict } from "./engine";
import type { View } from "./rules";

export interface Spot {
  /** The middle of their feet. */
  x: number;
  y: number;
  /** Width of the figure. */
  size: number;
}

/** What is going on. "lock" is the moment before it, with hands off. */
export const momentOf = (view: View): Exclude<View["phase"], "lock"> => (view.phase === "lock" ? view.from : view.phase);

/* ------------------------------------------------------------------ */
/* The room                                                            */
/* ------------------------------------------------------------------ */

/** Where the paint changes from wall to panelling to floor to the jury's rail. */
export const LEVEL = { panel: 326, floor: 432, rail: 528 } as const;
/** The bench hides everything of the judge below `top`. */
export const BENCH = { x: 226, top: 296, w: 244 } as const;
export const DOOR = { x: 38, y: 428, w: 108, h: 252 } as const;
/** The big clock during a run, and the same clock on the wall behind the judge. */
export const CLOCK = { x: 604, y: 152, r: 122, wall: { x: 342, y: 172, r: 26 } } as const;
export const WINDOW = { x: 1062, y: 44, w: 126, h: 230 } as const;
/** Everybody is drawn at this size and only ever scaled down, so nobody gets blurred. */
export const FULL = 250;

/** The hub's row of players, which is our jury: the middle of somebody's face there. */
export function seatAt(i: number, n: number): { x: number; y: number } {
  const cols = n > 8 ? Math.ceil(n / 2) : n;
  const wide = Math.min(294.4, 1216 / cols - 8);
  const type = (n > 8 ? 1.15 : n <= 4 ? 1.7 : n <= 6 ? 1.5 : 1.3) * 16;
  const mid = 608 + ((i % cols) - (cols - 1) / 2) * (wide + 8);
  const low = n > 8 && i >= cols;
  return { x: mid - wide / 2 + 1.2 * type, y: 578 + (n > 8 ? (low ? 22 : -22) : 0) };
}

/** How everybody comes in: out of the door, down to the front, and past the bench. From there straight to their place. */
const WAY_IN = [
  { x: DOOR.x, y: 442 },
  { x: 90, y: LEVEL.rail - 6 },
  { x: 360, y: LEVEL.rail - 6 },
] as const;

/** Where somebody is who has done `k` of the way from the door to their place. */
export function wayIn(to: { x: number; y: number }, k: number): { x: number; y: number } {
  const stops = [...WAY_IN, to];
  const legs = stops.slice(1).map((p, i) => Math.hypot(p.x - stops[i].x, p.y - stops[i].y));
  let left = k * legs.reduce((a, b) => a + b, 0);
  for (let i = 0; i < legs.length; i++) {
    if (left <= legs[i]) return { x: lerp(stops[i].x, stops[i + 1].x, left / legs[i]), y: lerp(stops[i].y, stops[i + 1].y, left / legs[i]) };
    left -= legs[i];
  }
  return { x: to.x, y: to.y };
}

/** Rows of people, the first row at the back. */
function rows(n: number, perRow: number, at: (row: number, rows: number) => { from: number; to: number; y: number }, widest: number, k: number): Spot[] {
  const count = Math.ceil(n / perRow);
  const out: Spot[] = [];
  for (let r = 0; r < count; r++) {
    const inRow = r === 0 ? n - perRow * (count - 1) : perRow;
    const { from, to, y } = at(r, count);
    const gap = Math.min(widest, (to - from) / perRow);
    for (let i = 0; i < inRow; i++) out.push({ x: (from + to) / 2 + (i - (inRow - 1) / 2) * gap, y, size: gap * k });
  }
  return out;
}

/** Where everybody waits who is back from the run, by their place at the table: whoever is missing leaves a gap. */
export function backSpots(people: number): Spot[] {
  const two = people > 5;
  const per = two ? Math.ceil(people / 2) : Math.max(3, people);
  const gap = 440 / per;
  return Array.from({ length: people }, (_, i) => {
    const back = two && i < per;
    return { x: 768 + gap * ((i % per) + (back || !two ? 0.5 : 0.62)), y: two ? (back ? 416 : 510) : 506, size: Math.min(184, gap * (two ? 1.32 : 1.45)) };
  });
}

/** The line-up at the start: everything that was brought, and a gap for whoever is still out there. */
export function lineSpots(n: number): Spot[] {
  if (n <= 5) return rows(n, Math.max(1, n), () => ({ from: 366, to: 1206, y: 500 }), 196, 1.12);
  // The back row looks out between the shoulders of the front row.
  const per = Math.ceil(n / 2);
  const gap = Math.min(158, 834 / (per + 0.5));
  const from = 789 - (gap * (per - 0.5)) / 2;
  return Array.from({ length: n }, (_, i) => ({ x: from + gap * ((i % per) + (i < per ? 0 : 0.5)), y: i < per ? 424 : 514, size: gap * 1.08 }));
}

/** On the stand: one person, or two who are smaller. With `one` of two in the light, the other one stands back a little. */
export function standSpots(n: number, one: number | null = null): Spot[] {
  if (n <= 1) return [{ x: 482, y: 456, size: FULL }];
  return [398, 512].map((x, i) => ({ x, y: 456, size: one === null ? 164 : i === one ? 176 : 140 }));
}

export interface Desk {
  /** Who stands behind it. */
  spot: Spot;
  /** The sheet of paper in front of them. */
  x: number;
  top: number;
  w: number;
  h: number;
  /** Many exhibits: everything is smaller and nothing gets lifted. */
  small: boolean;
}

/** The vote: everybody behind their lump, and a sheet with the letter and the order in front. */
export function desks(n: number): Desk[] {
  if (n <= 5) {
    const gap = Math.min(232, 856 / n);
    return Array.from({ length: n }, (_, i) => {
      const x = 782 + (i - (n - 1) / 2) * gap;
      return { spot: { x, y: 364, size: Math.min(206, gap * 1.16) }, x, top: 340, w: gap - (n > 4 ? 8 : 12), h: 184, small: false };
    });
  }
  const per = Math.ceil(n / 2);
  const gap = Math.min(214, 856 / per);
  return Array.from({ length: n }, (_, i) => {
    const row = i < per ? 0 : 1;
    const inRow = row ? n - per : per;
    const x = 782 + ((i % per) - (inRow - 1) / 2) * gap;
    const top = row ? 374 : 108;
    return { spot: { x, y: top + 16, size: 124 }, x, top, w: gap - 8, h: 152, small: true };
  });
}

/** Where the tokens land: on the upper edge of a sheet, or inside the lower one where people are small. */
export const tokenLine = (d: Desk): number => (d.small ? d.top + d.h - 25 : d.top - (isBare(d) ? 15 : 10));

/** Where the `k`th of `many` tokens lands. Small sheets fill up from the left, because what the winner gets goes on the right. */
export function tokenAt(d: Desk, k: number, many: number): number {
  const gaps = Math.max(1, many - 1);
  return d.small ? d.x - d.w / 2 + 28 + k * Math.min(46, (d.w - 104) / gaps) : d.x + (k - (many - 1) / 2) * Math.min(50, (d.w - 46) / gaps);
}

/** Narrow sheets have no room for a name, and the owner stands right behind it. */
export const isBare = (d: Desk): boolean => d.w < 176;

export const sheetOf = (d: Desk): Box => ({ x: d.x - d.w / 2, y: d.top, w: d.w, h: d.h });

/** Where the judge stands who doesn't have to any more. */
export const OFF_DUTY = { x: 436, y: 514 } as const;

/** The end. Winners share the judge's chair, `cuts` figure units of them above the bench, and the others stand in front, best first. */
export function finalSpots(cuts: readonly number[], others: number): { chair: Spot[]; floor: Spot[] } {
  const [size, apart] = ([[240, 0], [172, 116], [132, 80]] as const)[Math.min(2, Math.max(0, cuts.length - 1))];
  const chair = cuts.map((cut, i) => ({ x: BENCH.x + (i - (cuts.length - 1) / 2) * apart, y: BENCH.top + ((222 - cut) * size) / 200, size }));
  const n = others;
  const gap = Math.min(178, 690 / Math.max(1, n));
  const floor = Array.from({ length: n }, (_, i) => ({ x: 860 + (i - (n - 1) / 2) * gap, y: n > 6 && i % 2 ? 494 : 514, size: Math.min(196, gap * (n > 6 ? 1.5 : 1.25)) }));
  return { chair, floor };
}

/* ------------------------------------------------------------------ */
/* The board                                                           */
/* ------------------------------------------------------------------ */

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Six cards in rows of two. Two names for the same order touch each other. */
export function cardBox(i: number, pairs: boolean): Box {
  const gap = pairs ? 0 : 14;
  const w = 291;
  return { x: 912 - w - gap / 2 + (i % 2) * (w + gap), y: 14 + Math.floor(i / 2) * 142, w, h: 130 };
}

/** Half the width of a juror's face on a card. */
const FACE = 24;

/**
 * Where the jurors' faces sit on the card they picked: along its lower edge,
 * shoulder to shoulder, with room for their points and the stamp. Every card packs
 * them the same way, or the right one could be told before it is stamped.
 */
export function faceSpots(c: Case, order: readonly string[], pairs: boolean, seats: readonly PlayerId[]): Record<PlayerId, { x: number; y: number }> {
  const out: Record<PlayerId, { x: number; y: number }> = {};
  order.forEach((id, i) => {
    const box = cardBox(i, pairs);
    const who = seats.filter((s) => c.picks[s] === id);
    const step = Math.min(who.length > 2 ? 30 : 35, (box.w - FACE * 2 - 126) / Math.max(1, who.length - 1));
    who.forEach((s, k) => (out[s] = { x: box.x + FACE + 10 + k * step, y: box.y + box.h - FACE - 4 }));
  });
  return out;
}

/** Which case the court is on: the one whose jurors have come up last, and later the one that is being explained. -1 before the first. */
export function caseNow({ phase, stamp, speaker }: View, past: (name: string) => boolean): number {
  if (!stamp) return -1;
  return phase === "defend" ? stamp.cases.findIndex((c) => c.id === speaker) : stamp.cases.findLastIndex((_, i) => past(`picks:${i}`));
}

/** What they get for it: right behind the last of these faces. */
export function gainAt(faces: readonly { x: number; y: number }[]): { x: number; y: number } {
  return { x: Math.max(...faces.map((f) => f.x)) + FACE + 19, y: faces[0].y + 21 };
}

/** How long a face is in the air, and how far apart they take off. */
const HOP = { long: 0.34, apart: 0.05 } as const;

/** Flies in an arc from one place to another. */
function arc(from: { x: number; y: number }, to: { x: number; y: number }, k: number, high: number): { x: number; y: number } {
  return { x: lerp(from.x, to.x, k), y: lerp(from.y, to.y, k) - high * 4 * k * (1 - k) };
}

/**
 * The jurors' faces at any moment of the stamp show: up from their seats and
 * onto the first card, then over to the second. `t` may be past the end.
 */
export function faceAt(
  at: number,
  t: number,
  seat: { x: number; y: number },
  stops: readonly ({ x: number; y: number } | undefined)[],
  picks: readonly number[],
): { x: number; y: number; k: number } | null {
  let now: { x: number; y: number } | null = null;
  let k = 1;
  stops.forEach((stop, i) => {
    if (!stop) return;
    const go = easeInOut(ramp(t, picks[i] + at * HOP.apart, picks[i] + at * HOP.apart + HOP.long));
    if (go <= 0) return;
    k = now ? 1 : 0.6 + 0.4 * go;
    now = arc(now ?? seat, stop, go, now ? 60 : 40);
  });
  return now && { ...(now as { x: number; y: number }), k };
}

/* ------------------------------------------------------------------ */
/* The stamp                                                           */
/* ------------------------------------------------------------------ */

/** The giant stamp coming down once. */
export interface Fall {
  /** When it hits, in seconds from the start of the show. */
  hit: number;
  /** What it hits. */
  box: Box;
  /** Before that its shadow fades in, rests on each of these, slides on to the next, and at last stands dead still. All in seconds. */
  over: readonly Box[];
  come: number;
  rest: number;
  slide: number;
  dead: number;
  /** Another one follows right after this. */
  quick?: boolean;
  /** It thinks better of it. */
  never?: boolean;
}

/** From the ceiling to the paper. */
export const DROP = 0.13;

/** When its shadow appears, and when that leaves the first place. */
export const shadowFrom = (f: Fall): number => f.hit - DROP - f.dead - f.over.length * (f.rest + f.slide) - f.come;
const shadowSlides = (f: Fall): number => shadowFrom(f) + f.come + f.rest;

/** The stamp around the moment it hits: how high it is, or null when it isn't in the room. */
export function stampAt(t: number, f: Fall): { x: number; y: number; k: number } | null {
  if (f.never) return null;
  const [stay, up] = f.quick ? [0.08, 0.14] : [0.2, 0.42];
  const down = ramp(t, f.hit - DROP, f.hit);
  const away = ramp(t, f.hit + stay, f.hit + stay + up);
  if (down <= 0 || away >= 1) return null;
  const k = Math.min(1, Math.max(0.62, (f.box.w + 60) / 351));
  return { x: f.box.x + f.box.w / 2, y: f.box.y + f.box.h - 31 * k - 760 * (1 - down * down) - 820 * away * away, k };
}

/** Its shadow, which knows first: the middle of it, its size and how dark it is. */
export function shadowAt(t: number, f: Fall): { x: number; y: number; w: number; h: number; o: number } | null {
  const from = shadowFrom(f);
  if (t < from || t >= f.hit) return null;
  const stops = [...f.over, f.box];
  const each = f.rest + f.slide;
  const u = Math.max(0, t - from - f.come);
  const i = each > 0 ? Math.min(f.over.length, Math.floor(u / each)) : f.over.length;
  const k = i < f.over.length ? easeInOut(ramp(u - i * each, f.rest, each)) : 0;
  const [a, b] = [stops[i], stops[Math.min(i + 1, f.over.length)]];
  const near = ramp(t, f.hit - DROP - f.dead, f.hit);
  const size = 1.24 - 0.24 * near;
  return {
    x: lerp(a.x + a.w / 2, b.x + b.w / 2, k),
    y: lerp(a.y + a.h / 2, b.y + b.h / 2, k),
    w: lerp(a.w, b.w, k) * size,
    h: lerp(a.h, b.h, k) * size,
    o: (0.3 + 0.14 * near) * easeOut(ramp(t, from, from + f.come)) * (f.never ? 1 - ramp(t, f.hit - 0.35, f.hit) : 1),
  };
}

/** How flat the faces under the shadow make themselves, from 0 to 1. */
export const duckAt = (t: number, f: Fall): number => ramp(t, shadowFrom(f) + 0.12, shadowFrom(f) + 0.26) * (1 - ramp(t, shadowSlides(f) + 0.08, shadowSlides(f) + 0.28));

/** The wrong card with the most faces on it, which is where the shadow stops first. */
export function decoyOf(c: Case, order: readonly string[]): string | null {
  const faces = (id: string) => Object.values(c.picks).filter((x) => x === id).length;
  const wrong = order.filter((id) => id !== c.order && faces(id) > 0);
  return wrong.sort((a, b) => faces(b) - faces(a))[0] ?? null;
}

/** One blow for each case, always after a look at somebody who is wrong. If nobody is, at the middle of the board. */
export function stampFalls(cases: readonly Case[], order: readonly string[], pairs: boolean): Fall[] {
  const times = stampTimes(cases.length).cases;
  return cases.map((c, i) => {
    const decoy = decoyOf(c, order);
    const box = cardBox(Math.max(0, order.indexOf(c.order)), pairs);
    const over = decoy ? cardBox(order.indexOf(decoy), pairs) : { ...box, x: 912 - box.w / 2, y: 223 - box.h / 2 };
    return { hit: times[i].stamp, box, over: [over], come: 0.2, rest: 0.35, slide: 0.3, dead: 0.15 };
  });
}

/** The vote: past the sheets of everybody who got votes, and down on the one that is Exhibit A. Several winners get one blow each. */
export function verdictFalls(v: Verdict, sheets: Readonly<Record<PlayerId, Box>>): Fall[] {
  const { hits, winner, votes } = verdictTimes(v.votes.length, v.winners.length);
  const won = v.winners.filter((id) => sheets[id]);
  const lost = Object.keys(v.counts).filter((id) => sheets[id] && !v.winners.includes(id));
  // Those who came closest, the closest last.
  const past = lost.sort((a, b) => v.counts[a] - v.counts[b]).slice(-3);
  const first = { come: 0.2, dead: 0.15 };
  // The last token has to come to rest before anything else moves.
  const time = winner - (votes.at(-1) ?? 0) - 0.24 - first.come - first.dead - DROP;
  /** An even walk past these. */
  const walk = (ids: readonly PlayerId[]) => ({ over: ids.map((id) => sheets[id]), rest: time / ids.length / 2, slide: time / ids.length / 2 });
  // All the votes went to people who can't win: it has a look at them and leaves.
  if (!won.length) return past.length ? [{ hit: winner, box: sheets[past[past.length - 1]], ...walk(past.length > 1 ? past.slice(0, -1) : past), ...first, never: true }] : [];
  return won.map((id, i) => {
    const quick = i < won.length - 1;
    if (!i) return { hit: hits[0], box: sheets[id], ...walk(past.length ? past : won.slice(1, 3)), ...first, quick };
    return { hit: hits[i], box: sheets[id], over: [sheets[won[i - 1]]], come: 0, rest: 0, slide: Math.max(0, hits[i] - hits[i - 1] - DROP - 0.03), dead: 0.03, quick };
  });
}

/* ------------------------------------------------------------------ */
/* When                                                                */
/* ------------------------------------------------------------------ */

export interface Beat {
  at: number;
  /** "row:1", "stamp:0". */
  name: string;
}

/** The court sits down, seven seconds in all. `n` people have been waiting for it, and `any` says whether there is an exhibit at all. */
export function docketBeats(n: number, any: boolean): Beat[] {
  const gap = Math.min(0.3, 1.2 / Math.max(1, n));
  const list: Beat[] = [
    { at: 0.05, name: "gavel" },
    { at: 0.42, name: "gavel" },
  ];
  if (!any) return [...list, { at: 1.5, name: "crickets" }];
  for (let i = 0; i < n; i++) list.push({ at: 0.7 + i * gap, name: `letter:${i}` });
  list.push({ at: 2, name: "leave" });
  for (let r = 0; r < 3; r++) list.push({ at: 2.4 + r * 0.7, name: `row:${r}` });
  return list;
}

export function stampBeats(stamp: Ruling, falls: readonly Fall[]): Beat[] {
  const times = stampTimes(stamp.cases.length);
  const list: Beat[] = [];
  times.cases.forEach((c, i) => {
    Object.keys(stamp.cases[i].picks).forEach((_, k) => list.push({ at: c.picks + 0.2 + k * HOP.apart, name: `hop:${i}:${k}` }));
    list.push({ at: c.picks, name: `picks:${i}` }, { at: shadowFrom(falls[i]), name: `aim:${i}` }, { at: shadowSlides(falls[i]), name: `slide:${i}` });
    list.push({ at: c.stamp - DROP, name: `fall:${i}` }, { at: c.stamp, name: `stamp:${i}` });
    list.push({ at: c.stamp + 0.3, name: `react:${i}` }, { at: c.points, name: `points:${i}` });
  });
  const last = times.cases.at(-1)!;
  list.push({ at: last.points, name: "says" }, { at: last.points + 0.5, name: "nobodys" }, { at: last.points + 0.9, name: "after" });
  return list.sort((a, b) => a.at - b.at);
}

export function verdictBeats(v: Verdict): Beat[] {
  const times = verdictTimes(v.votes.length, v.winners.length);
  return [
    ...times.votes.map((at, i) => ({ at, name: `vote:${i}` })),
    { at: (times.votes.at(-1) ?? 0) + 0.24, name: "hush" },
    ...times.hits.map((at, i) => ({ at: at - DROP, name: `fall:${i}` })),
    ...times.hits.map((at, i) => ({ at, name: `stamp:${i}` })),
    { at: times.winner, name: "winner" },
    { at: times.lift, name: "lift" },
    { at: times.points, name: "points" },
  ].sort((a, b) => a.at - b.at);
}

/* ------------------------------------------------------------------ */
/* Words                                                               */
/* ------------------------------------------------------------------ */

/** The largest type, in rem, at which a text fits a box of `w` x `h` scene units. Padding not included. */
export function typeFor(text: string, w: number, h: number, sizes: readonly number[]): number {
  for (const size of sizes) if (linesOf(text, w, size) * size * 16 * 1.14 <= h) return size;
  return sizes[sizes.length - 1];
}

/** "Zero. The stamp was embarrassed too." as two pieces. A new line starts with a new sentence, if it can. */
export const spoken = (text: string): string[] => sentences(text, ".?");

/** The display type is a little narrower. */
const SPOKEN = 1.04;

/** The same as typeFor for something spoken, where only a sentence that is too long for a line is broken. */
export function typeForSpoken(text: string, w: number, h: number, sizes: readonly number[]): number {
  for (const size of sizes) {
    let lines = 0;
    let used = Infinity;
    for (const one of spoken(text)) {
      const wide = ems(one) * SPOKEN;
      const long = linesOf(one, w, size, SPOKEN);
      if (long === 1 && used + 0.33 + wide <= w / 16 / size) used += 0.33 + wide;
      else {
        lines += long;
        used = long > 1 ? Infinity : wide;
      }
    }
    if (lines * size * 16 * 1.14 <= h) return size;
  }
  return sizes[sizes.length - 1];
}

/** How many lines a text takes in our bold type. `wider` is how much wider that is than ems() believes: measured, so that no order gets a line more than this says. */
export function linesOf(text: string, w: number, size: number, wider = 1.1): number {
  const room = w / 16 / size;
  let lines = 1;
  let used = 0;
  for (const word of text.split(" ")) {
    const wide = ems(word) * wider;
    if (used && used + 0.33 + wide > room) {
      lines++;
      used = wide;
    } else used += (used ? 0.33 : 0) + wide;
  }
  return lines;
}
