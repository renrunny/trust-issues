/**
 * Where everybody and everything stands in Grandma's dining room, and what a
 * number looks like on two hands. Pure arithmetic, no React.
 *
 * The scene is 1216 x 640 units, 16 to the rem: this game shows its players
 * itself (`seating: "own"`), so it gets the room of the hub's player row too.
 */

import type { PlayerId } from "@/hub/contract";
import type { Rule, Story } from "./engine";

export const W = 1216;
export const H = 640;
/** The far edge of the table, where people come out from behind it, and the near one, where the cloth hangs down. */
export const EDGE = 478;
export const FRONT = 540;
/** The part of a figure (feet at 222) that the table hides. */
export const WAIST = 176;
/** Raised hands end this far above a figure's own 0. */
const REACH = 66;

export interface Spot {
  id: PlayerId;
  side: 0 | 1;
  /** The middle of the figure, the height at which it is cut off, and its size: 1 is 200 units wide. */
  x: number;
  y: number;
  k: number;
  /** Second row, on the step. */
  back: boolean;
  /** Their place card. */
  card: { x: number; y: number; w: number };
}

/** Something on the table. */
export interface PropSpot {
  x: number;
  y: number;
  k: number;
}

export interface Room {
  spots: Spot[];
  towers: PropSpot[];
  /** The total of each side, and the answer. */
  totals: { x: number; y: number }[];
  answer: { x: number; y: number };
  /** Size of those numbers in rem. */
  digits: number;
  candle: { x: number; y: number };
  /** Size of the tea cozy that goes over it on the last question. */
  cozy: number;
  glue: PropSpot;
  /** Where a side's own words go: under its people on the cloth, and above them. */
  half: { x: number; w: number }[];
  /** The step for the second row. */
  steps: { x: number; w: number; y: number }[];
}

/** One family on both sides of its tower. Two teams with their backs to each other, each with a tower at the far end. */
export function roomFor(sides: readonly (readonly PlayerId[])[]): Room {
  return sides.length > 1 ? teams(sides) : family(sides[0] ?? []);
}

/** Room for the tower, the candle, the glue and two numbers. */
const MIDDLE = 300;

function family(ids: readonly PlayerId[]): Room {
  const n = Math.max(1, ids.length);
  const slot = Math.min(292, (W - MIDDLE) / n);
  const k = Math.min(1.42, slot / 176);
  const left = Math.ceil(n / 2);
  const from = (W - n * slot - MIDDLE) / 2;
  const tower = from + left * slot + MIDDLE / 2;
  const spots = ids.map((id, i): Spot => {
    const x = from + (i + 0.5) * slot + (i >= left ? MIDDLE : 0);
    return { id, side: 0, x, y: EDGE, k, back: false, card: { x, y: 514, w: Math.min(slot - 5, 250) } };
  });
  return {
    spots,
    towers: [{ x: tower, y: 524, k: 1 }],
    // Two digits each, and no finger of whoever sits next to them touches one.
    totals: [{ x: tower - 80, y: 178 }],
    answer: { x: tower + 80, y: 178 },
    digits: 6.1,
    candle: { x: tower + 104, y: 524 },
    cozy: 1,
    glue: { x: tower - 104, y: 526, k: 1 },
    half: [{ x: tower, w: MIDDLE }],
    steps: [],
  };
}

const TEAM = { from: 146, to: 536 } as const;
/** Their towers stand at the far ends, with the number of plates under them. No place card comes closer than this: on the table to the tower, and on the cloth to the number. */
const END = { x: 74, table: 131, cloth: 118 } as const;

/** How high the step is that the second row stands on. */
const STEP = (k: number) => EDGE - 104 * k;
/** What somebody's hands are glued to: the table, or the step they stand on. */
export const under = (s: Spot): number => (s.back ? STEP(s.k) : EDGE) + 12;

