/**
 * Palace: the hand as it is dealt, arranged, played and counted.
 *
 * Everything that changes the state is here. What goes on what is in ranks.ts,
 * which moves are allowed in rules.ts, what a screen may see of it all in
 * view.ts, and what a computer player makes of that in bot.ts.
 */

import { cardName, pack, rankOf, shuffled, without, type Card, type Rank } from "@/cards/cards";
import { fromSeat, nextSeat } from "@/cards/tricks";
import { by, cap, nextWho, some, tell, turnClock, type Talk } from "@/games/_shared/play";
import { countName, setName } from "@/games/president/sets";
import type { PlayerId, Table } from "@/hub/contract";
import { BURN, burns, goesOn, isSpecial, oneOf, RESET, valueOf } from "./ranks";

/** Nine cards each go round. */
const DEAL_SECONDS = 2;
/** Everybody has arranged their cards. They are turned over, and somebody starts. */
const READY_SECONDS = 3;
/** Somebody has nothing that fits: time to see why, before the pile goes into their hand. */
const TAKE_SECONDS = 1.8;
/** The same for a pile this big, which everybody wants to enjoy. */
const HUGE_SECONDS = 3;
export const HUGE = 8;
/** A last blind card turns itself over, if its owner doesn't do it first. */
const LAST_SECONDS = 3;
/** A blind card is turned over, and the table holds its breath. */
const FLIP_SECONDS = 2.6;
/** Somebody's very last one. It takes its time to turn, on every phone. */
const LAST_FLIP_SECONDS = 4.4;
/** The burning pile is looked at. */
const BURN_SECONDS = 1.8;
/** Somebody has won. */
const FIRST_SECONDS = 3.4;
/** Somebody else is out. */
const OUT_SECONDS = 2.4;
/** The cards that are left are counted. */
const SCORE_SECONDS = 7;

/** So many cards everybody has in their hand, for as long as there is a stock. */
export const HAND = 3;
/** And so many in front of them, face up and face down. */
export const SLOTS = 3;
/** After this many times round the table the cards are counted. Nine hands in ten are over by then, also between two people. */
export const MOST_ROUNDS = 60;

/** Cards of one rank that somebody put on the pile together. */
export interface Laid {
  seat: PlayerId;
  cards: Card[];
  /** Where they came from: the hand, the face-up cards, or blind from the face-down ones. */
  from: Stage;
}

/** What somebody plays from now. "out": nothing, they have no cards left. */
export type Stage = "hand" | "up" | "down" | "out";

export interface State extends Talk {
  phase: "deal" | "arrange" | "ready" | "play" | "flip" | "burn" | "out" | "score" | "over";
  /** Everybody, in seat order. */
  order: PlayerId[];
  /** House rule: on a seven only a seven or lower goes. */
  lowSevens: boolean;
  /** The hand ends when this many are out. */
  goal: number;
  /** Counts every new moment, so that no two of them share a step(). */
  beat: number;
  dealer: PlayerId;
  /** Whose turn it is. While something is looked at: whose doing it was. */
  turn: PlayerId;
  /** How often the turn has gone round, from 1. */
  round: number;
  /** Nobody ever sees these. The top card is the last. */
  stock: Card[];
  /** Secret, each to its owner. */
  hands: Record<PlayerId, Card[]>;
  /** Face up in front of everybody, in three places. Null where there is none any more. */
  up: Record<PlayerId, (Card | null)[]>;
  /** Face down below those. Nobody knows them, not even their owner. */
  down: Record<PlayerId, (Card | null)[]>;
  /** While everybody arranges their cards: what the ones who are ready want face up. Secret until all are. */
  plans: Record<PlayerId, Card[]>;
  /** What was drawn last, to show in the hand of its owner. Secret. */
  drew: Record<PlayerId, Card[]>;
  /** The pile, the newest on top. */
  pile: Laid[];
  /** Burned away. Everybody saw them. */
  burned: Card[];
  /** A blind card that has just been turned over, before anything comes of it. */
  flip: { card: Card; slot: number } | null;
  /** Somebody has just taken the pile, and nobody has played since. */
  took: { who: PlayerId; count: number } | null;
  /** Who has got rid of all their cards, in that order. */
  out: PlayerId[];
}

/* ------------------------------------------------------------------ */
/* Questions about the hand                                            */
/* ------------------------------------------------------------------ */

const present = (cards: readonly (Card | null)[]): Card[] => cards.filter((c) => c !== null);

/** What somebody plays from now: their hand first, then the face-up cards, then blind. */
export function stageOf(s: State, id: PlayerId): Stage {
  if (s.hands[id].length) return "hand";
  if (present(s.up[id]).length) return "up";
  return present(s.down[id]).length ? "down" : "out";
}

