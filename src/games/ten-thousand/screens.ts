/**
 * Ten Thousand: what the screens need besides the view. Pure and without
 * secrets, so client.tsx can import all of it.
 */

import { groupsOf, sumOf } from "./scoring";
import type { Choice, DieView, View } from "./view";

/**
 * The dice that are picked after a tap on die `i`. Dice that only score
 * together come and go together, so the answer is always a legal choice, or
 * nothing at all.
 */
export function tapped(dice: readonly Pick<DieView, "with">[], picked: readonly number[], i: number): number[] {
  const together = dice[i].with;
  if (!picked.includes(i)) return [...new Set([...picked, ...together])].sort((a, b) => a - b);
  const left = picked.filter((d) => !together.includes(d));
  // Whatever can't score without the ones that were put back goes with them.
  return left.filter((d) => dice[d].with.every((other) => left.includes(other)));
}

/** What the buttons can say about these dice. Null if they are no choice, for example because none are picked. */
export function choiceFor(view: View, picked: readonly number[]): Choice | null {
  return view.mine?.choices.find((choice) => choice.dice.join() === picked.join()) ?? null;
}

const example = (dice: number[]) => ({ dice, points: sumOf(groupsOf(dice, dice.map((_, i) => i))!) });

/** What dice are worth, by example, for a crib sheet. Worked out by the rules themselves, so it can't be wrong. */
export const CRIB: { label: string; dice: number[]; points: number }[] = [
  { label: "A one", ...example([1]) },
  { label: "A five", ...example([5]) },
  { label: "Three ones", ...example([1, 1, 1]) },
  { label: "Three of a number: a hundred times that number", ...example([4, 4, 4]) },
  { label: "Each further one doubles it", ...example([4, 4, 4, 4]) },
  { label: "A straight", ...example([1, 2, 3, 4, 5, 6]) },
  { label: "Three pairs", ...example([2, 2, 3, 3, 6, 6]) },
];
