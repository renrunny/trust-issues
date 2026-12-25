/** Crazy Eights: how the computer plays. It knows what is in its own view and nothing else. */

import { rankOf, SUITS, suitOf, type Card, type Suit } from "@/cards/cards";
import { nextSeat } from "@/cards/tricks";
import type { Rng } from "@/game/rng";
import type { PlayerId } from "@/hub/contract";
import type { Move } from "./rules";
import type { RuleId } from "./rules-list";
import { isEight, pointsOf } from "./state";
import type { View } from "./view";

/** How often it forgets to say "Last card!", so that there is something to catch. */
const FORGETS = 1 / 8;
/** How often it notices that somebody else forgot. */
const NOTICES = 1 / 2;
/** Somebody with this few cards may soon be out. */
const NEARLY_OUT = 2;
/** A card that ends the hand is better than any other. */
const WINS = 100;

/** How much it would like each rule. It mostly goes for the ones that make people shout at the TV. */
const FUN: Record<RuleId, number> = {
  sevens: 6,
  sixes: 5,
  tens: 5,
  fives: 4,
  fours: 3,
  twos: 3,
  threes: 2,
  queens: 2,
  kings: 2,
  aces: 2,
  jacks: 1,
  nines: 1,
};

/**
 * `standsIn`: it plays for a person whose phone is asleep. Then it never forgets "Last card!", or they
 * would come back to a penalty for something that they didn't do.
 */
export function chooseMove(view: View, me: PlayerId, rng: Rng, standsIn = false): Move | null {
  const prey = view.mine?.catch;
  if (prey && view.phase === "turn" && view.turn === me && rng() < NOTICES) return { type: "catch", target: prey };
  return decide(view, me, rng, standsIn ? 0 : FORGETS);
}

/** What the game is waiting for from them, and nothing besides. Null if it isn't waiting for them. */
export function decide(view: View, me: PlayerId, rng: Rng, forgets = 0): Move | null {
  const { mine } = view;
  if (!mine) return null;
  const aloud = mine.shout ? { shout: rng() >= forgets } : {};
  if (mine.pick) return { type: "rule", rule: favouriteRule(view.offer!.rules.map((r) => r.id), rng) };
  if (mine.choose.length) return { type: "choose", player: choosePlayer(view, mine.choose, rng), ...aloud };
  if (mine.give.length) return mine.chosen ? null : { type: "give", card: worst(mine.give, rng), ...aloud };
  if (view.phase !== "turn" || view.turn !== me) return null;
  if (!mine.play.length) return mine.draw ? { type: "draw" } : { type: "pass" };

  const card = best(mine.play, (card) => worthOf(card, view, me), rng);
  return { type: "play", card, ...(isEight(card) ? { suit: favouriteSuit(rest(mine.hand, card), rng) } : {}), ...aloud };
}

const rest = (hand: readonly Card[], card: Card): Card[] => hand.filter((c) => c !== card);

/** The one that is worth most. Close calls are left to chance, so that nobody can read its mind. */
function best<T>(all: readonly T[], worth: (x: T) => number, rng: Rng): T {
  const scored = all.map((x) => ({ x, worth: worth(x) + rng() / 2 }));
  return scored.reduce((a, b) => (b.worth > a.worth ? b : a)).x;
}

/* ------------------------------------------------------------------ */
/* Playing a card                                                      */
/* ------------------------------------------------------------------ */

/** How good it is to play this card now. Only the comparison matters. */
function worthOf(card: Card, view: View, me: PlayerId): number {
  // An eight fits anywhere, so it is kept until nothing else does. As the very last card it can't go wrong.
  if (isEight(card)) return -10;
  // Stay in a suit you have more of, and get rid of what costs most.
  const left = rest(view.mine!.hand, card);
  const follow = left.filter((c) => suitOf(c) === suitOf(card)).length;
  return follow + pointsOf(card) / 10 + bonus(card, left, view, me);
}

/** What the house rule about a card adds to it. It should stop whoever is nearly out, and not help them along. */
function bonus(card: Card, left: readonly Card[], view: View, me: PlayerId): number {
  const rule = view.rules.find((r) => r.rank === rankOf(card))?.id;
  const cards = Object.fromEntries(view.players.map((p) => [p.id, p.cards]));
  const others = view.players.filter((p) => p.id !== me).map((p) => p.cards);
  const fewest = Math.min(...others);
  const stops = cards[view.next!] <= NEARLY_OUT ? 5 : 0;
  switch (rule) {
    case "twos":
      return stops;
    case "queens":
      return stops + (others.length === 1 ? another(card, left) : 0);
    case "aces": {
      if (others.length === 1) return stops + another(card, left);
      // It gives the turn to the player on the other side.
      const other = nextSeat(view.players.map((p) => p.id), me, -view.direction);
      return cards[other] <= NEARLY_OUT ? stops - 5 : stops;
    }
    case "threes":
      return fewest <= NEARLY_OUT ? 5 : 2;
    case "fours":
      return another(card, left);
    case "fives":
      return fewest <= NEARLY_OUT ? 4 : 1;
    case "sixes":
      // Two cards gone in one go. With one card left after it, that is the end of the hand.
      return left.length === 1 ? WINS : 3;
    case "sevens":
      return 2 * Math.max(0, left.length - fewest);
    case "nines":
      return stops / 2;
    case "jacks":
      // Handy to have when nothing else fits.
      return -1;
    case "kings":
      return left.length > Math.max(...others) ? 3 : 0;
    default:
      return 0;
  }
}

/** Another turn is worth having with something to go on with, and a nuisance otherwise. */
function another(card: Card, left: readonly Card[]): number {
  const goesOn = left.some((c) => suitOf(c) === suitOf(card) || rankOf(c) === rankOf(card) || isEight(c));
  if (!goesOn) return -3;
  return left.length === 1 ? WINS : 3;
}

/** The suit it holds most of. With nothing to go by, any will do. */
function favouriteSuit(hand: readonly Card[], rng: Rng): Suit {
  return best(SUITS, (suit) => hand.filter((c) => suitOf(c) === suit && !isEight(c)).length, rng);
}

/* ------------------------------------------------------------------ */
/* Choosing                                                            */
/* ------------------------------------------------------------------ */

/** Whoever has the fewest cards. A seven only takes their hand if that is an improvement. */
function choosePlayer(view: View, from: readonly PlayerId[], rng: Rng): PlayerId | null {
  const cards = (id: PlayerId) => view.players.find((p) => p.id === id)!.cards;
  const fewest = best(from, (id) => -cards(id), rng);
  return view.mine!.keep && cards(fewest) >= view.mine!.hand.length ? null : fewest;
}

/** The card it would miss least: expensive, and the only one of its suit. Never an eight, if there is anything else. */
function worst(hand: readonly Card[], rng: Rng): Card {
  return best(hand, (card) => (isEight(card) ? -WINS : pointsOf(card) / 5 - rest(hand, card).filter((c) => suitOf(c) === suitOf(card)).length), rng);
}

/** Usually a good one, but not always the same. */
function favouriteRule(offer: readonly RuleId[], rng: Rng): RuleId {
  let at = rng() * offer.reduce((sum, id) => sum + FUN[id], 0);
  return offer.find((id) => (at -= FUN[id]) < 0) ?? offer[0];
}
