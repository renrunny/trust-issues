/**
 * Cribbage: what cards are worth, in a hand and while they are being played,
 * and how that is said out loud. Knows nothing about turns or players.
 */

import { byRank, lowValue, rankName, rankOf, suitOf, type Card } from "@/cards/cards";

/** What points are for. "31" is the sum, "heels" the jack that is turned up, "nobs" the jack that matches the starter. */
export type Kind = "fifteen" | "31" | "pair" | "run" | "flush" | "nobs" | "heels" | "go" | "last";

/** One reason for points. */
export interface Reason {
  kind: Kind;
  /** The cards that make it. Empty for a go. */
  cards: Card[];
  points: number;
}

/** A reason as it is counted aloud, with everything before it already in the sum. */
export interface Line extends Reason {
  /** "Fifteen four", "A run of three is seven" */
  text: string;
  /** The points up to here: 4, 7. */
  sum: number;
}

/** The count may not go past this. */
export const MOST = 31;

/** What a card adds to the count: courts 10, an ace 1. */
export const countOf = (card: Card): number => Math.min(10, lowValue(card));

export const sumOf = (cards: readonly Card[]): number => cards.reduce((sum, c) => sum + countOf(c), 0);

export const pointsIn = (reasons: readonly Reason[]): number => reasons.reduce((sum, r) => sum + r.points, 0);

/** Two of a rank are one pair, three are three pairs and four are six. */
const pairPoints = (n: number): number => n * (n - 1);

/* ------------------------------------------------------------------ */
/* A hand                                                              */
/* ------------------------------------------------------------------ */

function fifteens(cards: readonly Card[]): Reason[] {
  const out: Reason[] = [];
  const pick = (from: number, left: number, picked: Card[]) => {
    if (left === 0) out.push({ kind: "fifteen", cards: picked, points: 2 });
    else for (let i = from; i < cards.length; i++) if (countOf(cards[i]) <= left) pick(i + 1, left - countOf(cards[i]), [...picked, cards[i]]);
  };
  pick(0, 15, []);
  // Two cards are easier to see than four.
  return out.sort((a, b) => a.cards.length - b.cards.length);
}

/** The cards by rank, from low to high. */
function ranksOf(cards: readonly Card[]): Card[][] {
  const out: Card[][] = [];
  for (const c of byRank(cards, lowValue)) {
    const same = out.at(-1);
    if (same && rankOf(same[0]) === rankOf(c)) same.push(c);
    else out.push([c]);
  }
  return out;
}

/** Five cards hold one run at most, but with a pair in it that run can be made in several ways, and each of them counts. */
function runs(ranks: readonly Card[][]): Reason[] {
  let best: Card[][] = [];
  for (let from = 0; from < ranks.length; from++) {
    let to = from + 1;
    while (to < ranks.length && lowValue(ranks[to][0]) === lowValue(ranks[to - 1][0]) + 1) to++;
    if (to - from >= 3 && to - from > best.length) best = ranks.slice(from, to);
  }
  if (!best.length) return [];
  const ways = best.reduce<Card[][]>((rows, same) => rows.flatMap((row) => same.map((c) => [...row, c])), [[]]);
  return ways.map((cards) => ({ kind: "run", cards, points: cards.length }));
}

/**
 * Everything a hand of four is worth together with the starter, in the order
 * it is counted: fifteens, pairs, runs, flush, his nobs. The starter is null
 * as long as nobody knows it. In the crib four of a suit are nothing: there it
 * takes all five.
 */
