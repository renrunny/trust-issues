/**
 * The computer player: careful with its chips, awake to a good hand, and now
 * and then a little cheeky.
 *
 * Before the flop it looks its two cards up in a table. After that it deals the
 * unseen cards a hundred times in its head and counts how often it would win,
 * and compares that with the price of staying in. It also remembers who bets
 * big all the time, and believes them less.
 */

import { rankValue, suitOf, type Card } from "@/cards/cards";
import type { Rng } from "@/game/rng";
import type { PlayerId } from "@/hub/contract";
import { CHIP } from "./betting";
import { rate } from "./hands";
import { BOARD_SIZE, shuffleFirst, unseen } from "./odds";
import type { Move } from "./rules";
import type { ChoicesView, MyView, View } from "./view";

/* ------------------------------------------------------------------ */
/* What it knows                                                       */
/* ------------------------------------------------------------------ */

/** Everything it bases a decision on, read off its own view. */
interface Spot {
  view: View;
  me: PlayerId;
  mine: MyView;
  choices: ChoicesView;
  /** Who can still take the pot away. */
  rivals: PlayerId[];
  /** A bit more than 1 for somebody who has nothing left to lose. */
  daring: number;
  rng: Rng;
}

export function chooseMove(view: View, me: PlayerId, rng: Rng): Move | null {
  const { mine } = view;
  if (!mine?.choices) return null;
  const rivals = Object.keys(view.players).filter((id) => id !== me && (view.players[id].status === "in" || view.players[id].status === "allin"));
  // In the last hand, second place is worth as little as last place.
  const daring = view.last && view.players[me].place > 1 ? 1.35 : 1;
  const spot: Spot = { view, me, mine, choices: mine.choices, rivals, daring, rng };
  return view.board.length ? afterFlop(spot) : beforeFlop(spot);
}

/** How fast somebody gets a name for betting big. With this, two big bets in every three hands are as bold as it gets. */
const NOTORIETY = 1.6;
/** From this boldness on, a bet is no longer taken as a sign of good cards. */
const BLUFFER = 0.35;

/**
 * How freely this player makes big bets, from 0 to 1. The first one counts for
 * nothing, because anybody can have good cards once. But somebody who does it in
 * every hand doesn't have them every time, and shouldn't get away with it.
 */
function boldness(view: View, id: PlayerId): number {
  return Math.min(1, (NOTORIETY * Math.max(0, view.players[id].bigBets - 1)) / view.handNo);
}

const hasBet = (view: View, id: PlayerId): boolean => ["bet", "raise", "allin"].includes(view.players[id].did?.what ?? "");

/** The part of the pot that staying in costs, once the call is in it. */
const priceOf = ({ view, choices }: Spot): number => choices.call / (view.pot + choices.call);

/** Is the pot so large and the price so small that even these cards are worth it? */
function isBargain(spot: Spot): boolean {
  const { view, mine, choices, rivals, rng } = spot;
  // After an all-in nothing more can happen. Otherwise there will be more to pay later on.
  const margin = choices.callAllIn ? 0.02 : 0.1;
  const price = priceOf(spot);
  return price < 0.4 && winShare(view, mine, rivals, rng) > price + margin;
}

/* ------------------------------------------------------------------ */
/* Before the flop                                                     */
/* ------------------------------------------------------------------ */

/**
 * How often two cards win against two cards picked at random, in percent.
 * Rows and columns run from ace to two. Above the diagonal the cards are of one
 * suit, below it they aren't. Worked out with rate(), 60,000 deals for each.
 */
const STRENGTH = [
  [85, 67, 66, 65, 64, 63, 62, 61, 60, 60, 59, 58, 57], // A
  [65, 82, 63, 63, 62, 60, 58, 57, 57, 56, 55, 54, 53], // K
  [64, 61, 80, 60, 59, 58, 56, 54, 54, 53, 51, 51, 50], // Q
  [64, 61, 58, 78, 58, 56, 54, 52, 51, 50, 49, 48, 48], // J
  [63, 60, 57, 55, 75, 54, 53, 50, 49, 47, 47, 46, 45], // T
  [61, 58, 56, 54, 51, 72, 51, 49, 48, 46, 44, 43, 42], // 9
  [60, 56, 54, 51, 50, 48, 69, 48, 46, 45, 42, 41, 40], // 8
  [59, 55, 52, 50, 48, 46, 45, 66, 45, 43, 42, 40, 38], // 7
  [58, 55, 51, 48, 46, 44, 43, 42, 63, 43, 41, 40, 38], // 6
  [57, 53, 50, 47, 44, 42, 42, 40, 40, 60, 42, 39, 38], // 5
  [57, 52, 50, 46, 44, 41, 40, 39, 38, 38, 57, 39, 37], // 4
  [56, 52, 48, 46, 43, 40, 37, 37, 36, 36, 35, 54, 36], // 3
  [55, 50, 47, 44, 41, 39, 37, 35, 34, 34, 33, 33, 50], // 2
];

