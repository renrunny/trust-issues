/**
 * Ship, Captain, Crew: the dice, the pot and the coins. Everybody rolls at the
 * same time, each with their own five dice, and nobody learns what the others
 * have before all of them are done. What a screen may see is in view.ts.
 */

import { randInt } from "@/game/rng";
import { by, some, tell, turnClock, type Talk } from "@/games/_shared/play";
import type { PlayerId, Table } from "@/hub/contract";
import { boarding, cargoOf, DICE, FULL_CARGO, ROLLS, type Throw } from "./dice";

/** Everybody is done. A moment for the last roll of the last one, which nobody would see otherwise. */
const DONE_SECONDS = 2.5;
/** Everybody's rolls are on the table. It is a page to read: there are misses to be mourned. */
const SHOW_SECONDS = 7;
/** On top of that for every player after the fourth. */
const SHOW_SECONDS_EACH = 0.5;
/** Everybody pays this into the pot each round, and in the last one the double of it. */
const STAKE = 1;

/** What one player has done this round. Secret until all of them are done. */
export interface Turn {
  /** Oldest first. The last one is how the dice lie now. */
  throws: Throw[];
  done: boolean;
  /** The round ended before they were, so the computer rolled on for them. */
  late: boolean;
}

/** How a round ended. */
export interface Ending {
  /** Who takes the pot. Null if it stays where it is. */
  winner: PlayerId | null;
  /** Who shares the best cargo, if it is more than one. */
  tied: PlayerId[];
  /** The best cargo. Null if nobody had a crew. */
  best: number | null;
  /** What was in the pot. */
  pot: number;
  /** Who rolls again for the last pot. Empty in any other round. */
  again: PlayerId[];
}

/** One round of the match, once it is over. */
export interface Round {
  /** Everybody's cargo, null without a crew. Who didn't roll in a roll-off isn't in here. */
  cargo: Record<PlayerId, number | null>;
  winner: PlayerId | null;
  pot: number;
  /** It was a roll-off for the last pot. */
  extra: boolean;
}

export interface State extends Talk {
  /**
   * "roll": everybody rolls, in secret. "done": the last dice have fallen, and everybody still sees only their own. "show":
   * everybody's rolls are open, and somebody takes the pot or not. "over": the match is finished.
   */
  phase: "roll" | "done" | "show" | "over";
  /** Everybody, in seat order. The database may shuffle the keys of the records below, so never go by those. */
  order: PlayerId[];
  /** From 1. In a roll-off still the last one. */
  round: number;
  rounds: number;
  /** Counts every new moment, so that no two of them share a step(). */
  beat: number;
  /** Which roll-off for the last pot this is, from 1. 0 in an ordinary round. */
  extra: number;
  /** Who rolls this time: everybody, or those who tied for the last pot. */
  playing: PlayerId[];
  pot: number;
  /** How much of the pot was left lying by the rounds before. */
  carried: number;
  /** Coins won. */
  coins: Record<PlayerId, number>;
  turns: Record<PlayerId, Turn>;
  /** How this round ended. Null until it has. */
  ending: Ending | null;
  sheet: Round[];
}

/* ------------------------------------------------------------------ */
/* Questions about the table                                           */
/* ------------------------------------------------------------------ */

/** "{p1} and {p2}", or "3 players": with three long names a sentence loses its end on a phone, and the ships show who it is. */
export function names(ids: readonly PlayerId[]): string {
  return ids.length > 2 ? `${ids.length} players` : ids.map(by).join(" and ");
}

/** Who isn't done yet. */
export const stillRolling = (s: State): PlayerId[] => (s.phase === "roll" ? s.playing.filter((id) => !s.turns[id].done) : []);

export const lastThrow = (s: State, id: PlayerId): Throw | undefined => s.turns[id]?.throws.at(-1);

/** What each player pays into the pot this round. */
export const stakeOf = (s: State): number => (s.extra ? 0 : s.round === s.rounds ? 2 * STAKE : STAKE);

/* ------------------------------------------------------------------ */
/* A round                                                             */
/* ------------------------------------------------------------------ */

export function newMatch(order: PlayerId[], rounds: number, table: Table): State {
  const s: State = {
    phase: "roll",
    order,
    round: 0,
    rounds,
    beat: 0,
    extra: 0,
    playing: order,
    pot: 0,
    carried: 0,
    coins: Object.fromEntries(order.map((id) => [id, 0])),
    turns: {},
    ending: null,
    sheet: [],
    news: [],
  };
  return openRound(s, table);
}

