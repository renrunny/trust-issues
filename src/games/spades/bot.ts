/**
 * How a computer player bids and plays Spades, from its own view and nothing else.
 *
 * Bidding counts the tricks a hand is good for. Playing weighs every legal card:
 * how likely it is to win the trick, how much the side wants that trick, and
 * what the card would still be worth later. That is what a good family player
 * does; it doesn't work out where every card is.
 */

import { pack, rankValue, suitOf, SUITS, type Card, type Suit } from "@/cards/cards";
import { winning, type Play } from "@/cards/tricks";
import type { PlayerId } from "@/hub/contract";
import { otherSide, TRICKS, TRUMPS } from "./engine";
import type { Mine, Move, View } from "./rules";

/** `mayBidNil` is false when the computer only stands in for a person: a nil is a promise they should make themselves. */
export function chooseMove(view: View, me: PlayerId, mayBidNil = true): Move | null {
  if (!view.me || view.turn !== me) return null;
  if (view.phase === "bid") return { type: "bid", tricks: mayBidNil && wantsNil(view, view.me) ? 0 : chooseBid(view, view.me) };
  if (view.phase === "play") return { type: "play", card: chooseCard(view, view.me, me) };
  return null;
}

/* ------------------------------------------------------------------ */
/* Bidding                                                             */
/* ------------------------------------------------------------------ */

const inSuit = (cards: readonly Card[], suit: Suit): Card[] =>
  cards.filter((c) => suitOf(c) === suit).sort((a, b) => rankValue(b) - rankValue(a));

/** What a side suit's high cards are good for. They need company to survive, but too much of it gets them trumped. */
function sideTricks(suit: readonly Card[]): number {
  const has = (v: number) => suit.some((c) => rankValue(c) === v);
  const n = suit.length;
  const crowded = n >= 7 ? 0.5 : n >= 6 ? 0.7 : 1;
  let tricks = 0;
  if (has(14)) tricks += 0.95;
  if (has(13)) tricks += has(14) ? 0.85 : n >= 2 ? 0.65 : 0.2;
  if (has(12) && n >= 3) tricks += has(14) || has(13) ? 0.4 : 0.2;
  return tricks * crowded;
}

/** What the spades are good for: the high ones by themselves, the low ones by length and by trumping. */
function spadeTricks(spades: readonly Card[], others: readonly (readonly Card[])[]): number {
  let tricks = 0;
  let small = 0;
  spades.forEach((card, i) => {
    const v = rankValue(card);
    // Nobody holds a higher one. Failing that, a king needs one card under it, a queen two, a jack three.
    if (i === 14 - v) tricks += 1;
    else if (v >= 11 && spades.length > 14 - v) tricks += [0.6, 0.8, 0.95][v - 11];
    else if (i >= 3) tricks += 0.85;
    else small++;
  });
  // A short suit lets a small spade take a trick that somebody else led.
  let ruffs = 0;
  for (const suit of others) ruffs += suit.length === 0 ? 1.3 : suit.length === 1 ? 0.75 : suit.length === 2 ? 0.25 : 0;
  return tricks + Math.min(small, ruffs) * 0.8;
}

/** About how many tricks this hand should take. */
function tricksIn(hand: readonly Card[]): number {
  const others = SUITS.filter((s) => s !== "S").map((s) => inSuit(hand, s));
  return others.reduce((sum, suit) => sum + sideTricks(suit), 0) + spadeTricks(inSuit(hand, "S"), others);
}

/** The bid a careful player would make on this hand, never nil. */
export function guessBid(hand: readonly Card[]): number {
  return Math.max(1, Math.round(tricksIn(hand)));
}

/** How likely a nil is to go wrong, roughly from 0 to 1 and beyond. */
function nilRisk(hand: readonly Card[]): number {
  let risk = 0;
  for (const suit of SUITS) {
    const low = inSuit(hand, suit).reverse();
    low.forEach((card, i) => {
      const v = rankValue(card);
      // The lowest card has to duck the first round, the next one the second, and so on. After four nobody asks.
      if (suit === "S") risk += v === 14 ? 9 : Math.max(0, v - 6 - i) * 0.07 + (i >= 3 ? 0.25 : 0);
      else if (i < 4) risk += Math.max(0, v - 7 - i) * 0.05;
    });
  }
  return risk;
}

function wantsNil(view: View, mine: Mine): boolean {
  const partner = view.seats.find((s) => s.id === mine.partner)!;
  const [us, them] = [view.sides[mine.side], view.sides[otherSide(mine.side)]];
  // Two nils on one side is not a plan.
  if (partner.bid === 0) return false;
  // Far behind is the time to gamble.
  const E = process.env;
  const near = view.target !== null && us.score + 10 * ((partner.bid ?? 3) + guessBid(mine.hand)) >= view.target;
  return nilRisk(mine.hand) < (us.score <= them.score - 100 ? 0.55 : near ? Number(E.NEAR) : Number(E.BASE));
}

