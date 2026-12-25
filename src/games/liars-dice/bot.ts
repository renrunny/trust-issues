/**
 * The computer player: what a sensible aunt would do.
 *
 * It knows its own dice, how many are hidden, and who has bid what this round.
 * From that it works out how likely a bid is, trusts people a little when they
 * bid on a number, and bluffs now and then so that nobody can read it.
 */

import { pickOne, randInt, type Rng } from "@/game/rng";
import type { PlayerId } from "@/hub/contract";
import type { Bid } from "./engine";
import type { Mine, Move, View } from "./rules";

/** How much more likely a hidden die is to show a number its owner has bid on. More would make it hard to beat for a family. */
const TRUST = 0.06;
/** How often a bluff goes unchallenged. Lower makes a player who calls more and raises less. */
const NERVE = 0.45;
/** A right call costs somebody else a die, a raise only passes the problem on. */
const RAISE_WORTH = 0.92;
/** One opening in this many is on a number picked out of the air. */
const BLUFF_ONE_IN = 6;
/** How far off its sums may be. Nobody does them exactly in their head, and the same dice should not always be played the same way. */
const WOBBLE = 0.15;

export function decide(view: View, me: PlayerId, rng: Rng): Move | null {
  const mine = view.mine;
  if (!mine || view.phase !== "bid") return null;
  if (mine.ghost) return guess(view, mine, rng);
  if (!mine.myTurn) return null;
  if (!view.bid) return open(view, mine, me, rng);
  return answer(view, mine, view.bid, me, rng);
}

/* ------------------------------------------------------------------ */
/* Chances                                                             */
/* ------------------------------------------------------------------ */

/**
 * For one number: the chance of finding at least n that count under all cups,
 * for every n. Index 0 is 1, and past the last die it is 0.
 */
function chances(view: View, mine: Mine | null, me: PlayerId, face: number): number[] {
  const plain = view.wild && face !== 1 ? 1 / 3 : 1 / 6;
  // exactly[n]: the chance that n dice count, over the dice looked at so far.
  let exactly = [1];
  for (const seat of view.seats) {
    if (seat.id === me) continue;
    const claimed = view.bids.some((bid) => bid.who === seat.id && bid.face === face);
    const each = plain + (claimed ? TRUST : 0);
    for (let die = 0; die < seat.dice; die++) {
      exactly = Array.from({ length: exactly.length + 1 }, (_, n) => (exactly[n] ?? 0) * (1 - each) + (exactly[n - 1] ?? 0) * each);
    }
  }
  const own = mine?.holds[face] ?? 0;
  const atLeast = Array<number>(view.inPlay + 2).fill(0);
  for (let n = view.inPlay; n >= 0; n--) atLeast[n] = atLeast[n + 1] + (exactly[n - own] ?? 0);
  return atLeast;
}

const wobble = (rng: Rng) => (2 * rng() - 1) * WOBBLE;

/** Anything less likely than this is as good as impossible. */
const NO_CHANCE = 0.001;

/* ------------------------------------------------------------------ */
/* Bidding and calling                                                 */
/* ------------------------------------------------------------------ */

/** First bid of a round: on what it holds most of, high enough to be interesting. */
function open(view: View, mine: Mine, me: PlayerId, rng: Rng): Move {
  const faces = mine.raise!.faces.filter((option) => option.from !== null).map((option) => option.face);
  const most = Math.max(...faces.map((face) => mine.holds[face]));
  const bluff = randInt(rng, BLUFF_ONE_IN) === 0;
  const face = pickOne(bluff ? faces : faces.filter((f) => mine.holds[f] === most), rng);
  const chance = chances(view, mine, me, face);
  const comfort = 0.6 + rng() * 0.32;
  let count = 1;
  while (count < mine.raise!.max && chance[count + 1] >= comfort) count++;
  return { type: "bid", count, face };
}

/** Raise, call, or say it is spot on: whichever is most likely to end well. */
function answer(view: View, mine: Mine, bid: Bid, me: PlayerId, rng: Rng): Move {
  const now = chances(view, mine, me, bid.face);
  const lie = 1 - now[bid.count];
  // Never call what its own dice already prove, unless there is no way up.
  let best: { move: Move; worth: number } = { move: { type: "liar" }, worth: lie > NO_CHANCE ? lie + wobble(rng) : -1 };

  for (const { face, from } of mine.raise?.faces ?? []) {
    if (from === null) continue;
    const chance = chances(view, mine, me, face)[from];
    // An impossible bid fools nobody, a likely one is rarely called.
    const survives = chance + (1 - chance) * Math.min(NERVE, chance);
    const worth = survives * RAISE_WORTH + wobble(rng);
    if (chance > NO_CHANCE && worth > best.worth) best = { move: { type: "bid", count: from, face }, worth };
  }

  if (mine.canSpot) {
    const exact = now[bid.count] - now[bid.count + 1];
    // Being right is worth most to somebody with a die to win back.
    const worth = exact * (mine.dice.length < view.diceEach ? 1.3 : 1) + wobble(rng);
    if (exact > NO_CHANCE && worth > best.worth) best = { move: { type: "spot" }, worth };
  }
  return best.move;
}

/* ------------------------------------------------------------------ */
/* Ghosts                                                              */
/* ------------------------------------------------------------------ */

/** A ghost holds nothing, so all it has to go on is the odds and what people have said. */
function guess(view: View, mine: Mine, rng: Rng): Move | null {
  if (!mine.ghost?.canGuess || mine.ghost.says || !view.bid) return null;
  const { count, face } = view.bid;
  const chance = chances(view, null, "", face)[count];
  return { type: "guess", says: chance + wobble(rng) >= 0.5 ? "true" : "lie" };
}
