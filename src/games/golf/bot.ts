/**
 * How the computer plays Golf. It knows what everybody at the table can see:
 * the open cards and the one on the discards. It doesn't remember what went
 * into the discards before that, and hardly anybody at a table does.
 *
 * It looks one move ahead: what would its six cards probably end up counting,
 * if it did this?
 */

import { pack, rankOf, RANKS, type Card, type Rank } from "@/cards/cards";
import { pickOne, type Rng } from "@/game/rng";
import type { PlayerId } from "@/hub/contract";
import { COLUMNS, downIn, isPair, PLACES, pointsOf, totalOf, withCard, type Grid } from "./count";
import { packsFor } from "./engine";
import type { Move, View } from "./rules";

// Settled by playing thousands of holes against itself.
export const TUNED = {
  /** How many more turns it counts on, at most. Counting on more makes it wait for pairs that never come. */
  patience: 3,
  /** What a turn takes off a face-down card, because something better may take its place. */
  better: 0.07,
  /** How likely a turn does something about two open cards that don't match. */
  fix: 0.1,
  /** Two cards are looked at in a turn: the open one and the one from the stock. Not each of them is free to use. */
  looks: 1.4,
  /** What it is worth that the others get only one more turn. */
  close: 1.5,
  /** How much worse than its rivals it may be and still end the hole. */
  behind: 0.5,
  /** What it gives up to keep a card from the next player, per point it would save them. */
  spite: 0.2,
  /** Nobody adds up to the last point. */
  mood: 0.5,
};

/** The cards that could be anywhere, by rank. */
interface Unseen {
  count: Record<Rank, number>;
  all: number;
  /** What one of them counts on average. */
  average: number;
}

const ofRank = (rank: Rank): Card => `${rank}S`;

function unseenIn(view: View): Unseen {
  const seen = [...Object.values(view.players).flatMap((p) => p.grid), view.top, view.drawn?.card ?? null];
  const packs = packsFor(Object.keys(view.players).length);
  const count = Object.fromEntries(RANKS.map((r) => [r, pack({ ranks: [r], packs }).length])) as Record<Rank, number>;
  for (const card of seen) if (card) count[rankOf(card)]--;
  const all = RANKS.reduce((sum, r) => sum + count[r], 0);
  return { count, all, average: RANKS.reduce((sum, r) => sum + count[r] * pointsOf(ofRank(r)), 0) / all };
}

/** What these six will probably count in the end, with this many turns to come. */
function outlook(grid: Grid, turns: number, unseen: Unseen, how = TUNED): number {
  const down = unseen.average * (1 - how.better * turns);
  let sum = 0;
  for (const c of COLUMNS) {
    const open = [grid[c], grid[c + 3]].filter((x): x is Card => x !== null);
    if (!open.length) sum += 2 * down;
    else if (open.length === 1) {
      const points = pointsOf(open[0]) + down;
      const match = unseen.count[rankOf(open[0])] / unseen.all;
      // If a turn never finds its partner, the card lying there may still turn out to be it.
      const pair = 1 - (1 - how.looks * match) ** turns * (1 - match);
      sum += points > 0 ? points * (1 - pair) : points;
    } else if (!isPair(grid, c)) {
      const points = pointsOf(open[0]) + pointsOf(open[1]);
      sum += points > 0 ? points * (1 - how.fix * turns) : points;
    }
  }
  return sum;
}

/** Making a pair out of somebody's half-open column saves them this much more than its open card, since what lies under it goes too. */
const UNDER = 3;

/** What the next player would save with this card. */
function gift(view: View, card: Card): number {
  if (!view.next) return 0;
  const { grid } = view.players[view.next];
  let most = 0;
  for (const c of COLUMNS) {
    const [a, b] = [grid[c], grid[c + 3]];
    if (a && b) {
      const now = isPair(grid, c) ? 0 : pointsOf(a) + pointsOf(b);
      for (const stays of [a, b]) most = Math.max(most, now - (rankOf(stays) === rankOf(card) ? 0 : pointsOf(stays) + pointsOf(card)));
    } else if (a || b) {
      const open = (a ?? b)!;
      if (rankOf(open) === rankOf(card)) most = Math.max(most, pointsOf(open) + UNDER);
    }
  }
  return most;
}

/** Weighs up a finished turn: how these six cards stand, and what the others make of it. */
function weigh(view: View, me: PlayerId, unseen: Unseen, how = TUNED) {
  const others = Object.entries(view.players).filter(([id]) => id !== me).map(([, p]) => p);
  const least = Math.min(...others.map((p) => p.down));
  /** The best of the others, after their last turn. */
  const rival = Math.min(...others.map((p) => outlook(p.grid, 1, unseen, how)));
  return (grid: Grid, out: Card | null): number => {
    const spite = out ? how.spite * gift(view, out) : 0;
    if (view.closer) return outlook(grid, 0, unseen, how) + spite;
    if (downIn(grid) === 0) {
      const total = totalOf(grid);
      return total - how.close + how.behind * Math.max(0, total - rival) + spite;
    }
    return outlook(grid, Math.min(how.patience, Math.max(1, Math.min(least, downIn(grid)))), unseen, how) + spite;
  };
}

/** A move for the owner of this view, or null if there is nothing to do. */
export function chooseMove(view: View, me: PlayerId, rng: Rng, how = TUNED): Move | null {
  const { mine } = view;
  if (!mine) return null;
  if (view.phase === "flip") {
    if (mine.picked!.length) return null;
    // Two different columns, so that there are two cards to find a partner for.
    const column = pickOne(COLUMNS, rng);
    const other = pickOne(COLUMNS.filter((c) => c !== column), rng);
    return { type: "flip", at: [column + 3 * Math.floor(rng() * 2), other + 3 * Math.floor(rng() * 2)] };
  }
  if (view.turn !== me) return null;
  const { grid } = view.players[me];
  const unseen = unseenIn(view);
  const score = weigh(view, me, unseen, how);

  /** What it comes to on average if this place is turned up. The same whatever card is thrown away for it. */
  const turned = PLACES.filter((i) => grid[i] === null).map((at) => {
    let sum = 0;
    for (const r of RANKS) if (unseen.count[r]) sum += unseen.count[r] * score(withCard(grid, at, ofRank(r)), null);
    return { move: { type: "turn", at } as Move, score: sum / unseen.all };
  });
  /** The best thing to do with this card in hand, and what that comes to. */
  const best = (card: Card, mayThrow: boolean, nerves: number): { move: Move; score: number } => {
    const options: { move: Move; score: number }[] = PLACES.map((at) => ({ move: { type: "put", at }, score: score(withCard(grid, at, card), grid[at]) }));
    const lost = mayThrow ? how.spite * gift(view, card) : 0;
    if (mayThrow) options.push(...turned.map((x) => ({ ...x, score: x.score + lost })));
    return options.map((o) => ({ ...o, score: o.score + rng() * nerves })).reduce((x, y) => (y.score < x.score ? y : x));
  };

  if (mine.drawn) return best(mine.drawn.card, mine.turns !== null, how.mood).move;
  if (!mine.pile) return { type: "draw", from: "stock" };
  let stock = 0;
  for (const r of RANKS) if (unseen.count[r]) stock += unseen.count[r] * best(ofRank(r), true, 0).score;
  const pile = best(mine.pile.card, false, 0).score;
  return { type: "draw", from: pile + rng() * how.mood < stock / unseen.all ? "pile" : "stock" };
}
