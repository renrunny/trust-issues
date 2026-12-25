/**
 * What a poker hand is worth: the best five cards out of up to seven.
 *
 * rate() turns cards into one number, so that two hands compare with > and a
 * tie is ===. bestHand() says the same thing to people: a name in plain words
 * and the cards that count. Nothing here knows about chips or players, and
 * nothing is secret, so screens may import it too.
 */

import { rankName, rankValue, RANKS, SUITS, suitOf, type Card, type Suit } from "@/cards/cards";

/** From worst to best. The place in this list is what makes one kind beat another. */
export const KINDS = ["high", "pair", "pairs", "three", "straight", "flush", "house", "four", "straight-flush"] as const;
export type Kind = (typeof KINDS)[number];

/** The best five cards somebody has, explained. */
export interface Hand {
  kind: Kind;
  /** In plain words, to follow "with": "two pairs, kings and fours". */
  name: string;
  /** The cards that count, most important first. Fewer than five while there are fewer to choose from. */
  five: Card[];
}

/** What beats what, best first, with an example of each. For the phone of somebody who is new to this. */
export const LADDER: readonly { kind: Kind; title: string; example: Card[] }[] = [
  { kind: "straight-flush", title: "Straight flush", example: ["9H", "8H", "7H", "6H", "5H"] },
  { kind: "four", title: "Four of a kind", example: ["QS", "QH", "QC", "QD", "4S"] },
  { kind: "house", title: "Full house", example: ["TS", "TH", "TD", "6C", "6S"] },
  { kind: "flush", title: "Flush: five of one suit", example: ["KC", "JC", "8C", "5C", "2C"] },
  { kind: "straight", title: "Straight: five in a row", example: ["8S", "7D", "6C", "5H", "4S"] },
  { kind: "three", title: "Three of a kind", example: ["7S", "7H", "7D", "KC", "2D"] },
  { kind: "pairs", title: "Two pairs", example: ["JS", "JD", "3C", "3H", "AS"] },
  { kind: "pair", title: "A pair", example: ["AS", "AD", "TC", "7H", "3S"] },
  { kind: "high", title: "High card", example: ["AD", "QC", "9S", "6H", "2C"] },
];

const HAND_SIZE = 5;
const ACE = 14;
/** One more than the highest card, so that the ranks of a hand can be the digits of one number. */
const BASE = 15;

/* ------------------------------------------------------------------ */
/* Rating                                                              */
/* ------------------------------------------------------------------ */

/** The kind first and then up to five ranks, most important first, written as the digits of one number. */
function score(kind: Kind, ranks: readonly number[]): number {
  let total = KINDS.indexOf(kind);
  for (let i = 0; i < HAND_SIZE; i++) total = total * BASE + (ranks[i] ?? 0);
  return total;
}

function read(total: number): { kind: Kind; ranks: number[] } {
  const ranks: number[] = [];
  let rest = total;
  for (let i = 0; i < HAND_SIZE; i++) {
    ranks.unshift(rest % BASE);
    rest = Math.floor(rest / BASE);
  }
  return { kind: KINDS[rest], ranks: ranks.filter((rank) => rank > 0) };
}

/** The highest card of five in a row, or 0 if there are none. The ace also counts below the two. */
function topOfRun(counts: readonly number[]): number {
  let inARow = 0;
  for (let value = ACE; value >= 1; value--) {
    inARow = counts[value === 1 ? ACE : value] ? inARow + 1 : 0;
    if (inARow === HAND_SIZE) return value + HAND_SIZE - 1;
  }
  return 0;
}

function countRanks(cards: readonly Card[], suit?: Suit): number[] {
  const counts: number[] = Array(BASE).fill(0);
  for (const card of cards) if (!suit || suitOf(card) === suit) counts[rankValue(card)]++;
  return counts;
}

/** The suit that at least five of the cards share. */
function flushSuit(cards: readonly Card[]): Suit | undefined {
  if (cards.length < HAND_SIZE) return undefined;
  return SUITS.find((suit) => cards.reduce((n, card) => (suitOf(card) === suit ? n + 1 : n), 0) >= HAND_SIZE);
}

