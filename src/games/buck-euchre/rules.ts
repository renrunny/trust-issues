/** Buck Euchre: stay in and win at least one trick, or drop out while you can. Everybody for themselves. */

import { z } from "zod";
import type { Card } from "@/cards/cards";
import { firstDealer, idsOf, placesBy, winnersOf, wins } from "@/games/_shared/play";
import { defineRules, refuse, type PlayerId, type Refusal, type Results, type Seat, type Table } from "@/hub/contract";
import { chooseMove } from "./bot";
import * as game from "./engine";
import type { State } from "./engine";
import { mustFollow, viewFor, type View } from "./view";

export type { State, Trick } from "./engine";
export type { HandRecord } from "./scoring";
export type { MyView, PlayerView, SummaryRow, View } from "./view";

export type Move =
  /** In (true) or out (false). Sending it again changes it, until the last one has answered. */
  | { type: "stay"; in: boolean }
  /** The dealer takes the turned-up card and puts this one away. Null: they leave it where it is. */
  | { type: "swap"; card: Card | null }
  | { type: "play"; card: Card };

/* ------------------------------------------------------------------ */
/* Moves                                                               */
/* ------------------------------------------------------------------ */

const NOT_YOURS = "You don't have that card. Pick one from your hand.";

function tryStay(s: State, me: PlayerId, stay: boolean, table: Table): State | Refusal {
  if (game.isDirty(s) && s.phase !== "score" && s.phase !== "over") return refuse("Clubs are trumps, so nobody may drop out.");
  if (s.phase === "deal") return refuse("The cards are still going round. One moment.");
  if (s.phase !== "choose") return refuse("Everybody has decided for this hand.");
  return game.choose(s, me, stay, table);
}

function trySwap(s: State, me: PlayerId, card: Card | null, table: Table): State | Refusal {
  if (me !== s.dealer) return refuse("Only the dealer may take the turned-up card.");
  if (s.phase === "deal" || s.phase === "choose" || s.phase === "reveal") return refuse("First everybody has to know who is in.");
  if (s.phase !== "swap") return refuse("It's too late for that in this hand.");
  if (card && !s.hands[me].includes(card)) return refuse(NOT_YOURS);
  return game.swap(s, card, table);
}

function tryPlay(s: State, me: PlayerId, card: Card, table: Table): State | Refusal {
  if (s.phase === "deal" || s.phase === "choose" || s.phase === "reveal") return refuse("First everybody says in or out.");
  if (s.phase === "swap" || s.phase === "swapped") return refuse("The dealer goes first, with the turned-up card. One moment.");
  if (s.phase !== "play") return refuse(s.phase === "trick" ? "Wait for the next trick." : "Wait for the next hand.");
  if (!s.in.includes(me)) return refuse("You're out of this hand. You're back in the next one.");
  if (s.turn !== me) return refuse("It isn't your turn to play yet.");
  if (!s.hands[me].includes(card)) return refuse(NOT_YOURS);
  if (!game.openCards(s).includes(card)) return refuse(mustFollow(s, card));
  return game.playCard(s, card, table);
}

/** Who has to do something. Nobody is kept waiting for a card that plays itself. */
function waiting(s: State): PlayerId[] {
  if (game.asksOne(s)) return game.isForced(s) ? [] : [s.turn];
  return game.undecided(s);
}

/** Time is up. The computer does what it would have in the seat of whoever is late. */
function moveAlong(s: State, table: Table): State {
  if (game.isForced(s)) return game.playCard(s, s.hands[s.turn][0], table);
  for (const id of waiting(s)) {
    const move = chooseMove(viewFor(s, id), id, table.rng)!;
    if (move.type === "stay") game.choose(s, id, move.in, table);
    else if (move.type === "swap") game.swap(s, move.card, table);
    else game.playCard(s, move.card, table);
  }
  return s;
}

/* ------------------------------------------------------------------ */
/* The end                                                             */
/* ------------------------------------------------------------------ */

function results(s: State, seats: readonly Seat[]): Results | null {
  if (s.phase !== "over") return null;
  const places = placesBy(game.scoresOf(s), "low");
  const best = places[0].score!;
  const left = best > 0 ? `with ${best} left` : best === 0 ? "with nothing left" : `at ${-best} below zero`;
  return { places, headline: `${winnersOf(places, seats)} ${wins(places)} ${left}` };
}

const card = z.string().length(2);

export default defineRules<State, Move, View>({
  moves: z.discriminatedUnion("type", [
    z.object({ type: z.literal("stay"), in: z.boolean() }),
    z.object({ type: z.literal("swap"), card: card.nullable() }),
    z.object({ type: z.literal("play"), card }),
  ]),

  start: (table) => game.newMatch(idsOf(table), firstDealer(table), table),

  move(s, me, move, table) {
    if (move.type === "stay") return tryStay(s, me, move.in, table);
    return move.type === "swap" ? trySwap(s, me, move.card, table) : tryPlay(s, me, move.card, table);
  },

  timeout(s, table) {
    switch (s.phase) {
      case "deal":
        return game.afterDeal(s, table);
      case "choose":
      case "swap":
      case "play":
        return moveAlong(s, table);
      case "reveal":
        return game.askDealer(s, table);
      case "alone":
        return game.afterAlone(s, table);
      case "swapped":
        return game.openPlay(s, table);
      case "trick":
        return game.sweep(s, table);
      case "score":
        return game.nextHand(s, table);
      default:
        return s;
    }
  },

  view: (s, me) => viewFor(s, me),

  // While everybody decides at once nothing here changes, however many have answered.
  step: (s) => `${s.phase}:${s.handNo}:${s.beat}`,

  waiting,

  // With the tricks of this hand, which everybody has seen.
  scores: game.runningScores,

  results,

  bot: (view, me, rng) => chooseMove(view, me, rng),
});
