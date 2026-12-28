/** Blind Man's Bluff: who gets what out of the pot. Whoever ran out of chips can only win what they could match. */

import type { PlayerId } from "@/hub/contract";

export interface Shares {
  /** Chips out of the pot, for everybody who gets some. */
  won: Record<PlayerId, number>;
  /** Chips that couldn't be shared out evenly. They stay on the table. */
  left: number;
  /** Chips that nobody at the showdown could match, back to whoever bet them. Not part of the pot. Null if everybody else had folded: then it is all theirs anyway. */
  back: { who: PlayerId; chips: number } | null;
}

/**
 * `bets` is what everybody put in during this hand, those who folded included.
 * `values` is the card of everybody who is still in. `lying` was in the pot
 * already, and anybody can win that.
 */
export function shareOut(bets: Readonly<Record<PlayerId, number>>, values: Readonly<Record<PlayerId, number>>, lying: number): Shares {
  const paid = { ...bets };
  const ids = Object.keys(paid);
  const inIt = Object.keys(values);
  // Everybody else has folded: they take what lies there, their own bet included, as they would at a table.
  if (inIt.length === 1) return { won: { [inIt[0]]: ids.reduce((sum, id) => sum + paid[id], lying) }, left: 0, back: null };
  const top = ids.reduce((a, b) => (paid[b] > paid[a] ? b : a));
  const second = Math.max(0, ...ids.filter((id) => id !== top).map((id) => paid[id]));
  const back = paid[top] > second ? { who: top, chips: paid[top] - second } : null;
  paid[top] = Math.min(paid[top], second);

  const won: Record<PlayerId, number> = {};
  let left = 0;
  let below = 0;
  let extra = lying;
  // One layer for every different amount that somebody still in has put down.
  for (const level of [...new Set(inIt.map((id) => paid[id]))].sort((a, b) => a - b)) {
    const pot = ids.reduce((sum, id) => sum + Math.min(paid[id], level) - Math.min(paid[id], below), 0) + extra;
    const able = inIt.filter((id) => paid[id] >= level);
    const best = Math.max(...able.map((id) => values[id]));
    const winners = able.filter((id) => values[id] === best);
    for (const id of winners) won[id] = (won[id] ?? 0) + Math.floor(pot / winners.length);
    left += pot % winners.length;
    extra = 0;
    below = level;
  }
  return { won: Object.fromEntries(Object.entries(won).filter(([, n]) => n > 0)), left, back };
}
