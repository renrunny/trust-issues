/**
 * The computer player. It sees what a person in its seat would see: its own
 * view, and nothing else.
 *
 * Both halves of the game rest on one question: how likely is this card to take
 * a trick? The bid is the likeliest number of tricks. A card is then chosen by
 * asking, for winning this trick and for losing it, how likely the rest of the
 * hand is to land exactly on what is still needed.
 */

import { pack, rankValue, SUITS, suitOf, type Card, type Suit } from "@/cards/cards";
import { winning, type Play } from "@/cards/tricks";
import type { Rng } from "@/game/rng";
import type { PlayerId, TableInfo } from "@/hub/contract";
import type { Move } from "./rules";
import { pointsFor } from "./scoring";
import type { View } from "./view";

// Rules of thumb, settled by playing thousands of hands against itself. With these a table of
// computers lands on about three bids in five, and asks for a little less than there is to win.
/** How likely a rival who could beat a card does so: they still want tricks, or they would rather not. */
const WANTS_IT = 0.95;
const HAD_ENOUGH = 0.5;
/** The same in a later trick, when nobody knows yet what they will want. */
const LATER = 0.85;
/** How likely a coming trick is to be led in the one suit that a good card needs. */
const SUIT_LED = 0.3;
/** How likely a small trump is to find a trick for itself when the hand has only trumps. */
const TRUMPS_IN = 0.6;
/** What a bid that is one away from a likely number still counts for. */
const NEARLY = 0.1;
/** Bids that come to this many tricks too many or too few: whoever wants some of them is wrong more often than not. */
const FAR_OFF = 2;
/** This many tricks below a fair share is a poor hand, and then the others have better ones than they can know. */
const POOR = 0.75;
/** How often the computer then takes the bet. Not always, or people would learn to count on it. */
const DARES = 0.7;

interface Rival {
  /** Cards in their hand. */
  cards: number;
  /** Suits they have failed to follow. */
  voids: Suit[];
  /** They still want tricks, or haven't said yet. */
  wants: boolean;
  /** They have yet to play to the trick on the table. */
  toCome: boolean;
}

/** What the player knows, worked out once per move. */
interface Reading {
  trumps: Suit;
  /** The cards they haven't seen, by suit, as rank values. Some are in other hands and some were never dealt. */
  unseen: Record<Suit, number[]>;
  /** How many those are together. */
  pool: number;
  rivals: Rival[];
}

/* ------------------------------------------------------------------ */
/* Remembering                                                         */
/* ------------------------------------------------------------------ */

function read(view: View, me: PlayerId): Reading {
  const tricks = [...view.tricks.map((t) => t.plays), view.trick];
  const seen = new Set([view.upcard, ...view.mine!.hand, ...tricks.flat().map((p) => p.card)]);
  const rest = pack().filter((c) => !seen.has(c));
  const unseen: Reading["unseen"] = { S: [], H: [], C: [], D: [] };
  for (const card of rest) unseen[suitOf(card)].push(rankValue(card));
  const rivals = Object.entries(view.players)
    .filter(([id]) => id !== me)
    .map(([id, p]) => ({
      cards: p.cards,
      voids: voidsOf(id, tricks),
      wants: p.needs === null || p.needs > 0,
      toCome: !view.trick.some((play) => play.seat === id),
    }));
  return { trumps: view.trumps, unseen, pool: rest.length, rivals };
}