export function strengthOf([a, b]: readonly Card[]): number {
  const [high, low] = [rankValue(a), rankValue(b)].sort((x, y) => y - x).map((value) => 14 - value);
  return suitOf(a) === suitOf(b) ? STRENGTH[high][low] : STRENGTH[low][high];
}

/** In how many ways each strength can be dealt: 4 for two cards of one suit, 12 for two that aren't, 6 for a pair. */
const DEALS: readonly { strength: number; ways: number }[] = STRENGTH.flatMap((row, i) => row.map((strength, j) => ({ strength, ways: i === j ? 6 : i < j ? 4 : 12 })));
const ALL_DEALS = DEALS.reduce((sum, deal) => sum + deal.ways, 0);

/** Which share of all possible hands is better than this one: 0 for two aces, almost 1 for a three and a two. */
export function betterShare(cards: readonly Card[]): number {
  const mine = strengthOf(cards);
  return DEALS.reduce((sum, deal) => (deal.strength > mine ? sum + deal.ways : sum), 0) / ALL_DEALS;
}

/** For one, two, three, and more rivals: the more there are, the better a hand has to be. */
const against = (rivals: number, shares: readonly number[]): number => shares[Math.min(rivals, shares.length) - 1];

/** The same cards shouldn't always be played the same way. */
const wobble = (rng: Rng): number => 0.85 + rng() * 0.3;

/** With no more than this many big blinds there is no room for finesse: all in, or not at all. */
const SHORT = 7;

function beforeFlop(spot: Spot): Move {
  const { view, me, mine, daring, rng } = spot;
  const better = betterShare(mine.cards) / (daring * wobble(rng));
  const { big } = view.blinds;
  const stack = view.players[me].chips + view.players[me].bet;
  return view.high > big ? facingRaise(spot, better) : unraised(spot, better, stack / big);
}

/** Only the blinds are in, and perhaps some calls. */
function unraised(spot: Spot, better: number, bigBlinds: number): Move {
  const { view, choices, rivals, rng } = spot;
  const { big } = view.blinds;
  const good = better < against(rivals.length, [0.34, 0.25, 0.18, 0.13]);
  if (good && bigBlinds <= SHORT) return allIn(spot);
  if ((good && rng() < 0.85) || (bigBlinds > SHORT * 2 && rng() < 0.04)) {
    const callers = rivals.filter((id) => view.players[id].did?.what === "call").length;
    return raise(spot, big * (2.5 + callers + rng()), false);
  }
  if (choices.check) return { type: "check" };
  // The small blind gets in for half the price.
  const cheap = choices.call < big ? 1.3 : 1;
  const share = against(rivals.length, [0.8, 0.65, 0.52, 0.42]) * cheap;
  return (better < share && bigBlinds > SHORT / 2) || isBargain(spot) ? { type: "call" } : { type: "fold" };
}

function facingRaise(spot: Spot, better: number): Move {
  const { view, choices, rivals, rng } = spot;
  const heat = view.high / view.blinds.big;
  const great = better < against(rivals.length, [0.08, 0.05, 0.04]);
  if (great && heat < 15 && rng() < 0.75) return raise(spot, view.high * 3, true);
  // The dearer it is, the better the cards of whoever made it, and so the better mine have to be.
  const share = heat <= 3 ? 0.36 : heat <= 6 ? 0.22 : heat <= 12 ? 0.12 : 0.05;
  const pays = Math.min(1.5, Math.max(0.8, view.pot / choices.call / 2));
  const enough = share * pays * against(rivals.length, [1.7, 1.25, 1]);
  const raisers = rivals.filter((id) => hasBet(view, id));
  const bold = raisers.length ? Math.min(...raisers.map((id) => boldness(view, id))) : 0;
  const doubtful = bold * against(rivals.length, [0.5, 0.35, 0.25]);
  return better < Math.max(enough, doubtful) || isBargain(spot) ? { type: "call" } : { type: "fold" };
}

