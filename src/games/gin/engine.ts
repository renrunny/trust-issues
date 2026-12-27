/**
 * Gin: a hand from the deal to the reckoning.
 *
 * Everything that changes the state is here. Which moves are allowed is in
 * rules.ts, sets and runs in melds.ts, what a screen may see of it all in
 * view.ts, and what a computer player makes of that in bot.ts.
 */

import { cardName, dealSome, pack, shuffled, without, type Card } from "@/cards/cards";
import { nextSeat } from "@/cards/tricks";
import { by, tell, turnClock, type Talk } from "@/games/_shared/play";
import type { PlayerId, Table } from "@/hub/contract";
import { answer, arrange, deadwoodOf, type Arranged, type LayOff } from "./melds";

/** The cards go round and one is turned up. */
const DEAL_SECONDS = 2.2;
/** Nobody wanted the first card, so a card from the stock comes by itself. */
const FORCED_SECONDS = 1.8;
/** The hand of whoever knocked is on the table. */
const KNOCK_SECONDS = 3;
/** The other hand comes down, and loose cards are laid off. */
const ANSWER_SECONDS = 3.6;
/** Nobody knocked in time. */
const VOID_SECONDS = 4;
/** Both hands and the points. The hub gives people twice as long, and a button. */
const SCORE_SECONDS = 8;

/** Loose cards may count this much for a knock. */
export const KNOCK_AT = 10;
/** With this many cards left in the stock nobody can go on. */
export const LAST_CARDS = 2;
/** On top of the difference: for gin, and for whoever undercuts a knock. */
export const GIN_BONUS = 25;
export const UNDERCUT_BONUS = 10;

/** The last thing that moved, so that the screens can show it moving. */
export type Happening =
  | { type: "deal" }
  /** `card` only when it was the turned-up one: nobody else knows what came off the stock. */
  | { type: "draw"; who: PlayerId; from: "stock" | "pile"; card?: Card }
  | { type: "pass"; who: PlayerId }
  | { type: "throw"; who: PlayerId; card: Card }
  | { type: "knock"; who: PlayerId; card: Card };

/** How a hand ended. */
export interface Ending {
  /** Who knocked. */
  knocker: PlayerId;
  /** With nothing loose at all. */
  gin: boolean;
  /** The knocker's hand. */
  theirs: Arranged;
  /** The other hand, and what was laid off from it. */
  others: Arranged & { offs: LayOff[] };
  /** The other one had as few loose points as the knocker, or fewer. */
  undercut: boolean;
  winner: PlayerId;
  /** Between the two hands. */
  difference: number;
  /** For gin or for an undercut, or 0. */
  bonus: number;
  points: number;
}

export interface State extends Talk {
  /**
   * deal: the cards go round. offer: the first turned-up card, to one and then
   * the other. draw, throw: the two halves of a turn. knock, answer: the hands
   * come down, one after the other. void: nobody knocked in time. score: the
   * reckoning. over: the match is finished.
   */
  phase: "deal" | "offer" | "draw" | "throw" | "knock" | "answer" | "void" | "score" | "over";
  /** Both players, in seat order. */
  order: PlayerId[];
  /** The points that end the match. */
  target: number;
  /** The hand being played, from 1. A void hand counts as well. */
  handNo: number;
  /** Counts every new moment, so that no two of them share a step(). */
  beat: number;
  dealer: PlayerId;
  /** Whose turn it is. Once somebody has knocked: they. */
  turn: PlayerId;
  hands: Record<PlayerId, Card[]>;
  /** Top card last. */
  stock: Card[];
  /** The discards, top card last. */
  pile: Card[];
  /** Cards somebody took from the discards and still holds. Everybody saw that. */
  seen: Record<PlayerId, Card[]>;
  /** Who has turned the first card down. */
  passed: PlayerId[];
  /** What was drawn this turn. */
  drawn: { card: Card; from: "stock" | "pile" } | null;
  last: Happening;
  scores: Record<PlayerId, number>;
  ending: Ending | null;
  /** The hands of the match that somebody won. */
  sheet: { winner: PlayerId; points: number; how: "gin" | "knock" | "undercut" }[];
}

/* ------------------------------------------------------------------ */
/* Questions about the hand                                            */
/* ------------------------------------------------------------------ */

