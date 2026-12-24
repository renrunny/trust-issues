/** How bids are said out loud. No secrets and no rules, so the screens may import it too. */

import { some } from "@/games/_shared/play";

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

/** "one die", "9 dice" */
export function diceWords(n: number): string {
  return some(n, "die", "dice");
}

/** "Ana", "Ana and Bo", "Ana, Bo and Cy" */
export function listWords(names: readonly string[]): string {
  return names.length <= 1 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}
