/**
 * A computer player for Hearts, playing from its own view and nothing else.
 *
 * It plays like an aunt who has done this before: gets rid of the big spades,
 * stays under whatever is on the table, hands the queen to somebody else the
 * first chance it gets, and never tries to shoot the moon. It does notice when
 * somebody else is trying.
 */

import { rankValue, suitOf, type Card } from "@/cards/cards";
import type { Rng } from "@/game/rng";
import type { PlayerId } from "@/hub/contract";
import { JACK, packFor, PASS_COUNT, pointsOf, QUEEN } from "./engine";
import type { Move, View } from "./rules";

const QUEEN_VALUE = 12;

export function botMove(view: View, me: PlayerId, rng: Rng): Move | null {
  const mine = view.mine;
  if (!mine) return null;
  if (view.phase === "pass") return mine.ready ? null : { type: "pass", cards: cardsToPass(mine.hand, view.jack, rng) };
  if (view.phase !== "play" || view.turn !== me || !mine.playable.length) return null;
  return { type: "play", card: cardToPlay(view, me) };
}

/** The card with the highest number; the first of them if there are several. */
function most(cards: readonly Card[], number: (c: Card) => number): Card {
  return cards.reduce((best, c) => (number(c) > number(best) ? c : best));
}

const highest = (cards: readonly Card[]): Card => most(cards, rankValue);
const lowest = (cards: readonly Card[]): Card => most(cards, (c) => -rankValue(c));

/* ------------------------------------------------------------------ */
/* Passing                                                             */
/* ------------------------------------------------------------------ */

function cardsToPass(hand: readonly Card[], jack: boolean, rng: Rng): Card[] {
  // A pinch of luck, so that computers with similar hands don't all pass alike.
  const burden = new Map(hand.map((c) => [c, burdenOf(c, hand, jack) + rng() * 3]));
  return [...hand].sort((a, b) => burden.get(b)! - burden.get(a)!).slice(0, PASS_COUNT);
}

/** How glad I would be to see the back of a card, before the first trick. */
function burdenOf(card: Card, hand: readonly Card[], jack: boolean): number {
  const suit = suitOf(card);
  const value = rankValue(card);
  const same = hand.filter((c) => suitOf(c) === suit);
  if (suit === "S") {
    // Small spades stay: they are what keeps the big ones from being pulled out.
    if (value < QUEEN_VALUE) return 0;
    const cover = same.filter((c) => rankValue(c) < QUEEN_VALUE).length;
    if (cover >= 4) return 5;
    return card === QUEEN ? 100 : 60 + value;
  }
  if (suit === "H") return value >= 9 ? 26 + value * 2 : value;
  // The jack is worth keeping, and so is everything that can catch it.
  if (jack && suit === "D" && value >= rankValue(JACK)) return -1;
  // An empty suit is a place to throw hearts from, so high cards of a short suit go first.
  return value * 2 + Math.max(0, 4 - same.length) * 6;
}

/* ------------------------------------------------------------------ */
/* Playing                                                             */
/* ------------------------------------------------------------------ */

function cardToPlay(view: View, me: PlayerId): Card {
  const cards = view.mine!.playable;
  if (cards.length === 1) return cards[0];
  if (!view.led) return toLead(view, cards);
  return suitOf(cards[0]) === view.led ? toFollow(view, me, cards) : toThrow(view, me, cards);
}

/** Cards I can't account for: in somebody else's hand, as far as I know. */
function unseen(view: View): Card[] {
  const known = new Set([...view.played, ...view.trick.map((p) => p.card), ...view.mine!.hand]);
  return packFor(view.seats.length).filter((c) => !known.has(c));
}

/** The queen is in somebody else's hand, waiting for me. */
function queenAtLarge(view: View): boolean {
  return unseen(view).includes(QUEEN);
}

/** Somebody else is on the way to the moon. */
function dangerousShooter(view: View, me: PlayerId): PlayerId | null {
  return view.chasing !== me ? view.chasing : null;
}

/** Without the cards I would only play if I had nothing else: the queen, and a jack worth ten points. */
function spare(view: View, cards: readonly Card[]): readonly Card[] {
  const rest = cards.filter((c) => c !== QUEEN && !(view.jack && c === JACK));
  return rest.length ? rest : cards;
}

