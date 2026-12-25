/**
 * Where everything stands on the stage of the town hall, and how the one
 * creeping joke creeps. Scene units (1216 x 528), no React.
 */

import { memberOf } from "@/hub/kit";
import { easeInOut, easeOut, lerp, ramp } from "@/party";
import { HOOK_LEAD, HOOKED, LIMIT, type Bet } from "./engine";

/** Scene units as a CSS length. */
export const rem = (units: number): string => `${units / 16}rem`;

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
/** All of it: a whole minute. */
export const LONG = LIMIT * PAPER.second;

/* ------------------------------------------------------------------ */
/* People                                                              */
/* ------------------------------------------------------------------ */

/** How wide the figure at the lectern is. */
export const TALKER = 236;
/** The hook goes around the neck just below this, and there is still somebody to be seen between it and the wood. */
const CHIN = 298;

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
/** Four or five need a longer one. It stands further back, because then the names hang at two heights. */
const LONG_SOFA = { from: 500, to: 1180, feet: 418 } as const;
/** Between the arms. */
const ARMS = 68;
/** How much higher up the second sofa stands. */
const BACK = 96;

/** What hangs over the sofa stays clear of the clock in the middle. */
export const SIGN = { x: 596, width: 556 } as const;
/** The subject hangs between the talker's head and the right wing. */
export const CARD = { x: 740, least: 46, most: 56, blame: 334 } as const;
/** The one line of text always hangs here. */
export const LINE = 10;
/** So low that a number over somebody in a tall hat doesn't run into it. */
export const UNDER = 134;

export interface Row {
  from: number;
  to: number;
  /** Floor under this sofa. */
  y: number;
  /** 1 is a sofa for big people. */
  k: number;
}

export interface Seated extends Spot {
  row: number;
  /** How wide a name may be beside the next one, and how much lower it hangs to get past it if it is too long for that. */
  room: number;
  /** Null if there is no room below. */
  drop: number | null;
}

/**
 * One long sofa, or two behind each other when it gets crowded. `spots` are in
 * seat order, from left to right. `made` is how many the sofa was made for:
 * between the rounds everybody moves up a little, and the furniture stays.
 */
