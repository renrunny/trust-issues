/** Texas Hold'em, no limit, for play chips: which moves are allowed, and what happens when time is up. */

import { z } from "zod";
import { firstDealer, idsOf, winnersOf, wins } from "@/games/_shared/play";
import { defineRules, refuse, type PlayerId, type Refusal, type Results, type Seat, type Table } from "@/hub/contract";
import { CHIP, owes, placesOf, raiseRange, scoresOf, whyNoRaise, type State } from "./betting";
import { chooseMove } from "./bot";
import * as game from "./engine";
import { chips } from "./showdown";
import { inChips, viewFor, type View } from "./view";

export type { Blinds, Deed, Pot, State } from "./betting";
export type { Hand } from "./hands";
export type { HandResult, PotResult } from "./showdown";
export type { ChoicesView, MyView, PlayerView, RaiseView, ShownHand, SummaryRow, View } from "./view";

/** `to` is what will lie in front of the player after the bet or raise, not what they add. All in is the highest `to` there is. */
export type Move = { type: "fold" } | { type: "check" } | { type: "call" } | { type: "raise"; to: number };

/* ------------------------------------------------------------------ */
/* Moves                                                               */
/* ------------------------------------------------------------------ */

/** Why somebody can't do anything now. Null if it is their turn. */
function notNow(s: State, me: PlayerId, table: Table): string | null {
  if (me in s.out) return "You are out of chips and out of credit. From here on you can only watch.";
  if (s.folded.includes(me)) return "You have folded. You are back in with the next hand.";
  if (s.phase === "bet") return s.turn === me ? null : "It isn't your turn yet.";
  if (s.phase === "runout" || s.phase === "close") return `The betting is over for now. Watch the ${table.pocket ? "cards" : "TV"}.`;
  return "Wait for the next hand to be dealt.";
}

function tryRaise(s: State, me: PlayerId, to: number, table: Table): State | Refusal {
  const not = whyNoRaise(s, me);
  if (not) return refuse(not);
  const { min, max } = raiseRange(s, me);
  if (to > max) return refuse(`You have ${chips(max)} at the most.`);
  if (to % CHIP) return refuse(`The smallest chip is ${CHIP}. Try ${chips(Math.min(max, Math.max(min, inChips(to))))}.`);
  if (to < min) return refuse(min === max ? `You can only go all in, with ${chips(max)}.` : `Make it at least ${chips(min)}.`);
  return game.raiseTo(s, to, table);
}

function tryMove(s: State, me: PlayerId, move: Move, table: Table): State | Refusal {
  const not = notNow(s, me, table);
  if (not) return refuse(not);
  const price = owes(s, me);
  switch (move.type) {
    case "fold":
      return price ? game.fold(s, table) : refuse("Checking is free, so there is no need to fold.");
    case "check":
      return price ? refuse(`You can't check, because staying in costs ${chips(price)}. Call, raise or fold.`) : game.check(s, table);
    case "call":
      return price ? game.call(s, table) : refuse("There is nothing to pay. Check, or bet.");
    case "raise":
      return tryRaise(s, me, move.to, table);
  }
}

function results(s: State, seats: readonly Seat[]): Results | null {
  if (s.phase !== "over") return null;
  const places = placesOf(s);
  const best = places[0].score!;
  const borrowed = places.some((p) => p.place === 1 && s.loans[p.id] > 0);
  const after = borrowed ? ", after paying back the Loan Shark" : "";
  return { places, headline: `${winnersOf(places, seats)} ${wins(places)} with ${chips(best)} chips${after}` };
}

export default defineRules<State, Move, View>({
  moves: z.discriminatedUnion("type", [
    z.object({ type: z.literal("fold") }),
    z.object({ type: z.literal("check") }),
    z.object({ type: z.literal("call") }),
    z.object({ type: z.literal("raise"), to: z.number().int().min(0).max(1_000_000) }),
  ]),

  start: (table) => game.newMatch(idsOf(table), firstDealer(table), Number(table.options.hands), table),

  move: tryMove,

  timeout(s, table) {
    switch (s.phase) {
      case "shark":
        return game.dealAgain(s, table);
      case "deal":
        return game.openBetting(s, table);
      case "bet":
        // Nobody's chips are bet for them: whoever is late checks if that is free, and folds if it isn't.
        return owes(s, s.turn) ? game.fold(s, table, true) : game.check(s, table, true);
      case "close":
        return game.sweep(s, table);
      case "runout":
        return game.runOut(s, table);
      case "won":
      case "showdown":
        return game.nextHand(s, table);
      case "count":
        return game.over(s);
      default:
        return s;
    }
  },

  view: (s, me) => viewFor(s, me),

  step: (s) => `${s.phase}:${s.handNo}:${s.beat}`,

  waiting: (s) => (s.phase === "bet" ? [s.turn] : []),

  // The hub shows these on every phone at once, so they wait until the TV has told the showdown.
  scores: (s) => {
    const now = scoresOf(s);
    const change = s.phase === "showdown" ? s.result!.change : {};
    return Object.fromEntries(s.order.map((id) => [id, now[id] - (change[id] ?? 0)]));
  },

  results,

  bot: (view, me, rng) => chooseMove(view, me, rng),
});
