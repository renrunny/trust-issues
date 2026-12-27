/**
 * The hall on a phone held upright: what goes where, in the units of
 * <PocketScene> (390 wide, whatever height is left). Pure arithmetic.
 *
 * From the top: the question on the curtain, the counter, everybody on the
 * boards, and at the bottom the pit. While somebody holds, their button is in
 * the pit, under the thumb and as far from the number as the phone allows.
 * Without a button the pit is lower and the people get larger.
 *
 * Two sit side by side. More of them stand like a choir, every other one a
 * step up and behind: like that nobody has to be small, all faces show, and
 * whoever sits on my left is on my left.
 */

import type { PlayerId } from "@/hub/contract";
import type { Spot } from "./stage";

export const POCKET_WIDE = 390;
const MIDDLE = POCKET_WIDE / 2;
/** Below the hub's bar hangs the edge of the curtain. */
export const VALANCE = 20;
/** One line of names, on the edge of the stage. */
export const STRIP = 22;
/** What a second line of them takes. */
const SECOND = 18;
/** The board with the counter on it. */
export const BOARD = 80;
/** A phone with less room than this is a small one. */
const SMALL = 540;

/** check: no counter yet. hold: the button is there. watch: it isn't. show: the result. bow: the end. */
export type Mode = "check" | "hold" | "watch" | "show" | "bow";

export interface PocketSpot extends Spot {
  /** The middle of the line that their name is on. */
  name: number;
  /** Where the person is: many sit beside the middle of their station, with their thing next to them. Names and papers go there. */
  at: number;
  /** Which side their thing is on, or 0 if they are in the middle of it: people stand on the left of a kettle. */
  thing: -1 | 0 | 1;
}

export interface Plan {
  /** Where the question goes, and how much room it has. */
  head: { y: number; h: number };
  /** The top edge of the counter. */
  board: number;
  /** The top edge of the pit. */
  pit: number;
  /** The feet of the front row. */
  floor: number;
  /** How far up from there nothing else is in the way. */
  high: number;
  /** The feet of the back row, or null if everybody is in one. */
  riser: number | null;
  /** The height of the edge of the stage. */
  strip: number;
  /** The size of the button. */
  dome: number;
  spots: PocketSpot[];
}

/** Stations are drawn about this wide, and this high from the floor to the highest pipe. */
const WIDE = 212;
const HIGH = 232;
/** From the middle of anybody to their elbow, and then some. */
const BODY = 70;
/** So much of a station stays in the picture on both sides of its middle. The end of a cello may leave it. */
const KEEP = 72;
/** A kettle or a cello reaches farther out than anybody's elbow, so whoever has one moves over by this much. */
const ASIDE = 28;
/** Largest anybody gets. */
const MOST = 1.02;
/** Two people next to each other may share this much of their room: a little in one row, more in the choir, where it is only the things that meet. */
const SHARE = [1.12, 1.28] as const;
/** The step at the back is at least and at most this much of a station high. */
const STEP = [0.28, 0.62] as const;

/** The largest size in which `n` fit next to each other, when every `each`-th of them is in the same row. */
const across = (n: number, each: 1 | 2): number => (n < 2 ? MOST : (each * SHARE[each - 1] * POCKET_WIDE) / (WIDE * (n - 1) + 2 * each * SHARE[each - 1] * BODY));

const sideOf = (lean: number): -1 | 0 | 1 => (lean < 0 ? 1 : lean > 0 ? -1 : 0);

