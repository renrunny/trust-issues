/**
 * Ten Thousand: the dice, the turns and the scores.
 *
 * Everything that changes the state is here. Whether a move is allowed is in
 * rules.ts, and what the screens get to see in view.ts.
 */

import { randInt } from "@/game/rng";
import { fromSeat, nextSeat } from "@/cards/tricks";
import { by, cap, firstDealer, idsOf, placesBy, tell, turnClock, winnersOf, wins, type Talk } from "@/games/_shared/play";
import type { PlayerId, Results, Seat, Table } from "@/hub/contract";
import { bestOf, DICE, diceWords, groupsOf, labelOf, numberWord, pointWords, sumOf, type Group } from "./scoring";

/** The dice tumble. */
const ROLL_SECONDS = 1.2;
/** Everybody gets to see what was lost. */
const BUST_SECONDS = 3;
/** The points move to the bank. */
const BANK_SECONDS = 2;
/** The same, when it starts the last round. */
const LAST_ROUND_SECONDS = 4;

/*
 * Without a TV everybody watches on their own phone, and with eight of them a
 * turn is a long time coming. How the last turn ended stays in front of each
 * player anyway, so these are as short as they can be.
 */
const BUST_SECONDS_POCKET = 2.4;
/** A bust that costs nothing. */
const NOTHING_SECONDS_POCKET = 1.8;
const BANK_SECONDS_POCKET = 1.6;
const LAST_ROUND_SECONDS_POCKET = 3.5;
/** The last scores. The hub gives everybody twice as long, and a button to carry on. */
const SCORES_SECONDS_POCKET = 7;

/** A bust that costs this much gets a line of its own. */
const A_LOT = 1000;

/**
 * "ready": a player is about to throw the first dice of their turn.
 * "rolling": the dice tumble.
 * "pick": they lie still, and the player sets aside at least one that scores.
 * "decide": that is done; roll the rest, or bank. Skipped by a player who says so along with the dice.
 * "bust" and "banked": the turn is over, and everybody sees how it ended.
 * "scores": the last turn has been played. Only without a TV, where the end of the game would hide the scores.
 * "over": that has been seen.
 */
export type Phase = "ready" | "rolling" | "pick" | "decide" | "bust" | "banked" | "scores" | "over";

/** What somebody without the dice can call out, only without a TV. It changes nothing but the mood. */
export type Shout = "roll" | "bank";

export interface Die {
  /** 1 to 6. Null while it is still in the cup. */
  value: number | null;
  /** Set aside: it has scored and is not rolled again until all six have. */
  aside: boolean;
}

/** What somebody left behind when they banked, for the next player to play on with. */
export interface Leftovers {
  from: PlayerId;
  points: number;
  /** Dice they had left to roll: all six if every one had scored. */
  dice: number;
}

/** How one turn ended. */
export interface Outcome {
  who: PlayerId;
  kind: "bank" | "bust";
  /** Banked, or lost. */
  points: number;
  /** Their score after it. */
  total: number;
}

export interface State extends Talk {
  phase: Phase;
  /** Counts every new moment, so that no two of them share a step(). */
  moment: number;
  /** Everybody, in seat order. */
  order: PlayerId[];
  /** The score that starts the last round. */
  target: number;
  /** The option: the next player may play on with what was left. */
  leftovers: boolean;
  /** Whose turn it is, until the next one starts. */
  turn: PlayerId;
  /** All six, always at the same places. */
  dice: Die[];
  /** What has been set aside since all six were last in the cup. */
  groups: Group[];
  /** Points of this turn that are not safe yet. */
  stake: number;
  /** How often all six dice have scored in this turn. */
  laps: number;
  scores: Record<PlayerId, number>;
  /** Every finished turn of each player, first to last: what they banked, 0 for a bust. */
  pad: Record<PlayerId, number[]>;
  /** What busts have cost each player so far. */
  lost: Record<PlayerId, number>;
  /** On offer to whoever is about to start. */
  offer: Leftovers | null;
  /** What the player on turn took over from the one before. */
  took: Leftovers | null;
  /** The clock has played for somebody in this turn, and the commentary has said so. */
  helped: boolean;
  /** From the moment somebody reaches the target: who that was, and who still has a turn to finish, in the order they play. */
  lastRound: { by: PlayerId; toGo: PlayerId[] } | null;
  /** How the turn ended, during "bust" and "banked". */
  outcome: Outcome | null;
  /** Without a TV: what the others are calling out before the next roll. */
  shouts?: Record<PlayerId, Shout>;
  /** Without a TV: who called "Bank!" before the last roll, and was not listened to. */
  told?: PlayerId[];
}

