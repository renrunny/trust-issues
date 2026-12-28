/**
 * Go Fish: the cards as they are dealt, asked for, fished up and laid down.
 *
 * Everything that changes the state is here. What a screen may see of it is in
 * rules.ts, and what a computer player makes of that in bot.ts.
 *
 * A question takes a few short phases, so that a room full of children can
 * follow it: "turn" (somebody is choosing), "asked" (the question hangs in the
 * air), "answered" (cards change hands, or somebody goes fishing) and, when it
 * brings four of a kind together, "book".
 */

import { dealSome, pack, rankOf, RANKS, shuffled, without, type Card, type Rank } from "@/cards/cards";
import { fromSeat, nextSeat } from "@/cards/tricks";
import { by, cap, nextWho, tell, turnClock, type Talk } from "@/games/_shared/play";
import type { PlayerId, Table } from "@/hub/contract";
import { countOf, manyOf, oneOf } from "./words";

/** The cards go round. */
const DEAL_SECONDS = 2.5;
/** "Got any sevens?" */
const ASKED_SECONDS = 2.1;
/** "Go fish!", or the cards are handed over. */
const ANSWERED_SECONDS = 2.8;
/** Four of a kind are laid on the table. */
const BOOK_SECONDS = 3;
/** A question with nothing to choose about it, before it asks itself. */
const FORCED_SECONDS = 1.6;
/** Without a TV: who collected what, before the game is over. */
const COUNT_SECONDS = 10;

/** One question and what came of it. Everybody at the table saw all of this. */
export interface Asked {
  /** Counts the questions of the game, from 1. */
  n: number;
  asker: PlayerId;
  /** Who was asked. */
  target: PlayerId;
  rank: Rank;
  /** How many cards were handed over. Null while the question hangs in the air. */
  got: number | null;
  /**
   * What the asker fished up. "match": the rank they had asked for, which they
   * showed. "card": something else, and nobody saw what. "none": the pond was
   * empty. Null if they didn't have to fish, or haven't yet.
   */
  drew: "match" | "card" | "none" | null;
  /** Who then took a new card because their hand was empty. Nobody saw which card. */
  refills: PlayerId[];
}

/** Four of a kind, and whose they are. */
export interface Book {
  who: PlayerId;
  rank: Rank;
}

export interface State extends Talk {
  /** "count" is only there without a TV, after the last book: the phones show who won before the hub does. */
  phase: "deal" | "turn" | "asked" | "answered" | "book" | "count" | "over";
  /** Everybody, in seat order. */
  order: PlayerId[];
  /** Counts every new moment, so that no two of them share a step(). */
  beat: number;
  /** Whose turn it is. It stays theirs until their question has been dealt with. */
  turn: PlayerId;
  /** How many questions in a row have worked for them in this turn. */
  streak: number;
  /** Secret, each to its owner. */
  hands: Record<PlayerId, Card[]>;
  /** Secret from everybody. The next card to be fished is the last one. */
  pond: Card[];
  /** The ranks everybody has laid down, oldest first. */
  books: Record<PlayerId, Rank[]>;
  /** The books being laid down at this moment. */
  laid: Book[];
  /** Every question of the game. The last one is what the table is looking at. */
  questions: Asked[];
  /** The cards that the last question brought to light: handed over, or fished up and shown. */
  shown: Card[];
  /** Cards that came into a hand since the last question was put. Secret, each to its owner. */
  fresh: Record<PlayerId, Card[]>;
}

/* ------------------------------------------------------------------ */
/* Questions about the table                                           */
/* ------------------------------------------------------------------ */

export const lastQuestion = (s: State): Asked | null => s.questions.at(-1) ?? null;

/** True if the asker got what they wanted, from a person or from the pond. They go again, if they still have cards. */
export const worked = (q: Asked): boolean => (q.got ?? 0) > 0 || q.drew === "match";

export const cardsOf = (hand: readonly Card[], rank: Rank): Card[] => hand.filter((c) => rankOf(c) === rank);

/** The ranks somebody holds, and so may ask for, low to high. */
export const ranksIn = (hand: readonly Card[]): Rank[] => RANKS.filter((r) => cardsOf(hand, r).length > 0);

/** Everybody else who has cards, starting on the left. */
export const askable = (s: State, me: PlayerId): PlayerId[] => fromSeat(s.order, me).filter((id) => id !== me && s.hands[id].length > 0);

/** No cards, and none to be had: they have done all they can. */
export const isOut = (s: State, id: PlayerId): boolean => !s.hands[id].length && !s.pond.length;

