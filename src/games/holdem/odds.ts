/**
 * Chances, worked out by dealing the missing cards many times over. Only ever
 * from cards that whoever is asking can see: everything else counts as unknown,
 * also a card that somebody has folded.
 */

import { pack, without, type Card } from "@/cards/cards";
import { randInt, type Rng } from "@/game/rng";
import type { PlayerId } from "@/hub/contract";
import { rate } from "./hands";

export const BOARD_SIZE = 5;

/** With this many boards the percentages are right to within two or three. */
const BOARDS = 500;

/** Brings `n` cards picked at random to the front of `cards`, and leaves the rest behind them. */
export function shuffleFirst(cards: Card[], n: number, rng: Rng): void {
  for (let i = 0; i < n; i++) {
    const j = i + randInt(rng, cards.length - i);
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
}

/** The cards that are in none of these places. */
export const unseen = (...seen: (readonly Card[])[]): Card[] => without(pack(), seen.flat());

/** Every way the last one or two cards can fall. */
function lastCards(cards: readonly Card[], missing: number): Card[][] {
  if (missing <= 1) return missing ? cards.map((card) => [card]) : [[]];
  return cards.flatMap((card, i) => cards.slice(i + 1).map((other) => [card, other]));
}

function someBoards(cards: Card[], missing: number, rng: Rng): Card[][] {
  return Array.from({ length: BOARDS }, () => {
    shuffleFirst(cards, missing, rng);
    return cards.slice(0, missing);
  });
}

/**
 * Shares into whole percent. 0 and 100 are kept for what is certain, so that
 * nobody who was at 0 ever wins. What rounding leaves over goes to the
 * favourite, where it shows the least, so that the numbers add up.
 */
function inPercent(shares: readonly number[], certain: boolean): number[] {
  const percent = shares.map((share) => (share > 0 || !certain ? Math.max(1, Math.round(share * 100)) : 0));
  const top = Math.max(...percent);
  if (percent.filter((n) => n === top).length === 1) percent[percent.indexOf(top)] += 100 - percent.reduce((sum, n) => sum + n, 0);
  return percent;
}

/**
 * How likely each of these open hands is to be the best one once all five cards
 * are on the table, in whole percent. A tie is shared. With at most two cards
 * to come every possibility is counted, before that a good sample of them.
 */
export function chancesOf(hands: Readonly<Record<PlayerId, readonly Card[]>>, board: readonly Card[], rng: Rng): Record<PlayerId, number> {
  const ids = Object.keys(hands);
  const rest = unseen(board, ...Object.values(hands));
  const missing = BOARD_SIZE - board.length;
  const boards = missing <= 2 ? lastCards(rest, missing) : someBoards(rest, missing, rng);
  const won = ids.map(() => 0);
  for (const more of boards) {
    const table = [...board, ...more];
    const rates = ids.map((id) => rate([...hands[id], ...table]));
    const best = Math.max(...rates);
    const ties = rates.filter((r) => r === best).length;
    rates.forEach((r, i) => {
      if (r === best) won[i] += 1 / ties;
    });
  }
  const percent = inPercent(won.map((n) => n / boards.length), missing <= 2);
  return Object.fromEntries(ids.map((id, i) => [id, percent[i]]));
}
