/** Which bids are higher than the one on the table, and how to say so. */

import { cap } from "@/games/_shared/play";
import { bidOnTable, diceInPlay, type Bid, type House, type State } from "./engine";
import type { Raise } from "./rules";
import { bidWords, diceWords, faceName } from "./words";

/** The numbers that may be bid. */
function facesToBid(house: House): number[] {
  return house.wild ? [2, 3, 4, 5, 6] : [1, 2, 3, 4, 5, 6];
}

/** The fewest dice of this number that beat the bid on the table. May be more than there are dice. */
function fewestToBid(face: number, bid: Bid | null): number {
  if (!bid) return 1;
  return face > bid.face ? bid.count : bid.count + 1;
}

/** Why this bid can't be made, or null if it can. */
export function whyNot(count: number, face: number, s: State, house: House): string | null {
  const bid = bidOnTable(s);
  const max = diceInPlay(s);
  if (!facesToBid(house).includes(face)) return "Ones are wild, so nobody can bid on them. Pick two to six.";
  if (count > max) return `There are only ${max} dice under all the cups.`;
  if (count >= fewestToBid(face, bid)) return null;
  const rule = raiseRule(bid!, max);
  return rule ? `That isn't higher than ${bidWords(bid!)}. You need ${rule}.` : "Nobody can bid higher than that. It's time to call.";
}

/** "more than 3 dice, or 3 dice of a number higher than four". Empty when nothing is higher. */
function raiseRule(bid: Bid, max: number): string {
  const more = bid.count < max ? `more than ${diceWords(bid.count)}` : null;
  const higher = bid.face < 6 ? `${diceWords(bid.count)} of a number higher than ${faceName(bid.face)}` : null;
  return [more, higher].filter(Boolean).join(", or ");
}

export function raiseFor(s: State, holds: Record<number, number>, house: House): Raise | null {
  const bid = bidOnTable(s);
  const max = diceInPlay(s);
  const faces = [1, 2, 3, 4, 5, 6].map((face) => {
    const from = fewestToBid(face, bid);
    if (!facesToBid(house).includes(face)) return { face, from: null, why: whyNot(from, face, s, house) };
    if (from > max) return { face, from: null, why: `You would need ${from} dice for that, and there are only ${max}.` };
    return { face, from, why: null };
  });
  const open = faces.flatMap(({ face, from }) => (from === null ? [] : [{ face, from, spare: holds[face] - from }]));
  if (!open.length) return null;
  // The number this player holds most of, compared with what they would have to bid.
  const best = open.reduce((a, b) => (b.spare > a.spare ? b : a));
  const rule = bid ? raiseRule(bid, max) : "any number of dice";
  return {
    max,
    faces,
    suggest: { count: Math.max(best.from, holds[best.face]), face: best.face },
    rule: `${cap(rule)}.`,
  };
}