/* ------------------------------------------------------------------ */
/* After the flop                                                      */
/* ------------------------------------------------------------------ */

const DEALS_IN_MIND = 110;

/**
 * Which part of the pot these cards win on average, if the rest is dealt at
 * random. Whoever has bet or raised in this round rarely has nothing, so they
 * are given two hands and may keep the better one, unless they do it all the time.
 */
export function winShare(view: View, mine: MyView, rivals: readonly PlayerId[], rng: Rng): number {
  const rest = unseen(mine.cards, view.board);
  const missing = BOARD_SIZE - view.board.length;
  const meansIt = (id: PlayerId) => hasBet(view, id) && boldness(view, id) < BLUFFER;
  const hands = rivals.map((id) => (meansIt(id) ? 2 : 1));
  const needed = missing + 2 * hands.reduce((sum, n) => sum + n, 0);
  let won = 0;
  for (let deal = 0; deal < DEALS_IN_MIND; deal++) {
    shuffleFirst(rest, needed, rng);
    const board = [...view.board, ...rest.slice(0, missing)];
    const own = rate([...mine.cards, ...board]);
    let next = missing;
    let ties = 0;
    let beaten = false;
    for (const n of hands) {
      let best = 0;
      for (let i = 0; i < n; i++, next += 2) best = Math.max(best, rate([rest[next], rest[next + 1], ...board]));
      if (best > own) beaten = true;
      if (best === own) ties++;
    }
    if (!beaten) won += 1 / (ties + 1);
  }
  return won / DEALS_IN_MIND;
}

function afterFlop(spot: Spot): Move {
  const { view, mine, choices, rivals, daring, rng } = spot;
  const share = winShare(view, mine, rivals, rng) * daring ** 0.3;
  return choices.check ? unbet(spot, share) : facingBet(spot, share);
}

function unbet(spot: Spot, share: number): Move {
  const { view, choices, rivals, rng } = spot;
  const strong = share > against(rivals.length, [0.62, 0.48, 0.4, 0.34]) * wobble(rng) ** 0.5;
  if (choices.raise && strong && rng() < 0.85) return raise(spot, view.pot * (0.4 + rng() * 0.4), share > 0.72);
  const bluff = rng() < against(rivals.length, [0.16, 0.07, 0.02]);
  if (choices.raise && bluff) return raise(spot, view.pot * (0.35 + rng() * 0.25), false);
  return { type: "check" };
}

function facingBet(spot: Spot, share: number): Move {
  const { view, me, choices, rivals, rng } = spot;
  const { call } = choices;
  const price = priceOf(spot);
  if (choices.raise && share > against(rivals.length, [0.8, 0.68, 0.6]) && rng() < 0.7) {
    return raise(spot, view.high + (view.pot + call) * (0.5 + rng() * 0.4), true);
  }
  // A small bet is worth a look, out of curiosity. It takes more to pay a high price with a large part of what is left.
  const nerves = 0.35 * price * (call / view.players[me].chips) - 0.05 + (rng() - 0.5) * 0.06;
  return share > price + nerves ? { type: "call" } : { type: "fold" };
}

/* ------------------------------------------------------------------ */
/* Sizes                                                               */
/* ------------------------------------------------------------------ */

const checkOrCall = ({ choices }: Spot): Move => ({ type: choices.check ? "check" : "call" });

function allIn(spot: Spot): Move {
  const { raise: range } = spot.choices;
  return range ? { type: "raise", to: range.max } : checkOrCall(spot);
}

/**
 * Bets or raises to about `to`. A bet that would leave next to nothing behind
 * is an all-in, and that has to be worth it. If it isn't, checking or calling
 * will do.
 */
function raise(spot: Spot, to: number, worthEverything: boolean): Move {
  const range = spot.choices.raise;
  if (!range) return checkOrCall(spot);
  const rounded = Math.max(range.min, Math.round(to / CHIP) * CHIP);
  if (rounded < range.max * 0.6) return { type: "raise", to: rounded };
  return worthEverything ? allIn(spot) : checkOrCall(spot);
}
