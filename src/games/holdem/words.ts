/** How the screens of Hold'em say who won what, and which cards did it. */

import type { Card } from "@/cards/cards";
import type { PlayerId, TableView } from "@/hub/contract";
import { bestHand, type Kind } from "./hands";
import type { PotResult } from "./rules";

/** The same table, with names that never break in two at the end of a line. */
export const unbroken = (table: TableView): TableView => ({
  ...table,
  who: (id) => {
    const seat = table.who(id);
    return { ...seat, name: seat.name.replaceAll(" ", "\u00a0") };
  },
});

/** How many of the five cards make a hand what it is. The others only break ties. */
export const CORE: Record<Kind, number> = { high: 1, pair: 2, pairs: 4, three: 3, straight: 5, flush: 5, house: 5, four: 4, "straight-flush": 5 };

/** Of the cards that count, the ones the hand is called after: the two nines of "a pair of nines". */
export const coreOf = (five: readonly Card[]): Card[] => five.slice(0, CORE[bestHand(five).kind]);

/** What the same people won together, out of one pot or several. */
export interface Share {
  who: PlayerId[];
  amount: number;
  /** In words. Null if nobody had to show, or if nobody else was in for it. */
  hand: string | null;
}

/** Everybody who won something, the best hand first. */
export function sharesOf(pots: readonly PotResult[]): Share[] {
  const shares = new Map<string, Share>();
  for (const { won, amount, hand } of pots) {
    const who = Object.keys(won);
    const before = shares.get(who.join());
    shares.set(who.join(), { who, amount: amount + (before?.amount ?? 0), hand: before?.hand ?? hand });
  }
  return [...shares.values()];
}

/** "a full house, three queens and two fours" to "a full house", where there is no room or the rest has been said. */
export const short = (hand: string): string => hand.split(",")[0];

export const winOrShare = (who: readonly PlayerId[]): string => (who.length > 1 ? "share" : "wins");
