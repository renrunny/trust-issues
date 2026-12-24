/** Crazy Eights: how the computer plays. It knows what is in its own view and nothing else. */

import { rankOf, SUITS, suitOf, type Card, type Suit } from "@/cards/cards";
import type { Rng } from "@/game/rng";
import type { PlayerId } from "@/hub/contract";
import { isEight, pointsOf } from "./engine";
import type { Move, View } from "./rules";

/** How often it forgets to say "Last card!", so that there is something to catch. */
const FORGETS = 1 / 8;
/** How often it notices that somebody else forgot. */
const NOTICES = 1 / 2;
/** Somebody with this few cards may soon be out, so expensive cards have to go. */
const NEARLY_OUT = 2;

export function chooseMove(view: View, me: PlayerId, rng: Rng): Move | null {
  const prey = view.mine?.catch;
  if (prey && view.turn === me && rng() < NOTICES) return { type: "catch", target: prey };
  return chooseTurn(view, me, rng, FORGETS);
}

/** What to do with a turn. Null if it isn't theirs. */
export function chooseTurn(view: View, me: PlayerId, rng: Rng, forgets = 0): Move | null {
  const mine = view.mine;
  if (!mine || view.phase !== "turn" || view.turn !== me) return null;
  if (!mine.play.length) return mine.draw ? { type: "draw" } : { type: "pass" };

  const scored = mine.play.map((card) => ({ card, worth: worthOf(card, view, me) + rng() / 2 }));
  const { card } = scored.reduce((best, x) => (x.worth > best.worth ? x : best));
  return {
    type: "play",
    card,
    ...(isEight(card) ? { suit: favourite(rest(mine.hand, card), rng) } : {}),
    ...(mine.shout ? { shout: rng() >= forgets } : {}),
  };
}

const rest = (hand: readonly Card[], card: Card): Card[] => hand.filter((c) => c !== card);

/** How good it is to play this card now. Only the comparison matters. */
function worthOf(card: Card, view: View, me: PlayerId): number {
  const others = view.players.filter((p) => p.id !== me);
  const danger = others.some((p) => p.cards <= NEARLY_OUT);
  // An eight can always be played later, so it is kept for a rainy day. But it costs 50 when somebody else gets out.
  if (isEight(card)) return danger ? 6 : -10;

  // Stay in a suit you have more of, and get rid of what costs most.
  const after = rest(view.mine!.hand, card);
  const follow = after.filter((c) => suitOf(c) === suitOf(card)).length;
  let worth = follow + pointsOf(card) / (danger ? 4 : 10);
  if (!view.tricks) return worth;

  const next = others.find((p) => p.id === view.next);
  const rank = rankOf(card);
  const again = others.length === 1 && (rank === "Q" || rank === "A");
  if (again) worth += follow ? 3 : 0;
  else if ((rank === "2" || rank === "Q" || rank === "A") && next && next.cards <= NEARLY_OUT) worth += 5;
  return worth;
}

/** The suit it holds most of. With nothing to go by, any will do. */
function favourite(hand: readonly Card[], rng: Rng): Suit {
  const count = (suit: Suit) => hand.filter((c) => suitOf(c) === suit && !isEight(c)).length;
  const scored = SUITS.map((suit) => ({ suit, worth: count(suit) + rng() / 2 }));
  return scored.reduce((best, x) => (x.worth > best.worth ? x : best)).suit;
}
