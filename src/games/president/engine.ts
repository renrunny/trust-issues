/**
 * President: the hand as it is dealt, swapped, played and scored.
 *
 * Everything that changes the state is here. What a screen may see of it is in
 * view.ts, and what a computer player makes of that in bot.ts.
 */

import { byRank, dealAll, pack, rankOf, shuffled, without, type Card } from "@/cards/cards";
import { fromSeat, nextSeat } from "@/cards/tricks";
import { by, nextWho, some, tell, turnClock, type Talk } from "@/games/_shared/play";
import type { PlayerId, Table } from "@/hub/contract";
import { countWord, setName, sweepsAtOnce, valueOf } from "./sets";

/** The whole pack goes round. */
export const DEAL_SECONDS = 2;
/** The cards that came back in the swap are looked at. */
export const SWAPPED_SECONDS = 3;
/** Somebody who can't beat the pile passes by themselves. */
export const PASS_SECONDS = 0.9;
/** The same for the next ones in a row, so that a round of passes doesn't drag. */
export const PASS_ON_SECONDS = 0.5;
/** A last card that has to be led plays itself. */
export const FORCED_SECONDS = 1.2;
/** Somebody is out first: the TV crowns the new President, and that wants to be read. */
export const OUT_SECONDS = 3.4;
/** Somebody else is out: time for a cheer and a title. */
export const NEXT_OUT_SECONDS = 2.4;
/** The finished pile stays on the table before it is swept up. */
export const SWEEP_SECONDS = 1.6;
/** Twos sweep as soon as they are played, so nobody has seen them yet. */
export const TWOS_SECONDS = 2.2;
/** The hand is added up. */
export const SCORE_SECONDS = 7;

/** Whoever holds it leads the first hand of the match. */
export const FIRST_CARD: Card = "3C";

export type Title = "President" | "Vice President" | "Citizen" | "Vice Sweeper" | "Sweeper";

/** Cards of one rank that somebody put down together. */
export interface Laid {
  seat: PlayerId;
  cards: Card[];
}

/** Two players who trade cards before a hand: best cards up, any cards back. */
export interface Swap {
  /** Came last or last but one, and gives up their best. */
  from: PlayerId;
  /** Came first or second, and chooses what to give back. */
  to: PlayerId;
  /** How many cards go each way. */
  count: number;
  /** The best cards of `from`, which `to` has been given. Secret, except to these two. */
  up: Card[];
  /** What `to` chose to give back, or null while they think. In their own hand until everybody has chosen. */
  back: Card[] | null;
}

/** One finished hand, as it is written on the score sheet. */
export interface HandRecord {
  /** Everybody, from the President down to the Sweeper. */
  ranking: PlayerId[];
  /** How many cards the last player was left holding. */
  left: number;
  points: Record<PlayerId, number>;
}

export interface State extends Talk {
  phase: "deal" | "swap" | "swapped" | "play" | "out" | "sweep" | "score" | "over";
  /** Everybody, in seat order. */
  order: PlayerId[];
  /** How many hands the match lasts. */
  length: number;
  /** The hand being played, from 1. */
  handNo: number;
  /** Counts every new moment, so that no two of them share a step(). */
  beat: number;
  dealer: PlayerId;
  /** Whose turn it is. While somebody is going out: them. While a pile is swept: who leads the next one. */
  turn: PlayerId;
  /** Secret, each to its owner. */
  hands: Record<PlayerId, Card[]>;
  /** The swaps before this hand. Empty in the first one. */
  swaps: Swap[];
  /** Put down since the last sweep, the newest on top. */
  pile: Laid[];
  /** Swept away earlier in this hand. Everybody saw them. */
  gone: Card[];
  /** Who has passed since cards were last put down. */
  passed: PlayerId[];
  /** Who has got rid of all their cards in this hand, in that order. */
  out: PlayerId[];
  /** Every finished hand of the match. */
  sheet: HandRecord[];
}

/* ------------------------------------------------------------------ */
/* Questions about the hand                                            */
/* ------------------------------------------------------------------ */

/** What a place in a hand is called, at a table for `players`. */
export function titleFor(place: number, players: number): Title {
  if (place === 1) return "President";
  if (place === players) return "Sweeper";
  if (players <= 3) return "Citizen";
  if (place === 2) return "Vice President";
  return place === players - 1 ? "Vice Sweeper" : "Citizen";
}

