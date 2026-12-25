/**
 * Where everybody stands in the reading room, and what the TV knows at any
 * moment of a stretch. Pure, in scene units (1216 x 528).
 */

import type { PlayerId } from "@/hub/contract";
import { ems } from "@/hub/kit/text";
import { BEHIND } from "./engine";
import type { View } from "./rules";
import { curve, merge, type Corner, type Span } from "./sleep";

/** Where feet are. */
export const FLOOR = 486;
/** The desk she sleeps on: the middle of its top edge. */
export const DESK = { x: 608, y: 398, w: 440 } as const;
/** The wall clock: the middle of its face. */
export const CLOCK = { x: 788, y: 152 } as const;

export interface Spot {
  /** The middle of their feet. */
  x: number;
  y: number;
  /** Width of the figure. */
  size: number;
  /** In front on the floor, sitting on the rug by the desk, or up on the ledge between the books. */
  row: "front" | "rug" | "ledge";
  /** Room for their name and their speech bubble. */
  room: number;
  side: -1 | 1;
}

const SIDES: Record<number, { xs: number[]; size: number; room: number }> = {
  0: { xs: [], size: 200, room: 300 },
  1: { xs: [214], size: 206, room: 300 },
  2: { xs: [104, 286], size: 190, room: 188 },
  3: { xs: [72, 200, 328], size: 140, room: 126 },
};

/** Three on the right stand this much further out, off her desk: the clock leaves less room for words on that side. */
const ASIDE = 20;

/** Up to six on the floor, half on each side of her, from left to right. */
function floor(ids: readonly PlayerId[]): Record<PlayerId, Spot> {
  const left = Math.ceil(ids.length / 2);
  const wide = SIDES[left];
  const right = SIDES[ids.length - left].xs.map((x) => 1216 - x + (ids.length - left > 2 ? ASIDE : 0)).reverse();
  const spot = (x: number, side: -1 | 1): Spot => ({ x, y: FLOOR, size: wide.size, row: "front", room: wide.room, side });
  return Object.fromEntries(ids.map((id, i) => [id, i < left ? spot(wide.xs[i], -1) : spot(right[i - left], 1)]));
}

const ON_FLOOR = 6;
const ON_RUG = 5;
/** Where words may hang on each side: up to her ear on the left, up to the clock on the right. */
const AIR = { left: [-16, 430], right: [846, 1232] } as const;
/** Nothing hangs higher than this, or it would be in the way of the line at the top. */
const CEILING = 74;

/** While there is something to say: whoever has a line stands in front, in the order of the conversation. More than six: the others sit on the rug. */
export function placesToTalk(speakers: readonly PlayerId[], others: readonly PlayerId[]): Record<PlayerId, Spot> {
  const all = [...speakers, ...others];
  if (all.length <= ON_FLOOR) return floor(all);
  const front = all.slice(0, Math.max(speakers.length, all.length - ON_RUG));
  const rug = all.slice(front.length);
  const places = floor(front);
  rug.forEach((id, i) => {
    const x = DESK.x + (i - (rug.length - 1) / 2) * 82;
    places[id] = { x, y: 480, size: 82, row: "rug", room: 156, side: x < DESK.x ? -1 : 1 };
  });
  return places;
}

/** When everybody is equally suspicious. */
export function placesToPoint(ids: readonly PlayerId[]): Record<PlayerId, Spot> {
  if (ids.length <= ON_FLOOR) return floor(ids);
  const back = ids.length - ON_FLOOR;
  // The first and the last ones up on the ledge, so that the order still runs from left to right.
  const left = Math.ceil(back / 2);
  const up = [...ids.slice(0, left), ...ids.slice(ids.length - (back - left))];
  const places = floor(ids.slice(left, ids.length - (back - left)));
  up.forEach((id, i) => {
    const mine = i < left;
    const k = mine ? i : i - left;
    const n = mine ? left : back - left;
    // In the gaps between the three in front of them.
    const x = mine ? [136, 264][k] : 1216 + ASIDE - [264, 136][k + 2 - n];
    places[id] = { x, y: 374, size: 104, row: "ledge", room: 124, side: mine ? -1 : 1 };
  });
  return places;
}

/** The top of their head, about. */
export const headOf = (s: Spot): number => s.y - s.size * 1.06;

export interface Balloon {
  /** Left edge, and how far down its bottom edge is. */
  x: number;
  bottom: number;
  w: number;
  /** Where the tail is, from the left edge, and how long it is. */
  tail: number;
  reach: number;
  /** Type size in rem. */
  type: number;
}

