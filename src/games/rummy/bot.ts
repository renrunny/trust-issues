/** How the computer plays rummy, knowing only what a person in its seat could see. */

import type { Card } from "@/cards/cards";
import type { PlayerId } from "@/hub/contract";
import { bestPlan, hopes, points } from "./melds";
import type { Move, View } from "./rules";

/**
 * How many points a card may cost for every other card that would make
 * something of it. High enough for a pair of kings to wait for the third.
 * Tried out over thousands of hands: at a table of four, 8 wins more points
 * than 4 and makes the hands a little shorter.
 */
const PATIENCE = 8;
/** The same once somebody is about to go out and dear cards have to leave. */
const HURRY = 2;
/** With this many cards or fewer, somebody is about to go out. */
const NEARLY_OUT = 2;

/** The dearest card that isn't close to a set or a run. */
function worstCard(view: View, me: PlayerId): Card {
  const { hand, discards } = view.mine!;
  const gone = view.melds.flatMap((m) => m.cards);
  if (view.pile.top) gone.push(view.pile.top);
  const chances = hopes(hand, gone);
  const hurry = view.seats.some((x) => x.id !== me && x.cards <= NEARLY_OUT);
  const burden = (c: Card) => points(c) - chances[c] * (hurry ? HURRY : PATIENCE);
  return discards.reduce((worst, c) => (burden(c) > burden(worst) ? c : worst));
}

export function bot(view: View, me: PlayerId): Move | null {
  const mine = view.mine;
  if (!mine || mine.doing === "wait") return null;
  // Taking a discard shows everybody what you collect, so only when it is of use at once.
  if (mine.doing === "draw") return { type: "draw", from: mine.pileHelps ? "pile" : "stock" };
  const plan = bestPlan(mine.hand, view.melds, mine.locked);
  if (plan.groups.length) return { type: "meld", cards: plan.groups[0].cards };
  if (plan.adds.length) return { type: "add", ...plan.adds[0] };
  return { type: "discard", card: worstCard(view, me) };
}
