/**
 * Where everything stands in the lobby, for a phone of any height and for one
 * to eight people. Pure arithmetic, in units of <PocketScene>: 390 across.
 *
 * There are two ways to look at the place. While people talk, the lobby is the
 * upper half of the phone, with everybody else in it, and my own table is the
 * lower half. When there is nothing left to tap, it is the whole phone and I am
 * in it as well.
 */

export const WIDE = 390;

/** One wing chair with somebody in it. (x, y) is the floor in the middle under it. */
export interface Spot {
  x: number;
  y: number;
  /** A chair is 200 wide and 235 high at 1. */
  k: number;
  /** Room for a name and a number, in units. */
  room: number;
  /** 0 is the row at the back. */
  row: number;
}

/** Something that stands in the lobby: the middle of its foot, and its size. */
export interface Thing {
  x: number;
  y: number;
  k: number;
}

export interface Plan {
  h: number;
  /** Where the picture of the lobby ends and my table begins. All of the phone if there is no table. */
  floor: number;
  /** Where the wall meets the floor. */
  horizon: number;
  spots: Spot[];
  desk: Thing & { /** With all the keys behind it. */ rack: boolean };
  clock: Thing;
  lamps: Thing[];
  /** The middle of its foot, on the desk. It ends the evening, so nobody may sit in front of it. */
  bell: Thing;
  /** The founder of the hotel, in oil. Only where there is wall to hang him on. */
  portrait: Thing | null;
  /** Where the edge of a table begins that nobody sits at. Only where there would be nothing but floor in front of everybody. */
  near: number | null;
}

/** From the floor to the top of a chair, and of the tallest head in it, at size 1. */
const CHAIR = 228;
/** A name and a pile under a chair. */
const LABEL = 19;

/** How many sit in each row, from the back. Read like a page. */
function rowsOf(n: number, tall: boolean): number[] {
  if (!tall) return n <= 3 ? [n] : n === 4 ? [2, 2] : n === 5 ? [2, 3] : n === 6 ? [3, 3] : [3, 4];
  return n <= 3 ? [n] : n === 4 ? [2, 2] : n === 5 ? [3, 2] : n === 6 ? [3, 3] : n === 7 ? [2, 3, 2] : [3, 3, 2];
}

function spotsIn(n: number, top: number, bottom: number, tall: boolean): Spot[] {
  const rows = rowsOf(n, tall);
  const each = (bottom - top) / rows.length;
  // Everybody is the same size, or the front row would look like the important one.
  const k = Math.min((each - LABEL) / CHAIR, ...rows.map((m) => (WIDE - 8) / m / 196), n === 1 ? 1.02 : tall ? 0.95 : 0.8);
  return rows.flatMap((m, row) => {
    const wide = Math.min((WIDE - 8) / m, Math.max(210 * k, rows.length === 1 ? 0 : m === 2 ? 172 : 122));
    return Array.from({ length: m }, (_, i) => ({ x: WIDE / 2 + (i - (m - 1) / 2) * wide, y: bottom - (rows.length - 1 - row) * each - LABEL, k, room: wide, row }));
  });
}

export interface Lower {
  /** The one line of text. */
  line: number;
  lineHigh: number;
  /** Who did it? */
  who: number;
  whoHigh: number;
  /** My newspaper, and what else I can do. */
  mine: number;
  mineHigh: number;
}

/** My own table: what lies where on it, from the top. */
export function lowerOf(h: number): Lower {
  const more = Math.min(1, Math.max(0, (h - 525) / 91));
  const mineHigh = 60 + 8 * more;
  const whoHigh = 134 + 24 * more;
  const lineHigh = 48 + 2 * more;
  const mine = h - mineHigh - 5 - 5 * more;
  const who = mine - whoHigh - 4;
  return { mine, mineHigh, who, whoHigh, line: who - lineHigh - 1, lineHigh };
}

