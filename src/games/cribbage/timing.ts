/**
 * Cribbage: how a hand is counted, second by second. The rules and the screens
 * keep to the same times, so this file is safe to import from both.
 */

/** The cards lie there before the first line is said. */
export const FIRST_LINE = 0.9;
/** From one line to the next, unless there are so many that nobody would wait for them. */
const NEXT_LINE = 0.7;
const ALL_LINES = 3.8;
/** With everything counted, the sum stays up. */
const LOOK = 2.1;

/** Seconds between two lines of a hand that has this many. */
export const lineEvery = (lines: number): number => Math.min(NEXT_LINE, ALL_LINES / Math.max(1, lines));

/** When all of them have been said, and the sentence about it all can come (`show.verdict`). */
export const verdictAt = (lines: number): number => FIRST_LINE + lines * lineEvery(lines);

/** How long a hand with this many lines is on show. Always under seven seconds, or the hub would take it for a page to read. */
export const showSeconds = (lines: number): number => verdictAt(lines) + LOOK;
