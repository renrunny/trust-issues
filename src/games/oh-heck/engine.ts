/**
 * Oh Heck: the hand as it is dealt, bid, played and scored.
 *
 * Everything that changes the state is here. Which moves are allowed is in
 * rules.ts, what a finished hand is worth in scoring.ts, what a screen may see
 * of it all in view.ts, and what a computer player makes of that in bot.ts.
 */

import { cardName, dealSome, pack, shuffled, suitOf, without, SUIT_NAMES, type Card, type Suit } from "@/cards/cards";
import { follow, ledSuit, nextSeat, winning, type Play } from "@/cards/tricks";
import { by, some, tell, turnClock, type Talk } from "@/games/_shared/play";
import type { PlayerId, Table } from "@/hub/contract";
import { betsLine, rightIn, scored, scoreLine, type HandRecord } from "./scoring";

/** The cards go round and trumps are turned up. */
const DEAL_SECONDS = 2;
/** Bids at once: everybody's number is turned over. */
const REVEAL_SECONDS = 3;
/** Bids in turn: time to hear the last one, and to see what it comes to. */
const READY_SECONDS = 2;
/** A move with nothing to decide, before it plays itself. */
const FORCED_SECONDS = 1.2;
/** A finished trick stays on the table. */
const TRICK_SECONDS = 2.2;
/** Without a TV people look up from their phones more. */
const POCKET_TRICK_SECONDS = 2.8;
/** The hand is added up. */
const SCORE_SECONDS = 7;

/** One trick that has been swept up. */
export interface Trick {
  /** In the order the cards were played. */
  plays: Play[];
  winner: PlayerId;
}

export interface State extends Talk {
  phase: "deal" | "bid" | "reveal" | "ready" | "grudge" | "play" | "trick" | "score" | "over";
  /** Everybody, in seat order. */
  order: PlayerId[];
  /** Everybody bids at the same time, in secret. If not, they bid in turn and the dealer goes last. */
  atOnce: boolean;
  /** Everybody may bet on a rival to miss. */
  betting: boolean;
  /** Cards each, for every hand of the match. */
  sizes: number[];
  /** The hand being played, from 1. */
  handNo: number;
  /** Counts every new moment, so that no two of them share a step(). */
  beat: number;
  dealer: PlayerId;
  /** Whose turn it is to bid or to play. While everybody answers at once, and after that: who will lead. After a trick: who took it. */
  turn: PlayerId;
  /** Turned up after the deal. Its suit is trumps, and it is in nobody's hand. */
  upcard: Card;
  /** Not dealt this hand. Nobody ever sees these. */
  stock: Card[];
  /** Secret, each to its owner. */
  hands: Record<PlayerId, Card[]>;
  /** Only those who have bid are in here. With bids at once they are secret until everybody has. */
  bids: Record<PlayerId, number>;
  /** Whom somebody bets on to miss, or null for nobody. Only those who have decided are in here. Secret until the hand is added up. */
  grudges: Record<PlayerId, PlayerId | null>;
  taken: Record<PlayerId, number>;
  /** On the table now. */
  trick: Play[];
  /** Swept up earlier in this hand. */
  tricks: Trick[];
  /** Every finished hand of the match. */
  sheet: HandRecord[];
}

/* ------------------------------------------------------------------ */
/* Questions about the hand                                            */
/* ------------------------------------------------------------------ */

/** Cards each, for every hand of the match. One pack has seven for everybody and a card to turn up, but not with eight at the table. */
export function sizesFor(length: unknown, players = 4): number[] {
  const most = Math.min(7, Math.floor(51 / players));
  const down = (from: number) => Array.from({ length: from }, (_, i) => from - i);
  if (length === "quick") return down(5);
  if (length === "both") return [...down(most).reverse(), ...down(most - 1)];
  return down(most);
}

export const sizeOf = (s: State): number => s.sizes[s.handNo - 1];

export const trumpsOf = (s: State): Suit => suitOf(s.upcard);

/** Who leads the first trick, and speaks first if the bids go round: the player after the dealer. */
export const leaderOf = (s: State): PlayerId => nextSeat(s.order, s.dealer);

