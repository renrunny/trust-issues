/**
 * Trapdoor: what happens at the table. Dealing, putting cards down, calling
 * "Lie!" and the walk onto the trapdoor. Who may see what is in rules.ts.
 */

import { dealSome, isJoker, pack, rankName, rankOf, shuffled, without, type Card, type Rank } from "@/cards/cards";
import { pickOne, randInt } from "@/game/rng";
import { by, firstDealer, idsOf, nextWho, placesBy, tell, turnClock, winnersOf, wins, type Talk } from "@/games/_shared/play";
import type { PlayerId, Results, Seat, Table } from "@/hub/contract";

/** "We're collecting queens", and time to look at the new cards. */
const DEAL_SECONDS = 3;
/** "Only Bo still has cards, so they have to call it." */
const LAST_CALL_SECONDS = 3;
/** The cards that were called, face up. */
const REVEAL_SECONDS = 4;
/** One foot on the trapdoor. Nobody knows yet, not even the server. */
const STEPPING_SECONDS = 2.5;
/** It holds, or it doesn't. */
const LANDED_SECONDS = 3;

/** Boards in a fresh trapdoor. One of them is rotten. */
export const BOARDS = 6;
/** The most cards anyone may put down in one go. */
export const MOST = 3;
/** What the caller or the called gets for being right, and what the trapdoor pays and costs. */
export const POINTS = { right: 200, holds: 50, falls: -400 } as const;

/**
 * deal: the TV names the rank, everyone looks at their new cards.
 * turn: one player puts cards down, or calls the play before them a lie.
 * lastcall: only one player still has cards, and the call makes itself.
 * reveal: the called cards are turned over.
 * stepping: the one who was wrong steps on their trapdoor. The outcome isn't decided yet.
 * landed: it held, or they fell.
 * over: all rounds are played.
 */
export type Phase = "deal" | "turn" | "lastcall" | "reveal" | "stepping" | "landed" | "over";

/** What one player has done so far tonight. */
export interface Tally {
  /** Times they were right and got the points, as the caller or as the one called. */
  right: number;
  /** Times they stepped on the trapdoor. */
  steps: number;
  falls: number;
  /** Times their cards were turned over, whether they were lying or not. */
  called: number;
  /** How many of those were lies. */
  caught: number;
  /** Every lie, caught or not. Secret until the game is over. */
  lies: number;
}

export interface Call {
  caller: PlayerId;
  /** Whose cards were turned over. */
  accused: PlayerId;
  lie: boolean;
  /** Who was right. */
  winner: PlayerId;
  /** Who has to step on the trapdoor. */
  loser: PlayerId;
}

export interface State extends Talk {
  phase: Phase;
  /** Counts every new moment of the game, so that old answers stop counting. */
  moment: number;
  round: number;
  rounds: number;
  /** Everybody, in seat order. */
  order: PlayerId[];
  /** The rank everyone claims to be playing this round. */
  rank: Rank;
  /** Secret. */
  hands: Record<PlayerId, Card[]>;
  /** What was put down this round, first to last. Who and how many is public, the cards are secret. */
  plays: { who: PlayerId; cards: Card[] }[];
  /** Cards nobody was dealt this round. Secret. */
  aside: Card[];
  /** Whose turn it is. During the deal: who is about to start. Null from the call on. */
  turn: PlayerId | null;
  call: Call | null;
  /** The walk onto the trapdoor. `fell` stays null until it is decided. */
  walk: { who: PlayerId; boards: number; fell: boolean | null } | null;
  /** How many boards everyone's trapdoor has left. */
  boards: Record<PlayerId, number>;
  scores: Record<PlayerId, number>;
  /** Points won and lost in this round. */
  gained: Record<PlayerId, number>;
  tally: Record<PlayerId, Tally>;
}

/* ------------------------------------------------------------------ */
/* The pack, and the words for it                                      */
/* ------------------------------------------------------------------ */

/** The ranks in the pack. Jacks join in from five players on. */
export function ranksFor(players: number): Rank[] {
  return players > 4 ? ["J", "Q", "K", "A"] : ["Q", "K", "A"];
}

/** Six of every rank and two jokers. Two full packs would make eight, so the second one is short of two suits. */
export function smallPack(players: number): Card[] {
  const second = (c: Card) => c.endsWith("'");
  return pack({ ranks: ranksFor(players), jokers: 2, packs: 2 }).filter((c) => !second(c) || (!isJoker(c) && "SH".includes(c[1])));
}

