/**
 * How a computer player lies, and when it stops believing others.
 *
 * Everything is decided from the player's own view, the same one a phone gets.
 */

import { rankOf, type Card, type Rank } from "@/cards/cards";
import type { Rng } from "@/game/rng";
import type { PlayerId } from "@/hub/contract";
import type { Mine, View } from "./view";

/** Below this many cards on the table, being caught doesn't hurt much, and a computer player gets bolder. */
const SMALL_PILE = 8;
/** How often a wrong card is slipped in with the right ones, when nothing calls for a lie. */
const SLIP = { small: 0.12, big: 0.03 };
/** With nothing true to put down and a small pile: how often two or three cards go down instead of one. */
const LIE_WITH = { two: 0.15, three: 0.04 };
/** How often the last two or three cards go down in one brave lie. */
const BRAVE_FINISH = 0.15;
/** On their last turn, if only a lie would leave them with the fewest cards: how often they risk it, and with how many cards at most. */
const LAST_CHANCE = { often: 0.5, cards: 4 };

/** The fewest cards that anybody but this player holds. */
function fewestBesides(view: View, who: PlayerId): number {
  return Math.min(...Object.keys(view.seats).filter((id) => id !== who).map((id) => view.seats[id].cards));
}

/* ------------------------------------------------------------------ */
/* Putting cards down                                                  */
/* ------------------------------------------------------------------ */

/** Cards that aren't of this rank, the ones that will be of no use for longest first. */
function leastUseful(me: Mine, rank: Rank): Card[] {
  const wait = (c: Card) => {
    const turns = me.coming.indexOf(rankOf(c));
    // It doesn't come round again before the hand ends.
    return turns < 0 ? me.coming.length : turns;
  };
  return me.cards.filter((c) => rankOf(c) !== rank).sort((a, b) => wait(b) - wait(a) || (a < b ? -1 : 1));
}

export function chooseCards(view: View, rng: Rng): Card[] {
  const me = view.me!;
  const honest = me.matching;
  const rest = leastUseful(me, view.rank);
  if (view.countdown?.rounds === 1) {
    const needed = me.cards.length - fewestBesides(view, view.current) + 1;
    const brave = needed <= LAST_CHANCE.cards && rng() < LAST_CHANCE.often;
    return [...honest, ...rest].slice(0, Math.max(1, honest.length, brave ? needed : 0));
  }

  const small = view.pile < SMALL_PILE;
  if (rest.length && me.cards.length > 1 && me.cards.length <= 3 && rng() < BRAVE_FINISH) return me.cards;

  if (honest.length) {
    // A single card left over is worth keeping until its own rank comes round.
    const room = honest.length < view.most && rest.length > 1;
    return room && rng() < (small ? SLIP.small : SLIP.big) ? [...honest, rest[0]] : honest;
  }

  const dice = small ? rng() : 1;
  const size = dice < LIE_WITH.three ? 3 : dice < LIE_WITH.three + LIE_WITH.two ? 2 : 1;
  // Whatever happens, one card stays behind, unless it is the last one.
  return rest.slice(0, Math.max(1, Math.min(size, rest.length - 1)));
}

/* ------------------------------------------------------------------ */
/* Believing others                                                    */
/* ------------------------------------------------------------------ */

/**
 * How others lie, as far as a computer player expects: how often somebody with
 * nothing true to put down says one, two, three or four cards, and how often a
 * wrong one is slipped in. People are bolder than computers, so this is too.
 */
const OTHERS_LIE_WITH = [0, 0.65, 0.2, 0.1, 0.15];
const OTHERS_SLIP = 0.15;
/** How slowly a reputation is made: higher takes more cards turned over. */
const KNOWN_FOR = 2;
/** How much cards of one rank stick together, because piles change hands whole. Lower is stickier. */
const STICKY = 3;

/**
 * The chance that somebody with this share of the unseen cards holds exactly k
 * of the n that are left of a rank. Holding one makes the next more likely.
 */
function exactly(k: number, n: number, share: number): number {
  if (k < 0 || k > n) return 0;
  let chance = 1;
  for (let i = 0; i < k; i++) chance *= ((share * STICKY + i) * (n - i)) / (i + 1);
  for (let i = 0; i < n - k; i++) chance *= (1 - share) * STICKY + i;
  for (let i = 0; i < n; i++) chance /= STICKY + i;
  return chance;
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
  const had = (n: number) => exactly(n, elsewhere, share);
  const truth = had(count);
  const slipped = count > 1 ? had(count - 1) * OTHERS_SLIP : 0;
  const lie = had(0) * (OTHERS_LIE_WITH[count] ?? 0.02) + slipped;
  // Everybody remembers who was caught, and who was telling the truth all along.
  const { doubted, caught } = view.seats[who];
  const name = (KNOWN_FOR + caught) / (KNOWN_FOR + doubted - caught);
  return (lie * name) / (truth + lie * name);
}

/**
 * Whether this player believes the claim, or at least says so.
 *
 * Works out how likely the table as a whole should be to call, and leaves each
 * player their share of that. Otherwise a table of eight would call everything.
 */
export function believes(view: View, me: PlayerId, rng: Rng): boolean {
  const lie = doubt(view);
  // They can prove it, but even a computer player looks out of the window now and then.
  if (lie === 1) return rng() < 0.05;
  const listeners = Object.keys(view.seats).length - 1;
  return rng() < (1 - tableCalls(view, lie)) ** (1 / listeners);
}

/** How likely it should be that anybody calls this claim, from 0 to 1. */
function tableCalls(view: View, lie: number): number {
  const { who } = view.claim!;
  const left = view.seats[who].cards;
  const ahead = view.countdown?.rounds === 1 && left < fewestBesides(view, who);
  // If nobody says anything now, they are as good as home. Even so, a brave lie gets by now and then.
  if (left === 0 || ahead) return 0.3 + 0.5 * lie;
  // How sure they want to be. A big pile makes people careful, and so does being nearly out themselves.
  // Somebody else who is nearly out makes them brave.
  const few = (cards: number) => Math.max(0, 1 - cards / 8);
  const nerve = 0.55 + Math.min(view.pile, 20) * 0.01 + 0.3 * few(view.me!.cards.length) - 0.3 * few(left);
  return Math.min(0.8, 0.03 + Math.max(0, lie - nerve));
}
