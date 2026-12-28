/**
 * The breakfast counter on a phone that lies flat: what is where, in the units
 * of <PocketScene> (390 wide, whatever height is left). Pure arithmetic.
 *
 * Three toasters stand one above the other, two slots each. Whatever comes out
 * of one stays in the room above its own slot, flag included: from the slot up
 * to the feet of the next toaster. So nothing that has a number on it is ever
 * in front of anything else that has one.
 */

import { memberOf } from "@/components/cast/Character";
import { clamp } from "@/party/rules";
import type { Dash } from "./engine";

export const WIDE = 390;
export const MIDDLE = WIDE / 2;
/** The middle of the left and of the right slot. */
export const SLOTS = [110, 280] as const;
/** A phone with less room than this is a small one. */
const SMALL = 560;

export interface Plan {
  h: number;
  small: boolean;
  /** The line of the slots of each toaster: everything that pops up ends here. */
  rows: readonly [number, number, number];
  /** From the line of the slots down to the toaster's feet. */
  front: number;
  /** From the line of the slots up to the next toaster. */
  zone: number;
  /** How much of somebody shows at the top number. */
  tall: number;
  /** The height of a flag. */
  flag: number;
  /** The edge of the counter that is nearest to me. My plate stands on it. */
  home: number;
}

export function planOf(h: number): Plan {
  const small = h < SMALL;
  const rim = Math.round(clamp(h * 0.074, 38, 58));
  const front = Math.round(clamp(h * 0.062, 32, 48));
  const step = (h - rim - 3) / 3;
  const zone = Math.round(step - front - 2);
  const flag = Math.round(clamp(zone * 0.42, 54, 72));
  const home = h - rim;
  const row = (i: number) => Math.round(home - (2 - i) * step - front);
  return { h, small, rows: [row(0), row(1), row(2)], front, zone, flag, tall: zone - flag + 4, home };
}

/** The middle of a slot, on its line. Spots are counted like words on a page. */
export const slotAt = (plan: Plan, spot: number): { x: number; y: number; row: 0 | 1 | 2 } => {
  const row = Math.floor(spot / 2) as 0 | 1 | 2;
  return { x: SLOTS[spot % 2], y: plan.rows[row], row };
};

/** The band between the first toaster and the second one's heads, where the words go while everybody waits for the last ones. */
export function bandOf(plan: Plan): { y: number; h: number } {
  const from = plan.rows[0] + plan.front + 5;
  return { y: from, h: Math.min(104, plan.rows[1] - 0.68 * plan.tall - from - 8) };
}

/* ------------------------------------------------------------------ */
/* How somebody fits a slot                                            */
/* ------------------------------------------------------------------ */

/** Where everybody in the cast begins, and how wide they are with their handles, tails and brims. In figure units, in the order of the cast. */
const SPAN: readonly (readonly [x: number, w: number])[] = [
  [60, 80], [48, 104], [37, 126], [52, 96], [14, 169], [40, 139], [44, 113], [22, 166],
  [44, 112], [31, 139], [49, 126], [26, 148], [40, 120], [14, 140], [34, 132], [34, 134],
  [42, 144], [36, 145], [48, 133], [34, 132], [45, 145], [30, 156], [40, 148], [42, 118],
  [27, 147], [36, 128], [34, 130], [20, 160], [16, 168], [52, 125], [36, 133], [40, 118],
];
/** Nobody gets wider than this, or they would touch whoever is in the other slot. */
const WIDEST = 160;
/** And this is how wide they are at the top number, give or take. */
const FAT = 150;

/** 0: too hot. 1 to 4: the four numbers. */
export type Size = 0 | 1 | 2 | 3 | 4;
const TALLER: readonly number[] = [0.72, 0.72, 0.81, 0.91, 1];
const FATTER: readonly number[] = [0.62, 0.65, 0.77, 0.89, 1];

export interface Fit {
  /** The body, as a stretch around its middle and its chin, which is on the line of the slot. */
  fx: number;
  fy: number;
  /** The middle of the body and its chin, in figure units. */
  mid: number;
  chin: number;
  /** The face keeps its shape: it only gets larger. */
  face: { x: number; y: number; kx: number; ky: number };
  /** The top of the head, from the slot. */
  crown: { x: number; y: number };
  /** Where a hand holds on to the edge of the slot, left and right of its middle. */
  hand: number;
}

const middleOf = (index: number): number => {
  const [x, w] = SPAN[index % SPAN.length];
  const { l, r } = memberOf(index).arms;
  return ((l + r) / 2) * 0.55 + (x + w / 2) * 0.45;
};
/** Everything below this line is in the toaster. */
const chinOf = (index: number): number => memberOf(index).face.y + 46 * memberOf(index).face.s;

