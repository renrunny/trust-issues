/**
 * Ten Thousand: the odds, worked out exactly by looking at every way the dice
 * can fall. Each number is worked out once and then remembered.
 */

import { DICE, groupsOf, pointsForSame, sumOf } from "./scoring";

/** One way to go on after a roll. */
interface Keep {
  points: number;
  /** Dice for the next roll. Six again once all of them have scored. */
  left: number;
}

/** All the rolls that leave the same choice. */
interface Fall {
  /** How many of them there are. */
  count: number;
  /** For each number of dice set aside, the most points. */
  keeps: Keep[];
}

/** With this much at stake only the next roll is looked at, and not what might come after it. */
const PLENTY = 3000;

const falls = new Map<number, Fall[]>();

const factorial = (n: number): number => (n <= 1 ? 1 : n * factorial(n - 1));

/** Every roll of `n` dice with the numbers in order: 1-1-2, but not 1-2-1. */
function sortedRolls(n: number, from = 1): number[][] {
  if (n === 0) return [[]];
  return [1, 2, 3, 4, 5, 6].filter((face) => face >= from).flatMap((face) => sortedRolls(n - 1, face).map((rest) => [face, ...rest]));
}

/** For each number of dice that can be set aside, the most points. `same[0]` is how many ones there are, and so on. */
function keepsOf(values: number[], same: readonly number[]): Keep[] {
  // best[n]: the most points with n dice, or -1 if n dice can't all score.
  let best = [0];
  same.forEach((rolled, i) => {
    const next = Array<number>(best.length + rolled).fill(-1);
    for (let n = 0; n <= rolled; n++) {
      const points = n ? pointsForSame(i + 1, n) : 0;
      if (points !== null) best.forEach((had, k) => had >= 0 && (next[k + n] = Math.max(next[k + n], had + points)));
    }
    best = next;
  });
  // A straight and three pairs only exist as a whole.
  const whole = values.length === DICE ? groupsOf(values, values.map((_, i) => i)) : null;
  if (whole) best[values.length] = sumOf(whole);
  return best.flatMap((points, n) => (n > 0 && points >= 0 ? [{ points, left: values.length - n || DICE }] : []));
}

/** Everything that can happen to `dice` dice, except a bust. */
function fallsOf(dice: number): Fall[] {
  const known = falls.get(dice);
  if (known) return known;
  const all = new Map<string, Fall>();
  for (const values of sortedRolls(dice)) {
    const same = [1, 2, 3, 4, 5, 6].map((face) => values.filter((v) => v === face).length);
    const keeps = keepsOf(values, same);
    if (!keeps.length) continue;
    // In how many ways the dice can be swapped round and still be this roll.
    const count = same.reduce((ways, n) => ways / factorial(n), factorial(dice));
    const key = JSON.stringify(keeps);
    const fall = all.get(key);
    if (fall) fall.count += count;
    else all.set(key, { count, keeps });
  }
  falls.set(dice, [...all.values()]);
  return falls.get(dice)!;
}

/** What a roll of `dice` dice brings on average, if the best is made of each one. A bust brings nothing. */
function average(dice: number, value: (keep: Keep) => number): number {
  const total = fallsOf(dice).reduce((sum, fall) => sum + fall.count * fall.keeps.reduce((best, keep) => Math.max(best, value(keep)), 0), 0);
  return total / 6 ** dice;
}

function remembered(memory: Map<number, number>, dice: number, points: number, work: () => number): number {
  const key = points * 10 + dice;
  let answer = memory.get(key);
  if (answer === undefined) memory.set(key, (answer = work()));
  return answer;
}

const worths = new Map<number, number>();
const chances = new Map<number, number>();
const busts = new Map<number, number>();

/** The chance, from 0 to 1, that none of `dice` dice score. */
export function chanceOfBust(dice: number): number {
  return remembered(busts, dice, 0, () => 1 - average(dice, () => 1));
}

/** How many points a turn brings on average when it goes on with this many dice and `stake` points to lose. */
export function worthOfRolling(stake: number, dice: number): number {
  const then = (now: number, left: number) => (stake >= PLENTY ? now : Math.max(now, worthOfRolling(now, left)));
  return remembered(worths, dice, stake, () => average(dice, (keep) => then(stake + keep.points, keep.left)));
}

/** The chance, from 0 to 1, of scoring at least `points` more this turn, for somebody who won't stop before that. */
export function chanceToGet(points: number, dice: number): number {
  if (points <= 0) return 1;
  return remembered(chances, dice, points, () => average(dice, (keep) => chanceToGet(points - keep.points, keep.left)));
}

/** The same for somebody who can't stop now but has to roll at least once, even with enough points already. */
export function chanceByRolling(points: number, dice: number): number {
  return Math.min(chanceToGet(points, dice), 1 - chanceOfBust(dice));
}

/** A chance in whole percent. Never 0 for something that can happen, or 100 for something that can fail. */
export function percent(chance: number): number {
  if (chance <= 0 || chance >= 1) return Math.round(chance * 100);
  return Math.min(99, Math.max(1, Math.round(chance * 100)));
}
