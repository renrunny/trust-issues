/**
 * The line of dominoes on the table, and what its two ends add up to.
 *
 * It always has two ends, also with "All fives". Some families let the first
 * double grow four arms in that game (a spinner). We don't: a line with two
 * ends can be read from the couch, and the adding up stays within reach of the
 * youngest player. A double at an end counts both of its halves.
 */

import type { PlayerId } from "@/hub/contract";
import { halves, has, isDouble, otherHalf, type Tile } from "./tiles";

/** The two ends, as seen on the TV. */
export type End = "left" | "right";
const ENDS: readonly End[] = ["left", "right"];

/** "All fives" pays when the ends add up to a multiple of this. */
const FIVE = 5;

/** A tile in the line, turned the way it lies there. */
export interface Placed {
  tile: Tile;
  /** The number on its left half. It matches the right half of the tile before it. */
  left: number;
  right: number;
  /** Who put it there. */
  who: PlayerId;
  /** 1 for the first tile of the hand, 2 for the next, and so on. */
  n: number;
}

/** The two numbers that can be played on, or null before the first tile. */
export function openEnds(line: readonly Placed[]): Record<End, number> | null {
  return line.length ? { left: line[0].left, right: line.at(-1)!.right } : null;
}

/** The same as a list: [5, 2]. */
export function openNumbers(line: readonly Placed[]): number[] {
  const open = openEnds(line);
  return open ? [open.left, open.right] : [];
}

/** What each end counts for with "All fives". A double lies across the line, so both of its halves are open. */
export function endCounts(line: readonly Placed[]): Record<End, number> {
  const open = openEnds(line);
  if (!open) return { left: 0, right: 0 };
  // The very first tile is both ends at once: each half counts, and counts once.
  if (line.length === 1) return open;
  const count = (placed: Placed, n: number) => (isDouble(placed.tile) ? 2 * n : n);
  return { left: count(line[0], open.left), right: count(line.at(-1)!, open.right) };
}

export function endsTotal(line: readonly Placed[]): number {
  const { left, right } = endCounts(line);
  return left + right;
}

/** What "All fives" pays for a line that ends like this. */
export const fivesFor = (line: readonly Placed[]): number => (endsTotal(line) % FIVE === 0 ? endsTotal(line) : 0);

/** The line with `tile` added at `end`. It has to fit there. */
export function lay(line: readonly Placed[], tile: Tile, end: End, who: PlayerId): Placed[] {
  const n = line.length + 1;
  const open = openEnds(line);
  if (!open) return [{ tile, left: halves(tile)[0], right: halves(tile)[1], who, n }];
  const rest = otherHalf(tile, open[end]);
  return end === "left" ? [{ tile, left: rest, right: open.left, who, n }, ...line] : [...line, { tile, left: open.right, right: rest, who, n }];
}

/** The ends that `tile` fits. Before the first tile there are none. */
export function endsFor(line: readonly Placed[], tile: Tile): End[] {
  const open = openEnds(line);
  return open ? ENDS.filter((end) => has(tile, open[end])) : [];
}

/**
 * True if `tile` fits both ends and it matters which one it goes to. When both
 * ends show the same number the result is the same line, seen from either side,
 * unless a double at one of them counts differently.
 */
export function endMatters(line: readonly Placed[], tile: Tile, fives: boolean): boolean {
  if (endsFor(line, tile).length < 2) return false;
  const [one, other] = ENDS.map((end) => lay(line, tile, end, ""));
  const same = [...openNumbers(one)].sort().join() === [...openNumbers(other)].sort().join();
  return !same || (fives && endsTotal(one) !== endsTotal(other));
}
