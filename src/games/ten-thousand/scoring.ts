/** Ten Thousand: what dice are worth, and how that is said out loud. */

import { cap } from "@/games/_shared/play";

/** Dice in the game. */
export const DICE = 6;

const FACES = [1, 2, 3, 4, 5, 6];
const A_ONE = 100;
const A_FIVE = 50;
/** Three ones. Three of any other number are worth a hundred times that number. */
const THREE_ONES = 1000;
/** One of each, with all six dice in one roll. */
const STRAIGHT = 1500;
/** Also with all six dice in one roll. Four of a kind and a pair count as well: that is a pair twice and another one. */
const THREE_PAIRS = 1500;

/** Dice that score together. */
export interface Group {
  /** Which dice: places on the table from 0 to 5, lowest first. */
  dice: number[];
  points: number;
  /** "three fours", "a one", "a straight". Fits after "keeps". */
  label: string;
}

/* ------------------------------------------------------------------ */
/* Words                                                               */
/* ------------------------------------------------------------------ */

const NUMBERS = ["no", "one", "two", "three", "four", "five", "six"];

export const faceName = (face: number, many = false): string => (many ? (face === 6 ? "sixes" : `${NUMBERS[face]}s`) : NUMBERS[face]);

/** "one", "two" and so on, up to six. */
export const numberWord = (n: number): string => NUMBERS[n];

/** "one die", "three dice", "all six dice" */
export const diceWords = (n: number): string => (n === 1 ? "one die" : `${n === DICE ? "all " : ""}${NUMBERS[n]} dice`);

/** 1250 to "1,250" */
export const pointWords = (n: number): string => String(n).replace(/\B(?=(\d{3})+$)/g, ",");

/** "a one", "three ones and a five" */
export function labelOf(groups: readonly Group[]): string {
  const labels = groups.map((g) => g.label);
  return labels.length <= 1 ? (labels[0] ?? "") : `${labels.slice(0, -1).join(", ")} and ${labels.at(-1)}`;
}

/* ------------------------------------------------------------------ */
/* Points                                                              */
/* ------------------------------------------------------------------ */

/** What `n` dice with the same number are worth. Null if they are worth nothing. */
export function pointsForSame(face: number, n: number): number | null {
  if (n >= 3) return (face === 1 ? THREE_ONES : face * 100) * 2 ** (n - 3);
  if (n > 0 && face === 1) return n * A_ONE;
  if (n > 0 && face === 5) return n * A_FIVE;
  return null;
}

/** All six dice as one thing, if they are one. */
function wholeRoll(same: readonly number[][], dice: number[]): Group | null {
  if (dice.length !== DICE) return null;
  if (same.every((d) => d.length === 1)) return { dice, points: STRAIGHT, label: "a straight" };
  if (same.every((d) => d.length % 2 === 0)) {
    // Nobody sees three pairs in 3-3-3-3-6-6, so it is called what it looks like.
    const four = same.findIndex((d) => d.length === 4);
    return { dice, points: THREE_PAIRS, label: four < 0 ? "three pairs" : `four ${faceName(FACES[four], true)} and a pair` };
  }
  return null;
}

/** What all six dice make together, "a straight" for example. Null if they don't, or if they are not all here. */
export function wholeOf(values: readonly (number | null)[], dice: readonly number[]): string | null {
  const same = FACES.map((face) => dice.filter((i) => values[i] === face));
  return wholeRoll(same, [...dice])?.label ?? null;
}

export const sumOf = (groups: readonly Group[]): number => groups.reduce((sum, g) => sum + g.points, 0);

/**
 * These dice as groups that score, the way that pays best, dearest group first.
 * Null unless every single one of them scores. `values` are all the dice on
 * the table, `picked` the places of the ones that are meant.
 */
export function groupsOf(values: readonly (number | null)[], picked: readonly number[]): Group[] | null {
  if (!picked.length) return null;
  const dice = [...picked].sort((a, b) => a - b);
  const same = FACES.map((face) => dice.filter((i) => values[i] === face));
  const groups: Group[] = [];
  let allScore = true;
  same.forEach((group, i) => {
    if (!group.length) return;
    const face = FACES[i];
    const points = pointsForSame(face, group.length);
    if (points === null) allScore = false;
    else groups.push({ dice: group, points, label: group.length === 1 ? `a ${faceName(face)}` : `${NUMBERS[group.length]} ${faceName(face, true)}` });
  });
  const whole = wholeRoll(same, dice);
  // Four ones and two fives are three pairs too, but they are worth more as they are.
  if (whole && (!allScore || whole.points > sumOf(groups))) return [whole];
  return allScore ? groups.sort((a, b) => b.points - a.points) : null;
}

/** Every selection of these dice in which each die scores, most points first, and of those with the same points the fewest dice. */
export function waysToKeep(values: readonly (number | null)[], dice: readonly number[]): { dice: number[]; groups: Group[]; points: number }[] {
  const ways = [];
  for (let mask = 1; mask < 2 ** dice.length; mask++) {
    const picked = dice.filter((_, i) => mask & (1 << i));
    const groups = groupsOf(values, picked);
    if (groups) ways.push({ dice: picked, groups, points: sumOf(groups) });
  }
  return ways.sort((a, b) => b.points - a.points || a.dice.length - b.dice.length);
}

/** The most these dice can bring. Empty for a bust. */
export function bestOf(values: readonly (number | null)[], dice: readonly number[]): Group[] {
  return waysToKeep(values, dice)[0]?.groups ?? [];
}

/**
 * Why this number can't be set aside `picked` at a time, when `rolled` of them
 * are on the table. `whole` is what all six dice make together, if they do.
 */
export function whyNothing(face: number, picked: number, rolled: number, whole: string | null = null): string {
  const name = cap(faceName(face, true));
  if (whole && rolled < 3) return `${name} only count here as part of ${whole}. Take all six dice for that.`;
  if (rolled >= 3) return `${name} only score when you take three or more. Take them all, or leave them.`;
  return picked === 1 && rolled === 1 ? `A single ${faceName(face)} scores nothing. It takes three.` : `Two ${faceName(face, true)} score nothing. It takes three.`;
}
