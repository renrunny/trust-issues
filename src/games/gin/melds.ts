/**
 * Gin: the best way to arrange a hand. Every way is tried, so that nobody has
 * to look for it, and it is quick enough for the computer to look ahead.
 * What a set or a run is, and what it is called, comes from Rummy.
 */

import { byRank, lowValue, suitOf, without, type Card } from "@/cards/cards";
import { added, fitting, groupOf, points, pointsOf, type Group } from "@/games/rummy/melds";

export { added, fitting, groupName, points, pointsOf, type Group } from "@/games/rummy/melds";

/** A hand, sorted out. */
export interface Arranged {
  /** Sets and runs, the longest first. */
  melds: Group[];
  /** Cards that fit nowhere, from low to high. */
  loose: Card[];
  /** What the loose cards count. */
  deadwood: number;
}

/** A loose card that goes on one of the sets or runs of whoever knocked. */
export interface LayOff {
  card: Card;
  /** Which one, counted from 0. */
  on: number;
}

/* ------------------------------------------------------------------ */
/* Finding sets and runs, with one bit per card                        */
/* ------------------------------------------------------------------ */

/** A set or a run, as the cards of a hand it uses: bit 0 is the first card. */
interface Found {
  bits: number;
  points: number;
}

const ROWS = { S: 0, H: 1, C: 2, D: 3 } as const;

/** Every set and every run in a hand, also the shorter ones inside longer ones. */
function find(hand: readonly Card[]): Found[] {
  // Where each card is in the hand, by suit and value. Values go from 1 to 13, so there is always an empty place after a king.
  const at = new Int8Array(4 * 15).fill(-1);
  hand.forEach((c, i) => (at[ROWS[suitOf(c)] * 15 + lowValue(c)] = i));
  const out: Found[] = [];
  for (let value = 1; value <= 13; value++) {
    const same = [0, 1, 2, 3].map((row) => at[row * 15 + value]).filter((i) => i >= 0);
    if (same.length < 3) continue;
    const bits = same.reduce((sum, i) => sum | (1 << i), 0);
    const each = Math.min(10, value);
    out.push({ bits, points: same.length * each });
    // With all four, any three will do as well: the fourth may be wanted for a run.
    if (same.length === 4) for (const i of same) out.push({ bits: bits & ~(1 << i), points: 3 * each });
  }
  for (let row = 0; row < 4; row++)
    for (let from = 1; from <= 11; from++) {
      let bits = 0;
      let sum = 0;
      for (let v = from; at[row * 15 + v] >= 0; v++) {
        bits |= 1 << at[row * 15 + v];
        sum += Math.min(10, v);
        if (v - from >= 2) out.push({ bits, points: sum });
      }
    }
  return out;
}

/** Calls `see` with every choice of groups that share no card, beginning with none at all. */
function everyWay(found: readonly Found[], see: (used: number, points: number, groups: readonly Found[]) => void): void {
  const picked: Found[] = [];
  const go = (from: number, used: number, sum: number) => {
    see(used, sum, picked);
    for (let i = from; i < found.length; i++) {
      if (used & found[i].bits) continue;
      picked.push(found[i]);
      go(i + 1, used | found[i].bits, sum + found[i].points);
      picked.pop();
    }
  };
  go(0, 0, 0);
}

/* ------------------------------------------------------------------ */
/* The best way                                                        */
/* ------------------------------------------------------------------ */

const cardsIn = (hand: readonly Card[], bits: number): Card[] => hand.filter((_, i) => bits & (1 << i));

/** What the loose cards of a hand count at the least. */
export function deadwoodOf(hand: readonly Card[]): number {
  let most = 0;
  everyWay(find(hand), (_, sum) => (most = Math.max(most, sum)));
  return pointsOf(hand) - most;
}

/** The same for a hand from which one more card is going to be thrown. */
export function deadwoodAfterThrow(hand: readonly Card[]): number {
  const counts = hand.map(points);
  const total = pointsOf(hand);
  let least = Infinity;
  everyWay(find(hand), (used, sum) => {
    let dearest = 0;
    for (let i = 0; i < counts.length; i++) if (!(used & (1 << i)) && counts[i] > dearest) dearest = counts[i];
    least = Math.min(least, total - sum - dearest);
  });
  return least;
}

/**
 * The best way to arrange a hand: the fewest points loose. If several are as
 * good, the one on which the other player could lay off the least.
 */
export function arrange(hand: readonly Card[]): Arranged {
  let most = -1;
  let ways: Group[][] = [];
  everyWay(find(hand), (_, sum, groups) => {
    if (sum < most) return;
    if (sum > most) ways = [];
    most = sum;
    ways.push(groups.map((g) => groupOf(cardsIn(hand, g.bits))!));
  });
  const openings = (melds: readonly Group[]) => melds.reduce((n, g) => n + fitting(g).length, 0);
  const melds = ways.reduce((best, way) => (openings(way) < openings(best) || (openings(way) === openings(best) && way.length < best.length) ? way : best));
  const loose = without(hand, melds.flatMap((g) => g.cards));
  return { melds: melds.sort((a, b) => b.cards.length - a.cards.length), loose: byRank(loose, lowValue), deadwood: pointsOf(loose) };
}

/** Puts loose cards on `melds` for as long as one fits. Runs come first, because a card there can make room for the next. */
function layOffAll(loose: readonly Card[], melds: readonly Group[]): { offs: LayOff[]; left: Card[] } {
  const offs: LayOff[] = [];
  const now = [...melds];
  const order = now.map((_, i) => i).sort((a, b) => now[a].kind.localeCompare(now[b].kind));
  let left = [...loose];
  for (;;) {
    const next = order.flatMap((on) => fitting(now[on]).filter((c) => left.includes(c)).map((card) => ({ card, on })))[0];
    if (!next) return { offs, left };
    offs.push(next);
    now[next.on] = added(now[next.on], next.card);
    left = left.filter((c) => c !== next.card);
  }
}

/** The best way to answer a knock: own sets and runs, and loose cards laid off on the other one's. */
export function answer(hand: readonly Card[], knocked: readonly Group[]): Arranged & { offs: LayOff[] } {
  let best: (Arranged & { offs: LayOff[] }) | null = null;
  everyWay(find(hand), (used, _, groups) => {
    const { offs, left } = layOffAll(hand.filter((_card, i) => !(used & (1 << i))), knocked);
    const deadwood = pointsOf(left);
    // For the same points it keeps its cards together, and lays off no more than it has to.
    if (best && (deadwood > best.deadwood || (deadwood === best.deadwood && offs.length >= best.offs.length))) return;
    best = { melds: groups.map((g) => groupOf(cardsIn(hand, g.bits))!), loose: byRank(left, lowValue), deadwood, offs };
  });
  return best!;
}
