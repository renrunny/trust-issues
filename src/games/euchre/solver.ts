/**
 * Plays out a hand of Euchre in which every card is face up, and says how it
 * ends if nobody makes a mistake.
 *
 * The computer players deal the cards they can't see at random, over and over,
 * and ask this file about each deal. So it has to be fast: a set of cards is
 * the 24 low bits of a number, and nothing here makes an object while it works.
 *
 * Two layouts are used. The plain one is the order of `DECK`: six bits a suit,
 * nine to ace. The ranked one belongs to a trump suit, and puts every card that
 * counts as the same suit side by side, weakest first, with trump on top:
 *
 *   bits 0-5    one suit of the other colour
 *   bits 6-11   the other suit of the other colour
 *   bits 12-16  the twin of trump, which has lost its jack
 *   bits 17-23  trump: nine, ten, queen, king, ace, left bower, right bower
 *
 * So in the ranked layout the higher bit wins, as long as it followed suit or is trump.
 */

import { DECK, height, SUITS, suitIn, twin, type Card, type Suit } from "./cards";

/** A set of cards, one bit each. */
export type Cards = number;

export const ALL: Cards = 0xffffff;
export const TRUMP: Cards = 0xfe0000;
/** In the ranked layout: which cards count as the same suit as the card on this bit. */
export const SAME_SUIT: readonly Cards[] = Array.from({ length: 24 }, (_, bit) => (bit < 6 ? 0x3f : bit < 12 ? 0xfc0 : bit < 17 ? 0x1f000 : TRUMP));

export const bitOf = (card: Card): number => DECK.indexOf(card);
export const setOf = (cards: readonly Card[]): Cards => cards.reduce((set, card) => set | (1 << bitOf(card)), 0);
/** The bit of the highest card in a set that isn't empty. */
export const topBit = (set: Cards): number => 31 - Math.clz32(set);

export function count(set: Cards): number {
  let n = 0;
  for (let rest = set; rest; rest &= rest - 1) n++;
  return n;
}

/* ------------------------------------------------------------------ */
/* From one layout to the other                                        */
/* ------------------------------------------------------------------ */

/** For each trump suit: where every card of the plain layout goes in the ranked one. */
const RANKED_BIT: readonly (readonly number[])[] = SUITS.map((trump) => {
  const others = SUITS.filter((s) => s !== trump && s !== twin(trump));
  const order: Suit[] = [...others, twin(trump), trump];
  const line = DECK.slice().sort((a, b) => order.indexOf(suitIn(a, trump)) - order.indexOf(suitIn(b, trump)) || height(a, trump) - height(b, trump));
  return DECK.map((card) => line.indexOf(card));
});

const PLAIN_BIT: readonly (readonly number[])[] = RANKED_BIT.map((to) => to.map((_, bit) => to.indexOf(bit)));

/** Every possible holding in one suit, moved at once: [trump][suit * 64 + six bits]. */
const MOVED: readonly Int32Array[] = RANKED_BIT.map((to) => {
  const table = new Int32Array(4 * 64);
  for (let suit = 0; suit < 4; suit++) {
    for (let six = 0; six < 64; six++) {
      for (let rank = 0; rank < 6; rank++) if (six & (1 << rank)) table[suit * 64 + six] |= 1 << to[suit * 6 + rank];
    }
  }
  return table;
});

/** A set in the plain layout, turned into the ranked layout of a trump suit (its place in `SUITS`). */
export function ranked(set: Cards, trump: number): Cards {
  const moved = MOVED[trump];
  return moved[set & 63] | moved[64 + ((set >> 6) & 63)] | moved[128 + ((set >> 12) & 63)] | moved[192 + ((set >> 18) & 63)];
}

export const rankedBit = (card: Card, trump: number): number => RANKED_BIT[trump][bitOf(card)];
export const cardAt = (bit: number, trump: number): Card => DECK[PLAIN_BIT[trump][bit]];

/* ------------------------------------------------------------------ */
/* The solver                                                          */
/* ------------------------------------------------------------------ */

/** The hand being solved. One at a time, so it can live here instead of being passed around. */
const held = new Int32Array(4);
const after = new Int32Array(4);
/** 0 or 1: the team that made trump. */
let makers = 0;
/** How many play to a trick. */
let players = 4;
/** Cards in the trick under way. */
let table = 0;
/** Tricks looked at since `spent` was last asked. Stands in for a clock, which this file may not read. */
let looked = 0;

