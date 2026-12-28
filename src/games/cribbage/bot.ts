/**
 * How the computer plays Cribbage. It sees what a person in its seat would see:
 * its own view, and nothing else.
 *
 * What it lays away: for every choice, what the four it keeps are worth on
 * average over all cards that could be turned up, plus or minus what its cards
 * do for the crib. What it plays: the points it makes now, less what the next
 * player is likely to answer, plus what it could say to that.
 */

import { lowValue, pack, type Card } from "@/cards/cards";
import type { Rng } from "@/game/rng";
import type { PlayerId } from "@/hub/contract";
import type { Move } from "./rules";
import { countOf, handPoints, MOST, playReasons, pointsIn, sumOf } from "./scoring";
import type { MyView, View } from "./view";

/**
 * What a crib is worth on average with these two ranks in it, ace first and king last, the higher
 * one naming the row. Counted over 1,700 deals each, with sensible players putting in the rest.
 */
const PAIR_IN_CRIB = [
  [5.7],
  [4.6, 6],
  [4.7, 7.2, 6.4],
  [5.6, 5, 5.5, 6.1],
  [5.7, 5.7, 6.3, 6.9, 8.8],
  [4.3, 4.6, 4.3, 4.5, 6.8, 6.3],
  [4.2, 4.3, 4.4, 4.3, 6.3, 5.4, 6.4],
  [4.2, 4.4, 4.5, 4.4, 5.7, 4.9, 7, 5.8],
  [3.9, 4.2, 4.1, 4.1, 5.6, 5.5, 4.6, 5.3, 5.6],
  [3.8, 4, 4, 3.9, 6.9, 3.6, 3.6, 4.3, 4.6, 5.1],
  [4.2, 4.3, 4.3, 4.1, 7.1, 3.9, 3.9, 3.8, 4.3, 4.8, 5.7],
  [3.8, 4, 4, 4, 6.7, 3.4, 3.6, 3.6, 3.4, 3.8, 4.8, 5],
  [3.7, 3.9, 4, 3.8, 6.5, 3.3, 3.5, 3.4, 3.4, 3, 4, 3.8, 4.7],
];
/** The same for one card, with three or four players. */
const ONE_IN_CRIB = [4.5, 4.9, 4.9, 4.8, 6.5, 4.6, 4.8, 4.7, 4.4, 4.2, 4.4, 4, 3.9];

/** How far its judgement is off now and then, in points, so that nobody can read its cards from what it does. */
const MOOD = 0.35;
/** What its own next card counts, compared to a point now: a lot can happen before it is its turn again. */
const LATER = 0.6;
/** Small cards are the ones that still fit when the count is high. Per point of the card, for playing the big ones first. */
const BIG_FIRST = 0.04;

/** A crib that goes to somebody else costs less with more players: only one of them has to be beaten. */
const costOf = (players: number): number => 1 / (players - 1);

/** The one with the highest score. */
function bestOf<X>(items: readonly X[], score: (x: X) => number): X {
  return items.map((x) => ({ x, n: score(x) })).reduce((best, next) => (next.n > best.n ? next : best)).x;
}

const without = (cards: readonly Card[], gone: readonly Card[]): Card[] => cards.filter((c) => !gone.includes(c));

/* ------------------------------------------------------------------ */
/* Laying away                                                         */
/* ------------------------------------------------------------------ */

function inCrib(cards: readonly Card[]): number {
  const [low, high] = cards.map(lowValue).sort((a, b) => a - b);
  return high === undefined ? ONE_IN_CRIB[low - 1] : PAIR_IN_CRIB[high - 1][low - 1];
}

/** What laying these away is worth: on average over every card that could be turned up. */
export function worthOfLaying(hand: readonly Card[], away: readonly Card[], sign: number): number {
  const kept = without(hand, away);
  const starters = without(pack(), hand);
  const own = starters.reduce((sum, c) => sum + handPoints(kept, c), 0) / starters.length;
  return own + sign * inCrib(away);
}

function chooseLay(view: View, mine: MyView, me: PlayerId, rng: Rng): Card[] {
  const sign = view.dealer === me ? 1 : -costOf(Object.keys(view.players).length);
  return bestOf(mine.lay!.choices, (x) => worthOfLaying(mine.hand, x.cards, sign) + (rng() - 0.5) * 2 * MOOD).cards;
}

/* ------------------------------------------------------------------ */
/* Playing                                                             */
/* ------------------------------------------------------------------ */

/** Points for putting `card` on `pile`, or null if it doesn't fit. */
function earns(pile: readonly Card[], card: Card): number | null {
  const all = [...pile, card];
  return sumOf(all) > MOST ? null : pointsIn(playReasons(all));
}

/** The cards that could be in somebody else's hand: one of each rank, and how many of it there are. */
function unseen(view: View, mine: MyView): { card: Card; n: number }[] {
  const seen = [...mine.hand, ...mine.away, ...[...view.before, ...view.pile].map((p) => p.card), view.starter];
  const byValue = new Map<number, Card[]>();
  for (const c of pack()) if (!seen.includes(c)) byValue.set(lowValue(c), [...(byValue.get(lowValue(c)) ?? []), c]);
  return [...byValue.values()].map((cards) => ({ card: cards[0], n: cards.length }));
}

/** Who plays after me, if anybody still can: how many cards they hold. */
function nextHolds(view: View, me: PlayerId): number {
  const order = Object.keys(view.players);
  const from = order.indexOf(me);
  for (let i = 1; i < order.length; i++) {
    const p = view.players[order[(from + i) % order.length]];
    if (p.cards && !p.go) return p.cards;
  }
  return 0;
}

function choosePlay(view: View, mine: MyView, me: PlayerId, rng: Rng): Card {
  const pile = view.pile.map((p) => p.card);
  const others = unseen(view, mine);
  const pool = others.reduce((sum, x) => sum + x.n, 0);
  const holds = nextHolds(view, me);
  const has = (n: number) => 1 - (1 - n / pool) ** holds;

  const score = ({ card, points }: MyView["plays"][number]) => {
    const now = [...pile, card];
    const rest = without(mine.hand, [card]);
    // They answer with the best they have: go through their answers from the dearest down.
    const answers = others.map((x) => ({ ...x, gets: earns(now, x.card) })).filter((x) => x.gets !== null);
    let left = 1;
    let theirs = 0;
    for (const x of answers.sort((a, b) => b.gets! - a.gets!)) {
      const chance = left * has(x.n);
      const reply = Math.max(0, ...rest.map((c) => earns([...now, x.card], c) ?? 0));
      theirs += chance * (x.gets! - LATER * reply);
      left -= chance;
    }
    // If nothing of theirs fits, the point for the go is as good as mine.
    return points - theirs + left * LATER + countOf(card) * BIG_FIRST;
  };
  return bestOf(mine.plays, (x) => score(x) + (rng() - 0.5) * 2 * MOOD).card;
}

/** What the computer would do in this seat, or null if there is nothing to do. */
export function chooseMove(view: View, me: PlayerId, rng: Rng): Move | null {
  const { mine } = view;
  if (!mine) return null;
  if (mine.lay) return mine.lay.done ? null : { type: "lay", cards: chooseLay(view, mine, me, rng) };
  return mine.plays.length && !view.forced ? { type: "play", card: choosePlay(view, mine, me, rng) } : null;
}
