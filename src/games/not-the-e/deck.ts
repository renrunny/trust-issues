/** Which wall goes up, and which of its eight things are handed out. Pure, server only. */

import { shuffle, type Rng } from "@/game/rng";
import { letters, lockedKey } from "./engine";
import { typable, wallOf, type Wall } from "./content";

/** A noise is a noise however long: BZZ and BZZZZZ are the same clue. */
const gist = (clue: string): string => clue.replace(/(.)\1+/g, "$1").slice(0, 3);

/** 2: we know a clue that fits nothing else on this wall. 1: we know one, but it fits a neighbour too. 0: we don't know one. */
export function ease(thing: string, wall: readonly string[], alive: string): 0 | 1 | 2 {
  const mine = typable(thing, alive);
  if (!mine.length) return 0;
  const theirs = new Set(wall.filter((t) => t !== thing).flatMap((t) => typable(t, alive).map(gist)));
  return mine.some((c) => !theirs.has(gist(c))) ? 2 : 1;
}

/**
 * A living letter that only this thing has would give it away without any
 * clue: QQQ for the MOSQUITO. Such things stay on the wall but aren't handed
 * out if there is something better. Early on that is only worth avoiding for
 * the rare letters; later there are so few left that it is for all of them.
 */
export function givesAway(thing: string, wall: readonly string[], alive: string): boolean {
  const risky = alive.length > 18 ? "JQXZ" : alive;
  return [...new Set(letters(thing))].some((c) => c !== lockedKey(thing) && risky.includes(c) && alive.includes(c) && !wall.some((t) => t !== thing && letters(t).includes(c)));
}

/** The first wall on the list on which `need` things can be written well; failing that, the best there is. The list starts with the ones this room hasn't had. */
export function chooseWall(ids: readonly string[], alive: string, need: number, used: readonly string[]): Wall {
  let best = wallOf(ids[0]);
  let top = -1;
  for (const [i, id] of ids.entries()) {
    const wall = wallOf(id);
    const eases = wall.things.map((t) => ease(t, wall.things, alive));
    const good = Math.min(need, eases.filter((e) => e === 2).length);
    const some = Math.min(need, eases.filter((e) => e > 0).length);
    // Being playable matters most, then that it is fresh and that nobody meets the same thing twice in a game.
    const points = some * 100 + good * 10 - wall.things.filter((t) => used.includes(t)).length - i * 0.2;
    if (points > top) {
      top = points;
      best = wall;
    }
    // Everything after this one is staler, so it can't be better than perfect.
    if (top >= need * 110 - i * 0.2) break;
  }
  return best;
}

/** Positions on the wall of the things to hand out, best ones first and in no order otherwise. */
export function handOut(wall: readonly string[], alive: string, need: number, rng: Rng): number[] {
  const rank = (i: number) => ease(wall[i], wall, alive) * 2 - (givesAway(wall[i], wall, alive) ? 1 : 0);
  const all = shuffle(
    wall.map((_, i) => ({ i, rank: rank(i) })),
    rng,
  ).sort((a, b) => b.rank - a.rank);
  return all.slice(0, need).map((x) => x.i);
}

/** Never seen first, then the ones seen longest ago. */
export function freshest(walls: readonly Wall[], seen: Readonly<Record<string, number>>, rng: Rng): string[] {
  return shuffle(
    walls.map((w) => w.id),
    rng,
  ).sort((a, b) => (seen[a] ?? 0) - (seen[b] ?? 0));
}