function chooseBid(view: View, mine: Mine): number {
  const others = view.seats.filter((s) => s.bid !== null).map((s) => s.bid!);
  let bid = guessBid(mine.hand);
  // Last to speak hears when the table has promised more tricks than there are.
  if (others.length === 3 && others.reduce((a, b) => a + b, 0) + bid > TRICKS && bid > 1) bid--;
  return bid;
}

/* ------------------------------------------------------------------ */
/* Playing                                                             */
/* ------------------------------------------------------------------ */

/** Everything the computer has worked out about the table before it looks at its own cards. */
interface Look {
  me: PlayerId;
  partner: PlayerId;
  hand: Card[];
  trick: Play[];
  led: Suit | null;
  /** Cards in the other three hands. */
  unseen: Card[];
  /** Who still plays to this trick after me. */
  after: PlayerId[];
  /** Suits each player is known to be out of. */
  out: Record<PlayerId, Suit[]>;
  /** Nils that are still going, by player. */
  nils: PlayerId[];
  /** How much my side wants this trick: 1 is a trick still needed, below 0 is a bag better left to them. */
  wish: number;
}

function lookAt(view: View, mine: Mine, me: PlayerId): Look {
  const seen = new Set([...mine.hand, ...view.gone, ...view.trick.map((p) => p.card)]);
  const order = view.seats.map((s) => s.id);
  const at = order.indexOf(me);
  return {
    me,
    partner: mine.partner,
    hand: mine.hand,
    trick: view.trick,
    led: view.led,
    unseen: pack().filter((c) => !seen.has(c)),
    after: [1, 2, 3].slice(0, 3 - view.trick.length).map((i) => order[(at + i) % 4]),
    out: Object.fromEntries(view.seats.map((s) => [s.id, s.out])),
    nils: view.seats.filter((s) => s.nil === "alive").map((s) => s.id),
    wish: wishFor(view, mine),
  };
}

function wishFor(view: View, mine: Mine): number {
  const [us, them] = [view.sides[mine.side], view.sides[otherSide(mine.side)]];
  const left = mine.hand.length;
  if (us.state === "open") return us.need >= left - 1 ? 1.3 : 1;
  // Ours is settled. If they need nearly everything that is left, taking tricks breaks their bid.
  const spare = left - them.need;
  if (them.state === "open" && spare <= 2) return spare <= 1 ? 0.9 : 0.4;
  if (us.state === "lost") return them.state === "open" ? 0.5 : -0.3;
  return us.bags + us.extra >= 7 ? -0.9 : -0.5;
}

/** The chance that at least one of `n` cards out there is with one particular player of `hands`. */
const someoneHas = (n: number, hands: number): number => 1 - (1 - 1 / Math.max(1, hands)) ** n;

/** How likely `who`, still to play, is to beat the best card of this trick, if they try. */
function beatsIt(look: Look, best: Card, led: Suit, who: PlayerId): number {
  const holders = (suit: Suit) => Object.entries(look.out).filter(([id, out]) => id !== look.me && !out.includes(suit)).length;
  const isOut = (suit: Suit) => look.out[who].includes(suit);
  const higher = (suit: Suit) => look.unseen.filter((c) => suitOf(c) === suit && (suitOf(best) !== suit || rankValue(c) > rankValue(best))).length;

  const unseenLed = look.unseen.filter((c) => suitOf(c) === led).length;
  const follows = isOut(led) ? 0 : someoneHas(unseenLed, holders(led));
  const byRank = suitOf(best) === led && !isOut(led) ? someoneHas(higher(led), holders(led)) : 0;
  const byTrump = led !== "S" && !isOut("S") ? (1 - follows) * someoneHas(higher("S"), holders("S")) : 0;
  return Math.min(1, byRank + byTrump);
}

/** The chance that this card, winning now, is still winning when everybody in `after` has played. */
function holdsUp(look: Look, best: Card, led: Suit, after: readonly PlayerId[]): number {
  return after.reduce((chance, who) => chance * (1 - beatsIt(look, best, led, who)), 1);
}

/** What a card may still be good for later, from 0 to 1. */
function worth(look: Look, card: Card): number {
  const v = rankValue(card);
  const suit = suitOf(card);
  const above = look.unseen.filter((c) => suitOf(c) === suit && rankValue(c) > v).length;
  if (suit === "S") return above === 0 ? 0.9 + v * 0.003 : 0.35 + v * 0.03 - Math.min(above, 4) * 0.03;
  const company = look.hand.filter((c) => suitOf(c) === suit).length - 1;
  // The fewer of its suit are left with the others, the sooner somebody trumps it.
  const left = look.unseen.filter((c) => suitOf(c) === suit).length;
  const safe = look.unseen.some((c) => suitOf(c) === "S") ? Math.min(1, left / 7) : 1;
  return safe * (above === 0 ? 0.6 : above === 1 && company >= 1 ? 0.4 : above === 2 && company >= 2 ? 0.2 : 0) + v * 0.005;
}