function openRound(s: State, table: Table): State {
  s.round++;
  s.carried = s.pot;
  s.pot += stakeOf(s) * s.order.length;
  const pot = `${some(s.pot, "coin")} in the pot`;
  tell(s, s.round < s.rounds ? `Round ${s.round} of ${s.rounds}, with ${pot}.` : `The last round, and everybody pays double: ${pot}.`, { sound: "chips" });
  return ask(s, s.order, table);
}

function ask(s: State, playing: PlayerId[], table: Table): State {
  s.playing = playing;
  s.turns = Object.fromEntries(playing.map((id) => [id, { throws: [], done: false, late: false }]));
  s.ending = null;
  s.phase = "roll";
  s.beat++;
  turnClock(table);
  return s;
}

/**
 * One roll by a player, who keeps the dice at `keep` besides those that are
 * aboard. After the last one there is nothing left to do, and with twelve
 * there is nothing left to wish for.
 */
export function roll(s: State, me: PlayerId, keep: readonly number[], table: Table): State {
  const turn = s.turns[me];
  const last = turn.throws.at(-1);
  const kept = Array.from({ length: DICE }, (_, i) => !!last && (last.roles[i] !== null || keep.includes(i)));
  const dice = kept.map((stays, i) => (stays ? last!.dice[i] : 1 + randInt(table.rng, 6)));
  turn.throws.push({ dice, kept, roles: boarding(dice, last?.roles ?? Array<null>(DICE).fill(null)) });
  return turn.throws.length === ROLLS || cargoOf(turn.throws.at(-1)) === FULL_CARGO ? stop(s, me, table) : s;
}

/** A player is happy with what they have. Nobody else hears more than that they are done. */
export function stop(s: State, me: PlayerId, table: Table): State {
  s.turns[me].done = true;
  if (stillRolling(s).length) return s;
  s.phase = "done";
  s.beat++;
  table.timer(DONE_SECONDS);
  return s;
}

/* ------------------------------------------------------------------ */
/* The pot                                                             */
/* ------------------------------------------------------------------ */

/** Now all the ships are side by side. */
export function show(s: State, table: Table): State {
  const cargo = Object.fromEntries(s.playing.map((id) => [id, cargoOf(lastThrow(s, id))]));
  const most = Math.max(...s.playing.map((id) => cargo[id] ?? 0));
  const best = most ? s.playing.filter((id) => cargo[id] === most) : [];
  const winner = best.length === 1 ? best[0] : null;
  const last = s.round === s.rounds;
  s.ending = {
    winner,
    tied: winner ? [] : best,
    best: most || null,
    pot: s.pot,
    // Without a single crew everybody who rolled is as good as the others.
    again: winner || !last ? [] : best.length ? best : s.playing,
  };
  s.sheet.push({ cargo, winner, pot: s.pot, extra: s.extra > 0 });
  tell(s, endingLine(s.ending), winner ? { sound: "win", who: winner } : { sound: "bad" });
  if (winner) {
    s.coins[winner] += s.pot;
    s.pot = 0;
  }
  s.phase = "show";
  s.beat++;
  table.timer(SHOW_SECONDS + Math.max(0, s.playing.length - 4) * SHOW_SECONDS_EACH);
  return s;
}

/** How a round ended, in a sentence: "{p2} takes 8 coins with a cargo of 9." */
export function endingLine({ winner, tied, best, pot, again }: Ending): string {
  if (winner) return `${by(winner)} takes ${some(pot, "coin")} with a cargo of ${best}${best === FULL_CARGO ? ", the best there is" : ""}.`;
  if (!best) return again.length ? `Not one full crew, so ${names(again)} ${again.length === 1 ? "rolls" : "roll"} again for the last pot.` : `Not one full crew. ${stays(pot)}`;
  const have = `${names(tied)} ${tied.length === 2 ? "both" : "all"} have ${best}`;
  return again.length ? `${have}, so they roll again for the last pot.` : `${have}. ${stays(pot)}`;
}

const stays = (pot: number): string => (pot === 1 ? "The coin stays in the pot." : `The ${pot} coins stay in the pot.`);

/** Everybody has had a look. Another round, another try for the last pot, or the end. */
export function goOn(s: State, table: Table): State {
  const { again } = s.ending!;
  if (again.length) {
    s.extra++;
    s.carried = s.pot;
    tell(s, `${names(again)} ${again.length === 1 ? "rolls" : "roll"} again for ${some(s.pot, "coin")}.`, { sound: "dice" });
    return ask(s, again, table);
  }
  if (s.round < s.rounds) return openRound(s, table);
  s.phase = "over";
  s.beat++;
  tell(s, "The pot is empty, and so is the harbour.", { sound: "win" });
  return s;
}