/** How good the best five of these cards are. Higher is better, equal is a tie. Suits never break a tie. */
export function rate(cards: readonly Card[]): number {
  const counts = countRanks(cards);
  const suit = flushSuit(cards);
  const suited = suit ? countRanks(cards, suit) : null;
  const straightFlush = suited ? topOfRun(suited) : 0;
  if (straightFlush) return score("straight-flush", [straightFlush]);

  // Every rank in hand, high to low, under how often it is there.
  const fours: number[] = [];
  const threes: number[] = [];
  const pairs: number[] = [];
  const singles: number[] = [];
  for (let value = ACE; value >= 2; value--) {
    const count = counts[value];
    if (count === 1) singles.push(value);
    else if (count === 2) pairs.push(value);
    else if (count === 3) threes.push(value);
    else if (count === 4) fours.push(value);
  }
  const best = (...groups: number[][]) => Math.max(0, ...groups.map((group) => group[0] ?? 0));

  if (fours.length) return score("four", [fours[0], best(fours.slice(1), threes, pairs, singles)]);
  // Seven cards can hold two threes. The lower one then does as the pair.
  const filler = best(threes.slice(1), pairs);
  if (threes.length && filler) return score("house", [threes[0], filler]);
  if (suited) return score("flush", ranksIn(suited).slice(0, HAND_SIZE));
  const straight = topOfRun(counts);
  if (straight) return score("straight", [straight]);
  if (threes.length) return score("three", [threes[0], ...singles.slice(0, 2)]);
  // They can hold three pairs, too. The lowest then does as a single card.
  if (pairs.length >= 2) return score("pairs", [pairs[0], pairs[1], best(pairs.slice(2), singles)]);
  if (pairs.length) return score("pair", [pairs[0], ...singles.slice(0, 3)]);
  return score("high", singles.slice(0, HAND_SIZE));
}

const ranksIn = (counts: readonly number[]): number[] => counts.map((n, value) => (n ? value : 0)).filter(Boolean).reverse();

/* ------------------------------------------------------------------ */
/* In words                                                            */
/* ------------------------------------------------------------------ */

const LOWEST = 2;

/** "king", "ace". An ace at the bottom of a straight comes in as 1. */
const one = (value: number): string => rankName(RANKS[(value === 1 ? ACE : value) - LOWEST]);

/** "kings", "sixes" */
const many = (value: number): string => (one(value) === "six" ? "sixes" : `${one(value)}s`);

function nameOf(kind: Kind, ranks: readonly number[]): string {
  const [first, second] = ranks;
  const run = () => `${one(first - HAND_SIZE + 1)} to ${one(first)}`;
  switch (kind) {
    case "straight-flush":
      return first === ACE ? "a royal flush" : `a straight flush, ${run()}`;
    case "four":
      return `four ${many(first)}`;
    case "house":
      return `a full house, three ${many(first)} and two ${many(second)}`;
    case "flush":
      return `a flush, ${one(first)} high`;
    case "straight":
      return `a straight, ${run()}`;
    case "three":
      return `three ${many(first)}`;
    case "pairs":
      return `two pairs, ${many(first)} and ${many(second)}`;
    case "pair":
      return `a pair of ${many(first)}`;
    default:
      return `${one(first)} high`;
  }
}

/** The rank of every card that counts, most important first. */
function wantedRanks(kind: Kind, ranks: readonly number[]): number[] {
  const [first, second, third] = ranks;
  switch (kind) {
    case "straight-flush":
    case "straight":
      return Array.from({ length: HAND_SIZE }, (_, i) => first - i);
    case "four":
      return [first, first, first, first, second];
    case "house":
      return [first, first, first, second, second];
    case "three":
      return [first, first, first, ...ranks.slice(1)];
    case "pairs":
      return [first, first, second, second, third];
    case "pair":
      return [first, first, ...ranks.slice(1)];
    default:
      return [...ranks];
  }
}

/**
 * The best hand in these cards. Where two cards would do equally well, the one
 * that comes first is taken: put a player's own cards before the table's.
 */
export function bestHand(cards: readonly Card[]): Hand {
  const { kind, ranks } = read(rate(cards));
  const suit = kind === "flush" || kind === "straight-flush" ? flushSuit(cards) : undefined;
  const pool = suit ? cards.filter((card) => suitOf(card) === suit) : [...cards];
  const five: Card[] = [];
  for (const value of wantedRanks(kind, ranks)) {
    const at = pool.findIndex((card) => rankValue(card) === (value === 1 ? ACE : value));
    if (at >= 0) five.push(...pool.splice(at, 1));
  }
  return { kind, name: nameOf(kind, ranks), five };
}

/**
 * What decided between two hands with the same name: "queen over ten". Null if
 * nothing does, or if their names already say which is better.
 */
export function decider(better: readonly Card[], worse: readonly Card[]): string | null {
  const a = read(rate(better));
  const b = read(rate(worse));
  if (nameOf(a.kind, a.ranks) !== nameOf(b.kind, b.ranks)) return null;
  const at = a.ranks.findIndex((rank, i) => rank !== b.ranks[i]);
  return at < 0 ? null : `${one(a.ranks[at])} over ${one(b.ranks[at])}`;
}
