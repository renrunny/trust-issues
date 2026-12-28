/**
 * Cribbage: a hand as it is dealt, laid away, played out and counted, and the
 * race round the board that all of it is for.
 *
 * Everything that changes the state is here. Which moves are allowed is in
 * rules.ts, what cards are worth in scoring.ts, what a screen may see of it all
 * in view.ts, and what a computer player makes of that in bot.ts.
 */

import { cardName, dealSome, pack, rankOf, shuffled, without, type Card } from "@/cards/cards";
import { fromSeat, nextSeat, type Play } from "@/cards/tricks";
import { by, nextWho, some, tell, turnClock, type Talk } from "@/games/_shared/play";
import type { PlayerId, Table } from "@/hub/contract";
import { aCard, countAloud, countOf, handPoints, handReasons, inWords, MOST, playReasons, pointsIn, reasonsText, sumOf, type Line, type Reason } from "./scoring";
import { showSeconds } from "./timing";

/** The cards go round. */
const DEAL_SECONDS = 2;
/** The starter is turned up, and a jack is worth a word. */
const STARTER_SECONDS = 2.6;
const JACK_SECONDS = 3.6;
/** A card that plays itself, or a "go". */
const FORCED_SECONDS = 1.3;
/** The count is over, and its cards stay there for a look. */
const SWEEP_SECONDS = 1.8;
/** Everybody's points of this hand. The hub gives people twice as long, and a button. */
const SCORE_SECONDS = 8;
/** The last picture of the match. */
const WON_SECONDS = 9;

/**
 * "Three for last", from the old game with five cards each: everybody but the
 * first dealer begins three points up the board, because the first crib is
 * worth that much. Without it the first dealer wins twice as often as the last
 * one with three players. With two, who hold six cards, nobody ever did this.
 */
const HEAD_START = 3;

/** Where points can come from: playing the cards out (and the jack that was turned up), the own hand, the crib. */
export type Source = "play" | "hand" | "crib";

/** One hand to be counted: somebody's own, or the crib, which is the dealer's. */
export interface Turn {
  who: PlayerId;
  what: "hand" | "crib";
}

/** The last time somebody got points. */
export interface Gain {
  /** Counts up for the whole match, so that a screen knows which ones are new. */
  n: number;
  who: PlayerId;
  points: number;
  from: Source;
  /** "fifteen and a pair, for four", or "eight for the hand" */
  text: string;
  /** The cards that made them. */
  cards: Card[];
}

export interface State extends Talk {
  phase: "deal" | "lay" | "starter" | "play" | "sweep" | "show" | "score" | "won" | "over";
  /** Everybody, in seat order. */
  order: PlayerId[];
  /** 61 or 121. The first one there wins on the spot. */
  target: number;
  /** The hand being played, from 1. */
  handNo: number;
  /** Counts every new moment, so that no two of them share a step(). */
  beat: number;
  dealer: PlayerId;
  /** Whose turn it is to play. In a sweep: who played the last card. */
  turn: PlayerId;
  /** Not dealt. Nobody ever sees these. */
  stock: Card[];
  /** Secret, each to its owner. What was laid away stays in here until the last one has chosen. */
  hands: Record<PlayerId, Card[]>;
  /** What everybody wants to put in the crib. Only those who have chosen are in here, and it is secret. */
  away: Record<PlayerId, Card[]>;
  /** Four cards once everybody has chosen. Secret until it is counted. */
  crib: Card[];
  starter: Card | null;
  /** The cards of the count that is going on, in the order they were played. */
  pile: Play[];
  /** The cards of the counts before that. */
  before: Play[];
  /** Who has said "go" in this count. */
  gone: PlayerId[];
  /** Which hand is being counted, as a place in counting(). */
  shown: number;
  scores: Record<PlayerId, number>;
  /** Everybody's score before their last points: the peg that stays behind. */
  backs: Record<PlayerId, number>;
  /** What everybody has made in this hand, and with what. */
  tally: Record<PlayerId, Record<Source, number>>;
  /** The last points of this hand, and how many times there were points in the match. */
  gain: Gain | null;
  gains: number;
}

