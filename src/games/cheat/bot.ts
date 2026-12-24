/**
 * How a computer player lies, and when it stops believing others.
 *
 * Everything is decided from the player's own view, the same one a phone gets.
 */

import { rankOf, type Card, type Rank } from "@/cards/cards";
import type { Rng } from "@/game/rng";
import type { PlayerId } from "@/hub/contract";
import type { Mine, View } from "./rules";

/** How often a wrong card is slipped in with the right ones, when nothing calls for a lie. */
const SLIP_ONE_IN = 0.18;
/** How many cards go down when there is nothing true to put down: mostly one, sometimes two, rarely three. */
const LIE_SIZES = [0, 0.66, 0.27, 0.07];
/** How often the last two or three cards go down in one brave lie. Without it, last cards would always be the truth. */
const BRAVE_FINISH = 0.3;
/** From this turn on, computer players slowly lose their appetite for calling. */
const TIRED_AFTER = 45;

/* ------------------------------------------------------------------ */
/* Putting cards down                                                  */
/* ------------------------------------------------------------------ */

/** Cards that aren't of this rank, the ones that will be of no use for longest first. */
function leastUseful(me: Mine, rank: Rank): Card[] {
  const wait = (c: Card) => me.coming.indexOf(rankOf(c));
  return me.cards.filter((c) => rankOf(c) !== rank).sort((a, b) => wait(b) - wait(a) || (a < b ? -1 : 1));
}

export function chooseCards(view: View, rng: Rng): Card[] {
  const me = view.me!;
  const honest = me.matching.slice(0, view.most);
  const rest = leastUseful(me, view.rank);
  if (rest.length && me.cards.length > 1 && me.cards.length <= 3 && rng() < BRAVE_FINISH) return me.cards;

  // One bold move now, and all that is left can go down truthfully next time.
  const keep = rest.filter((c) => rankOf(c) === me.coming[0]);
  const dump = rest.filter((c) => rankOf(c) !== me.coming[0]);
  if (keep.length && dump.length && honest.length + dump.length <= 3 && rng() < 0.6) return [...honest, ...dump];

  if (honest.length) {
    // A single card left over is worth keeping until its own rank comes round.
    const room = honest.length < 3 && rest.length > 1;
    return room && rng() < SLIP_ONE_IN ? [...honest, rest[0]] : honest;
  }

  const dice = rng();
  const size = dice < LIE_SIZES[1] ? 1 : dice < LIE_SIZES[1] + LIE_SIZES[2] ? 2 : 3;
  return rest.slice(0, Math.max(1, Math.min(size, rest.length - 1)));
}

/* ------------------------------------------------------------------ */
/* Believing others                                                    */
/* ------------------------------------------------------------------ */

/** The chance of exactly k hits in n tries. */
function exactly(k: number, n: number, p: number): number {
  if (k < 0 || k > n) return 0;
  let ways = 1;
  for (let i = 0; i < k; i++) ways = (ways * (n - i)) / (i + 1);
  return ways * p ** k * (1 - p) ** (n - k);
}

/**
 * How likely it is that the claim on the table is a lie, from 0 to 1.
 *
 * I know where some cards of the rank are. The rest could be anywhere, so how
 * many of them the other player had depends on how many cards they held. They
 * may have had exactly what they said; or none at all, and had to lie; or one
 * fewer, and slipped one in.
 */
export function doubt(view: View): number {
  const me = view.me!;
  const { who, count } = view.claim!;
  const elsewhere = view.most - me.known;
  if (count > elsewhere) return 1;
  const held = view.seats[who].cards + count;
  const unseen = 52 * view.packs - me.cards.length - me.inPile.length;
  const share = Math.min(0.95, held / unseen);
  const truth = exactly(count, elsewhere, share);
  const lie = exactly(0, elsewhere, share) * (LIE_SIZES[count] ?? 0.01) + (count > 1 ? exactly(count - 1, elsewhere, share) * SLIP_ONE_IN : 0);
  return lie / (truth + lie);
}

/**
 * Whether this player lets the claim go.
 *
 * Works out how likely the table as a whole should be to call, and leaves each
 * player their share of that. Otherwise a table of eight would call everything.
 */
export function believes(view: View, me: PlayerId, rng: Rng): boolean {
  const lie = doubt(view);
  if (lie === 1) return rng() < 0.05;
  const others = Object.keys(view.seats).filter((id) => id !== me).length;
  return rng() < (1 - tableCalls(view, lie)) ** (1 / others);
}

/** How likely it should be that anybody calls this claim, from 0 to 1. */
function tableCalls(view: View, lie: number): number {
  const left = view.seats[view.claim!.who].cards;
  // After a good while nobody is as fussy any more. It also keeps a hand from going on all evening.
  const tired = Math.min(0.25, Math.max(0, view.turn - TIRED_AFTER) * 0.005);
  // Their last cards: if nobody says anything now, it is over. Even so, a brave lie gets by now and then.
  if (left === 0) return 0.35 + 0.4 * lie - tired;
  // A big pile makes people careful, and somebody who is nearly out makes them brave.
  const nerve = 0.5 + Math.min(view.pile, 25) * 0.01 - (left <= 2 ? 0.15 : 0) + tired;
  return Math.min(0.8, 0.05 + Math.max(0, lie - nerve) * 2);
}