/** `fat`: how wide they get at their widest, if it isn't a slot that they have to fit. */
export function fitOf(index: number, size: Size, tall: number, fat = FAT): Fit {
  const m = memberOf(index);
  const [, span] = SPAN[index % SPAN.length];
  const arms = m.arms.r - m.arms.l + 16;
  const [mid, chin] = [middleOf(index), chinOf(index)];
  const widest = Math.min(1.5, fat / ((arms + span) / 2), ((fat / FAT) * WIDEST) / span);
  const fx = widest * FATTER[size];
  const fy = (tall * TALLER[size]) / (chin - m.crown.y);
  const kx = Math.min(fx * 1.05, fy * 1.35);
  return {
    fx,
    fy,
    mid,
    chin,
    face: { x: (m.face.x - mid) * fx, y: (m.face.y - chin) * fy, kx: kx * m.face.s, ky: fy * 1.04 * m.face.s },
    crown: { x: clamp((m.crown.x - mid) * fx, -14, 14), y: (m.crown.y - chin) * fy },
    hand: Math.min(81, (arms / 2) * fx + 3),
  };
}

/** While they are too hot only their eyes show: so far down are they, from where they will be with their first number. */
export const hotDip = (fit: Fit): number => Math.max(0, -fit.face.y - 19 * fit.face.ky);

/* ------------------------------------------------------------------ */
/* Fingers                                                             */
/* ------------------------------------------------------------------ */

/** So close to somebody counts as them. */
const REACH = 72;
/** A fingertip is about this large. Whatever lies there beyond that is a palm, and reaches farther. */
const TIP = 16;

/**
 * Does a finger at (x, y), `r` thick, touch whoever is in this slot? From the
 * middle of the body up to the number, because that is what people aim at, and
 * never as far as the toaster above. Generous towards the edge of the phone:
 * there is nobody else out there, and fingers that come over from next door
 * land short.
 */
export function touches(plan: Plan, spot: number, x: number, y: number, r: number): boolean {
  const { zone, tall, flag } = plan;
  const slot = slotAt(plan, spot);
  if (y < slot.y - zone) return false;
  const out = spot % 2 ? x > slot.x : x < slot.x;
  const dx = (x - slot.x) * (out ? 0.55 : 1);
  const [top, body] = [slot.y - tall - flag / 2, slot.y - tall * 0.42];
  const dy = Math.max(0, y - body, top - y);
  return Math.hypot(dx, dy) <= REACH + Math.max(0, r - TIP);
}

/* ------------------------------------------------------------------ */
/* Dashes                                                              */
/* ------------------------------------------------------------------ */

/** How far beyond the edge a runner is out of sight. */
const PAST = 74;

/**
 * Whoever sets off hops from the plate over the lowest toaster, and everybody
 * runs behind it: so nobody ever gets in front of somebody who is sitting in
 * one. The hop takes this share of the first stretch, and as soon as their
 * feet are over the edge of the toaster they change sides.
 */
const HOP = 0.3;

/** A dash, and on which side of my plate it begins, if two of mine set off at the same time. */
export interface Run extends Dash {
  side: -1 | 0 | 1;
}
/** So far from the middle of the plate. */
const BESIDE = 46;
/** Nobody jumps higher than this, or their head would be behind the hub's bar. */
const HEADROOM = 98;

/** Two of the same person have to look like two from the start: next to each other, each on the side it is going to. */
export const sideBySide = (dashes: readonly Dash[]): Run[] =>
  dashes.map((d) => {
    const twin = d.from === "home" ? dashes.find((o) => o.n !== d.n && o.from === "home" && Math.abs(o.start - d.start) < 0.4) : undefined;
    if (!twin) return { ...d, side: 0 };
    const pull = (x: Dash) => (x.to === "left" ? -2 : x.to === "right" ? 2 : x.spot !== null && x.spot % 2 ? 1 : -1);
    return { ...d, side: (pull(d) - pull(twin) || d.n - twin.n) < 0 ? -1 : 1 };
  });

/** Over the right edge or from the left one: 1. The other way: -1. 0 stays at home. */
export const wayOf = ({ from, to }: Pick<Dash, "from" | "to">): -1 | 0 | 1 => (to === "right" || from === "left" ? 1 : to === "left" || from === "right" ? -1 : 0);

export interface Step {
  /** Where the feet are. */
  x: number;
  y: number;
  /** How far it has jumped: 1 is in the slot. */
  air: number;
  way: -1 | 0 | 1;
  /** Still on this side of the lowest toaster. */
  front: boolean;
}

