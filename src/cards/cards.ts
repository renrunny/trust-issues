/**
 * Playing cards: the pack itself, and nothing about any particular game.
 *
 * A card is a two-character string, rank then suit: "QS" is the queen of
 * spades, "TD" the ten of diamonds. Jokers are "X1" and "X2". Strings keep the
 * saved state small, compare with ===, and are readable in a failing test.
 *
 * Games that use two packs need every card to be its own thing, so a second
 * pack carries a tail: "QS'" is the other queen of spades. Everything here
 * looks only at the first two characters.
 */

import { shuffle, type Rng } from "@/game/rng";

export type Suit = "S" | "H" | "D" | "C";
export type Rank = "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9" | "T" | "J" | "Q" | "K" | "A";
/** Rank then suit, e.g. "QS". Jokers are "X1" and "X2". */
export type Card = string;

/** The order a hand is laid out in, so that the colours alternate. */
export const SUITS: readonly Suit[] = ["S", "H", "C", "D"];
/** Low to high, ace high. */
export const RANKS: readonly Rank[] = ["2", "3", "4", "5", "6", "7", "8", "9", "T", "J", "Q", "K", "A"];

export const SUIT_NAMES: Record<Suit, string> = { S: "spades", H: "hearts", D: "diamonds", C: "clubs" };
export const SUIT_SIGNS: Record<Suit, string> = { S: "♠", H: "♥", D: "♦", C: "♣" };
const RANK_NAMES: Record<Rank, string> = {
  "2": "two",
  "3": "three",
  "4": "four",
  "5": "five",
  "6": "six",
  "7": "seven",
  "8": "eight",
  "9": "nine",
  T: "ten",
  J: "jack",
  Q: "queen",
  K: "king",
  A: "ace",
};

export function isJoker(card: Card): boolean {
  return card[0] === "X";
}

export function rankOf(card: Card): Rank {
  return card[0] as Rank;
}

export function suitOf(card: Card): Suit {
  return card[1] as Suit;
}

/** 2 to 14, ace high. Jokers are 15. */
export function rankValue(card: Card): number {
  return isJoker(card) ? 15 : RANKS.indexOf(rankOf(card)) + 2;
}

/** 1 to 13, ace low. */
export function lowValue(card: Card): number {
  const v = rankValue(card);
  return v === 14 ? 1 : v;
}

export function isRed(card: Card): boolean {
  const s = suitOf(card);
  return s === "H" || s === "D";
}

export function rankName(rank: Rank): string {
  return RANK_NAMES[rank];
}

/** "queen of spades" */
export function cardName(card: Card): string {
  if (isJoker(card)) return "joker";
  return `${RANK_NAMES[rankOf(card)]} of ${SUIT_NAMES[suitOf(card)]}`;
}

/** "Q♠", "10♦" */
export function cardShort(card: Card): string {
  if (isJoker(card)) return "Joker";
  return `${rankLabel(rankOf(card))}${SUIT_SIGNS[suitOf(card)]}`;
}

/** What is printed in the corner: "10" rather than "T". */
export function rankLabel(rank: Rank): string {
  return rank === "T" ? "10" : rank;
}

/** One pack, in order. `packs` of 2 marks the second pack's cards with a tail. */
export function pack(opts: { ranks?: readonly Rank[]; jokers?: number; packs?: 1 | 2 } = {}): Card[] {
  const ranks = opts.ranks ?? RANKS;
  const out: Card[] = [];
  for (let p = 0; p < (opts.packs ?? 1); p++) {
    const tail = p ? "'" : "";
    for (const s of SUITS) for (const r of ranks) out.push(`${r}${s}${tail}`);
    for (let j = 1; j <= (opts.jokers ?? 0); j++) out.push(`X${j}${tail}`);
  }
  return out;
}

export function shuffled(cards: readonly Card[], rng: Rng): Card[] {
  return shuffle(cards, rng);
}

/** Deals the whole of `cards` round the table, one at a time. */
export function dealAll(cards: readonly Card[], players: number): Card[][] {
  const hands: Card[][] = Array.from({ length: players }, () => []);
  cards.forEach((c, i) => hands[i % players].push(c));
  return hands;
}

/** Deals `each` cards to every player; the rest is the stock, top card last. */
export function dealSome(cards: readonly Card[], players: number, each: number): { hands: Card[][]; stock: Card[] } {
  return { hands: dealAll(cards.slice(0, players * each), players), stock: cards.slice(players * each).reverse() };
}

/** Sorted for holding: by suit, then high to low. `trumps` puts that suit first. */
export function bySuit(cards: readonly Card[], trumps?: Suit | null): Card[] {
  const place = (c: Card) => (isJoker(c) ? -2 : suitOf(c) === trumps ? -1 : SUITS.indexOf(suitOf(c)));
  return [...cards].sort((a, b) => place(a) - place(b) || rankValue(b) - rankValue(a) || (a < b ? -1 : 1));
}

/** Sorted for games of matching ranks: low to high, suits together within a rank. */
export function byRank(cards: readonly Card[], value: (c: Card) => number = rankValue): Card[] {
  return [...cards].sort((a, b) => value(a) - value(b) || SUITS.indexOf(suitOf(a)) - SUITS.indexOf(suitOf(b)) || (a < b ? -1 : 1));
}

/** A copy without these cards. Throws if one of them isn't there, because that is always a bug. */
export function without(cards: readonly Card[], gone: readonly Card[]): Card[] {
  const out = [...cards];
  for (const c of gone) {
    const i = out.indexOf(c);
    if (i < 0) throw new Error(`card ${c} is not in the hand`);
    out.splice(i, 1);
  }
  return out;
}

/** True if every one of `wanted` is in `cards`, with no card named twice. */
export function holds(cards: readonly Card[], wanted: readonly Card[]): boolean {
  return new Set(wanted).size === wanted.length && wanted.every((c) => cards.includes(c));
}
