/**
 * Computer players for Euchre, and the hints on people's phones.
 *
 * A computer player gets the very same view as a phone in its chair, so it
 * can't peek. There are three of them. "Easy" plays by rules of thumb, forgets
 * what has been played and slips up now and then. "Normal" plays by the same
 * rules of thumb without the slips. "Sharp" imagines: it deals the cards it
 * can't see at random, many times over, in ways that fit what everybody has
 * called and played so far. It works out how each deal would end, and takes
 * the move that wins the game most often.
 *
 * Cards are bits here, in the two layouts that solver.ts explains. Seats are
 * plain numbers. A "place" is a seat counted from the dealer's left: 0 bids
 * first and usually leads, 3 is the dealer.
 */

import { pickOne, seededRng, type Rng } from "@/game/rng";
import { cardName, DECK, isLeft, isRight, isTrump, power, printedSuit, rankOf, SUIT_NAMES, SUITS, suitIn, twin, type Card, type Suit } from "./cards";
import { leftOf, partnerOf, teamOf, type Move, type Seat } from "./engine";
import {
  ALL,
  ALL_FIVE,
  beats,
  bitOf,
  cardAt,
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
  type OpenTrick,
} from "./solver";
import type { TableView } from "./view";

export type Skill = "easy" | "normal" | "sharp";

export interface Hint {
  move: Move;
  /** One short sentence for somebody who is new to the game. */
  why: string;
}

/** What this seat should do, or null when there is nothing for it to decide. Always a legal move. */
export function chooseMove(view: TableView, rng: Rng, skill: Skill): Move | null {
  const known = readTable(view);
  if (!known) return null;
  return (skill === "sharp" && imagine(known, rng, SHARP)) || byThumb(known, rng, skill === "easy");
}

/* ------------------------------------------------------------------ */
/* What a seat knows                                                   */
/* ------------------------------------------------------------------ */

/** Places for a card besides the four hands: among the three nobody was dealt, or buried by the dealer. */
const KITTY = 4;
const BURIED = 5;

/** A view, boiled down to bits. Sets are in the plain layout. */
interface Known {
  view: TableView;
  me: Seat;
  hand: Cards;
  dealer: Seat;
  /** The turned card's bit, and its suit's place in `SUITS`. */
  up: number;
  upSuit: number;
  /** Trump's place in `SUITS`, or -1 while nobody has made it. */
  trump: number;
  /** Seats that sit this hand out, one bit each. */
  out: number;
  /** What each seat has played so far. */
  played: Cards[];
  /** Cards that could be in more than one place, as far as this seat knows. */
  loose: Cards;
  /** For each place: how many loose cards it holds, and which ones it may hold. */
  room: number[];
  may: Cards[];
  /** See `prizes`. */
  prizes: number[][];
}

/** Which cards count as a suit: `COUNTS_AS[trump][suit]`. */
const COUNTS_AS: readonly (readonly Cards[])[] = SUITS.map((trump) => SUITS.map((suit) => setOf(DECK.filter((c) => suitIn(c, trump) === suit))));
const NINES_AND_TENS: Cards = setOf(DECK.filter((c) => rankOf(c) === "9" || rankOf(c) === "T"));

