/**
 * What Hearts, Spades, Euchre and the rest of their family have in common:
 * follow the suit that was led, highest card takes it.
 *
 * Games with their own idea of rank or suit (a jack that counts as trumps, a
 * card that always wins) pass their own functions; the defaults are ace high
 * and the suit printed on the card.
 */

import { rankValue, suitOf, type Card, type Suit } from "./cards";

/** One card on the table, and who put it there. */
export interface Play {
  seat: string;
  card: Card;
}

export interface TrickRules {
  trumps?: Suit | null;
  /** Which suit a card counts as. */
  suit?: (card: Card) => Suit;
  /** Higher wins, among cards of the same suit. */
  rank?: (card: Card) => number;
}

/** The suit that has to be followed, or null while nothing has been led. */
export function ledSuit(trick: readonly Play[], rules: TrickRules = {}): Suit | null {
  return trick.length ? (rules.suit ?? suitOf)(trick[0].card) : null;
}

/** The cards that follow suit, or the whole hand if none do. */
export function follow(hand: readonly Card[], trick: readonly Play[], rules: TrickRules = {}): Card[] {
  const led = ledSuit(trick, rules);
  if (!led) return [...hand];
  const suit = rules.suit ?? suitOf;
  const same = hand.filter((c) => suit(c) === led);
  return same.length ? same : [...hand];
}

/** Which play is winning so far. Null for an empty trick. */
export function winning(trick: readonly Play[], rules: TrickRules = {}): Play | null {
  const suit = rules.suit ?? suitOf;
  const rank = rules.rank ?? rankValue;
  const led = ledSuit(trick, rules);
  let best: Play | null = null;
  for (const play of trick) {
    if (!best) {
      best = play;
      continue;
    }
    const s = suit(play.card);
    const b = suit(best.card);
    if (s === b ? rank(play.card) > rank(best.card) : s === rules.trumps) best = play;
  }
  return best && led ? best : null;
}

/** The seat after this one, going round to the left. */
export function nextSeat(seats: readonly string[], seat: string, step = 1): string {
  const i = seats.indexOf(seat);
  return seats[(((i + step) % seats.length) + seats.length) % seats.length];
}

/** Everybody once, starting with this seat. */
export function fromSeat(seats: readonly string[], seat: string): string[] {
  const i = Math.max(0, seats.indexOf(seat));
  return [...seats.slice(i), ...seats.slice(0, i)];
}
