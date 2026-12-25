/** How a computer writes and guesses: with the clues from content, and the odd bad idea. Server only. */

import { pickOne, randInt, type Rng } from "@/game/rng";
import { lockedKey, MAX_CLUE, MIN_CLUE, shared, short, trouble, without } from "./engine";
import { CLUES, typable } from "./content";
import { blocked } from "./content/blocked";

function weighted<T>(items: readonly { item: T; w: number }[], rng: Rng): T {
  let x = rng() * items.reduce((sum, i) => sum + i.w, 0);
  for (const { item, w } of items) if ((x -= w) <= 0) return item;
  return items[items.length - 1].item;
}

/** A clue with its burnt letters left out: FREEZE without the E is FRZ. */
const singed = (clue: string, alive: string): string => [...clue].filter((c) => alive.includes(c)).join("");

/** Something for `thing`, or null if every key is dead. The obvious clue comes up most, as it does with people. */
export function writeClue(thing: string, alive: string, rng: Rng): string | null {
  const whole = typable(thing, alive).map((item, i) => ({ item, w: 1 / (1 + i * 0.35) }));
  const rest = (CLUES[thing] ?? [])
    .map((c, i) => ({ item: singed(c, alive), was: c.length, i }))
    .filter((c) => c.item.length < c.was && new Set(c.item).size > 1 && trouble(c.item, thing, alive) === null && !blocked(c.item))
    .map((c) => ({ item: c.item, w: (0.5 * (c.item.length / c.was)) / (1 + c.i * 0.35) }));
  if (whole.length || rest.length) return weighted([...whole, ...rest], rng);
  const keys = without(alive, [lockedKey(thing)]);
  for (let tries = 0; keys && tries < 12; tries++) {
    const pair = pickOne([...keys], rng) + pickOne([...keys], rng);
    const noise = pair.repeat(3).slice(0, MIN_CLUE + randInt(rng, MAX_CLUE - MIN_CLUE + 1));
    if (trouble(noise, thing, alive) === null && !blocked(noise)) return noise;
  }
  return null;
}

/** How much one clue is like another, from 0 to 1. */
export function alike(a: string, b: string): number {
  if (a === b) return 1;
  const [x, y] = [short(a), short(b)];
  if (x === y) return 0.9;
  const share = (2 * shared(x, y).length) / (x.length + y.length);
  return share >= 0.6 ? share * 0.7 : 0;
}

/** How well a clue fits a thing, going by the clues we would have written. */
export function fit(clue: string, thing: string, alive: string): number {
  // That key was locked on the writer's phone, so it can't be this one.
  if (clue.includes(lockedKey(thing))) return 0;
  return Math.max(0, ...(CLUES[thing] ?? []).map((c, i) => Math.max(alike(clue, c), 0.85 * alike(clue, singed(c, alive))) / (1 + i * 0.12)));
}

/** A position on the wall, out of `open`. Usually the best fit, sometimes a hunch. */
export function guessThing(clues: readonly string[], wall: readonly string[], open: readonly number[], alive: string, rng: Rng): number {
  const hunch = rng() < 0.12;
  return weighted(
    open.map((item) => ({ item, w: hunch ? 1 : clues.reduce((w, c) => w * (0.03 + fit(c, wall[item], alive) ** 2), 1) })),
    rng,
  );
}

/** The letter most of the wall could use. */
export function wishFor(burnt: string, alive: string, wall: readonly string[], rng: Rng): string {
  return weighted(
    [...burnt].map((item) => ({ item, w: 0.2 + wall.filter((t) => typable(t, alive + item).length > typable(t, alive).length).length ** 2 })),
    rng,
  );
}
