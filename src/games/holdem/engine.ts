/**
 * Hold'em: a hand from the deal to the pot.
 *
 * Everything that changes the state is here. The questions about chips are in
 * betting.ts, who wins is in showdown.ts, what a screen may see is in view.ts.
 */

import { cardName, dealSome, pack, shuffled } from "@/cards/cards";
import { nextSeat } from "@/cards/tricks";
import { by, nextWho, tell, turnClock } from "@/games/_shared/play";
import type { PlayerId, Table } from "@/hub/contract";
import {
  bettors,
  blindsAt,
  contenders,
  LOAN,
  MAX_LOANS,
  mustAct,
  owes,
  playing,
  START_CHIPS,
  uncalled,
  type Deed,
  type State,
} from "./betting";
import { BOARD_SIZE, chancesOf } from "./odds";
import { chips, lastOneIn, names, showdown, type HandResult } from "./showdown";

/** The Loan Shark pays a visit. */
const SHARK_SECONDS = 4.5;
/** Two cards go round and the blinds are put in. */
const DEAL_SECONDS = 2;
/** After the last bet of a round, before the chips are swept into the middle. */
const CLOSE_SECONDS = 1.4;
/** Everybody is all in: the hands go face up. */
const FACE_UP_SECONDS = 4;
/** And then the rest of the cards, one street at a time. */
const RUNOUT_SECONDS = 3.2;
/** Everybody folded. There is nothing to look at but the chips. */
const WON_SECONDS = 3.5;
/** The hands are compared. */
const SHOWDOWN_SECONDS = 9;

/** Without a TV: everybody's chips, less what they borrowed, before the hub says who has won. The hub doubles it and lets people carry on. */
const COUNT_SECONDS = 8;

/** A bet or raise of this part of somebody's chips is one that the others remember. */
const BIG_BET = 1 / 3;

const none = (ids: readonly PlayerId[]): Record<PlayerId, number> => Object.fromEntries(ids.map((id) => [id, 0]));

/* ------------------------------------------------------------------ */
/* Dealing                                                             */
/* ------------------------------------------------------------------ */

export function newMatch(order: PlayerId[], dealer: PlayerId, hands: number, table: Table): State {
  const s: State = {
    phase: "deal",
    order,
    hands,
    handNo: 1,
    beat: 0,
    dealer,
    smallBlind: dealer,
    bigBlind: dealer,
    deck: [],
    board: [],
    cards: {},
    open: [],
    folded: [],
    out: {},
    chips: Object.fromEntries(order.map((id) => [id, START_CHIPS])),
    loans: none(order),
    allIns: none(order),
    bigBets: none(order),
    bets: {},
    paid: {},
    high: 0,
    raiseBy: 0,
    acted: [],
    did: {},
    turn: dealer,
    chances: null,
    slimmest: {},
    shark: null,
    result: null,
    biggest: null,
    news: [],
  };
  return deal(s, table);
}

/** Moves chips from the pile of `id` to the bet in front of them. */
function pay(s: State, id: PlayerId, amount: number): void {
  s.chips[id] -= amount;
  s.bets[id] += amount;
  s.paid[id] += amount;
}

/** Gathers all cards and bets, so that nothing of the last hand is left lying around. */
function clearTable(s: State): void {
  s.deck = pack();
  s.board = [];
  s.cards = {};
  s.open = [];
  s.folded = [];
  s.bets = {};
  s.paid = {};
  s.did = {};
  s.acted = [];
  s.high = 0;
  s.chances = null;
  s.slimmest = {};
  s.shark = null;
  s.result = null;
}

function deal(s: State, table: Table): State {
  clearTable(s);
  const seats = playing(s);
  const { hands, stock } = dealSome(shuffled(s.deck, table.rng), seats.length, 2);
  s.deck = stock;
  s.cards = Object.fromEntries(seats.map((id, i) => [id, hands[i]]));
  s.bets = none(seats);
  s.paid = none(seats);
  s.phase = "deal";
  s.beat++;
  postBlinds(s, seats);
  table.timer(DEAL_SECONDS);
  return s;
}