/* ------------------------------------------------------------------ */
/* Questions about the hand                                            */
/* ------------------------------------------------------------------ */

/** Six cards each for two players, five for more. */
export const cardsEach = (players: number): number => (players === 2 ? 6 : 5);

/** What everybody but the first dealer begins the match with. */
export const headStart = (players: number): number => (cardsEach(players) === 5 ? HEAD_START : 0);

/** How many cards everybody lays away, so that four are left. */
export const toLay = (s: State): number => cardsEach(s.order.length) - 4;

/** Who leads, and counts first: the player after the dealer. */
export const leaderOf = (s: State): PlayerId => nextSeat(s.order, s.dealer);

export const countNow = (s: State): number => sumOf(s.pile.map((p) => p.card));

/** Who still has to lay cards away. */
export const undecided = (s: State): PlayerId[] => (s.phase === "lay" ? s.order.filter((id) => !s.away[id]) : []);

/** The cards of theirs that don't take the count past 31. */
export const openCards = (s: State, who: PlayerId): Card[] => s.hands[who].filter((c) => countNow(s) + countOf(c) <= MOST);

/**
 * What happens by itself on somebody's turn: a "go", because nothing fits, or
 * their last card, which everybody can see is their last. A player who has
 * several cards and only one that fits is asked all the same: playing it for
 * them would tell the table about the others.
 */
export function forcedOf(s: State): "go" | "last" | null {
  if (s.phase !== "play") return null;
  if (!openCards(s, s.turn).length) return "go";
  return s.hands[s.turn].length === 1 ? "last" : null;
}

/** The four cards somebody kept, whether they have been played or not. */
export const keptOf = (s: State, who: PlayerId): Card[] => [...[...s.before, ...s.pile].filter((p) => p.seat === who).map((p) => p.card), ...s.hands[who]];

/** The order in which hands are counted: from the dealer's left round to the dealer, and the crib last. */
export const counting = (s: State): Turn[] => [...fromSeat(s.order, leaderOf(s)).map((who): Turn => ({ who, what: "hand" })), { who: s.dealer, what: "crib" }];

export const cardsOf = (s: State, turn: Turn): Card[] => (turn.what === "crib" ? s.crib : keptOf(s, turn.who));

export const reasonsOf = (s: State, turn: Turn): Reason[] => handReasons(cardsOf(s, turn), s.starter, turn.what === "crib");

export const linesOf = (s: State, turn: Turn): Line[] => countAloud(reasonsOf(s, turn));

export const winnerOf = (s: State): PlayerId | null => s.order.find((id) => s.scores[id] >= s.target) ?? null;

/** Whoever has fewer points than this when somebody wins is skunked. Half way round the board in a short game, 91 in a long one. */
export const skunkLine = (target: number): number => (target === 121 ? 91 : 31);

export const skunked = (s: State): PlayerId[] => (winnerOf(s) ? s.order.filter((id) => s.scores[id] < skunkLine(s.target)) : []);

/**
 * What somebody would still have counted in this hand if nobody had won
 * before their turn. Counting in order is what makes this hurt.
 */
export function uncounted(s: State, who: PlayerId): number {
  if (!s.starter) return 0;
  const from = s.shown + 1;
  return counting(s).reduce((sum, turn, i) => (turn.who === who && i >= from ? sum + handPoints(cardsOf(s, turn), s.starter, turn.what === "crib") : sum), 0);
}

/* ------------------------------------------------------------------ */
/* Points                                                              */
/* ------------------------------------------------------------------ */

