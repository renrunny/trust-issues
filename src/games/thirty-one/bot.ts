/**
 * How the computer plays Thirty-One. It knows its own cards, the turned-up card
 * and what others took from the discards in plain sight. It doesn't remember
 * what has gone into the discards, and hardly anybody at a kitchen table does.
 */

import { pack, suitOf, type Card } from "@/cards/cards";
import type { Rng } from "@/game/rng";
import type { PlayerId } from "@/hub/contract";
import type { Move, View } from "./rules";
import { pointsOf, throwsFrom, valueOf } from "./worth";

/** The hand it knocks with in the first round against one other player. */
const KNOCK_AT = 22;
/** Everybody's hands get better, so it waits for this much more with every round. */
const EACH_ROUND = 1.5;
/** Somebody has to be lower, and with more people somebody usually is. */
const EACH_PLAYER = 0.75;
/** A knock that goes wrong costs two lives. With one left there is only one to lose. */
const NOTHING_TO_LOSE = 1;
/** Its nerves, up or down, so that nobody can read a hand from a knock. */
const MOOD = 1;
/** What it is worth not to give the next player a card in a suit they are collecting, per point on the card. */
const GIFT = 0.15;

/** A move for the owner of this view, or null if it isn't their turn. Without `mayKnock` it always takes a card. */
export function chooseMove(view: View, me: PlayerId, rng: Rng, mayKnock = true): Move | null {
  if (!view.mine || view.turn !== me) return null;
  if (view.phase === "discard") return { type: "discard", card: chooseThrow(view) };
  if (mayKnock && view.mine.canKnock && view.mine.worth.value >= knockLevel(view, me) + (rng() * 2 - 1) * MOOD) return { type: "knock" };
  return { type: "draw", from: takes(view) ? "pile" : "stock" };
}

/** The hand from which it knocks. */
export function knockLevel(view: View, me: PlayerId): number {
  const others = Object.values(view.players).filter((p) => p.cards > 0).length - 1;
  const level = KNOCK_AT + (view.round - 1) * EACH_ROUND - (others - 1) * EACH_PLAYER;
  return Math.min(29, level) - (view.players[me].lives === 1 ? NOTHING_TO_LOSE : 0);
}

/** The cards that could be anywhere: not in its own hand, not turned up, and not seen going to somebody else. */
function unseen(view: View): Card[] {
  const seen = [...view.mine!.hand, ...Object.values(view.players).flatMap((p) => p.holds), ...(view.top ? [view.top] : [])];
  return pack().filter((c) => !seen.includes(c));
}

/** What three cards are worth on average after one more draw from the stock and the best throw. */
function outlook(hand: readonly Card[], stock: readonly Card[]): number {
  const best = (card: Card) => Math.max(valueOf(hand), ...hand.map((_, i) => valueOf([...hand.slice(0, i), ...hand.slice(i + 1), card])));
  return stock.reduce((sum, card) => sum + best(card), 0) / stock.length;
}

/** It takes the turned-up card if that is better than what the stock usually brings. */
function takes(view: View): boolean {
  const { pile, hand } = view.mine!;
  return !!pile && pile.gain > 0 && pile.worth.value >= outlook(hand, unseen(view));
}

/**
 * It keeps the three cards with the best chances. Somebody else's knock always
 * leaves it one more turn, so what matters is the hand after another draw; only
 * on its very last turn do the cards count as they are.
 */
function chooseThrow(view: View): Card {
  const mine = view.mine!;
  const stock = unseen(view);
  const collecting = view.next ? view.players[view.next].holds.map(suitOf) : [];
  const score = ({ card, left }: { card: Card; left: Card[] }) => {
    const value = valueOf(left);
    if (value === 31) return 100;
    const gift = collecting.includes(suitOf(card)) ? pointsOf(card) * GIFT : 0;
    return (mine.lastTurn ? value : outlook(left, stock)) - gift;
  };
  return throwsFrom(mine.hand, mine.stuck)
    .map((x) => ({ card: x.card, score: score(x) }))
    .reduce((best, x) => (x.score > best.score ? x : best)).card;
}
