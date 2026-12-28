/** Cheat: who may do what. The table is in engine.ts, what each screen sees in view.ts, the computer players in bot.ts. */

import { z } from "zod";
import { holds, type Card } from "@/cards/cards";
import { placesBy, some, winnersOf, wins } from "@/games/_shared/play";
import { defineRules, refuse, type PlayerId, type Results, type Seat, type Table } from "@/hub/contract";
import { believes, chooseCards } from "./bot";
import { answer, closeWindow, mostOf, newMatch, nextHand, putDown, stillToAnswer, takePile, type Answer, type State } from "./engine";
import { handOver, limitWords, view, type View } from "./view";

export type { State } from "./engine";
export type { View } from "./view";

export type Move =
  /** Put these down and say they are the rank of the turn. The rank is not part of the move: nobody gets to choose it. */
  | { type: "play"; cards: Card[] }
  /** "I believe it" or "Cheat!", about somebody else's cards. May be sent again for as long as the window is open. */
  | { type: "answer"; answer: Answer };

const nameOf = (table: Pick<Table, "seats">, id: PlayerId): string => table.seats.find((x) => x.id === id)?.name ?? "someone else";

function results(s: State, seats: readonly Seat[]): Results | null {
  if (s.phase !== "over") return null;
  // Level on points: whoever was left with fewer cards over the whole match is ahead.
  const most = 1 + Math.max(...s.order.map((id) => s.left[id]));
  const ranked = placesBy(Object.fromEntries(s.order.map((id) => [id, s.points[id] * most - s.left[id]])));
  // One hand is about who got rid of their cards. Points only mean something in a longer match.
  if (s.hands === 1) {
    const places = ranked.map(({ id, place }) => ({ id, place }));
    if (s.out) return { places, headline: `${winnersOf(places, seats)} got rid of every card and wins` };
    const each = wins(places, "", " each");
    return { places, headline: `${winnersOf(places, seats)} ${wins(places)} with ${some(s.left[places[0].id], "card")} left${each}` };
  }
  const places = ranked.map(({ id, place }) => ({ id, place, score: s.points[id] }));
  // Somebody else has as many points and still didn't win: say why.
  const close = places.some((p) => p.place > 1 && p.score === places[0].score) ? " and fewer cards left over" : "";
  return { places, headline: `${winnersOf(places, seats)} ${wins(places)} with ${places[0].score} points${close}` };
}

export default defineRules<State, Move, View>({
  moves: z.discriminatedUnion("type", [
    z.object({ type: z.literal("play"), cards: z.array(z.string().max(4)).max(104) }),
    z.object({ type: z.literal("answer"), answer: z.enum(["believe", "cheat"]) }),
  ]),

  start: newMatch,

  move(s, me, move, table) {
    if (handOver(s)) return refuse("This hand is over. Have a look at the scores.");
    if (s.phase === "reveal") return refuse("Wait a moment, the cards are being turned over.");
    if (move.type === "play") {
      if (s.phase === "window") return refuse("Wait until the others have said whether they believe it.");
      if (s.current !== me) return refuse(`It's ${nameOf(table, s.current)}'s turn.`);
      if (!move.cards.length) return refuse("Pick at least one card to put down.");
      if (move.cards.length > mostOf(s)) return refuse(limitWords(s));
      if (!holds(s.holding[me], move.cards)) return refuse("You don't have those cards. Pick again.");
      return putDown(s, move.cards, table);
    }
    if (s.phase === "play") return refuse("There is nothing to believe yet. Wait until the cards are down.");
    if (s.current === me) return refuse("Those are your own cards. Let the others wonder.");
    return answer(s, me, move.answer, table);
  },

  timeout(s, table) {
    if (s.phase === "play") return putDown(s, chooseCards(view(s, s.current), table.rng), table);
    if (s.phase === "window") return closeWindow(s, table);
    if (s.phase === "reveal") return takePile(s, table);
    if (s.phase === "summary") return nextHand(s, table);
    return s;
  },

  view,

  // The same label for the whole of a window, because everyone answers at once and may think again.
  step: (s) => `${s.hand}:${s.turn}:${s.phase}`,

  waiting(s) {
    if (s.phase === "play") return [s.current];
    // Whoever has answered is off the list, whichever way they answered.
    return s.phase === "window" ? stillToAnswer(s) : [];
  },

  // A single hand has no points worth showing.
  scores: (s) => (s.hands > 1 ? s.points : {}),

  results,

  bot(view, me, rng) {
    if (view.me?.canPlay) return { type: "play", cards: chooseCards(view, rng) };
    if (view.me?.canAnswer && !view.me.answer) return { type: "answer", answer: believes(view, me, rng) ? "believe" : "cheat" };
    return null;
  },
});