/* ------------------------------------------------------------------ */
/* Questions about the table                                           */
/* ------------------------------------------------------------------ */

/** The game is waiting for the player on turn. */
export const waitsFor = (s: State): boolean => s.phase === "ready" || s.phase === "pick" || s.phase === "decide";

export const valuesOf = (s: State): (number | null)[] => s.dice.map((d) => d.value);

/** The places of the dice that are not set aside. */
export const looseDice = (s: State): number[] => s.dice.flatMap((d, i) => (d.aside ? [] : [i]));

/** How many dice the next roll takes: the loose ones, or all six once every one has scored. */
export const diceToRoll = (s: State): number => looseDice(s).length || DICE;

export const topScore = (s: State): number => Math.max(...Object.values(s.scores));

/** Points the player on turn needs in this turn to draw level with the best score. */
export const pointsToLevel = (s: State): number => topScore(s) - s.scores[s.turn];

/* ------------------------------------------------------------------ */
/* Turns                                                               */
/* ------------------------------------------------------------------ */

const inTheCup = (): Die[] => Array.from({ length: DICE }, () => ({ value: null, aside: false }));

export function newGame(table: Table): State {
  const order = idsOf(table);
  const each = <T>(value: () => T) => Object.fromEntries(order.map((id) => [id, value()]));
  const s: State = {
    phase: "ready",
    moment: 0,
    order,
    target: Number(table.options.target),
    leftovers: table.options.leftovers === true,
    turn: firstDealer(table),
    dice: inTheCup(),
    groups: [],
    stake: 0,
    laps: 0,
    scores: each(() => 0),
    pad: each(() => []),
    lost: each(() => 0),
    offer: null,
    took: null,
    helped: false,
    lastRound: null,
    outcome: null,
    news: [],
  };
  tell(s, `First to ${pointWords(s.target)} starts the last round. ${by(s.turn)} has the dice.`, { sound: "reveal", who: s.turn });
  return ask(s, "ready", table);
}

/** Waits for the player on turn. */
function ask(s: State, phase: "ready" | "pick" | "decide", table: Table): State {
  s.phase = phase;
  s.moment++;
  turnClock(table);
  return s;
}

/** All six back in the cup. */
function clearTable(s: State): void {
  s.dice = inTheCup();
  s.groups = [];
}

/** The end of a turn has been watched: the next player, or the end of the game. */
export function nextTurn(s: State, table: Table): State {
  s.outcome = null;
  s.stake = 0;
  s.laps = 0;
  s.took = null;
  s.helped = false;
  delete s.shouts;
  delete s.told;
  if (s.lastRound && !s.lastRound.toGo.length) return table.pocket ? lastScores(s, table) : finish(s);
  // They stay where they are if the next player may play on with them.
  if (!s.offer) clearTable(s);
  s.turn = nextSeat(s.order, s.turn);
  if (s.lastRound) tell(s, `One last turn for ${by(s.turn)}, who needs more than ${pointWords(pointsToLevel(s))}.`, { who: s.turn });
  return ask(s, "ready", table);
}

/** Somebody is late, and the computer is about to play for them. Said once a turn, and not about computer players. */
export function helpOut(s: State, table: Table): void {
  const bot = table.seats.find((seat) => seat.id === s.turn)?.bot;
  if (!s.helped && !bot) tell(s, `The computer steps in for ${by(s.turn)}.`, { who: s.turn });
  s.helped = true;
}

/* ------------------------------------------------------------------ */
/* Rolling                                                             */
/* ------------------------------------------------------------------ */

