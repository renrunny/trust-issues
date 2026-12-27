/** Blackjack: closer to 21 than the dealer, everybody at the same time. */

import { z } from "zod";
import { idsOf, placesBy, winnersOf, wins } from "@/games/_shared/play";
import { defineRules, refuse, type PlayerId, type Refusal, type Results, type Seat, type Table } from "@/hub/contract";
import { chooseMove, decide } from "./bot";
import * as game from "./engine";
import type { Act, State } from "./engine";
import { viewFor, whyNot, type View } from "./view";

export type { Act, Hand, Pay, State } from "./engine";
export type { Outcome } from "./hands";
export type { Choices, HandView, MyView, PlayerView, View } from "./view";

export type Move =
  /** One of `mine.bets`. Sending it again changes the bet, for as long as somebody else is still thinking. */
  | { type: "bet"; amount: number }
  /**
   * With the hand that is `mine.active`. `act` is `mine.act`: the step is the
   * same for as long as anybody plays, so this is what stops a double tap from
   * taking two cards.
   */
  | { type: Act; act: number };

/* ------------------------------------------------------------------ */
/* Moves                                                               */
/* ------------------------------------------------------------------ */

function tryBet(s: State, me: PlayerId, amount: number, table: Table): State | Refusal {
  if (s.phase !== "bet") return refuse("The bets are in for this round.");
  const open = game.betsFor(s, me);
  if (open.length === 1) return refuse(s.honour.includes(me) ? "The house has bet 5 for you." : "All you have is in already.");
  if (amount > s.chips[me]) return refuse(`You only have ${s.chips[me]} chips.`);
  if (!open.includes(amount)) return refuse("Bet 5, 10, 25, 50, or everything you have.");
  return game.bet(s, me, amount, table);
}

function tryAct(s: State, me: PlayerId, what: Act, act: number, table: Table): State | Refusal {
  if (s.phase === "bet") return refuse("First everybody bets.");
  if (s.phase === "deal") return refuse("The cards are still going round. One moment.");
  if (s.phase !== "play") return refuse("Now it is the dealer's turn. Wait for the next round.");
  if (game.activeHand(s, me) < 0) return refuse("You have played your hand. Wait for the others.");
  if (act !== s.acts[me]) return refuse("Your hand has changed. Have another look.");
  const why = whyNot(s, me, what);
  return why ? refuse(why) : game.act(s, me, what, table);
}

/**
 * Time is up. Whoever hasn't bet bets the least there is, and whoever hasn't
 * played has their hand played by the book.
 */
function moveAlong(s: State, table: Table): State {
  const { phase, beat } = s;
  const late = game.undecided(s);
  if (phase === "bet" && !late.length) return game.deal(s, table);
  for (const id of late) {
    if (phase === "bet") game.bet(s, id, game.betsFor(s, id)[0], table);
    // The last move of the last player ends the step.
    else while (s.beat === beat && game.activeHand(s, id) >= 0) game.act(s, id, decide(viewFor(s, id)), table);
  }
  return s;
}

/* ------------------------------------------------------------------ */
/* The end                                                             */
/* ------------------------------------------------------------------ */

const chips = (n: number): string => (n < 0 ? `minus ${-n} chips` : `${n} ${n === 1 ? "chip" : "chips"}`);

function results(s: State, seats: readonly Seat[]): Results | null {
  if (s.phase !== "over") return null;
  const places = placesBy(game.netsOf(s));
  const best = places[0].score!;
  if (s.order.length === 1) {
    // Alone it is a game against the house, and only going home richer is winning it.
    const name = winnersOf(places, seats);
    const won = best > game.CHIPS;
    const headline = won ? `${name} beats the house and goes home with ${chips(best)}` : best === game.CHIPS ? `${name} breaks even with ${chips(best)}` : `The house wins. ${name} is left with ${chips(best)}`;
    return { places, headline, together: won ? "won" : "lost" };
  }
  return { places, headline: `${winnersOf(places, seats)} ${wins(places)} with ${chips(best)}` };
}

export default defineRules<State, Move, View>({
  moves: z.discriminatedUnion("type", [
    z.object({ type: z.literal("bet"), amount: z.number().int().min(1).max(1_000_000) }),
    ...(["hit", "stand", "double", "split"] as const).map((type) => z.object({ type: z.literal(type), act: z.number().int().min(0).max(99) })),
  ]),

  start: (table) => game.newMatch(idsOf(table), Number(table.options.rounds ?? 10), table),

  move(s, me, move, table) {
    return move.type === "bet" ? tryBet(s, me, move.amount, table) : tryAct(s, me, move.type, move.act, table);
  },

  timeout(s, table) {
    switch (s.phase) {
      case "bet":
      case "play":
        return moveAlong(s, table);
      case "deal":
        return game.openPlay(s, table);
      case "show":
      case "dealer":
        return game.dealerGoesOn(s, table);
      case "pay":
        return game.nextRound(s, table);
      default:
        return s;
    }
  },

  view: (s, me) => viewFor(s, me),

  // While everybody answers at once nothing here changes, however many have answered.
  step: (s) => `${s.phase}:${s.round}:${s.beat}`,

  waiting: game.undecided,

  // Chips less loans, as they were when the round began: a bet is a secret until all are in.
  scores: game.netsOf,

  results,

  bot: chooseMove,
});
