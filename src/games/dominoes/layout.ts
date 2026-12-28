/**
 * Where every tile of the line lies.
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

/** How far an arm may reach before it turns, on the TV. */
const REACH = 8.4;
/** Air between two tiles. */
const GAP = 0.07;
/** From one row to the next: a double sticks out on both sides of its row. */
const ROW = 2.24;
/** The same if the doubles lie along the line like all the others. */
const FLAT_ROW = 1.3;
/** How big a mark is on the TV. */
const MARK = 1;
/** Air between the last tile and the mark. */
const SPACE = 0.22;

type Laid = { x: number; y: number; lying: boolean; /** The end that matches is on the left or on top. */ inFirst: boolean };

interface Way {
  /** How far to go before turning. */
  reach: number;
  /** How big the mark is. */
  mark: number;
  /** Doubles lie along the line. It is less of a picture, but far more tiles fit in the same room. */
  flat: boolean;
}

/** Lays the tiles of one arm, going right from `start`. */
function arm(doubles: readonly boolean[], start: number, { reach, mark: size, flat }: Way): { laid: Laid[]; mark: At; turning: boolean } {
  const row = flat ? FLAT_ROW : ROW;
  /** From the end of the last tile to the middle of the mark. */
  const away = SPACE + size / 2;
  /** A big mark hangs lower than its row, or it would lie on the row before, or on the other arm's mark at the end of that. */
  const sink = Math.max(0, size / 2 - Math.min(row - (flat ? 0.5 : 1) - 0.1, row / 2 - 0.04));
  const laid: Laid[] = [];
  let edge = start;
  let y = 0;
  let dir = 1;
  /** The middle of the tile that turns the corner, while the next one goes under it. */
  let corner: number | null = null;
  for (const double of doubles) {
    if (corner !== null && flat) {
      // Beside the lower half of the one that turned.
      y += row;
      dir = -dir;
      laid.push({ x: corner + dir * (1.5 + GAP), y, lying: true, inFirst: dir > 0 });
      edge = corner + dir * (2.5 + 2 * GAP);
      corner = null;
    } else if (corner !== null) {
      y += row;
      dir = -dir;
      laid.push({ x: double ? corner : corner + dir * 0.5, y, lying: true, inFirst: dir > 0 });
      edge = corner + dir * ((double ? 1 : 1.5) + GAP);
      corner = null;
    } else if (!double && dir * edge + 2 > reach) {
      corner = edge + dir * 0.5;
      laid.push({ x: corner, y: y + (flat ? row / 2 : (row - 1) / 2), lying: false, inFirst: true });
    } else {
      const long = double ? 1 : 2;
      laid.push({ x: edge + (dir * long) / 2, y, lying: !double, inFirst: dir > 0 });
      edge += dir * (long + GAP);
    }
  }
  const mark = corner === null ? { x: edge + dir * (away - GAP), y: y + sink } : { x: corner, y: y + (flat ? row / 2 + 1 : (row + 1) / 2) + away };
  return { laid, mark, turning: corner !== null };
}

const isDouble = (p: Placed): boolean => p.left === p.right;

/** The `way` is for a phone, where the line folds to the room there is and the ends are big enough for a thumb. */
export function layOut(line: readonly Placed[], first: number, { reach = REACH, mark = MARK, flat = false }: Partial<Way> = {}): Layout {
  const across = (p: Placed) => !flat && isDouble(p);
  const start = across(line[first]) ? 0.5 : 1;
  const after = line.slice(first + 1);
  const before = line.slice(0, first).reverse();
  const right = arm(after.map(across), start + GAP, { reach, mark, flat });
  const left = arm(before.map(across), start + GAP, { reach, mark, flat });

  const spots: Spot[] = [
    ...before.map((placed, i) => {
      // The same arm, turned half round.
      const { x, y, lying, inFirst } = left.laid[i];
      return { placed, x: -x, y: -y, lying, a: inFirst ? placed.left : placed.right, b: inFirst ? placed.right : placed.left };
    }),
    { placed: line[first], x: 0, y: 0, lying: !across(line[first]), a: line[first].left, b: line[first].right },
    ...after.map((placed, i) => {
      const { x, y, lying, inFirst } = right.laid[i];
      return { placed, x, y, lying, a: inFirst ? placed.left : placed.right, b: inFirst ? placed.right : placed.left };
    }),
  ];
  const marks = { left: { x: -left.mark.x, y: -left.mark.y }, right: right.mark };
  const beside = (at: At, turning: boolean): At => (turning ? { x: at.x - Math.sign(at.x) * (mark / 2 + 0.55), y: at.y } : { x: at.x, y: at.y - (mark / 2 + 0.32) });

  const boxes = [...spots.map((s) => ({ x: s.x, y: s.y, w: s.lying ? 1 : 0.5, h: s.lying ? 0.5 : 1 })), ...Object.values(marks).map((m) => ({ ...m, w: mark / 2 + 0.1, h: mark / 2 + 0.1 }))];
  const x0 = Math.min(...boxes.map((b) => b.x - b.w));
  const x1 = Math.max(...boxes.map((b) => b.x + b.w));
  const y0 = Math.min(...boxes.map((b) => b.y - b.h));
  const y1 = Math.max(...boxes.map((b) => b.y + b.h));
  return { spots, marks, beside: { left: beside(marks.left, left.turning), right: beside(marks.right, right.turning) }, x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0 };
}
