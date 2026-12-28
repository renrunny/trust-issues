/**
 * How the cups go up, second by second. The rules wait this long, the TV counts
 * along, and the phones keep the answer to themselves until the TV has got there.
 */

/** All cups are off and everybody can see the dice. */
export const CUPS_UP = 1;
/** From the last die that counts to the verdict. */
const HOLD = 0.6;
/** What there is to say afterwards: the verdict, and each line about somebody going out or a ghost. */
const VERDICT = 4;
const LINE = 2.2;

/** From one die that counts to the next. Quicker when there are many, so that nobody waits long for the answer. */
function stepOf(count: number): number {
  return Math.min(0.45, 3 / Math.max(count, 1));
}

/** When each of the dice that count lights up, then when the verdict falls, then when each further line is read. */
export function countBeats(count: number, lines = 0): number[] {
  const dice = Array.from({ length: count }, (_, i) => CUPS_UP + i * stepOf(count));
  const verdict = verdictAt(count);
  return [...dice, verdict, ...Array.from({ length: lines }, (_, i) => verdict + VERDICT + i * LINE - LINE / 2)];
}

/** Seconds from the cups going up to knowing who was right. */
export function verdictAt(count: number): number {
  return CUPS_UP + count * stepOf(count) + HOLD;
}

/** How long the cups stay up. */
export function liftSeconds(count: number, lines: number): number {
  return Math.ceil(verdictAt(count) + VERDICT + lines * LINE);
}

/**
 * The same on phones alone. From seven seconds up the hub doubles it and puts "Carry on" under the picture, so it is never
 * less than that: a button that is sometimes missing would say how many there are before they are counted.
 */
export function pocketLiftSeconds(count: number, lines: number): number {
  return Math.max(7, Math.ceil(liftSeconds(count, lines) * 0.65));
}
