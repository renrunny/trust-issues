/**
 * The computer player. It knows its own card, the cards it has given away and
 * who has them now, and every king on the table. The rest it imagines: a
 * hundred ways the other cards could lie, with the others deciding as people
 * do. Then it does what left it with the lowest card less often.
 *
 * It also listens, as anybody would: somebody who keeps a card of their own
 * accord probably has a decent one.
 */

import { pack, type Card } from "@/cards/cards";
import { randInt, shuffle, type Rng } from "@/game/rng";
import type { PlayerId } from "@/hub/contract";
import { valueOf } from "./engine";
import type { Move, View } from "./rules";

const IMAGINED = 100;
/** People let go of anything lower than this, a bit less at a full table, where the lowest card is lower. */
const usualLimit = (players: number): number => (players <= 2 ? 8 : players <= 3 ? 7 : players <= 5 ? 6 : 5);
/** How much less often somebody keeps a card below that, or tries to swap one above it. */
const UNLIKELY = 0.25;
/** Its feelings, this much either way, in lives. */
const MOOD = 0.04;
const KING = 13;

export function chooseMove(view: View, me: PlayerId, rng: Rng): Move | null {
  const { mine } = view;
  if (!mine?.canKeep) return null;
  if (!mine.canSwap || mine.safe) return { type: "keep" };
  const { keep, swap } = risks(view, me, rng);
  return { type: swap + (rng() * 2 - 1) * MOOD < keep ? "swap" : "keep" };
}

/** How often each choice leaves it with the lowest card, from 0 to 1. */
export function risks(view: View, me: PlayerId, rng: Rng): { keep: number; swap: number } {
  const { turns } = view;
  const mine = view.mine!;
  const known = new Map<PlayerId, number>([[me, mine.value]]);
  const seen: Card[] = [mine.card];
  for (const { card, who } of mine.knows) {
    seen.push(card);
    if (who) known.set(who, valueOf(card));
  }
  for (const id of turns) {
    const { card } = view.players[id];
    if (card && !known.has(id)) {
      seen.push(card);
      known.set(id, KING);
    }
  }
  const unseen = pack().filter((card) => !seen.includes(card)).map(valueOf);
  const limit = usualLimit(turns.length);
  let [keep, swap, all] = [0, 0, 0];
  for (let n = 0; n < IMAGINED; n++) {
    const deck = shuffle(unseen, rng);
    const cards = turns.map((id) => known.get(id) ?? deck.pop()!);
    const weight = turns.reduce((product, id, i) => product * likely(view, id, cards[i], known.has(id), limit), 1);
    const top = deck[randInt(rng, deck.length)];
    all += weight;
    keep += weight * loses(cards, turns.indexOf(me), false, top, limit);
    swap += weight * loses(cards, turns.indexOf(me), true, top, limit);
  }
  return { keep: keep / all, swap: swap / all };
}

/** How well a card fits what its owner did. */
function likely(view: View, id: PlayerId, value: number, known: boolean, limit: number): number {
  const { did } = view.players[id];
  if (known || !did) return 1;
  if (did === "keep") return value >= limit ? 1 : UNLIKELY;
  return did === "cuckoo" && value >= limit ? UNLIKELY : 1;
}

/**
 * Plays the hand to its end in one imagined world. `cards` lie in the order of
 * the turns, the dealer's last. 1 if whoever sits at `at` ends up lowest.
 */
function loses(cards: readonly number[], at: number, first: boolean, top: number, limit: number): number {
  const now = [...cards];
  /** Where my card is, and what the player whose turn it is knows to lie behind them. */
  let behind: number | null = null;
  for (let i = at; i < now.length; i++) {
    const wants = i === at ? first : behind !== null && behind < now[i] ? false : now[i] < limit || (behind !== null && behind > now[i] && now[i] <= limit + 1);
    behind = null;
    if (!wants) continue;
    if (i === now.length - 1) {
      if (top !== KING) now[i] = top;
    } else if (now[i + 1] !== KING) {
      [now[i], now[i + 1]] = [now[i + 1], now[i]];
      behind = now[i];
    }
  }
  return now[at] === Math.min(...now) ? 1 : 0;
}
