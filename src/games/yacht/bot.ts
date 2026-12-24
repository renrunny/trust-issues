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
 * What it costs to use up each box, in points over the rest of the game. Only
 * the differences matter: they are why three sixes belong under sixes and not
 * in choice, and why a bad roll goes under ones. Rounded from what a perfect
 * player would lose by starting without the box.
 */
const COST: Record<Box, number> = {
  ones: 2,
  twos: 4,
  threes: 6,
  fours: 8,
  fives: 11,
  sixes: 13,
  fullHouse: 12,
  fourOfAKind: 8,
  littleStraight: 10,
  bigStraight: 10,
  choice: 22,
  yacht: 8,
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
 * What filling each open box gives up. With three rounds left only the three
 * dearest open boxes are still going to be filled. The cheapest of those three
 * is the one that makes room, so a box only costs what it is dearer than that
 * one, and in the last round nothing costs anything.
 */
function prices(card: Card, roundsLeft: number): Map<Box, number> {
  const open = openBoxes(card);
  const makesRoom = open.map((box) => COST[box]).sort((a, b) => b - a)[roundsLeft - 1];
  return new Map(open.map((box) => [box, Math.max(0, COST[box] - makesRoom)]));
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

/** None to five dice on the table. */
interface Holding {
  /** With fewer than five dice: the six holdings that one more die can make of it, by their position in HOLDINGS. */
  then: number[];
  /** With five dice: what they are worth in each box. */
  worth: Record<Box, number> | null;
}

const nameOf = (dice: readonly number[]): string => [...dice].sort((a, b) => a - b).join("");

/** Every way to hold none to five dice, low to high. Five dice first and none last, so that what a holding can become always comes before it. */
const DICE_HELD: number[][] = (() => {
  const all: number[][] = [[]];
  // The list grows while it is being read, until every holding of four dice has had its fifth.
  for (const dice of all) if (dice.length < DICE) for (let face = dice.at(-1) ?? 1; face <= 6; face++) all.push([...dice, face]);
  return all.reverse();
})();

const POSITION = new Map(DICE_HELD.map((dice, i) => [nameOf(dice), i]));

const HOLDINGS: Holding[] = DICE_HELD.map((dice) => ({
  then: dice.length < DICE ? [1, 2, 3, 4, 5, 6].map((face) => POSITION.get(nameOf([...dice, face]))!) : [],
  worth: dice.length < DICE ? null : (Object.fromEntries(BOXES.map((box) => [box, points(box, dice)])) as Record<Box, number>),
}));

const ALL_OF_THEM = [0, 1, 2, 3, 4];

/** The 32 ways to choose among five dice, by their positions. */
const CHOICES: number[][] = ALL_OF_THEM.reduce<number[][]>((sets, i) => sets.flatMap((set) => [set, [...set, i]]), [[]]);

/** What every holding brings on average after one more roll of the missing dice, less the price of the box. In the order of HOLDINGS. */
function promises(card: Card, roundsLeft: number): number[] {
  const boxes = [...prices(card, roundsLeft)];
  const out: number[] = [];
  for (const { then, worth } of HOLDINGS) {
    if (worth) out.push(boxes.reduce((most, [box, price]) => Math.max(most, worth[box] - price), -Infinity));
    else out.push(then.reduce((sum, next) => sum + out[next], 0) / then.length);
  }
  return out;
}

/** Which dice to leave on the table, by position. All five means: stop rolling. */
export function bestKeep(dice: readonly number[], card: Card, roundsLeft: number): number[] {
  const promise = promises(card, roundsLeft);
  const promiseOf = (keep: readonly number[]) => promise[POSITION.get(nameOf(keep.map((i) => dice[i])))!];
  let best = ALL_OF_THEM;
  let most = promiseOf(best);
  for (const keep of CHOICES) {
    // A hair more is only a rounding error, and no reason to throw good dice again.
    if (promiseOf(keep) > most + 1e-9) [best, most] = [keep, promiseOf(keep)];
  }
  return best;
}