const add = (numbers: Record<PlayerId, number>): number => Object.values(numbers).reduce((sum, n) => sum + n, 0);

/** The game is waiting for one player, whose turn it is. */
export const asksOne = (s: State): boolean => (s.phase === "bid" && !s.atOnce) || s.phase === "play";

/** Everybody is answering at the same time: with their number, or whom to bet on once all numbers are known. */
export const asksAll = (s: State): boolean => (s.phase === "bid" && s.atOnce) || s.phase === "grudge";

/** Who has yet to answer, while everybody is asked at the same time. */
export function undecided(s: State): PlayerId[] {
  if (!asksAll(s)) return [];
  const answers = s.phase === "bid" ? s.bids : s.grudges;
  return s.order.filter((id) => answers[id] === undefined);
}

/** How many tricks have been asked for so far. */
export const wantedOf = (s: State): number => add(s.bids);

/** How many tricks nobody has taken yet. */
export const tricksLeft = (s: State): number => sizeOf(s) - add(s.taken);

/**
 * The number the dealer may not say, because the bids would add up to the
 * number of tricks. Null while others still have to bid, and also when the
 * others have asked for more tricks than there are: then it can't add up anyway.
 */
export function forbiddenBid(s: State): number | null {
  const others = s.order.filter((id) => id !== s.dealer);
  if (others.some((id) => s.bids[id] === undefined)) return null;
  const n = sizeOf(s) - others.reduce((sum, id) => sum + s.bids[id], 0);
  return n >= 0 ? n : null;
}

/** The numbers that may be said now: by everybody, or by whoever's turn it is. */
export function openBids(s: State): number[] {
  const all = Array.from({ length: sizeOf(s) + 1 }, (_, n) => n);
  return !s.atOnce && s.turn === s.dealer ? all.filter((n) => n !== forbiddenBid(s)) : all;
}

/** The cards that whoever's turn it is may play. */
export const openCards = (s: State): Card[] => follow(s.hands[s.turn], s.trick);

/**
 * True if there is nothing to decide and everybody can see that: the last card
 * of a hand, or a dealer who has one number left to say. A player who holds a
 * single heart has no choice either, but playing it for them would tell the
 * table that it was their only one.
 */
export function isForced(s: State): boolean {
  if (s.phase === "bid") return openBids(s).length === 1;
  return s.phase === "play" && s.hands[s.turn].length === 1;
}

export function scoresOf(s: State): Record<PlayerId, number> {
  return Object.fromEntries(s.order.map((id) => [id, s.sheet.reduce((sum, hand) => sum + hand.points[id], 0)]));
}

/* ------------------------------------------------------------------ */
/* Dealing                                                             */
/* ------------------------------------------------------------------ */

export function newMatch(order: PlayerId[], dealer: PlayerId, table: Table): State {
  const { options } = table;
  const s: State = {
    phase: "deal",
    order,
    atOnce: options.bids === "together",
    betting: options.grudge === true,
    sizes: sizesFor(options.length, order.length),
    handNo: 1,
    beat: 0,
    dealer,
    turn: dealer,
    upcard: "",
    stock: [],
    hands: {},
    bids: {},
    grudges: {},
    taken: {},
    trick: [],
    tricks: [],
    sheet: [],
    news: [],
  };
  return deal(s, table);
}

function deal(s: State, table: Table): State {
  const size = sizeOf(s);
  const { hands, stock } = dealSome(shuffled(pack(), table.rng), s.order.length, size);
  s.upcard = stock.pop()!;
  s.stock = stock;
  s.hands = Object.fromEntries(s.order.map((id, i) => [id, hands[i]]));
  s.bids = {};
  s.grudges = {};
  s.taken = Object.fromEntries(s.order.map((id) => [id, 0]));
  s.trick = [];
  s.tricks = [];
  s.phase = "deal";
  s.beat++;
  const turnedUp = `The ${cardName(s.upcard)} is turned up, so ${SUIT_NAMES[trumpsOf(s)]} are trumps.`;
  tell(s, `${by(s.dealer)} deals ${some(size, "card")} each. ${turnedUp}`, { sound: "shuffle", who: s.dealer });
  table.timer(DEAL_SECONDS);
  return s;
}

