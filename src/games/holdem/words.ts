/** How the screens of Hold'em say who won what. */

import type { PlayerId } from "@/hub/contract";
import type { PotResult } from "./rules";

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
