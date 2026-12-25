/**
 * President's idea of a pack: three is the lowest card, two the highest, suits
 * don't matter, and cards go down in sets of one rank. Also what to call those
 * sets in plain words. Holds no secrets, so screens may import it.
 */

import { RANKS, rankName, rankOf, type Card, type Rank } from "@/cards/cards";

/** Low to high: 3, 4, 5 and so on up to the ace, and then the two. */
export const ORDER: readonly Rank[] = [...RANKS.slice(1), RANKS[0]];

const valueOfRank = (rank: Rank): number => ORDER.indexOf(rank) + 3;

/** 3 for a three up to 14 for an ace, and 15 for a two. */
export const valueOf = (card: Card): number => valueOfRank(rankOf(card));

/** Twos sweep the pile at once, because nothing can beat them. */
export const sweepsAtOnce = (cards: readonly Card[]): boolean => rankOf(cards[0]) === "2";

/** All the cards of one rank in a hand. */
export interface Group {
  rank: Rank;
  value: number;
  cards: Card[];
}

/** A hand sorted into its ranks, low to high. */
export function groupsOf(cards: readonly Card[]): Group[] {
  return ORDER.map((rank) => ({ rank, value: valueOfRank(rank), cards: cards.filter((c) => rankOf(c) === rank) })).filter((g) => g.cards.length > 0);
}

export const sameRank = (cards: readonly Card[]): boolean => cards.every((c) => rankOf(c) === rankOf(cards[0]));

/* ------------------------------------------------------------------ */
/* In words                                                            */
/* ------------------------------------------------------------------ */

const COUNTS = ["no", "one", "two", "three", "four"];

/** "two" */
export const countWord = (n: number): string => COUNTS[n] ?? String(n);

/** "a queen", "an ace" */
function one(rank: Rank): string {
  return `${rank === "A" || rank === "8" ? "an" : "a"} ${rankName(rank)}`;
}

/** "queens", "sixes" */
function many(rank: Rank): string {
  return rank === "6" ? "sixes" : `${rankName(rank)}s`;
}

/** "a queen", "a pair of queens", "three queens" */
export function setName(rank: Rank, count: number): string {
  if (count === 1) return one(rank);
  return count === 2 ? `a pair of ${many(rank)}` : `${countWord(count)} ${many(rank)}`;
}

/** "a queen", "two queens": for buttons, and for what somebody holds. */
export const countName = (rank: Rank, count: number): string => (count === 1 ? one(rank) : `${countWord(count)} ${many(rank)}`);

/** What beats these cards: "a ten or higher", "two aces or two twos". Nothing beats twos, and nobody is ever asked to. */
export function whatBeats(cards: readonly Card[]): string {
  const higher = ORDER.slice(ORDER.indexOf(rankOf(cards[0])) + 1);
  if (higher.length > 2) return `${countName(higher[0], cards.length)} or higher`;
  return higher.map((rank) => countName(rank, cards.length)).join(" or ");
}

/** For cards that are no higher than the ones they should beat. */
export function tooLow(cards: readonly Card[], top: readonly Card[]): string {
  const same = valueOf(cards[0]) === valueOf(top[0]);
  return `${same ? "The same isn't enough" : "Too low"}. You need ${whatBeats(top)}.`;
}
