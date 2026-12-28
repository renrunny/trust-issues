/** Buck Euchre: a finished hand, what it does to everybody's points, and how that is said. */

import type { Suit } from "@/cards/cards";
import { by } from "@/games/_shared/play";
import type { PlayerId } from "@/hub/contract";

/** On top for staying in without winning a trick. */
export const BUCKED = 5;
/** Off for being the only one who stays in. */
export const ALONE = 3;

/** One finished hand, as it is written on the score sheet. */
export interface HandRecord {
  trumps: Suit;
  dealer: PlayerId;
  /** Who stayed in, in seat order. Just one if nobody else dared, and then no card was played. */
  in: PlayerId[];
  /** Nobody could drop out, because a club was turned up. */
  dirty: boolean;
  /** Tricks, for everybody. 0 for those who were out. */
  taken: Record<PlayerId, number>;
  /** What the hand did to everybody's points: -2 for two tricks, 5 for being bucked, 0 for staying out. Lower is better. */
  change: Record<PlayerId, number>;
}

/** What a player who stayed in gets for this many tricks. */
export const changeFor = (tricks: number): number => (tricks ? -tricks : BUCKED);

/** Writes a hand down. Whoever is in alone takes three off without a trick. */
export function scored(played: Omit<HandRecord, "change">): HandRecord {
  const change: HandRecord["change"] = {};
  for (const id of Object.keys(played.taken)) {
    if (!played.in.includes(id)) change[id] = 0;
    else change[id] = played.in.length === 1 ? -ALONE : changeFor(played.taken[id]);
  }
  return { ...played, change };
}

/** Who stayed in for nothing, in seat order. */
export const buckedIn = (hand: HandRecord): PlayerId[] => (hand.in.length === 1 ? [] : hand.in.filter((id) => !hand.taken[id]));

/** "{p1}", "{p1} and {p2}", "{p1}, {p2} and {p3}" */
export const listed = (ids: readonly PlayerId[]): string => (ids.length < 2 ? ids.map(by).join("") : `${ids.slice(0, -1).map(by).join(", ")} and ${by(ids.at(-1)!)}`);

/** What a hand comes to, in one line. */
export function scoreLine(hand: HandRecord): string {
  if (hand.in.length === 1) return `${by(hand.in[0])} was the only one in, and takes ${ALONE} off.`;
  const bucked = buckedIn(hand);
  if (!bucked.length) return `Everybody${hand.dirty ? "" : " who stayed in"} took a trick. Nobody is bucked.`;
  const are = `${bucked.length > 2 ? `${bucked.length} people` : listed(bucked)} ${bucked.length > 1 ? "are" : "is"} bucked`;
  const five = hand.in.find((id) => hand.taken[id] === 5);
  if (five) return `${by(five)} takes all five tricks, and ${are}.`;
  return `${are}: ${BUCKED} points on top${bucked.length > 1 ? " for each" : ""}.`;
}
