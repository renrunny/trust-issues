/**
 * Ten Thousand (docs/TABLES.md): who may do what.
 *
 * What dice are worth is in scoring.ts, the odds are in odds.ts, the turns in
 * engine.ts, what the screens see in view.ts and the computer player in bot.ts.
 */

import { z } from "zod";
import { defineRules, refuse, type PlayerId, type Refusal, type Table } from "@/hub/contract";
import { play } from "./bot";
import { bank, finish, helpOut, keep, land, looseDice, newGame, nextTurn, results, rollFresh, rollLeftovers, rollOn, shout, valuesOf, waitsFor, type State } from "./engine";
import { DICE, groupsOf, pointsForSame, whyNothing, wholeOf } from "./scoring";
import { viewOf, type View } from "./view";

export type { Leftovers, Outcome, Phase, Shout, State } from "./engine";
export type { Group } from "./scoring";
export type { Choice, DieView, Meaning, Mine, PlayerInfo, View } from "./view";

export type Move =
  /** Throw the dice: six fresh ones at the start of a turn, after that the ones that are left. */
  | { type: "roll" }
  /** At the start of a turn, when there is an offer: play on with the dice and points of the last player. */
  | { type: "leftovers" }
  /**
   * Set these dice aside (places 0 to 5). Every one of them has to score. With
   * `then` the player goes straight on, so that one press does both.
   */
  | { type: "keep"; dice: number[]; then?: "roll" | "bank" }
  /** Stop, and add the points of this turn to the score. */
  | { type: "bank" }
  /** Without a TV: tell whoever has the dice what to do. It changes nothing. */
  | { type: "shout"; say: "roll" | "bank" };

/* ------------------------------------------------------------------ */
/* May I?                                                              */
/* ------------------------------------------------------------------ */

function notNow(s: State, me: PlayerId, table: Table): string | null {
  if (s.phase === "over" || s.phase === "scores") return "The game is over.";
  if (s.turn !== me) return "It's not your turn yet.";
  if (s.phase === "rolling") return "Wait until the dice have stopped.";
  return waitsFor(s) ? null : `Your turn is over.${table.pocket ? "" : " Look up at the TV."}`;
}

/** Why this can't be called out, or null if it can. */
function whyNoShout(s: State, me: PlayerId, say: "roll" | "bank", table: Table): string | null {
  if (!table.pocket) return notNow(s, me, table) ?? "The dice are yours.";
  if (s.phase === "over" || s.phase === "scores") return "The game is over.";
  if (s.turn === me) return "The dice are yours, so it's all up to you.";
  if (s.outcome) return "Too late, that turn is over.";
  return say === "bank" && !s.stake && s.phase !== "pick" ? "There is nothing to bank yet." : null;
}

/** Why these dice can't be set aside, or null if they can. */
function whyNot(s: State, dice: readonly number[]): string | null {
  if (!dice.length) return "Pick at least one die that scores.";
  if (new Set(dice).size < dice.length) return "You can only pick each die once.";
  if (dice.some((i) => s.dice[i].aside)) return "That one is already set aside. Pick from the dice you just rolled.";
  const values = valuesOf(s);
  if (groupsOf(values, dice)) return null;
  const having = (face: number | null, places: readonly number[]) => places.filter((i) => values[i] === face).length;
  const useless = values[dice.find((i) => pointsForSame(values[i]!, having(values[i], dice)) === null)!]!;
  return whyNothing(useless, having(useless, dice), having(useless, looseDice(s)), wholeOf(values, looseDice(s)));
}

function act(s: State, me: PlayerId, move: Move, table: Table): State | Refusal {
  const no = move.type === "shout" ? whyNoShout(s, me, move.say, table) : notNow(s, me, table);
  if (no) return refuse(no);
  switch (move.type) {
    case "roll":
      if (s.phase === "pick") return refuse("Set aside at least one die that scores first.");
      return s.phase === "ready" ? rollFresh(s, table) : rollOn(s, table);
    case "leftovers":
      if (s.phase !== "ready" || !s.offer) return refuse("There is nothing left over to play on with.");
      return rollLeftovers(s, table);
    case "bank":
      if (s.phase === "ready") return refuse("There is nothing to bank yet. Roll the dice first.");
      if (s.phase === "pick") return refuse("Set aside at least one die that scores, and then you can bank.");
      return bank(s, table);
    case "keep": {
      if (s.phase === "ready") return refuse("Roll the dice first.");
      if (s.phase === "decide") return refuse("You have done that already. Roll on, or bank your points.");
      const why = whyNot(s, move.dice);
      return why ? refuse(why) : keep(s, move.dice, move.then, table);
    }
    case "shout":
      return shout(s, me, move.say);
  }
}

/* ------------------------------------------------------------------ */
/* The rules                                                           */
/* ------------------------------------------------------------------ */

export default defineRules<State, Move, View>({
  moves: z.discriminatedUnion("type", [
    z.object({ type: z.literal("roll") }),
    z.object({ type: z.literal("leftovers") }),
    z.object({ type: z.literal("keep"), dice: z.array(z.number().int().min(0).max(DICE - 1)).max(DICE), then: z.enum(["roll", "bank"]).optional() }),
    z.object({ type: z.literal("bank") }),
    z.object({ type: z.literal("shout"), say: z.enum(["roll", "bank"]) }),
  ]),

  start: (table) => newGame(table),

  move: (s, me, move, table) => act(s, me, move, table),

  timeout(s, table) {
    if (s.phase === "rolling") return land(s, table);
    if (s.phase === "bust" || s.phase === "banked") return nextTurn(s, table);
    if (s.phase === "scores") return finish(s);
    if (s.phase === "over") return s;
    helpOut(s, table);
    return act(s, s.turn, viewOf(s, s.turn).mine!.tip!, table) as State;
  },

  view: (s, me) => viewOf(s, me),

  step: (s) => `${s.phase}:${s.moment}`,

  waiting: (s) => (waitsFor(s) ? [s.turn] : []),

  scores: (s) => s.scores,

  results: (s, seats) => results(s, seats),

  bot: (view, _me, rng) => play(view, rng),
});