/** `lean` says for everybody how far they are from the middle of their station (Seat.x). */
export function planOf(h: number, mode: Mode, n: number, lean: readonly number[] = []): Plan {
  const small = h < SMALL;
  const head = { y: VALANCE + 6, h: small ? 66 : 92 };
  const board = mode === "check" ? -BOARD - 60 : head.y + head.h + 4;
  const pit = h - (mode === "hold" || mode === "check" ? (small ? 144 : 178) : small ? 92 : 112);
  const strip = n > 4 ? STRIP + SECOND : STRIP;
  const floor = pit - strip - 7;
  // Whoever jumps for joy, with a wreath on, stays out of the number.
  const high = floor - (mode === "check" ? head.y + head.h : board + BOARD + (mode === "hold" ? 2 : 20));
  const row = Math.min(MOST, across(n, 1), high / HIGH);
  const choir = Math.min(MOST, across(n, 2), high / (HIGH * (1 + STEP[0])));
  // Everybody in one row is easier to read, so it takes more than a little to break it up.
  const steps = n > 2 && choir > row * 1.08;
  const k = steps ? choir : row;
  const edge = Math.max(POCKET_WIDE / n / 2, BODY * k);
  const gap = n < 2 ? 0 : Math.min((POCKET_WIDE - 2 * edge) / (n - 1), k * WIDE * SHARE[0]);
  const step = steps ? Math.min(STEP[1] * HIGH * k, high - HIGH * k) : 0;
  const line = floor + 7 + STRIP / 2;
  return {
    head,
    board,
    pit,
    floor,
    high,
    riser: steps ? floor - step : null,
    strip,
    dome: small ? 0.8 : 1,
    spots: Array.from({ length: n }, (_, i) => {
      const back = steps && i % 2 === 0;
      const place = MIDDLE + (i - (n - 1) / 2) * gap;
      const off = (lean[i] ?? 0) * k;
      // In the choir it is the faces that have to be evenly apart.
      const thing = sideOf(lean[i] ?? 0);
      const x = steps ? Math.min(POCKET_WIDE - KEEP * k, Math.max(KEEP * k, place - off)) : place - thing * ASIDE * k;
      return {
        x,
        at: steps ? x + off : place,
        thing,
        y: back ? floor - step : floor,
        k,
        room: n < 2 ? 200 : (strip > STRIP ? 2 : 1) * gap - 4,
        back,
        name: strip > STRIP && i % 2 === 0 ? line + SECOND : line,
      };
    }),
  };
}

/** Alone in the light: the camera goes up to them. */
export function closer(spot: PocketSpot, { floor, high }: Plan): PocketSpot {
  const k = Math.max(spot.k, Math.min(MOST, high / HIGH));
  const half = (WIDE / 2) * k;
  const x = Math.min(POCKET_WIDE - half, Math.max(half, spot.x + spot.thing * ASIDE * k)) - spot.thing * ASIDE * k;
  return { ...spot, k, y: floor, back: false, x, at: x };
}

/**
 * Where the card of the last one humming hangs. While everybody looks at them
 * it is in front of their feet, or beside their face if that is so low that
 * the card would lie on it: a cheese is all face, and in the dark there is
 * nothing to see of it but the eyes. Back among the others it is small, over
 * their head, or on top of their number if they reach up to the counter.
 * `face` and `crown` are in station units.
 */
export function cardAt(spot: PocketSpot, face: { x: number; y: number; s: number }, crown: number, value: number, near: boolean): { x: number; y: number; size: number } {
  const { k } = spot;
  const size = near ? 8 + k * 32 : 10 + k * 15;
  const half = { w: (0.5 + 0.31 * `+${value}`.length) * size, h: 0.75 * size };
  const keep = (x: number) => Math.min(POCKET_WIDE - half.w - 4, Math.max(half.w + 4, x));
  if (!near) {
    const over = crown * k - half.h;
    return { x: keep(spot.at), y: spot.y + (half.h - over > HIGH * k + 23 ? -22 - 6 * k - half.h : over), size };
  }
  const y = spot.y - 26 - size * 0.7;
  const middle = { x: spot.x + face.x * k, y: spot.y + face.y * k };
  const wide = 45 * face.s * k + half.w;
  if (y - half.h > middle.y + 42 * face.s * k || Math.abs(spot.at - middle.x) >= wide) return { x: keep(spot.at), y, size };
  // Their thing can hide behind it. Without one, or at the edge of the phone, it goes where the room is.
  const fits = (side: number) => middle.x + side * wide > half.w + 4 && middle.x + side * wide < POCKET_WIDE - half.w - 4;
  const side = spot.thing && fits(spot.thing) ? spot.thing : middle.x > POCKET_WIDE / 2 ? -1 : 1;
  return { x: middle.x + side * wide, y, size };
}

