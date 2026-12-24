/**
 * The rules of Euchre for one table of four, seat against seat.
 *
 * This file knows nothing about rooms, phones or clocks. It is given a game
 * and a move, checks the move, and changes the game. Whoever calls it owns the
 * copy (see rules.ts). Seats go clockwise: 0 and 2 are partners, 1 and 3 are.
 */

import { shuffle, type Rng } from "@/game/rng";
import { DECK, legalCards, printedSuit, rankOf, sortHand, suitIn, SUITS, twin, winnerOf, isTrump, height, type Card, type Suit } from "./cards";

export type Seat = 0 | 1 | 2 | 3;
export type Team = 0 | 1;
export const SEATS: readonly Seat[] = [0, 1, 2, 3];

export const teamOf = (seat: Seat): Team => (seat % 2) as Team;
export const partnerOf = (seat: Seat): Seat => ((seat + 2) % 4) as Seat;
export const leftOf = (seat: Seat): Seat => ((seat + 1) % 4) as Seat;

export interface HouseRules {
  /** Points to win. */
  target: number;
  /** If everyone passes twice, the dealer has to name a suit. Otherwise the hand is thrown in. */
  stick: boolean;
  /** Ordering your partner to pick it up means playing alone. */
  partnerAlone: boolean;
  /** Three nines and tens can be swapped for the three cards nobody was dealt. */
  farmers: boolean;
  /** You need a card of the suit you call. */
  mustHold: boolean;
  /** Someone may take on a loner single-handed, for four points. */
  defendAlone: boolean;
}

export const DEFAULT_RULES: HouseRules = {
  target: 10,
  stick: true,
  partnerAlone: false,
  farmers: false,
  mustHold: false,
  defendAlone: false,
};

export type Phase =
  /** First black jack deals. Only before the first hand. */
  | "cut"
  /** Cards on their way round the table. */
  | "deal"
  /** Round one: order up the turned card, or pass. */
  | "order"
  /** The dealer has picked up and must bury a card. */
  | "discard"
  /** Round two: name another suit, or pass. */
  | "name"
  /** Everyone passed twice and nobody is stuck with it. */
  | "thrown"
  /** Someone is going alone: does either opponent take them on alone? */
  | "defend"
  | "play"
  /** A finished trick lies on the table for a moment. */
  | "trick"
  /** The hand is over and has been scored. */
  | "result"
  | "over";

export interface Call {
  seat: Seat;
  round: 1 | 2;
  say: "pass" | "order" | "name";
  suit: Suit | null;
  alone: boolean;
}

export interface Play {
  seat: Seat;
  card: Card;
}

export interface Trick {
  plays: Play[];
  winner: Seat;
}

export type ResultKind =
  /** Three or four tricks: 1. */
  | "made"
  /** All five: 2. */
  | "march"
  /** All five, alone: 4. */
  | "loner"
  /** The makers fell short: 2 to the others, 4 if one of them did it alone. */
  | "euchre";

export interface HandResult {
  kind: ResultKind;
  /** Who scored. */
  team: Team;
  points: number;
  /** Tricks per team. */
  tricks: [number, number];
  maker: Seat;
  alone: boolean;
  loneDefender: Seat | null;
  trump: Suit;
}

export interface HandLine extends HandResult {
  hand: number;
  score: [number, number];
}

export interface SeatStats {
  tricks: number;
  /** Times this seat made trump. */
  calls: number;
  /** ...and it worked out. */
  made: number;
  /** Times this seat named trump and was euchred. */
  set: number;
  loners: number;
  sweeps: number;
}

export interface Game {
  rules: HouseRules;
  score: [number, number];
  /** 1 for the first hand. */
  hand: number;
  dealer: Seat;
  phase: Phase;
  /** Whose decision it is, in the phases that wait for one. */
  turn: Seat;
  hands: Card[][];
  up: Card;
  upState: "up" | "taken" | "down" | "aside";
  /** The three cards nobody was dealt. */
  kitty: Card[];
  buried: Card | null;
  trump: Suit | null;
  maker: Seat | null;
  alone: boolean;
  loneDefender: Seat | null;
  calls: Call[];
  /** Who swapped a farmer's hand, this hand. */
  farmer: Seat | null;
  leader: Seat;
  /** The trick on the table; stays there through the "trick" phase. */
  trick: Play[];
  tricks: Trick[];
  result: HandResult | null;
  history: HandLine[];
  stats: SeatStats[];
  winner: Team | null;
  /** The cards turned over to find the first dealer, one at a time around the table. */
  cut: Play[];
}

