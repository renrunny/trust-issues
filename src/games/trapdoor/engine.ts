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
const STEPPING_SECONDS = 3;
/** It holds, or it doesn't. */
const LANDED_SECONDS = 3.5;
/**
 * Without a TV the cards and the walk are on everybody's own phone, and people
 * have to look down first. At the end there is time for who lied how often.
 */
const POCKET_SECONDS = { reveal: 5, stepping: 3.6, landed: 4.6, tally: 9 } as const;

/** Boards in a fresh trapdoor. One of them is rotten. */
export const BOARDS = 6;
/** The most cards anyone may put down in one go. */
export const MOST = 3;
/** What the caller or the called gets for being right, and what the trapdoor pays and costs. */
export const POINTS = { right: 200, holds: 50, falls: -400 } as const;

/**
 * deal: the rank is named, everyone looks at their new cards.
 * turn: one player puts cards down, or calls the play before them a lie.
 * lastcall: only one player still has cards, and the call makes itself.
 * reveal: the called cards are turned over.
 * stepping: the one who was wrong steps on their trapdoor. The outcome isn't decided yet.
 * landed: it held, or they fell.
 * tally: only without a TV, after the last round: who won, and who lied how often.
 * over: all rounds are played.
 */
export type Phase = "deal" | "turn" | "lastcall" | "reveal" | "stepping" | "landed" | "tally" | "over";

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

/** The ranks in the pack. Jacks join in from five players on, tens from seven. */
export function ranksFor(players: number): Rank[] {
  if (players > 6) return ["T", "J", "Q", "K", "A"];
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

export function isLast(s: Pick<State, "round" | "rounds">): boolean {
  return s.round >= s.rounds;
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
  const intro = s.round === 1 ? "Tonight" : isLast(s) ? "Last round, and now" : "New cards for everybody. Now";
  tell(s, `${intro} we're collecting ${rankName(s.rank)}s.`, { sound: "shuffle" });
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

/** One line for a play. The lines take turns, another one first in every round, and never hint at what is on the cards. */
function remark(s: State, who: string, said: string): string {
  const before = s.plays.length;
  if (!before) return s.round % 2 ? `${who} starts with ${said}, or so they say.` : `${who} opens with ${said}. Supposedly.`;
  const lines = [
    `${who} believes it and says ${said}.`,
    `${who} lets that pass. Now it's ${said}, they say.`,
    `${who} nods and adds ${said}, supposedly.`,
    `${who} has no questions and says ${said}.`,
    `Good enough for ${who}, who says it's ${said}.`,
  ];
  return lines[(s.round + before - 2) % lines.length];
}

/** Cards face down. Playing on also means believing whatever came before. */
export function putDown(s: State, me: PlayerId, cards: Card[], table: Table): State {
  const line = remark(s, by(me), claim(cards.length, s.rank));
  s.hands[me] = without(s.hands[me], cards);
  s.plays.push({ who: me, cards });
  if (cards.some((c) => !passes(c, s.rank))) s.tally[me].lies++;
  tell(s, s.hands[me].length ? line : `${line} They have no cards left.`, { sound: "card", who: me });
  // Somebody else always has cards here: the last player holding any never gets to put them down.
  return giveTurn(s, nextWithCards(s, me)!, table);
}

/** One line for a call. When only one player is left it is no accusation, so it sticks to the plain one. */
function accusation(s: State, caller: string, accused: string): string {
  const lines = [`${caller} calls ${accused} a liar.`, `${caller} doesn't believe a word ${accused} says.`, `${caller} looks at ${accused} and says "Lie!"`];
  return lines[s.phase === "lastcall" ? 0 : (s.round - 1) % lines.length];
}

/** What the cards turned out to be. A joker among honest cards needs a word, or it looks like a mistake. */
function verdict(cards: readonly Card[], wrong: readonly Card[]): string {
  if (wrong.length) return `It was a lie: ${listed(wrong)}.`;
  if (!cards.some(isJoker)) return `${cards.length === 1 ? "It was" : "They were"} real all along.`;
  return cards.length === 1 ? "It was a joker, and jokers pass for anything." : "They were real all along, because jokers pass for anything.";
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
  tell(s, accusation(s, by(caller), by(accused)), { sound: "knock", who: caller });
  tell(s, `${verdict(cards, wrong)} ${POINTS.right} points for ${by(winner)}.`, { sound: "reveal", who: winner });
  enter(s, "reveal");
  table.timer(table.pocket ? POCKET_SECONDS.reveal : REVEAL_SECONDS);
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
  table.timer(table.pocket ? POCKET_SECONDS.stepping : STEPPING_SECONDS);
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
    tell(s, `It holds. ${by(who)} gets ${POINTS.holds} points for their nerves.`, { sound: "good", who });
  }
  enter(s, "landed");
  table.timer(table.pocket ? POCKET_SECONDS.landed : LANDED_SECONDS);
  return s;
}

function nextRound(s: State, table: Table): State {
  if (!isLast(s)) return deal(s, s.walk!.who, table);
  const places = placesBy(s.scores);
  const winners = places.filter((p) => p.place === 1).map((p) => by(p.id));
  tell(s, `That was the last round. ${inARow(winners)} ${wins(places)}.`, { sound: "win" });
  if (!table.pocket) return finish(s, table);
  enter(s, "tally");
  table.timer(POCKET_SECONDS.tally);
  return s;
}

function finish(s: State, table: Table): State {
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
    case "tally":
      return finish(s, table);
    default:
      return s;
  }
}

export function results(s: State, seats: readonly Seat[]): Results | null {
  if (s.phase !== "over") return null;
  const places = placesBy(s.scores);
  const top = places[0].score ?? 0;
  return { places, headline: `${winnersOf(places, seats)} ${wins(places)} with ${top < 0 ? "minus " : ""}${Math.abs(top).toLocaleString("en-US")} points` };
}