function toFollow(view: View, me: PlayerId, cards: readonly Card[]): Card {
  const top = rankValue(view.trick.find((p) => p.seat === view.winning)!.card);
  const ducks = cards.filter((c) => rankValue(c) < top);
  const over = cards.filter((c) => rankValue(c) > top);
  if (ducks.includes(QUEEN)) return QUEEN;

  const behind = view.seats.length - view.trick.length - 1;
  const usual = spare(view, cards);
  const high = highest(usual);
  if (behind === 0) {
    if (over.includes(JACK) && view.jack && view.worth < 10) return JACK;
    if (view.worth <= 0) return high;
    // A few points now are cheaper than somebody else's moon.
    const shooter = dangerousShooter(view, me);
    if (shooter && view.winning === shooter && view.worth <= 5 && rankValue(high) > top) return high;
    return ducks.length ? highest(spare(view, ducks)) : high;
  }

  // The jack is on the table, and this could be the card that catches it.
  if (view.worth < 0) return high;
  if (view.worth === 0 && safeToWin(view, me, usual, behind)) {
    // Above the queen of spades, the card that would catch her stays at home.
    const below = view.led === "S" && queenAtLarge(view) ? usual.filter((c) => rankValue(c) < QUEEN_VALUE) : usual;
    return below.length ? highest(below) : lowest(usual);
  }
  return ducks.length ? highest(spare(view, ducks)) : lowest(usual);
}

/** Nobody behind me is likely to throw points on this trick, so a high card can go cheaply. */
function safeToWin(view: View, me: PlayerId, cards: readonly Card[], behind: number): boolean {
  if (view.trickNo === 1) return true;
  if (view.led === "H") return false;
  if (view.led === "S" && queenAtLarge(view)) return cards.some((c) => rankValue(c) < QUEEN_VALUE);
  return unseen(view).filter((c) => suitOf(c) === view.led).length >= behind * 3;
}

/** I have none of the suit that was led, so this is the moment to get rid of something. */
function toThrow(view: View, me: PlayerId, cards: readonly Card[]): Card {
  if (cards.includes(QUEEN)) return QUEEN;
  const shooter = dangerousShooter(view, me);
  const feeding = shooter !== null && view.winning === shooter;
  const queenLoose = queenAtLarge(view);
  return most(cards, (c) => {
    const suit = suitOf(c);
    const value = rankValue(c);
    if (view.jack && c === JACK) return -100;
    if (suit === "S" && value > QUEEN_VALUE && queenLoose) return 80 + value;
    // Whoever wants all the hearts doesn't get mine. If one has to go it is the lowest: a high one can still stop them.
    if (suit === "H") return feeding ? -50 - value : 24 + value * 2;
    const same = cards.filter((x) => suitOf(x) === suit).length;
    return value * 2 + Math.max(0, 4 - same) * 4;
  });
}

/** The lead I am least likely to regret. Between two equals, the higher one goes. */
function toLead(view: View, cards: readonly Card[]): Card {
  const out = unseen(view);
  return most(cards, (c) => rankValue(c) / 100 - regret(view, c, out));
}

/** Roughly how many points leading this card would cost. */
function regret(view: View, card: Card, out: readonly Card[]): number {
  const suit = suitOf(card);
  const value = rankValue(card);
  const others = view.seats.length - 1;
  const theirs = out.filter((c) => suitOf(c) === suit);
  // Nobody can go over a card that nobody has the suit for, so everybody throws what they like on it.
  const winning = theirs.length ? theirs.filter((c) => rankValue(c) < value).length / theirs.length : 1;

  if (view.jack && card === JACK) return 10;
  if (card === QUEEN) return 20;
  if (suit === "S" && queenAtLarge(view)) {
    if (value > QUEEN_VALUE) return 13;
    // A small spade might flush her out, unless I hold the king or the ace she would land on.
    const exposed = view.mine!.hand.some((c) => suitOf(c) === "S" && rankValue(c) > QUEEN_VALUE);
    return exposed ? 3 : winning - 0.4;
  }
  // My own small spades are the queen's bodyguards.
  if (suit === "S" && view.mine!.hand.includes(QUEEN)) return 3;
  if (suit === "H") return winning * others + pointsOf(card, view.jack);
  // While everybody still has some of the suit, a high card is a free ride.
  if (theirs.length >= others * 3) return -winning / 2;
  return winning * (theirs.length >= others * 2 ? 1.5 : 4);
}
