/**
 * Which thumb turns the dial, and what number it means. No React in here: the
 * dial passes on where the fingers are, and gets the seconds back.
 */

import { LIMIT } from "./engine";

/** Distances from the middle, in parts of the dial's width: nothing in here, and on the ring from here on. */
const HUB = 0.13;
const RING = 0.24;

interface Knob {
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

/** A second finger has to slide this far, in parts of the dial's width, before the dial believes that it is meant. */
const SLIDES = 0.05;

interface Grip {
  /** A finger lands, or has moved. Is the dial now in its hand ("press"), or still ("slide")? */
  land(finger: number, x: number, y: number): "press" | null;
  move(finger: number, x: number, y: number): "press" | "slide" | null;
  leave(finger: number): void;
  /** Some phones forget to say that a finger has gone. */
  only(there: readonly number[]): void;
}

/**
 * Whoever holds a phone in both hands has more than one finger on the dial.
 * The first one turns it, until another one slides. One that only touches the
 * dial changes nobody's bet, and one that rests on it doesn't stop the other.
 */
export function createGrip(): Grip {
  let turns: number | null = null;
  /** Where each of them came down, and for the one that turns it, where it has got to. */
  const at = new Map<number, { x: number; y: number }>();
  const leave = (finger: number) => {
    at.delete(finger);
    if (turns === finger) turns = null;
  };
  return {
    leave,
    only(there) {
      for (const finger of [...at.keys()]) if (!there.includes(finger)) leave(finger);
    },
    land(finger, x, y) {
      at.set(finger, { x, y });
      if (turns !== null) return null;
      turns = finger;
      return "press";
    },
    move(finger, x, y) {
      const from = at.get(finger);
      if (!from || (turns !== finger && Math.hypot(x - from.x, y - from.y) < SLIDES)) return null;
      at.set(finger, { x, y });
      if (turns === finger) return "slide";
      turns = finger;
      return "press";
    },
  };
}