/** All they still have to get rid of. */
export const cardsLeft = (s: State, id: PlayerId): number => s.hands[id].length + present(s.up[id]).length + present(s.down[id]).length;

export const stillIn = (s: State): PlayerId[] => s.order.filter((id) => !s.out.includes(id));

export const pileCards = (s: State): Card[] => s.pile.flatMap((x) => x.cards);

/** The rank that has to be matched or beaten. Null for an empty pile. */
export function topOf(s: State): Rank | null {
  const top = s.pile.at(-1)?.cards[0];
  return top ? rankOf(top) : null;
}

/** The face-up or hand cards that somebody has to choose from now. Empty for whoever plays blind. */
export function openTo(s: State, id: PlayerId): Card[] {
  const stage = stageOf(s, id);
  return stage === "hand" ? s.hands[id] : stage === "up" ? present(s.up[id]) : [];
}

/** Those among them that go on the pile. */
export const fitting = (s: State, id: PlayerId): Card[] => openTo(s, id).filter((c) => goesOn(c, topOf(s), s.lowSevens));

/** The places of somebody's face-down cards. */
export const blindSlots = (s: State, id: PlayerId): number[] => s.down[id].flatMap((c, i) => (c === null ? [] : [i]));

/**
 * A turn with nothing to decide, which plays itself. "take": nothing fits, so
 * the pile goes into the hand. "flip": one blind card is left. Its owner may
 * turn it over before it does so by itself, because that is the best moment of
 * the game.
 */
export function autoMove(s: State): "take" | "flip" | null {
  if (s.phase !== "play") return null;
  if (stageOf(s, s.turn) === "down") return blindSlots(s, s.turn).length === 1 ? "flip" : null;
  return fitting(s, s.turn).length ? null : "take";
}

/** Whether the card that has just been turned over goes on the pile. */
export const flipFits = (s: State): boolean => goesOn(s.flip!.card, topOf(s), s.lowSevens);

/** Who has yet to say that their cards are as they want them. */
export const unready = (s: State): PlayerId[] => (s.phase === "arrange" ? s.order.filter((id) => !s.plans[id]) : []);

/** Enough people are out, or it has gone on for long enough. */
export const isFinished = (s: State): boolean => s.out.length >= s.goal || s.round > MOST_ROUNDS;

/** Everybody, best first: who is out in that order, and then the others by how many cards they hold. Equal ones share a place. */
export function ranking(s: State): { id: PlayerId; place: number; left: number }[] {
  const still = stillIn(s).map((id) => ({ id, left: cardsLeft(s, id) }));
  return [
    ...s.out.map((id, i) => ({ id, place: i + 1, left: 0 })),
    ...still.map((x) => ({ ...x, place: s.out.length + 1 + still.filter((y) => y.left < x.left).length })).sort((a, b) => a.place - b.place),
  ];
}

/* ------------------------------------------------------------------ */
/* Dealing and arranging                                               */
/* ------------------------------------------------------------------ */

/** How many have to be out before the hand ends. */
export function goalFor(end: unknown, players: number): number {
  const all = players - 1;
  return end === "last" ? all : Math.min(all, end === "first" ? 1 : 3);
}

export const packFor = (players: number): Card[] => pack({ packs: players >= 6 ? 2 : 1 });

export function newHand(order: PlayerId[], dealer: PlayerId, table: Table): State {
  const cards = shuffled(packFor(order.length), table.rng);
  const take = (n: number) => Object.fromEntries(order.map((id) => [id, cards.splice(0, n)]));
  const s: State = {
    phase: "deal",
    order,
    lowSevens: table.options.sevens === true,
    goal: goalFor(table.options.end, order.length),
    beat: 1,
    dealer,
    turn: dealer,
    round: 1,
    down: take(SLOTS),
    up: take(SLOTS),
    hands: take(HAND),
    stock: cards,
    plans: {},
    drew: {},
    pile: [],
    burned: [],
    flip: null,
    took: null,
    out: [],
    news: [],
  };
  tell(s, `${by(dealer)} deals nine cards each: three face down, three face up, three to hold.`, { sound: "shuffle", who: dealer });
  table.timer(DEAL_SECONDS);
  return s;
}

/** Moves on to a new moment. */
function enter(s: State, phase: State["phase"], seconds: number, table: Table): State {
  s.phase = phase;
  s.beat++;
  table.timer(seconds);
  return s;
}

/** The deal has been watched. Everybody may swap between their hand and their face-up cards. */
export function openArranging(s: State, table: Table): State {
  s.phase = "arrange";
  s.beat++;
  turnClock(table, 2);
  return s;
}

