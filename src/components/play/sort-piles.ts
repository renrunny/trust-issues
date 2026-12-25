/**
 * Sort Yourself Out: which pile a tap means.
 *
 * The piles have a number that never changes (0 is the left one in the data,
 * 1 the right one), and that number is what gets sent and marked. Where a pile
 * is on the screen is another matter: with the Switcheroo twist the two trade
 * places once half of the things have been sorted.
 */

/** A side of the screen: 0 is left, 1 is right. */
export type Side = 0 | 1;
/** A pile as the data has it: 0 or 1, wherever it is on the screen. */
export type Pile = 0 | 1;

/** How many things are sorted before the piles trade places. */
export function halfway(count: number): number {
  return Math.floor(count / 2);
}

/** Whether the piles are the other way around for somebody who has sorted `sorted` things. */
export function swappedAfter(sorted: number, count: number, swap: boolean): boolean {
  return swap && count > 1 && sorted >= halfway(count);
}

/** The pile that is on `side` of the screen after `sorted` things. */
export function pileAt(side: Side, sorted: number, count: number, swap: boolean): Pile {
  return swappedAfter(sorted, count, swap) ? ((1 - side) as Pile) : side;
}

/** True for the one answer that makes the piles trade places. */
export function tradesAt(sorted: number, count: number, swap: boolean): boolean {
  return swappedAfter(sorted, count, swap) && !swappedAfter(sorted - 1, count, swap);
}