/** The end: whoever hummed best is in front, larger than life, and the others stand behind and clap, best in the middle. */
export function bowOf(h: number, ids: readonly PlayerId[], scores: Readonly<Record<PlayerId, number>>, lean: readonly number[] = []): { plan: Plan; spots: Record<PlayerId, PocketSpot>; winners: PlayerId[] } {
  const line = [...ids].sort((a, b) => (scores[b] ?? 0) - (scores[a] ?? 0));
  const best = scores[line[0]] ?? 0;
  const first = best > 0 ? line.filter((id) => scores[id] === best) : [];
  const usual = planOf(h, "bow", ids.length, lean);
  // Everybody won, or nobody did: then they all stand as they always do.
  if (!first.length || first.length > 2) return { plan: usual, winners: first, spots: Object.fromEntries(ids.map((id, i) => [id, usual.spots[i]])) };
  const plan: Plan = { ...usual, strip: STRIP, floor: usual.pit - STRIP - 7 };
  const name = plan.floor + 7 + STRIP / 2;
  const rest = line.slice(first.length);
  // One on each side of them, and everybody else on the riser above their heads, like a wedding.
  const beside = first.length === 1 ? rest.slice(0, 2) : [];
  const duel = ids.length === 2;
  const above = rest.slice(beside.length);
  const high = plan.floor - VALANCE - 12;
  const k = Math.min(first.length === 1 ? 1.12 : 0.82, (high * (above.length ? 0.54 : 0.86)) / HIGH);
  const spots: Record<PlayerId, PocketSpot> = {};
  const add = (id: PlayerId, spot: Omit<PocketSpot, "at" | "thing">) => {
    const thing = spot.bare ? 0 : sideOf(lean[ids.indexOf(id)] ?? 0);
    spots[id] = { ...spot, x: spot.x - thing * ASIDE * spot.k, at: spot.x, thing };
  };
  first.forEach((id, i) => add(id, { x: MIDDLE + (duel && first.length === 1 ? 58 : (i - (first.length - 1) / 2) * 184), y: plan.floor, k, room: first.length === 1 ? 156 : 180, back: false, name }));
  beside.forEach((id, i) => add(id, { x: MIDDLE + (duel ? -110 : (i ? 1 : -1) * 138), y: plan.floor, k: Math.min(duel ? 0.86 : 0.62, k * 0.78), room: duel ? 150 : 112, back: false, bare: true, name }));
  // Above the wreath and the gloves.
  const riser = plan.floor - k * HIGH - STRIP - 26;
  const slot = POCKET_WIDE / Math.max(1, above.length);
  const small = Math.min(0.62, (riser - VALANCE - 16) / HIGH, slot / 128);
  // The best of them in the middle.
  const order = above.reduce<PlayerId[]>((all, id, i) => (i % 2 ? [id, ...all] : [...all, id]), []);
  order.forEach((id, i) => add(id, { x: slot * (i + 0.5), y: riser, k: small, room: Math.min(slot - 4, 180), back: true, bare: true, name: riser + 8 + STRIP / 2 }));
  return { plan: { ...plan, riser: above.length ? riser : null }, spots, winners: first };
}

/** How many lines a text takes. They never fill up to the last letter. */
export const linesOf = (ems: number, size: number, w: number): number => (ems * size <= w ? 1 : Math.ceil((ems * size * 1.1) / w));

/** The largest type in which a text fits into a box, in units. `ems` is how long it is in one line. */
export function typeSize(ems: number, w: number, h: number, most: number, least: number): number {
  for (let size = most; size > least; size -= 0.5) if (linesOf(ems, size, w) * size * 1.1 <= h) return size;
  return least;
}

/** The question on the curtain. */
export const TITLE_WIDE = 336;
export const titleSize = (ems: number, room: number): number => typeSize(ems, TITLE_WIDE, room, 31, 20);

/** The words in the pit, and the smaller line under them. `high` is the room above the button, or down to the end of the phone. */
export const PIT_WIDE = 350;
export function pitSizes(ask: number, more: number | null, high: number): { ask: number; more: number; room: number } {
  const small = more === null ? 0 : typeSize(more, PIT_WIDE, 34, 15.5, 13);
  const under = more === null ? 0 : linesOf(more, small, PIT_WIDE) * small * 1.15 + 3;
  const room = high - 15 - under;
  return { ask: typeSize(ask, PIT_WIDE, room, 28, 16), more: small, room };
}
/** What the button needs of the pit, at its full size. */
export const DOME_HIGH = 98;