/**
 * `who` wants these three cards face up, which has been checked, and is ready.
 * They may think again for as long as somebody else is still busy, and nobody
 * sees a card move until the last one is ready.
 */
export function arrange(s: State, who: PlayerId, up: Card[], table: Table): State {
  s.plans[who] = up;
  if (unready(s).length) return s;

  let swapped = 0;
  for (const id of s.order) {
    const plan = s.plans[id];
    const six = [...present(s.up[id]), ...s.hands[id]];
    if (plan.some((c) => !s.up[id].includes(c))) swapped++;
    // A card that stays keeps its place, so that only the swapped ones move.
    const fresh = plan.filter((c) => !s.up[id].includes(c));
    s.up[id] = s.up[id].map((c) => (plan.includes(c!) ? c : fresh.shift()!));
    s.hands[id] = without(six, plan);
  }
  s.plans = {};
  const { who: first, card } = starter(s);
  s.turn = first;
  const what = swapped === 0 ? "Nobody swapped anything." : swapped === s.order.length ? "Everybody has swapped." : `${cap(some(swapped, "player"))} swapped cards.`;
  const why = isSpecial(card) ? "Nobody holds a low card, so" : `The lowest card in a hand is ${oneOf(rankOf(card))}, so`;
  tell(s, `${what} ${why} ${by(first)} starts.`, { sound: "reveal", who: first });
  return enter(s, "ready", READY_SECONDS, table);
}

/** The lowest card in anybody's hand, twos and tens last. Of equals, the first from the dealer's left. */
function starter(s: State): { who: PlayerId; card: Card } {
  const all = fromSeat(s.order, nextSeat(s.order, s.dealer)).flatMap((who) => s.hands[who].map((card) => ({ who, card })));
  return all.reduce((best, x) => (valueOf(x.card) < valueOf(best.card) ? x : best));
}

/** Everybody has seen the face-up cards. */
export const openPlay = (s: State, table: Table): State => ask(s, s.turn, table);

/* ------------------------------------------------------------------ */
/* Turns                                                               */
/* ------------------------------------------------------------------ */

/** Turns to a player, and gives them a clock if there is one. */
function ask(s: State, who: PlayerId, table: Table): State {
  s.phase = "play";
  s.turn = who;
  s.beat++;
  const auto = autoMove(s);
  if (auto) table.timer(auto === "flip" ? LAST_SECONDS : pileCards(s).length >= HUGE ? HUGE_SECONDS : TAKE_SECONDS);
  else turnClock(table);
  return s;
}

/** The next player who still has cards. Every time that goes past the first seat, a round is over. */
function passOn(s: State, table: Table): State {
  const next = nextWho(s.order, s.turn, (id) => !s.out.includes(id))!;
  if (s.order.indexOf(next) <= s.order.indexOf(s.turn)) s.round++;
  return isFinished(s) ? count(s, table) : ask(s, next, table);
}

/** Up to three cards again, while there are any. */
function fill(s: State, id: PlayerId): void {
  const n = Math.min(s.stock.length, Math.max(0, HAND - s.hands[id].length));
  s.drew[id] = n ? s.stock.splice(-n).reverse() : [];
  s.hands[id] = [...s.hands[id], ...s.drew[id]];
}

/** " Now for the face-up cards.", if this was the last card before those, or the last of those. */
function nextStage(s: State, id: PlayerId, before: Stage): string {
  const now = stageOf(s, id);
  if (now === before || now === "out") return "";
  return now === "up" ? " Now for the face-up cards." : " From here on it's blind.";
}

/** What putting these cards down does to the pile, in one line. */
function playLine(s: State, who: PlayerId, cards: readonly Card[], fresh: boolean): string {
  const name = setName(rankOf(cards[0]), cards.length);
  const pile = pileCards(s);
  if (rankOf(cards[0]) === BURN) return fresh ? `${by(who)} plays ${name} on an empty table. That just burns.` : `${by(who)} burns the pile with ${countName(BURN, cards.length)}.`;
  if (burns(pile)) return `${by(who)} plays ${name}. Four of a kind burn the pile!`;
  if (rankOf(cards[0]) === RESET) return `${by(who)} plays ${name}. Anything goes again.`;
  return fresh ? `${by(who)} starts a pile with ${name}.` : `${by(who)} plays ${name}.`;
}

/** Whoever's turn it is puts down `cards`, which have been checked. */
export function playCards(s: State, cards: Card[], table: Table): State {
  const who = s.turn;
  const from = stageOf(s, who);
  if (from === "hand") {
    s.hands[who] = without(s.hands[who], cards);
    fill(s, who);
  } else {
    s.up[who] = s.up[who].map((c) => (c && cards.includes(c) ? null : c));
  }
  return land(s, { seat: who, cards, from }, "", table);
}

