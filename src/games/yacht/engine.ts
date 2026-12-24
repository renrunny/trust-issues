/**
 * Yacht: what happens to the dice and the cards. Everybody plays the same round
 * at the same time, each with their own five dice, and nobody learns what the
 * others did before the round is over. What each screen may see is in rules.ts.
 */

import { by, idsOf, placesBy, tell, type Talk } from "@/games/_shared/play";
import { randInt } from "@/game/rng";
import type { PlayerId, Results, Table } from "@/hub/contract";
import { bestBox } from "./bot";
import { DICE, entryWords, points, totalOf, type Box, type Card } from "./boxes";

/** One round: three rolls and a box. It always runs, or one dreamer would hold up the whole family. */
const ROUND_SECONDS = 75;
/** Looking at everybody's dice after a round: a moment to look up, and half a second for each player. Five seconds with four. */
const SHOW_SECONDS = 3;
const SHOW_SECONDS_EACH = 0.5;

export const ROLLS = 3;

/** What one player has done this round. Secret until everybody has filled a box. */
export interface Turn {
  /** The five dice, each in its own place all round. Empty before the first roll. */
  dice: number[];
  /** For each die: it was kept at the last roll, and not thrown again. */
  kept: boolean[];
  /** How often they have rolled, 0 to 3. */
  rolls: number;
  /** The box they filled, or null while they are still playing. */
  box: Box | null;
  /** The clock filled it for them. */
  late: boolean;
}

export interface State extends Talk {
  /** "roll": everybody rolls and fills a box. "show": everybody sees what everybody did. */
  phase: "roll" | "show" | "over";
  /** From 1. */
  round: number;
  rounds: number;
  /** What everybody has written down, this round's box included. */
  cards: Record<PlayerId, Card>;
  turns: Record<PlayerId, Turn>;
}

/* ------------------------------------------------------------------ */
/* Looking at the table                                                */
/* ------------------------------------------------------------------ */

/** Everybody who has not filled a box yet this round. */
export function stillPlaying(s: State): PlayerId[] {
  return Object.keys(s.turns).filter((id) => s.turns[id].box === null);
}

/** Somebody's card as it was when this round began. */
export function cardBefore(s: State, id: PlayerId): Card {
  const { box } = s.turns[id];
  return Object.fromEntries(Object.entries(s.cards[id]).filter(([filled]) => filled !== box));
}

/** Somebody's card as everybody may see it: this round's box is a secret until the round is over. */
export function openCard(s: State, id: PlayerId): Card {
  return s.phase === "roll" ? cardBefore(s, id) : s.cards[id];
}

export function totals(s: State, card: (s: State, id: PlayerId) => Card): Record<PlayerId, number> {
  return Object.fromEntries(Object.keys(s.cards).map((id) => [id, totalOf(card(s, id))]));
}

export function placeOf(scores: Record<PlayerId, number>, id: PlayerId): number {
  return placesBy(scores).find((row) => row.id === id)!.place;
}

export const roundsLeft = (s: State): number => s.rounds - s.round + 1;

/* ------------------------------------------------------------------ */
/* A round                                                             */
/* ------------------------------------------------------------------ */

export function begin(table: Table): State {
  const cards = Object.fromEntries(idsOf(table).map((id) => [id, {}]));
  return openRound({ phase: "roll", round: 0, rounds: Number(table.options.rounds ?? 12), cards, turns: {}, news: [] }, table);
}

function openRound(s: State, table: Table): State {
  s.phase = "roll";
  s.round++;
  for (const id of Object.keys(s.cards)) s.turns[id] = { dice: [], kept: [], rolls: 0, box: null, late: false };
  const last = s.round === s.rounds;
  tell(s, last ? "The last round. Roll like you mean it." : `Round ${s.round} of ${s.rounds}. Roll the dice.`, { sound: "dice" });
  table.timer(ROUND_SECONDS);
  return s;
}

/** Throws every die that isn't kept. Nobody else hears about it. */
export function rollDice(turn: Turn, keep: readonly number[], table: Table): void {
  const places = Array.from({ length: DICE }, (_, i) => i);
  turn.kept = places.map((i) => keep.includes(i));
  turn.dice = places.map((i) => (turn.kept[i] ? turn.dice[i] : 1 + randInt(table.rng, 6)));
  turn.rolls++;
}