/** Whoever didn't follow a suit has none of it. Anybody at the table could remember that. */
function voidsOf(id: PlayerId, tricks: readonly Play[][]): Suit[] {
  const out: Suit[] = [];
  for (const plays of tricks) {
    const theirs = plays.find((p) => p.seat === id);
    const led = theirs && suitOf(plays[0].card);
    if (led && suitOf(theirs.card) !== led) out.push(led);
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* How likely is it                                                    */
/* ------------------------------------------------------------------ */

/** That somebody holding `cards` out of `pool` unseen cards has at least one of a certain `wanted`. */
function holdsOne(wanted: number, pool: number, cards: number): number {
  let none = 1;
  for (let i = 0; i < cards && i < pool; i++) none *= Math.max(0, pool - wanted - i) / (pool - i);
  return 1 - none;
}

/** That a rival with this many cards could beat `card` in a trick where `led` has to be followed. */
function couldBeat(rival: Rival, cards: number, card: Card, led: Suit, r: Reading): number {
  const has = (suit: Suit, above = 0, pool = r.pool) => (rival.voids.includes(suit) ? 0 : holdsOne(r.unseen[suit].filter((v) => v > above).length, pool, cards));
  // Trumps can only be put on another suit by somebody who has none of it, and so has more of everything else.
  const trumpsIt = (above = 0) => (1 - has(led)) * has(r.trumps, above, r.pool - r.unseen[led].length);
  const suit = suitOf(card);
  if (suit === r.trumps && led !== suit) return trumpsIt(rankValue(card));
  return has(suit, rankValue(card)) + (suit === r.trumps ? 0 : trumpsIt());
}

/** That `card` takes the trick on the table. */
function chanceNow(card: Card, trick: readonly Play[], r: Reading): number {
  const mine = { seat: "me", card };
  if (winning([...trick, mine], { trumps: r.trumps }) !== mine) return 0;
  const led = suitOf((trick[0] ?? mine).card);
  let chance = 1;
  for (const x of r.rivals) if (x.toCome) chance *= 1 - (x.wants ? WANTS_IT : HAD_ENOUGH) * couldBeat(x, x.cards, card, led, r);
  return chance;
}

/** That `card` takes one of the coming tricks, out of all of `hand`. `leading`: this hand leads the first of them. */
function chanceLater(card: Card, hand: readonly Card[], leading: boolean, r: Reading): number {
  const suit = suitOf(card);
  // With one card each nobody has a choice.
  const dares = hand.length === 1 ? 1 : LATER;
  let stands = 1;
  for (const x of r.rivals) stands *= 1 - dares * couldBeat(x, hand.length, card, suit, r);
  if (suit !== r.trumps) return leading ? stands : stands * (1 - (1 - SUIT_LED) ** hand.length);
  // A small trump can still take a trick in a suit that this hand has run out of.
  const missing = SUITS.filter((s) => s !== suit && !hand.some((c) => suitOf(c) === s)).length;
  const time = Math.min(1, (hand.length - 1) / 3);
  return stands + (1 - stands) * TRUMPS_IN * time * ((1 + missing) / 4);
}

/** That a hand takes 0, 1, 2 ... of the coming tricks. */
function outcomes(hand: readonly Card[], leading: boolean, r: Reading): number[] {
  let odds = [1];
  for (const card of hand) {
    const p = chanceLater(card, hand, leading, r);
    odds = [...odds, 0].map((x, n) => x * (1 - p) + (odds[n - 1] ?? 0) * p);
  }
  return odds;
}

/* ------------------------------------------------------------------ */
/* Choosing                                                            */
/* ------------------------------------------------------------------ */

/** The one with the highest score. The first of equals, give or take a rounding error. */
function bestOf<X>(items: readonly X[], score: (x: X) => number): X {
  let best = items[0];
  let top = -Infinity;
  for (const x of items) {
    const n = score(x);
    if (n > top + 1e-9) [best, top] = [x, n];
  }
  return best;
}

function chooseBid(view: View, me: PlayerId): number {
  const { hand, bids } = view.mine!;
  const odds = outcomes(hand, view.leader === me, read(view, me));
  // Estimates are often one out, so a number is worth more next to a likely one. It also
  // means that a dealer who can't say the obvious number says the one beside it.
  const near = (n: number) => odds[n] + NEARLY * ((odds[n - 1] ?? 0) + (odds[n + 1] ?? 0));
  return bestOf(bids!, (n) => near(n) * pointsFor(n, n));
}

function chooseCard(view: View, me: PlayerId): Card {
  const { hand, legal } = view.mine!;
  const { needs, mark } = view.players[me];
  const r = read(view, me);
  // Low cards first, so that a tie is settled by keeping the better card.
  const cards = [...legal!].sort((a, b) => rankValue(a) - rankValue(b));
  if (mark === "missed") {
    // Nothing left to win, so be a nuisance. What the others still want, less the tricks that are left,
    // comes to surplus - needs. From 0 up, grabbing a trick leaves somebody short. Below 0 it is better
    // to duck, and let them have too many.
    const greed = view.surplus! >= needs! ? 1 : -1;
    return bestOf(cards, (card) => greed * chanceNow(card, view.trick, r));
  }
  return bestOf(cards, (card) => {
    const rest = hand.filter((c) => c !== card);
    const win = chanceNow(card, view.trick, r);
    const right = (tricks: number, leading: boolean) => outcomes(rest, leading, r)[tricks] ?? 0;
    return win * right(needs! - 1, true) + (1 - win) * right(needs!, false);
  });
}

/**
 * Whom to bet on to miss, or null for nobody.
 *
 * Nobody should feel picked on. In any one hand every computer has its eye on
 * the rival who sits the same number of seats to its left, and in the next hand
 * on the one after that, so two of them never bet on the same person. And
 * whoever was named in the last hand is left alone in this one.
 */
function chooseGrudge(view: View, me: PlayerId, said: number, rng: Rng, table: TableInfo): PlayerId | null {
  const { rivals } = view.mine!;
  // For somebody whose phone is asleep the computer only stands in. It has no grudges of theirs.
  if (!rivals || !table.seats.some((s) => s.id === me && s.connected)) return null;
  const rival = rivals[view.handNo % rivals.length];
  const justNamed = Object.values(view.sheet.at(-1)?.grudges ?? {}).includes(rival);
  return !justNamed && looksWrong(rival, said, view) && rng() < DARES ? rival : null;
}

/** Whether a rival's number is likely to be off, for a player who has said `said`. */
function looksWrong(rival: PlayerId, said: number, view: View): boolean {
  const { bid } = view.players[rival];
  if (bid !== null) return bid > 0 && Math.abs(view.surplus!) >= FAR_OFF;
  // Their number is still a secret. But the tricks that a poor hand won't take have to go
  // somewhere, and nobody has counted on them.
  return view.size / Object.keys(view.players).length - said >= POOR;
}

/** What the computer would do in this seat, or null if there is nothing to do. */
export function chooseMove(view: View, me: PlayerId, rng: Rng, table: TableInfo): Move | null {
  const { bids, bid, legal } = view.mine ?? {};
  if (view.answered.includes(me)) return null;
  if (bids) {
    const n = chooseBid(view, me);
    return { type: "bid", n, grudge: chooseGrudge(view, me, n, rng, table) };
  }
  if (view.phase === "grudge") return { type: "grudge", on: chooseGrudge(view, me, bid!, rng, table) };
  return legal ? { type: "play", card: chooseCard(view, me) } : null;
}
