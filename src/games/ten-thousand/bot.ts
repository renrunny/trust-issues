/**
 * Ten Thousand: the computer player.
 *
 * It asks one question again and again: are these points worth more in the bank,
 * or on the table with this many dice to roll? odds.ts knows the answer. In the
 * last round points as such are worth nothing, only passing the leader is.
 */

import type { Rng } from "@/game/rng";
import { chanceByRolling, worthOfRolling } from "./odds";
import type { Move } from "./rules";
import type { View } from "./view";

/** How far its nerves stray from the odds, up or down: enough to play the same dice differently now and then. */
const MOOD = 0.12;

/** What it is worth to stop with this much, and to roll on with this many dice. Only good for comparing with each other. */
interface Worth {
  bank: number;
  roll: number;
}

function worthOf(view: View, stake: number, dice: number, nerve: number): Worth {
  if (!view.chase) return { bank: stake, roll: worthOfRolling(stake, dice) * nerve };
  // The last round: a win counts, half a win counts half, and coming close doesn't.
  const { level, needs } = view.chase;
  return { bank: stake >= needs ? 1 : stake === level ? 0.5 : 0, roll: chanceByRolling(needs - stake, dice) };
}

/**
 * The move that is best on average for the owner of this view, or null if they
 * have nothing to do. `nerve` above 1 rolls on for longer, below 1 stops sooner.
 */
export function chooseMove(view: View, nerve = 1): Move | null {
  const { mine, offer } = view;
  if (!mine?.myTurn) return null;

  if (view.phase === "ready") {
    if (!offer) return { type: "roll" };
    const theirs = worthOf(view, offer.points, offer.dice, nerve).roll;
    return { type: theirs >= worthOf(view, 0, view.roll!.dice, nerve).roll ? "leftovers" : "roll" };
  }

  if (view.phase === "decide") {
    const { bank, roll } = worthOf(view, view.stake, view.roll!.dice, nerve);
    return { type: roll > bank ? "roll" : "bank" };
  }

  // Where two choices are equally good, the one with more points stands first.
  let best: { move: Move; worth: number } | null = null;
  for (const choice of mine.choices) {
    const { bank, roll } = worthOf(view, choice.stake, choice.left, nerve);
    const worth = Math.max(bank, roll);
    if (!best || worth > best.worth) best = { move: { type: "keep", dice: choice.dice, then: roll > bank ? "roll" : "bank" }, worth };
  }
  return best?.move ?? null;
}

/** A computer player's move: the best one, give or take its mood. */
export const play = (view: View, rng: Rng): Move | null => chooseMove(view, 1 - MOOD + 2 * MOOD * rng());