function chooseCard(view: View, mine: Mine, me: PlayerId): Card {
  if (mine.legal.length === 1) return mine.legal[0];
  const look = lookAt(view, mine, me);
  const weigh = look.nils.includes(me) ? duck : look.trick.length ? following : leading;
  let best = mine.legal[0];
  let most = -Infinity;
  for (const card of mine.legal) {
    const score = weigh(look, card);
    if (score > most) [best, most] = [card, score];
  }
  return best;
}

/** My own nil: lose the trick, and get rid of the most dangerous card while doing it. */
function duck(look: Look, card: Card): number {
  const led = look.led ?? suitOf(card);
  const now = winning([...look.trick, { seat: look.me, card }], TRUMPS)!;
  const stuck = now.seat === look.me ? holdsUp(look, card, led, look.after) : 0;
  const v = rankValue(card);
  const danger = suitOf(card) === "S" ? v * 0.03 + 0.1 : v * 0.02;
  // Following, the highest card that still loses goes first. Leading, the lowest is the safest.
  return -stuck * 10 + (look.trick.length ? danger : -danger * 0.5);
}

/** What it means for the nils on the table if `seat` ends up with this trick. */
function nilStakes(look: Look, seat: PlayerId): number {
  if (!look.nils.includes(seat)) return 0;
  return seat === look.partner ? -4 : 3;
}

/** Second, third or last to play. */
function following(look: Look, card: Card): number {
  const led = look.led!;
  const now = winning([...look.trick, { seat: look.me, card }], TRUMPS)!;
  const foes = look.after.filter((id) => id !== look.partner);
  const holds = holdsUp(look, now.card, led, foes);
  const partnerToCome = look.after.includes(look.partner);
  const ours = now.seat === look.me || now.seat === look.partner;
  // If it isn't ours yet, the partner may still get it.
  const chance = ours ? holds : partnerToCome ? beatsIt(look, now.card, led, look.partner) * 0.8 : 0;
  let stakes = nilStakes(look, now.seat) * holdsUp(look, now.card, led, look.after);
  // Trumping a trick that the partner has already won is how partners fall out.
  const partnerHasIt = !look.after.length && !look.nils.includes(look.partner) && winning(look.trick, TRUMPS)!.seat === look.partner;
  if (partnerHasIt && now.seat === look.me) stakes -= 0.3;
  if (look.wish > 0) return stakes + look.wish * chance - worth(look, card);
  // Nobody wants this one: let it go, and throw the card most likely to win one later.
  return stakes + look.wish * chance * 1.5 + worth(look, card) * 0.4;
}

/** First to play. */
function leading(look: Look, card: Card): number {
  const suit = suitOf(card);
  const foes = look.after.filter((id) => id !== look.partner);
  const holds = holdsUp(look, card, suit, foes);
  const mates = look.hand.filter((c) => suitOf(c) === suit);
  const v = rankValue(card);
  const partnerOut = look.out[look.partner].includes(suit);

  let score = 0;
  if (look.nils.includes(look.partner)) {
    // Lead high, so that the partner can stay under it, or lead what they are out of.
    score += holds * 1.5 + (partnerOut && suit !== "S" ? 1.5 : 0);
  }
  for (const id of look.nils) {
    // A low card in a suit they still hold is what a nil is afraid of.
    if (id !== look.partner && !look.out[id].includes(suit)) score += (14 - v) * 0.06;
  }
  if (look.wish <= 0) return score + look.wish * holds + (suit === "S" ? -0.2 : 0) - v * 0.01;

  const partnerTakes = partnerOut && suit !== "S" && !look.out[look.partner].includes("S") ? 0.6 : beatsIt(look, card, suit, look.partner) * 0.5;
  score += look.wish * Math.max(holds, partnerTakes) - worth(look, card) * 0.55;
  if (suit === "S") {
    // Many spades: draw the others' while they have nothing to say about it. Few: keep them for trumping.
    score += mates.length >= 5 ? 0.1 : -0.25;
  } else {
    const spades = look.hand.some((c) => suitOf(c) === "S");
    if (mates.length <= 2 && spades && v < 12) score += 0.12;
    // Leading away from a king or a queen gives it to them.
    if (v < 12 && mates.some((c) => rankValue(c) === 13) && look.unseen.some((c) => suitOf(c) === suit && rankValue(c) === 14)) score -= 0.15;
  }
  return score;
}