/** Moves somebody's peg. Nobody goes further than the last hole. */
function award(s: State, who: PlayerId, reasons: readonly Reason[], from: Source): void {
  const points = pointsIn(reasons);
  if (!points) return;
  s.backs[who] = s.scores[who];
  s.scores[who] = Math.min(s.target, s.scores[who] + points);
  s.tally[who][from] += points;
  const text = from === "play" ? reasonsText(reasons) : `${inWords(points)} for the ${from}`;
  s.gain = { n: ++s.gains, who, points, from, text, cards: [...new Set(reasons.flatMap((r) => r.cards))] };
}

/** Somebody is home. Everything stays on the table for a last look. */
function win(s: State, table: Table): State {
  const who = winnerOf(s)!;
  s.phase = "won";
  s.beat++;
  const behind = skunked(s);
  const skunks = behind.length ? ` ${names(behind)} ${behind.length === 1 ? "is" : "are"} skunked.` : "";
  tell(s, `${by(who)} gets to ${s.target} and wins.${skunks}`, { sound: "win", who });
  table.timer(WON_SECONDS);
  return s;
}

/** "{p1}", "{p1} and {p2}", "{p1}, {p2} and {p3}" */
export function names(ids: readonly PlayerId[]): string {
  const all = ids.map(by);
  return all.length < 2 ? all.join() : `${all.slice(0, -1).join(", ")} and ${all.at(-1)}`;
}

/* ------------------------------------------------------------------ */
/* Dealing and laying away                                             */
/* ------------------------------------------------------------------ */

const forAll = <T>(order: readonly PlayerId[], what: (id: PlayerId) => T): Record<PlayerId, T> => Object.fromEntries(order.map((id) => [id, what(id)]));

export function newMatch(order: PlayerId[], dealer: PlayerId, table: Table): State {
  const s: State = {
    phase: "deal",
    order,
    target: Number(table.options.target) === 121 ? 121 : 61,
    handNo: 1,
    beat: 0,
    dealer,
    turn: dealer,
    stock: [],
    hands: {},
    away: {},
    crib: [],
    starter: null,
    pile: [],
    before: [],
    gone: [],
    shown: -1,
    scores: forAll(order, (id) => (id === dealer ? 0 : headStart(order.length))),
    backs: forAll(order, () => 0),
    tally: {},
    gain: null,
    gains: 0,
    news: [],
  };
  return deal(s, table);
}

function deal(s: State, table: Table): State {
  const each = cardsEach(s.order.length);
  const { hands, stock } = dealSome(shuffled(pack(), table.rng), s.order.length, each);
  s.order.forEach((id, i) => (s.hands[id] = hands[i]));
  s.stock = stock;
  s.away = {};
  s.crib = [];
  s.starter = null;
  s.pile = [];
  s.before = [];
  s.gone = [];
  s.shown = -1;
  s.gain = null;
  s.tally = forAll(s.order, () => ({ play: 0, hand: 0, crib: 0 }));
  s.turn = leaderOf(s);
  s.phase = "deal";
  s.beat++;
  tell(s, `${by(s.dealer)} deals ${some(each, "card")} each, and the crib is theirs.`, { sound: "shuffle", who: s.dealer });
  const start = s.handNo === 1 ? headStart(s.order.length) : 0;
  if (start) tell(s, `The first crib is worth a lot, so everybody but ${by(s.dealer)} starts with ${inWords(start)}.`, { sound: "chips" });
  table.timer(DEAL_SECONDS);
  return s;
}

/** The deal has been watched. Everybody chooses at the same time. */
export function askAll(s: State, table: Table): State {
  s.phase = "lay";
  s.beat++;
  turnClock(table);
  return s;
}

/**
 * `who` wants to lay these away, which has been checked. They may think again
 * for as long as somebody else is still thinking, and nobody hears a word until
 * the last one has chosen.
 */
export function layAway(s: State, who: PlayerId, cards: Card[], table: Table): State {
  s.away[who] = [...cards];
  return undecided(s).length ? s : turnUp(s, table);
}

