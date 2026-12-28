/**
 * The computer player. It sees what a person in its seat would see: its own
 * view, and nothing else.
 *
 * It plays like a sensible uncle: best cards face up, low cards first, twos,
 * aces and tens kept for later, and an eye on whoever comes next. When they are
 * nearly out, it puts something on the pile that they will hardly beat. What it
 * finds more or less important was settled by playing out some thousands of
 * positions to the end.
 */

import { RANKS, rankOf, type Card } from "@/cards/cards";
import { pickOne, type Rng } from "@/game/rng";
import type { PlayerId } from "@/hub/contract";
import { BURN, burns, goesOn, isSpecial, RESET, valueOf } from "./ranks";
import type { Move } from "./rules";
import type { Choice, PlayerView, View } from "./view";

/** How often it leaves one of its two favourites in the hand, where it can be used at once. Nobody plans everything. */
const IMPATIENT = 0.3;
/** How far its mood goes: about the difference between a six and a seven. */
const MOOD = 1;
/** An ace stops nearly everybody, so it is worth more than its place after the king. A two goes before it, and a ten last. */
const DEAR = { ace: 16, two: 14.5, ten: 18 };
/** Better than anything else: no cards left at the end of this turn. */
const OUT = 100;

function chooseUp(six: readonly Card[], rng: Rng): Card[] {
  // The ones that go on nearly anything, for the end, when there is nothing to draw any more.
  const best = [...six].sort((a, b) => valueOf(b) - valueOf(a));
  const up = best.slice(0, 3);
  if (up.every(isSpecial) || (isSpecial(up[1]) && rng() < IMPATIENT)) return [...up.slice(1), best[3]];
  return up;
}

/* ------------------------------------------------------------------ */
/* Whoever comes next                                                  */
/* ------------------------------------------------------------------ */

/** The next player round the table who still has cards. */
function nextOf(view: View, me: PlayerId): PlayerView {
  const order = Object.keys(view.players);
  const at = order.indexOf(me);
  const id = [...order.slice(at + 1), ...order.slice(0, at)].find((x) => view.players[x].out === null) ?? me;
  return view.players[id];
}

/** The chance that they have nothing for this card, going by what everybody can see. */
function stuck(next: PlayerView, card: Card, low: boolean): number {
  const top = rankOf(card);
  if (next.stage === "up") return next.up.some((c) => c && goesOn(c, top, low)) ? 0 : 1;
  const bad = RANKS.filter((r) => !goesOn(`${r}S`, top, low)).length / RANKS.length;
  return next.stage === "down" ? bad : bad ** Math.min(next.hand, 6);
}

/* ------------------------------------------------------------------ */
/* Which cards                                                         */
/* ------------------------------------------------------------------ */

const dearness = (card: Card): number => (rankOf(card) === "A" ? DEAR.ace : rankOf(card) === RESET ? DEAR.two : rankOf(card) === BURN ? DEAR.ten : valueOf(card));

/** Whether all of these can go in one turn that starts at an empty table: burn, burn, and one more. */
function goesOut(hand: readonly Card[], up: readonly Card[], down: number): boolean {
  const open = hand.length ? hand : up;
  // Whatever the last blind one is, it fits where there is nothing to beat.
  if (!open.length) return down <= 1;
  return [...new Set(open.map(rankOf))].some((rank) => {
    const rest = open.filter((c) => rankOf(c) !== rank);
    const after = hand.length ? { hand: rest, up } : { hand: [], up: rest };
    if (rank === BURN || open.length - rest.length >= 4) return goesOut(after.hand, after.up, down);
    return !after.hand.length && !after.up.length && !down;
  });
}

/** What it is worth to play all or some of these, higher is better. */
function score(view: View, me: PlayerId, choice: Choice, count: number): number {
  const cards = choice.cards.slice(0, count);
  const own = view.players[me];
  const late = view.stock === 0;
  const burning = burns([...view.pile.flatMap((x) => x.cards), ...cards]);
  if (own.left === count) return OUT;
  if (burning && late) {
    const rest = (all: readonly (Card | null)[]) => all.filter((c): c is Card => c !== null && !cards.includes(c));
    if (goesOut(rest(view.mine!.hand), rest(own.up), own.down.filter((x) => x).length)) return OUT;
  }

  // Low cards first, and low ones together. A second good one is better played on its own, except for twos at the end.
  const worth = dearness(cards[0]);
  const more = count - 1;
  let n = -worth + more * (rankOf(cards[0]) === RESET ? (late ? 7 : 2) : worth < 13 ? 1.5 : -0.5);
  if (burning) return rankOf(cards[0]) === BURN ? n : n + 4;

  // It is worth more to stop them if there is a big pile to take, and if they are nearly out.
  const next = nextOf(view, me);
  n += stuck(next, cards[0], view.ranks.low !== null) * (2 + 0.6 * Math.min(view.pileCount + count, 12) + 6 / next.left - more);
  return n;
}

function chooseCards(view: View, me: PlayerId, rng: Rng): Card[] {
  let best: Card[] = [];
  let top = -Infinity;
  for (const choice of view.mine!.choices) {
    for (const { count } of choice.plays) {
      const n = score(view, me, choice, count) + rng() * MOOD;
      if (n > top) [best, top] = [choice.cards.slice(0, count), n];
    }
  }
  return best;
}

/** What the computer would do in this seat, or null if there is nothing to do. */
export function chooseMove(view: View, me: PlayerId, rng: Rng): Move | null {
  const { mine } = view;
  if (!mine || view.answered.includes(me)) return null;
  if (mine.six) return { type: "arrange", up: chooseUp(mine.six, rng) };
  if (mine.flips) return { type: "flip", slot: pickOne(mine.flips, rng) };
  return mine.legal ? { type: "play", cards: chooseCards(view, me, rng) } : null;
}
