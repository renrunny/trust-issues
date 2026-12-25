/**
 * The computer player. It plays the way a grown-up does with children at the
 * table: it listens to who asks for what, asks where the cards are most likely
 * to be, and forgets what was said a while ago.
 *
 * It sees its own view and nothing else. Everything it knows about other hands
 * follows from the questions that everybody heard.
 */

import { RANKS, type Rank } from "@/cards/cards";
import { randInt, type Rng } from "@/game/rng";
import type { PlayerId } from "@/hub/contract";
import type { Asked, Move, View } from "./rules";

// Settled by playing thousands of games against two computers: with these, somebody who listens to
// the last round only wins one game in four, and somebody who listens to everything two in five.
/** It remembers at least this many of the last questions, and up to so many more. Never less than its own turn so far. */
const MEMORY = 2;
const MEMORY_SPREAD = 2;
/** Asking for a rank it holds more of is worth this much per card: a book is nearer, and it gives less away. */
const NEARER = 0.06;
/** A little whim, because nobody works out the odds in this game. */
const WHIM = 0.2;
/** However short its memory, it doesn't put the question that has just failed to the same person again. */
const TWICE = 0.5;
/** Nor does it ask for something that can't be there, unless there is nothing better. */
const HOPELESS = 1;

/** What a listener knows about one hand. */
interface Hunch {
  /** Certainly holds at least this many of a rank. */
  sure: Partial<Record<Rank, number>>;
  /** How many cards they had fished unseen when they were last known to hold none of a rank. */
  none: Partial<Record<Rank, number>>;
  /** Cards they have fished unseen. Each could be anything. */
  fished: number;
  /** An empty hand holds none of anything. This is `none` for all ranks at once. */
  empty: number | null;
}

/** Goes through the questions one by one, the way they were heard. */
function listen(questions: readonly Asked[], everybody: readonly PlayerId[]): Record<PlayerId, Hunch> {
  const hunches: Record<PlayerId, Hunch> = Object.fromEntries(everybody.map((id) => [id, { sure: {}, none: {}, fished: 0, empty: null }]));
  for (const q of questions) {
    const asker = hunches[q.asker];
    const target = hunches[q.target];
    // Nobody may ask for a rank they don't hold.
    asker.sure[q.rank] = Math.max(asker.sure[q.rank] ?? 0, 1) + (q.got ?? 0) + (q.drew === "match" ? 1 : 0);
    target.sure[q.rank] = 0;
    target.none[q.rank] = target.fished;
    if (q.drew === "card") asker.fished++;
    for (const id of q.refills) hunches[id] = { sure: {}, none: {}, fished: hunches[id].fished + 1, empty: hunches[id].fished };
  }
  return hunches;
}

/** How many cards of a hand could be this rank, when `hidden` of them could be anything. */
function room(hunch: Hunch, rank: Rank, hidden: number): number {
  const since = Math.max(hunch.none[rank] ?? -1, hunch.empty ?? -1);
  // They had none a while ago, so only what they have fished since can be one.
  return since < 0 ? hidden : Math.min(hidden, hunch.fished - since);
}

export function chooseMove(view: View, me: PlayerId, rng: Rng): Move | null {
  const mine = view.mine;
  if (!mine?.turn) return null;

  // With an empty pond nothing new comes in, so it remembers everything, and nobody asks in circles.
  const memory = view.pond ? Math.max(MEMORY + randInt(rng, MEMORY_SPREAD + 1), view.streak) : view.history.length;
  const everybody = Object.keys(view.players);
  const others = everybody.filter((id) => id !== me);
  const hunches = listen(view.history.slice(Math.max(0, view.history.length - memory)), everybody);
  const laid = everybody.flatMap((id) => view.players[id].books);
  const open = RANKS.filter((r) => !laid.includes(r));

  const sure = (id: PlayerId, rank: Rank) => hunches[id].sure[rank] ?? 0;
  /** Cards in a hand that could still be anything. */
  const hidden = (id: PlayerId) => view.players[id].cards - open.reduce((sum, r) => sum + sure(id, r), 0);
  const unseen = view.pond + others.reduce((sum, id) => sum + hidden(id), 0);

  /** From 0 to 1: how likely this player has one, when I hold `held` myself. */
  const chance = (id: PlayerId, rank: Rank, held: number): number => {
    if (sure(id, rank)) return 1;
    const missing = 4 - held - others.reduce((sum, x) => sum + sure(x, rank), 0);
    return missing ? 1 - (1 - missing / unseen) ** room(hunches[id], rank, hidden(id)) : 0;
  };

  const last = view.history.findLast((q) => q.asker === me);
  const worth = (id: PlayerId, rank: Rank, held: number): number => {
    const likely = chance(id, rank, held);
    const twice = last?.target === id && last.rank === rank && likely < 1;
    return likely + NEARER * (held + sure(id, rank)) + WHIM * rng() - (likely ? 0 : HOPELESS) - (twice ? TWICE : 0);
  };

  const choices = mine.ranks.flatMap(({ rank, cards }) =>
    mine.targets.filter((x) => x.ok).map(({ id }) => ({ target: id, rank, worth: worth(id, rank, cards.length) })),
  );
  const { target, rank } = choices.reduce((best, x) => (x.worth > best.worth ? x : best));
  return { type: "ask", target, rank };
}