/** Everybody has chosen: the crib is made and the starter is turned up. */
function turnUp(s: State, table: Table): State {
  for (const id of s.order) {
    s.hands[id] = without(s.hands[id], s.away[id]);
    s.crib.push(...s.away[id]);
  }
  // Three players put in one each, so the pack gives the fourth.
  while (s.crib.length < 4) s.crib.push(s.stock.pop()!);
  const starter = s.stock.pop()!;
  s.starter = starter;
  s.phase = "starter";
  s.turn = leaderOf(s);
  s.beat++;
  if (rankOf(starter) !== "J") {
    tell(s, `The ${cardName(starter)} is turned up.`, { sound: "reveal" });
    table.timer(STARTER_SECONDS);
    return s;
  }
  award(s, s.dealer, [{ kind: "heels", cards: [starter], points: 2 }], "play");
  tell(s, `The ${cardName(starter)} is turned up, and a jack gives ${by(s.dealer)} two.`, { sound: "good", who: s.dealer });
  if (winnerOf(s)) return win(s, table);
  table.timer(JACK_SECONDS);
  return s;
}

/** The starter has been seen, so the first card can be played. */
export function openPlay(s: State, table: Table): State {
  return ask(s, leaderOf(s), table);
}

/* ------------------------------------------------------------------ */
/* Playing the cards out                                               */
/* ------------------------------------------------------------------ */

function ask(s: State, who: PlayerId, table: Table): State {
  s.phase = "play";
  s.turn = who;
  s.beat++;
  if (forcedOf(s)) table.timer(FORCED_SECONDS);
  else turnClock(table);
  return s;
}

const allPlayed = (s: State): boolean => s.order.every((id) => !s.hands[id].length);

/** Who goes on with this count after the player whose turn it was, or null if nobody can. Somebody who still has to say "go" counts. */
function nextUp(s: State): PlayerId | null {
  if (countNow(s) === MOST) return null;
  const last = s.pile.at(-1)!.seat;
  const next = nextWho(s.order, s.turn, (id) => s.hands[id].length > 0 && !s.gone.includes(id));
  // When it comes back to whoever played last, there is no need for a "go" if they are stuck too: the point is theirs.
  return next === last && !openCards(s, last).length ? null : next;
}

/** Whoever's turn it is plays `card`, which has been checked. */
export function playCard(s: State, card: Card, table: Table): State {
  const who = s.turn;
  s.hands[who] = without(s.hands[who], [card]);
  s.pile.push({ seat: who, card });
  const count = countNow(s);
  const reasons = playReasons(s.pile.map((p) => p.card));
  const next = nextUp(s);
  // Exactly 31 already pays two, and the point for the last card is in that.
  if (!next && count < MOST) reasons.push({ kind: allPlayed(s) ? "last" : "go", cards: [card], points: 1 });
  award(s, who, reasons, "play");
  const points = pointsIn(reasons);
  const tail = reasons.length ? `: ${reasonsText(reasons)}.` : `. The count is ${count}.`;
  tell(s, `${by(who)} plays ${aCard(card)}${tail}`, { sound: points > 2 ? "good" : points ? "chips" : "card", who });
  if (winnerOf(s)) return win(s, table);
  return next ? ask(s, next, table) : sweep(s, table);
}

/** Whoever's turn it is has nothing that fits, and neither may the ones after them. All of them say so at once. */
export function sayGo(s: State, table: Table): State {
  const last = s.pile.at(-1)!.seat;
  const said: PlayerId[] = [];
  let next: PlayerId | null = s.turn;
  while (next && next !== last && !openCards(s, next).length) {
    said.push(next);
    s.gone.push(next);
    s.turn = next;
    next = nextUp(s);
  }
  const go = `${names(said)} ${said.length === 1 ? "says" : "say"} go`;
  if (next) {
    tell(s, next === last ? `${go}, so ${by(last)} plays on.` : `${go}.`, { sound: "knock", who: said[0] });
    return ask(s, next, table);
  }
  award(s, last, [{ kind: "go", cards: [], points: 1 }], "play");
  tell(s, `${go}, and ${by(last)} takes one.`, { sound: "chips", who: last });
  return winnerOf(s) ? win(s, table) : sweep(s, table);
}

