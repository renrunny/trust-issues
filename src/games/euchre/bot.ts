/**
 * Computer players for Euchre, and the hints on people's phones.
 *
 * A computer player gets the very same view as a phone in its chair, so it
 * can't peek. There are three of them. "Easy" plays by rules of thumb, forgets
 * what has been played and slips up now and then. "Normal" plays by the same
 * rules of thumb without the slips. "Sharp" imagines: it deals the cards it
 * can't see at random, many times over, in ways that fit what everybody has
 * called and played so far. It works out how each deal would end (see
 * solver.ts), and takes the move that wins the game most often.
 *
 * Cards are bits here, in the two layouts that solver.ts explains. Seats are
 * plain numbers. A "place" is a seat counted from the dealer's left: 0 bids
 * first and usually leads, 3 is the dealer.
 */

import { pickOne, seededRng, type Rng } from "@/game/rng";
import { cardName, DECK, isLeft, isRight, isTrump, power, printedSuit, rankOf, SUIT_NAMES, SUITS, suitIn, twin, type Card, type Suit } from "./cards";
import { leftOf, partnerOf, teamOf, type HouseRules, type Move, type Seat } from "./engine";
import {
  ALL,
  ALL_FIVE,
  bitOf,
  cardAt,
  cardsOf,
  count,
  ending,
  endingAfter,
  lay,
  MADE,
  ranked,
  rankedBit,
  SAME_SUIT,
  SET,
  setOf,
  spent,
  topBit,
  TRUMP,
  type Cards,
  type Ending,
  type Trickle,
} from "./solver";
import type { TableView } from "./view";

export type Skill = "easy" | "normal" | "sharp";