/** Throws the loose dice, or all six if none are loose. `line` is what the commentary says about it. */
function throwDice(s: State, line: string, table: Table): State {
  tell(s, line, { sound: "dice", who: s.turn });
  if (table.pocket) s.told = s.order.filter((id) => s.shouts?.[id] === "bank");
  delete s.shouts;
  if (!looseDice(s).length) {
    s.laps++;
    clearTable(s);
  }
  for (const i of looseDice(s)) s.dice[i].value = 1 + randInt(table.rng, 6);
  s.phase = "rolling";
  s.moment++;
  table.timer(ROLL_SECONDS);
  return s;
}

/** The first roll of a turn, with six fresh dice. */
export function rollFresh(s: State, table: Table): State {
  const declined = s.offer !== null;
  s.offer = null;
  clearTable(s);
  return throwDice(s, `${by(s.turn)} rolls${declined ? " six fresh dice" : ""}.`, table);
}

/** The first roll of a turn, with the dice and the points that the last player left. */
export function rollLeftovers(s: State, table: Table): State {
  const offer = s.offer!;
  s.took = offer;
  s.stake = offer.points;
  s.offer = null;
  if (offer.dice === DICE) clearTable(s);
  return throwDice(s, `${by(s.turn)} plays on with ${diceWords(offer.dice)} and the ${pointWords(offer.points)} points of ${by(offer.from)}.`, table);
}

/** "the last die", "the other three", "all six again" */
function theRest(s: State): string {
  const loose = looseDice(s).length;
  if (!loose) return "all six again";
  return loose === 1 ? "the last die" : `the other ${numberWord(loose)}`;
}

const atStake = (s: State): string => `${pointWords(s.stake)} at stake.`;

export function rollOn(s: State, table: Table): State {
  return throwDice(s, `${by(s.turn)} rolls ${theRest(s)}. ${atStake(s)}`, table);
}

/** The dice have stopped. */
export function land(s: State, table: Table): State {
  const found = bestOf(valuesOf(s), looseDice(s));
  if (!found.length) return bust(s, table);
  const big = found.find((g) => g.dice.length > 3);
  if (big) tell(s, `${cap(big.label)} in one roll.`, { sound: "big", who: s.turn });
  return ask(s, "pick", table);
}

function bust(s: State, table: Table): State {
  const { turn, stake } = s;
  s.pad[turn].push(0);
  s.lost[turn] += stake;
  tell(s, bustLine(s), { sound: "bad", who: turn });
  return endTurn(s, { who: turn, kind: "bust", points: stake, total: s.scores[turn] }, table.pocket ? (stake ? BUST_SECONDS_POCKET : NOTHING_SECONDS_POCKET) : BUST_SECONDS, table);
}

function bustLine(s: State): string {
  const who = by(s.turn);
  const points = pointWords(s.stake);
  if (!s.stake) return `Not one die scores. ${who} is done before they started.`;
  if (s.took && s.stake === s.took.points) return `Bust. The ${points} points of ${by(s.took.from)} were a trap for ${who}.`;
  if (s.stake >= A_LOT) return `Bust. ${who} loses ${points} points. A moment of silence, please.`;
  return [`Bust. ${who} loses ${points}.`, `Nothing scores. ${who} waves goodbye to ${points}.`, `Bust. ${points} points gone, and ${who} had them in hand.`][s.moment % 3];
}

/* ------------------------------------------------------------------ */
/* Keeping and banking                                                 */
/* ------------------------------------------------------------------ */

/** Sets dice aside, which have been checked. With `then` the player goes straight on to roll or to bank. */
export function keep(s: State, dice: readonly number[], then: "roll" | "bank" | undefined, table: Table): State {
  const groups = groupsOf(valuesOf(s), dice)!;
  for (const i of dice) s.dice[i].aside = true;
  s.groups.push(...groups);
  s.stake += sumOf(groups);
  const kept = `${by(s.turn)} keeps ${labelOf(groups)}`;
  if (then === "roll") return throwDice(s, `${kept} and rolls ${theRest(s)}. ${atStake(s)}`, table);
  if (then === "bank") return bank(s, table, `${kept}, banks`);
  tell(s, `${kept}. ${atStake(s)}`, { sound: "knock", who: s.turn });
  return ask(s, "decide", table);
}

