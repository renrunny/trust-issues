/** Where things are on the felt. Everything is in rem, counted from the middle of the table. */

import { seatSpot } from "@/games/_shared/Table";

export interface Spot {
  x: number;
  y: number;
}

/** The floor below the strip, and how much of its width is left beside the wall of house rules. */
export const FLOOR = { width: 76, besideWall: 59.5, height: 35.2 } as const;

/** The felt in tables.css: how far it is from the edge of its box, and how round its corners are. */
const FELT = { x: 0.115, y: 0.11, corner: 12 } as const;
/** Arrows run a little inside the rim, and further in when the plates cover it. */
const rim = (n: number): number => (n > 6 ? 4.2 : 2.7);
/** A plate hangs by its own percentage, so its middle never quite gets to the edge. */
const PLATE = { width: 12.5, height: 8.6 } as const;

/** Where seat `i` of `n` sits, in percent. A little further out than usual, because the middle holds two piles and a sign. */
export function seatAt(i: number, n: number): Spot {
  const { x, y } = seatSpot(i, n);
  return { x: Math.min(100, Math.max(0, 50 + (x - 50) * 1.12)), y };
}

/** Roughly the middle of a player's plate. */
export function plateAt(i: number, n: number, width: number): Spot {
  const at = seatAt(i, n);
  return { x: ((at.x - 50) / 100) * (width - PLATE.width), y: ((at.y - 50) / 100) * (FLOOR.height - PLATE.height) };
}

/** With seven, the plates in the upper corners leave no room on the rim, so the arrows there come this much closer. */
const CORNER = 0.89;

/** From `from` to `to`, shortened to a step of one. */
function unit(x: number, y: number): Spot {
  const length = Math.hypot(x, y) || 1;
  return { x: x / length, y: y / length };
}

/**
 * The spot on the rim between two neighbours, and which way is clockwise there, in degrees.
 * Found by walking out from the middle until the rim is reached: it is a rectangle with round corners.
 */
export function betweenSeats(i: number, n: number, width: number): Spot & { turn: number } {
  const a = plateAt(i, n, width);
  const b = plateAt((i + 1) % n, n, width);
  const way = unit(a.x + b.x, a.y + b.y);
  const r = FELT.corner - rim(n);
  // Half of the straight parts.
  const flat = { x: width * (0.5 - FELT.x) - FELT.corner, y: FLOOR.height * (0.5 - FELT.y) - FELT.corner };
  const outside = (t: number): Spot => ({ x: Math.max(0, Math.abs(way.x * t) - flat.x), y: Math.max(0, Math.abs(way.y * t) - flat.y) });
  let near = 0;
  let far = width;
  for (let step = 0; step < 24; step++) {
    const t = (near + far) / 2;
    const { x, y } = outside(t);
    if (Math.hypot(x, y) < r) near = t;
    else far = t;
  }
  const { x, y } = outside(near);
  // Straight out from the rim, and then a quarter turn to the right.
  const out = { x: x * Math.sign(way.x), y: y * Math.sign(way.y) };
  const reach = near * (n > 6 && (i === 2 || i === 4) ? CORNER : 1);
  return { x: way.x * reach, y: way.y * reach, turn: (Math.atan2(out.x, -out.y) * 180) / Math.PI };
}