function sweep(s: State, table: Table): State {
  s.phase = "sweep";
  s.turn = s.pile.at(-1)!.seat;
  s.beat++;
  table.timer(SWEEP_SECONDS);
  return s;
}

/** The count begins again with the player after the last card, or everything has been played. */
export function nextCount(s: State, table: Table): State {
  const next = nextWho(s.order, s.turn, (id) => s.hands[id].length > 0);
  s.before.push(...s.pile);
  s.pile = [];
  s.gone = [];
  return next ? ask(s, next, table) : show(s, 0, "", table);
}

/* ------------------------------------------------------------------ */
/* Counting the hands                                                  */
/* ------------------------------------------------------------------ */

/** "{p1}'s hand", "{p1}'s crib" */
export const whose = (turn: Turn): string => `${by(turn.who)}'s ${turn.what}`;

/** What a hand came to, said once it has been counted. No hand can be worth nineteen, so that is what a bad one is called. */
export function worthLine(turn: Turn, points: number): string {
  const what = turn.what === "crib" ? "The crib" : by(turn.who);
  if (!points) return `${what} has nothing. Players call that a nineteen.`;
  if (points === 29) return `${what} has twenty-nine, the best hand there is!`;
  return turn.what === "crib" ? `The crib gives ${by(turn.who)} ${inWords(points)}.` : `${by(turn.who)} has ${inWords(points)}.`;
}

/**
 * Puts a hand on show. Its points aren't given before it has been counted
 * aloud, or the scores at the top of every phone would say it first. `said` is
 * what the hand before it came to, for whoever was looking away.
 */
function show(s: State, no: number, said: string, table: Table): State {
  const turn = counting(s)[no];
  s.shown = no;
  s.phase = "show";
  s.beat++;
  const now = turn.what === "crib" ? `Now the crib, for ${by(turn.who)}.` : no === 0 ? `${by(turn.who)} counts first.` : `Now ${by(turn.who)} counts.`;
  tell(s, `${said} ${now}`.trim(), { sound: "reveal", who: turn.who });
  table.timer(showSeconds(reasonsOf(s, turn).length));
  return s;
}

/** The hand on show has been counted: its points are given, and that may be the end of it all. */
export function counted(s: State, table: Table): State {
  const turn = counting(s)[s.shown];
  const reasons = reasonsOf(s, turn);
  const said = worthLine(turn, pointsIn(reasons));
  award(s, turn.who, reasons, turn.what);
  if (winnerOf(s)) {
    tell(s, said, { sound: "good", who: turn.who });
    return win(s, table);
  }
  return s.shown + 1 < counting(s).length ? show(s, s.shown + 1, said, table) : score(s, said, table);
}

export const madeIn = (s: State, who: PlayerId): number => s.tally[who].play + s.tally[who].hand + s.tally[who].crib;

/** "{p1} leads with 34, five ahead of {p2}." */
export function standingLine(s: State): string {
  const sorted = [...s.order].sort((a, b) => s.scores[b] - s.scores[a]);
  const best = s.scores[sorted[0]];
  const first = sorted.filter((id) => s.scores[id] === best);
  if (first.length > 1) return `${names(first)} are level at ${best}.`;
  return `${by(sorted[0])} leads with ${best}, ${best - s.scores[sorted[1]]} ahead of ${by(sorted[1])}.`;
}

function score(s: State, said: string, table: Table): State {
  s.phase = "score";
  s.beat++;
  tell(s, said, { sound: "good" });
  table.timer(SCORE_SECONDS);
  return s;
}

/** The scores have been read. The deal moves one seat on. */
export function nextHand(s: State, table: Table): State {
  s.handNo++;
  s.dealer = nextSeat(s.order, s.dealer);
  return deal(s, table);
}

export function finish(s: State): State {
  s.phase = "over";
  s.beat++;
  return s;
}