/** The points are safe. `line` is how the commentary starts, up to the number of points. */
export function bank(s: State, table: Table, line = `${by(s.turn)} banks`): State {
  const { turn, stake } = s;
  const before = s.scores[turn];
  const total = (s.scores[turn] += stake);
  s.pad[turn].push(stake);
  // With all six used, all six are there to be rolled again: for the next player too.
  s.offer = s.leftovers ? { from: turn, points: stake, dice: diceToRoll(s) } : null;
  const place = standing(s, before);
  // Without a TV the totals are always in sight, and the line has to fit on a phone.
  const then = !table.pocket ? ` and ${place} ${pointWords(total)}` : (SHORT[place] ?? "");
  tell(s, `${line} ${pointWords(stake)}${then}.`, { sound: "chips", who: turn });

  const opens = !s.lastRound && total >= s.target;
  if (opens) {
    s.lastRound = { by: turn, toGo: fromSeat(s.order, turn) };
    const now = s.order.length === 2 ? `Now ${by(nextSeat(s.order, turn))} has to beat that.` : "Everybody else gets one last turn.";
    if (s.order.length > 1) tell(s, `${by(turn)} has reached ${pointWords(s.target)}. ${now}`, { sound: "big", who: turn });
  }
  const seconds = table.pocket ? (opens ? LAST_ROUND_SECONDS_POCKET : BANK_SECONDS_POCKET) : opens ? LAST_ROUND_SECONDS : BANK_SECONDS;
  return endTurn(s, { who: turn, kind: "bank", points: stake, total }, seconds, table);
}

/** Somebody who is watching has an opinion. */
export function shout(s: State, who: PlayerId, say: Shout): State {
  s.shouts = { ...s.shouts, [who]: say };
  return s;
}

const SHORT: Record<string, string> = { "takes the lead with": " and takes the lead", "draws level at": " and draws level" };

/** What a new score means next to the others, for the player on turn, who had `before`. Goes in front of the number. */
function standing(s: State, before: number): string {
  const total = s.scores[s.turn];
  const others = Math.max(-1, ...s.order.filter((id) => id !== s.turn).map((id) => s.scores[id]));
  if (others >= 0 && before <= others && total > others) return "takes the lead with";
  if (total === others) return "draws level at";
  return s.lastRound ? "ends on" : "has";
}

function endTurn(s: State, outcome: Outcome, seconds: number, table: Table): State {
  s.outcome = outcome;
  s.phase = outcome.kind === "bank" ? "banked" : "bust";
  s.moment++;
  if (s.lastRound) {
    s.lastRound.toGo = s.lastRound.toGo.filter((id) => id !== outcome.who);
    if (!s.lastRound.toGo.length) s.offer = null;
  }
  table.timer(seconds);
  return s;
}

/* ------------------------------------------------------------------ */
/* The end                                                             */
/* ------------------------------------------------------------------ */

/** Everybody with the best score, in seat order. */
export const leadersOf = (s: State): PlayerId[] => s.order.filter((id) => s.scores[id] === topScore(s));

/** "{p1}", "{p1} and {p2}" */
function together(ids: readonly PlayerId[]): string {
  const names = ids.map(by);
  return names.length <= 1 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

export function winLine(s: State): string {
  const winners = leadersOf(s);
  return `${together(winners)} ${winners.length === 1 ? "wins" : "share the win"} with ${pointWords(topScore(s))}.`;
}

function lastScores(s: State, table: Table): State {
  finish(s).phase = "scores";
  table.timer(SCORES_SECONDS_POCKET);
  return s;
}

/** The game has a winner. Said once, also when the scores were up for a while. */
export function finish(s: State): State {
  if (s.phase !== "scores") tell(s, winLine(s), { sound: "win" });
  s.phase = "over";
  s.moment++;
  s.offer = null;
  return s;
}

export function results(s: State, seats: readonly Seat[]): Results | null {
  if (s.phase !== "over") return null;
  const places = placesBy(s.scores);
  return { places, headline: `${winnersOf(places, seats)} ${wins(places)} with ${pointWords(topScore(s))}` };
}
