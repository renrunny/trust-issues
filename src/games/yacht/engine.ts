/**
 * Yacht: what happens to the dice and the cards. Everybody plays the same round
 * at the same time, each with their own five dice, and nobody learns what the
 * others did before the round is over. What each screen may see is in rules.ts.
 */

import { by, idsOf, placesBy, some, tell, type Talk } from "@/games/_shared/play";
import { randInt } from "@/game/rng";
import type { PlayerId, Results, Table } from "@/hub/contract";
import { bestBox } from "./bot";
import { BOX_NAMES, BOXES, DICE, entryWords, openBoxes, points, totalOf, type Box, type Card } from "./boxes";

/** One round: three rolls and a box. It always runs, or one dreamer would hold up the whole family. */
const ROUND_SECONDS = 75;
/** At a bar somebody has a glass in one hand and a story to finish. */
const ROUND_SECONDS_POCKET = 90;
/** Looking at everybody's dice after a round: a moment to look up, and half a second for each player. Five seconds with four. */
const SHOW_SECONDS = 3;
const SHOW_SECONDS_EACH = 0.5;
/** The dice land and the totals count up first, which takes about half of this. */
const SHOW_SECONDS_MIN = 5;
/** A yacht has the TV to itself first, and then everybody still wants to see their own. */
const SHOW_SECONDS_YACHT = 3;
/**
 * On phones alone everybody's dice are on one small screen. From seven seconds up the hub doubles it and lets people tap
 * "Carry on". Whoever plays on their own knows what they wrote down, and only gets a breath, until the very last round.
 */
const SHOW_SECONDS_POCKET = 7;
const SHOW_SECONDS_ALONE = 1.5;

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
  /** The round ended before they chose, so it was filled in for them. */
  late: boolean;
}

export interface State extends Talk {
  /** "roll": everybody rolls and fills a box. "show": everybody sees what everybody did. */
  phase: "roll" | "show" | "over";
  /** From 1. */
  round: number;
  rounds: number;
  /** Everybody, in seat order. The database may shuffle the keys of the records below, so never go by those. */
  order: PlayerId[];
  /** What everybody has written down, this round's box included. */
  cards: Record<PlayerId, Card>;
  turns: Record<PlayerId, Turn>;
}

/* ------------------------------------------------------------------ */
/* Looking at the table                                                */
/* ------------------------------------------------------------------ */

/** Everybody who has not filled a box yet this round. */
export function stillPlaying(s: State): PlayerId[] {
  return s.order.filter((id) => s.turns[id].box === null);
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
  return Object.fromEntries(s.order.map((id) => [id, totalOf(card(s, id))]));
}

export function placeOf(scores: Record<PlayerId, number>, id: PlayerId): number {
  return placesBy(scores).find((row) => row.id === id)!.place;
}

/** Whoever is in front, or everybody who shares it. */
function leadersOf(scores: Record<PlayerId, number>): PlayerId[] {
  return Object.keys(scores).filter((id) => placeOf(scores, id) === 1);
}

export const roundsLeft = (s: State): number => s.rounds - s.round + 1;

/* ------------------------------------------------------------------ */
/* A round                                                             */
/* ------------------------------------------------------------------ */

export function begin(table: Table): State {
  const order = idsOf(table);
  const cards = Object.fromEntries(order.map((id) => [id, {}]));
  return openRound({ phase: "roll", round: 0, rounds: Number(table.options.rounds ?? 12), order, cards, turns: {}, news: [] }, table);
}

function openRound(s: State, table: Table): State {
  s.phase = "roll";
  s.round++;
  for (const id of s.order) s.turns[id] = { dice: [], kept: [], rolls: 0, box: null, late: false };
  tell(s, s.round < s.rounds ? `Round ${s.round} of ${s.rounds}. Roll the dice.` : lastRound(s), { sound: "dice" });
  table.timer(table.pocket ? ROUND_SECONDS_POCKET : ROUND_SECONDS);
  return s;
}

/**
 * One roll by a player. After the last one, with a single box left on the card,
 * there is nothing to decide any more, so it fills itself.
 */
export function roll(s: State, me: PlayerId, keep: readonly number[], table: Table): State {
  const turn = s.turns[me];
  rollDice(turn, keep, table);
  const open = openBoxes(s.cards[me]);
  return turn.rolls === ROLLS && open.length === 1 ? fillBox(s, me, open[0], table) : s;
}

/** Throws every die that isn't kept. Nobody else hears about it. */
function rollDice(turn: Turn, keep: readonly number[], table: Table): void {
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
 * Time is up, or the host pressed Skip. Whoever is late gets the best box for
 * the dice they have, and one roll if they never touched them. No more than
 * that: dozing should not pay.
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
  tell(s, `Pencils down. A box is filled in for ${listOf(late)}.`, { sound: "knock" });
  return showRound(s, table);
}