/** What somebody was called after the hand before this one. Null in the first hand. */
export function titleBefore(s: State, id: PlayerId): Title | null {
  const ranking = (s.phase === "score" || s.phase === "over" ? s.sheet.at(-2) : s.sheet.at(-1))?.ranking;
  return ranking ? titleFor(ranking.indexOf(id) + 1, s.order.length) : null;
}

/** Who still holds cards, in seat order. */
export const stillIn = (s: State): PlayerId[] => s.order.filter((id) => s.hands[id].length > 0);

/** The next player round the table who still holds cards. */
const nextIn = (s: State, from: PlayerId): PlayerId => nextWho(s.order, from, (id) => s.hands[id].length > 0)!;

/** The cards to beat. Null when the pile is empty and anything goes. */
export const topOf = (s: State): Card[] | null => s.pile.at(-1)?.cards ?? null;

/** The cards in `hand` that can take part in beating `top`: high enough, and enough of them. */
export function cardsThatBeat(hand: readonly Card[], top: readonly Card[]): Card[] {
  const enough = (c: Card) => hand.filter((x) => rankOf(x) === rankOf(c)).length >= top.length;
  return hand.filter((c) => valueOf(c) > valueOf(top[0]) && enough(c));
}

/**
 * A turn with nothing to decide, which plays itself. "pass": nothing in the
 * hand beats the pile. "lead": one card left, and it has to be led.
 *
 * The first is a secret until it has happened, and after that it looks like
 * any other pass. The second is no secret: everybody can count to one.
 */
export function autoMove(s: State): "pass" | "lead" | null {
  if (s.phase !== "play") return null;
  const hand = s.hands[s.turn];
  const top = topOf(s);
  if (top) return cardsThatBeat(hand, top).length ? null : "pass";
  return hand.length === 1 ? "lead" : null;
}

/** The pile is finished, and goes away as soon as everybody has had a look. */
export function isSweeping(s: State): boolean {
  if (s.phase === "sweep") return true;
  return s.phase === "out" && (stillIn(s).length === 1 || sweepsAtOnce(topOf(s)!));
}

export function scoresOf(s: State): Record<PlayerId, number> {
  return Object.fromEntries(s.order.map((id) => [id, s.sheet.reduce((sum, hand) => sum + hand.points[id], 0)]));
}

/** One point for every player you beat. */
export const pointsFor = (place: number, players: number): number => players - place;

/** Who has to trade with whom after a hand that ended like this. */
export function swapsAfter(ranking: readonly PlayerId[]): Pick<Swap, "from" | "to" | "count">[] {
  const last = ranking.length - 1;
  if (ranking.length <= 3) return [{ from: ranking[last], to: ranking[0], count: 1 }];
  return [
    { from: ranking[last], to: ranking[0], count: 2 },
    { from: ranking[last - 1], to: ranking[1], count: 1 },
  ];
}

/* ------------------------------------------------------------------ */
/* Dealing                                                             */
/* ------------------------------------------------------------------ */

export function newMatch(order: PlayerId[], dealer: PlayerId, length: number, table: Table): State {
  const s: State = {
    phase: "deal",
    order,
    length,
    handNo: 1,
    beat: 0,
    dealer,
    turn: dealer,
    hands: {},
    swaps: [],
    pile: [],
    gone: [],
    passed: [],
    out: [],
    sheet: [],
    news: [],
  };
  return deal(s, table);
}

function deal(s: State, table: Table): State {
  const piles = dealAll(shuffled(pack(), table.rng), s.order.length);
  // The first card goes to the dealer's left. Where the pack doesn't divide evenly, the dealer is among those with one card less.
  const round = fromSeat(s.order, nextSeat(s.order, s.dealer));
  s.hands = Object.fromEntries(s.order.map((id) => [id, piles[round.indexOf(id)]]));
  s.swaps = [];
  s.pile = [];
  s.gone = [];
  s.passed = [];
  s.out = [];
  s.phase = "deal";
  s.beat++;
  const line = s.handNo === 1 ? `${by(s.dealer)} deals out the whole pack.` : `${by(s.dealer)} has the broom, and deals.`;
  tell(s, line, { sound: "shuffle", who: s.dealer });
  table.timer(DEAL_SECONDS);
  return s;
}