export interface Hint {
  move: Move;
  /** One short sentence for somebody who is new to the game. */
  why: string;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const T = (): any => (globalThis as any).T ?? {};

/** What this seat should do, or null when there is nothing for it to decide. Always a legal move. */
export function chooseMove(view: TableView, rng: Rng, skill: Skill): Move | null {
  const known = readTable(view);
  if (!known) return null;
  if (skill === "sharp") return imagine(known, seededRng(Math.floor(rng() * 2 ** 32)), SHARP) ?? byThumb(known, rng, false);
  return byThumb(known, rng, skill === "easy");
}

/* ------------------------------------------------------------------ */
/* What a seat knows                                                   */
/* ------------------------------------------------------------------ */

/** Where a card nobody has shown can be: one of the four hands, among the three undealt cards, or buried. */
const KITTY = 4;
const BURIED = 5;
const PLACES = [0, 1, 2, 3, KITTY, BURIED];

/** A view, boiled down to bits. Sets are in the plain layout. */
interface Known {
  view: TableView;
  me: Seat;
  hand: Cards;
  /** The turned card's bit, and its suit's place in `SUITS`. */
  up: number;
  upSuit: number;
  dealer: Seat;
  /** Trump's place in `SUITS`, or -1 while nobody has made it. */
  trump: number;
  /** Seats that sit this hand out, one bit each. */
  out: number;
  /** What each seat has played so far. */
  played: Cards[];
  /** Cards that could be in more than one place, as far as this seat knows. */
  loose: Cards;
  /** How many loose cards each place holds, and which ones it may hold. */
  room: number[];
  may: Cards[];
  prizes: number[][];
  moments?: Moment[];
}

/** Which cards count as a suit, for each trump: `COUNTS_AS[trump][suit]`, in the plain layout. */
const COUNTS_AS: readonly (readonly Cards[])[] = SUITS.map((trump) => SUITS.map((suit) => setOf(DECK.filter((c) => suitIn(c, trump) === suit))));
const LOW_CARDS: Cards = setOf(DECK.filter((c) => rankOf(c) === "9" || rankOf(c) === "T"));

/** Null when it isn't this seat's turn. */
function readTable(view: TableView): Known | null {
  const { me, up } = view;
  if (!me?.can || !up) return null;
  const trump = view.trump === null ? -1 : SUITS.indexOf(view.trump);
  const hand = setOf(me.hand);
  const upBit = bitOf(up);
  const played: Cards[] = [0, 0, 0, 0];
  const may: Cards[] = [ALL, ALL, ALL, ALL, view.farmer === null ? ALL : LOW_CARDS, ALL];
  for (const plays of [...view.tricks.map((t) => t.plays), view.trick]) {
    for (const { seat, card } of plays) {
      played[seat] |= 1 << bitOf(card);
      // Whoever didn't follow suit has none of that suit left.
      const led = suitIn(plays[0].card, view.trump);
      if (suitIn(card, view.trump) !== led) may[seat] &= ~COUNTS_AS[trump][SUITS.indexOf(led)];
    }
  }
  const all = played[0] | played[1] | played[2] | played[3];
  const taken = view.upState === "taken";
  let loose = ALL & ~hand & ~all & ~(1 << upBit);
  if (me.buried) loose &= ~(1 << bitOf(me.buried));
  if (me.swapped) loose &= ~setOf(me.swapped);
  const room = view.counts.map((n, seat) => (seat === me.seat ? 0 : n));
  room.push(me.swapped ? 0 : 3, taken && me.seat !== view.dealer && view.phase !== "discard" ? 1 : 0);
  if (taken && me.seat !== view.dealer && !(all & (1 << upBit))) {
    // The dealer took it, and has it still unless it was the card to be buried.
    loose |= 1 << upBit;
    for (let place = 0; place < 5; place++) if (place !== view.dealer) may[place] &= ~(1 << upBit);
  }
  const out = view.out.reduce((set: number, seat) => set | (1 << seat), 0);
  return { view, me: me.seat, hand, up: upBit, upSuit: SUITS.indexOf(printedSuit(up)), dealer: view.dealer, trump, out, played, loose, room, may, prizes: [] };
}

const placeOf = (seat: number, dealer: number): number => (seat - dealer + 3) & 3;

/* ------------------------------------------------------------------ */
/* Rules of thumb: calling                                             */
/* ------------------------------------------------------------------ */

/**
 * What a hand is worth to whoever makes trump with it, in points: about -2 for
 * a hopeless one, 1 for one that makes it, 2 for one that takes everything.
 * The numbers were fitted to 400,000 hands played out by the solver.
 */
const WORTH = {
  /** Nine, ten, queen, king, ace, left bower, right bower. */
  trumps: [0.03, 0.04, 0.06, 0.13, 0.25, 0.45, 0.94],
  /** On top of that, for how many there are: none to five. */
  length: [-1.4, -1, -0.69, -0.15, 0.17, 0.61],
  ace: 0.43,
  king: 0.1,
  /** Holding one, two or three suits besides trump. The fewer, the sooner there is something to trump. */
  sides: [0, 0.03, -0.2, -0.5],
  /** For the four places in round one, then round two. */
  place: [-0.17, 0.46, -0.21, -0.23, 0.27, -0.23, 0.29, -0.23],
  /** What the turned card adds when it goes to the partner, or to the other team. */
  upToPartner: [-0.13, -0.11, 0, -0.09, -0.02, 0.1, 0.71],
  upToOthers: [0.09, 0.04, 0, 0.03, 0, -0.06, -0.49],
};
/** The same for playing alone, where only all five tricks are worth much (4 points). */
const WORTH_ALONE = {
  trumps: [0.11, 0.11, 0.16, 0.25, 0.4, 0.64, 1.09],
  length: [-3, -2.5, -1.83, -0.75, 0.24, 1.54],
  ace: 0.85,
  king: 0.32,
  sides: [0, -0.5, -0.86, -0.99],
  place: [0.01, 0.06, -0.49, -0.14, 0.3, -0.18, -0.19, -0.16],
  upToPartner: [0, 0, 0, 0, 0, 0, 0],
  upToOthers: [0, 0, 0, 0, 0, 0, 0],
};

/** What each holding in trump is worth, looked up by its seven bits. */
const trumpWorth = (worth: typeof WORTH): number[] =>
  Array.from({ length: 128 }, (_, seven) => worth.trumps.reduce((sum, w, i) => sum + (seven & (1 << i) ? w : 0), worth.length[Math.min(5, count(seven))]));
const TRUMP_WORTH = trumpWorth(WORTH);
const TRUMP_WORTH_ALONE = trumpWorth(WORTH_ALONE);
const ACES: Cards = (1 << 5) | (1 << 11) | (1 << 16);
const KINGS: Cards = (1 << 4) | (1 << 10) | (1 << 15);

/** `hand` is ranked for the trump in question. `up` is the turned card's own strength in trump (0 to 6), in round one. */
function worthOf(hand: Cards, alone: boolean, place: number, round: 1 | 2, up: number): number {
  const w = alone ? WORTH_ALONE : WORTH;
  const sides = (hand & 0x3f ? 1 : 0) + (hand & 0xfc0 ? 1 : 0) + (hand & 0x1f000 ? 1 : 0);
  let sum = (alone ? TRUMP_WORTH_ALONE : TRUMP_WORTH)[hand >> 17] + w.sides[sides] + w.place[round === 1 ? place : place + 4];
  sum += w.ace * count(hand & ACES) + w.king * count(hand & KINGS);
  if (round === 1 && place !== 3) sum += place === 1 ? w.upToPartner[up] : w.upToOthers[up];
  return sum;
}

/** How much a hand has to be worth before a sensible player calls it: round one by place, then round two. */
const ENOUGH = [0.45, 0.35, 0.45, 0.15, 0.2, 0.25, 0.3, 0.3];
/** How much better than playing it together a loner has to look. */
const ALONE_MARGIN = 0.4;

/** The card a sensible dealer buries, in the ranked layout: something low, and better still the only one of its suit. */
function buryBit(six: Cards): number {
  const plain = six & ~TRUMP;
  if (!plain) return topBit(six & -six);
  let worst = -1;
  let least = 99;
  for (let rest = plain; rest; rest &= rest - 1) {
    const bit = topBit(rest & -rest);
    const height = heightOf(bit);
    const value = height + (height === 5 ? 6 : 0) - (count(six & SAME_SUIT[bit]) === 1 ? 3.5 : 0);
    if (value < least) {
      least = value;
      worst = bit;
    }
  }
  return worst;
}

/** From 0 for a nine to 5 for an ace, and 6 and 7 for the bowers. */
const heightOf = (bit: number): number => (bit < 12 ? bit % 6 : bit < 17 ? bit - 12 + (bit > 13 ? 1 : 0) : bit < 19 ? bit - 17 : bit - 16);

/** A call as a number: -1 to pass, otherwise the suit's place in `SUITS`, plus 4 to go alone. */
type CallCode = number;
const PASS: CallCode = -1;
const ALONE = 4;

/** How keen a hand is to call: above 0 a sensible player does. */
function keenness(hand: Cards, suit: number, place: number, round: 1 | 2, up: number): number {
  const mine = ranked(hand, suit);
  return worthOf(mine, false, place, round, up) - ENOUGH[round === 1 ? place : place + 4];
}

/** What a sensible player calls with this hand (in the plain layout). `slip` makes the judgement a little off. */
function thumbCall(hand: Cards, place: number, round: 1 | 2, upBit: number, suits: readonly number[], stuck: boolean, onlyAlone: boolean, slip = 0): CallCode {
  const up = round === 1 ? rankedBit(DECK[upBit], (upBit / 6) | 0) - 17 : 0;
  let best: CallCode = PASS;
  let most = stuck ? -99 : 0;
  for (const suit of suits) {
    let mine = ranked(hand, suit);
    if (round === 1 && place === 3) {
      mine |= 1 << (up + 17);
      mine &= ~(1 << buryBit(mine));
    }
    const together = worthOf(mine, false, place, round, up);
    const alone = worthOf(mine, true, place, round, up);
    const goAlone = alone > together + ALONE_MARGIN;
    const keen = (onlyAlone ? alone : together) - ENOUGH[round === 1 ? place : place + 4] + slip;
    if (keen > most) {
      most = keen;
      best = suit + (goAlone || onlyAlone ? ALONE : 0);
    }
  }
  return best;
}

/* ------------------------------------------------------------------ */
/* Rules of thumb: playing                                             */
/* ------------------------------------------------------------------ */

/** What somebody looks at before playing a card. Sets are in the ranked layout. */
interface Glance {
  seat: number;
  hand: Cards;
  /** Cards that nobody else can still have, as far as this seat knows. */
  gone: Cards;
  trick: Trickle;
  maker: number;
  alone: boolean;
  /** Suits that have been led before. The second time round, somebody may well trump. */
  led: Cards;
  /** Tricks still to be decided, with this one. */
  left: number;
}

const NOTHING: Trickle = { suit: 0, best: -1, bestSeat: 0, waiting: 0, cards: 0 };

/** The bit of the card a sensible player plays. */
function thumbPlay(g: Glance): number {
  const legal = g.hand & g.trick.suit || g.hand;
  if (!(legal & (legal - 1))) return topBit(legal);
  return g.trick.suit ? thumbFollow(g, legal) : thumbLead(g);
}

/** Whether nothing that is still out can beat this card in its own suit. */
const isBoss = (bit: number, gone: Cards): boolean => !(SAME_SUIT[bit] & ~gone & -(2 << bit));

function thumbLead(g: Glance): number {
  const trumps = g.hand & TRUMP;
  const plain = g.hand & ~TRUMP;
  if (!plain) return topBit(trumps);
  const abroad = count(TRUMP & ~g.gone);
  const making = ((g.seat ^ g.maker) & 1) === 0;
  if (trumps && abroad) {
    const top = topBit(trumps);
    // The makers want trump gone: the maker has the most, and a partner's lead helps to find the rest.
    if (g.seat === g.maker && (isBoss(top, g.gone) || count(trumps) >= 3)) return top;
    if (making && g.seat !== g.maker && !(g.led & TRUMP)) return top;
  }
  // A card that can't be beaten, from the suit the others are likeliest to have.
  let best = -1;
  let most = -1;
  for (let rest = plain; rest; rest &= rest - 1) {
    const bit = topBit(rest & -rest);
    if (!isBoss(bit, g.gone)) continue;
    const abroadHere = count(SAME_SUIT[bit] & ~g.gone) - (g.led & SAME_SUIT[bit] ? 3 : 0);
    if (abroadHere > most) {
      most = abroadHere;
      best = bit;
    }
  }
  if (best >= 0) return best;
  if (trumps && !abroad) return topBit(trumps);
  if (trumps && making && isBoss(topBit(trumps), g.gone)) return topBit(trumps);
  // Nothing sure. The highest card of the shortest suit might hold, and leaves room to trump later.
  let value = -99;
  for (let rest = plain; rest; rest &= rest - 1) {
    const bit = topBit(rest & -rest);
    const here = heightOf(bit) - 1.5 * count(plain & SAME_SUIT[bit]) - (g.led & SAME_SUIT[bit] ? 1 : 0);
    if (here > value) {
      value = here;
      best = bit;
    }
  }
  return best;
}

function thumbFollow(g: Glance, legal: Cards): number {
  const { suit, best, bestSeat, waiting } = g.trick;
  const winners = legal & (suit | TRUMP) & -(2 << best);
  if (!winners) return cheapest(g, legal);
  const cheap = topBit(winners & -winners);
  const partners = ((bestSeat ^ g.seat) & 1) === 0;
  if (waiting === 0) return partners ? cheapest(g, legal) : cheap;
  const following = (legal & suit) !== 0;
  if (partners) {
    // A partner who looks like holding on to it doesn't need help.
    if (isBoss(best, g.gone) || (best < 17 && heightOf(best) === 5)) return cheapest(g, legal);
    if (best >= 17) return cheapest(g, legal);
    if (following) return heightOf(topBit(winners)) > heightOf(best) + 1 ? topBit(winners) : cheapest(g, legal);
    return g.left === 1 || heightOf(best) < 4 ? cheap : cheapest(g, legal);
  }
  if (following) return suit === TRUMP && !isBoss(topBit(winners), g.gone) ? cheap : topBit(winners);
  return cheap;
}

/** The card a hand misses least. */
function cheapest(g: Glance, legal: Cards): number {
  let worst = -1;
  let least = 99;
  const trumps = (g.hand & TRUMP) !== 0;
  for (let rest = legal; rest; rest &= rest - 1) {
    const bit = topBit(rest & -rest);
    let value = heightOf(bit);
    if (bit >= 17) value += 20;
    else {
      if (isBoss(bit, g.gone)) value += 6;
      // The last card of a suit is worth losing: next time it can be trumped.
      if (trumps && count(g.hand & SAME_SUIT[bit]) === 1) value -= 2;
    }
    if (value < least) {
      least = value;
      worst = bit;
    }
  }
  return worst;
}

/** The trick on the table, for the seat that plays next. */
function trickOf(view: TableView, trump: number): Trickle {
  const [first] = view.trick;
  if (!first) return { ...NOTHING, waiting: 3 - view.out.length };
  const suit = SAME_SUIT[rankedBit(first.card, trump)];
  let best = -1;
  let bestSeat = 0;
  let cards = 0;
  for (const { seat, card } of view.trick) {
    const bit = rankedBit(card, trump);
    cards |= 1 << bit;
    if (bit > best && (1 << bit) & (suit | TRUMP)) {
      best = bit;
      bestSeat = seat;
    }
  }
  return { suit, best, bestSeat, cards, waiting: 3 - view.out.length - view.trick.length };
}

function glance(known: Known, forgetful: boolean): Glance {
  const { view, trump, me } = known;
  // Everything this seat has seen that nobody can play any more. Somebody forgetful only sees what is in front of them.
  const gone = forgetful ? known.hand | setOf(view.trick.map((p) => p.card)) : ALL & ~known.loose;
  return {
    seat: me,
    hand: ranked(known.hand, trump),
    gone: ranked(gone, trump),
    trick: trickOf(view, trump),
    maker: view.maker!,
    alone: view.alone,
    led: view.tricks.reduce((set, t) => set | SAME_SUIT[rankedBit(t.plays[0].card, trump)], 0),
    left: 5 - view.tricks.length,
  };
}

/* ------------------------------------------------------------------ */
/* Easy and normal                                                     */
/* ------------------------------------------------------------------ */

function byThumb(known: Known, rng: Rng, easy: boolean): Move {
  const { view, hand, trump, me } = known;
  const can = view.me!.can!;
  // How far off an easy player's judgement of its hand is, in points.
  const slip = easy ? (rng() - 0.5) * 1.2 : 0;
  if (can.play) {
    const g = glance(known, easy);
    const bit = thumbPlay(g);
    const card = cardAt(bit, trump);
    if (easy && can.play.length > 1 && rng() < 0.2) {
      const other = pickOne(can.play, rng);
      // Slips are fine, but not trumping a partner who had the trick already.
      if (!spoils(view, other)) return { t: "play", card: other };
    }
    return { t: "play", card: can.play.includes(card) ? card : can.play[0] };
  }
  if (can.discard) return { t: "discard", card: cardAt(buryBit(ranked(hand, trump)), trump) };
  if (can.defend) return { t: "defend", alone: !easy && holdsLoner(ranked(hand, trump)) };
  if (can.farmer) return { t: "farmer" };
  const place = placeOf(me, known.dealer);
  if (can.name) {
    const call = thumbCall(hand, place, 2, known.up, can.name.map((s) => SUITS.indexOf(s)), !can.pass, false, slip);
    return call === PASS ? { t: "pass" } : { t: "name", suit: SUITS[call & 3], alone: call >= ALONE };
  }
  const call = can.order ? thumbCall(hand, place, 1, known.up, [known.upSuit], false, can.order.mustBeAlone, slip) : PASS;
  return call === PASS ? { t: "pass" } : { t: "order", alone: call >= ALONE };
}

/** Whether a hand can expect three tricks against a loner without any help: both bowers and more besides. */
const holdsLoner = (hand: Cards): boolean => count(hand & TRUMP) >= 3 && (hand >> 22 & 3) === 3;

/** Whether this card would take a trick away from a partner who is winning it. */
function spoils(view: TableView, card: Card): boolean {
  if (!view.trick.length) return false;
  const led = suitIn(view.trick[0].card, view.trump);
  const best = view.trick.reduce((a, b) => (power(b.card, view.trump, led) > power(a.card, view.trump, led) ? b : a));
  return best.seat === partnerOf(view.me!.seat) && power(card, view.trump, led) > power(best.card, view.trump, led);
}

/* ------------------------------------------------------------------ */
/* How good a score is                                                 */
/* ------------------------------------------------------------------ */

/** How often a hand gives the dealer's team, or the other one, this many points. Counted in scripts/euchre-arena.ts. */
const PER_HAND: readonly { dealers: boolean; points: number; often: number }[] = [
  { dealers: true, points: 1, often: 0.33 },
  { dealers: true, points: 2, often: 0.19 },
  { dealers: true, points: 4, often: 0.02 },
  { dealers: false, points: 1, often: 0.27 },
  { dealers: false, points: 2, often: 0.175 },
  { dealers: false, points: 4, often: 0.015 },
];

const chances = new Map<number, Float64Array>();

/** The chance to win the game from a score, when the next hand is dealt by us or by them. */
function chance(us: number, them: number, target: number, weDeal: boolean): number {
  if (us >= target) return 1;
  if (them >= target) return 0;
  let table = chances.get(target);
  if (!table) {
    // Worked out backwards, from the scores where the game is nearly over. The deal goes to the other team every time.
    table = new Float64Array(target * target * 2);
    chances.set(target, table);
    for (let a = target - 1; a >= 0; a--) {
      for (let b = target - 1; b >= 0; b--) {
        for (const deals of [true, false]) {
          let sum = 0;
          for (const { dealers, points, often } of PER_HAND) {
            sum += often * (dealers === deals ? chance(a + points, b, target, !deals) : chance(a, b + points, target, !deals));
          }
          table[(a * target + b) * 2 + (deals ? 1 : 0)] = sum;
        }
      }
    }
  }
  return table[(us * target + them) * 2 + (weDeal ? 1 : 0)];
}

/** What each ending is worth to this seat's team: [set, made, all five]. */
function prizes(known: Known, maker: number, alone: boolean, loneDefender: boolean): number[] {
  return (known.prizes[(maker & 1) + (alone ? 2 : 0) + (loneDefender ? 4 : 0)] ??= prizes2(known, maker, alone, loneDefender));
}
function prizes2(known: Known, maker: number, alone: boolean, loneDefender: boolean): number[] {
  const { score, rules, dealer } = known.view;
  const team = teamOf(known.me);
  const ours = teamOf(maker as Seat) === team;
  const weDeal = teamOf(leftOf(dealer)) === team;
  const [us, them] = [score[team], score[1 - team]];
  const worth = (makers: number, others: number) => chance(us + (ours ? makers : others), them + (ours ? others : makers), rules.target, weDeal);
  return [worth(0, loneDefender ? 4 : 2), worth(1, 0), worth(alone ? 4 : 2, 0)];
}

/* ------------------------------------------------------------------ */
/* Sharp: dealing the cards it can't see                               */
/* ------------------------------------------------------------------ */

/** How hard to think. */
interface Effort {
  /** Deals to make up, and how many of those to keep. The likelier ones are kept more often. */
  tries: number;
  keep: number;
  /** Stop after this much work in the solver, whatever else. */
  limit: number;
}

const SHARP: Effort = { tries: 2400, keep: 300, limit: 400_000 };

/** Made-up deals: six numbers each, the four hands, the kitty and the buried card, in the plain layout. */
interface Deals {
  sets: Int32Array;
  /** Which of them to use. A likely one may be there twice. */
  use: Int32Array;
}

function makeDeals(known: Known, rng: Rng, effort: Effort): Deals | null {
  const { room, may, me, hand } = known;
  // The cards with the fewest places to go are dealt first, so that a deal rarely gets stuck.
  const cards = [...bitsOf(known.loose)]
    .map((bit) => ({ bit, places: PLACES.filter((p) => room[p] > 0 && may[p] & (1 << bit)) }))
    .sort((a, b) => a.places.length - b.places.length);
  const bits = Int32Array.from(cards, (c) => 1 << c.bit);
  const from = Int32Array.from(cards, (_, i) => cards.slice(0, i).reduce((n, c) => n + c.places.length, 0));
  const places = Int32Array.from(cards.flatMap((c) => c.places));
  const { tries, keep } = { ...effort, ...T() };
  const sets = new Int32Array(tries * 6);
  const weights = new Float64Array(tries);
  const space = new Int32Array(6);
  let total = 0;
  for (let i = 0; i < tries; i++) {
    const at = i * 6;
    for (let p = 0; p < 6; p++) space[p] = room[p];
    let weight = 1;
    for (let c = 0; c < bits.length && weight; c++) {
      const end = c + 1 < bits.length ? from[c + 1] : places.length;
      let free = 0;
      for (let k = from[c]; k < end; k++) free += space[places[k]];
      // Every free slot is as likely as the next. A card with few choices would come up too often without this.
      weight *= free;
      if (!free) break;
      let k = from[c];
      for (let slot = Math.floor(rng() * free) - space[places[k]]; slot >= 0; ) slot -= space[places[++k]];
      space[places[k]]--;
      sets[at + places[k]] |= bits[c];
    }
    if (!weight) continue;
    sets[at + me] = hand;
    if (!T().flat) weight *= likelihood(known, sets, at);
    weights[i] = weight;
    total += weight;
  }
  if (!(total > 0)) return null;
  // Walk along the weights with even steps.
  const use = new Int32Array(keep);
  let sum = 0;
  let i = -1;
  const start = rng();
  for (let k = 0; k < keep; k++) {
    const goal = ((k + start) / keep) * total;
    while (sum <= goal && i < tries - 1) sum += weights[++i];
    use[k] = i;
  }
  return { sets, use };
}

function* bitsOf(set: Cards): Generator<number> {
  for (let rest = set; rest; rest &= rest - 1) yield topBit(rest & -rest);
}

/** Turns keenness into how often people really call: always is rare, and so is never. */
const often = (keen: number): number => 0.03 + 0.94 / (1 + Math.exp(-(T().steep ?? 5) * keen));

/** How well a made-up deal fits what the others have called and buried. */
function likelihood(known: Known, sets: Int32Array, at: number): number {
  const { view, me, dealer, played, up, upSuit } = known;
  let like = 1;
  const strength = rankedBit(DECK[up], upSuit) - 17;
  const pickedUp = view.upState === "taken";
  for (const call of view.calls) {
    if (call.seat === me) continue;
    const place = placeOf(call.seat, dealer);
    let hand = sets[at + call.seat] | played[call.seat];
    if (call.seat === dealer && pickedUp) hand = (hand | sets[at + BURIED]) & ~(1 << up);
    if (call.round === 1) {
      let mine = ranked(hand, upSuit);
      if (place === 3) {
        mine |= 1 << (strength + 17);
        mine &= ~(1 << buryBit(mine));
      }
      const calls = often(worthOf(mine, false, place, 1, strength) - ENOUGH[place]);
      like *= call.say === "pass" ? 1 - calls : calls;
      if (call.alone) like *= often(worthOf(mine, true, place, 1, strength) - worthOf(mine, false, place, 1, strength) - ALONE_MARGIN);
      continue;
    }
    let most = -99;
    let named = -99;
    for (let suit = 0; suit < 4; suit++) {
      if (suit === upSuit) continue;
      const keen = keenness(hand, suit, place, 2, 0);
      if (keen > most) most = keen;
      if (call.suit === SUITS[suit]) named = keen;
    }
    if (call.say === "pass") like *= 1 - often(most);
    else {
      const stuck = place === 3 && view.rules.stick;
      like *= (stuck ? 1 : often(named)) * (named >= most ? 1 : often(named - most));
      if (call.alone) like *= often(worthOf(ranked(hand, SUITS.indexOf(call.suit!)), true, place, 2, 0) - named - ENOUGH[place + 4] - ALONE_MARGIN);
    }
  }
  if (known.room[BURIED]) {
    const buried = sets[at + BURIED];
    const six = ranked(sets[at + dealer] | played[dealer] | buried, known.trump);
    const bit = topBit(ranked(buried, known.trump));
    if (bit !== buryBit(six)) like *= bit >= 17 ? 0.01 : heightOf(bit) === 5 ? 0.05 : 0.25;
  }
  const odd = T().odd ?? 0;
  if (odd && known.trump >= 0) {
    known.moments ??= momentsOf(known);
    for (const m of known.moments) {
      const g = m.glance;
      g.hand = ranked(sets[at + g.seat], known.trump) | m.since;
      g.gone = m.gone | g.hand;
      const bit = thumbPlay(g);
      if (bit !== m.bit) like *= SAME_SUIT[bit] & (1 << m.bit) && Math.abs(bit - m.bit) === 1 ? (1 + odd) / 2 : odd;
    }
  }
  return like;
}

interface Moment { glance: Glance; since: Cards; gone: Cards; bit: number }
function momentsOf(known: Known): Moment[] {
  const { view, trump, me } = known;
  const out: Moment[] = [];
  const since = [0, 0, 0, 0];
  const tricks = [...view.tricks.map((t) => t.plays), view.trick];
  let gone = 0;
  if (view.upState === "down" || view.upState === "aside") gone |= 1 << rankedBit(DECK[known.up], trump);
  let led = 0;
  tricks.forEach((plays, n) => {
    let suit = 0, best = -1, bestSeat = 0, cards = 0;
    plays.forEach(({ seat, card }, i) => {
      const bit = rankedBit(card, trump);
      if (seat !== me) out.push({ bit, since: 0, gone, glance: { seat, hand: 0, gone: 0, trick: { suit, best, bestSeat, cards, waiting: 3 - view.out.length - i }, maker: view.maker!, alone: view.alone, led, left: 5 - n } });
      if (!i) suit = SAME_SUIT[bit];
      if (bit > best && (1 << bit) & (suit | TRUMP)) { best = bit; bestSeat = seat; }
      cards |= 1 << bit;
      gone |= 1 << bit;
    });
    led |= suit;
  });
  for (const m of out.slice().reverse()) m.since = since[m.glance.seat] |= 1 << m.bit;
  return out;
}

const G: Glance = { seat: 0, hand: 0, gone: 0, trick: { ...NOTHING }, maker: 0, alone: false, led: 0, left: 5 };
const H = [0, 0, 0, 0];
/** Plays the rest of the hand by rule of thumb. */
function rollout(known: Known, seat: number, first: number, trick: Trickle, gone: Cards, led: Cards, out: number, maker: number, alone: boolean, took: number, lost: number): Ending {
  const t = G.trick;
  t.suit = trick.suit; t.best = trick.best; t.bestSeat = trick.bestSeat; t.waiting = trick.waiting; t.cards = trick.cards;
  G.maker = maker; G.alone = alone; G.led = led;
  const players = 4 - (out ? count(out) : 0);
  for (;;) {
    let bit = first;
    first = -1;
    if (bit < 0) {
      G.seat = seat; G.hand = H[seat]; G.gone = gone | H[seat]; G.left = 5 - took - lost;
      bit = thumbPlay(G);
    }
    H[seat] &= ~(1 << bit);
    gone |= 1 << bit;
    if (!t.suit) { t.suit = SAME_SUIT[bit]; t.best = bit; t.bestSeat = seat; }
    else if (bit > t.best && (1 << bit) & (t.suit | TRUMP)) { t.best = bit; t.bestSeat = seat; }
    if (t.waiting-- > 0) {
      do seat = (seat + 1) & 3; while (out & (1 << seat));
      continue;
    }
    if (((t.bestSeat ^ maker) & 1) === 0) took++; else lost++;
    if (lost >= 3) return SET;
    if (took + lost === 5) return took === 5 ? ALL_FIVE : MADE;
    if (lost && took >= 3) return MADE;
    seat = t.bestSeat;
    G.led |= t.suit;
    t.suit = 0; t.best = -1; t.waiting = players - 1;
  }
}

/* ------------------------------------------------------------------ */
/* Sharp: weighing up the moves                                        */
/* ------------------------------------------------------------------ */

/** A move, and what it is worth in one made-up deal: the chance to win the game after it. */
interface Option {
  move: Move;
  value: (sets: Int32Array, at: number) => number;
}

/** The best move over many made-up deals. Null if it couldn't imagine any. */
function imagine(known: Known, rng: Rng, effort: Effort): Move | null {
  const weighed = weigh(known, rng, effort);
  return weighed && weighed.reduce((a, b) => (b.worth > a.worth + 1e-9 ? b : a)).move;
}

/** Every option with what it is worth on average. One that fell far behind is left at -1. */
function weigh(known: Known, rng: Rng, effort: Effort): { move: Move; worth: number }[] | null {
  const options = optionsFor(known);
  if (options.length === 1) return [{ move: options[0].move, worth: 0 }];
  const deals = makeDeals(known, rng, effort);
  if (!deals) return null;
  const sums = options.map(() => 0);
  const out = options.map(() => false);
  let work = 0;
  let n = 0;
  spent();
  while (n < deals.use.length && work < effort.limit) {
    for (let o = 0; o < options.length; o++) if (!out[o]) sums[o] += options[o].value(deals.sets, deals.use[n] * 6);
    n++;
    work += spent();
    if (n === (T().after ?? 40)) {
      const top = Math.max(...sums);
      for (let o = 0; o < options.length; o++) out[o] = sums[o] < top - (T().gap ?? 0.06) * n;
      if (out.filter((x) => !x).length === 1) break;
    }
  }
  return options.map(({ move }, o) => ({ move, worth: out[o] ? -1 : sums[o] / n }));
}

function optionsFor(known: Known): Option[] {
  const { view, me, trump, dealer } = known;
  const can = view.me!.can!;
  if (can.play) return playOptions(known, can.play);
  if (can.discard) {
    const prize = prizes(known, view.maker!, view.alone, false);
    const leader = firstToLead(dealer, known.out);
    return usefulDiscards(known).map((bit) => ({
      move: { t: "discard", card: cardAt(bit, trump) },
      value: (sets, at) => {
        const hands = [0, 1, 2, 3].map((s) => ranked(sets[at + s], trump));
        hands[dealer] &= ~(1 << bit);
        lay(hands[0], hands[1], hands[2], hands[3], known.out, view.maker! & 1);
        return prize[ending(leader, 0, 0)];
      },
    }));
  }
  if (can.defend) {
    return [false, true].map((alone) => {
      const out = known.out | (alone ? 1 << partnerOf(me) : 0);
      const prize = prizes(known, view.maker!, true, alone);
      return {
        move: { t: "defend", alone },
        value: (sets, at) => {
          lay(ranked(sets[at], trump), ranked(sets[at + 1], trump), ranked(sets[at + 2], trump), ranked(sets[at + 3], trump), out, view.maker! & 1);
          return prize[ending(firstToLead(dealer, out), 0, 0)];
        },
      };
    });
  }
  return callOptions(known);
}

function firstToLead(dealer: number, out: number): number {
  let seat = (dealer + 1) & 3;
  while (out & (1 << seat)) seat = (seat + 1) & 3;
  return seat;
}

/** Trump is never worth burying while there is something else. */
function usefulDiscards(known: Known): number[] {
  const six = ranked(known.hand, known.trump);
  const from = six & ~TRUMP || six & -six;
  const first = buryBit(six);
  return [first, ...[...bitsOf(from)].filter((bit) => bit !== first)];
}

function playOptions(known: Known, cards: readonly Card[]): Option[] {
  const { view, me, trump, out } = known;
  const trick = trickOf(view, trump);
  const makers = view.maker! & 1;
  const took = view.tookBy[makers];
  const lost = view.tookBy[1 - makers];
  const prize = prizes(known, view.maker!, view.alone, view.loneDefender !== null);
  const favourite = thumbPlay(glance(known, false));
  const bits = cards.map((card) => rankedBit(card, trump)).sort((a, b) => Number(b === favourite) - Number(a === favourite));
  let laid = -1;
  let base = 0;
  let ledBefore = 0;
  for (const p of [...view.tricks.flatMap((t) => t.plays), ...view.trick]) base |= 1 << rankedBit(p.card, trump);
  if (view.upState !== "taken") base |= 1 << rankedBit(DECK[known.up], trump);
  for (const t of view.tricks) ledBefore |= SAME_SUIT[rankedBit(t.plays[0].card, trump)];
  return bits.map((bit) => ({
    move: { t: "play", card: cardAt(bit, trump) },
    value: (sets, at) => {
      // The same deal serves for every card, and so does what the solver learnt about it.
      if (laid !== at) lay(ranked(sets[at], trump), ranked(sets[at + 1], trump), ranked(sets[at + 2], trump), ranked(sets[at + 3], trump), out, makers);
      laid = at;
      const mix = T().mix ?? 0;
      let v = 0;
      if (mix < 1) v += (1 - mix) * prize[endingAfter(me, bit, trick, took, lost)];
      if (mix > 0) {
        for (let q = 0; q < 4; q++) H[q] = ranked(sets[at + q], trump);
        v += mix * prize[rollout(known, me, bit, trick, base, ledBefore, out, view.maker!, view.alone, took, lost)];
      }
      return v;
    },
  }));
}

/** Calling: every suit that can be made trump, together or alone, against passing. */
function callOptions(known: Known): Option[] {
  const { view, me, up, upSuit, dealer } = known;
  const can = view.me!.can!;
  const options: Option[] = [];
  const place = placeOf(me, dealer);
  if (can.pass) options.push({ move: { t: "pass" }, value: (sets, at) => callOn(known, sets, at, view.phase === "order" ? place + 1 : place + 5) });
  const add = (move: Move, suit: number, alone: boolean) => {
    options.push({ move, value: (sets, at) => settle(known, sets, at, me, suit, alone) });
  };
  if (can.order) {
    if (!can.order.mustBeAlone) add({ t: "order", alone: false }, upSuit, false);
    add({ t: "order", alone: true }, upSuit, true);
  }
  for (const suit of can.name ?? []) {
    add({ t: "name", suit, alone: false }, SUITS.indexOf(suit), false);
    add({ t: "name", suit, alone: true }, SUITS.indexOf(suit), true);
  }
  if (can.farmer) {
    const out = setOf(can.farmer);
    options.push({
      move: { t: "farmer" },
      value: (sets, at) => {
        const [mine, kitty] = [sets[at + me], sets[at + KITTY]];
        sets[at + me] = (mine & ~out) | kitty;
        sets[at + KITTY] = out;
        const value = callOn(known, sets, at, place);
        sets[at + me] = mine;
        sets[at + KITTY] = kitty;
        return value;
      },
    });
  }
  void up;
  return options;
}

/** Lets everyone from `turn` on call by rule of thumb. Turns 0 to 3 are round one, 4 to 7 round two. */
function callOn(known: Known, sets: Int32Array, at: number, turn: number): number {
  const { view, dealer, up, upSuit } = known;
  const { rules } = view;
  for (let t = turn; t < 8; t++) {
    const place = t & 3;
    const seat = (dealer + 1 + place) & 3;
    const stuck = t === 7 && rules.stick;
    const call =
      t < 4
        ? thumbCall(sets[at + seat], place, 1, up, [upSuit], false, rules.partnerAlone && place === 1)
        : thumbCall(sets[at + seat], place, 2, up, SECOND_SUITS[upSuit], stuck, false);
    if (call !== PASS) return settle(known, sets, at, seat, call & 3, call >= ALONE);
  }
  const team = teamOf(known.me);
  return chance(view.score[team], view.score[1 - team], rules.target, teamOf(leftOf(dealer)) === team);
}

/** For each turned suit, the three that are left. */
const SECOND_SUITS = [0, 1, 2, 3].map((up) => [0, 1, 2, 3].filter((s) => s !== up));

/** What a deal is worth once somebody has made trump. */
function settle(known: Known, sets: Int32Array, at: number, maker: number, suit: number, alone: boolean): number {
  const { dealer, up, upSuit, view } = known;
  const hands = [ranked(sets[at], suit), ranked(sets[at + 1], suit), ranked(sets[at + 2], suit), ranked(sets[at + 3], suit)];
  const out = alone ? 1 << (maker ^ 2) : 0;
  if (view.phase === "order" && suit === upSuit) {
    hands[dealer] |= 1 << rankedBit(DECK[up], suit);
    hands[dealer] &= ~(1 << buryBit(hands[dealer]));
  }
  const prize = prizes(known, maker, alone, false);
  const mix = T().bidmix ?? 0;
  let v = 0;
  if (mix < 1) {
    lay(hands[0], hands[1], hands[2], hands[3], out, maker & 1);
    v += (1 - mix) * prize[ending(firstToLead(dealer, out), 0, 0)];
  }
  if (mix > 0) {
    for (let q = 0; q < 4; q++) H[q] = hands[q];
    v += mix * prize[rollout(known, firstToLead(dealer, out), -1, { ...NOTHING, waiting: alone ? 2 : 3 }, suit === upSuit ? 0 : 1 << rankedBit(DECK[up], suit), 0, out, maker, alone, 0, 0)];
  }
  return v;
}

/* ------------------------------------------------------------------ */
/* Hints                                                               */
/* ------------------------------------------------------------------ */

export function hintFor(view: TableView, rng: Rng): Hint | null {
  const move = chooseMove(view, rng, "sharp");
  return move && { move, why: "TODO" };
}

export const _dev = { weigh, byThumb, glance, thumbPlay, chance, readTable, imagine, thumbCall, worthOf, WORTH, ENOUGH, optionsFor, makeDeals, cardName, isLeft, isRight, isTrump, SUIT_NAMES, twin, cardsOf, MADE, SET, ALL_FIVE };
export type _x = Ending | HouseRules | Suit;