/** How many books are still to be made. */
export const booksLeft = (s: State): number => RANKS.length - Object.values(s.books).flat().length;

/**
 * True if there is nothing to choose and everybody can see that: one card, and
 * one person to ask. Two cards of the same rank leave no choice either, but
 * asking on its own would tell the table that they match.
 */
export const isForced = (s: State): boolean => s.phase === "turn" && s.hands[s.turn].length === 1 && askable(s, s.turn).length === 1;

/* ------------------------------------------------------------------ */
/* Dealing                                                             */
/* ------------------------------------------------------------------ */

/** Seven cards each for two or three, five for more. */
export const handSize = (players: number): number => (players <= 3 ? 7 : 5);

export function newGame(order: PlayerId[], dealer: PlayerId, table: Table): State {
  const size = handSize(order.length);
  const { hands, stock } = dealSome(shuffled(pack(), table.rng), order.length, size);
  const s: State = {
    phase: "deal",
    order,
    beat: 0,
    turn: nextSeat(order, dealer),
    streak: 0,
    hands: Object.fromEntries(order.map((id, i) => [id, hands[i]])),
    pond: stock,
    books: Object.fromEntries(order.map((id) => [id, []])),
    laid: [],
    questions: [],
    shown: [],
    fresh: {},
    news: [],
  };
  tell(s, `${size === 7 ? "Seven" : "Five"} cards each. The other ${stock.length} go in the pond.`, { sound: "shuffle", who: dealer });
  table.timer(DEAL_SECONDS);
  return s;
}

/* ------------------------------------------------------------------ */
/* Turns                                                               */
/* ------------------------------------------------------------------ */

function turnTo(s: State, phase: State["phase"], seconds: number, table: Table): State {
  s.phase = phase;
  s.beat++;
  table.timer(seconds);
  return s;
}

/** Everything that was asked has been dealt with: new cards for empty hands, and on to whoever asks next. */
export function openTurn(s: State, table: Table): State {
  s.laid = [];
  if (!booksLeft(s)) return finish(s, table);
  refill(s);
  passTurn(s);
  s.phase = "turn";
  s.beat++;
  if (isForced(s)) table.timer(FORCED_SECONDS);
  else turnClock(table);
  return s;
}

/** An empty hand takes a new card at once, so that nobody sits there without one while the pond has any. */
function refill(s: State): void {
  for (const id of fromSeat(s.order, s.turn)) {
    if (s.hands[id].length || !s.pond.length) continue;
    fish(s, id);
    lastQuestion(s)?.refills.push(id);
    tell(s, `${by(id)} has no cards left and takes a new one.`, { sound: "draw", who: id });
    tellEmpty(s);
  }
  // Whoever has just handed over their last card. The asker is told about in passTurn().
  const target = lastQuestion(s)?.target;
  if (target && isOut(s, target)) tell(s, `${by(target)} has no cards left, and neither has the pond. They can put their feet up.`, { who: target });
}

/** Got what you asked for: you go again. Otherwise it is the turn of the next player who has cards. */
function passTurn(s: State): void {
  const from = s.turn;
  const last = lastQuestion(s);
  const again = !last || worked(last);
  s.streak = last && again ? s.streak + 1 : 0;
  if (again && s.hands[from].length) return;
  // Somebody always has cards: as long as a book is missing, its cards are in the pond or in a hand.
  s.turn = nextWho(s.order, from, (id) => s.hands[id].length > 0)!;
  s.streak = 0;
  if (again) tell(s, `${by(from)} has run out of cards, so ${by(s.turn)} is next.`);
}

/** Whoever's turn it is puts their question, which has been checked. `late` when the table asks for somebody who didn't. */
export function ask(s: State, target: PlayerId, rank: Rank, table: Table, late = false): State {
  s.questions.push({ n: s.questions.length + 1, asker: s.turn, target, rank, got: null, drew: null, refills: [] });
  s.shown = [];
  s.fresh = {};
  const question = `asks ${by(target)} for ${manyOf(rank)}`;
  tell(s, late ? `${by(s.turn)} is still thinking, so the table ${question}.` : `${by(s.turn)} ${question}.`, { who: s.turn });
  return turnTo(s, "asked", ASKED_SECONDS, table);
}

/* ------------------------------------------------------------------ */
/* Answers                                                             */
/* ------------------------------------------------------------------ */