export function cardsEach(players: number): number {
  return players > 5 ? 4 : 5;
}

/** Is this card what its owner says it is? Jokers fit anything. */
export function passes(card: Card, rank: Rank): boolean {
  return isJoker(card) || rankOf(card) === rank;
}

/** "one queen", "three queens" */
export function claim(n: number, rank: Rank): string {
  return `${["no", "one", "two", "three"][n]} ${rankName(rank)}${n === 1 ? "" : "s"}`;
}

/** "a king and two aces", for the cards that shouldn't have been there. */
function listed(cards: readonly Card[]): string {
  const ranks = [...new Set(cards.map(rankOf))];
  const parts = ranks.map((r) => {
    const n = cards.filter((c) => rankOf(c) === r).length;
    return n > 1 ? claim(n, r) : `${r === "A" ? "an" : "a"} ${rankName(r)}`;
  });
  return inARow(parts);
}

/** "a", "a and b", "a, b and c" */
function inARow(parts: readonly string[]): string {
  return parts.length < 2 ? parts.join("") : `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`;
}

/* ------------------------------------------------------------------ */
/* Rounds                                                              */
/* ------------------------------------------------------------------ */

const each = <T>(order: readonly PlayerId[], value: () => T): Record<PlayerId, T> => Object.fromEntries(order.map((id) => [id, value()]));

function enter(s: State, phase: Phase): void {
  s.phase = phase;
  s.moment++;
}

function award(s: State, who: PlayerId, points: number): void {
  s.scores[who] += points;
  s.gained[who] += points;
}

export function open(table: Table): State {
  const order = idsOf(table);
  const s: State = {
    phase: "deal",
    moment: 0,
    round: 0,
    rounds: Number(table.options.rounds),
    order,
    rank: "A",
    hands: {},
    plays: [],
    aside: [],
    turn: null,
    call: null,
    walk: null,
    boards: each(order, () => BOARDS),
    scores: each(order, () => 0),
    gained: {},
    tally: each(order, () => ({ right: 0, steps: 0, falls: 0, called: 0, caught: 0, lies: 0 })),
    news: [],
  };
  // Nobody deals, so tonight's dealer simply goes first.
  return deal(s, firstDealer(table), table);
}

function deal(s: State, starter: PlayerId, table: Table): State {
  const players = s.order.length;
  s.round++;
  // Never the same rank twice in a row, so that the new round sounds like one.
  s.rank = pickOne(
    ranksFor(players).filter((r) => s.round === 1 || r !== s.rank),
    table.rng,
  );
  const { hands, stock } = dealSome(shuffled(smallPack(players), table.rng), players, cardsEach(players));
  s.hands = Object.fromEntries(s.order.map((id, i) => [id, hands[i]]));
  s.aside = stock;
  s.plays = [];
  s.call = null;
  s.walk = null;
  s.gained = each(s.order, () => 0);
  s.turn = starter;
  const ranks = `${rankName(s.rank)}s`;
  tell(s, s.round === 1 ? `Tonight we're collecting ${ranks}.` : `New cards for everybody. Now we're collecting ${ranks}.`, { sound: "shuffle" });
  enter(s, "deal");
  table.timer(DEAL_SECONDS);
  return s;
}

/** The next player who still has cards. */
export function nextWithCards(s: Pick<State, "order" | "hands">, from: PlayerId): PlayerId | null {
  return nextWho(s.order, from, (id) => s.hands[id].length > 0);
}

function giveTurn(s: State, who: PlayerId, table: Table): State {
  s.turn = who;
  // With nobody left to pass the question on to, the last player with cards has to ask it.
  if (s.plays.length && s.order.every((id) => id === who || !s.hands[id].length)) {
    tell(s, `Only ${by(who)} still has cards, so they have to call it.`, { who });
    enter(s, "lastcall");
    table.timer(LAST_CALL_SECONDS);
    return s;
  }
  enter(s, "turn");
  turnClock(table);
  return s;
}

/* ------------------------------------------------------------------ */
/* A turn                                                              */
/* ------------------------------------------------------------------ */

/** One line for a play. It takes turns between a few, and never hints at what is on the cards. */
function remark(who: string, said: string, before: number): string {
  if (!before) return `${who} starts with ${said}, or so they say.`;
  return [`${who} nods and adds ${said}, supposedly.`, `${who} believes it and says ${said}.`, `${who} lets that pass. Now it's ${said}, they say.`][before % 3];
}

