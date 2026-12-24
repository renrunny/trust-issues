/** Thirty-One: who may do what. The table itself is in engine.ts, and what each screen may see in view.ts. */

import { z } from "zod";
import type { Card } from "@/cards/cards";
import { by, firstDealer, idsOf, tell } from "@/games/_shared/play";
import { defineRules, refuse, type PlayerId, type Refusal, type Results, type Seat, type Table } from "@/hub/contract";
import { isTurn, notNow, stuckCard, whyNoKnock, WHY_STUCK } from "./allowed";
import { chooseMove } from "./bot";
import * as game from "./engine";
import type { State } from "./engine";
import { viewFor, type View } from "./view";

export type { Ending, Happening, State } from "./engine";
export type { MyView, PlayerView, SummaryRow, View } from "./view";
export type { Worth } from "./worth";

export type Move =
  /** Take the top card of the stock, or the turned-up card. */
  | { type: "draw"; from: "stock" | "pile" }
  /** Throw one of four cards away. That ends the turn. */
  | { type: "discard"; card: Card }
  /** Instead of drawing. */
  | { type: "knock" };

function act(s: State, me: PlayerId, move: Move, table: Table): State | Refusal {
  const no = move.type === "knock" ? whyNoKnock(s, me) : notNow(s, me);
  if (no) return refuse(no);
  switch (move.type) {
    case "knock":
      return game.knock(s, me, table);
    case "draw":
      return s.phase === "draw" ? game.draw(s, move.from, table) : refuse("You have already taken a card. Throw one away now.");
    case "discard":
      if (s.phase !== "discard") return refuse("Take a card first. Then you throw one away.");
      if (!s.hands[me].includes(move.card)) return refuse("You don't have that card. Pick one from your hand.");
      if (stuckCard(s) === move.card) return refuse(WHY_STUCK);
      return game.discard(s, move.card, table);
  }
}

/**
 * Time is up, so the table finishes this turn: both halves of it, because
 * nobody is there for the second one either. It never knocks for anybody: that
 * can cost two lives, and a mistake of that size should be your own.
 */
function playFor(s: State, late: PlayerId, table: Table): State {
  tell(s, `The table plays for ${by(late)}.`, { who: late });
  const once = () => act(s, late, chooseMove(viewFor(s, late), late, table.rng, false)!, table);
  if (s.phase === "draw") once();
  return once() as State;
}

function results(s: State, seats: readonly Seat[]): Results | null {
  if (s.phase !== "over") return null;
  const name = (id: PlayerId) => seats.find((x) => x.id === id)?.name ?? "Someone";
  return {
    places: game.standings(s).map(({ id, place, lives }) => ({ id, place, score: lives })),
    headline: game.finalLine(s).replace(/\{([^}]+)\}/g, (_, id: PlayerId) => name(id)),
  };
}

export default defineRules<State, Move, View>({
  moves: z.discriminatedUnion("type", [
    z.object({ type: z.literal("draw"), from: z.enum(["stock", "pile"]) }),
    z.object({ type: z.literal("discard"), card: z.string().length(2) }),
    z.object({ type: z.literal("knock") }),
  ]),

  start: (table) => game.newMatch(idsOf(table), firstDealer(table), table.options.end === "last" ? "last" : "first", table),

  move: (s, me, move, table) => act(s, me, move, table),

  timeout(s, table) {
    switch (s.phase) {
      case "deal":
        return game.begin(s, table);
      case "draw":
      case "discard":
        return playFor(s, s.turn, table);
      case "knock":
        return game.afterKnock(s, table);
      case "show":
        return game.nextHand(s, table);
      default:
        return s;
    }
  },

  view: (s, me) => viewFor(s, me),

  step: (s) => `${s.phase}:${s.handNo}:${s.beat}`,

  waiting: (s) => (isTurn(s) ? [s.turn] : []),

  results,

  bot: (view, me, rng) => chooseMove(view, me, rng),
});
