/** Gin: who may do what. The hand itself is in engine.ts, and what each screen may see in view.ts. */

import { z } from "zod";
import type { Card } from "@/cards/cards";
import { by, firstDealer, idsOf, placesBy, tell, winnersOf } from "@/games/_shared/play";
import { defineRules, refuse, type PlayerId, type Refusal, type Results, type Seat, type Table } from "@/hub/contract";
import { chooseMove } from "./bot";
import * as game from "./engine";
import type { State } from "./engine";
import { viewFor, WHY_STUCK, type View } from "./view";

export type { Ending, Happening, State } from "./engine";
export type { MeldView, MyView, PlayerView, ShownHand, ThrowView, View } from "./view";

export type Move =
  /** Take the turned-up card (also when it is the first one, on offer), or one from the stock. */
  | { type: "draw"; from: "stock" | "pile" }
  /** Turn the first card down. */
  | { type: "pass" }
  /** Throw one of eleven cards away, and knock with that or not. */
  | { type: "throw"; card: Card; knock?: boolean };

/** Why this player can't do anything now, or null if they can. */
function notNow(s: State, me: PlayerId): string | null {
  if (s.phase === "deal") return "One moment, the cards are still going round.";
  if (!game.isTurn(s)) return "Wait for the next hand.";
  if (s.turn !== me) return "It isn't your turn yet.";
  return game.isForced(s) ? "Nobody wanted the first card, so one from the stock comes by itself." : null;
}

function tryThrow(s: State, card: Card, knock: boolean, table: Table): State | Refusal {
  if (s.phase !== "throw") return refuse("Take a card first. Then you throw one away.");
  if (!s.hands[s.turn].includes(card)) return refuse("You don't have that card. Pick one from your hand.");
  if (card === game.stuckCard(s)) return refuse(WHY_STUCK);
  if (!knock) return game.throwCard(s, card, table);
  const left = game.leftWithout(s, card);
  if (left > game.KNOCK_AT) return refuse(`You need ${game.KNOCK_AT} or less to knock. Without that card you have ${left}.`);
  return game.knock(s, card, table);
}

function act(s: State, me: PlayerId, move: Move, table: Table): State | Refusal {
  const no = notNow(s, me);
  if (no) return refuse(no);
  switch (move.type) {
    case "pass":
      return s.phase === "offer" ? game.pass(s, table) : refuse("You can only pass on the very first card. Take one now.");
    case "draw":
      if (s.phase === "throw") return refuse("You have already taken a card. Throw one away now.");
      if (s.phase === "offer" && move.from === "stock") return refuse("First say if you want the turned-up card.");
      return game.draw(s, move.from, table);
    case "throw":
      return tryThrow(s, move.card, move.knock === true, table);
  }
}

/** Time is up, so the table finishes this turn: both halves of it, because nobody is there for the second one either. */
function playFor(s: State, table: Table): State {
  if (game.isForced(s)) return game.draw(s, "stock", table);
  const late = s.turn;
  tell(s, `The table plays for ${by(late)}.`, { who: late });
  const once = () => act(s, late, chooseMove(viewFor(s, late), late, table.rng)!, table);
  if (s.phase !== "throw") once();
  if (game.isTurn(s) && s.phase === "throw" && s.turn === late) once();
  return s;
}

function results(s: State, seats: readonly Seat[]): Results | null {
  if (s.phase !== "over") return null;
  const places = placesBy(s.scores);
  return { places, headline: `${winnersOf(places, seats)} wins, ${places[0].score} to ${places[1].score}` };
}

export default defineRules<State, Move, View>({
  moves: z.discriminatedUnion("type", [
    z.object({ type: z.literal("draw"), from: z.enum(["stock", "pile"]) }),
    z.object({ type: z.literal("pass") }),
    z.object({ type: z.literal("throw"), card: z.string().length(2), knock: z.boolean().optional() }),
  ]),

  start: (table) => game.newMatch(idsOf(table), firstDealer(table), table),

  move: act,

  timeout(s, table) {
    switch (s.phase) {
      case "deal":
        return game.openHand(s, table);
      case "offer":
      case "draw":
      case "throw":
        return playFor(s, table);
      case "knock":
        return game.showAnswer(s, table);
      case "answer":
        return game.score(s, table);
      case "void":
      case "score":
        return game.nextHand(s, table);
      default:
        return s;
    }
  },

  view: (s, me) => viewFor(s, me),

  step: (s) => `${s.phase}:${s.handNo}:${s.beat}`,

  // Nobody is kept waiting for a move that plays itself.
  waiting: (s) => (game.isTurn(s) && !game.isForced(s) ? [s.turn] : []),

  scores: (s) => s.scores,

  results,

  bot: (view, me, rng) => chooseMove(view, me, rng),
});
