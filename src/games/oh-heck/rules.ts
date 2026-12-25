/** Oh Heck: say how many tricks you will take, then take exactly that many. */

import { z } from "zod";
import type { Card } from "@/cards/cards";
import { firstDealer, idsOf, placesBy, winnersOf, wins } from "@/games/_shared/play";
import { defineRules, refuse, type PlayerId, type Refusal, type Results, type Seat, type Table } from "@/hub/contract";
import { chooseMove } from "./bot";
import * as game from "./engine";
import type { State } from "./engine";
import { rightIn } from "./scoring";
import { mustFollow, viewFor, whyForbidden, type View } from "./view";

export type { State, Trick } from "./engine";
export type { HandRecord } from "./scoring";
export type { MyView, PlayerView, SummaryRow, View } from "./view";

export type Move =
  /** With bids at once `grudge` names a rival who will miss, and leaving it out means nobody. Sending it again changes both. */
  | { type: "bid"; n: number; grudge?: PlayerId | null }
  /** The same bet when the bids went round, in the phase "grudge". Null for nobody. */
  | { type: "grudge"; on: PlayerId | null }
  | { type: "play"; card: Card };

/* ------------------------------------------------------------------ */
/* Moves                                                               */
/* ------------------------------------------------------------------ */

function tryBid(s: State, me: PlayerId, n: number, grudge: PlayerId | null, table: Table): State | Refusal {
  if (s.phase === "deal") return refuse("The cards are still going round. One moment.");
  if (s.phase !== "bid") return refuse("The bidding is over for this hand.");
  if (!s.atOnce && s.turn !== me) return refuse(s.bids[me] === undefined ? "It isn't your turn to bid yet." : "You have already said your number.");
  const size = game.sizeOf(s);
  if (n > size) return refuse(size === 1 ? "There is only one trick. Say 0 or 1." : `There are only ${size} tricks. Say a number from 0 to ${size}.`);
  if (!game.openBids(s).includes(n)) return refuse(`${whyForbidden(s, n)} Say another number.`);
  if (grudge && s.betting && !s.atOnce) return refuse("First everybody says a number. After that you can bet on somebody.");
  const wrong = grudge && whyNotOn(s, me, grudge);
  if (wrong) return refuse(wrong);
  return s.atOnce ? game.bidInSecret(s, me, n, grudge, table) : game.bid(s, n, table);
}

function tryGrudge(s: State, me: PlayerId, on: PlayerId | null, table: Table): State | Refusal {
  const wrong = on && whyNotOn(s, me, on);
  if (wrong) return refuse(wrong);
  if (s.phase === "bid" && s.atOnce) return refuse("Say your number and your bet together.");
  if (s.phase === "deal" || s.phase === "bid") return refuse("First everybody says a number. After that you can bet on somebody.");
  if (s.phase !== "grudge") return refuse("It's too late to bet on somebody in this hand.");
  return game.holdGrudge(s, me, on, table);
}

/** What is wrong with betting on this player, or null if nothing is. */
function whyNotOn(s: State, me: PlayerId, on: PlayerId): string | null {
  if (!s.betting) return "There are no grudge bets in this game.";
  if (on === me) return "You can't bet on yourself. Pick somebody else, or nobody.";
  return s.order.includes(on) ? null : "Pick somebody at this table, or nobody.";
}

function tryPlay(s: State, me: PlayerId, card: Card, table: Table): State | Refusal {
  if (s.phase === "deal" || s.phase === "bid") return refuse("Everybody has to bid before the first card is played.");
  if (s.phase === "reveal" || s.phase === "ready") return refuse("Everybody has just bid. One moment.");
  if (s.phase === "grudge") return refuse("First everybody bets on somebody, or on nobody.");
  if (s.phase !== "play") return refuse(s.phase === "trick" ? "Wait for the next trick." : "Wait for the next hand.");
  if (s.turn !== me) return refuse("It isn't your turn to play yet.");
  if (!s.hands[me].includes(card)) return refuse("You don't have that card. Pick one from your hand.");
  if (!game.openCards(s).includes(card)) return refuse(mustFollow(s));
  return game.playCard(s, card, table);
}

/** Who has to do something. Nobody is kept waiting for a move that plays itself. */
function waiting(s: State): PlayerId[] {
  if (game.asksOne(s)) return game.isForced(s) ? [] : [s.turn];
  return game.undecided(s);
}

/**
 * Time is up. The computer says and plays what it would have in the seat of
 * whoever is late, but it bets on nobody for them: a phone that does nothing
 * has no grudge.
 */
function moveAlong(s: State, table: Table): State {
  if (game.isForced(s)) return s.phase === "bid" ? game.bid(s, game.openBids(s)[0], table) : game.playCard(s, s.hands[s.turn][0], table);
  for (const id of waiting(s)) {
    const move = chooseMove(viewFor(s, id), id, table.rng, table)!;
    if (move.type === "play") game.playCard(s, move.card, table);
    else if (move.type === "grudge") game.holdGrudge(s, id, null, table);
    else if (s.atOnce) game.bidInSecret(s, id, move.n, null, table);
    else game.bid(s, move.n, table);
  }
  return s;
}

/* ------------------------------------------------------------------ */
/* The end                                                             */
/* ------------------------------------------------------------------ */

function results(s: State, seats: readonly Seat[]): Results | null {
  if (s.phase !== "over") return null;
  const places = placesBy(game.scoresOf(s));
  const best = places[0].score!;
  // Lost grudge bets can bring somebody who was right now and then back to nothing, or below it.
  if (best === 0 && s.sheet.every((hand) => !rightIn(hand).length)) return { places, headline: "Not one right bid in the whole match. Oh heck." };
  return { places, headline: `${winnersOf(places, seats)} ${wins(places)} with ${best < 0 ? `minus ${-best}` : best}` };
}

export default defineRules<State, Move, View>({
  moves: z.discriminatedUnion("type", [
    z.object({ type: z.literal("bid"), n: z.number().int().min(0).max(7), grudge: z.string().min(1).nullish() }),
    z.object({ type: z.literal("grudge"), on: z.string().min(1).nullable() }),
    z.object({ type: z.literal("play"), card: z.string().length(2) }),
  ]),

  start: (table) => game.newMatch(idsOf(table), firstDealer(table), table),

  move(s, me, move, table) {
    if (move.type === "bid") return tryBid(s, me, move.n, move.grudge ?? null, table);
    return move.type === "grudge" ? tryGrudge(s, me, move.on, table) : tryPlay(s, me, move.card, table);
  },

  timeout(s, table) {
    switch (s.phase) {
      case "deal":
        return game.openBidding(s, table);
      case "bid":
      case "grudge":
      case "play":
        return moveAlong(s, table);
      case "reveal":
      case "ready":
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

  // While everybody answers at once nothing here changes, however many have answered.
  step: (s) => `${s.phase}:${s.handNo}:${s.beat}`,

  waiting,

  scores: game.scoresOf,

  results,

  bot: chooseMove,
});