/** The deal has been watched. The first hand starts at once; after that the swaps come first. */
export function afterDeal(s: State, table: Table): State {
  if (s.handNo > 1) return openSwaps(s, table);
  const first = s.order.find((id) => s.hands[id].includes(FIRST_CARD))!;
  tell(s, `${by(first)} has the three of clubs, and leads.`, { who: first });
  return ask(s, first, table);
}

/* ------------------------------------------------------------------ */
/* Swapping                                                            */
/* ------------------------------------------------------------------ */

/** The highest cards of a hand. Which of two equal ones goes makes no difference, because suits don't count. */
export const bestOf = (hand: readonly Card[], count: number): Card[] => byRank(hand, valueOf).slice(-count);

/** The best cards go up by themselves, because there is nothing to choose about them. */
function openSwaps(s: State, table: Table): State {
  s.swaps = swapsAfter(s.sheet.at(-1)!.ranking).map((swap) => ({ ...swap, up: bestOf(s.hands[swap.from], swap.count), back: null }));
  for (const { from, to, count, up } of s.swaps) {
    s.hands[from] = without(s.hands[from], up);
    s.hands[to] = [...s.hands[to], ...up];
    const what = count === 1 ? "best card" : `${countWord(count)} best cards`;
    tell(s, `${by(from)} hands their ${what} to ${by(to)}.`, { sound: "card", who: from });
  }
  s.phase = "swap";
  s.beat++;
  turnClock(table);
  return s;
}

/** `me` has chosen what to give back, which has been checked. The cards move once everybody has chosen. */
export function giveBack(s: State, me: PlayerId, cards: Card[], table: Table): State {
  s.swaps.find((x) => x.to === me)!.back = cards;
  if (s.swaps.some((x) => !x.back)) return s;

  for (const { from, to, back } of s.swaps) {
    s.hands[to] = without(s.hands[to], back!);
    s.hands[from] = [...s.hands[from], ...back!];
  }
  s.phase = "swapped";
  s.turn = s.sheet.at(-1)!.ranking.at(-1)!;
  s.beat++;
  tell(s, `${s.swaps.length === 1 ? "The swap is" : "The swaps are"} done. ${by(s.turn)} leads.`, { sound: "card", who: s.turn });
  table.timer(SWAPPED_SECONDS);
  return s;
}

/** The new cards have been looked at. */
export const afterSwap = (s: State, table: Table): State => ask(s, s.turn, table);

/* ------------------------------------------------------------------ */
/* Playing                                                             */
/* ------------------------------------------------------------------ */

/** Turns to a player, and gives them a clock if there is one. */
function ask(s: State, who: PlayerId, table: Table): State {
  s.phase = "play";
  s.turn = who;
  s.beat++;
  const auto = autoMove(s);
  if (auto === "pass") table.timer(s.passed.length ? PASS_ON_SECONDS : PASS_SECONDS);
  else if (auto === "lead") table.timer(FORCED_SECONDS);
  else turnClock(table);
  return s;
}

function playLine(s: State, cards: Card[]): string {
  const who = by(s.turn);
  const name = setName(rankOf(cards[0]), cards.length);
  if (s.hands[s.turn].length === cards.length) return `${who} plays the last of their cards: ${name}.`;
  if (sweepsAtOnce(cards)) return `${who} plays ${name}, and that sweeps the pile.`;
  return s.pile.length ? `${who} plays ${name}.` : `${who} leads ${name}.`;
}

/** Whoever's turn it is puts down `cards`, which have been checked. */
export function playCards(s: State, cards: Card[], table: Table): State {
  const who = s.turn;
  tell(s, playLine(s, cards), { sound: "card", who });
  s.hands[who] = without(s.hands[who], cards);
  s.pile.push({ seat: who, cards });
  s.passed = [];
  if (!s.hands[who].length) return goOut(s, who, table);
  return sweepsAtOnce(cards) ? sweep(s, table) : ask(s, nextIn(s, who), table);
}

/** Whoever's turn it is lets this one go. Once everybody else has, the pile belongs to the last to play. */
export function pass(s: State, table: Table): State {
  const who = s.turn;
  // The same words whether they had to or chose to: the difference is nobody's business.
  tell(s, `${by(who)} passes.`, { sound: "knock", who });
  s.passed.push(who);
  const last = s.pile.at(-1)!.seat;
  const toAsk = stillIn(s).filter((id) => id !== last && !s.passed.includes(id));
  if (toAsk.length) return ask(s, nextIn(s, who), table);

  tellLeader(s, "Nobody beats that.");
  return sweep(s, table);
}

