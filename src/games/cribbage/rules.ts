/** Cribbage: who may do what. The hand itself is in engine.ts, and what each screen may see in view.ts. */

import { z } from "zod";
import { holds, type Card } from "@/cards/cards";
import { by, firstDealer, idsOf, placesBy, tell, winnersOf } from "@/games/_shared/play";
import { defineRules, refuse, type PlayerId, type Refusal, type Results, type Seat, type Table } from "@/hub/contract";
import { chooseMove } from "./bot";
import * as game from "./engine";
import type { State } from "./engine";
import { tooMuch, viewFor, type View } from "./view";

export type { Gain, State, Turn } from "./engine";
export type { Line, Reason } from "./scoring";
export type { MyView, PlayerView, ShowView, SummaryRow, View } from "./view";

export type Move =
  /** Cards for the crib: two with two players, or else one. Sending it again changes it, until the last one has chosen. */
  | { type: "lay"; cards: Card[] }
  | { type: "play"; card: Card };

function tryLay(s: State, me: PlayerId, cards: Card[], table: Table): State | Refusal {
  if (s.phase === "deal") return refuse("The cards are still going round. One moment.");
  if (s.phase !== "lay") return refuse("The crib is closed for this hand.");
  const need = game.toLay(s);
  if (!holds(s.hands[me], cards)) return refuse("Pick cards from your own hand.");
  if (cards.length !== need) return refuse(need === 1 ? "Pick one card for the crib." : `Pick ${need} cards for the crib.`);
  return game.layAway(s, me, cards, table);
}

function tryPlay(s: State, me: PlayerId, card: Card, table: Table): State | Refusal {
  if (s.phase === "deal" || s.phase === "lay") return refuse("First everybody puts something in the crib.");
  if (s.phase === "starter") return refuse("The starter has just been turned up. One moment.");
  if (s.phase === "sweep") return refuse("One moment, the count starts again.");
  if (s.phase !== "play") return refuse("Wait for the next hand.");
  if (s.turn !== me) return refuse("It isn't your turn yet.");
  if (!s.hands[me].includes(card)) return refuse("You don't have that card. Pick one from your hand.");
  if (!game.openCards(s, me).includes(card)) return refuse(tooMuch(s));
  return game.playCard(s, card, table);
}

/** Who has to do something. Nobody is kept waiting for a move that plays itself. */
function waiting(s: State): PlayerId[] {
  if (s.phase === "play") return game.forcedOf(s) ? [] : [s.turn];
  return game.undecided(s);
}

/** Time is up: whatever happens by itself does, and for whoever is late the computer plays what it would have in their seat. */
function moveAlong(s: State, table: Table): State {
  const forced = game.forcedOf(s);
  if (forced === "go") return game.sayGo(s, table);
  if (forced === "last") return game.playCard(s, s.hands[s.turn][0], table);
  for (const id of waiting(s)) {
    const move = chooseMove(viewFor(s, id), id, table.rng)!;
    tell(s, `The table plays for ${by(id)}.`, { who: id });
    if (move.type === "play") game.playCard(s, move.card, table);
    else game.layAway(s, id, move.cards, table);
  }
  return s;
}

function results(s: State, seats: readonly Seat[]): Results | null {
  if (s.phase !== "over") return null;
  const places = placesBy(s.scores);
  const names = (ids: PlayerId[]) => winnersOf(ids.map((id) => ({ id, place: 1 })), seats);
  const skunked = game.skunked(s);
  const how = places.length === 2 ? `, ${places[0].score} to ${places[1].score}` : ` with ${places[0].score}`;
  const skunk = skunked.length ? `. ${names(skunked)} ${skunked.length === 1 ? "is" : "are"} skunked` : "";
  return { places, headline: `${winnersOf(places, seats)} wins${how}${skunk}` };
}

export default defineRules<State, Move, View>({
  moves: z.discriminatedUnion("type", [
    z.object({ type: z.literal("lay"), cards: z.array(z.string().length(2)).min(1).max(2) }),
    z.object({ type: z.literal("play"), card: z.string().length(2) }),
  ]),

  start: (table) => game.newMatch(idsOf(table), firstDealer(table), table),

  move: (s, me, move, table) => (move.type === "lay" ? tryLay(s, me, move.cards, table) : tryPlay(s, me, move.card, table)),

  timeout(s, table) {
    switch (s.phase) {
      case "deal":
        return game.askAll(s, table);
      case "lay":
      case "play":
        return moveAlong(s, table);
      case "starter":
        return game.openPlay(s, table);
      case "sweep":
        return game.nextCount(s, table);
      case "show":
        return game.counted(s, table);
      case "score":
        return game.nextHand(s, table);
      case "won":
        return game.finish(s);
      default:
        return s;
    }
  },

  view: (s, me) => viewFor(s, me),

  // While everybody lays away nothing here changes, however many have chosen.
  step: (s) => `${s.phase}:${s.handNo}:${s.beat}`,

  waiting,

  scores: (s) => s.scores,

  results,

  bot: (view, me, rng) => chooseMove(view, me, rng),
});
