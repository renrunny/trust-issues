/** Golf: who may do what. The table itself is in engine.ts, and what each screen may see in view.ts. */

import { z } from "zod";
import { by, firstDealer, idsOf, placesBy, tell, winnersOf, wins } from "@/games/_shared/play";
import { defineRules, refuse, type PlayerId, type Refusal, type Results, type Seat, type Table } from "@/hub/contract";
import { chooseMove } from "./bot";
import { EACH, inWords } from "./count";
import * as game from "./engine";
import type { State } from "./engine";
import { viewFor, WHY_KEEP, type View } from "./view";

export type { Happening, HoleRecord, State } from "./engine";
export type { MyView, PlaceView, PlayerView, SummaryRow, View } from "./view";

export type Move =
  /** Before the first turn: the two places to turn up. Sending it again changes them, until everybody is ready. */
  | { type: "flip"; at: number[] }
  /** Take the top card of the stock, or the open one from the discards. */
  | { type: "draw"; from: "stock" | "pile" }
  /** Put the card in my hand in this place. What lay there goes on the discards. */
  | { type: "put"; at: number }
  /** Throw the card from the stock away, and turn up the one in this place. */
  | { type: "turn"; at: number };

/** Why it isn't this player's turn to do anything. Null if it is. */
function notNow(s: State, me: PlayerId): string | null {
  if (game.isTurn(s)) return s.turn === me ? null : "It isn't your turn yet.";
  switch (s.phase) {
    case "deal":
      return "The cards are still going round. One moment.";
    case "flip":
      return "First everybody turns up two cards.";
    case "open":
    case "last":
      return "One moment. It goes on right away.";
    default:
      return "This hole is over.";
  }
}

function tryFlip(s: State, me: PlayerId, at: readonly number[], table: Table): State | Refusal {
  if (s.phase === "deal") return refuse("The cards are still going round. One moment.");
  if (s.phase !== "flip") return refuse("Your first two cards are up already.");
  if (new Set(at).size !== game.FIRST) return refuse("Pick two different cards.");
  return game.flip(s, me, at, table);
}

function act(s: State, me: PlayerId, move: Move, table: Table): State | Refusal {
  if (move.type === "flip") return tryFlip(s, me, move.at, table);
  const no = notNow(s, me);
  if (no) return refuse(no);
  if (move.type === "draw") return s.phase === "draw" ? game.draw(s, move.from, table) : refuse("You have a card in your hand already.");
  if (s.phase !== "place") return refuse("Take a card first.");
  if (move.type === "put") return game.put(s, move.at, table);
  if (s.drawn!.from === "pile") return refuse(WHY_KEEP);
  if (s.up[me][move.at]) return refuse("That one is open already. Turn up one that lies face down.");
  return game.turnUp(s, move.at, table);
}

/** Time is up. The table finishes this turn, both halves of it, because nobody is there for the second one either. */
function playFor(s: State, late: PlayerId, table: Table): State {
  tell(s, `The table plays for ${by(late)}.`, { who: late });
  const once = () => act(s, late, chooseMove(viewFor(s, late), late, table.rng)!, table);
  if (s.phase === "draw") once();
  return once() as State;
}

function results(s: State, seats: readonly Seat[]): Results | null {
  if (s.phase !== "over") return null;
  const places = placesBy(game.scoresOf(s), "low");
  return { places, headline: `${winnersOf(places, seats)} ${wins(places)} with ${inWords(places[0].score!)}` };
}

const place = z.number().int().min(0).max(EACH - 1);

export default defineRules<State, Move, View>({
  moves: z.discriminatedUnion("type", [
    z.object({ type: z.literal("flip"), at: z.array(place).length(game.FIRST) }),
    z.object({ type: z.literal("draw"), from: z.enum(["stock", "pile"]) }),
    z.object({ type: z.literal("put"), at: place }),
    z.object({ type: z.literal("turn"), at: place }),
  ]),

  start: (table) => game.newMatch(idsOf(table), firstDealer(table), Number(table.options.holes) || game.usualHoles(idsOf(table).length), table),

  move: (s, me, move, table) => act(s, me, move, table),

  timeout(s, table) {
    switch (s.phase) {
      case "deal":
        return game.askFlips(s, table);
      case "flip":
        for (const id of game.undecided(s)) act(s, id, chooseMove(viewFor(s, id), id, table.rng)!, table);
        return s;
      case "open":
        return game.begin(s, table);
      case "draw":
      case "place":
        return playFor(s, s.turn, table);
      case "last":
        return game.afterLast(s, table);
      case "reveal":
        return game.score(s, table);
      case "score":
        return game.nextHole(s, table);
      default:
        return s;
    }
  },

  view: (s, me) => viewFor(s, me),

  // While everybody picks two cards nothing here changes, however many have answered.
  step: (s) => `${s.phase}:${s.hole}:${s.beat}`,

  waiting: (s) => (game.isTurn(s) ? [s.turn] : game.undecided(s)),

  scores: game.scoresOf,

  results,

  bot: (view, me, rng) => chooseMove(view, me, rng),
});
