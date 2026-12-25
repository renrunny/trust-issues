/**
 * How the computer plays Thirty-One. It knows its own cards, the turned-up card
 * and what others took from the discards in plain sight. It doesn't remember
 * what has gone into the discards, and hardly anybody at a kitchen table does.
 */

import { pack, suitOf, type Card } from "@/cards/cards";
import type { Rng } from "@/game/rng";
import type { PlayerId } from "@/hub/contract";
import type { Move, View } from "./rules";
import { pointsOf, THIRTY_ONE, throwsFrom, valueOf } from "./worth";

// When to knock was settled by playing thousands of games against itself. Two points lower, and it loses more
// often, and with four people nearly half the knocks come before everybody has had a turn. A point or two
// higher makes little difference.
/** The hand it knocks with in the first round, against one other player. */
const KNOCK_AT = 23;
/** Everybody's hands get better, so it wants this much more with every round. */
const EACH_ROUND = 1.5;
/** Only the lowest hand pays, so the more people there are, the less it takes. */
const EACH_PLAYER = 1;
/** Waiting for more than this is waiting for ever. */
const GOOD_ENOUGH = 27;
/** A knock that goes wrong costs two lives, but with one left there is only one to lose. */
const NOTHING_TO_LOSE = 1;
/** Its nerves, this much up or down, so that nobody can read a hand from a knock. */
const MOOD = 2;
/** With less than this it never knocks. At a full table it might even be right to, but everybody would laugh. */
const LEAST = 17;
/** What it gives up to keep a card from the next player, who is seen to be collecting that suit. Per point on the card. */
const SPITE = 0.1;

/** A move for the owner of this view, or null if it isn't their turn. Without `mayKnock` it always takes a card. */
export function chooseMove(view: View, me: PlayerId, rng: Rng, mayKnock = true): Move | null {
  const { mine } = view;
  if (!mine || view.turn !== me) return null;
  if (view.phase === "discard") return { type: "discard", card: chooseThrow(view) };
  const level = knockLevel(view, me) + (rng() * 2 - 1) * MOOD;
  if (mayKnock && mine.canKnock && mine.worth.value >= Math.max(LEAST, level)) return { type: "knock" };
  return { type: "draw", from: wantsPile(view) ? "pile" : "stock" };
}

/** About how good a hand has to be for a knock. */
export function knockLevel(view: View, me: PlayerId): number {
  const others = Object.values(view.players).filter((p) => p.cards > 0).length - 1;
  const level = KNOCK_AT + (view.round - 1) * EACH_ROUND - (others - 1) * EACH_PLAYER;
  return Math.min(GOOD_ENOUGH, level) - (view.players[me].lives === 1 ? NOTHING_TO_LOSE : 0);
}

/** The cards that could be anywhere: not in its own hand, not turned up, and not seen going to somebody else. */
function unseen(view: View): Card[] {
  const seen = [...view.mine!.hand, ...Object.values(view.players).flatMap((p) => p.holds), view.top];
  return pack().filter((card) => !seen.includes(card));
}

/** What three cards are worth on average after one more card from the stock and the best throw. */
function outlook(hand: readonly Card[], stock: readonly Card[]): number {
  const now = valueOf(hand);
  const pairs = throwsFrom(hand).map((x) => x.left);
  let sum = 0;
  for (const card of stock) {
    let best = now;
    for (const [a, b] of pairs) best = Math.max(best, valueOf([a, b, card]));
    sum += best;
  }
  return sum / stock.length;
}

/** It takes the turned-up card if that is better than what the stock usually brings. */
function wantsPile(view: View): boolean {
  const { pile, hand } = view.mine!;
  return !!pile?.helps && pile.worth.value >= outlook(hand, unseen(view));
}

/**
 * It keeps the three cards with the best chances. A knock by somebody else
 * always leaves it one more turn, so what matters is the hand after another
 * draw. Only on its last turn do the cards count just as they are.
 */
function chooseThrow(view: View): Card {
  const mine = view.mine!;
  const stock = unseen(view);
  const wanted = view.next ? view.players[view.next].holds.map(suitOf) : [];
  const score = (card: Card, left: Card[]) => {
    const now = valueOf(left);
    if (now === THIRTY_ONE) return Infinity;
    const gift = wanted.includes(suitOf(card)) ? pointsOf(card) * SPITE : 0;
    // At the very end spite only decides between throws that leave the same.
    return mine.lastTurn ? now - gift / 100 : outlook(left, stock) - gift;
  };
  return throwsFrom(mine.hand, mine.stuck)
    .map((x) => ({ card: x.card, score: score(x.card, x.left) }))
    .reduce((best, x) => (x.score > best.score ? x : best)).card;
}
