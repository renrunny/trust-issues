/**
 * How the computer plays Ninety-Nine. It knows its own three cards, the count,
 * and how often everybody has played in this hand, like anybody at the table.
 * It doesn't keep track of which cards are gone.
 *
 * Exactly one person loses each hand, so it asks one question of every card it
 * could play: how likely is it that this person will be me? To find out it
 * plays the hand to its end in its head, again and again, with cards that could
 * be anywhere and people who do what most people do.
 */

import { RANKS, rankOf, type Card, type Rank } from "@/cards/cards";
import { randInt, type Rng } from "@/game/rng";
import type { PlayerId } from "@/hub/contract";
import { isSaver, LIMIT, waysFor, type Way } from "./count";
import type { Move, View } from "./rules";

/** Settled by playing thousands of matches, against itself and against people who play by one simple rule. */
export const TUNED = {
  /** How often it plays the hand to its end for every card. Few enough to be wrong now and then. */
  tries: 60,
  /** It does what most people do, unless something else is better by this much. */
  habit: 0.03,
  /**
   * A king on a low count is a rude surprise for the next player, and hardly costs a thing. But a count that jumps
   * from 12 to 99 is half the fun for everybody, so it holds back: this much at nothing, and less as the count grows.
   */
  manners: 0.1,
  /** From this count on it doesn't hold back any more. */
  gloves: 60,
};

/** Only ranks matter here, so inside its head a card is its place in RANKS. That keeps the thinking quick. */
type Held = number;
const cardOf = (rank: Rank): Card => `${rank}S`;
const idOf = (rank: Rank): Held => RANKS.indexOf(rank);
/** For every rank and every count: what the count becomes. An ace is eleven as long as that fits. -1 if the card doesn't. */
const BECOMES = RANKS.map((r) => Array.from({ length: LIMIT + 1 }, (_, n) => waysFor(cardOf(r), n).at(-1)?.total ?? -1));
const SAVES = RANKS.map((r) => isSaver(cardOf(r)));
/** What always fits, in the order people let go of it. */
const SAVERS = (["9", "4", "T", "K"] as const).map(idOf);
const [FOUR, KING] = [idOf("4"), idOf("K")];

/** What most people do: as close to 99 as an ordinary card gets them, and a saver only if they have to. The place in the hand, or -1. */
function usual(hand: readonly Held[], count: number): number {
  let best = -1;
  let most = -1;
  for (let i = 0; i < hand.length; i++) {
    const total = SAVES[hand[i]] ? -1 : BECOMES[hand[i]][count];
    if (total > most) {
      most = total;
      best = i;
    }
  }
  for (let i = 0; best < 0 && i < SAVERS.length; i++) best = hand.indexOf(SAVERS[i]);
  return best;
}

/** One way to play one of my cards. */
interface Option {
  /** Its place in my hand. */
  at: number;
  card: Card;
  way: Way;
  /** How often I lost the hand after it. */
  lost: number;
}

/** The hand from this card on, until somebody is stuck. True if that is me. `fresh` is the nth card off the stock. */
function goesWrong(option: Option, hands: readonly (readonly Held[])[], me: number, direction: 1 | -1, fresh: (n: number) => Held): boolean {
  const held = hands.map((h) => h.slice());
  const seats = held.length;
  let count = option.way.total;
  let who = me;
  let at = option.at;
  let way: number = direction;
  // It always ends by itself, but nobody wants to wait for a hand that hardly ever does.
  for (let n = 0; n < 200; n++) {
    const four = held[who][at] === FOUR;
    held[who][at] = fresh(n);
    if (four && seats > 2) way = -way;
    // With two at the table a four means another turn.
    if (!four || seats > 2) who = (who + way + seats) % seats;
    at = usual(held[who], count);
    if (at < 0) return who === me;
    count = BECOMES[held[who][at]][count];
  }
  return false;
}

/** A move for the owner of this view, or null if it isn't their turn. */
export function chooseMove(view: View, me: PlayerId, rng: Rng, how = TUNED): Move | null {
  if (!view.mine?.legal || view.turn !== me) return null;
  const options: Option[] = view.mine.cards.flatMap((c, at) => c.ways.map((way) => ({ at, card: c.card, way, lost: 0 })));
  const mine = view.mine.hand.map((c) => idOf(rankOf(c)));
  const seats = Object.keys(view.players).filter((id) => view.players[id].cards > 0);
  const turns = seats.map((id) => view.plays.filter((p) => p.who === id).length);
  const any = (): Held => randInt(rng, RANKS.length);
  /** What somebody probably holds after so many turns: they started with anything, and kept what will save them. */
  const likely = (played: number): Held[] => {
    const hand = [any(), any(), any()];
    for (let i = 0; i < played; i++) hand[usual(hand, 0)] = any();
    return hand;
  };
  if (options.length > 1) {
    for (let i = 0; i < how.tries; i++) {
      // The same cards for every option, so that luck doesn't choose between them.
      const hands = seats.map((id, k) => (id === me ? mine : likely(turns[k])));
      const stock: Held[] = [];
      const fresh = (n: number): Held => (stock[n] ??= any());
      for (const o of options) if (goesWrong(o, hands, seats.indexOf(me), view.direction, fresh)) o.lost++;
    }
  }
  const habit = usual(mine, view.count);
  const shy = how.manners * Math.max(0, 1 - view.count / how.gloves);
  const danger = (o: Option): number => {
    const mostWould = o.at === habit && o.way.total === BECOMES[mine[o.at]][view.count];
    return o.lost / how.tries + (mine[o.at] === KING ? shy : 0) - (mostWould ? how.habit : 0);
  };
  const { card, way } = options.reduce((a, b) => (danger(b) < danger(a) ? b : a));
  return way.as === null ? { type: "play", card } : { type: "play", card, as: way.as };
}
