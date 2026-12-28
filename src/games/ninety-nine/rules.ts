/** Ninety-Nine: who may do what. The table itself is in engine.ts, and what each screen may see in view.ts. */

import { z } from "zod";
import type { Card } from "@/cards/cards";
import { by, firstDealer, idsOf, tell } from "@/games/_shared/play";
import { defineRules, refuse, type PlayerId, type Refusal, type Results, type Seat, type Table } from "@/hub/contract";
import { chooseMove } from "./bot";
import { waysFor } from "./count";
import * as game from "./engine";
import type { State } from "./engine";
import { viewFor, whyNot, type View } from "./view";

export type { Way } from "./count";
export type { Bust, Played, State } from "./engine";
export type { CardView, MyView, PlayerView, View } from "./view";

export interface Move {
  type: "play";
  card: Card;
  /** For an ace: whether it counts 1 or 11. May be left out if only one of them fits. */
  as?: 1 | 11 | null;
}

function tryPlay(s: State, me: PlayerId, move: Move, table: Table): State | Refusal {
  if (s.phase === "deal") return refuse("The cards are still going round. One moment.");
  if (s.phase !== "play") return refuse("Wait for the next hand.");
  if (!s.hands[me].length) return refuse("You have no lives left. Watch the others sweat.");
  if (s.turn !== me) return refuse("It isn't your turn yet.");
  if (!s.hands[me].includes(move.card)) return refuse("You don't have that card. Pick one from your hand.");
  const ways = waysFor(move.card, s.count);
  if (!ways.length) return refuse(whyNot(move.card, s.count));
  const as = move.as ?? null;
  if (as === null && ways.length > 1) return refuse("Say whether your ace counts 1 or 11.");
  const way = as === null || ways[0].as === null ? ways[0] : ways.find((w) => w.as === as);
  return way ? game.play(s, move.card, way, table) : refuse(`Eleven would make ${s.count + 11}. Play it as one.`);
}

/** Time is up, so the table plays a card for whoever is late. */
function playFor(s: State, table: Table): State {
  const late = s.turn;
  tell(s, `The table plays for ${by(late)}.`, { who: late });
  return tryPlay(s, late, chooseMove(viewFor(s, late), late, table.rng)!, table) as State;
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
  moves: z.object({
    type: z.literal("play"),
    card: z.string().length(2),
    as: z.union([z.literal(1), z.literal(11)]).nullish(),
  }),

  start: (table) => game.newMatch(idsOf(table), firstDealer(table), table.options.end === "last" ? "last" : "first", table),

  move: tryPlay,

  timeout(s, table) {
    switch (s.phase) {
      case "deal":
        return game.begin(s, table);
      case "play":
        return playFor(s, table);
      case "stuck":
        return game.goBust(s, table);
      case "bust":
        return game.nextHand(s, table);
      default:
        return s;
    }
  },

  view: (s, me) => viewFor(s, me),

  step: (s) => `${s.phase}:${s.handNo}:${s.beat}`,

  waiting: (s) => (s.phase === "play" ? [s.turn] : []),

  results,

  bot: (view, me, rng) => chooseMove(view, me, rng),
});