/** Turns to the next player, and gives them a clock if there is one. */
function ask(s: State, phase: "bid" | "play", who: PlayerId, table: Table): State {
  s.phase = phase;
  s.turn = who;
  s.beat++;
  if (isForced(s)) table.timer(FORCED_SECONDS);
  else turnClock(table);
  return s;
}

/** Puts the same question to everybody. */
function askAll(s: State, phase: "bid" | "grudge", table: Table): State {
  s.phase = phase;
  s.turn = leaderOf(s);
  s.beat++;
  turnClock(table);
  return s;
}

/** The deal has been watched. Everybody bids, or one after the other. */
export const openBidding = (s: State, table: Table): State => (s.atOnce ? askAll(s, "bid", table) : ask(s, "bid", leaderOf(s), table));

/* ------------------------------------------------------------------ */
/* Bidding                                                             */
/* ------------------------------------------------------------------ */

/** "none", "3", "all 7" */
function inWords(n: number, size: number): string {
  if (n === 0) return "none";
  return n === size && size > 2 ? `all ${n}` : `${n}`;
}

function bidLine(s: State, n: number): string {
  const who = by(s.turn);
  if (isForced(s)) return n === 0 ? `${who} isn't allowed to say one, so it's none.` : `${who} isn't allowed to say none, so it's one.`;
  return `${who} says ${inWords(n, sizeOf(s))}.`;
}

/** What all the bids come to: what this hand is going to be about. */
function totalLine(wanted: number, size: number): string {
  if (wanted === size) return `That makes ${wanted} wanted, with exactly ${size} to win.${size > 3 ? " Everybody could be right, on paper." : ""}`;
  if (wanted === 0) return size === 1 ? "Nobody wants the trick, but somebody has to take it." : `Nobody wants any of the ${size} tricks, but somebody has to take them.`;
  if (wanted > size) return `That makes ${wanted} wanted, with only ${size} to win.${wanted - size > 2 ? " Good luck, everybody." : ""}`;
  return `That makes ${wanted} wanted, with ${size} to win.${size - wanted > 2 ? " Somebody is getting presents they didn't ask for." : ""}`;
}

/**
 * Bids at once: `who` says `n`, and whom they think will miss. Both have been
 * checked. They may think again for as long as somebody else is still thinking,
 * and nobody hears a word until the last one has answered.
 */
export function bidInSecret(s: State, who: PlayerId, n: number, grudge: PlayerId | null, table: Table): State {
  s.bids[who] = n;
  s.grudges[who] = grudge;
  if (undecided(s).length) return s;
  tell(s, `The numbers are out. ${totalLine(wantedOf(s), sizeOf(s))}`, { sound: "reveal" });
  return lookAtBids(s, "reveal", REVEAL_SECONDS, table);
}

/** Bids in turn: whoever's turn it is says `n`, which has been checked. */
export function bid(s: State, n: number, table: Table): State {
  const who = s.turn;
  const line = bidLine(s, n);
  s.bids[who] = n;
  if (who !== s.dealer) {
    tell(s, line, { sound: "knock", who });
    return ask(s, "bid", nextSeat(s.order, who), table);
  }
  // In one line, because a screen shows only the newest one.
  tell(s, `${line} ${totalLine(wantedOf(s), sizeOf(s))}`, { sound: "knock", who });
  return s.betting ? askAll(s, "grudge", table) : lookAtBids(s, "ready", READY_SECONDS, table);
}

/** Bids in turn: `who` has heard them all and bets on somebody, or on nobody. They may think again, as with a bid in secret. */
export function holdGrudge(s: State, who: PlayerId, on: PlayerId | null, table: Table): State {
  s.grudges[who] = on;
  return undecided(s).length ? s : openPlay(s, table);
}

function lookAtBids(s: State, phase: "reveal" | "ready", seconds: number, table: Table): State {
  s.phase = phase;
  s.turn = leaderOf(s);
  s.beat++;
  table.timer(seconds);
  return s;
}

/** Everybody knows the bids, so the first card can be led. */
export const openPlay = (s: State, table: Table): State => ask(s, "play", leaderOf(s), table);

/* ------------------------------------------------------------------ */
/* Playing                                                             */
/* ------------------------------------------------------------------ */

