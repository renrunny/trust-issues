/** Blind Man's Bluff: who may do what. The table itself is in engine.ts, and what each screen may see in view.ts. */

import { z } from "zod";
import { by, firstDealer, idsOf, placesBy, tell, winnersOf, wins } from "@/games/_shared/play";
import { defineRules, refuse, type PlayerId, type Refusal, type Results, type Seat, type Table } from "@/hub/contract";
import { chooseMove } from "./bot";
import * as game from "./engine";
import type { Kind, State } from "./engine";
import { viewFor, type View } from "./view";

export type { Action, Kind, Outcome, State } from "./engine";
export type { ChoiceView, MyView, PlayerView, SummaryRow, View } from "./view";

/** A bet and every raise are 2 chips, so there is no amount to choose. */
export interface Move {
  type: Kind;
}

/** Why something can't be said now, for whoever's turn it is. */
function whyNot(s: State, kind: Kind): string {
  const due = game.owes(s, s.turn);
  if (kind === "check") return `Somebody has bet. It costs ${due} to stay in.`;
  if (kind === "fold" || kind === "call") return "Nobody has bet, so checking is free.";
  if (kind === "bet") return due ? "Somebody has bet already. You can raise." : `A bet is ${game.BET} chips, and you don't have that many.`;
  if (!due) return `Nobody has bet yet. You can bet ${game.BET}.`;
  if (s.raises === game.MOST_RAISES) return `That was the last raise: ${game.MOST_RAISES} in a hand are the most.`;
  return s.chips[s.turn] < s.price - s.bets[s.turn] + game.BET ? "You don't have enough chips to raise." : "Nobody else has chips left to answer a raise.";
}

function trySay(s: State, me: PlayerId, kind: Kind, table: Table): State | Refusal {
  if (s.cards[me] === undefined) return refuse("You are out of chips. Watch, and enjoy what you know.");
  if (s.phase === "deal") return refuse("Look at the others first. One moment.");
  if (s.phase !== "bet") return refuse("The betting is over. Wait for the next hand.");
  if (s.folded.includes(me)) return refuse("You have folded. Wait for the next hand.");
  if (s.turn !== me) return refuse("It isn't your turn yet.");
  if (game.isForced(s)) return refuse("With one chip you can only check, and that happens by itself.");
  return game.choices(s).includes(kind) ? game.say(s, kind, table) : refuse(whyNot(s, kind));
}

/**
 * Time is up. The computer decides for whoever is late whether to stay in, but
 * it never bets or raises with somebody else's chips.
 */
function sayFor(s: State, table: Table): State {
  if (game.isForced(s)) return game.say(s, "check", table);
  const late = s.turn;
  const move = chooseMove(viewFor(s, late), late, table.rng)!;
  tell(s, `The table decides for ${by(late)}.`, { who: late });
  return game.say(s, move.type === "bet" ? "check" : move.type === "raise" ? "call" : move.type, table);
}

function results(s: State, seats: readonly Seat[]): Results | null {
  if (s.phase !== "over") return null;
  const places = placesBy(game.scoresOf(s));
  return { places, headline: `${winnersOf(places, seats)} ${wins(places)} with ${places[0].score} chips` };
}

export default defineRules<State, Move, View>({
  moves: z.object({ type: z.enum(["check", "bet", "call", "raise", "fold"]) }),

  start: (table) => game.newMatch(idsOf(table), firstDealer(table), Number(table.options.hands), table),

  move: (s, me, move, table) => trySay(s, me, move.type, table),

  timeout(s, table) {
    switch (s.phase) {
      case "deal":
        return game.openBetting(s, table);
      case "bet":
        return sayFor(s, table);
      case "look":
        return game.pay(s, table);
      case "score":
        return game.nextHand(s, table);
      default:
        return s;
    }
  },

  view: (s, me) => viewFor(s, me),

  step: (s) => `${s.phase}:${s.handNo}:${s.beat}`,

  waiting: (s) => (s.phase === "bet" && !game.isForced(s) ? [s.turn] : []),

  scores: game.scoresOf,

  results,

  bot: (view, me, rng) => chooseMove(view, me, rng),
});