/** Who leads once this pile is gone: the last to play or, if they have no cards left, the next one who does. */
export function leaderAfter(s: State): PlayerId {
  const last = s.pile.at(-1)!.seat;
  return s.hands[last].length ? last : nextIn(s, last);
}

/** Says who gets the lead, and why it isn't the last to play if they have gone out. */
function tellLeader(s: State, what: string): void {
  const last = s.pile.at(-1)!.seat;
  const leader = leaderAfter(s);
  const line = leader === last ? `${by(leader)} leads.` : `${by(last)} is out, so ${by(leader)} leads.`;
  tell(s, `${what} ${line}`, { sound: "shuffle", who: leader });
}

function sweep(s: State, table: Table): State {
  s.phase = "sweep";
  s.turn = leaderAfter(s);
  s.beat++;
  table.timer(sweepsAtOnce(topOf(s)!) ? TWOS_SECONDS : SWEEP_SECONDS);
  return s;
}

/** The pile has been looked at and goes away. */
export function afterSweep(s: State, table: Table): State {
  const leader = leaderAfter(s);
  clearPile(s);
  return ask(s, leader, table);
}

function clearPile(s: State): void {
  s.gone.push(...s.pile.flatMap((x) => x.cards));
  s.pile = [];
  s.passed = [];
}

/* ------------------------------------------------------------------ */
/* Going out and adding up                                             */
/* ------------------------------------------------------------------ */

function outLine(s: State, who: PlayerId): string {
  const title = titleFor(s.out.length, s.order.length);
  const before = titleBefore(s, who);
  const name = by(who);
  switch (title) {
    case "President":
      if (before === "President") return `${name} is out first again, and stays President.`;
      if (before === "Sweeper") return `${name} is out first, and goes from Sweeper to President.`;
      return `${name} is out first, and becomes President.`;
    case "Vice Sweeper":
      return `${name} is out just in time: Vice Sweeper.`;
    default:
      return `${name} is out: ${title}.`;
  }
}

function goOut(s: State, who: PlayerId, table: Table): State {
  s.out.push(who);
  tell(s, outLine(s, who), { sound: s.out.length === 1 ? "big" : "good", who });
  s.phase = "out";
  s.beat++;
  table.timer(s.out.length === 1 ? OUT_SECONDS : NEXT_OUT_SECONDS);
  return s;
}

/** The new title has been cheered. */
export function afterOut(s: State, table: Table): State {
  if (stillIn(s).length === 1) return score(s, table);
  if (!isSweeping(s)) return ask(s, nextIn(s, s.turn), table);
  tellLeader(s, "Twos sweep the pile.");
  return afterSweep(s, table);
}

/** The last player gets the broom, and it is a better story if they were somebody before. */
function broomLine(s: State, last: PlayerId): string {
  const left = `${by(last)} is left with ${some(s.hands[last].length, "card")}`;
  switch (titleBefore(s, last)) {
    case "President":
      return `${left}, and goes from President to Sweeper.`;
    case "Sweeper":
      return `${left}, and keeps the broom.`;
    default:
      return `${left} and the broom.`;
  }
}

function score(s: State, table: Table): State {
  const last = stillIn(s)[0];
  const left = s.hands[last].length;
  const line = broomLine(s, last);
  const ranking = [...s.out, last];
  clearPile(s);
  s.out = ranking;
  s.sheet.push({ ranking, left, points: Object.fromEntries(s.order.map((id) => [id, pointsFor(ranking.indexOf(id) + 1, ranking.length)])) });
  s.phase = "score";
  s.beat++;
  tell(s, line, { sound: "bad", who: last });
  table.timer(SCORE_SECONDS);
  return s;
}

/** The scores have been read. The Sweeper deals the next hand, or the match is over. */
export function nextHand(s: State, table: Table): State {
  if (s.handNo === s.length) {
    s.phase = "over";
    s.beat++;
    tell(s, "That was the last hand.", { sound: "win" });
    return s;
  }
  s.handNo++;
  s.dealer = s.sheet.at(-1)!.ranking.at(-1)!;
  s.turn = s.dealer;
  return deal(s, table);
}