function playLine(s: State, card: Card): string {
  const who = by(s.turn);
  const name = cardName(card);
  if (sizeOf(s) === 1) return `${who} turns over the ${name}.`;
  const led = ledSuit(s.trick);
  if (!led) return s.hands[s.turn].length === 1 ? `${who} leads their last card, the ${name}.` : `${who} leads the ${name}.`;
  // A trump under somebody else's trump beats nothing, so it is only a card.
  const play = { seat: s.turn, card };
  const trumping = led !== trumpsOf(s) && suitOf(card) === trumpsOf(s) && winning([...s.trick, play], { trumps: trumpsOf(s) }) === play;
  return trumping ? `${who} trumps it with the ${name}.` : `${who} plays the ${name}.`;
}

/** Whoever's turn it is plays `card`, which has been checked. */
export function playCard(s: State, card: Card, table: Table): State {
  const who = s.turn;
  tell(s, playLine(s, card), { sound: "card", who });
  s.hands[who] = without(s.hands[who], [card]);
  s.trick.push({ seat: who, card });
  if (s.trick.length < s.order.length) return ask(s, "play", nextSeat(s.order, who), table);

  const winner = winning(s.trick, { trumps: trumpsOf(s) })!.seat;
  s.taken[winner]++;
  s.phase = "trick";
  s.turn = winner;
  s.beat++;
  tellTrick(s, winner);
  table.timer(table.pocket ? POCKET_TRICK_SECONDS : TRICK_SECONDS);
  return s;
}

function tellTrick(s: State, winner: PlayerId): void {
  const over = s.taken[winner] - s.bids[winner];
  const takes = `${by(winner)} takes the trick`;
  const also = lostHope(s, winner);
  if (over === 0) tell(s, `${takes} and has exactly what they said.${also}`, { sound: "good", who: winner });
  else if (over === 1) tell(s, `${takes}. That is one too many.${also}`, { sound: "bad", who: winner });
  else tell(s, `${takes}.${also}`, { who: winner });
}

/**
 * " {p2} can't get to 3 any more.", if this trick was the one they could not do
 * without. After the last trick the scores say it, and better.
 */
function lostHope(s: State, winner: PlayerId): string {
  const left = tricksLeft(s);
  const lost = s.order.filter((id) => id !== winner && s.bids[id] - s.taken[id] === left + 1);
  return left && lost.length === 1 ? ` ${by(lost[0])} can't get to ${s.bids[lost[0]]} any more.` : "";
}

/** The finished trick is swept up. Its winner leads the next one, if there is one. */
export function sweep(s: State, table: Table): State {
  const winner = s.turn;
  s.tricks.push({ plays: s.trick, winner });
  s.trick = [];
  return s.hands[winner].length ? ask(s, "play", winner, table) : score(s, table);
}

/* ------------------------------------------------------------------ */
/* Adding up                                                           */
/* ------------------------------------------------------------------ */

function score(s: State, table: Table): State {
  // Written in seat order, whoever answered first, so that a score sheet always reads the same way.
  const bids = Object.fromEntries(s.order.map((id) => [id, s.bids[id]]));
  const grudges = Object.fromEntries(s.order.flatMap((id) => (s.grudges[id] ? [[id, s.grudges[id]]] : [])));
  const hand = scored({ size: sizeOf(s), trumps: trumpsOf(s), dealer: s.dealer, bids, taken: { ...s.taken }, grudges });
  s.sheet.push(hand);
  s.phase = "score";
  s.beat++;
  const bets = betsLine(hand);
  if (bets) tell(s, bets);
  tell(s, scoreLine(hand), { sound: rightIn(hand).length ? "reveal" : "bad" });
  table.timer(SCORE_SECONDS);
  return s;
}

/** The scores have been read. The deal moves one seat on, or the match is over. */
export function nextHand(s: State, table: Table): State {
  if (s.handNo === s.sizes.length) {
    s.phase = "over";
    s.beat++;
    tell(s, "That was the last hand.", { sound: "win" });
    return s;
  }
  s.handNo++;
  s.dealer = nextSeat(s.order, s.dealer);
  return deal(s, table);
}