function teams(sides: readonly (readonly PlayerId[])[]): Room {
  const most = Math.max(...sides.map((ids) => ids.length));
  const wide = TEAM.to - TEAM.from;
  const rows = most > 2;
  const k = most === 3 ? 0.86 : 0.74;
  const spots = sides.flatMap((ids, side) => {
    const n = Math.max(1, ids.length);
    const step = Math.min(wide / n, 150);
    // Where the last card on the table and the last one on the cloth end, from the tower inwards.
    const ends: Record<string, number> = {};
    return ids.map((id, i): Spot => {
      const at = TEAM.from + wide / 2 + (i - (n - 1) / 2) * step;
      const x = side ? W - at : at;
      // Every other one stands on the step behind the others, so that no hand hides a face.
      const back = rows && i % 2 === 0;
      // Their cards take turns on the table and on the cloth, so that there is room for a name. The middle of the table stays free.
      const row = (n - 1 - i) % 2 === 0 ? "cloth" : "table";
      // The one at the tower gets the most: that is where the names were cut off.
      const w = ends[row] ? Math.min(2 * step - 2, 170) : Math.min(2 * step + 12, 192);
      const card = Math.max(at, (ends[row] ?? END[row] - 4) + 4 + w / 2);
      ends[row] = card + w / 2;
      return { id, side: side as 0 | 1, x, y: EDGE - (back ? 150 * k : 0), k, back, card: { x: side ? W - card : card, y: row === "cloth" ? 566 : 510, w } };
    });
  });
  const side = (at: number) => [at, W - at];
  return {
    spots,
    towers: side(END.x).map((x) => ({ x, y: 524, k: 0.86 })),
    totals: side(END.x - 2).map((x) => ({ x, y: 262 })),
    answer: { x: W / 2, y: 190 },
    digits: 5.6,
    candle: { x: W / 2, y: 522 },
    cozy: 0.72,
    // Small, or its brush pokes somebody in the eye.
    glue: { x: W / 2 + 62, y: 524, k: 0.74 },
    half: side((TEAM.from + TEAM.to) / 2 - 24).map((x) => ({ x, w: 520 })),
    steps: rows ? side((TEAM.from + TEAM.to) / 2).map((x) => ({ x, w: wide + 24, y: STEP(k) })) : [],
  };
}

/** Where a spot on somebody (in figure units) is in the scene. */
export const onStage = (s: Spot, at: { x: number; y: number }): { x: number; y: number } => ({ x: s.x + (at.x - 100) * s.k, y: s.y + (at.y - WAIST) * s.k });
/** The top of a pair of raised hands. */
export const handsTop = (s: Spot): number => s.y - (WAIST + REACH) * s.k;

/* ------------------------------------------------------------------ */
/* Plates                                                              */
/* ------------------------------------------------------------------ */

/** The tallest a tower gets. */
const TALL = 196;
export const PLATE = { rx: 59, ry: 12.5 } as const;
export const thickness = (plates: number): number => Math.min(16, TALL / Math.max(1, plates));

/** How far off center each plate is. Always the same ones, so that the family gets to know its tower. */
const CROOKED = [0, 2, -1.5, 1, 2.5, -2, 0.5, 3, -1, 1.5, -2.5, 2, 0, -3, 1, 2.5, -1.5, 3, -0.5, 2, -2, 1.5, 0, -1, 2.5, -2, 1, 3, -1.5, 0.5, 2, -2.5, 1, 0, -1, 2];
export const crooked = (i: number): number => CROOKED[i % CROOKED.length];

/** Where the next plate of a tower of `plates` would lie, in the tower's own units. */
export const topOf = (plates: number): { x: number; y: number } => ({ x: crooked(plates), y: -plates * thickness(plates) - 6 });

/* ------------------------------------------------------------------ */
/* Fingers                                                             */
/* ------------------------------------------------------------------ */

/** What each hand shows, as the person in front of you holds them up: their right hand is on your left. Null is a hand that stays down. */
export interface Two {
  l: number | null;
  r: number | null;
  /** The left hand is worth ten, or nothing. */
  ten?: boolean;
}

/** The usual way to show a number: one hand first, then the other. With a left hand worth ten: that one, and the right for the rest. */
export function onHands(n: number, rule: Rule | null): Two {
  if (rule === "tens") return { l: n % 10 > 5 ? 5 : n % 10, r: n >= 10 ? 5 : 0, ten: true };
  return n <= 5 ? { l: n, r: null } : { l: 5, r: n - 5 };
}

/** The number of the first picture: something for the hands in the room, and not shared out evenly. */
export const introNumber = (people: number): number => (people <= 2 ? 13 : people === 3 ? 21 : 26);

/** Some way to show `total` with `n` people. */
export function share(total: number, n: number): number[] {
  const lean = [3, -1, -3, 1, 0];
  const out = Array.from({ length: n }, (_, i) => Math.min(10, Math.max(0, Math.floor(total / n) + (n > 1 ? lean[i % lean.length] : 0))));
  for (let i = 1, k = 0; k < 200 && out.reduce((a, b) => a + b, 0) !== total; i = (i + 1) % n, k++) {
    const off = total - out.reduce((a, b) => a + b, 0);
    if (off > 0 && out[i] < 9) out[i]++;
    else if (off < 0 && out[i] > 0) out[i]--;
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Who looks at whom                                                   */
/* ------------------------------------------------------------------ */

/** Whoever the picture after the words is about. */
export function starsOf(story: Story): PlayerId[] {
  switch (story.kind) {
    case "solo":
    case "until":
      return [story.who];
    case "both":
      return story.who;
    case "had":
    case "stared":
    case "worse":
      return story.who ? [story.who] : [];
    default:
      return [];
  }
}