export const otherOf = (s: State, who: PlayerId): PlayerId => nextSeat(s.order, who);

export const isTurn = (s: State): boolean => s.phase === "offer" || s.phase === "draw" || s.phase === "throw";

/** Both turned the first card down, so the player who starts has to take one from the stock. There is nothing to decide. */
export const isForced = (s: State): boolean => s.phase === "draw" && s.last.type === "pass";

/** The card that can't be thrown this turn, because it was just taken from the discards. */
export const stuckCard = (s: State): Card | null => (s.phase === "throw" && s.drawn?.from === "pile" ? s.drawn.card : null);

/** How many points are loose if `card` is thrown. */
export const leftWithout = (s: State, card: Card): number => deadwoodOf(without(s.hands[s.turn], [card]));

export const isDecided = (s: State): boolean => s.order.some((id) => s.scores[id] >= s.target);

/** What is loose, in words: "nothing", "7" */
export const howMuch = (n: number): string => (n === 0 ? "nothing" : String(n));

/* ------------------------------------------------------------------ */
/* Dealing                                                             */
/* ------------------------------------------------------------------ */

export function newMatch(order: PlayerId[], dealer: PlayerId, table: Table): State {
  const s: State = {
    phase: "deal",
    order,
    target: Number(table.options.target) || 50,
    handNo: 1,
    beat: 0,
    dealer,
    turn: dealer,
    hands: {},
    stock: [],
    pile: [],
    seen: {},
    passed: [],
    drawn: null,
    last: { type: "deal" },
    scores: Object.fromEntries(order.map((id) => [id, 0])),
    ending: null,
    sheet: [],
    news: [],
  };
  return deal(s, table);
}

function deal(s: State, table: Table): State {
  const { hands, stock } = dealSome(shuffled(pack(), table.rng), s.order.length, 10);
  s.order.forEach((id, i) => (s.hands[id] = hands[i]));
  s.pile = [stock.pop()!];
  s.stock = stock;
  s.seen = Object.fromEntries(s.order.map((id) => [id, []]));
  s.passed = [];
  s.drawn = null;
  s.last = { type: "deal" };
  s.ending = null;
  s.turn = otherOf(s, s.dealer);
  s.phase = "deal";
  s.beat++;
  tell(s, `${by(s.dealer)} deals ten cards each and turns up the ${cardName(s.pile[0])}.`, { sound: "shuffle", who: s.dealer });
  table.timer(DEAL_SECONDS);
  return s;
}

function ask(s: State, phase: "offer" | "draw" | "throw", who: PlayerId, table: Table): State {
  s.phase = phase;
  s.turn = who;
  s.beat++;
  if (isForced(s)) table.timer(FORCED_SECONDS);
  else turnClock(table);
  return s;
}

/** The deal has been watched. The first card is offered to the player who doesn't deal. */
export const openHand = (s: State, table: Table): State => ask(s, "offer", otherOf(s, s.dealer), table);

/* ------------------------------------------------------------------ */
/* A turn                                                              */
/* ------------------------------------------------------------------ */

/** Whoever's turn it is doesn't want the first card. */
export function pass(s: State, table: Table): State {
  const who = s.turn;
  const other = otherOf(s, who);
  const card = cardName(s.pile[0]);
  s.passed.push(who);
  s.last = { type: "pass", who };
  if (s.passed.length < 2) {
    tell(s, `${by(who)} doesn't want the ${card}.`, { sound: "knock", who });
    return ask(s, "offer", other, table);
  }
  tell(s, `Nobody wants the ${card}, so ${by(other)} starts with a card from the stock.`, { sound: "knock", who });
  return ask(s, "draw", other, table);
}

/** Whoever's turn it is takes a card. That there is one has been checked. */
export function draw(s: State, from: "stock" | "pile", table: Table): State {
  const who = s.turn;
  const card = (from === "stock" ? s.stock : s.pile).pop()!;
  s.hands[who].push(card);
  s.drawn = { card, from };
  if (from === "pile") s.seen[who].push(card);
  s.last = { type: "draw", who, from, ...(from === "pile" ? { card } : {}) };
  tell(s, from === "pile" ? `${by(who)} takes the ${cardName(card)}.` : `${by(who)} takes a card from the stock.`, { sound: "draw", who });
  return ask(s, "throw", who, table);
}