export type Move =
  | { t: "pass" }
  | { t: "order"; alone?: boolean }
  | { t: "name"; suit: Suit; alone?: boolean }
  | { t: "farmer" }
  | { t: "discard"; card: Card }
  | { t: "defend"; alone: boolean }
  | { t: "play"; card: Card };

/** Why a move was turned down, in words for the player. */
export class IllegalMove extends Error {}

function no(message: string): never {
  throw new IllegalMove(message);
}

/* ------------------------------------------------------------------ */
/* Starting                                                            */
/* ------------------------------------------------------------------ */

const freshStats = (): SeatStats => ({ tricks: 0, calls: 0, made: 0, set: 0, loners: 0, sweeps: 0 });

/** A new game, at the moment the first dealer is being decided. */
export function newGame(rules: HouseRules, rng: Rng): Game {
  const cut = cutForDeal(rng);
  const game: Game = {
    rules,
    score: [0, 0],
    hand: 0,
    dealer: cut.at(-1)!.seat,
    phase: "cut",
    turn: 0,
    hands: [[], [], [], []],
    up: "9C",
    upState: "aside",
    kitty: [],
    buried: null,
    trump: null,
    maker: null,
    alone: false,
    loneDefender: null,
    calls: [],
    farmer: null,
    leader: 0,
    trick: [],
    tricks: [],
    result: null,
    history: [],
    stats: SEATS.map(freshStats),
    winner: null,
    cut,
  };
  return game;
}

/** Cards are turned over round the table until a black jack lands. */
function cutForDeal(rng: Rng): Play[] {
  const out: Play[] = [];
  const start = Math.floor(rng() * 4);
  for (const [i, card] of shuffle(DECK, rng).entries()) {
    out.push({ seat: ((start + i) % 4) as Seat, card });
    if (card === "JC" || card === "JS") break;
  }
  return out;
}

/** Deals the next hand. The deal passes to the left, except for the very first. */
export function deal(game: Game, rng: Rng): void {
  if (game.hand > 0) game.dealer = leftOf(game.dealer);
  dealCards(game, shuffle(DECK, rng));
}

/** Lays out a hand from a given deck order: five cards each from the dealer's left, then the turned card. */
export function dealCards(game: Game, deck: readonly Card[]): void {
  game.hand++;
  const first = leftOf(game.dealer);
  game.hands = [[], [], [], []];
  for (let i = 0; i < 4; i++) game.hands[(first + i) % 4] = sortHand(deck.slice(i * 5, i * 5 + 5));
  game.up = deck[20];
  game.upState = "up";
  game.kitty = deck.slice(21, 24);
  game.buried = null;
  game.trump = null;
  game.maker = null;
  game.alone = false;
  game.loneDefender = null;
  game.calls = [];
  game.farmer = null;
  game.trick = [];
  game.tricks = [];
  game.result = null;
  game.leader = first;
  game.turn = first;
  game.phase = "deal";
}

/* ------------------------------------------------------------------ */
/* Questions about a game                                              */
/* ------------------------------------------------------------------ */

/** Phases in which one seat has to decide something. */
export function awaiting(game: Pick<Game, "phase" | "turn">): Seat | null {
  return ["order", "discard", "name", "defend", "play"].includes(game.phase) ? game.turn : null;
}

/** Whether a seat has put its cards down because its partner is going it alone. */
export function sitsOut(game: Pick<Game, "alone" | "maker" | "loneDefender">, seat: Seat): boolean {
  if (game.alone && game.maker !== null && seat === partnerOf(game.maker)) return true;
  return game.loneDefender !== null && seat === partnerOf(game.loneDefender);
}

export function nextActive(game: Pick<Game, "alone" | "maker" | "loneDefender">, seat: Seat): Seat {
  let next = leftOf(seat);
  while (sitsOut(game, next)) next = leftOf(next);
  return next;
}

export function tricksOf(tricks: readonly Trick[]): [number, number] {
  const out: [number, number] = [0, 0];
  for (const t of tricks) out[teamOf(t.winner)]++;
  return out;
}

const holds = (hand: readonly Card[], suit: Suit): boolean => hand.some((c) => isTrump(c, suit));

/** Whether this seat may order up the turned card (or pick it up, for the dealer). */
export function mayOrder(game: Pick<Game, "rules" | "dealer" | "up">, seat: Seat, hand: readonly Card[]): boolean {
  // The dealer always has the suit: the turned card itself.
  return !game.rules.mustHold || seat === game.dealer || holds(hand, printedSuit(game.up));
}

