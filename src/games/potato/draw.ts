/** Picks tonight's six contests, so that they need six different things and the oldest ones come back first. */

import { pickOne, randInt, type Rng } from "@/game/rng";
import { CONTESTS, type Contest } from "./content";
import { MAX_TURNS, ROUNDS, SWAP } from "./engine";

/** How many contests in one game may need something fetched first. */
const MAX_PROPS = 2;
/** Counting and comparing is over in five seconds, but it is quiet. */
const MAX_QUIET = 1;
/** One after the other is a good show, but three of them are a waiting room. */
const MAX_ONE_BY_ONE = 2;
/** Three ways to push something across a floor. Never two of them in a row. */
const push = (c: Contest) => c.family === "roll" || c.family === "slide" || c.family === "spin";

export function drawContests(rng: Rng, seen: Readonly<Record<string, number>>, sides: number): string[] {
  const row: (Contest | null)[] = Array.from({ length: ROUNDS }, () => null);
  const swapAt = SWAP - 1;
  // With two sides a vote without yourself is always one all, so those two settle the fifth by looking as well.
  const sillyAt = sides >= 3 ? swapAt : -1;

  const fits = (c: Contest, at: number, strict: boolean): boolean => {
    const rest = row.filter((x): x is Contest => x !== null);
    if (!!c.silly !== (at === sillyAt)) return false;
    if (c.turns && sides > MAX_TURNS) return false;
    if (rest.some((x) => x.family === c.family)) return false;
    if (at === 0 && !c.opener) return false;
    if (at === ROUNDS - 1 && !c.blind) return false;
    if (!strict) return true;
    if (rest.some((x) => x.wants === c.wants)) return false;
    if (c.needs && rest.filter((x) => x.needs).length >= MAX_PROPS) return false;
    if (c.quiet && rest.filter((x) => x.quiet).length >= MAX_QUIET) return false;
    if (c.turns && rest.filter((x) => x.turns && !x.silly).length >= MAX_ONE_BY_ONE) return false;
    if (push(c) && [row[at - 1], row[at + 1]].some((x) => x && push(x))) return false;
    return true;
  };

  // The first and the last are the hardest to please, so they choose first.
  for (const at of [0, ROUNDS - 1, swapAt, 1, 2, 3]) {
    let pool = CONTESTS.filter((c) => fits(c, at, true));
    if (!pool.length) pool = CONTESTS.filter((c) => fits(c, at, false));
    row[at] = freshest(pool, seen, rng);
  }
  return row.map((c) => c!.id);
}

/** Any contest nobody has played yet; if there is none, one of those that were played longest ago. */
function freshest(pool: readonly Contest[], seen: Readonly<Record<string, number>>, rng: Rng): Contest {
  const fresh = pool.filter((c) => !seen[c.id]);
  if (fresh.length) {
    // First the kind of contest, then which one, so that a kind with many isn't on every night.
    const family = pickOne([...new Set(fresh.map((c) => c.family))], rng);
    return pickOne(fresh.filter((c) => c.family === family), rng);
  }
  const old = [...pool].sort((a, b) => seen[a.id] - seen[b.id]);
  return old[randInt(rng, Math.min(3, old.length))];
}
