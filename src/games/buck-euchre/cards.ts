/**
 * Buck Euchre's idea of a pack: it grows with the table, and the two jacks of
 * the trump colour are the best cards in it. Holds no secrets, so screens may
 * import it.
 */

import { cardName, pack, rankValue, RANKS, SUITS, type Card, type Rank, type Suit } from "@/cards/cards";
import type { TrickRules } from "@/cards/tricks";
import { isLeft, isRight, suitIn, twin, type Card as EuchreCard } from "@/games/euchre/cards";

export const HAND_SIZE = 5;

/** The lowest card in the pack, by the number of players. With two to four it is the pack of Euchre itself. */
const LOWEST: Readonly<Record<number, Rank>> = { 5: "8", 6: "7", 7: "6", 8: "4" };

/** Low to high: enough of them for five cards each and one to turn up. */
export const ranksFor = (players: number): readonly Rank[] => RANKS.slice(RANKS.indexOf(LOWEST[players] ?? "9"));

export const packFor = (players: number): Card[] => pack({ ranks: ranksFor(players) });

// Euchre's own pack stops at the nine. What it knows about jacks holds for any pack.
const known = (card: Card) => card as EuchreCard;

/** The suit a card counts as: the other jack of the trump colour is a trump. */
export const suitWith = (card: Card, trumps: Suit): Suit => suitIn(known(card), trumps);

/** Strength within its own suit: the number on it up to 14 for an ace, then 15 and 16 for the two jacks. */
export function height(card: Card, trumps: Suit): number {
  if (isRight(known(card), trumps)) return 16;
  return isLeft(known(card), trumps) ? 15 : rankValue(card);
}

/** For the shared trick rules: what follows what, and what beats what. */
export const trickRules = (trumps: Suit): TrickRules => ({ trumps, suit: (c) => suitWith(c, trumps), rank: (c) => height(c, trumps) });

/** The two best cards of the hand: the jack of trumps, and the other jack of its colour. */
export const bowersOf = (trumps: Suit): { right: Card; left: Card } => ({ right: `J${trumps}`, left: `J${twin(trumps)}` });

/** Sorted for holding: trumps first with the two jacks in front, then by suit from high to low. */
export function sorted(cards: readonly Card[], trumps: Suit): Card[] {
  const place = (c: Card) => (suitWith(c, trumps) === trumps ? -1 : SUITS.indexOf(suitWith(c, trumps)));
  return [...cards].sort((a, b) => place(a) - place(b) || height(b, trumps) - height(a, trumps));
}

/** "jack of diamonds, the second-best trump", for people who forget about the jacks. Any other card is just its name. */
export function fullName(card: Card, trumps: Suit): string {
  const h = height(card, trumps);
  return h < 15 ? cardName(card) : `${cardName(card)}, ${h === 16 ? "the top trump" : "the second-best trump"}`;
}
