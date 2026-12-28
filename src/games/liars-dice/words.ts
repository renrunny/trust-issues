/** How bids are said out loud. No secrets and no rules, so the screens may import it too. */

import { cap, some } from "@/games/_shared/play";

const FACE_NAMES = ["", "one", "two", "three", "four", "five", "six"];

export interface Spoken {
  count: number;
  face: number;
}

/** "four", or "fours" for several. */
export function faceName(face: number, count = 1): string {
  const name = FACE_NAMES[face];
  if (count === 1) return name;
  return face === 6 ? "sixes" : `${name}s`;
}

/** "one four", "3 sixes" */
export function bidWords(bid: Spoken): string {
  return some(bid.count, faceName(bid.face), faceName(bid.face, 2));
}

/** "You hold 2 fours, ones included." `count` of my dice are good for this number, and `ones` of those are wild. */
export function holdWords(count: number, ones: number, face: number): string {
  if (count === 0) return `You hold no ${faceName(face, 0)}.`;
  // "One four, ones included" would send a beginner looking for a four they don't have.
  if (count === ones) return ones === 1 ? `Your one counts as a ${faceName(face)}.` : `Your ${ones} ones count as ${faceName(face, 2)}.`;
  if (count === 1 && face === 1) return "You hold a one.";
  return `You hold ${bidWords({ count, face })}${ones ? ", ones included" : ""}.`;
}

/** "one die", "9 dice" */
export function diceWords(n: number): string {
  return some(n, "die", "dice");
}

/** "9 dice are hidden." */
export function hiddenWords(n: number): string {
  return cap(`${diceWords(n)} ${n === 1 ? "is" : "are"} hidden.`);
}

/** "Ana", "Ana and Bo", "Ana, Bo and Cy" */
export function listWords(names: readonly string[]): string {
  return names.length <= 1 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

const NUMBERS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];

/** "Two are back!" */
export function backWords(n: number): string {
  return `${cap(NUMBERS[n] ?? String(n))} are back!`;
}

/** The way it is said out loud, for a button: "seven fours". */
export function sayBid(bid: Spoken): string {
  // "One two" is counting.
  return `${bid.count === 1 ? "a single" : (NUMBERS[bid.count] ?? bid.count)} ${faceName(bid.face, bid.count)}`;
}
