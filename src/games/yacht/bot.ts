/**
 * The computer player: somebody who has played this for years, but looks only
 * one roll ahead. For every way to keep some of the dice it works out what the
 * next roll brings on average, and it writes something down as soon as rolling
 * on would not improve matters.
 *
 * It also chooses the box for people the clock has caught.
 */

import { BOXES, DICE, openBoxes, points, type Box, type Card } from "./boxes";
import type { Move, View } from "./rules";

/**
 * What each box brings in over an evening. Filling a box uses this up, which is
 * why three sixes belong under sixes and not in choice, and why a bad roll goes
 * under ones.
 */
const USUAL: Record<Box, number> = {
  ones: 2,
  twos: 5,
  threes: 8,
  fours: 11,
  fives: 14,
  sixes: 17,
  fullHouse: 18,
  fourOfAKind: 12,
  littleStraight: 18,
  bigStraight: 18,
  choice: 22,
  yacht: 12,
};

export function decide(view: View): Move | null {
  const mine = view.mine;
  if (!mine || view.phase !== "roll" || mine.done) return null;
  if (mine.rolls === 0) return { type: "roll", roll: 1, keep: [] };
  const card = Object.fromEntries(mine.rows.filter((row) => row.filled !== null).map((row) => [row.box, row.filled!]));
  const roundsLeft = view.rounds - view.round + 1;
  const keep = mine.nextRoll === null ? ALL_OF_THEM : bestKeep(mine.dice, card, roundsLeft);
  if (mine.nextRoll === null || keep.length === DICE) return { type: "score", roll: mine.rolls, box: bestBox(mine.dice, card, roundsLeft) };
  return { type: "roll", roll: mine.nextRoll, keep };
}

/* ------------------------------------------------------------------ */
/* Which box                                                           */
/* ------------------------------------------------------------------ */

/**
 * What filling each open box gives up. In the short game some boxes stay empty
 * anyway: the poorest of them are free, and the others only cost what they
 * bring in above those.
 */
function prices(card: Card, roundsLeft: number): Map<Box, number> {
  const open = openBoxes(card);
  const spare = open.map((box) => USUAL[box]).sort((a, b) => a - b).slice(0, open.length - roundsLeft);
  const free = spare.at(-1) ?? 0;
  return new Map(open.map((box) => [box, Math.max(0, USUAL[box] - free)]));
}

/** The open box that makes the most of these dice: many points now, little lost for later. */
export function bestBox(dice: readonly number[], card: Card, roundsLeft: number): Box {
  let best: Box | null = null;
  let most = -Infinity;
  for (const [box, price] of prices(card, roundsLeft)) {
    const gain = points(box, dice) - price;
    if (gain > most) [best, most] = [box, gain];
  }
  return best!;
}

/* ------------------------------------------------------------------ */
/* Which dice                                                          */
/* ------------------------------------------------------------------ */

/** None to five dice on the table, low to high. */
interface Holding {
  name: string;
  /** With fewer than five dice: the six holdings that one more die can make of it. */
  then: string[];
  /** With five dice: what they are worth in each box. */
  worth: Record<Box, number> | null;
}

const nameOf = (dice: readonly number[]): string => [...dice].sort((a, b) => a - b).join("");

/** All 462 holdings, with five dice first and none last, so that what a holding can become always comes before it. */
const HOLDINGS: Holding[] = (() => {
  const all: number[][] = [[]];
  // The list grows while it is being read, until every holding of four dice has had its fifth.
  for (const dice of all) if (dice.length < DICE) for (let face = dice.at(-1) ?? 1; face <= 6; face++) all.push([...dice, face]);
  return all.reverse().map((dice) => ({
    name: nameOf(dice),
    then: dice.length < DICE ? [1, 2, 3, 4, 5, 6].map((face) => nameOf([...dice, face])) : [],
    worth: dice.length < DICE ? null : (Object.fromEntries(BOXES.map((box) => [box, points(box, dice)])) as Record<Box, number>),
  }));
})();

const ALL_OF_THEM = [0, 1, 2, 3, 4];

/** The 32 ways to choose among five dice, by their positions. */
const CHOICES: number[][] = ALL_OF_THEM.reduce<number[][]>((sets, i) => sets.flatMap((set) => [set, [...set, i]]), [[]]);

/** Which dice to leave on the table, by position. All five means: stop rolling. */
export function bestKeep(dice: readonly number[], card: Card, roundsLeft: number): number[] {
  const boxes = [...prices(card, roundsLeft)];
  const promise = new Map<string, number>();
  for (const { name, then, worth } of HOLDINGS) {
    const value = worth ? Math.max(...boxes.map(([box, price]) => worth[box] - price)) : then.reduce((sum, next) => sum + promise.get(next)!, 0) / 6;
    promise.set(name, value);
  }
  let best = ALL_OF_THEM;
  let most = promise.get(nameOf(dice))!;
  for (const keep of CHOICES) {
    const value = promise.get(nameOf(keep.map((i) => dice[i])))!;
    // A hair more is only a rounding error, and no reason to throw good dice again.
    if (value > most + 1e-9) [best, most] = [keep, value];
  }
  return best;
}
