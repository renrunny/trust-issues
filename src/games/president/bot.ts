/**
 * The computer player for President. It sees what a phone sees: its own cards,
 * how many everybody holds, and what has been played.
 *
 * It plays like a sensible aunt: low cards first, sets kept together, aces and
 * twos saved for when they matter, and an eye on whoever is nearly out.
 */

import { pack, type Card } from "@/cards/cards";
import type { Rng } from "@/game/rng";
import type { PlayerId } from "@/hub/contract";
import type { Move, View } from "./rules";
import { groupsOf, valueOf, type Group } from "./sets";

const TEN = 10;
const KING = 13;
const ACE = 14;
const TWO = 15;

/** Cards I could still meet: neither in my hand nor on the table so far. */
function unseen(view: View): Card[] {
  const seen = new Set([...view.mine!.hand, ...view.gone, ...view.pile.flatMap((x) => x.cards)]);
  return pack().filter((c) => !seen.has(c));
}

/**
 * The fewest cards a rival still holds, once there are only one or two of them.
 * Before that somebody is always nearly out, and spending a high card to stop
 * them only helps the others.
 */
function closest(view: View, me: PlayerId): number {
  const rivals = Object.entries(view.players).filter(([id, p]) => id !== me && p.cards > 0);
  return rivals.length > 2 ? Infinity : Math.min(...rivals.map(([, p]) => p.cards));
}

/** What is left of my sets after playing some of them. */
function rest(groups: readonly Group[], used: Group, count: number): Group[] {
  return groups.flatMap((g) => (g !== used ? [g] : g.cards.length > count ? [{ ...g, cards: g.cards.slice(count) }] : []));
}

/* ------------------------------------------------------------------ */
/* Giving cards back                                                   */
/* ------------------------------------------------------------------ */

/** How hard a hand is to get rid of: every set takes a turn, and a low one hardly ever fits. */
function burden(hand: readonly Card[]): number {
  return groupsOf(hand).reduce((sum, g) => sum + TWO - g.value, 0);
}

/** Every way to pick `count` cards. There are at most a hundred or so. */
function picks(cards: readonly Card[], count: number): Card[][] {
  if (count === 0) return [[]];
  return cards.flatMap((c, i) => picks(cards.slice(i + 1), count - 1).map((others) => [c, ...others]));
}

/** The cards that leave the best hand behind. Between equals, the lowest ones go. */
function chooseGift(hand: readonly Card[], count: number): Card[] {
  const cost = (gift: Card[]) => burden(hand.filter((c) => !gift.includes(c))) + gift.reduce((sum, c) => sum + valueOf(c), 0) / 100;
  return picks(hand, count).reduce((best, gift) => (cost(gift) < cost(best) ? gift : best));
}

/* ------------------------------------------------------------------ */
/* Playing                                                             */
/* ------------------------------------------------------------------ */

function lead(view: View, me: PlayerId): Card[] {
  const groups = groupsOf(view.mine!.hand);
  if (groups.length === 1) return groups[0].cards;
  const isSafe = safeAgainst(unseen(view));

  // Only one set can be beaten: play all the others first, and nobody else gets a turn that matters.
  const safe = groups.filter((g) => isSafe(g.value, g.cards.length));
  if (safe.length >= groups.length - 1) return safe[0].cards;

  // Somebody with one card left goes out on a single, and with two on a pair, so lead something else if there is anything.
  const near = closest(view, me);
  const ordinary = groups.filter((g) => g.value < TWO);
  const harmless = ordinary.filter((g) => near > 2 || g.cards.length !== near);
  if (!harmless.length) return ordinary.at(-1)!.cards;

  // Otherwise the lowest goes first, and a pair a little sooner than a single card.
  const order = (g: Group) => g.value - 0.6 * (g.cards.length - 1);
  return harmless.reduce((best, g) => (order(g) < order(best) ? g : best)).cards;
}

/** Whether nobody can hold anything that beats `count` cards of this value. */
function safeAgainst(others: readonly Card[]): (value: number, count: number) => boolean {
  const theirs = groupsOf(others);
  return (value, count) => !theirs.some((g) => g.value > value && g.cards.length >= count);
}

/** The cards to put on the pile, or null to pass. */
function follow(view: View, me: PlayerId, rng: Rng): Card[] | null {
  const { hand, legal } = view.mine!;
  const count = view.top!.cards.length;
  const groups = groupsOf(hand);
  const options = groups.filter((g) => legal!.includes(g.cards[0]));
  if (!options.length) return null;

  const isSafe = safeAgainst(unseen(view));
  const near = closest(view, me);
  const top = valueOf(view.top!.cards[0]);

  // Out at once, or certain to be: take the pile and there is one set left that others could beat.
  const wins = options.find((g) => {
    const after = rest(groups, g, count);
    return !after.length || (isSafe(g.value, count) && after.filter((x) => !isSafe(x.value, x.cards.length)).length <= 1);
  });
  if (wins) return wins.cards.slice(0, count);

  // Somebody could go out on this pile: put down the highest there is.
  if (near === count) return options.at(-1)!.cards.slice(0, count);

  const whole = options.find((g) => g.cards.length === count && g.value < TWO);
  if (whole && (whole.value < KING || isWorthIt(whole.value, top, groups.length, near) || rng() < 0.4)) return whole.cards;

  // Breaking up a set makes the hand no shorter, so only do it for something high.
  const broken = options.find((g) => g.cards.length > count && g.value > TEN && g.value < TWO);
  if (broken && (near <= 2 || rng() < 0.3)) return broken.cards.slice(0, count);

  // A two always takes the pile. Worth it near the end, or to stop somebody.
  const two = options.find((g) => g.value === TWO);
  if (two && (groups.length <= 3 || near <= 3 || (top >= KING && rng() < 0.35))) return two.cards.slice(0, count);
  return null;
}

/** Whether to spend a king or an ace now: on something high, or late in the hand. */
function isWorthIt(value: number, top: number, sets: number, near: number): boolean {
  return top >= value - (value === ACE ? 4 : 3) || sets <= 5 || near <= 4;
}

/** What the computer would do in this seat, decided from nothing but this seat's view. */
export function chooseMove(view: View, me: PlayerId, rng: Rng): Move | null {
  const mine = view.mine;
  if (!mine) return null;
  if (view.phase === "swap") return mine.swap?.choosing ? { type: "give", cards: chooseGift(mine.hand, mine.swap.count) } : null;
  if (view.phase !== "play" || view.turn !== me) return null;
  const cards = view.top ? follow(view, me, rng) : lead(view, me);
  return cards ? { type: "play", cards } : { type: "pass" };
}