function postBlinds(s: State, seats: readonly PlayerId[]): void {
  // With two players the dealer puts in the small blind, and so speaks first before the flop and last after it.
  s.smallBlind = seats.length === 2 ? s.dealer : nextSeat(seats, s.dealer);
  s.bigBlind = nextSeat(seats, s.smallBlind);
  const { small, big } = blindsAt(s.hands, s.handNo);
  pay(s, s.smallBlind, Math.min(small, s.chips[s.smallBlind]));
  pay(s, s.bigBlind, Math.min(big, s.chips[s.bigBlind]));
  s.did[s.smallBlind] = { what: "small", text: s.chips[s.smallBlind] ? "Small blind" : "All in" };
  s.did[s.bigBlind] = { what: "big", text: s.chips[s.bigBlind] ? "Big blind" : "All in" };
  // The full blind is the price, also if the player couldn't pay all of it.
  s.high = big;
  s.raiseBy = big;
  tellBlinds(s, big);
}

function tellBlinds(s: State, big: number): void {
  const last = s.handNo === s.hands ? "Last hand. " : "";
  const up = s.handNo > 1 && blindsAt(s.hands, s.handNo - 1).big < big;
  const both = `${by(s.smallBlind)} and ${by(s.bigBlind)}`;
  // What they have really put in, which is less than the blind if they had less.
  const amounts = `${chips(s.bets[s.smallBlind])} and ${chips(s.bets[s.bigBlind])}`;
  const line = up ? `The blinds go up. ${both} put in ${amounts}.` : `${both} put in the blinds, ${amounts}.`;
  const empty = [s.smallBlind, s.bigBlind].filter((id) => s.chips[id] === 0);
  const all = empty.length ? ` That is everything ${names(empty)} had left.` : "";
  tell(s, last + line + all, { sound: "shuffle", who: s.dealer });
}

/** The deal has been watched. The player after the big blind speaks first. */
export const openBetting = (s: State, table: Table): State => askNext(s, s.bigBlind, table);

/* ------------------------------------------------------------------ */
/* Betting                                                             */
/* ------------------------------------------------------------------ */

/** Turns to the next player who has something to decide. If there is nobody, the round of betting is over. */
function askNext(s: State, after: PlayerId, table: Table): State {
  const who = nextWho(s.order, after, (id) => mustAct(s, id));
  if (!who) return close(s, table);
  s.phase = "bet";
  s.turn = who;
  s.beat++;
  turnClock(table);
  return s;
}

/** Whoever's turn it is has done something, and it goes on from there. */
function acted(s: State, deed: Deed, table: Table): State {
  s.did[s.turn] = deed;
  if (!s.acted.includes(s.turn)) s.acted.push(s.turn);
  return contenders(s).length === 1 ? finish(s, table) : askNext(s, s.turn, table);
}

/* The moves of whoever's turn it is. They have been checked in rules.ts. `late` is for somebody who ran out of time. */

export function fold(s: State, table: Table, late = false): State {
  tell(s, `${by(s.turn)} ${late ? "takes too long and " : ""}folds.`, { sound: "card", who: s.turn });
  s.folded.push(s.turn);
  return acted(s, { what: "fold", text: "Fold" }, table);
}

export function check(s: State, table: Table, late = false): State {
  tell(s, `${by(s.turn)} ${late ? "takes too long and " : ""}checks.`, { sound: "knock", who: s.turn });
  return acted(s, { what: "check", text: "Check" }, table);
}

export function call(s: State, table: Table): State {
  const amount = Math.min(owes(s, s.turn), s.chips[s.turn]);
  pay(s, s.turn, amount);
  const allIn = s.chips[s.turn] === 0;
  tell(s, `${by(s.turn)} calls ${allIn ? "with everything they have, " : ""}${chips(amount)}.`, { sound: "chips", who: s.turn });
  return acted(s, allIn ? { what: "allin", text: "All in" } : { what: "call", text: `Call ${chips(amount)}` }, table);
}