export function handReasons(hand: readonly Card[], starter: Card | null, crib = false): Reason[] {
  const all = starter ? [...hand, starter] : [...hand];
  const ranks = ranksOf(all);
  const out = fifteens(byRank(all, lowValue));
  for (const same of ranks) if (same.length > 1) out.push({ kind: "pair", cards: same, points: pairPoints(same.length) });
  out.push(...runs(ranks));
  if (hand.length === 4 && hand.every((c) => suitOf(c) === suitOf(hand[0]))) {
    const five = starter !== null && suitOf(starter) === suitOf(hand[0]);
    if (five || !crib) out.push({ kind: "flush", cards: five ? all : [...hand], points: five ? 5 : 4 });
  }
  const jack = hand.find((c) => rankOf(c) === "J" && starter !== null && suitOf(c) === suitOf(starter));
  if (jack) out.push({ kind: "nobs", cards: [jack, starter!], points: 1 });
  return out;
}

export const handPoints = (hand: readonly Card[], starter: Card | null, crib = false): number => pointsIn(handReasons(hand, starter, crib));

/* ------------------------------------------------------------------ */
/* While the cards are played                                          */
/* ------------------------------------------------------------------ */

/** The longest run that the last cards make, in whatever order they came. */
function runAtTheEnd(pile: readonly Card[]): Card[] {
  for (let n = pile.length; n >= 3; n--) {
    const last = pile.slice(-n);
    const values = last.map(lowValue).sort((a, b) => a - b);
    if (values.every((v, i) => v === values[0] + i)) return last;
  }
  return [];
}

/** What the last card of `pile` has just earned. The pile begins where the count began. */
export function playReasons(pile: readonly Card[]): Reason[] {
  const out: Reason[] = [];
  const count = sumOf(pile);
  if (count === 15) out.push({ kind: "fifteen", cards: [...pile], points: 2 });
  if (count === MOST) out.push({ kind: "31", cards: [...pile], points: 2 });
  const last = pile.at(-1)!;
  let same = 1;
  while (same < pile.length && rankOf(pile[pile.length - 1 - same]) === rankOf(last)) same++;
  if (same > 1) out.push({ kind: "pair", cards: pile.slice(-same), points: pairPoints(same) });
  const run = runAtTheEnd(pile);
  if (run.length) out.push({ kind: "run", cards: run, points: run.length });
  return out;
}

/* ------------------------------------------------------------------ */
/* In words                                                            */
/* ------------------------------------------------------------------ */

const SMALL = ["nothing", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];

/** Up to 29, which is the best hand there is. */
export function inWords(n: number): string {
  if (n < 20) return SMALL[n];
  return n === 20 ? "twenty" : `twenty-${SMALL[n - 20]}`;
}

/** "a five", "an eight" */
export function aCard(card: Card): string {
  const name = rankName(rankOf(card));
  return `${/^[ae]/.test(name) ? "an" : "a"} ${name}`;
}

/** "a pair", "a run of four": what somebody has just made. */
function nameOf({ kind, cards }: Reason): string {
  switch (kind) {
    case "fifteen":
      return "fifteen";
    case "31":
      return "31";
    case "pair":
      return cards.length === 2 ? "a pair" : `${inWords(cards.length)} of a kind`;
    case "run":
      return `a run of ${inWords(cards.length)}`;
    case "flush":
      return `a flush of ${inWords(cards.length)}`;
    case "nobs":
      return "one for his nobs";
    case "heels":
      return "the jack";
    case "go":
      return "the go";
    case "last":
      return "the last card";
  }
}

/** "fifteen and a pair, for four" */
export function reasonsText(reasons: readonly Reason[]): string {
  const names = reasons.map(nameOf);
  const list = names.length < 2 ? names[0] : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
  return `${list}, for ${inWords(pointsIn(reasons))}`;
}

/** The reasons one after the other, as people count them aloud: "Fifteen two", "Fifteen four", "A pair is six". */
export function countAloud(reasons: readonly Reason[]): Line[] {
  let sum = 0;
  return reasons.map((r) => {
    sum += r.points;
    const name = nameOf(r);
    const text = r.kind === "fifteen" ? `Fifteen ${inWords(sum)}` : `${name[0].toUpperCase()}${name.slice(1)} is ${inWords(sum)}`;
    return { ...r, sum, text };
  });
}
