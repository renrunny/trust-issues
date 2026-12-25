/**
 * Where every tile of the line lies on the TV.
 *
 * The first tile lies in the middle. One arm grows to the right and turns down
 * at the edge, the other grows to the left and turns up, so the two can never
 * meet and no tile ever has to move over for another. Everything is measured
 * in halves of a tile: a tile is 2 by 1, and a double lies across.
 */

import type { End, Placed } from "./rules";

export interface Spot {
  placed: Placed;
  /** The middle of the tile. */
  x: number;
  y: number;
  /** Lying on its side. */
  lying: boolean;
  /** The numbers as they are seen: left and right, or top and bottom. */
  a: number;
  b: number;
}

interface At {
  x: number;
  y: number;
}

export interface Layout {
  spots: Spot[];
  /** Where the next tile would begin, on either side. */
  marks: Record<End, At>;
  /** Beside each mark, clear of the line: room for what a tile paid there. */
  beside: Record<End, At>;
  /** The middle and the size of it all. */
  x: number;
  y: number;
  w: number;
  h: number;
}

/** How far an arm may reach before it turns. */
const REACH = 8.4;
/** Air between two tiles. */
const GAP = 0.07;
/** From one row to the next: a double sticks out on both sides of its row. */
const ROW = 2.24;
/** From the end of the last tile to the middle of the mark. */
const MARK = 0.72;

type Laid = { x: number; y: number; lying: boolean; /** The end that matches is on the left or on top. */ inFirst: boolean };

/** Lays the tiles of one arm, going right from `start`. */
function arm(doubles: readonly boolean[], start: number): { laid: Laid[]; mark: At; turning: boolean } {
  const laid: Laid[] = [];
  let edge = start;
  let y = 0;
  let dir = 1;
  /** The middle of the tile that turns the corner, while the next one goes under it. */
  let corner: number | null = null;
  for (const double of doubles) {
    if (corner !== null) {
      y += ROW;
      dir = -dir;
      laid.push({ x: double ? corner : corner + dir * 0.5, y, lying: true, inFirst: dir > 0 });
      edge = corner + dir * ((double ? 1 : 1.5) + GAP);
      corner = null;
    } else if (!double && dir * edge + 2 > REACH) {
      corner = edge + dir * 0.5;
      laid.push({ x: corner, y: y + (ROW - 1) / 2, lying: false, inFirst: true });
    } else {
      const long = double ? 1 : 2;
      laid.push({ x: edge + (dir * long) / 2, y, lying: !double, inFirst: dir > 0 });
      edge += dir * (long + GAP);
    }
  }
  const mark = corner === null ? { x: edge + dir * (MARK - GAP), y } : { x: corner, y: y + (ROW + 1) / 2 + MARK };
  return { laid, mark, turning: corner !== null };
}

const isDouble = (p: Placed): boolean => p.left === p.right;

export function layOut(line: readonly Placed[], first: number): Layout {
  const start = isDouble(line[first]) ? 0.5 : 1;
  const after = line.slice(first + 1);
  const before = line.slice(0, first).reverse();
  const right = arm(after.map(isDouble), start + GAP);
  const left = arm(before.map(isDouble), start + GAP);

  const spots: Spot[] = [
    ...before.map((placed, i) => {
      // The same arm, turned half round.
      const { x, y, lying, inFirst } = left.laid[i];
      return { placed, x: -x, y: -y, lying, a: inFirst ? placed.left : placed.right, b: inFirst ? placed.right : placed.left };
    }),
    { placed: line[first], x: 0, y: 0, lying: !isDouble(line[first]), a: line[first].left, b: line[first].right },
    ...after.map((placed, i) => {
      const { x, y, lying, inFirst } = right.laid[i];
      return { placed, x, y, lying, a: inFirst ? placed.left : placed.right, b: inFirst ? placed.right : placed.left };
    }),
  ];
  const marks = { left: { x: -left.mark.x, y: -left.mark.y }, right: right.mark };
  const beside = (mark: At, turning: boolean): At => (turning ? { x: mark.x - Math.sign(mark.x) * 1.05, y: mark.y } : { x: mark.x, y: mark.y - 0.82 });

  const boxes = [...spots.map((s) => ({ x: s.x, y: s.y, w: s.lying ? 1 : 0.5, h: s.lying ? 0.5 : 1 })), ...Object.values(marks).map((m) => ({ ...m, w: 0.6, h: 0.6 }))];
  const x0 = Math.min(...boxes.map((b) => b.x - b.w));
  const x1 = Math.max(...boxes.map((b) => b.x + b.w));
  const y0 = Math.min(...boxes.map((b) => b.y - b.h));
  const y1 = Math.max(...boxes.map((b) => b.y + b.h));
  return { spots, marks, beside: { left: beside(marks.left, left.turning), right: beside(marks.right, right.turning) }, x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0 };
}
