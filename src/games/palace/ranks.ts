/**
 * What goes on what in Palace: three is lowest, ace highest, suits don't
 * matter, and twos and tens go on anything. Holds no secrets, so screens may
 * import it.
 */

import { RANKS, rankOf, rankValue, type Card, type Rank } from "@/cards/cards";
import { countName } from "@/games/president/sets";

/** Goes on anything, and anything goes on it. */
export const RESET: Rank = "2";
/** Goes on anything, and burns the pile. */
export const BURN: Rank = "T";
/** With "low sevens": what comes after it has to be as low, or lower. */
export const LOW: Rank = "7";
/** This many of a rank on top of each other burn the pile as well. */
export const FOUR = 4;

/** Both of the cards you never get stuck with. */
export const isSpecial = (card: Card): boolean => rankOf(card) === RESET || rankOf(card) === BURN;

/** How much people like to hold a card: 3 to 14 for its rank, a two 15 and a ten 16, because those two go on anything. */
export const valueOf = (card: Card): number => (rankOf(card) === BURN ? 16 : rankOf(card) === RESET ? 15 : rankValue(card));

/** Whether a card may go on a pile with this rank on top. Null for an empty pile. */
export function goesOn(card: Card, top: Rank | null, lowSevens: boolean): boolean {
  if (top === null || top === RESET || isSpecial(card)) return true;
  if (lowSevens && top === LOW) return rankValue(card) <= 7;
  return rankValue(card) >= RANKS.indexOf(top) + 2;
}

/** How many cards of the same rank lie on top of each other, counted from the top. */
export function alikeOnTop(pile: readonly Card[]): number {
  let n = 0;
  while (n < pile.length && rankOf(pile[pile.length - 1 - n]) === rankOf(pile[pile.length - 1])) n++;
  return n;
}

/** A pile that burns: a ten on top, or four of a kind. */
export const burns = (pile: readonly Card[]): boolean => pile.length > 0 && (rankOf(pile.at(-1)!) === BURN || alikeOnTop(pile) >= FOUR);

/** "a nine", "an ace" */
export const oneOf = (rank: Rank): string => countName(rank, 1);

/** What fits on this rank, twos and tens aside: "a nine or higher", "a king or an ace", "an ace". Null: anything does. */
export function whatFits(top: Rank | null, lowSevens: boolean): string | null {
  if (top === null || top === RESET) return null;
  if (lowSevens && top === LOW) return "a seven or lower";
  const higher = RANKS.slice(RANKS.indexOf(top)).filter((r) => r !== BURN);
  if (higher.length > 2) return `${oneOf(top)} or higher`;
  return higher.map(oneOf).join(" or ");
}
