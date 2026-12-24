/**
 * Spades: what a hand is worth, and when a match is over. Only sums, no state.
 */

import { by, cap, some } from "@/games/_shared/play";
import type { PlayerId } from "@/hub/contract";

/** For every trick bid, won or lost. */
const TRICK_POINTS = 10;
const NIL_POINTS = 100;
/** This many bags cost FINE. */
const BAG_LIMIT = 10;
const FINE = 100;
/** A side that falls this far has lost the match. */
export const FLOOR = -200;

/** Seats 0 and 2 are side 0, seats 1 and 3 are side 1. */
export type Side = 0 | 1;
export const SIDES: readonly Side[] = [0, 1];

/** One line of a side's sum at the end of a hand. */
export interface ScoreLine {
  /** Ids in braces, like the news. */
  text: string;
  points: number;
}

/** How one side did in one hand. */
export interface SideScore {
  /** Both bids added up. A nil adds nothing. */
  bid: number;
  /** Tricks the two of them took. */
  won: number;
  /** They took at least what they bid. */
  made: boolean;
  /** Tricks beyond the bid, when it was made. */
  extra: number;
  /** One for each nil bid on this side. */
  nils: { id: PlayerId; made: boolean; won: number }[];
  /** The sum, spelled out. The points add up to `total`. */
  lines: ScoreLine[];
  /** What the bags cost, because there were ten of them on the books: 0, 100 or 200. */
  fine: number;
  /** What the hand was worth. */
  total: number;
  /** The side's score before and after. */
  before: number;
  after: number;
  /** Bags on the books before and after. Ten of them are swapped for the fine. */
  bagsBefore: number;
  bagsAfter: number;
}

/** Adds up one side's hand. `before` is where they stood when it was dealt. */
export function scoreSide(partners: { id: PlayerId; bid: number; won: number }[], before: { score: number; bags: number }): SideScore {
  const bids = partners.reduce((sum, p) => sum + p.bid, 0);
  // The tricks of a broken nil still count for the partner.
  const won = partners.reduce((sum, p) => sum + p.won, 0);
  const made = won >= bids;
  const extra = made ? won - bids : 0;
  const bags = before.bags + extra;
  const fine = Math.floor(bags / BAG_LIMIT) * FINE;
  const nils = partners.filter((p) => p.bid === 0).map((p) => ({ id: p.id, made: p.won === 0, won: p.won }));

  const lines: ScoreLine[] = [];
  if (bids) lines.push({ text: `Bid ${bids}, won ${won}`, points: bids * (made ? TRICK_POINTS : -TRICK_POINTS) });
  if (extra) lines.push({ text: cap(some(extra, "bag")), points: extra });
  for (const nil of nils) {
    lines.push(
      nil.made
        ? { text: `${by(nil.id)} bid nil and took nothing`, points: NIL_POINTS }
        : { text: `${by(nil.id)} bid nil and took ${some(nil.won, "trick")}`, points: -NIL_POINTS },
    );
  }
  if (fine) lines.push({ text: fine === FINE ? "The tenth bag" : "The tenth bag, twice", points: -fine });

  const total = lines.reduce((sum, line) => sum + line.points, 0);
  return {
    bid: bids,
    won,
    made,
    extra,
    nils,
    lines,
    fine,
    total,
    before: before.score,
    after: before.score + total,
    bagsBefore: before.bags,
    bagsAfter: bags % BAG_LIMIT,
  };
}

/** Whether these scores end the match, and who has won it. Null: another hand is needed. */
export function endingOf(scores: readonly [number, number], target: number | null): { winner: Side | null } | null {
  const [a, b] = scores;
  const winner: Side | null = a === b ? null : a > b ? 0 : 1;
  if (target === null) return { winner };
  // Level when it should have been over: one more hand settles it.
  if (winner === null) return null;
  return Math.max(a, b) >= target || Math.min(a, b) <= FLOOR ? { winner } : null;
}

/** "minus 40" rather than a dash, which gets lost on a TV. */
export function inWords(n: number): string {
  return n < 0 ? `minus ${-n}` : `${n}`;
}
