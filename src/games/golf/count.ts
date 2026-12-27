/** Golf: what cards are worth. Six places, two rows of three, so place 0 lies above place 3. */

import { rankName, rankOf, type Card, type Rank } from "@/cards/cards";

/** Places in front of everybody. */
export const PLACES = [0, 1, 2, 3, 4, 5] as const;
export const COLUMNS = [0, 1, 2] as const;
/** Cards each. */
export const EACH = PLACES.length;

/** A card, or null for one that lies face down. */
export type Grid = readonly (Card | null)[];

/** The other place in the same column. */
export const partnerOf = (at: number): number => (at + 3) % EACH;

/** King 0, ace 1, two is minus 2, jack and queen 10, the rest their number. */
export function pointsOf(card: Card): number {
  const rank = rankOf(card);
  if (rank === "K") return 0;
  if (rank === "A") return 1;
  if (rank === "2") return -2;
  return rank === "T" || rank === "J" || rank === "Q" ? 10 : Number(rank);
}

/** Both cards of this column are open and of the same rank, so they count nothing. Twos too. */
export function isPair(grid: Grid, column: number): boolean {
  const [a, b] = [grid[column], grid[column + 3]];
  return !!a && !!b && rankOf(a) === rankOf(b);
}

export const pairsOf = (grid: Grid): number[] => COLUMNS.filter((c) => isPair(grid, c));

/** What the open cards count. Those that lie face down count nothing yet. */
export function totalOf(grid: Grid): number {
  let sum = 0;
  for (const c of COLUMNS) {
    if (isPair(grid, c)) continue;
    for (const card of [grid[c], grid[c + 3]]) if (card) sum += pointsOf(card);
  }
  return sum;
}

/** The same cards with this one in place `at`. */
export const withCard = (grid: Grid, at: number, card: Card): (Card | null)[] => grid.map((c, i) => (i === at ? card : c));

/** How many still lie face down. */
export const downIn = (grid: Grid): number => grid.filter((c) => c === null).length;

/* ------------------------------------------------------------------ */
/* In words. Suits don't matter here, so nobody hears about them.      */
/* ------------------------------------------------------------------ */

/** "a queen", "an ace" */
export function aCard(card: Card): string {
  const name = rankName(rankOf(card));
  return `${/^[ae]/.test(name) ? "an" : "a"} ${name}`;
}

/** "queens", "sixes" */
export function several(rank: Rank): string {
  const name = rankName(rank);
  return name.endsWith("x") ? `${name}es` : `${name}s`;
}

/** "7", "minus 2" */
export const inWords = (n: number): string => (n < 0 ? `minus ${-n}` : `${n}`);
