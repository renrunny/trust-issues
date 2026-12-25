/**
 * Where everything stands on the stage of the town hall, and how the one
 * creeping joke creeps. Scene units (1216 x 528), no React.
 */

import { memberOf } from "@/hub/kit";
import { easeInOut, lerp, ramp } from "@/party";
import { HOOK_LEAD, type Bet } from "./engine";

/** Feet on the boards, and how wide the figure is. */
export interface Spot {
  x: number;
  y: number;
  size: number;
}

/** The curtain ends here and the boards begin. */
export const FLOOR = 402;
/** The left wing hides everything up to here, the right one everything from here. */
export const WINGS = { left: 14, right: 1202 } as const;
/** What hangs over the stage comes from behind this edge. */
export const FLIES = -8;

export const LECTERN = { x: 226, top: 340, foot: 454, half: 82 } as const;

/** A strip of paper along the front of the stage. It is also the ruler. */
export const PAPER = { from: 300, y: 478, h: 38, second: 14 } as const;
/** Where a second is on the ruler. */
export const at = (seconds: number): number => PAPER.from + seconds * PAPER.second;

/* ------------------------------------------------------------------ */
/* People                                                              */
/* ------------------------------------------------------------------ */

const TALKER = 236;
const CHIN = 312;

/** Behind the lectern. Everybody stands on as many old phone books as it takes to look over it. */
export function speaker(avatar: number): Spot {
  const { face } = memberOf(avatar);
  return { x: LECTERN.x, y: CHIN + ((222 - face.y - 38 * face.s) * TALKER) / 200, size: TALKER };
}

/** The height of the lectern's edge in the figure's own units, for hands. */
export function edge(avatar: number): number {
  return 222 - ((speaker(avatar).y - LECTERN.top + 4) * 200) / TALKER;
}

export const SOFA = { from: 560, to: 1180, feet: 430 } as const;
const MIDDLE = (SOFA.from + SOFA.to) / 2;
const SEATS = 552;
/** How much higher up the second sofa stands. */
const BACK = 96;

/** What hangs over the sofa stays clear of the clock in the middle. */
export const SIGN = { x: 596, width: 556 } as const;
/** The subject hangs between the talker's head and the right wing. */
export const CARD = { x: 740, least: 46, most: 56, blame: 334 } as const;
/** The one line of text always hangs here. */
export const LINE = 10;

export interface Row {
  /** Floor under this sofa. */
  y: number;
  /** 1 is a sofa for big people. */
  k: number;
}

/** One long sofa, or two behind each other when it gets crowded. `spots` are in seat order, from left to right. */
export function couch(n: number): { rows: Row[]; spots: (Spot & { row: number; room: number })[] } {
  if (!isCrowd(n)) {
    const gap = Math.min(184, SEATS / Math.max(1, n));
    const size = Math.min(212, gap * 1.3);
    return {
      rows: [{ y: SOFA.feet, k: Math.max(0.72, size / 200) }],
      spots: Array.from({ length: n }, (_, i) => ({ x: MIDDLE + (i - (n - 1) / 2) * gap, y: SOFA.feet, size, row: 0, room: gap })),
    };
  }
  const gap = SEATS / (n + 1);
  const size = Math.min(130, gap * 2.55);
  return {
    rows: [
      { y: SOFA.feet - BACK, k: 0.66 },
      { y: SOFA.feet, k: 0.62 },
    ],
    // Zigzag, so that everybody looks out between two others.
    spots: Array.from({ length: n }, (_, i) => ({ x: MIDDLE + (i - (n - 1) / 2) * gap, y: SOFA.feet - (i % 2 ? 0 : BACK), size, row: i % 2 ? 1 : 0, room: gap * 2 })),
  };
}

/** The top of somebody's head. */
export function over(spot: Spot, avatar: number): number {
  return spot.y - ((226 - memberOf(avatar).crown.y) * spot.size) / 200;
}

/* ------------------------------------------------------------------ */
/* The hook                                                            */
/* ------------------------------------------------------------------ */

/** Seconds after it first shows, and how far it has come by then. It takes its time, and freezes when the talker turns their head. */
const CREEP: readonly (readonly [from: number, to: number, way: number])[] = [
  [0.2, 1.6, 0.26],
  [3.0, 4.2, 0.45],
  [5.6, 6.8, 0.64],
  [8.3, 8.55, 0.42],
  [10.3, 11.5, 0.7],
  [12.3, 13.2, 0.86],
  [13.9, 14.7, 1],
];
/** The talker thinks they heard something. */
export const GLANCE = { from: 8.1, to: 9.7 } as const;

/** How near the hook is, 0 to 1, when the talk has gone on for `spoken` seconds and it strikes at `hook`. */
export function creep(spoken: number, hook: number): number {
  const t = spoken - (hook - HOOK_LEAD);
  let way = 0;
  for (const [from, to, next] of CREEP) {
    if (t <= from) break;
    way = lerp(way, next, easeInOut(ramp(t, from, to)));
  }
  return way;
}

/** From behind the wing to around somebody's neck. */
export const HOOK_WAY = 300;

/* ------------------------------------------------------------------ */
/* Flags                                                               */
/* ------------------------------------------------------------------ */

export interface FlagSize {
  w: number;
  h: number;
  /** The shortest pole. */
  pole: number;
}
/** So high that they fly over the names in front of the sofa. */
const FLAG: FlagSize = { w: 92, h: 48, pole: 114 };
/** With this many people nobody wants a flag in front of their face, and there are no names down there. */
const SMALL: FlagSize = { w: 80, h: 42, pole: 68 };
/** More than this many on the sofa, and there are two sofas. */
const ONE_ROW = 5;

export const isCrowd = (onSofa: number): boolean => onSofa > ONE_ROW;
export const flagSize = (bets: number): FlagSize => (isCrowd(bets) ? SMALL : FLAG);

export interface Planted extends Bet {
  x: number;
  /** Which way it flies: 1 to the right. Near the wing it has to fly left. */
  way: 1 | -1;
  /** 0 is the lowest. Bets that are close together get poles of different lengths. */
  level: number;
  /** Degrees. Two on the same second lean on each other. */
  lean: number;
}

export function plant(bets: readonly Bet[]): Planted[] {
  const { w } = flagSize(bets.length);
  const done: Planted[] = [];
  for (const b of bets) {
    const x = at(b.bet);
    const way = b.bet > 56 ? -1 : 1;
    const span = (p: { x: number; way: number }) => (p.way > 0 ? [p.x, p.x + w] : [p.x - w, p.x]);
    const [from, to] = span({ x, way });
    const taken = done.filter((d) => span(d)[0] < to + 4 && from < span(d)[1] + 4).map((d) => d.level);
    const level = [0, 1, 2, 3].find((l) => !taken.includes(l)) ?? done.length % 4;
    const same = done.filter((d) => d.bet === b.bet).length;
    done.push({ ...b, x: x + same * 5, way, level, lean: same ? (same % 2 ? 5 : -5) : 0 });
  }
  return done;
}

/* ------------------------------------------------------------------ */
/* Words                                                               */
/* ------------------------------------------------------------------ */

/** The size in rem at which a text fits on `lines` lines of `width` rem, without measuring. `wide` is ems() of the text. */
export function fit(wide: number, width: number, lines: number, most: number, least: number): number {
  // Lines never break exactly where they are full.
  const slack = lines > 1 ? 1.16 : 1.04;
  return Math.max(least, Math.min(most, (width * lines) / (wide * slack)));
}
