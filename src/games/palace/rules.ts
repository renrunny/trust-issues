/** Palace: get rid of your hand, then of three cards on the table, and then of three you have never seen. */

import { z } from "zod";
import { holds, type Card } from "@/cards/cards";
import { firstDealer, idsOf, some, winnersOf, wins } from "@/games/_shared/play";
import { sameRank } from "@/games/president/sets";
import { defineRules, refuse, type PlayerId, type Refusal, type Results, type Seat, type Table } from "@/hub/contract";
import { chooseMove } from "./bot";
import * as game from "./engine";
import type { State } from "./engine";
import { goesOn } from "./ranks";
import { viewFor, whyNot, type View } from "./view";

export type { Laid, Stage, State } from "./engine";
export type { Choice, MyView, PlayerView, SummaryRow, View } from "./view";

export type Move =
  /** I'm ready, and these three of my six cards lie face up. Sending it again changes them, until everybody is ready. */
  | { type: "arrange"; up: Card[] }
  /** One or more cards of one rank, from the hand or, without one, from the face-up cards. */
  | { type: "play"; cards: Card[] }
  /** Turns over my face-down card in this place, 0 to 2. */
  | { type: "flip"; slot: number };

/* ------------------------------------------------------------------ */
/* Moves                                                               */
/* ------------------------------------------------------------------ */

function tryArrange(s: State, me: PlayerId, up: Card[], table: Table): State | Refusal {
  if (s.phase === "deal") return refuse("The cards are still going round. One moment.");
  if (s.phase !== "arrange") return refuse("It's too late to swap. Everybody was ready.");
  if (up.length !== game.SLOTS) return refuse("Exactly three cards lie face up.");
  if (!holds([...s.hands[me], ...s.up[me].filter((c) => c !== null)], up)) return refuse("Pick three of your own six cards.");
  return game.arrange(s, me, up, table);
}

/** What is wrong with playing or turning over anything now, or null if nothing is. */
function whyWait(s: State, me: PlayerId): string | null {
  if (s.phase === "deal" || s.phase === "arrange") return "First everybody gets their cards ready.";
  if (s.out.includes(me)) return "You're out already. Well done.";
  if (s.phase !== "play") return "One moment. Have a look at the table.";
  if (s.turn !== me) return "It isn't your turn yet.";
  return game.autoMove(s) === "take" ? "Nothing you have fits, so you take the pile." : null;
}

function tryPlay(s: State, me: PlayerId, cards: Card[], table: Table): State | Refusal {
  const wait = whyWait(s, me);
  if (wait) return refuse(wait);
  const stage = game.stageOf(s, me);
  if (stage === "down") return refuse("You play blind now. Turn over one of your face-down cards.");
  if (!holds(game.openTo(s, me), cards)) return refuse(stage === "hand" ? "First you play the cards in your hand." : "Pick from your face-up cards.");
  if (!sameRank(cards)) return refuse("Several cards at once have to be of the same rank.");
  if (!goesOn(cards[0], game.topOf(s), s.lowSevens)) return refuse(whyNot(s));
  return game.playCards(s, cards, table);
}

function tryFlip(s: State, me: PlayerId, slot: number, table: Table): State | Refusal {
  const wait = whyWait(s, me);
  if (wait) return refuse(wait);
  if (game.stageOf(s, me) !== "down") return refuse("Those come last. First you play the cards you can see.");
  if (s.down[me][slot] === null) return refuse("There is no card there any more.");
  return game.flip(s, slot, table);
}

/** Who has to do something. Nobody is kept waiting for a move that plays itself. */
function waiting(s: State): PlayerId[] {
  if (s.phase === "play") return game.autoMove(s) ? [] : [s.turn];
  return game.unready(s);
}

/** Time is up. What plays itself does so, and for whoever is late the computer does what it would have in their seat. */
function moveAlong(s: State, table: Table): State {
  const auto = game.autoMove(s);
  if (auto === "take") return game.takePile(s, table);
  if (auto === "flip") return game.flip(s, game.blindSlots(s, s.turn)[0], table);
  for (const id of waiting(s)) {
    const move = chooseMove(viewFor(s, id), id, table.rng)!;
    // Somebody who hasn't touched their cards wants them as they are.
    if (move.type === "arrange") game.arrange(s, id, s.up[id].filter((c) => c !== null), table);
    else if (move.type === "flip") game.flip(s, move.slot, table);
    else game.playCards(s, move.cards, table);
  }
  return s;
}

/* ------------------------------------------------------------------ */
/* The end                                                             */
/* ------------------------------------------------------------------ */

function results(s: State, seats: readonly Seat[]): Results | null {
  if (s.phase !== "over") return null;
  const ranked = game.ranking(s);
  const places = ranked.map(({ id, place }) => ({ id, place }));
  const winner = winnersOf(places, seats);
  if (s.out.length) return { places, headline: `${winner} got rid of every card and wins` };
  return { places, headline: `${winner} ${wins(places)} with ${some(ranked[0].left, "card")} left` };
}

const card = z.string().min(2).max(3);

export default defineRules<State, Move, View>({
  moves: z.discriminatedUnion("type", [
    z.object({ type: z.literal("arrange"), up: z.array(card).max(9) }),
    z.object({ type: z.literal("play"), cards: z.array(card).min(1).max(8) }),
    z.object({ type: z.literal("flip"), slot: z.number().int().min(0).max(2) }),
  ]),

  start: (table) => game.newHand(idsOf(table), firstDealer(table), table),

  move(s, me, move, table) {
    if (move.type === "arrange") return tryArrange(s, me, move.up, table);
    return move.type === "play" ? tryPlay(s, me, move.cards, table) : tryFlip(s, me, move.slot, table);
  },

  timeout(s, table) {
    switch (s.phase) {
      case "deal":
        return game.openArranging(s, table);
      case "arrange":
      case "play":
        return moveAlong(s, table);
      case "ready":
        return game.openPlay(s, table);
      case "flip":
        return game.afterFlip(s, table);
      case "burn":
        return game.afterBurn(s, table);
      case "out":
        return game.afterOut(s, table);
      case "score":
        return game.finish(s);
      default:
        return s;
    }
  },

  view: (s, me) => viewFor(s, me),

  // While everybody arranges their cards nothing here changes, however many are ready.
  step: (s) => `${s.phase}:${s.beat}`,

  waiting,

  results,

  bot: (view, me, rng) => chooseMove(view, me, rng),
});
