/**
 * Spades: what players may send, and what comes of it.
 *
 * The hand itself is played in engine.ts and added up in scoring.ts, what the
 * screens get to see is in view.ts, and how a computer player makes up its
 * mind is in bot.ts.
 */

import { z } from "zod";
import type { Card } from "@/cards/cards";
import { placesBy, winnersOf } from "@/games/_shared/play";
import { defineRules, refuse, type PlayerId, type Results, type Seat, type Table } from "@/hub/contract";
import { chooseMove } from "./bot";
import { bid, has, play, sideOf, start, TRICKS, turnPage, whyNot, type State } from "./engine";
import { inWords } from "./scoring";
import { isTurn, viewOf, type View } from "./view";

export type { HandRecord, Highlight, State } from "./engine";
export type { Side, SideScore } from "./scoring";
export type { Mine, SeatLine, SideLine, Summary, View } from "./view";

export type Move = { type: "bid"; tricks: number } | { type: "play"; card: Card };

/* ------------------------------------------------------------------ */
/* The end                                                             */
/* ------------------------------------------------------------------ */

/** Partners have their side's points, each of them all of it. */
function scoresOf(s: State): Record<PlayerId, number> {
  return Object.fromEntries(s.order.map((id) => [id, s.scores[sideOf(s, id)]]));
}

function resultsOf(s: State, seats: readonly Seat[]): Results | null {
  if (s.phase !== "over") return null;
  // Partners get the same score, and so the same place.
  const places = placesBy(scoresOf(s));
  const [low, high] = [...s.scores].sort((a, b) => a - b);
  const headline = low === high ? `A tie at ${inWords(high)}` : `${winnersOf(places, seats)} win, ${inWords(high)} to ${inWords(low)}`;
  return { places, headline };
}

/* ------------------------------------------------------------------ */
/* Moves                                                               */
/* ------------------------------------------------------------------ */

/** The clock ran out, or the host pressed Skip: a sensible move for whoever is late. */
function playFor(s: State, table: Table): State {
  const late = s.turn;
  const move = chooseMove(viewOf(s, late), late, isBot(table, late))!;
  return move.type === "bid" ? bid(s, late, move.tricks, table, true) : play(s, late, move.card, table, true);
}

/** Only a computer player bids nil. A person should never come back to their phone and find that they have promised one. */
const isBot = (table: Pick<Table, "seats">, id: PlayerId): boolean => table.seats.some((x) => x.id === id && x.bot);

export default defineRules<State, Move, View>({
  moves: z.discriminatedUnion("type", [
    z.object({ type: z.literal("bid"), tricks: z.number().int().min(0).max(TRICKS) }),
    z.object({ type: z.literal("play"), card: z.string().max(3) }),
  ]),

  start,

  move(s, me, move, table) {
    if (!isTurn(s)) return refuse("One moment. Nobody plays just now.");
    if (s.turn !== me) return refuse(`Not yet. It's ${table.seats.find((x) => x.id === s.turn)?.name ?? "someone else"}'s turn.`);
    if (move.type === "bid") return s.phase === "bid" ? bid(s, me, move.tricks, table) : refuse("The bids are in. Play a card.");
    if (s.phase === "bid") return refuse("First say how many tricks you'll win.");
    if (!has(s, me, move.card)) return refuse("You don't have that card. Pick one from your hand.");
    const reason = whyNot(s.hands[me], s.trick, s.broken, move.card);
    return reason ? refuse(reason) : play(s, me, move.card, table);
  },

  timeout: (s, table) => (isTurn(s) ? playFor(s, table) : turnPage(s, table)),

  view: viewOf,

  // Bids and cards only ever go up during a hand, so every moment has its own label.
  step(s) {
    const cards = s.gone.length + s.trick.length;
    return `${s.phase}:${s.hand}:${Object.keys(s.bids).length}:${cards}`;
  },

  waiting: (s) => (isTurn(s) ? [s.turn] : []),

  scores: scoresOf,

  results: resultsOf,

  bot: (view, me, _rng, table) => chooseMove(view, me, isBot(table, me)),
});