/** Cards face down. Playing on also means believing whatever came before. */
export function putDown(s: State, me: PlayerId, cards: Card[], table: Table): State {
  const said = claim(cards.length, s.rank);
  const line = remark(by(me), said, s.plays.length);
  s.hands[me] = without(s.hands[me], cards);
  s.plays.push({ who: me, cards });
  if (cards.some((c) => !passes(c, s.rank))) s.tally[me].lies++;
  tell(s, s.hands[me].length ? line : `${line} They have no cards left.`, { sound: "card", who: me });
  // Somebody else always has cards here: the last player holding any never gets to put them down.
  return giveTurn(s, nextWithCards(s, me)!, table);
}

/** "Lie!" The last play is turned over, and somebody was wrong. */
export function callLie(s: State, caller: PlayerId, table: Table): State {
  const { who: accused, cards } = s.plays.at(-1)!;
  const wrong = cards.filter((c) => !passes(c, s.rank));
  const lie = wrong.length > 0;
  const [winner, loser] = lie ? [caller, accused] : [accused, caller];
  s.call = { caller, accused, lie, winner, loser };
  s.turn = null;
  award(s, winner, POINTS.right);
  s.tally[winner].right++;
  s.tally[accused].called++;
  if (lie) s.tally[accused].caught++;
  tell(s, `${by(caller)} calls ${by(accused)} a liar.`, { sound: "knock", who: caller });
  const verdict = lie
    ? `It was a lie: ${listed(wrong)}. ${POINTS.right} for ${by(caller)}.`
    : `${cards.length === 1 ? "It was" : "They were"} real all along. ${POINTS.right} for ${by(accused)}.`;
  tell(s, verdict, { sound: "reveal", who: winner });
  enter(s, "reveal");
  table.timer(REVEAL_SECONDS);
  return s;
}

/* ------------------------------------------------------------------ */
/* The trapdoor                                                        */
/* ------------------------------------------------------------------ */

function stepOn(s: State, table: Table): State {
  const who = s.call!.loser;
  s.walk = { who, boards: s.boards[who], fell: null };
  s.tally[who].steps++;
  const risk = s.boards[who] === 1 ? "Only the rotten board is left." : `The chance of falling is 1 in ${s.boards[who]}.`;
  tell(s, `${by(who)} steps on the trapdoor. ${risk}`, { sound: "knock", who });
  enter(s, "stepping");
  table.timer(STEPPING_SECONDS);
  return s;
}

/** Decided here and not a moment earlier, so that there is nothing to find out by peeking. */
function land(s: State, table: Table): State {
  const walk = s.walk!;
  const { who } = walk;
  walk.fell = randInt(table.rng, walk.boards) === 0;
  if (walk.fell) {
    s.boards[who] = BOARDS;
    s.tally[who].falls++;
    award(s, who, POINTS.falls);
    tell(s, `Crack. ${by(who)} is gone, and so are ${-POINTS.falls} points.`, { sound: "bad", who });
  } else {
    s.boards[who]--;
    award(s, who, POINTS.holds);
    tell(s, `It holds. ${by(who)} gets ${POINTS.holds} for their nerves.`, { sound: "good", who });
  }
  enter(s, "landed");
  table.timer(LANDED_SECONDS);
  return s;
}

function nextRound(s: State, table: Table): State {
  if (s.round < s.rounds) return deal(s, s.walk!.who, table);
  const places = placesBy(s.scores);
  const winners = places.filter((p) => p.place === 1).map((p) => by(p.id));
  tell(s, `That was the last round. ${inARow(winners)} ${wins(places)}.`, { sound: "win" });
  enter(s, "over");
  table.timer(null);
  return s;
}

/** Turns the page of everything that moves on by itself. */
export function turnPage(s: State, table: Table): State {
  switch (s.phase) {
    case "deal":
      return giveTurn(s, s.turn!, table);
    case "lastcall":
      return callLie(s, s.turn!, table);
    case "reveal":
      return stepOn(s, table);
    case "stepping":
      return land(s, table);
    case "landed":
      return nextRound(s, table);
    default:
      return s;
  }
}

export function results(s: State, seats: readonly Seat[]): Results | null {
  if (s.phase !== "over") return null;
  const places = placesBy(s.scores);
  const top = places[0].score ?? 0;
  return { places, headline: `${winnersOf(places, seats)} ${wins(places)} with ${top < 0 ? "minus " : ""}${Math.abs(top)} points` };
}