/** Cards have landed on the pile. It may burn, and somebody may be out. */
function land(s: State, laid: Laid, before: string, table: Table): State {
  const { seat: who } = laid;
  const fresh = !s.pile.length;
  s.pile.push(laid);
  s.took = null;
  const burning = burns(pileCards(s));
  const line = before || playLine(s, who, laid.cards, fresh);
  tell(s, `${line}${nextStage(s, who, laid.from)}`, { sound: burning ? "big" : "card", who });
  if (stageOf(s, who) === "out") return goOut(s, who, table);
  return burning ? enter(s, "burn", BURN_SECONDS, table) : passOn(s, table);
}

/** The burning pile has been looked at. Whoever burned it goes again. */
export function afterBurn(s: State, table: Table): State {
  clearPile(s);
  return ask(s, s.turn, table);
}

function clearPile(s: State): void {
  s.burned.push(...pileCards(s));
  s.pile = [];
}

/** Whoever's turn it is has nothing that fits, and takes the pile. */
export function takePile(s: State, table: Table): State {
  const who = s.turn;
  const top = topOf(s)!;
  const count = pileCards(s).length;
  tell(s, `${by(who)} has nothing for ${oneOf(top)}, and takes ${count === 1 ? "it" : count === 2 ? "both cards" : `all ${count} cards`}.`, { sound: "bad", who });
  pickUp(s, who, []);
  return passOn(s, table);
}

function pickUp(s: State, who: PlayerId, also: Card[]): void {
  const cards = [...pileCards(s), ...also];
  s.hands[who] = [...s.hands[who], ...cards];
  s.drew[who] = [];
  s.pile = [];
  s.took = { who, count: cards.length };
}

/* ------------------------------------------------------------------ */
/* Blind                                                               */
/* ------------------------------------------------------------------ */

/** Whoever's turn it is turns over the face-down card in this place, which has been checked. */
export function flip(s: State, slot: number, table: Table): State {
  const card = s.down[s.turn][slot]!;
  s.down[s.turn][slot] = null;
  s.flip = { card, slot };
  tell(s, `${by(s.turn)} turns over the ${cardName(card)}.`, { sound: "reveal", who: s.turn });
  return enter(s, "flip", cardsLeft(s, s.turn) ? FLIP_SECONDS : LAST_FLIP_SECONDS, table);
}

/** Everybody has seen the blind card. It stays on the pile, or its owner takes both. */
export function afterFlip(s: State, table: Table): State {
  const who = s.turn;
  const { card } = s.flip!;
  const fits = flipFits(s);
  const top = topOf(s);
  s.flip = null;
  if (fits) {
    const pile = [...pileCards(s), card];
    const line = !burns(pile) ? `It fits, and ${by(who)} is through with that one.` : pile.length > 1 ? `It burns the pile for ${by(who)}.` : "A ten on an empty table. That just burns.";
    return land(s, { seat: who, cards: [card], from: "down" }, line, table);
  }
  const count = pileCards(s).length + 1;
  tell(s, `${cap(oneOf(rankOf(card)))} doesn't go on ${oneOf(top!)}, so ${by(who)} takes ${count === 2 ? "both" : `${count} cards`}.`, { sound: "bad", who });
  pickUp(s, who, [card]);
  return passOn(s, table);
}

/* ------------------------------------------------------------------ */
/* Going out and counting                                              */
/* ------------------------------------------------------------------ */

const PLACES = ["first", "second", "third", "fourth", "fifth", "sixth", "seventh"];

function goOut(s: State, who: PlayerId, table: Table): State {
  s.out.push(who);
  const first = s.out.length === 1;
  tell(s, first ? `${by(who)} is out of cards, and wins!` : `${by(who)} is out too, in ${PLACES[s.out.length - 1]} place.`, { sound: first ? "win" : "good", who });
  return enter(s, "out", first ? FIRST_SECONDS : OUT_SECONDS, table);
}

/** They have been cheered. */
export function afterOut(s: State, table: Table): State {
  if (burns(pileCards(s))) clearPile(s);
  return isFinished(s) ? count(s, table) : passOn(s, table);
}

/** It is over. Whoever still has cards counts them. */
function count(s: State, table: Table): State {
  const last = ranking(s).at(-1)!;
  const left = `${by(last.id)} is left with ${some(last.left, "card")}.`;
  if (s.out.length >= s.goal) tell(s, left, { sound: "reveal", who: last.id });
  else tell(s, `That's ${MOST_ROUNDS} rounds, so the cards are counted. ${left}`, { sound: "reveal" });
  return enter(s, "score", SCORE_SECONDS, table);
}

/** The places have been read. */
export function finish(s: State): State {
  s.phase = "over";
  s.beat++;
  return s;
}