/**
 * What is already known about a moment between tricks. The cards left and who
 * leads say everything about it, because the deal itself doesn't change while
 * it is being solved. Each entry says how many of the remaining tricks the
 * makers surely get, and how many they can't get beyond.
 */
const SIZE_BITS = 12;
const keys = new Int32Array(1 << SIZE_BITS);
const deals = new Int32Array(1 << SIZE_BITS);
const atLeast = new Int8Array(1 << SIZE_BITS);
const atMost = new Int8Array(1 << SIZE_BITS);
let deal = 0;

/** Sets up a deal in the ranked layout. Whoever sits out gets an empty hand and is skipped. */
export function lay(a: Cards, b: Cards, c: Cards, d: Cards, out: number, makingTeam: number): void {
  held[0] = out & 1 ? 0 : a;
  held[1] = out & 2 ? 0 : b;
  held[2] = out & 4 ? 0 : c;
  held[3] = out & 8 ? 0 : d;
  makers = makingTeam;
  players = 4;
  for (let seat = 0; seat < 4; seat++) {
    if (out & (1 << seat)) players--;
    let next = (seat + 1) & 3;
    while (out & (1 << next)) next = (next + 1) & 3;
    after[seat] = next;
  }
  deal = (deal + 1) | 0;
}

/** Work done since the last time this was asked. */
export function spent(): number {
  const n = looked;
  looked = 0;
  return n;
}

/** Can the makers take `need` of the `left` tricks still to come, with `leader` to lead? */
function canTake(need: number, left: number, leader: number): boolean {
  if (need <= 0) return true;
  if (need > left) return false;
  const rest = held[0] | held[1] | held[2] | held[3];

  // Whoever holds the highest trump left, and the next ones down, takes a trick with each.
  let trumps = rest & TRUMP;
  if (trumps) {
    const top = topBit(trumps);
    const owner = held[0] >> top & 1 ? 0 : held[1] >> top & 1 ? 1 : held[2] >> top & 1 ? 2 : 3;
    let sure = 0;
    while (trumps) {
      const bit = 1 << topBit(trumps);
      if (!(held[owner] & bit)) break;
      sure++;
      trumps ^= bit;
    }
    if ((owner & 1) === makers) {
      if (sure >= need) return true;
    } else if (left - sure < need) return false;
  }

  const key = rest | (leader << 24);
  const at = Math.imul(key, 0x9e3779b1) >>> (32 - SIZE_BITS);
  if (deals[at] === deal && keys[at] === key) {
    if (atLeast[at] >= need) return true;
    if (atMost[at] < need) return false;
  } else {
    deals[at] = deal;
    keys[at] = key;
    atLeast[at] = 0;
    atMost[at] = left;
  }
  looked++;
  const can = lead(leader, need, left);
  // Something deeper down may have taken the place in the table.
  if (deals[at] !== deal || keys[at] !== key) {
    deals[at] = deal;
    keys[at] = key;
    atLeast[at] = 0;
    atMost[at] = left;
  }
  if (can) atLeast[at] = need;
  else atMost[at] = need - 1;
  return can;
}

function lead(seat: number, need: number, left: number): boolean {
  const mine = held[seat];
  const others = (held[0] | held[1] | held[2] | held[3]) & ~mine;
  const ours = (seat & 1) === makers;
  let before = -1;
  // From the top down: high trumps settle things soonest.
  for (let rest = mine; rest; ) {
    const bit = topBit(rest);
    rest ^= 1 << bit;
    // Cards with nobody else's in between are as good as each other. One of them will do.
    if (before >= 0 && SAME_SUIT[bit] & (1 << before) && !(others & ((1 << before) - (2 << bit)))) {
      before = bit;
      continue;
    }
    before = bit;
    held[seat] = mine ^ (1 << bit);
    table = 1 << bit;
    const can = follow(after[seat], players - 2, SAME_SUIT[bit], bit, seat, need, left);
    held[seat] = mine;
    if (can === ours) return can;
  }
  return !ours;
}

