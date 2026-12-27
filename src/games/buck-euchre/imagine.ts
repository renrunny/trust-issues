/**
 * Playing a hand of Buck Euchre in one's head, a few hundred times a second.
 *
 * A card is one number here: 32 times its suit, and its height. Suit 0 is
 * trumps, so the other jack of the colour simply is a 15 of suit 0. Nothing in
 * this file knows about views, names or secrets: bot.ts hands it cards that
 * could be where nobody has looked.
 */

import { SUITS, type Card, type Suit } from "@/cards/cards";
import type { Rng } from "@/game/rng";
import { height, suitWith } from "./cards";

export type Code = number;

const TOP = 16;
const suitCode = (suit: Suit, trumps: Suit): number => (suit === trumps ? 0 : 1 + SUITS.filter((s) => s !== trumps).indexOf(suit));
export const codeOf = (card: Card, trumps: Suit): Code => 32 * suitCode(suitWith(card, trumps), trumps) + height(card, trumps);

const suitIn = (c: Code): number => c >> 5;
const heightIn = (c: Code): number => c & 31;

/** A hand in the middle of being played. Seats are places in `hands`, counted round the table, and only those who are in have one. */
export interface Table {
  hands: Code[][];
  taken: number[];
  /** Whose turn it is. */
  turn: number;
  /** The suit to follow, or -1 before a card is led. */
  led: number;
  /** The best card on the table, and whose it is. */
  best: Code;
  bestBy: number;
  /** How many cards are on the table. */
  down: number;
  /** By code: 1 for cards that can't turn up any more, or never could, so that whoever is left with the best one knows it. */
  gone: Uint8Array;
}

export const newTable = (hands: Code[][], taken: number[], turn: number, gone: Uint8Array): Table => ({ hands, taken, turn, led: -1, best: 0, bestBy: -1, down: 0, gone });

const beats = (c: Code, best: Code): boolean => (suitIn(c) === suitIn(best) ? c > best : c < 32);

/** Nothing higher of its suit is still about. */
function isBoss(c: Code, gone: Uint8Array): boolean {
  for (let h = heightIn(c) + 1, x = c + 1; h <= TOP; h++, x++) if (!gone[x]) return false;
  return true;
}

/** Puts one card down, and sweeps the trick up if it was the last. */
export function lay(t: Table, c: Code): void {
  const hand = t.hands[t.turn];
  hand[hand.indexOf(c)] = hand[hand.length - 1];
  hand.pop();
  t.gone[c] = 1;
  if (t.led < 0 || beats(c, t.best)) {
    if (t.led < 0) t.led = suitIn(c);
    t.best = c;
    t.bestBy = t.turn;
  }
  t.down++;
  if (t.down < t.hands.length) {
    t.turn = (t.turn + 1) % t.hands.length;
    return;
  }
  t.taken[t.bestBy]++;
  t.turn = t.bestBy;
  t.led = -1;
  t.down = 0;
}

/** What a sensible player does without thinking for long: sure winners first, no strength wasted on a trick that is lost. */
export function byThumb(t: Table): Code {
  const hand = t.hands[t.turn];
  if (hand.length === 1) return hand[0];
  if (t.led < 0) return leadByThumb(hand, t.gone);

  let low = -1;
  let cheapest = -1;
  let highest = -1;
  let follows = false;
  for (const c of hand) if (suitIn(c) === t.led) follows = true;
  for (const c of hand) {
    if (follows && suitIn(c) !== t.led) continue;
    // Trumps are the last thing to throw away.
    if (low < 0 || rankToThrow(c) < rankToThrow(low)) low = c;
    if (!beats(c, t.best)) continue;
    if (cheapest < 0 || c < cheapest) cheapest = c;
    if (highest < 0 || c > highest) highest = c;
  }
  if (cheapest < 0) return low;
  const last = t.down === t.hands.length - 1;
  if (last || !follows) return cheapest;
  // Somebody comes after: a middling card would only be a present to them.
  return isBoss(highest, t.gone) || heightIn(highest) >= 13 ? highest : low;
}

const rankToThrow = (c: Code): number => heightIn(c) + (c < 32 ? 20 : 0);

function leadByThumb(hand: readonly Code[], gone: Uint8Array): Code {
  let trumps = 0;
  let trump = -1;
  for (const c of hand) if (c < 32) [trumps, trump] = [trumps + 1, Math.max(trump, c)];
  if (trumps && isBoss(trump, gone) && (trumps > 1 || trump === TOP)) return trump;
  let side = -1;
  for (const c of hand) if (c >= 32 && (side < 0 || heightIn(c) > heightIn(side))) side = c;
  if (side >= 0 && isBoss(side, gone)) return side;
  if (trumps > 2 || side < 0) return trump;
  return side;
}

/** Plays the rest of the hand and says who took how many tricks. */
export function playOut(t: Table): number[] {
  while (t.hands[t.turn].length) lay(t, byThumb(t));
  return t.taken;
}

/* ------------------------------------------------------------------ */
/* What a hand looks like at a glance                                  */
/* ------------------------------------------------------------------ */

/** Roughly how many tricks a hand is good for. */
export function worth(hand: readonly Code[]): number {
  let sum = 0;
  let trumps = 0;
  for (const c of hand) {
    const h = heightIn(c);
    if (c < 32) {
      trumps++;
      sum += h === 16 ? 1 : h === 15 ? 0.85 : h === 14 ? 0.7 : h === 13 ? 0.55 : h === 12 ? 0.45 : 0.35;
    } else if (h === 14) sum += 0.4;
    else if (h === 13) sum += 0.1;
  }
  return sum + (trumps > 2 ? 0.25 * (trumps - 2) : 0);
}

/** What a hand has to be worth for most people to stay in, by the number of players. Settled by watching the computers decide. */
const STAYS: readonly number[] = [0, 0, 0.7, 0.8, 0.95, 1, 0.95, 0.95, 0.95];
/** How far people are from being of one mind about that. */
const MOODS = 0.25;

/** Whether somebody with this hand would stay in. */
export const wouldStay = (hand: readonly Code[], players: number, rng: Rng): boolean => worth(hand) + (rng() - 0.5) * 2 * MOODS >= STAYS[players];

/** The card a dealer puts away for the turned-up one: the lowest of a side suit, if there is one, and a lonely one before one with company. */
export function putAway(hand: readonly Code[]): Code {
  let out = -1;
  let least = Infinity;
  for (const c of hand) {
    const company = hand.some((x) => x !== c && suitIn(x) === suitIn(c));
    const value = rankToThrow(c) + (heightIn(c) === 14 ? 6 : 0) + (company ? 3 : 0);
    if (value < least) [out, least] = [c, value];
  }
  return out;
}
