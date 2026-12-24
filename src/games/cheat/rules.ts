/** Cheat: who may do what. The table is in engine.ts, what each screen sees in view.ts, the computer players in bot.ts. */

import { z } from "zod";
import { holds, type Card } from "@/cards/cards";
import { placesBy, winnersOf, wins } from "@/games/_shared/play";
import { defineRules, refuse, type PlayerId, type Results, type Seat, type Table } from "@/hub/contract";
import { believes, chooseCards } from "./bot";
import { asked, call, closeWindow, letItGo, mostOf, newMatch, nextHand, noteComputers, putDown, stillToAnswer, takePile, type State } from "./engine";
import { handOver, limitWords, view, type View } from "./view";

export type { State } from "./engine";
export type { View } from "./view";

export type Move =
  /** Put these down and say they are the rank of the turn. The rank is not part of the move: nobody gets to choose it. */
  | { type: "play"; cards: Card[] }
  /** "Cheat!" */
  | { type: "call" }
  /** Let it go. */
  | { type: "pass" };

/** Time is up. Computer players that were still being polite get their say before play goes on. */
function lastWord(s: State, table: Table): State {
  const doubter = stillToAnswer(s).find((id) => s.computers.includes(id) && !believes(view(s, id), id, table.rng));
  return doubter ? call(s, doubter, table) : closeWindow(s, table);
}

const nameOf = (table: Pick<Table, "seats">, id: PlayerId): string => table.seats.find((x) => x.id === id)?.name ?? "someone else";

function results(s: State, seats: readonly Seat[]): Results | null {
  if (s.phase !== "over") return null;
  // Level on points: whoever was left with fewer cards over the whole match is ahead.
  const most = 1 + Math.max(...s.order.map((id) => s.left[id]));
  const ranked = placesBy(Object.fromEntries(s.order.map((id) => [id, s.points[id] * most - s.left[id]])));
  // One hand is about who got rid of their cards. Points only mean something in a longer match.
  if (s.hands === 1) {
    const places = ranked.map(({ id, place }) => ({ id, place }));
    return { places, headline: `${winnersOf(places, seats)} got rid of every card and wins` };
  }
  const places = ranked.map(({ id, place }) => ({ id, place, score: s.points[id] }));
  // Somebody else has as many points and still didn't win: say why.
  const close = places[1].place === 2 && places[1].score === places[0].score ? " and fewer cards left over" : "";
  return { places, headline: `${winnersOf(places, seats)} ${wins(places)} with ${places[0].score} points${close}` };
}

export default defineRules<State, Move, View>({
  moves: z.discriminatedUnion("type", [
    z.object({ type: z.literal("play"), cards: z.array(z.string().max(4)).max(104) }),
    z.object({ type: z.literal("call") }),
    z.object({ type: z.literal("pass") }),
  ]),

  start: newMatch,

  move(s, me, move, table) {
    if (handOver(s)) return refuse("This hand is over. Have a look at the TV.");
    if (s.phase === "reveal") return refuse("Wait a moment, the cards are being turned over.");
    if (move.type === "play") {
      if (s.phase === "window") return refuse("Wait until everyone has had the chance to call.");
      if (s.current !== me) return refuse(`It's ${nameOf(table, s.current)}'s turn.`);
      if (!move.cards.length) return refuse("Pick at least one card to put down.");
      if (move.cards.length > mostOf(s)) return refuse(limitWords(s));
      if (!holds(s.holding[me], move.cards)) return refuse("You don't have those cards. Pick again.");
      return putDown(s, move.cards, table);
    }
    if (s.phase === "play") return refuse("There is nothing to call yet. Wait until the cards are down.");
    if (s.current === me) return refuse("Those are your own cards. Let the others wonder.");
    return move.type === "call" ? call(s, me, table) : letItGo(s, me, table);
  },

  timeout(s, table) {
    if (s.phase === "play") return putDown(s, chooseCards(view(s, s.current), table.rng), table);
    if (s.phase === "window") return lastWord(s, table);
    if (s.phase === "reveal") return takePile(s, table);
    if (s.phase === "summary") return nextHand(s, table);
    return s;
  },

  roster(s, table) {
    noteComputers(s, table);
    return s;
  },

  view,

  // The same label for the whole of a window, because everyone may answer at once.
  step: (s) => `${s.hand}:${s.turn}:${s.phase}`,

  waiting(s) {
    if (s.phase === "play") return [s.current];
    return s.phase === "window" ? asked(s) : [];
  },

  // A single hand has no points worth showing.
  scores: (s) => (s.hands > 1 ? s.points : {}),

  results,

  bot(view, me, rng) {
    if (view.me?.canPlay) return { type: "play", cards: chooseCards(view, rng) };
    if (view.me?.canPass) return { type: believes(view, me, rng) ? "pass" : "call" };
    return null;
  },
});