/** One seat plays to a trick, with `waiting` more to come after it. */
function follow(seat: number, waiting: number, suit: Cards, best: number, bestSeat: number, need: number, left: number): boolean {
  const mine = held[seat];
  const options = mine & suit || mine;
  const ours = (seat & 1) === makers;
  const before = table;
  const winners = options & (suit | TRUMP) & -(2 << best);
  if ((options & (options - 1)) === 0) {
    held[seat] = mine ^ options;
    table = before | options;
    const can = winners ? on(seat, waiting, suit, topBit(options), seat, need, left) : on(seat, waiting, suit, best, bestSeat, need, left);
    held[seat] = mine;
    table = before;
    return can;
  }
  const others = (held[0] | held[1] | held[2] | held[3] | before) & ~mine;
  // Try to win when it matters, and give up something small when a partner has it.
  const giveFirst = ((bestSeat ^ seat) & 1) === 0;
  for (let half = 0; half < 2; half++) {
    const winning = (half === 0) !== giveFirst;
    let rest = winning ? winners : options & ~winners;
    let last = -1;
    while (rest) {
      const bit = topBit(rest & -rest);
      rest &= rest - 1;
      const same = last >= 0 && SAME_SUIT[bit] & (1 << last) && !(others & ((1 << bit) - (2 << last)));
      last = bit;
      if (same) continue;
      held[seat] = mine ^ (1 << bit);
      table = before | (1 << bit);
      const can = winning ? on(seat, waiting, suit, bit, seat, need, left) : on(seat, waiting, suit, best, bestSeat, need, left);
      if (can === ours) {
        held[seat] = mine;
        table = before;
        return can;
      }
    }
  }
  held[seat] = mine;
  table = before;
  return !ours;
}

/** After a card: the next seat, or the next trick. */
function on(seat: number, waiting: number, suit: Cards, best: number, bestSeat: number, need: number, left: number): boolean {
  if (waiting > 0) return follow(after[seat], waiting - 1, suit, best, bestSeat, need, left);
  return canTake((bestSeat & 1) === makers ? need - 1 : need, left - 1, bestSeat);
}

/* ------------------------------------------------------------------ */
/* Questions the players ask                                           */
/* ------------------------------------------------------------------ */

/** How a hand ends for the makers. */
export const SET = 0;
export const MADE = 1;
export const ALL_FIVE = 2;
export type Ending = 0 | 1 | 2;

/** How the hand ends from a moment between tricks, when the makers have `took` and the others `lost`. */
export function ending(leader: number, took: number, lost: number): Ending {
  const left = 5 - took - lost;
  if (!canTake(3 - took, left, leader)) return SET;
  return lost === 0 && canTake(5 - took, left, leader) ? ALL_FIVE : MADE;
}

/** The trick a seat is about to play to. */
export interface OpenTrick {
  /** What has to be followed, or 0 with nothing on the table yet. */
  suit: Cards;
  /** The bit of the card that is winning, and who played it. */
  best: number;
  bestSeat: number;
  /** Seats still to play after this one. */
  waiting: number;
  /** The cards on the table. */
  cards: Cards;
}

/** How the hand ends if `seat` plays the card on `bit` now. */
export function endingAfter(seat: number, bit: number, trick: OpenTrick, took: number, lost: number): Ending {
  const mine = held[seat];
  const left = 5 - took - lost;
  const wins = beats(bit, trick);
  const suit = trick.suit || SAME_SUIT[bit];
  const best = wins ? bit : trick.best;
  const bestSeat = wins ? seat : trick.bestSeat;
  held[seat] = mine & ~(1 << bit);
  let end: Ending = SET;
  table = trick.cards | (1 << bit);
  if (on(seat, trick.waiting, suit, best, bestSeat, 3 - took, left)) {
    end = MADE;
    table = trick.cards | (1 << bit);
    if (lost === 0 && on(seat, trick.waiting, suit, best, bestSeat, 5 - took, left)) end = ALL_FIVE;
  }
  held[seat] = mine;
  return end;
}

/** Whether a card would take the lead in a trick. */
export const beats = (bit: number, trick: OpenTrick): boolean =>
  trick.suit === 0 || (bit > trick.best && ((trick.suit | TRUMP) & (1 << bit)) !== 0);
