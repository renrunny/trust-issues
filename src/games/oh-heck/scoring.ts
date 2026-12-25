/** Oh Heck: a finished hand, what everybody gets for it, and how that is said. */

import type { Suit } from "@/cards/cards";
import { by } from "@/games/_shared/play";
import type { PlayerId } from "@/hub/contract";

/** For being exactly right, before the tricks are added. */
const RIGHT_POINTS = 10;
/** What a grudge bet pays or costs. */
const GRUDGE_POINTS = 5;

/** One finished hand, as it is written on the score sheet. */
export interface HandRecord {
  /** Cards each, and so the number of tricks. */
  size: number;
  trumps: Suit;
  dealer: PlayerId;
  /** What everybody said. */
  bids: Record<PlayerId, number>;
  /** What everybody took. */
  taken: Record<PlayerId, number>;
  /** Who bet on whom to miss. Only those who named somebody are in here. */
  grudges: Record<PlayerId, PlayerId>;
  /** For this hand, the grudge bet included, so it can be below zero. */
  points: Record<PlayerId, number>;
}

/** Exactly right: ten and your tricks. Anything else: nothing. */
export const pointsFor = (said: number, took: number): number => (said === took ? RIGHT_POINTS + took : 0);

/** Writes a hand down, with the points for everybody's own number and for their bet on somebody else's. */
export function scored(played: Omit<HandRecord, "points">): HandRecord {
  const hand: HandRecord = { ...played, points: {} };
  for (const id of Object.keys(hand.bids)) hand.points[id] = pointsFor(hand.bids[id], hand.taken[id]) + (betIn(hand, id)?.points ?? 0);
  return hand;
}

/** Who got it exactly right in a finished hand, in seat order. */
export const rightIn = (hand: HandRecord): PlayerId[] => Object.keys(hand.bids).filter((id) => hand.bids[id] === hand.taken[id]);

/** What somebody's grudge bet came to, or null if they named nobody. */
export function betIn(hand: HandRecord, who: PlayerId): { on: PlayerId; missed: boolean; points: number } | null {
  const on = hand.grudges[who];
  if (!on) return null;
  const missed = hand.bids[on] !== hand.taken[on];
  return { on, missed, points: missed ? GRUDGE_POINTS : -GRUDGE_POINTS };
}

/** "Only {p2} got it right." */
export function scoreLine(hand: HandRecord): string {
  const right = rightIn(hand);
  const wrong = Object.keys(hand.bids).filter((id) => !right.includes(id));
  if (!right.length) return "Nobody got it right. Oh heck.";
  if (!wrong.length) return "Everybody got it right. Not an oh heck in the house.";
  if (right.length === 1) return `Only ${by(right[0])} got it right, for ${pointsFor(hand.bids[right[0]], hand.taken[right[0]])} points.`;
  if (wrong.length === 1) return `Everybody got it right except ${by(wrong[0])}.`;
  return `${right.slice(0, -1).map(by).join(", ")} and ${by(right.at(-1)!)} got it right.`;
}

/** "{p2} said {p3} would miss, and was right. 5 points." Null if they named nobody. */
export function betLine(hand: HandRecord, who: PlayerId): string | null {
  const bet = betIn(hand, who);
  if (!bet) return null;
  return `${by(who)} said ${by(bet.on)} would miss, and was ${bet.missed ? "right" : "wrong"}. ${GRUDGE_POINTS} points${bet.missed ? "" : " off"}.`;
}

/** All the grudge bets of a hand in one line, or null if there were none. */
export function betsLine(hand: HandRecord): string | null {
  const who = Object.keys(hand.grudges);
  if (who.length <= 1) return who.length ? betLine(hand, who[0]) : null;
  const right = who.filter((id) => betIn(hand, id)!.missed).length;
  const verdict = right === who.length ? "All of them were" : right > 1 ? `${right} of them were` : right ? "One of them was" : "Not one of them was";
  return `${who.length} grudges come out. ${verdict} right.`;
}
