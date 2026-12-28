/** Ninety-Nine: what a card does to the count. */

import { rankName, rankOf, type Card } from "@/cards/cards";

export const LIMIT = 99;
/** What a ten takes off. */
const TEN_OFF = 10;

/** What an ace may count. */
export type Ace = 1 | 11;

/** One way to play a card. */
export interface Way {
  /** For an ace: what it is played as. Null for all other cards. */
  as: Ace | null;
  /** What the count becomes. */
  total: number;
}

/**
 * The cards that always fit, whatever the count is: four, nine, ten and king.
 * They are worth keeping for the end.
 */
export const isSaver = (card: Card): boolean => "49TK".includes(rankOf(card));

/** The least it can make of a number card, an ace, a jack or a queen, whether that fits or not. */
export function leastOf(card: Card, count: number): number {
  const rank = rankOf(card);
  return count + (rank === "A" ? 1 : rank === "J" || rank === "Q" ? 10 : Number(rank));
}

/** Every way to play this card on this count, the lowest first. Empty if it doesn't fit. */
export function waysFor(card: Card, count: number): Way[] {
  const rank = rankOf(card);
  if (rank === "K") return [{ as: null, total: LIMIT }];
  if (rank === "4" || rank === "9") return [{ as: null, total: count }];
  // There is no less than nothing.
  if (rank === "T") return [{ as: null, total: Math.max(0, count - TEN_OFF) }];
  const ways: Way[] =
    rank === "A" ? [{ as: 1, total: count + 1 }, { as: 11, total: count + 11 }] : [{ as: null, total: count + (rank === "J" || rank === "Q" ? 10 : Number(rank)) }];
  return ways.filter((w) => w.total <= LIMIT);
}

export const fits = (card: Card, count: number): boolean => waysFor(card, count).length > 0;

/** "a queen", "an ace" */
export function aCard(card: Card): string {
  const name = rankName(rankOf(card));
  return `${/^[ae]/.test(name) ? "an" : "a"} ${name}`;
}
