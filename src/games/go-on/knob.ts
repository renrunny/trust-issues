/**
 * What number a thumb on the dial means. No React in here: the dial passes on
 * where the thumb is, and gets the seconds back.
 */

import { LIMIT } from "./engine";

/** Distances from the middle, in parts of the dial's width: nothing in here, and on the ring from here on. */
const HUB = 0.13;
const RING = 0.24;

export interface Knob {
  /** A thumb lands on a dial that shows `value`. */
  press(x: number, y: number, value: number | null): number | null;
  /** It slides. (0, 0) is the middle, y goes down. */
  slide(x: number, y: number): number | null;
}

export function createKnob(): Knob {
  let value: number | null = null;
  let from: { x: number; y: number } | null = null;
  /** It has slid past the top, and the dial is holding on to that end. */
  let end: 1 | typeof LIMIT | null = null;

  const slide = (x: number, y: number): number | null => {
    const before = from;
    from = { x, y };
    // Straight in the middle points nowhere: nobody gets a number they didn't choose.
    if (Math.hypot(x, y) < HUB) {
      end = null;
      return value;
    }
    const angle = Math.round((((Math.atan2(x, -y) * 180) / Math.PI + 360) % 360) / 6) % LIMIT;
    if (before && before.x < 0 !== x < 0) {
      // Along the ring past the top it stops, instead of jumping from a minute to nothing. Straight across the middle is no such thing.
      const crossed = before.y + ((y - before.y) * before.x) / (before.x - x);
      end = crossed < -RING && end === null ? (x < 0 ? 1 : LIMIT) : null;
    }
    // A quarter past it, they mean where their thumb is.
    if (end === LIMIT ? angle > 15 : angle > 0 && angle < 45) end = null;
    return (value = end ?? (angle || ((value ?? LIMIT) < 30 ? 1 : LIMIT)));
  };

  return {
    slide,
    press(x, y, shown) {
      value = shown;
      from = end = null;
      return slide(x, y);
    },
  };
}