/** How many lines a text takes in a box this wide (scene units), or Infinity if a word doesn't fit. */
export function linesIn(text: string, width: number, type: number): number {
  const inside = width / 16 - 1.3 * type - 0.7;
  let lines = 1;
  let room = inside;
  for (const word of text.split(/\s+/)) {
    const long = ems(word) * type * 1.04;
    if (long > inside) return Infinity;
    if (long > room) {
      lines++;
      room = inside;
    }
    room -= long + 0.3 * type;
  }
  return lines;
}

/** Smaller than anything else on the TV, but one word in a thousand is as long as "understanding". */
const TINY = 1.1;

/** The biggest type, in rem, at which a text is no taller than `height` in a box this wide. Below `least` only for a word that would stick out. */
export function typeFor(text: string, width: number, height: number, most: number, least = 1.4): number {
  for (let type = most; type > least; type -= 0.05) if (linesIn(text, width, type) * type * 1.14 * 16 + type * 13 + 9 <= height) return type;
  for (let type = least; type > TINY; type -= 0.05) if (linesIn(text, width, type) < Infinity) return type;
  return TINY;
}

/** Where somebody's words hang. `answers`: a little lower than the question it belongs to. */
export function balloonFor(spot: Spot, places: Readonly<Record<PlayerId, Spot>>, text: string | null, answers: boolean): Balloon {
  const row = Object.values(places)
    .filter((s) => s.row === "front" && s.side === spot.side)
    .sort((a, b) => a.x - b.x);
  const i = row.indexOf(spot);
  const top = headOf(spot);
  const [low, high] = spot.side < 0 ? AIR.left : AIR.right;
  const box = (from: number, to: number, bottom: number, height: number, most: number, reach = 0): Balloon => {
    const said = `“${text}”`;
    const type = text ? typeFor(said, to - from, Math.min(height, bottom - CEILING), most) : 2;
    const w = text ? Math.min(to - from, (ems(said) * 1.1 + 1.4) * type * 16 + 12) : 92;
    const x = Math.min(Math.max(from, spot.x - w / 2), to - w);
    return { x, bottom, w, tail: Math.min(Math.max(28, spot.x - x), w - 28), reach, type };
  };
  if (row.length <= 1) return box(low, high, top - 20, 150, 2.4);
  if (row.length === 2) {
    const middle = (row[0].x + row[1].x) / 2 + (spot.side < 0 ? 8 : 18);
    return box(i ? middle + 5 : low, i ? high : middle - 5, top - 18 + (answers ? 10 : 0), 152, 2.1);
  }
  // Three on a side: the middle one hangs higher, and its tail comes down between the other two.
  if (i === 1) return box(low + 24, high - 20, top - 144, 90, 1.9, 128);
  return box(i ? row[1].x + 12 : low, i ? high : row[1].x - 12, top - 14, 124, 1.7);
}

/* ------------------------------------------------------------------ */
/* How awake she is right now                                          */
/* ------------------------------------------------------------------ */

/** Only the rules may wake her. Until they say so, she stays just under. */
const NEARLY = 97;

type Heard = Pick<View, "phase" | "sound" | "her" | "closing" | "base" | "upTo" | "on">;

/** The moment of the stretch that is on the TV: a second behind, so that everything has arrived. */
export const shownAt = (view: Pick<View, "base" | "closing">, playhead: number): number => Math.min(view.base + playhead - BEHIND, view.closing);

/** Everything known to have made a noise by then. While it was still loud in the last report, it still is. Buttons report so seldom that a laugh would have holes in it otherwise. */
export function soundBy(view: Heard, at: number): Span[] {
  const last = view.sound[view.sound.length - 1];
  if (!view.on || !last || last[1] >= at || last[1] < view.upTo - 2.5) return view.sound;
  return merge([...view.sound, [last[1], at]]);
}

/** Her curve for the TV. */
export const cornersOf = (view: Heard, at: number): Corner[] => curve(soundBy(view, at), view.her, Math.max(0, view.phase === "stretch" || view.phase === "practice" ? at : view.closing));

export const capped = (level: number): number => Math.min(NEARLY, level);

/** Buttons count: there is no listening phone, or it has nodded off, or it hasn't said a word for four seconds and the rules just don't know it yet. */
export const buttonsCount = (view: Pick<View, "ear" | "deaf" | "phase" | "upTo">, t: number): boolean => view.ear === null || view.deaf || (view.phase === "stretch" && t - view.upTo > 4);