/** The suits this seat may name in round two. */
export function nameable(game: Pick<Game, "rules" | "up">, hand: readonly Card[], stuck: boolean): Suit[] {
  const open = SUITS.filter((s) => s !== printedSuit(game.up));
  if (!game.rules.mustHold) return open;
  const held = open.filter((s) => holds(hand, s));
  // A dealer who is stuck has to be able to say something.
  return held.length || !stuck ? held : open;
}

/** True when everyone else has passed twice and the dealer can't. */
export function isStuck(game: Pick<Game, "rules" | "dealer" | "phase" | "turn">): boolean {
  return game.phase === "name" && game.turn === game.dealer && game.rules.stick;
}

/** The cards a farmer's hand would give up, or null if this isn't one. */
export function farmersCards(hand: readonly Card[], up: Card): Card[] | null {
  const low = hand.filter((c) => rankOf(c) === "9" || rankOf(c) === "T");
  if (low.length < 3) return null;
  // Keep what would be trump, and tens over nines.
  const worth = (c: Card) => (printedSuit(c) === printedSuit(up) ? 10 : 0) + height(c, null);
  return low.sort((a, b) => worth(a) - worth(b)).slice(0, 3);
}

export function maySwap(game: Pick<Game, "rules" | "phase" | "farmer" | "up">, hand: readonly Card[]): boolean {
  return game.rules.farmers && game.phase === "order" && game.farmer === null && farmersCards(hand, game.up) !== null;
}

/** The suit that has to be followed right now, if a trick is under way. */
export function ledSuit(game: Pick<Game, "trick" | "trump">): Suit | null {
  return game.trick.length ? suitIn(game.trick[0].card, game.trump) : null;
}

/* ------------------------------------------------------------------ */
/* Moves                                                               */
/* ------------------------------------------------------------------ */

/** Makes a move for a seat, or throws `IllegalMove`. Changes `game` in place. */
export function apply(game: Game, seat: Seat, move: Move): void {
  if (awaiting(game) !== seat) no("It isn't your turn.");
  switch (move.t) {
    case "pass":
      return pass(game, seat);
    case "order":
      return order(game, seat, !!move.alone);
    case "name":
      return name(game, seat, move.suit, !!move.alone);
    case "farmer":
      return swap(game, seat);
    case "discard":
      return discard(game, seat, move.card);
    case "defend":
      return defend(game, seat, move.alone);
    case "play":
      return play(game, seat, move.card);
  }
}

function pass(game: Game, seat: Seat): void {
  if (game.phase !== "order" && game.phase !== "name") no("There is nothing to pass on.");
  if (isStuck(game)) no("Stick the dealer: you have to name a suit.");
  const round = game.phase === "order" ? 1 : 2;
  game.calls.push({ seat, round, say: "pass", suit: null, alone: false });
  if (seat !== game.dealer) {
    game.turn = leftOf(seat);
  } else if (round === 1) {
    game.upState = "down";
    game.phase = "name";
    game.turn = leftOf(game.dealer);
  } else {
    game.phase = "thrown";
  }
}

function order(game: Game, seat: Seat, wantsAlone: boolean): void {
  if (game.phase !== "order") no("The turned card is out of play.");
  if (!mayOrder(game, seat, game.hands[seat])) no("House rule: you need a card of that suit to order it up.");
  const alone = wantsAlone || (game.rules.partnerAlone && seat === partnerOf(game.dealer));
  const suit = printedSuit(game.up);
  game.calls.push({ seat, round: 1, say: "order", suit, alone });
  settle(game, seat, suit, alone);
  if (sitsOut(game, game.dealer)) {
    // The dealer's cards go down, so nobody picks the card up.
    game.upState = "aside";
    beginDefence(game);
    return;
  }
  game.upState = "taken";
  game.hands[game.dealer] = sortHand([...game.hands[game.dealer], game.up], suit);
  game.phase = "discard";
  game.turn = game.dealer;
}

function name(game: Game, seat: Seat, suit: Suit, alone: boolean): void {
  if (game.phase !== "name") no("You can't name a suit now.");
  if (suit === printedSuit(game.up)) no("That suit was turned down.");
  if (!nameable(game, game.hands[seat], isStuck(game)).includes(suit)) no("House rule: you need a card of that suit to name it.");
  game.calls.push({ seat, round: 2, say: "name", suit, alone });
  settle(game, seat, suit, alone);
  beginDefence(game);
}

function settle(game: Game, maker: Seat, trump: Suit, alone: boolean): void {
  game.trump = trump;
  game.maker = maker;
  game.alone = alone;
  game.hands = game.hands.map((h) => sortHand(h, trump));
}

