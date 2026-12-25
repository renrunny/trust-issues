/** The farmyard on the TV: where the pen stands, and where next to it there is bare ground for a sign. In scene units. */

import { GATE_HALF, type Box, type Field } from "./field";
import { K, VIEW, type At } from "./scene";

/** The pen and its gate. */
export function penOf(map: Field) {
  const { x, y, w, h, side } = map.pen;
  return { x: x * K, y: y * K, w: w * K, h: h * K, side, upright: side === "left" || side === "right", gx: map.pen.gate[0] * K, gy: map.pen.gate[1] * K, half: GATE_HALF * K };
}

/** How much of the yard the farmhouse takes. */
const HOUSE = { w: 128, h: 118 };

/** The farmhouse stands at the far end of the longer half of the yard, so that the ground next to the pen stays free. Its foot. */
export function houseAt(map: Field): At {
  const p = penOf(map);
  if (p.upright) return { x: p.side === "left" ? 66 : VIEW.w - 66, y: p.y > VIEW.h - p.y - p.h ? 112 : VIEW.h - 14 };
  return { x: p.x > VIEW.w - p.x - p.w ? 66 : VIEW.w - 66, y: p.side === "top" ? 122 : VIEW.h - 16 };
}

/** Bare ground next to the pen. A sign in here hides nobody. */
export interface Plot extends Box {
  /** The corner it begins in, so that a sign knows which way to grow. */
  x0: "left" | "right";
  y0: "top" | "bottom";
}

export function besidePen(map: Field): Plot {
  const p = penOf(map);
  if (p.upright) {
    const above = p.y;
    const below = VIEW.h - p.y - p.h;
    const house = above > below ? "above" : "below";
    const [freeAbove, freeBelow] = [above - (house === "above" ? HOUSE.h : 4), below - (house === "below" ? HOUSE.h : 4)];
    const x0 = p.side === "left" ? "left" : "right";
    if (freeAbove > freeBelow) return { x: p.x + 6, y: above - freeAbove, w: p.w - 12, h: freeAbove - 14, x0, y0: "bottom" };
    return { x: p.x + 6, y: p.y + p.h + 8, w: p.w - 12, h: freeBelow - 8, x0, y0: "top" };
  }
  const before = p.x;
  const after = VIEW.w - p.x - p.w;
  const [freeBefore, freeAfter] = [before - (before > after ? HOUSE.w : 8), after - (before > after ? 8 : HOUSE.w)];
  const y0 = p.side === "top" ? "top" : "bottom";
  if (freeBefore > freeAfter) return { x: before - freeBefore, y: p.y + 8, w: freeBefore - 10, h: p.h - 16, x0: "right", y0 };
  return { x: p.x + p.w + 10, y: p.y + 8, w: freeAfter - 10, h: p.h - 16, x0: "left", y0 };
}

/** The light Kevin is going to on the last bark: on the corner of the pen, over everybody's head. Its foot. */
export function lampAt(map: Field): At {
  const p = penOf(map);
  if (p.upright) return { x: p.side === "left" ? p.x + 24 : p.x + p.w - 24, y: p.y + 8 };
  return { x: p.x > VIEW.w - p.x - p.w ? p.x + p.w + 22 : p.x - 22, y: p.side === "top" ? 92 : p.y + 58 };
}