function showRound(s: State, table: Table): State {
  s.phase = "show";
  tellRound(s);
  const yacht = s.order.some((id) => s.turns[id].box === "yacht" && scored(s, id) > 0);
  const look = !table.pocket
    ? Math.max(SHOW_SECONDS_MIN, SHOW_SECONDS + SHOW_SECONDS_EACH * s.order.length)
    : s.order.length === 1 && s.round < s.rounds
      ? SHOW_SECONDS_ALONE
      : SHOW_SECONDS_POCKET;
  table.timer(look + (yacht ? SHOW_SECONDS_YACHT : 0));
  return s;
}

export function afterShow(s: State, table: Table): State {
  if (s.round < s.rounds) return openRound(s, table);
  s.phase = "over";
  const scores = totals(s, openCard);
  const winners = leadersOf(scores);
  const how = s.order.length === 1 ? "finishes" : winners.length === 1 ? "wins" : "share the win";
  tell(s, `${listOf(winners)} ${how} with ${scores[winners[0]]} points.`, { sound: "win", who: winners[0] });
  return s;
}

/* ------------------------------------------------------------------ */
/* What there is to say about it                                       */
/* ------------------------------------------------------------------ */

/** "{p1}", "{p1} and {p2}", "{p1}, {p2} and {p3}", and "4 players" when the names would no longer fit on a line. */
function listOf(ids: readonly PlayerId[]): string {
  const names = ids.map(by);
  if (names.length > 3) return `${names.length} players`;
  return names.length < 2 ? (names[0] ?? "nobody") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

/** What each player got this round. */
export function scored(s: State, id: PlayerId): number {
  const { box } = s.turns[id];
  return box ? (s.cards[id][box] ?? 0) : 0;
}

/** The last round opens with what there is to play for. */
function lastRound(s: State): string {
  if (s.order.length === 1) return "The last round. Roll like you mean it.";
  const scores = totals(s, openCard);
  const leaders = leadersOf(scores);
  if (leaders.length > 1) return `The last round, and ${listOf(leaders)} are level at the top.`;
  const [first, second] = Object.values(scores).sort((a, b) => b - a);
  return `The last round. ${by(leaders[0])} is ${some(first - second, "point")} ahead.`;
}

/** The same news in other words, or it would be the same line twelve times over. */
const BEST_OF_THE_ROUND = [
  (who: string, what: string) => `${who} has the best of the round: ${what}.`,
  (who: string, what: string) => `${who} tops the round with ${what}.`,
  (who: string, what: string) => `Nobody beats ${who} this round: ${what}.`,
];
const ZEROS = ["Zeros all round. The dice are laughing.", "Nobody gets a single point. The dice look pleased with themselves."];

/** One line for the whole round, because the TV shows only the newest: who did best, and who has taken the lead. */
function tellRound(s: State): void {
  const most = Math.max(...s.order.map((id) => scored(s, id)));
  const best = s.order.filter((id) => scored(s, id) === most);
  const { box, dice } = s.turns[best[0]];
  const alone = best.length === 1 ? best[0] : null;
  const what = entryWords(box!, most);
  if (s.order.length > 1 && most === 0) return tell(s, ZEROS[s.round % ZEROS.length], { sound: "bad" });

  const lead = newLeader(s);
  const andNow = !lead ? "" : lead === alone ? " That puts them in the lead." : ` ${by(lead)} takes the lead.`;
  // Nothing else pays as much as a yacht, so whoever has one has the best of the round.
  if (box === "yacht" && most > 0) {
    const yachts = alone ? `A yacht for ${by(alone)}: five ${BOX_NAMES[BOXES[dice[0] - 1]].toLowerCase()}, ${most} points.` : `Yachts for ${listOf(best)}: ${most} points each.`;
    return tell(s, yachts + andNow, { sound: "big", who: best[0] });
  }
  if (s.order.length === 1) return tell(s, `${by(best[0])} writes down ${what}.`, { sound: "reveal", who: best[0] });
  if (!alone) return tell(s, `${listOf(best)} share the best of the round with ${most} each.${andNow}`, { sound: "reveal" });
  tell(s, BEST_OF_THE_ROUND[s.round % BEST_OF_THE_ROUND.length](by(alone), what) + andNow, { sound: "reveal", who: alone });
}

/** Somebody who leads alone now and did not before. Nobody after the first round, when everybody comes from nothing. */
function newLeader(s: State): PlayerId | null {
  if (s.round === 1) return null;
  const [now, before] = [leadersOf(totals(s, openCard)), leadersOf(totals(s, cardBefore))];
  return now.length === 1 && !(before.length === 1 && before[0] === now[0]) ? now[0] : null;
}

/* ------------------------------------------------------------------ */
/* The end                                                             */
/* ------------------------------------------------------------------ */

export function standings(s: State): Results["places"] | null {
  return s.phase === "over" ? placesBy(totals(s, openCard)) : null;
}