export function couch(n: number, made = n): { rows: Row[]; spots: Seated[] } {
  if (!isCrowd(made)) {
    const { from, to, feet } = made > 3 ? LONG_SOFA : SOFA;
    const wide = to - from - ARMS;
    const sizes = (people: number) => {
      const gap = Math.min(184, wide / Math.max(1, people));
      return { gap, size: Math.min(204, gap * 1.3) };
    };
    const { gap, size } = sizes(n);
    return {
      rows: [{ from, to, y: feet, k: Math.max(0.72, sizes(made).size / 200) }],
      spots: Array.from({ length: n }, (_, i) => ({ x: (from + to) / 2 + (i - (n - 1) / 2) * gap, y: feet, size, row: 0, room: gap - 8, drop: n > 3 ? (i % 2) * 30 : null })),
    };
  }
  const { from, to, feet } = SOFA;
  const gap = (to - from - ARMS) / (n + 1);
  const size = Math.min(130, gap * 2.55);
  return {
    rows: [
      { from, to, y: feet - BACK, k: 0.66 },
      { from, to, y: feet, k: 0.62 },
    ],
    // Zigzag, so that everybody looks out between two others.
    spots: Array.from({ length: n }, (_, i) => ({ x: (from + to) / 2 + (i - (n - 1) / 2) * gap, y: feet - (i % 2 ? 0 : BACK), size, row: i % 2 ? 1 : 0, room: gap * 2, drop: null })),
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

/** The height of its shaft, and how far it comes from behind the wing to around somebody's neck. */
export const HOOK = { y: 280, way: 300 } as const;

/** For calm mode: four still pictures instead of a journey. From so many seconds before it strikes, this far from the neck. */
const STILLS: readonly (readonly [before: number, x: number])[] = [
  [14, -220],
  [10, -160],
  [6, -105],
  [2, -40],
];
export function creepCalm(spoken: number, hook: number): { x: number; see: number } {
  const left = hook - spoken;
  const n = STILLS.filter(([before]) => left <= before).length;
  if (n === 0) return { x: -HOOK.way, see: 0 };
  const next = n < STILLS.length ? left - STILLS[n][0] : 1;
  return { x: STILLS[n - 1][1], see: Math.min(ramp(STILLS[n - 1][0] - left, 0, 0.2), ramp(next, 0, 0.2)) };
}

/**
 * The best joke of the evening, `t` seconds into the reveal: the talker is
 * jerked to one side, dragged off by the neck with their feet in the air, and
 * comes back in on foot. The hook is around the neck for as long as `held`.
 */
export function takenOff(t: number): { x: number; y: number; turn: number; held: boolean; walks: boolean } {
  const { pull, gone, back, home } = HOOKED;
  if (t >= gone) {
    const k = ramp(t, back, home);
    const step = Math.sin(k * Math.PI * 4);
    return { x: -340 * (1 - k), y: -Math.abs(step) * 12, turn: step * 6, held: false, walks: k > 0 && k < 1 };
  }
  const k = ramp(t, pull, gone) ** 1.6;
  const jerk = easeOut(ramp(t, 0.04, 0.2));
  return { x: 20 * jerk - 480 * k, y: -60 * easeOut(Math.min(1, k * 2.5)), turn: 5 * jerk - 40 * ramp(k, 0, 0.45), held: true, walks: t > pull };
}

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
/** With this many bets a flag is only a face, or they would hide the people. The ruler has the numbers, so they fly just above it. */
const SMALL: FlagSize = { w: 46, h: 40, pole: 62 };
/** More than this many on the sofa, and there are two sofas. */
const ONE_ROW = 5;

export const isCrowd = (onSofa: number): boolean => onSofa > ONE_ROW;
export const flagSize = (bets: number): FlagSize => (isCrowd(bets) ? SMALL : FLAG);

export interface Planted extends Bet {
  x: number;
  /** Which way it flies: 1 to the right. Near the wing it has to fly left. */
  way: 1 | -1;
  /** 0 is the lowest. Of flags that are close together the outermost pole is the highest, so that no pole stands in front of a face. */
  level: number;
  /** Degrees. Two on the same second lean on each other. */
  lean: number;
}

/** Where every bet goes on the ruler. In the order of `bets`, which is the order in which they come down. */
export function plant(bets: readonly Bet[]): Planted[] {
  const { w } = flagSize(bets.length);
  const same = new Map<number, number>();
  const all = bets.map((b): Planted => {
    const n = same.get(b.bet) ?? 0;
    same.set(b.bet, n + 1);
    return { ...b, x: at(b.bet) + n * 5, way: 1, level: 0, lean: n ? (n % 2 ? 5 : -5) : 0 };
  });
  // From the right wing inwards: whoever stands in front of a flag that flies left has to fly left too.
  const inwards = [...all].sort((a, b) => b.x - a.x);
  inwards.forEach((f, i) => {
    const next = inwards[i - 1];
    if (f.x + w > WINGS.right - 6 || (next && next.way < 0 && next.x - f.x < w)) f.way = -1;
  });
  const span = (f: Planted) => (f.way > 0 ? [f.x, f.x + w] : [f.x - w, f.x]);
  const done: Planted[] = [];
  for (const f of [...inwards.filter((f) => f.way < 0).reverse(), ...inwards.filter((f) => f.way > 0)]) {
    const [from, to] = span(f);
    const near = done.filter((d) => span(d)[0] < to + 4 && from < span(d)[1] + 4);
    f.level = near.length ? (Math.max(...near.map((d) => d.level)) + 1) % 4 : 0;
    done.push(f);
  }
  return all;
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