function letGo(s: State, card: Card): void {
  const who = s.turn;
  s.hands[who] = without(s.hands[who], [card]);
  s.seen[who] = s.seen[who].filter((c) => c !== card);
  s.pile.push(card);
  s.drawn = null;
}

/** Whoever's turn it is throws `card`, which has been checked. */
export function throwCard(s: State, card: Card, table: Table): State {
  const who = s.turn;
  letGo(s, card);
  s.last = { type: "throw", who, card };
  if (s.stock.length > LAST_CARDS) {
    tell(s, `${by(who)} throws the ${cardName(card)}.`, { sound: "card", who });
    return ask(s, "draw", otherOf(s, who), table);
  }
  s.phase = "void";
  s.beat++;
  tell(s, "Only two cards are left and nobody has knocked, so nobody gets any points.", { sound: "bad" });
  table.timer(VOID_SECONDS);
  return s;
}

/* ------------------------------------------------------------------ */
/* Knocking                                                            */
/* ------------------------------------------------------------------ */

/** Whoever's turn it is throws `card` and knocks. That they may has been checked. */
export function knock(s: State, card: Card, table: Table): State {
  const who = s.turn;
  const other = otherOf(s, who);
  letGo(s, card);
  s.last = { type: "knock", who, card };
  const theirs = arrange(s.hands[who]);
  const gin = theirs.deadwood === 0;
  // Nothing can be laid off on gin.
  const others = answer(s.hands[other], gin ? [] : theirs.melds);
  const undercut = !gin && others.deadwood <= theirs.deadwood;
  const difference = Math.abs(others.deadwood - theirs.deadwood);
  const bonus = gin ? GIN_BONUS : undercut ? UNDERCUT_BONUS : 0;
  s.ending = { knocker: who, gin, theirs, others, undercut, winner: undercut ? other : who, difference, bonus, points: difference + bonus };
  s.phase = "knock";
  s.beat++;
  tell(s, gin ? `${by(who)} has gin!` : `${by(who)} knocks with ${theirs.deadwood}.`, { sound: gin ? "big" : "knock", who });
  table.timer(KNOCK_SECONDS);
  return s;
}

/** The other hand comes down next to it. */
export function showAnswer(s: State, table: Table): State {
  s.phase = "answer";
  s.beat++;
  const { others, undercut, knocker } = s.ending!;
  const other = otherOf(s, knocker);
  const n = others.offs.length;
  const off = n ? `lays off ${n === 1 ? `the ${cardName(others.offs[0].card)}` : `${n} cards`} and ` : "";
  tell(s, `${by(other)} ${off}is left with ${howMuch(others.deadwood)}${undercut ? ". That beats the knock!" : "."}`, { sound: undercut ? "big" : n ? "card" : "reveal", who: other });
  table.timer(ANSWER_SECONDS);
  return s;
}

/** "{p1} wins the hand: 18 points." */
export function endingLine(s: State): string {
  const { winner, points, undercut, knocker, gin } = s.ending!;
  if (undercut) return `${by(winner)} undercuts ${by(knocker)} and gets ${points}.`;
  return gin ? `Gin for ${by(winner)}, and ${points} points.` : `${by(winner)} gets the difference, ${points}.`;
}

/** The points are written down. */
export function score(s: State, table: Table): State {
  const { winner, points, gin, undercut } = s.ending!;
  s.scores[winner] += points;
  s.sheet.push({ winner, points, how: gin ? "gin" : undercut ? "undercut" : "knock" });
  s.phase = "score";
  s.beat++;
  tell(s, endingLine(s), { sound: "good", who: winner });
  if (isDecided(s)) tell(s, `${by(winner)} gets to ${s.scores[winner]} and wins the match.`, { sound: "win", who: winner });
  table.timer(SCORE_SECONDS);
  return s;
}

/** The scores have been read. The deal goes to the other one, unless the hand was void. */
export function nextHand(s: State, table: Table): State {
  if (isDecided(s)) {
    s.phase = "over";
    s.beat++;
    return s;
  }
  if (s.phase !== "void") s.dealer = otherOf(s, s.dealer);
  s.handNo++;
  return deal(s, table);
}
