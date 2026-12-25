/** Thirty-One: who may do what right now, and what to tell them if they may not. For the rules and for the screens. */

import type { Card } from "@/cards/cards";
import type { PlayerId } from "@/hub/contract";
import type { State } from "./engine";

export const isShown = (s: State): boolean => s.phase === "show" || s.phase === "over";
export const isTurn = (s: State): boolean => s.phase === "draw" || s.phase === "discard";

/** Where somebody stands after somebody else's knock. Null if nobody has knocked, or they did it themselves. */
export function lastTurnOf(s: State, id: PlayerId): "to come" | "now" | "done" | null {
  if (!s.knock || isShown(s) || s.knock.who === id || !s.hands[id].length) return null;
  if (!s.knock.left.includes(id)) return "done";
  return isTurn(s) && s.turn === id ? "now" : "to come";
}

/** Why `me` has to sit still right now. Null if it is their turn. */
export function notNow(s: State, me: PlayerId): string | null {
  if (!s.hands[me]?.length) return "You have no lives left, so you are watching this one.";
  if (s.phase === "deal") return "The cards are still going round. One moment.";
  if (isShown(s)) return "This hand is over. Look up at the TV.";
  if (s.knock?.who === me) return "You have knocked. Now the others get their last turn.";
  if (lastTurnOf(s, me) === "done") return "You have had your last turn. All cards go up in a moment.";
  return isTurn(s) && s.turn === me ? null : "It isn't your turn yet.";
}

/** Why `me` may not knock right now. Null if they may. */
export function whyNoKnock(s: State, me: PlayerId): string | null {
  const no = notNow(s, me);
  if (no) return no;
  if (s.phase === "discard") return "You can only knock instead of taking a card. Throw one away now.";
  return s.knock ? "Somebody has already knocked. Take a card, this is your last turn." : null;
}

/** The one card that can't be thrown: the one that has just come from the discards. */
export const stuckCard = (s: State): Card | null => (s.drawn?.from === "pile" ? s.drawn.card : null);

export const WHY_STUCK = "You have just taken that one, so you have to keep it. Throw another one away.";
