/**
 * How the computer plays Trapdoor: honest most of the time, a small lie when it
 * has to or feels like it, and a call when the numbers smell wrong. It knows
 * what a person with the same phone knows, and the odds a little better.
 */

import type { Rng } from "@/game/rng";
import type { Card } from "@/cards/cards";
import type { Mine, Move, View } from "./rules";

/** With cards that are really the rank in hand, how often it lies all the same. */
const LIES_FOR_FUN = 0.3;
/** With nothing real in hand, how often people lie their way out. The others call instead. */
const LIES_IN_NEED = 0.8;
/** How often it puts down one, two or three cards. Index 0 is not used. Lies and truths alike, or the number would tell. */
const HOW_MANY = [0, 0.55, 0.3, 0.15];
/** Roughly how many of the cards that others put down earlier in the round were real. */
const USUALLY_REAL = 0.7;
/** How slowly it makes up its mind about somebody: this many calls count as much as its first impression. */
const UNDECIDED = 3;
/** What it hurts, in points, when somebody else gets theirs: a share of it, because there are others at the table. */
const THEIRS = 100;
/** How much surer it wants to be: always a little, and more while it has real cards to play instead. */
const CAREFUL = 0.08;
const CAREFUL_WITH_CARDS = 0.18;
/** How far its nerves move that either way from one turn to the next. */
const MOOD = 0.1;

const choose = (n: number, k: number): number => (k < 0 || k > n ? 0 : k === 0 ? 1 : (choose(n - 1, k - 1) * n) / k);

/** The chance that somebody who was dealt `held` of `hidden` unknown cards has at least `want` of the `good` ones. */
export function chanceOf(want: number, held: number, good: number, hidden: number): number {
  let fewer = 0;
  for (let k = 0; k < want; k++) fewer += choose(good, k) * choose(hidden - good, held - k);
  return 1 - fewer / choose(hidden, held);
}

/**
 * How much more (up to 1.2) or less than most people this player lies, going by
 * the cards of theirs that were turned over. Nobody wants to be called a liar
 * all evening by a computer that never learns.
 */
function habit({ called, caught }: { called: number; caught: number }): number {
  return Math.min(1.2, (2 * caught + UNDECIDED) / (called + UNDECIDED));
}

/** How likely the play on the table is a lie, 0 to 1. A good guess, not a proof. */
export function suspicion(view: View, mine: Mine): number {
  const top = view.top!;
  const { cards, down, tally } = view.seats[top.who];
  // What the others put down, and what I hold, can't be in this player's hand.
  const others = view.claimed - down - mine.down.length;
  const hidden = view.packSize - mine.hand.length - mine.down.length - others;
  const good = Math.max(0, mine.elsewhere - Math.round(others * USUALLY_REAL));
  // They were dealt all their cards at once, so what they said before counts against what they say now.
  const before = Math.round((down - top.count) * USUALLY_REAL);
  const able = chanceOf(before + top.count, cards + down, good, hidden) / Math.max(chanceOf(before, cards + down, good, hidden), 0.01);
  const lies = habit(tally);
  const honest = able * (1 - LIES_FOR_FUN * lies);
  const lying = (1 - able) * LIES_IN_NEED * lies + able * LIES_FOR_FUN * lies;
  return lying / (honest + lying);
}

/** What one step on my trapdoor costs on average, in points. Mild with six boards, dreadful with two. */
function stepCosts(view: View, me: string): number {
  const { odds } = view.seats[me];
  return -(view.stakes.falls + view.stakes.holds * (odds - 1)) / odds;
}

function wantsToCall(view: View, mine: Mine, me: string, rng: Rng): boolean {
  if (!mine.canCall) return false;
  // One worthless card, and whoever is left has to call it: anything is better than that.
  if (mine.lastCardsGetCalled && mine.hand.length === 1 && !mine.real.length) return true;
  // More than there can be: no need to guess.
  if (view.top!.count > mine.elsewhere) return true;
  // Going out with the truth, and somebody has to call it: 200 points without a risk.
  if (mine.lastCardsGetCalled && mine.real.length === mine.hand.length) return false;
  // How sure to be so that calling breaks even. It rises as the trapdoor runs out of good boards.
  const wrong = THEIRS + stepCosts(view, me);
  const even = wrong / (wrong + view.stakes.right);
  return suspicion(view, mine) > even + (mine.real.length ? CAREFUL_WITH_CARDS : CAREFUL) + (rng() * 2 - 1) * MOOD;
}

/** One, two or three, but never more than `most`. */
function howMany(most: number, rng: Rng): number {
  let at = rng() * HOW_MANY.slice(0, most + 1).reduce((sum, x) => sum + x, 0);
  for (let n = 1; n < most; n++) {
    at -= HOW_MANY[n];
    if (at < 0) return n;
  }
  return most;
}

function cardsToPlay(view: View, mine: Mine, me: string, rng: Rng): Card[] {
  const { hand, real, most } = mine;
  const junk = hand.filter((c) => !real.includes(c));
  // Out in one go with the truth: safe, and worth points if somebody has to call it.
  if (!junk.length && hand.length <= most) return hand;
  // Lying with the last cards is only a plan if nobody is forced to call them.
  const lies = Math.min(most, mine.lastCardsGetCalled ? Math.min(junk.length, hand.length - 1) : junk.length);
  // Two boards left is no time for jokes.
  const brave = view.seats[me].odds > 2;
  if (real.length && !(lies && brave && rng() < LIES_FOR_FUN)) return real.slice(0, howMany(Math.min(real.length, most), rng));
  return junk.slice(0, brave ? howMany(Math.max(lies, 1), rng) : 1);
}

/** A move for the owner of this view, or null if it isn't their turn. */
export function chooseMove(view: View, rng: Rng): Move | null {
  const { mine, turn } = view;
  if (!mine?.canPlay || !turn) return null;
  if (wantsToCall(view, mine, turn, rng)) return { type: "call" };
  return { type: "play", cards: cardsToPlay(view, mine, turn, rng) };
}