/** Where a runner is, `k` of the way along one stretch: 0 to 1. */
export function dashAt(plan: Plan, dash: Pick<Run, "from" | "to" | "spot" | "side">, k: number): Step {
  const { rows, front: high, home } = plan;
  const edge = (side: "left" | "right") => (side === "left" ? -PAST : WIDE + PAST);
  /** Feet behind the lowest toaster: from the waist up they can be seen. */
  const lane = rows[2] + 8;
  const hop = dash.from === "home" ? Math.min(1, k / HOP) : 1;
  /** On the ground, `steps` little steps after the hop. */
  const ground = (steps: number) => (hop < 1 ? home + 8 + (lane - home - 8) * hop - (high / 2 + 28) * Math.sin(hop * Math.PI) : lane - Math.abs(Math.sin(steps * Math.PI)) * 9);
  const on = (x: number, y: number, way: Step["way"]): Step => ({ x, y, air: 0, way, front: hop < 0.5 && y > rows[2] });
  const way = wayOf(dash);
  const from = dash.from === "home" ? MIDDLE + dash.side * BESIDE : edge(dash.from);
  if (dash.to !== "slot") {
    const run = dash.from === "home" ? k * (0.55 + 0.45 * k) : k;
    return on(from + (edge(dash.to) - from) * run, ground(k * 2.5), way);
  }
  const slot = slotAt(plan, dash.spot ?? 0);
  // At home there is time for a run-up. Coming from next door there isn't.
  const off = dash.from === "home" ? 0.42 : 0.38;
  if (k < off) {
    const run = k / off;
    const x = from + (MIDDLE - from) * run;
    if (way) return on(x, ground(run * 2), way);
    // Away from the slot, and back towards it.
    const left = slot.x < MIDDLE;
    return on(x + (left ? 62 : -62) * Math.sin(run * Math.PI), ground(run * 2), run < 0.5 === left ? 1 : -1);
  }
  /* Up between the two columns, and only then across: nobody jumps through a number that somebody is just reading. */
  const j = (k - off) / (1 - off);
  const peak = Math.max(HEADROOM, slot.y - plan.tall - 18);
  const clear = slot.y + 24;
  const up = 1 - (1 - Math.min(1, j / 0.72)) ** 2;
  const y = j < 0.72 ? lane + (peak - lane) * up : peak + (slot.y + 6 - peak) * ((j - 0.72) / 0.28) ** 2;
  const across = j < 0.72 ? 0.7 * Math.max(0, (clear - y) / (clear - peak)) ** 1.4 : 0.7 + 0.3 * Math.min(1, (j - 0.72) / 0.12);
  return { x: MIDDLE + (slot.x - MIDDLE) * across, y, air: j, way, front: false };
}

/* ------------------------------------------------------------------ */
/* Racks                                                               */
/* ------------------------------------------------------------------ */

export interface RackPlan {
  h: number;
  /** From the top: the sentence for all, the racks, the sentence for me, and what comes next. */
  line: { y: number; h: number };
  /** Where the first row begins, and how high each of them is. */
  top: number;
  row: number;
  mine: { y: number; h: number };
  next: { y: number; h: number };
  /** A rack: where it starts, how wide it is, how high a slice of the top number gets. */
  x: number;
  w: number;
  slice: number;
  /** The plate that the slices stand on. */
  base: number;
  /** The name is beside the rack, in so much room. 0: it is on the plate. */
  label: number;
  /** How wide a head may be, and how high. */
  face: number;
  head: number;
}

/** `longest`: the longest name, in ems. `show`: after the last round there is nothing to ask, and the racks get the whole phone. */
export function racksOf(h: number, n: number, longest: number, show: boolean): RackPlan {
  const small = h < SMALL;
  const line = { y: 9, h: small ? 50 : 62 };
  const talk = (small ? 116 : 142) + (n < 5 ? 26 : 0);
  const next = { y: h - talk - 7, h: talk };
  const mine = { y: next.y - (small ? 42 : 52), h: small ? 38 : 46 };
  // Room for a crown: over the first head, and over all of them unless it is so tight that a face would be nothing.
  const tight = n > 6;
  const from = line.y + line.h + (show ? 26 : tight ? 16 : 24);
  const to = show ? h - 18 : mine.y - 8;
  const row = Math.min(show ? 170 : 128, (to - from) / n);
  const top = from + (to - from - row * n) / 2;
  // Seven or eight racks have no room for a plate with a name on it. There it stands beside them.
  const label = row < 56 ? clamp(longest * 13.4 + 10, 62, 88) : 0;
  const base = label ? 7 : 22;
  const face = clamp(row * 0.98, 38, 96);
  const x = face + 14 + label;
  return { h, line, top, row, mine, next, x, w: WIDE - x - (label ? 54 : 66), slice: Math.min(show ? 62 : 56, row - base - (label ? 5 : 9)), base, label, face, head: Math.min(row - 6 - (show || tight ? 0 : 0.2 * face), face * 0.96) };
}

/** The last picture of the game: whoever won sits on their rack, and the others stand below. */
export interface EndPlan {
  line: { y: number; h: number };
  /** The lower edge of the slices that the winner sits on. */
  floor: number;
  /** How high the slices are, and so the seat. */
  pile: number;
  /** The plate under them. */
  base: number;
  /** From the seat up to the sentence. */
  room: number;
  /** The shelf of the others, and how high their heads are. */
  shelf: number;
  head: number;
}

export function endOf(h: number, others: number): EndPlan {
  const small = h < SMALL;
  const line = { y: 9, h: small ? 54 : 66 };
  // Below that is the hub's own button, now and then.
  const low = h - (small ? 78 : 88);
  const head = others ? (small ? 56 : others > 5 ? 62 : 74) : 0;
  const shelf = low - 46;
  const base = small ? 34 : 40;
  const floor = (others ? shelf - head - 16 : low - 10) - base;
  const pile = small ? 46 : 58;
  return { line, floor, pile, base, room: floor - pile - line.y - line.h - 6, shelf, head };
}
