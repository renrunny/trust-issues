/** Cuckoo: keep your card, or force it on the person next to you. */

import { z } from "zod";
import { firstDealer, idsOf } from "@/games/_shared/play";
import { defineRules, refuse, type PlayerId, type Refusal, type Results, type Seat, type Table } from "@/hub/contract";
import { chooseMove } from "./bot";
import * as game from "./engine";
import type { State } from "./engine";
import { isTurn, notNow, viewFor, whyNoSwap, type View } from "./view";

export type { Deed, Ending, Happening, State } from "./engine";
export type { Known, MyView, PlayerView, SummaryRow, View } from "./view";

export type Move =
  | { type: "keep" }
  /** With the next player, or with the pack for whoever deals. */
  | { type: "swap" };

function play(s: State, me: PlayerId, move: Move, table: Table): State | Refusal {
  const why = move.type === "swap" ? whyNoSwap(s, me) : notNow(s, me);
  if (why) return refuse(why);
  return move.type === "swap" ? game.swap(s, table) : game.keep(s, table);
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
  moves: z.discriminatedUnion("type", [z.object({ type: z.literal("keep") }), z.object({ type: z.literal("swap") })]),

  start: (table) => game.newMatch(idsOf(table), firstDealer(table), table.options.end === "last" ? "last" : "first", table),

  move: play,

  timeout(s, table) {
    switch (s.phase) {
      case "deal":
        return game.ask(s, s.turn, table);
      case "turn":
        // Somebody whose king lies open, or whoever is late: they do what the computer would.
        return !game.isForced(s) && chooseMove(viewFor(s, s.turn), s.turn, table.rng)!.type === "swap" ? game.swap(s, table) : game.keep(s, table);
      case "look":
        return game.goOn(s, table);
      case "show":
        return game.nextHand(s, table);
      default:
        return s;
    }
  },

  view: (s, me) => viewFor(s, me),

  step: (s) => `${s.phase}:${s.handNo}:${s.beat}`,

  waiting: (s) => (isTurn(s, s.turn) ? [s.turn] : []),

  results,

  bot: chooseMove,
});