/** The lobby above my table, with the `n` others in it. */
export function talkPlan(h: number, n: number): Plan {
  const floor = lowerOf(h).line - 3;
  const crowd = n > 3;
  // With three or four at the back the bell can only stand over their heads.
  const top = !crowd ? 40 : n < 6 ? 6 : 22;
  // My table bulges up a little in the middle, and a name has to stay clear of it.
  const spots = spotsIn(Math.max(1, n), top, floor - 7, false);
  if (n <= 1) spots[0] = { ...spots[0], x: 120 };
  return dress(h, floor, n, spots);
}

/** Everybody, on the whole phone, below a line of text of `head` units. */
export function fullPlan(h: number, n: number, head = 78): Plan {
  const rows = rowsOf(n, true).length;
  // One row of people on a tall phone has a lot of carpet in front of it.
  const bottom = rows === 1 ? Math.min(h - 40, head + 330) : h - 14;
  const plan = dress(h, h, n + 1, spotsIn(n, rows === 1 ? bottom - 260 : head, bottom, true));
  return rows === 1 ? { ...plan, near: bottom + 36 } : plan;
}

/** The furniture around them. The bell ends the evening, so it always stands where it can be seen: over their heads, or between two of them. */
function dress(h: number, floor: number, n: number, spots: Spot[]): Plan {
  const back = spots.filter((s) => s.row === 0);
  const { k, y } = back[0];
  const brow = y - CHAIR * k;
  const horizon = Math.round(Math.max(64, brow + 0.42 * CHAIR * k));
  const foot = horizon + 6;
  const base = { h, floor, horizon, spots, near: null };
  if (n <= 1) {
    const top = foot - 74;
    return {
      ...base,
      desk: { x: 318, y: foot, k: 1.2, rack: false },
      bell: { x: 346, y: top, k: 1.5 },
      clock: { x: 246, y: horizon + 3, k: Math.min(1, (horizon - 4) / 156) },
      lamps: [{ x: 18, y: y - 40, k: 0.96 }],
      portrait: { x: 304, y: top - 52, k: Math.min(1, (top - 14) / 88) },
    };
  }
  if (back.length === spots.length || floor === h) {
    // One row, or the whole phone: the desk stands behind them like an altar.
    const top = Math.max(40, brow - (back.length === 2 ? 4 : 12));
    const dk = Math.min(1.6, (foot - top) / 62);
    return {
      ...base,
      desk: { x: WIDE / 2, y: foot, k: dk, rack: true },
      bell: { x: WIDE / 2, y: foot - 62 * dk, k: 1.5 },
      clock: { x: 356, y: horizon + 3, k: Math.min(1, (horizon - 12) / 156) },
      lamps: [{ x: 26, y: y - 30, k: Math.min(1, k * 1.2) }],
      portrait: horizon > 150 && (floor < h || brow > 160) ? { x: 44, y: Math.max(48, brow - 74), k: 0.86 } : null,
    };
  }
  // Two rows: there is only what can be seen between the chairs.
  const gap = (i: number) => (back[i].x + back[i + 1].x) / 2;
  const middle = back.length === 4 ? 1 : 0;
  const dk = Math.min(1.1, (foot - (back.length === 2 ? Math.max(40, brow + 8) : brow + 9)) / 62);
  return {
    ...base,
    desk: { x: gap(middle), y: foot, k: dk, rack: true },
    bell: { x: gap(middle), y: foot - 62 * dk, k: 1.2 },
    clock: { x: back.length === 2 ? 364 : gap(middle + 1), y: horizon + 3, k: Math.min(0.9, (horizon - 6) / 156) },
    lamps: back.length === 2 ? [{ x: 20, y: y - 26, k: Math.min(0.9, k * 1.1) }] : [{ x: 6, y: y - 20, k: Math.min(0.8, k * 1.15) }, { x: WIDE - 6, y: y - 20, k: Math.min(0.8, k * 1.15) }],
    portrait: null,
  };
}