/** The question has been heard. Nobody has to press anything: the cards know the answer. */
export function answer(s: State, table: Table): State {
  const q = lastQuestion(s)!;
  const cards = cardsOf(s.hands[q.target], q.rank);
  q.got = cards.length;
  const before = s.news;
  if (cards.length) handOver(s, q, cards);
  else goFish(s, q);
  // Without a TV the line above the pond is the memory of the table, so the question and its answer become one. An empty pond speaks for itself.
  if (table.pocket) s.news = [...before.slice(0, -1), { ...s.news.find((x) => x.n > before.at(-1)!.n)!, text: recap(q) }];
  return turnTo(s, "answered", ANSWERED_SECONDS, table);
}

/** Who asked whom for what, and what came of it: all there is to remember in this game. */
function recap({ asker, target, rank, got, drew }: Asked): string {
  const question = `${by(asker)} asked ${by(target)} for ${manyOf(rank)}`;
  if (got) return `${question} and got ${["", "one", "two", "all three"][got]}.`;
  if (drew === "match") return `${question}, went fishing and caught one!`;
  return `${question}. ${drew === "none" ? "None, and the pond is empty." : "Go fish!"}`;
}

/** Three cards at once happen six times a game, often one after the other, so this wears thin as well. */
const OUCH = [" That one hurts.", " They were only one short.", ""];

function handOver(s: State, q: Asked, cards: Card[]): void {
  s.hands[q.target] = without(s.hands[q.target], cards);
  s.hands[q.asker].push(...cards);
  s.fresh[q.asker] = cards;
  s.shown = cards;
  const ouch = cards.length === 3 ? OUCH[q.n % OUCH.length] : "";
  tell(s, `${by(q.target)} hands over ${countOf(cards.length, q.rank)}.${ouch}`, { sound: "good", who: q.target });
}

/** The same news every time would wear thin: it comes round about forty times a game. */
const NOTHING = [
  (q: Asked) => `Go fish. ${by(q.asker)} takes a card from the pond.`,
  (q: Asked) => `${by(q.target)} has no ${manyOf(q.rank)}. ${by(q.asker)} goes fishing.`,
  (q: Asked) => `Go fish, says ${by(q.target)}. ${by(q.asker)} takes a card.`,
];

function goFish(s: State, q: Asked): void {
  if (!s.pond.length) {
    q.drew = "none";
    tell(s, `${by(q.target)} has no ${manyOf(q.rank)}, and the pond is empty.`, { sound: "bad", who: q.target });
    return;
  }
  const card = fish(s, q.asker);
  if (rankOf(card) === q.rank) {
    q.drew = "match";
    s.shown = [card];
    tell(s, `${by(q.asker)} fishes up ${oneOf(q.rank)}, the very thing they asked for.`, { sound: "big", who: q.asker });
  } else {
    q.drew = "card";
    tell(s, NOTHING[q.n % NOTHING.length](q), { sound: "draw", who: q.asker });
  }
  tellEmpty(s);
}

/** One card from the pond into a hand. The caller has checked that there is one. */
function fish(s: State, who: PlayerId): Card {
  const card = s.pond.pop()!;
  s.hands[who].push(card);
  s.fresh[who] = [card];
  return card;
}

function tellEmpty(s: State): void {
  if (!s.pond.length) tell(s, "That was the last card. The pond is empty now.");
}

/* ------------------------------------------------------------------ */
/* Books                                                               */
/* ------------------------------------------------------------------ */

/** The cards have been dealt, or an answer has been watched: four of a kind go on the table. */
export function layBooks(s: State, table: Table): State {
  s.laid = s.order.flatMap((who) => ranksIn(s.hands[who]).filter((rank) => cardsOf(s.hands[who], rank).length === 4).map((rank) => ({ who, rank })));
  if (!s.laid.length) return openTurn(s, table);
  for (const { who, rank } of s.laid) {
    s.hands[who] = without(s.hands[who], cardsOf(s.hands[who], rank));
    s.books[who].push(rank);
    const line = s.questions.length ? `${cap(countOf(4, rank))}. ${by(who)} has a book.` : `${by(who)} was dealt all four ${manyOf(rank)}. A book already.`;
    tell(s, line, { sound: "big", who });
  }
  return turnTo(s, "book", BOOK_SECONDS, table);
}

function finish(s: State, table: Table): State {
  s.streak = 0;
  tell(s, "That was the last book. Time to count them.", { sound: "win" });
  return table.pocket ? turnTo(s, "count", COUNT_SECONDS, table) : close(s);
}

export function close(s: State): State {
  s.phase = "over";
  s.beat++;
  return s;
}
