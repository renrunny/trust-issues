/** Thirty-One: what three cards are worth, and what four could become. No turns, no secrets. */

import { cardName, rankName, rankOf, SUIT_NAMES, SUITS, suitOf, without, type Card, type Rank, type Suit } from "@/cards/cards";

/** As good as it gets: an ace and two cards that count ten, in one suit. */
export const THIRTY_ONE = 31;
/** Better than anything but a 31. */
export const THREE_OF_A_KIND = 30.5;

/** What a hand counts, and which cards make it so. */
export interface Worth {
  /** 2 to 31. Three of a kind is 30.5. */
  value: number;
  /** The same for printing large: "21", "30½". */
  short: string;
  /** In words: "21 in hearts", "30½ with three queens". */
  text: string;
  /** The suit that counts. Null for three of a kind. */
  suit: Suit | null;
  /** The cards that count. The rest of the hand is worth nothing. */
  cards: Card[];
}

const POINTS: Record<Rank, number> = { "2": 2, "3": 3, "4": 4, "5": 5, "6": 6, "7": 7, "8": 8, "9": 9, T: 10, J: 10, Q: 10, K: 10, A: 11 };

/** Ace 11, court cards 10, the rest their number. */
export const pointsOf = (card: Card): number => POINTS[rankOf(card)];

const isTriple = (hand: readonly Card[]): boolean => hand.length === 3 && hand.every((c) => rankOf(c) === rankOf(hand[0]));

/** Only the number. The computer asks for it hundreds of times in one turn. */
export function valueOf(hand: readonly Card[]): number {
  if (isTriple(hand)) return THREE_OF_A_KIND;
  const sums: Record<Suit, number> = { S: 0, H: 0, C: 0, D: 0 };
  for (const card of hand) sums[suitOf(card)] += pointsOf(card);
  return Math.max(sums.S, sums.H, sums.C, sums.D);
}

/** "21", or "30½" for the one value that isn't a whole number. */
export const shortValue = (value: number): string => (value === THREE_OF_A_KIND ? "30½" : String(value));

/** "queens", "sixes" */
const manyOf = (rank: Rank): string => `${rankName(rank)}${rank === "6" ? "es" : "s"}`;

/** Three cards, looked at closely. If two suits count the same, the one that is held first is named. */
export function worthOf(hand: readonly Card[]): Worth {
  const value = valueOf(hand);
  const short = shortValue(value);
  if (value === THREE_OF_A_KIND) return { value, short, text: `${short} with three ${manyOf(rankOf(hand[0]))}`, suit: null, cards: [...hand] };
  const inSuit = (suit: Suit) => hand.filter((c) => suitOf(c) === suit);
  const suit = SUITS.find((x) => inSuit(x).length > 0 && valueOf(inSuit(x)) === value)!;
  return { value, short, text: `${short} in ${SUIT_NAMES[suit]}`, suit, cards: inSuit(suit) };
}

/** Every way to go from four cards back to three. `stuck` is a card that may not be thrown. */
export function throwsFrom(hand: readonly Card[], stuck: Card | null = null): { card: Card; left: Card[] }[] {
  return hand.filter((card) => card !== stuck).map((card) => ({ card, left: without(hand, [card]) }));
}

/** The most that this hand can be worth with that card in it and another one gone. */
export function worthWith(hand: readonly Card[], card: Card): Worth {
  return throwsFrom([...hand, card], card)
    .map((x) => worthOf(x.left))
    .reduce((best, x) => (x.value > best.value ? x : best));
}

/** "the queen of spades" */
export const theCard = (card: Card): string => `the ${cardName(card)}`;