function swap(game: Game, seat: Seat): void {
  if (!maySwap(game, game.hands[seat])) no("You can't swap this hand.");
  const out = farmersCards(game.hands[seat], game.up)!;
  const taken = game.kitty;
  game.hands[seat] = sortHand([...game.hands[seat].filter((c) => !out.includes(c)), ...taken]);
  game.kitty = out;
  game.farmer = seat;
}

function discard(game: Game, seat: Seat, card: Card): void {
  if (game.phase !== "discard") no("There is nothing to bury.");
  if (!game.hands[seat].includes(card)) no("You don't have that card.");
  game.hands[seat] = game.hands[seat].filter((c) => c !== card);
  game.buried = card;
  beginDefence(game);
}

/** After trump is settled: with the house rule on, a loner can be taken on by one defender. */
function beginDefence(game: Game): void {
  if (game.alone && game.rules.defendAlone) {
    game.phase = "defend";
    game.turn = leftOf(game.maker!);
    return;
  }
  beginPlay(game);
}

function defend(game: Game, seat: Seat, alone: boolean): void {
  if (game.phase !== "defend") no("Nobody is asking for that.");
  if (alone) {
    game.loneDefender = seat;
    beginPlay(game);
  } else if (seat === leftOf(game.maker!)) {
    game.turn = partnerOf(seat);
  } else {
    beginPlay(game);
  }
}

function beginPlay(game: Game): void {
  game.phase = "play";
  game.leader = nextActive(game, game.dealer);
  game.turn = game.leader;
}

function play(game: Game, seat: Seat, card: Card): void {
  if (game.phase !== "play") no("It isn't time to play a card.");
  const hand = game.hands[seat];
  if (!hand.includes(card)) no("You don't have that card.");
  const led = ledSuit(game);
  if (!legalCards(hand, game.trump, led).includes(card)) no("You have to follow suit.");
  game.hands[seat] = hand.filter((c) => c !== card);
  game.trick.push({ seat, card });
  const next = nextActive(game, seat);
  if (next !== game.leader) {
    game.turn = next;
    return;
  }
  const winner = game.trick[winnerOf(game.trick.map((p) => p.card), game.trump)].seat;
  game.tricks.push({ plays: game.trick.slice(), winner });
  game.stats[winner].tricks++;
  game.phase = "trick";
}

/* ------------------------------------------------------------------ */
/* Moments that pass by themselves                                     */
/* ------------------------------------------------------------------ */

/** Moves a game on from a moment that waits for nobody. Does nothing in the others. */
export function advance(game: Game, rng: Rng): void {
  switch (game.phase) {
    case "cut":
    case "thrown":
      deal(game, rng);
      return;
    case "deal":
      game.phase = "order";
      return;
    case "trick":
      if (game.tricks.length < 5) {
        game.leader = game.tricks.at(-1)!.winner;
        game.turn = game.leader;
        game.trick = [];
        game.phase = "play";
      } else {
        score(game);
      }
      return;
    case "result":
      if (game.winner !== null) game.phase = "over";
      else deal(game, rng);
      return;
  }
}

export function resultOf(game: Pick<Game, "tricks" | "maker" | "alone" | "loneDefender" | "trump">): HandResult {
  const maker = game.maker!;
  const makers = teamOf(maker);
  const tricks = tricksOf(game.tricks);
  const took = tricks[makers];
  const base = { tricks, maker, alone: game.alone, loneDefender: game.loneDefender, trump: game.trump! };
  if (took < 3) return { ...base, kind: "euchre", team: (1 - makers) as Team, points: game.loneDefender === null ? 2 : 4 };
  if (took < 5) return { ...base, kind: "made", team: makers, points: 1 };
  return game.alone ? { ...base, kind: "loner", team: makers, points: 4 } : { ...base, kind: "march", team: makers, points: 2 };
}

function score(game: Game): void {
  const result = resultOf(game);
  const stats = game.stats[result.maker];
  stats.calls++;
  if (result.kind === "euchre") stats.set++;
  else stats.made++;
  if (result.alone) stats.loners++;
  if (result.kind === "loner") stats.sweeps++;
  game.score[result.team] += result.points;
  game.result = result;
  game.history.push({ ...result, hand: game.hand, score: [...game.score] });
  if (game.score[result.team] >= game.rules.target) game.winner = result.team;
  game.trick = [];
  game.phase = "result";
}

/** Suits of the same colour as the turned card, for "next" and hints. */
export const nextSuit = (up: Card): Suit => twin(printedSuit(up));