/** Bets or raises, so that `to` lies in front of them. */
export function raiseTo(s: State, to: number, table: Table): State {
  const word = s.high ? "raise" : "bet";
  const added = to - s.bets[s.turn];
  if (added >= s.chips[s.turn] * BIG_BET) s.bigBets[s.turn]++;
  pay(s, s.turn, added);
  // An all-in for less than a full raise has to be matched, but it doesn't change what a raise is.
  s.raiseBy = Math.max(s.raiseBy, to - s.high);
  s.high = to;
  const amount = chips(to);
  if (s.chips[s.turn] === 0) {
    s.allIns[s.turn]++;
    tell(s, `${by(s.turn)} goes all in with ${amount}.`, { sound: "big", who: s.turn });
    return acted(s, { what: "allin", text: "All in" }, table);
  }
  tell(s, word === "bet" ? `${by(s.turn)} bets ${amount}.` : `${by(s.turn)} raises to ${amount}.`, { sound: "chips", who: s.turn });
  return acted(s, { what: word, text: word === "bet" ? `Bet ${amount}` : `Raise to ${amount}` }, table);
}

/* ------------------------------------------------------------------ */
/* From one street to the next                                         */
/* ------------------------------------------------------------------ */

/** Gives back the part of a bet that nobody matched. */
function takeBack(s: State): { id: PlayerId; amount: number } | null {
  const back = uncalled(s);
  if (back) pay(s, back.id, -back.amount);
  return back;
}

/** Everybody has answered. The bets lie there for a moment, so that the last one can be seen. */
function close(s: State, table: Table): State {
  const back = takeBack(s);
  if (back) tell(s, `Nobody matches the last ${chips(back.amount)}, so ${by(back.id)} takes it back.`, { who: back.id });
  s.phase = "close";
  s.beat++;
  table.timer(CLOSE_SECONDS);
  return s;
}

/** The bets go into the middle, and then come the next cards, or the end. */
export function sweep(s: State, table: Table): State {
  s.bets = none(Object.keys(s.bets));
  s.did = {};
  s.acted = [];
  s.high = 0;
  s.raiseBy = blindsAt(s.hands, s.handNo).big;
  if (s.board.length === BOARD_SIZE) return finish(s, table);
  if (bettors(s).length < 2) return turnUp(s, table);
  dealStreet(s);
  return askNext(s, s.dealer, table);
}

function dealStreet(s: State): void {
  const cards = Array.from({ length: s.board.length ? 1 : 3 }, () => s.deck.pop()!);
  s.board.push(...cards);
  const name = s.board.length === 3 ? "flop" : s.board.length === 4 ? "turn" : "river";
  tell(s, cards.length > 1 ? `The ${name}: ${cards.map(cardName).join(", ")}.` : `The ${name} is the ${cardName(cards[0])}.`, { sound: "card" });
}

/** At most one player has chips left to bet with, so the hands are turned up and the rest is luck. */
function turnUp(s: State, table: Table): State {
  s.open = contenders(s);
  tell(s, `No more betting. ${names(s.open)} turn their cards up.`, { sound: "big" });
  return pause(s, FACE_UP_SECONDS, table);
}

export function runOut(s: State, table: Table): State {
  if (s.board.length === BOARD_SIZE) return finish(s, table);
  dealStreet(s);
  return pause(s, RUNOUT_SECONDS, table);
}

function pause(s: State, seconds: number, table: Table): State {
  s.phase = "runout";
  s.beat++;
  const chances = chancesOf(Object.fromEntries(s.open.map((id) => [id, s.cards[id]])), s.board, table.rng);
  s.slimmest = Object.fromEntries(s.open.map((id) => [id, Math.min(chances[id], s.slimmest[id] ?? 100)]));
  s.chances = chances;
  table.timer(seconds);
  return s;
}