/** Null when it isn't this seat's turn. */
function readTable(view: TableView): Known | null {
  const { me, dealer, upState } = view;
  if (!me?.can || !view.up) return null;
  const trump = view.trump === null ? -1 : SUITS.indexOf(view.trump);
  const hand = setOf(me.hand);
  const up = bitOf(view.up);
  const played: Cards[] = [0, 0, 0, 0];
  // Whoever swapped a farmer's hand left three nines and tens behind.
  const may: Cards[] = [ALL, ALL, ALL, ALL, view.farmer === null ? ALL : NINES_AND_TENS, ALL];
  for (const plays of [...view.tricks.map((t) => t.plays), view.trick]) {
    for (const { seat, card } of plays) {
      played[seat] |= 1 << bitOf(card);
      // Whoever didn't follow suit has none of that suit left.
      const led = suitIn(plays[0].card, view.trump);
      if (suitIn(card, view.trump) !== led) may[seat] &= ~COUNTS_AS[trump][SUITS.indexOf(led)];
    }
  }
  const all = played[0] | played[1] | played[2] | played[3];
  let loose = ALL & ~hand & ~all & ~(1 << up) & ~setOf(me.swapped ?? []) & ~setOf(me.buried ? [me.buried] : []);
  const room = view.counts.map((n, seat) => (seat === me.seat ? 0 : n));
  const tookUp = upState === "taken" && me.seat !== dealer;
  room.push(me.swapped ? 0 : 3, tookUp ? 1 : 0);
  if (tookUp && !(all & (1 << up))) {
    // The dealer has the turned card still, unless it was the one to be buried.
    loose |= 1 << up;
    for (let place = 0; place < BURIED; place++) if (place !== dealer) may[place] &= ~(1 << up);
  }
  const out = view.out.reduce((set: number, seat) => set | (1 << seat), 0);
  return { view, me: me.seat, hand, dealer, up, upSuit: SUITS.indexOf(printedSuit(view.up)), trump, out, played, loose, room, may, prizes: [] };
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
const TOGETHER = {
  /** Nine, ten, queen, king, ace, left bower, right bower. */
  trumps: [0.03, 0.04, 0.06, 0.13, 0.25, 0.45, 0.94],
  /** On top of that, for how many there are: none to five. */
  length: [-1.4, -1, -0.69, -0.15, 0.17, 0.61],
  /** Outside trump. */
  ace: 0.43,
  king: 0.1,
  /** For holding none, one, two or three suits besides trump. The fewer, the sooner there is something to trump. */
  sides: [0, 0.03, -0.2, -0.5],
  /** For the four places in round one, then round two. */
  place: [-0.17, 0.46, -0.21, -0.23, 0.27, -0.23, 0.29, -0.23],
  /** What the turned card does to it: nine, ten, (jack,) queen, king, ace, right bower. */
  upToPartner: [-0.13, -0.11, -0.09, -0.02, 0.1, 0, 0.71],
  upToOthers: [0.09, 0.04, 0.03, 0, -0.06, 0, -0.49],
};
/** The same for playing alone, where all five tricks are worth 4 and anything less hardly pays. */
const ALONE: typeof TOGETHER = {
  trumps: [0.11, 0.11, 0.16, 0.25, 0.4, 0.64, 1.09],
  length: [-3, -2.5, -1.83, -0.75, 0.24, 1.54],
  ace: 0.85,
  king: 0.32,
  sides: [0, -0.5, -0.86, -0.99],
  place: [0.01, 0.06, -0.49, -0.14, 0.3, -0.18, -0.19, -0.16],
  upToPartner: [0, 0, 0, 0, 0, 0, 0],
  upToOthers: [0, 0, 0, -0.09, -0.11, 0, -0.24],
};

/** What every holding in trump is worth, looked up by its seven bits. */
const inTrump = (worth: typeof TOGETHER): number[] =>
  Array.from({ length: 128 }, (_, seven) => worth.trumps.reduce((sum, w, i) => sum + (seven & (1 << i) ? w : 0), worth.length[Math.min(5, count(seven))]));
const TRUMPS_TOGETHER = inTrump(TOGETHER);
const TRUMPS_ALONE = inTrump(ALONE);
const ACES: Cards = (1 << 5) | (1 << 11) | (1 << 16);
const KINGS: Cards = (1 << 4) | (1 << 10) | (1 << 15);

type Round = 1 | 2;

/** `hand` and the turned card's bit are ranked for the suit in question. */
function worthOf(hand: Cards, alone: boolean, place: number, round: Round, up: number): number {
  const w = alone ? ALONE : TOGETHER;
  const sides = (hand & 0x3f ? 1 : 0) + (hand & 0xfc0 ? 1 : 0) + (hand & 0x1f000 ? 1 : 0);
  let sum = (alone ? TRUMPS_ALONE : TRUMPS_TOGETHER)[hand >> 17] + w.sides[sides] + w.place[round === 1 ? place : place + 4];
  sum += w.ace * count(hand & ACES) + w.king * count(hand & KINGS);
  if (round === 1 && place !== 3) sum += (place === 1 ? w.upToPartner : w.upToOthers)[up - 17];
  return sum;
}

/**
 * How much a hand has to be worth before a sensible player calls it: round one
 * by place, then round two. Chosen between what people do and what would pay
 * best. The two are close, except that people order up too little for a partner
 * who deals. See scripts/euchre-arena.ts.
 */
const ENOUGH = [0.8, 0.5, 0.55, 0.1, 0.4, 0, 0.55, 0.3];
/** How much better than playing it together a loner has to look. */
const ALONE_MARGIN = 0.2;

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

/** The dealer's hand after picking up the turned card and burying another. Ranked. */
function pickUp(hand: Cards, up: number): Cards {
  const six = hand | (1 << up);
  return six & ~(1 << buryBit(six));
}

/** From 0 for a nine to 5 for an ace, and 6 and 7 for the bowers. */
const heightOf = (bit: number): number => (bit < 12 ? bit % 6 : bit < 14 ? bit - 12 : bit < 17 ? bit - 11 : bit < 19 ? bit - 17 : bit - 16);

/** What somebody calls, as a number: -1 to pass, otherwise the suit's place in `SUITS`, and 4 more to go alone. */
type CallCode = number;
const PASS: CallCode = -1;
const LONE = 4;

/** What a sensible player calls with this hand. `slip` makes the judgement a little off. */
function thumbCall(hand: Cards, place: number, round: Round, upBit: number, suits: readonly number[], stuck: boolean, onlyAlone: boolean, slip = 0): CallCode {
  const enough = ENOUGH[round === 1 ? place : place + 4] - slip;
  let best: CallCode = PASS;
  let most = stuck ? -99 : enough;
  for (const suit of suits) {
    const up = round === 1 ? rankedBit(DECK[upBit], suit) : 0;
    const mine = round === 1 && place === 3 ? pickUp(ranked(hand, suit), up) : ranked(hand, suit);
    const together = worthOf(mine, false, place, round, up);
    const alone = worthOf(mine, true, place, round, up);
    const worth = onlyAlone ? alone : together;
    if (worth <= most) continue;
    most = worth;
    best = suit + (onlyAlone || alone > together + ALONE_MARGIN ? LONE : 0);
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
  trick: OpenTrick;
  maker: number;
  /** Suits that have been led before. The second time round, somebody may well trump. */
  led: Cards;
}

/** The bit of the card a sensible player plays. */
function thumbPlay(g: Glance): number {
  const legal = (g.hand & g.trick.suit) || g.hand;
  if (!(legal & (legal - 1))) return topBit(legal);
  return g.trick.suit ? thumbFollow(g, legal) : thumbLead(g);
}

/** Whether nothing that is still out can beat this card in its own suit. */
const isBoss = (bit: number, gone: Cards): boolean => !(SAME_SUIT[bit] & ~gone & -(2 << bit));

function thumbLead(g: Glance): number {
  const trumps = g.hand & TRUMP;
  const plain = g.hand & ~TRUMP;
  if (!plain) return topBit(trumps);
  const abroad = TRUMP & ~g.gone;
  const making = ((g.seat ^ g.maker) & 1) === 0;
  if (trumps && abroad && making) {
    const top = topBit(trumps);
    // The makers want trump gone: the maker has the most, and a partner's lead helps to find the rest.
    if (g.seat === g.maker ? isBoss(top, g.gone) || count(trumps) >= 3 : !(g.led & TRUMP)) return top;
  }
  // A card that can't be beaten, from the suit the others are likeliest to have.
  let best = -1;
  let most = -99;
  for (let rest = plain; rest; rest &= rest - 1) {
    const bit = topBit(rest & -rest);
    if (!isBoss(bit, g.gone)) continue;
    const others = count(SAME_SUIT[bit] & ~g.gone) - (g.led & SAME_SUIT[bit] ? 3 : 0);
    // From ace and king both, the ace: a partner might trump the king.
    if (others >= most) {
      most = others;
      best = bit;
    }
  }
  if (best >= 0) return best;
  if (trumps && (!abroad || (making && isBoss(topBit(trumps), g.gone)))) return topBit(trumps);
  // Nothing sure. A high card from a short suit might hold, and leaves room to trump later.
  most = -99;
  for (let rest = plain; rest; rest &= rest - 1) {
    const bit = topBit(rest & -rest);
    const value = heightOf(bit) - 1.5 * count(plain & SAME_SUIT[bit]) - (g.led & SAME_SUIT[bit] ? 1 : 0);
    if (value > most) {
      most = value;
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
  const top = topBit(winners);
  const following = (legal & suit) !== 0;
  if (((bestSeat ^ g.seat) & 1) === 0) {
    // A partner who looks like holding on to the trick doesn't need help.
    if (waiting === 0 || best >= 17 || heightOf(best) === 5 || isBoss(best, g.gone)) return cheapest(g, legal);
    if (following) return heightOf(top) > heightOf(best) + 1 ? top : cheapest(g, legal);
    return heightOf(best) < 4 ? cheap : cheapest(g, legal);
  }
  // With others still to play, only a high card of the suit is likely to stand up. A trump usually does.
  return waiting > 0 && following && (suit !== TRUMP || isBoss(top, g.gone)) ? top : cheap;
}

/** The card a hand misses least. */
function cheapest(g: Glance, legal: Cards): number {
  let worst = -1;
  let least = 99;
  for (let rest = legal; rest; rest &= rest - 1) {
    const bit = topBit(rest & -rest);
    let value = heightOf(bit) + (bit >= 17 ? 20 : isBoss(bit, g.gone) ? 6 : 0);
    // The last card of a suit is worth losing: next time it can be trumped.
    if (bit < 17 && g.hand & TRUMP && count(g.hand & SAME_SUIT[bit]) === 1) value -= 2;
    if (value < least) {
      least = value;
      worst = bit;
    }
  }
  return worst;
}

/** Puts a card on an open trick. */
function add(trick: OpenTrick, seat: number, bit: number): void {
  if (beats(bit, trick)) {
    trick.best = bit;
    trick.bestSeat = seat;
  }
  trick.suit ||= SAME_SUIT[bit];
  trick.cards |= 1 << bit;
}

/** What this seat sees when it has to play a card. Somebody forgetful only knows what is in front of them. */
function glance(known: Known, forgetful: boolean): Glance {
  const { view, trump, me } = known;
  const trick: OpenTrick = { suit: 0, best: -1, bestSeat: me, cards: 0, waiting: 3 - view.out.length - view.trick.length };
  for (const { seat, card } of view.trick) add(trick, seat, rankedBit(card, trump));
  return {
    seat: me,
    hand: ranked(known.hand, trump),
    gone: forgetful ? ranked(known.hand, trump) | trick.cards : ranked(ALL & ~known.loose, trump),
    trick,
    maker: view.maker!,
    led: view.tricks.reduce((set, t) => set | SAME_SUIT[rankedBit(t.plays[0].card, trump)], 0),
  };
}

/* ------------------------------------------------------------------ */
/* Easy and normal                                                     */
/* ------------------------------------------------------------------ */

/** How far off an easy player's judgement of its hand can be, in points, and how often it plays just any card. */
const EASY = { slip: 0.6, anyCard: 0.2 };

function byThumb(known: Known, rng: Rng, easy: boolean): Move {
  const { view, hand, trump, me, up, upSuit } = known;
  const can = view.me!.can!;
  if (can.play) {
    // Slips are only human, but nobody trumps a partner who had the trick already.
    const slips = easy && rng() < EASY.anyCard ? can.play.filter((c) => !spoils(view, c)) : [];
    return { t: "play", card: slips.length ? pickOne(slips, rng) : cardAt(thumbPlay(glance(known, easy)), trump) };
  }
  if (can.discard) return { t: "discard", card: cardAt(buryBit(ranked(hand, trump)), trump) };
  if (can.defend) return { t: "defend", alone: !easy && stopsLoner(ranked(hand, trump)) };
  const place = placeOf(me, known.dealer);
  const slip = easy ? (rng() * 2 - 1) * EASY.slip : 0;
  if (can.name) {
    const call = thumbCall(hand, place, 2, up, can.name.map((s) => SUITS.indexOf(s)), !can.pass, false, slip);
    return call === PASS ? { t: "pass" } : { t: "name", suit: SUITS[call & 3], alone: call >= LONE };
  }
  const call = can.order ? thumbCall(hand, place, 1, up, [upSuit], false, can.order.mustBeAlone, slip) : PASS;
  if (call !== PASS) return { t: "order", alone: call >= LONE };
  return can.farmer ? { t: "farmer" } : { t: "pass" };
}

/** Whether a hand can expect three tricks against a loner without any help: both bowers and another trump. */
const stopsLoner = (hand: Cards): boolean => hand >> 22 === 3 && count(hand & TRUMP) >= 3;

/** Whether this card would take a trick away from a partner who is winning it. */
function spoils(view: TableView, card: Card): boolean {
  if (!view.trick.length) return false;
  const best = winning(view);
  return best.seat === partnerOf(view.me!.seat) && strengthIn(view, card) > strengthIn(view, best.card);
}

/** How a card does in the trick on the table. */
const strengthIn = (view: TableView, card: Card): number => power(card, view.trump, suitIn(view.trick[0].card, view.trump));
const winning = (view: TableView) => view.trick.reduce((a, b) => (strengthIn(view, b.card) > strengthIn(view, a.card) ? b : a));

/* ------------------------------------------------------------------ */
/* What a score is worth                                               */
/* ------------------------------------------------------------------ */

/** How often a hand gives the dealer's team, or the other one, this many points. Counted by scripts/euchre-arena.ts. */
const PER_HAND: readonly { dealers: boolean; points: number; often: number }[] = [
  { dealers: true, points: 1, often: 0.45 },
  { dealers: true, points: 2, often: 0.19 },
  { dealers: true, points: 4, often: 0.03 },
  { dealers: false, points: 1, often: 0.18 },
  { dealers: false, points: 2, often: 0.135 },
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

/** What each ending is worth to this seat's team, as a chance to win the game: euchred, made, all five. */
function prizes(known: Known, maker: number, alone: boolean, loneDefender = false): number[] {
  return (known.prizes[(maker & 1) + (alone ? 2 : 0) + (loneDefender ? 4 : 0)] ??= [
    chanceAfter(known, maker ^ 1, loneDefender ? 4 : 2),
    chanceAfter(known, maker, 1),
    chanceAfter(known, maker, alone ? 4 : 2),
  ]);
}

/** Once this hand is over and `seat`'s team has got some points for it. */
function chanceAfter({ view, me, dealer }: Known, seat: number, points: number): number {
  const team = teamOf(me);
  const ours = ((seat ^ me) & 1) === 0;
  return chance(view.score[team] + (ours ? points : 0), view.score[1 - team] + (ours ? 0 : points), view.rules.target, teamOf(leftOf(dealer)) === team);
}

/**
 * How much this hand can change, next to the first hand of a game to ten: 1
 * there, 2.3 at nine all, and hardly anything when one side is as good as home.
 * The margins below are meant for that first hand, and have to shrink with this.
 * Otherwise a player who is miles ahead passes hands that can't lose.
 */
const stakes = (known: Known): number => (chanceAfter(known, known.me, 4) - chanceAfter(known, known.me ^ 1, 2)) / 0.43;

/* ------------------------------------------------------------------ */
/* Sharp: dealing the cards it can't see                               */
/* ------------------------------------------------------------------ */

/** How hard to think. */
interface Effort {
  /** Deals to make up, and how many of those to look into. The likelier ones are taken more often. */
  tries: number;
  keep: number;
  /** Stop after this much work in the solver, whatever else. There is no clock to look at in here. */
  limit: number;
  /** How much better than the rule of thumb another card has to look. Less than that is luck, and would only look odd. It shrinks with `stakes`. */
  edge: number;
}

const SHARP: Effort = { tries: 2400, keep: 300, limit: 300_000, edge: 0.003 };

/** Made-up deals: six sets each, for the four hands, the kitty and the buried card. */
interface Deals {
  sets: Int32Array;
  /** Where the ones to look into start. A likely one may be there twice. */
  use: Int32Array;
}

function makeDeals(known: Known, rng: Rng, effort: Effort): Deals | null {
  const { room, may, me, hand } = known;
  const { tries, keep } = effort;
  // Counted from this seat, so that the same hand is played the same way in every chair.
  const places = [(me + 1) & 3, (me + 2) & 3, (me + 3) & 3, KITTY, BURIED];
  const cards: { set: Cards; places: number[] }[] = [];
  for (let rest = known.loose; rest; rest &= rest - 1) {
    const set = rest & -rest;
    cards.push({ set, places: places.filter((p) => room[p] > 0 && may[p] & set) });
  }
  // The cards with the fewest places to go are dealt first, so that a deal rarely gets stuck.
  cards.sort((a, b) => a.places.length - b.places.length);
  const sets = new Int32Array(tries * 6);
  const weights = new Float64Array(tries);
  const space = new Int32Array(6);
  let total = 0;
  for (let i = 0; i < tries; i++) {
    const at = i * 6;
    for (let p = 0; p < 6; p++) space[p] = room[p];
    let weight = 1;
    for (let c = 0; c < cards.length && weight > 0; c++) {
      const open = cards[c].places;
      let free = 0;
      for (let k = 0; k < open.length; k++) free += space[open[k]];
      // Every free slot is as likely as the next. A card with few of them would come up too often without this.
      weight *= free;
      if (!free) break;
      let k = 0;
      for (let slot = Math.floor(rng() * free) - space[open[0]]; slot >= 0; ) slot -= space[open[++k]];
      space[open[k]]--;
      sets[at + open[k]] |= cards[c].set;
    }
    if (!weight) continue;
    sets[at + me] = hand;
    weight *= likelihood(known, sets, at);
    weights[i] = weight;
    total += weight;
  }
  if (!(total > 0)) return null;
  // Walk along the weights with even steps.
  const use = new Int32Array(keep);
  const start = rng();
  let i = 0;
  let sum = weights[0];
  for (let k = 0; k < keep; k++) {
    while (sum <= ((k + start) / keep) * total && i < tries - 1) sum += weights[++i];
    use[k] = i * 6;
  }
  return { sets, use };
}

/** How often people call a hand that is this much better than it has to be. Never quite always, and never quite never. */
const often = (margin: number): number => 0.03 + 0.94 / (1 + Math.exp(-5 * margin));

/** How well a made-up deal fits what the others have called and buried. */
function likelihood(known: Known, sets: Int32Array, at: number): number {
  const { view, me, dealer, played, up, upSuit, trump } = known;
  const { rules } = view;
  let like = 1;
  for (const call of view.calls) {
    if (call.seat === me) continue;
    const place = placeOf(call.seat, dealer);
    let hand = sets[at + call.seat] | played[call.seat];
    if (call.seat === dealer && view.upState === "taken") hand = (hand | sets[at + BURIED]) & ~(1 << up);
    if (call.round === 1) {
      const turned = rankedBit(DECK[up], upSuit);
      const mine = place === 3 ? pickUp(ranked(hand, upSuit), turned) : ranked(hand, upSuit);
      const onlyAlone = rules.partnerAlone && place === 1;
      const worth = worthOf(mine, onlyAlone, place, 1, turned);
      const calls = often(worth - ENOUGH[place]);
      like *= call.say === "pass" ? 1 - calls : calls;
      if (call.alone && !onlyAlone) like *= often(worthOf(mine, true, place, 1, turned) - worth - ALONE_MARGIN);
      continue;
    }
    let most = -99;
    let named = -99;
    for (const suit of SECOND_SUITS[upSuit]) {
      const worth = worthOf(ranked(hand, suit), false, place, 2, 0);
      if (worth > most) most = worth;
      if (suit === trump) named = worth;
    }
    if (call.say === "pass") like *= 1 - often(most - ENOUGH[place + 4]);
    else {
      if (place !== 3 || !rules.stick) like *= often(named - ENOUGH[place + 4]);
      if (named < most) like *= often(named - most);
      if (call.alone) like *= often(worthOf(ranked(hand, trump), true, place, 2, 0) - named - ALONE_MARGIN);
    }
  }
  if (known.room[BURIED]) {
    const buried = ranked(sets[at + BURIED], trump);
    const bit = topBit(buried);
    if (bit !== buryBit(buried | ranked(sets[at + dealer] | played[dealer], trump))) like *= bit >= 17 ? 0.01 : heightOf(bit) === 5 ? 0.05 : 0.25;
  }
  return like;
}

/** For each turned suit, the three that can be named in round two. */
const SECOND_SUITS: readonly (readonly number[])[] = [0, 1, 2, 3].map((up) => [0, 1, 2, 3].filter((s) => s !== up));

/* ------------------------------------------------------------------ */
/* Sharp: weighing up the moves                                        */
/* ------------------------------------------------------------------ */

/** A move, and what it is worth in a made-up deal: the chance to win the game after it. */
interface Option {
  move: Move;
  worth: (sets: Int32Array, at: number) => number;
}

/** After this many deals, moves that are this far behind (times `stakes`) are dropped. They won't catch up. */
const DROP = { after: 40, behind: 0.06 };

/** The best move over many made-up deals. Null if it couldn't make up any. */
function imagine(known: Known, rng: Rng, effort: Effort): Move | null {
  const weighed = weigh(known, rng, effort);
  if (!weighed) return null;
  const [first] = weighed;
  const best = weighed.reduce((a, b) => (b.worth > a.worth ? b : a));
  return known.trump >= 0 && best.worth < first.worth + effort.edge * Math.min(1, stakes(known)) ? first.move : best.move;
}

/** Every option with what it is worth on average, or -1 if it was dropped. */
function weigh(known: Known, rng: Rng, effort: Effort): { move: Move; worth: number }[] | null {
  const options = optionsFor(known);
  if (options.length === 1) return [{ move: options[0].move, worth: 0 }];
  // Thousands of dice are needed, and the real ones are slow: they come from the machine's source of secrets.
  const deals = makeDeals(known, seededRng(Math.floor(rng() * 2 ** 32)), effort);
  if (!deals) return null;
  const sums = options.map(() => 0);
  const dropped = options.map(() => false);
  const behind = DROP.behind * DROP.after * stakes(known);
  let work = 0;
  let n = 0;
  spent();
  while (n < deals.use.length && work < effort.limit) {
    for (let o = 0; o < options.length; o++) if (!dropped[o]) sums[o] += options[o].worth(deals.sets, deals.use[n]);
    n++;
    work += spent();
    if (n !== DROP.after) continue;
    const most = Math.max(...sums);
    for (let o = 0; o < options.length; o++) dropped[o] = sums[o] < most - behind;
    if (dropped.filter((d) => !d).length === 1) break;
  }
  return options.map(({ move }, o) => ({ move, worth: dropped[o] ? -1 : sums[o] / n }));
}

/** Everything this seat may do. With cards, the rule of thumb comes first. */
function optionsFor(known: Known): Option[] {
  const { view, me, trump, out } = known;
  const can = view.me!.can!;
  const handsIn = (sets: Int32Array, at: number) => [ranked(sets[at], trump), ranked(sets[at + 1], trump), ranked(sets[at + 2], trump), ranked(sets[at + 3], trump)];
  if (can.play) return playOptions(known, can.play);
  if (can.discard) {
    const six = ranked(known.hand, trump);
    const first = buryBit(six);
    // Trump is never worth burying while there is something else.
    const bits = can.discard.map((c) => rankedBit(c, trump)).filter((bit) => bit !== first && bit < 17);
    return [first, ...bits].map((bit) => ({
      move: { t: "discard", card: cardAt(bit, trump) },
      worth: (sets, at) => {
        const hands = handsIn(sets, at);
        hands[me] &= ~(1 << bit);
        return fromTheTop(known, hands, view.maker!, view.alone, out);
      },
    }));
  }
  if (can.defend) {
    return [false, true].map((alone) => ({
      move: { t: "defend", alone },
      worth: (sets, at) => fromTheTop(known, handsIn(sets, at), view.maker!, true, out | (alone ? 1 << partnerOf(me) : 0), alone),
    }));
  }
  return callOptions(known);
}

/**
 * The cards worth weighing up, best guess first. Cards with nothing between
 * them that anybody else could have are as good as each other, so one of them
 * will do: the guess, or else the highest to lead and the lowest to follow
 * with. It makes no difference to the trick, but throwing away the ace when the
 * queen would do looks like a mistake.
 */
function different(first: number, bits: readonly number[], { gone, trick }: Glance): number[] {
  const abroad = ~gone | trick.cards;
  const between = (a: number, b: number) => (a === b ? 0 : (1 << Math.max(a, b)) - (2 << Math.min(a, b)));
  const asGood = (a: number, b: number) => (SAME_SUIT[a] & (1 << b)) !== 0 && !(abroad & between(a, b));
  const out = [first];
  for (const bit of bits.slice().sort((a, b) => (trick.suit ? a - b : b - a))) if (!out.some((other) => asGood(bit, other))) out.push(bit);
  return out;
}

function playOptions(known: Known, cards: readonly Card[]): Option[] {
  const { view, me, trump, out } = known;
  const now = glance(known, false);
  const making = view.maker! & 1;
  const took = view.tookBy[making];
  const lost = view.tookBy[1 - making];
  const prize = prizes(known, view.maker!, view.alone, view.loneDefender !== null);
  // What everybody has seen. This seat knows more, but the others don't.
  let gone = known.played.reduce((set, cards) => set | ranked(cards, trump), 0);
  if (view.upState !== "taken") gone |= 1 << rankedBit(view.up!, trump);
  const bits = different(thumbPlay(now), cards.map((c) => rankedBit(c, trump)), now);
  const hands = [0, 0, 0, 0];
  let laid = -1;
  return bits.map((bit) => ({
    move: { t: "play", card: cardAt(bit, trump) },
    worth: (sets, at) => {
      if (laid !== at) {
        // The same deal serves for every card, and so does what the solver has learnt about it.
        for (let seat = 0; seat < 4; seat++) hands[seat] = ranked(sets[at + seat], trump);
        lay(hands[0], hands[1], hands[2], hands[3], out, making);
        laid = at;
      }
      const clever = endingAfter(me, bit, now.trick, took, lost);
      const dull = playOut(hands, me, bit, now.trick, gone, now.led, view.maker!, out, took, lost);
      return (prize[clever] + prize[dull]) / 2;
    },
  }));
}

/**
 * Left to itself, a computer calls and goes alone on the smallest edge, far
 * more often than anybody at a kitchen table. So it is made to mind failure
 * more than it should: a call that gets euchred counts for this much less, and
 * so does a loner that doesn't take all five, in chances to win the game. That
 * costs next to nothing, because the hands it changes are toss-ups. A hand that
 * can't fail is always called. The number shrinks with `stakes`, but never grows.
 */
const SHY = 0.03;

/** Calling: every suit that can be made trump, together or alone, against passing. */
function callOptions(known: Known): Option[] {
  const { view, me, upSuit, dealer } = known;
  const can = view.me!.can!;
  const options: Option[] = [];
  const turn = placeOf(me, dealer) + (view.phase === "order" ? 0 : 4);
  const shy = SHY * Math.min(1, stakes(known));
  const call = (move: Move, suit: number, alone: boolean) => {
    const goal = prizes(known, me, alone)[alone ? ALL_FIVE : MADE];
    options.push({
      move,
      worth: (sets, at) => {
        const worth = afterCall(known, sets, at, me, suit, alone);
        return worth < goal ? worth - shy : worth;
      },
    });
  };
  // With one point to go, a loner has nothing extra to win.
  const loners = view.score[teamOf(me)] + 1 < view.rules.target;
  if (can.order && !can.order.mustBeAlone) call({ t: "order", alone: false }, upSuit, false);
  if (can.order && (loners || can.order.mustBeAlone)) call({ t: "order", alone: true }, upSuit, true);
  for (const suit of can.name ?? []) {
    call({ t: "name", suit, alone: false }, SUITS.indexOf(suit), false);
    if (loners) call({ t: "name", suit, alone: true }, SUITS.indexOf(suit), true);
  }
  if (can.farmer) {
    const low = setOf(can.farmer);
    options.push({
      move: { t: "farmer" },
      worth: (sets, at) => {
        const swapped = sets.slice(at, at + 6);
        swapped[me] = (swapped[me] & ~low) | swapped[KITTY];
        swapped[KITTY] = low;
        return callOn(known, swapped, 0, turn);
      },
    });
  }
  // Last, so that a hand that wins either way is called.
  if (can.pass) options.push({ move: { t: "pass" }, worth: (sets, at) => callOn(known, sets, at, turn + 1) });
  return options;
}

/** Lets everyone from `turn` on call by rule of thumb. Turns 0 to 3 are round one, 4 to 7 round two. */
function callOn(known: Known, sets: Int32Array, at: number, turn: number): number {
  const { view, dealer, up, upSuit, me } = known;
  const { rules } = view;
  for (let t = turn; t < 8; t++) {
    const place = t & 3;
    const seat = (dealer + 1 + place) & 3;
    const call =
      t < 4
        ? thumbCall(sets[at + seat], place, 1, up, [upSuit], false, rules.partnerAlone && place === 1)
        : thumbCall(sets[at + seat], place, 2, up, SECOND_SUITS[upSuit], t === 7 && rules.stick, false);
    if (call !== PASS) return afterCall(known, sets, at, seat, call & 3, call >= LONE);
  }
  return chanceAfter(known, me, 0);
}

/** What a deal is worth once somebody has made trump. */
function afterCall(known: Known, sets: Int32Array, at: number, maker: number, suit: number, alone: boolean): number {
  const { dealer, up, upSuit } = known;
  const hands = [ranked(sets[at], suit), ranked(sets[at + 1], suit), ranked(sets[at + 2], suit), ranked(sets[at + 3], suit)];
  // The turned suit can't be named later on, so this is somebody ordering it up.
  if (suit === upSuit) hands[dealer] = pickUp(hands[dealer], rankedBit(DECK[up], suit));
  return fromTheTop(known, hands, maker, alone, alone ? 1 << (maker ^ 2) : 0, false, suit);
}

/** What a deal is worth just before the first lead: half what the solver says, half what `playOut` does. Hands are ranked for trump. */
function fromTheTop(known: Known, hands: number[], maker: number, alone: boolean, out: number, loneDefender = false, trump = known.trump): number {
  let leader = (known.dealer + 1) & 3;
  while (out & (1 << leader)) leader = (leader + 1) & 3;
  const up = 1 << rankedBit(DECK[known.up], trump);
  const gone = up & ~(hands[0] | hands[1] | hands[2] | hands[3]);
  const prize = prizes(known, maker, alone, loneDefender);
  lay(hands[0], hands[1], hands[2], hands[3], out, maker & 1);
  const clever = ending(leader, 0, 0);
  const dull = playOut(hands, leader, -1, { suit: 0, best: -1, bestSeat: leader, cards: 0, waiting: 3 - count(out) }, gone, 0, maker, out, 0, 0);
  return (prize[clever] + prize[dull]) / 2;
}

/** Used over and over by `playOut`, which is called too often to make new ones. */
const rest = [0, 0, 0, 0];
const trick: OpenTrick = { suit: 0, best: -1, bestSeat: 0, cards: 0, waiting: 0 };
const eye: Glance = { seat: 0, hand: 0, gone: 0, trick, maker: 0, led: 0 };

/**
 * How a deal ends if everybody plays by rule of thumb, looking at nothing but
 * their own cards. `first` is the card `seat` starts with, or -1 to let it choose.
 *
 * The solver is too clever: in its world everybody sees all the cards. These
 * players are a little dull. Real ones are in between, and half of each did
 * slightly better than the solver by itself.
 */
function playOut(
  hands: readonly Cards[],
  seat: number,
  first: number,
  open: OpenTrick,
  gone: Cards,
  led: Cards,
  maker: number,
  out: number,
  took: number,
  lost: number,
): Ending {
  for (let s = 0; s < 4; s++) rest[s] = hands[s];
  trick.suit = open.suit;
  trick.best = open.best;
  trick.bestSeat = open.bestSeat;
  trick.cards = open.cards;
  trick.waiting = open.waiting;
  eye.maker = maker;
  eye.led = led;
  const others = 3 - count(out);
  for (let bit = first; ; bit = -1) {
    if (bit < 0) {
      eye.seat = seat;
      eye.hand = rest[seat];
      eye.gone = gone | rest[seat];
      bit = thumbPlay(eye);
    }
    rest[seat] &= ~(1 << bit);
    gone |= 1 << bit;
    add(trick, seat, bit);
    if (trick.waiting-- > 0) {
      do seat = (seat + 1) & 3;
      while (out & (1 << seat));
      continue;
    }
    if (((trick.bestSeat ^ maker) & 1) === 0) took++;
    else lost++;
    if (lost >= 3) return SET;
    if (lost > 0 && took >= 3) return MADE;
    if (took === 5) return ALL_FIVE;
    seat = trick.bestSeat;
    eye.led |= trick.suit;
    trick.suit = 0;
    trick.best = -1;
    trick.cards = 0;
    trick.waiting = others;
  }
}

/* ------------------------------------------------------------------ */
/* Hints                                                               */
/* ------------------------------------------------------------------ */

/** A phone is a lot slower than a server, and nobody waits for advice. */
const HINT: Effort = { tries: 900, keep: 120, limit: 60_000, edge: 0.006 };

/** What a good player would do in this seat, and why. Null when there is nothing to decide. */
export function hintFor(view: TableView, rng: Rng): Hint | null {
  const known = readTable(view);
  if (!known) return null;
  const move = imagine(known, rng, HINT) ?? byThumb(known, rng, false);
  return { move, why: because(view, move) };
}

function because(view: TableView, move: Move): string {
  switch (move.t) {
    case "pass":
      return whyPass(view);
    case "order":
    case "name":
      return whyCall(view, move);
    case "farmer":
      return "Nines and tens hardly ever win a trick, so swap these three for new cards.";
    case "discard":
      return whyBury(view, move.card);
    case "defend":
      return move.alone
        ? "Your trumps can stop this loner without help, and doing that alone is worth 4 points."
        : "Two against one is easier, so keep your partner in the game.";
    case "play":
      if (view.me!.can!.play!.length === 1) return "It's the only card you're allowed to play.";
      return view.trick.length ? whyFollow(view, move.card) : whyLead(view, move.card);
  }
}

const trumpsIn = (hand: readonly Card[], suit: Suit): number => hand.filter((c) => isTrump(c, suit)).length;
const NUMBERS = ["no", "one", "two", "three", "four", "five", "six"];
const capital = (text: string): string => text[0].toUpperCase() + text.slice(1);
/** The word for a single card of a suit: "club". */
const oneOf = (suit: Suit): string => SUIT_NAMES[suit].slice(0, -1);
/** Whether this hand has the left bower, and it has this suit printed on it. Somebody new will count it as one of the suit. */
const hasStray = (hand: readonly Card[], suit: Suit, trump: Suit | null): boolean => hand.some((c) => isLeft(c, trump) && printedSuit(c) === suit);
const onlyOne = (hand: readonly Card[], suit: Suit, trump: Suit | null): string =>
  `It's your only ${oneOf(suit)}${hasStray(hand, suit, trump) ? " besides the jack, which is a trump" : ""}.`;

function whyPass({ me, up, phase, dealer }: TableView): string {
  const suit = printedSuit(up!);
  if (phase === "name") return "You can't count on three tricks with any of these suits, so pass.";
  const n = trumpsIn(me!.hand, suit);
  if (me!.seat === dealer) return `Even with the ${cardName(up!)} this hand is too weak for three tricks, so turn it down.`;
  if (n === 0) return `You have no ${SUIT_NAMES[suit]} at all, so pass.`;
  if (me!.can!.order?.mustBeAlone) return "Ordering it up means playing alone, and this hand isn't strong enough for that.";
  if (partnerOf(me!.seat) !== dealer && n >= 2) return `Ordering it up would hand the ${cardName(up!)} to the other team, so wait.`;
  return `${capital(SUIT_NAMES[suit])} wouldn't get you to three tricks, so pass.`;
}

function whyCall(view: TableView, move: Move & { t: "order" | "name" }): string {
  const { me, up, dealer, stuck, calls } = view;
  const suit = move.t === "name" ? move.suit : printedSuit(up!);
  const picksUp = move.t === "order" && me!.seat === dealer;
  const n = trumpsIn(me!.hand, suit) + (picksUp ? 1 : 0);
  const trumps = `${NUMBERS[n]} ${n === 1 ? "trump" : "trumps"}`;
  if (move.alone) {
    if (move.t === "order" && me!.can!.order!.mustBeAlone) return `You have to play this one alone, and ${trumps} should be enough.`;
    return "This hand can take all five tricks by itself, and that is worth 4 points if you play alone.";
  }
  if (move.t === "order" && n < 2 && partnerOf(me!.seat) !== dealer) return "It's a gamble, but it keeps the other team from choosing trump.";
  const left = me!.hand.some((c) => isLeft(c, suit)) ? `, because the ${cardName(`J${twin(suit)}`)} counts too` : "";
  if (move.t === "name") {
    if (stuck) return `You have to name something, and ${SUIT_NAMES[suit]} is the best you have.`;
    if (n >= 3 || (n === 2 && left)) return `${capital(SUIT_NAMES[suit])} gives you ${trumps}${left}.`;
    if (suit === twin(printedSuit(up!)) && rankOf(up!) !== "J" && calls.filter((c) => c.round === 2).length === 0) {
      const colour = isRed(suit) ? "red" : "black";
      const jacks = me!.hand.some((c) => isLeft(c, suit) || isRight(c, suit)) ? `other ${colour} jack` : `${colour} jacks`;
      return `Everyone passed on ${SUIT_NAMES[twin(suit)]}, so nobody seems to hold the ${jacks}. That makes ${SUIT_NAMES[suit]} a good bet.`;
    }
    return `${capital(SUIT_NAMES[suit])} gives you the best chance at three tricks.`;
  }
  if (picksUp) return `With the ${cardName(up!)} you have ${trumps}${left}. That should be good for three tricks.`;
  if (partnerOf(me!.seat) === dealer) return `Your partner gets the ${cardName(up!)}, and your cards can help it to three tricks.`;
  return `You have ${trumps}${left}. That is strong enough, even though the other team gets the ${cardName(up!)}.`;
}

const isRed = (suit: Suit): boolean => suit === "D" || suit === "H";

function whyBury({ me, trump }: TableView, card: Card): string {
  const suit = suitIn(card, trump);
  if (isTrump(card, trump)) return "You only have trumps, so bury the lowest.";
  const sameSuit = me!.hand.filter((c) => suitIn(c, trump) === suit);
  if (sameSuit.length === 1) return `${onlyOne(me!.hand, suit, trump)} Without it, you can trump when ${SUIT_NAMES[suit]} are led.`;
  return "Keep your trumps and your best cards, and bury one you can do without.";
}

/** Whether nobody else can still have a higher card of the same suit. This seat may have one itself. */
function isHighest(view: TableView, card: Card): boolean {
  const known = readTable(view)!;
  return isBoss(rankedBit(card, known.trump), ranked(ALL & ~known.loose, known.trump));
}

/** Whether nobody else can have a trump any more. */
const trumpsAreGone = (view: TableView): boolean => {
  const { loose, trump } = readTable(view)!;
  return !(ranked(loose, trump) & TRUMP);
};

function whyLead(view: TableView, card: Card): string {
  const { me, trump, maker } = view;
  const suit = suitIn(card, trump);
  const others = me!.hand.filter((c) => c !== card);
  if (trumpsAreGone(view) && isHighest(view, card)) return "Nobody else has a trump left, or anything that beats this card. It's a sure trick.";
  if (isTrump(card, trump)) {
    if (maker === me!.seat) return "Lead trump, so that the others run out and can't trump your good cards later.";
    if (maker === partnerOf(me!.seat)) return "Your partner made trump, so lead trump to help pull it out of the other team's hands.";
    return isHighest(view, card) ? "Nothing can beat this card, so take a sure trick." : "Lead trump now, so that the makers have less of it later.";
  }
  if (isHighest(view, card)) {
    if (rankOf(card) === "A") return "An ace is the highest card of its suit, so it wins unless somebody trumps it.";
    return `Nobody else can have a higher ${oneOf(suit)} now, so this one wins unless somebody trumps it.`;
  }
  if (others.some((c) => isTrump(c, trump)) && !others.some((c) => suitIn(c, trump) === suit)) {
    return `${onlyOne(me!.hand, suit, trump)} Once it's gone, you can trump when ${SUIT_NAMES[suit]} are led.`;
  }
  if (others.some((c) => isHighest(view, c))) return "Keep your best cards for later, and lead one you can do without.";
  return "You have no sure winner to lead, so play one you can do without.";
}

function whyFollow(view: TableView, card: Card): string {
  const { me, trump, trick, tookBy, maker, out } = view;
  const led = suitIn(trick[0].card, trump);
  const best = winning(view);
  const last = trick.length === 3 - out.length;
  const partners = best.seat === partnerOf(me!.seat);
  const wins = strengthIn(view, card) > strengthIn(view, best.card);
  const legal = me!.can!.play!;
  if (!wins) {
    if (partners) return "Your partner is already winning, so throw a card you won't miss.";
    const winners = legal.filter((c) => strengthIn(view, c) > strengthIn(view, best.card));
    if (!winners.length) return "You can't win this trick, so throw a card you won't miss.";
    if (led !== trump && winners.every((c) => isTrump(c, trump))) return "You could trump this, but save it for later, and throw a card you won't miss.";
    return "Winning this trick would cost you too good a card. Save it for later.";
  }
  if (partners) {
    if (!legal.some((c) => strengthIn(view, c) < strengthIn(view, best.card))) return "Every card you may play beats your partner's, so use the one you'll miss least.";
    // The partner's card is as safe as this one if nobody else can have anything higher.
    const alike = last || (suitIn(card, trump) === suitIn(best.card, trump) && isHighest(view, best.card));
    return alike ? "Take this trick yourself, so that you can lead the next one." : "Your partner is ahead, but not safely, so play over it.";
  }
  const mine = tookBy[teamOf(me!.seat)];
  const making = teamOf(maker!) === teamOf(me!.seat);
  if (mine === 2 && last) return making ? "This is the third trick you need, so take it." : "This trick is the third one for your team, and that euchres them.";
  if (isTrump(card, trump) && led !== trump) {
    if (hasStray(me!.hand, led, trump)) return `Your jack of ${SUIT_NAMES[led]} is a trump, so you have no ${SUIT_NAMES[led]} and can trump this trick.`;
    return `You have no ${SUIT_NAMES[led]}, so you can win this with a trump.`;
  }
  if (last) return "You play last, and this card is enough to win the trick.";
  if (!isHighest(view, card)) return "This card beats what's on the table, so make the others work for it.";
  if (isTrump(card, trump)) return "Nobody can beat this card any more, so take the trick.";
  return `Nobody else can have a higher ${oneOf(led)}, so this one wins unless somebody trumps it.`;
}
