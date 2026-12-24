/** Crazy Eights: how the computer plays. It knows what is in its own view and nothing else. */

import { rankOf, SUITS, suitOf, type Card, type Suit } from "@/cards/cards";
import { nextSeat } from "@/cards/tricks";
import type { Rng } from "@/game/rng";
import type { PlayerId } from "@/hub/contract";
import { isEight, pointsOf } from "./engine";
import type { Move, View } from "./rules";

/** How often it forgets to say "Last card!", so that there is something to catch. */
const FORGETS = 1 / 8;
/** How often it notices that somebody else forgot. */
const NOTICES = 1 / 2;
/** Somebody with this few cards may soon be out. */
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
  // An eight fits anywhere, so it is kept until nothing else does. As the very last card it can't go wrong.
  if (isEight(card)) return -10;
  // Stay in a suit you have more of, and get rid of what costs most.
  const follow = rest(view.mine!.hand, card).filter((c) => suitOf(c) === suitOf(card)).length;
  const worth = follow + pointsOf(card) / 10;
  return view.tricks ? worth + nuisance(card, view, me, follow > 0) : worth;
}

/** What the trick in a card is worth. It should stop somebody who is nearly out, and not hand them the turn. */
function nuisance(card: Card, view: View, me: PlayerId, canFollow: boolean): number {
  const rank = rankOf(card);
  if (!"2QA".includes(rank)) return 0;
  const seats = view.players.map((p) => p.id);
  const nearlyOut = (id: PlayerId) => view.players[seats.indexOf(id)].cards <= NEARLY_OUT;
  const stops = nearlyOut(view.next!) ? 5 : 0;
  // With two at the table a queen or an ace means going again, which is best with something to go on with.
  if (seats.length === 2) return rank !== "2" && canFollow ? stops + 3 : stops;
  // An ace gives the turn to the player on the other side.
  return rank === "A" && nearlyOut(nextSeat(seats, me, -view.direction)) ? stops - 5 : stops;
}

/** The suit it holds most of. With nothing to go by, any will do. */
function favourite(hand: readonly Card[], rng: Rng): Suit {
  const count = (suit: Suit) => hand.filter((c) => suitOf(c) === suit && !isEight(c)).length;
  const scored = SUITS.map((suit) => ({ suit, worth: count(suit) + rng() / 2 }));
  return scored.reduce((best, x) => (x.worth > best.worth ? x : best)).suit;
}