/* ------------------------------------------------------------------ */
/* The end of a hand                                                   */
/* ------------------------------------------------------------------ */

/** One player is left, or all five cards are out: the pot changes hands. */
function finish(s: State, table: Table): State {
  const alone = contenders(s).length === 1;
  const back = takeBack(s)?.amount ?? 0;
  if (!alone) s.open = contenders(s);
  const result = alone ? lastOneIn(s, back) : showdown(s);
  settle(s, result);
  s.phase = alone ? "won" : "showdown";
  s.beat++;
  tell(s, result.line, { sound: alone ? "chips" : "reveal" });
  table.timer(alone ? WON_SECONDS : SHOWDOWN_SECONDS);
  return s;
}

function settle(s: State, result: HandResult): void {
  for (const pot of result.pots) for (const [id, amount] of Object.entries(pot.won)) s.chips[id] += amount;
  s.result = result;
  s.bets = none(Object.keys(s.bets));
  s.paid = none(Object.keys(s.paid));
  s.high = 0;
  s.chances = null;
  const amount = result.pots.reduce((sum, pot) => sum + pot.amount, 0);
  if (amount <= (s.biggest?.amount ?? 0)) return;
  const winners = s.order.filter((id) => result.pots.some((pot) => pot.won[id]));
  const hands = new Set(result.pots.map((pot) => pot.hand));
  s.biggest = { handNo: s.handNo, amount, winners, hand: hands.size === 1 ? result.pots[0].hand : null };
}

/** The pot has been watched. Whoever has nothing left sees the Loan Shark first, then the cards go round again. */
export function nextHand(s: State, table: Table): State {
  if (s.handNo === s.hands) return finished(s, "That was the last hand.", table);
  const broke = playing(s).filter((id) => s.chips[id] === 0);
  if (!broke.length) return dealAgain(s, table);

  const lent = broke.filter((id) => s.loans[id] < MAX_LOANS);
  const out = broke.filter((id) => !lent.includes(id));
  for (const id of lent) {
    s.loans[id]++;
    s.chips[id] += LOAN;
  }
  for (const id of out) s.out[id] = s.handNo;
  if (out.length) tell(s, `${names(out)} ${out.length === 1 ? "is" : "are"} out of chips, and the Loan Shark is out of patience.`, { sound: "bad", who: out[0] });
  if (playing(s).length === 1) return finished(s, `${by(playing(s)[0])} has everything.`, table);

  clearTable(s);
  s.shark = { lent, out };
  if (lent.length) tellLoan(s, lent);
  s.phase = "shark";
  s.beat++;
  table.timer(SHARK_SECONDS);
  return s;
}

function tellLoan(s: State, lent: readonly PlayerId[]): void {
  const again = lent.every((id) => s.loans[id] === MAX_LOANS);
  const each = lent.length > 1 ? " each" : "";
  const line = again
    ? `The Loan Shark lends ${names(lent)} another ${LOAN}${each}, and that is the last of it.`
    : `${names(lent)} ${lent.length === 1 ? "is" : "are"} out of chips. The Loan Shark is happy to help, with ${LOAN}${each}.`;
  tell(s, line, { sound: "bad", who: lent[0] });
}

/** The deal moves on to the next player who is still in the match. */
export function dealAgain(s: State, table: Table): State {
  s.handNo++;
  s.dealer = nextWho(s.order, s.dealer, (id) => !(id in s.out))!;
  return deal(s, table);
}

/** The match is decided. A TV keeps the final count up, but phones alone switch to the hub's ending at once, so there it gets a step of its own. */
function finished(s: State, line: string, table: Table): State {
  tell(s, line, { sound: "win" });
  if (!table.pocket) return over(s);
  s.phase = "count";
  s.beat++;
  table.timer(COUNT_SECONDS);
  return s;
}

export function over(s: State): State {
  s.phase = "over";
  s.beat++;
  return s;
}
