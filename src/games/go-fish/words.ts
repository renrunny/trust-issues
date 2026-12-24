/** How Go Fish says ranks and numbers out loud. Knows nothing about the game itself, so any screen may use it. */

import { rankName, type Rank } from "@/cards/cards";

const NUMBERS = ["no", "one", "two", "three", "four"];

/** "sevens", "sixes" */
export const manyOf = (rank: Rank): string => (rank === "6" ? "sixes" : `${rankName(rank)}s`);

/** "no sevens", "one seven", "two sevens" */
export const countOf = (n: number, rank: Rank): string => `${NUMBERS[n]} ${n === 1 ? rankName(rank) : manyOf(rank)}`;

/** "a seven", "an ace" */
export const oneOf = (rank: Rank): string => `${rank === "8" || rank === "A" ? "an" : "a"} ${rankName(rank)}`;

/** What everybody has been waiting to say. */
export const questionFor = (rank: Rank): string => `Got any ${manyOf(rank)}?`;

/** What the other one says back. */
export function replyFor(got: number): string {
  if (got === 0) return "Go fish!";
  return got === 1 ? "Just one. Here." : `${got === 2 ? "Two" : "Three"}. Here you go.`;
}