/** Writes the dice down. The line in the news says who, and never what. */
export function fillBox(s: State, me: PlayerId, box: Box, table: Table): State {
  const turn = s.turns[me];
  turn.box = box;
  s.cards[me][box] = points(box, turn.dice);
  const waiting = stillPlaying(s);
  if (!waiting.length) return showRound(s, table);
  const rest = waiting.length === 1 ? ` Only ${by(waiting[0])} is still rolling.` : "";
  tell(s, `${by(me)} is done.${rest}`, { sound: "knock", who: me });
  return s;
}

/**
 * Time is up. Whoever is late gets the best box for the dice they have, and one
 * roll if they never touched them. No more than that: dozing should not pay.
 */
export function fillForTheLate(s: State, table: Table): State {
  const late = stillPlaying(s);
  for (const id of late) {
    const turn = s.turns[id];
    if (turn.rolls === 0) rollDice(turn, [], table);
    turn.box = bestBox(turn.dice, s.cards[id], roundsLeft(s));
    turn.late = true;
    s.cards[id][turn.box] = points(turn.box, turn.dice);
  }
  const all = late.length > 1 && late.length === Object.keys(s.turns).length;
  tell(s, `Time is up. The clock fills in a box for ${all ? "everybody" : listOf(late)}.`, { sound: "knock" });
  return showRound(s, table);
}

function showRound(s: State, table: Table): State {
  s.phase = "show";
  tellRound(s);
  table.timer(SHOW_SECONDS + SHOW_SECONDS_EACH * Object.keys(s.cards).length);
  return s;
}

export function afterShow(s: State, table: Table): State {
  if (s.round < s.rounds) return openRound(s, table);
  s.phase = "over";
  const scores = totals(s, openCard);
  const winners = Object.keys(scores).filter((id) => placeOf(scores, id) === 1);
  const most = scores[winners[0]];
  const how = Object.keys(scores).length === 1 ? "finishes" : winners.length === 1 ? "wins" : "share the win";
  tell(s, `${listOf(winners)} ${how} with ${most} points.`, { sound: "win", who: winners[0] });
  return s;
}

/* ------------------------------------------------------------------ */
/* What there is to say about it                                       */
/* ------------------------------------------------------------------ */

/** "{p1}", "{p1} and {p2}", "{p1}, {p2} and {p3}" */
function listOf(ids: readonly PlayerId[]): string {
  const names = ids.map(by);
  return names.length < 2 ? (names[0] ?? "nobody") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

/** What each player got this round. */
export function scored(s: State, id: PlayerId): number {
  const { box } = s.turns[id];
  return box ? (s.cards[id][box] ?? 0) : 0;
}

/** Two lines at most, the more exciting one last, because that is the one on the TV. */
function tellRound(s: State): void {
  const ids = Object.keys(s.cards);
  const lead = newLeader(s);
  if (lead) tell(s, `${by(lead)} takes the lead.`, { who: lead });

  const yachts = ids.filter((id) => s.turns[id].box === "yacht" && scored(s, id) > 0);
  if (yachts.length) {
    tell(s, `A yacht for ${listOf(yachts)}. Five the same, 50 points.`, { sound: "big", who: yachts[0] });
    return;
  }
  const most = Math.max(...ids.map((id) => scored(s, id)));
  const best = ids.filter((id) => scored(s, id) === most);
  if (ids.length === 1) tell(s, `${by(ids[0])} writes down ${entryWords(s.turns[ids[0]].box!, most)}.`, { sound: "reveal", who: ids[0] });
  else if (most === 0) tell(s, "Zeros all round. The dice are laughing.", { sound: "bad" });
  else if (best.length === 1) tell(s, `${by(best[0])} has the best of the round: ${entryWords(s.turns[best[0]].box!, most)}.`, { sound: "reveal", who: best[0] });
  else tell(s, `${listOf(best)} share the best of the round with ${most} each.`, { sound: "reveal" });
}

/** Somebody who leads alone now and did not before. Nobody after the first round, when everybody comes from nothing. */
function newLeader(s: State): PlayerId | null {
  if (s.round === 1) return null;
  const leaders = (scores: Record<PlayerId, number>) => Object.keys(scores).filter((id) => placeOf(scores, id) === 1);
  const [now, before] = [leaders(totals(s, openCard)), leaders(totals(s, cardBefore))];
  return now.length === 1 && !(before.length === 1 && before[0] === now[0]) ? now[0] : null;
}

/* ------------------------------------------------------------------ */
/* The end                                                             */
/* ------------------------------------------------------------------ */

export function standings(s: State): Results["places"] | null {
  return s.phase === "over" ? placesBy(totals(s, openCard)) : null;
}
