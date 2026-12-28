/** Ship, Captain, Crew: a six, a five and a four, in that order, and then the cargo. */

import { z } from "zod";
import { idsOf, placesBy, some, winnersOf, wins } from "@/games/_shared/play";
import { defineRules, refuse, type PlayerId, type Refusal, type Results, type Seat, type Table } from "@/hub/contract";
import { chooseMove } from "./bot";
import { cargoAt, DICE, missing, ROLLS } from "./dice";
import * as game from "./engine";
import type { State } from "./engine";
import { viewFor, type View } from "./view";

export type { Role, Throw } from "./dice";
export type { Ending, Round, State, Turn } from "./engine";
export type { Choice, DieView, MyView, PlayerView, Shown, View } from "./view";

/**
 * Both moves say which roll they belong to. The step is the same all round, so
 * this is what stops a double tap from rolling twice.
 */
export type Move =
  /** `roll` is `mine.nextRoll`. `keep` is from one of `mine.choices`, and empty as long as somebody is missing. */
  | { type: "roll"; roll: number; keep: number[] }
  /** `roll` is how often I have rolled: `mine.throws.length`. */
  | { type: "stop"; roll: number };

function play(s: State, me: PlayerId, move: Move, table: Table): State | Refusal {
  if (s.phase === "over") return refuse("The game is over.");
  if (s.phase === "done") return refuse("Everybody is done. Now for the ships!");
  if (s.phase === "show") return refuse("This round is over. Wait for the next one.");
  const turn = s.turns[me];
  if (!turn) return refuse("This is a roll-off for the last pot, and you are not in it.");
  if (turn.done) return refuse("You are done. Wait for the others.");
  const last = turn.throws.at(-1);
  const role = missing(last?.roles ?? []);
  if (move.type === "stop") {
    if (!last) return refuse("Roll the dice first.");
    if (role) return refuse(`Without a ${role} your cargo counts for nothing. Roll again.`);
    return move.roll === turn.throws.length ? game.stop(s, me, table) : refuse("Your dice have changed. Have another look.");
  }
  if (move.roll !== turn.throws.length + 1) return refuse("Your dice have changed. Have another look before you roll again.");
  if (move.keep.length) {
    if (role) return refuse(`You can't keep anything before you have a ${role}.`);
    const cargo = cargoAt(last!.roles);
    if (move.keep.some((i) => !cargo.includes(i))) return refuse("Ship, captain and crew stay by themselves. Pick from the other two.");
    if (new Set(move.keep).size === cargo.length) return refuse("You are keeping both. Let one go to roll again, or stop here.");
  }
  return game.roll(s, me, move.keep, table);
}

/** Time is up, or the host pressed Skip: the computer rolls on for whoever is late. */
function rollForTheLate(s: State, table: Table): State {
  const { beat } = s;
  for (const id of game.stillRolling(s)) {
    s.turns[id].late = true;
    // The last roll of the last player ends the step.
    while (s.beat === beat && !s.turns[id].done) play(s, id, chooseMove(viewFor(s, id), id, null, table)!, table);
  }
  return s;
}

function results(s: State, seats: readonly Seat[]): Results | null {
  if (s.phase !== "over") return null;
  const places = placesBy(s.coins);
  return { places, headline: `${winnersOf(places, seats)} ${wins(places)} with ${some(places[0].score!, "coin")}` };
}

export default defineRules<State, Move, View>({
  moves: z.discriminatedUnion("type", [
    z.object({ type: z.literal("roll"), roll: z.number().int().min(1).max(ROLLS), keep: z.array(z.number().int().min(0).max(DICE - 1)).max(2) }),
    z.object({ type: z.literal("stop"), roll: z.number().int().min(0).max(ROLLS) }),
  ]),

  start: (table) => game.newMatch(idsOf(table), Number(table.options.rounds), table),

  move: play,

  timeout(s, table) {
    if (s.phase === "roll") return rollForTheLate(s, table);
    if (s.phase === "done") return game.show(s, table);
    return s.phase === "show" ? game.goOn(s, table) : s;
  },

  view: (s, me) => viewFor(s, me),

  // The same all round, because everybody rolls at once. The number in each move does the rest.
  step: (s) => `${s.phase}:${s.round}:${s.beat}`,

  waiting: game.stillRolling,

  scores: (s) => s.coins,

  results,

  bot: chooseMove,
});
