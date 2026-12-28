/**
 * The computer player. It plays its cards by the book: the table of what to do
 * against each card of the dealer's that has been known since the fifties,
 * for a dealer who stops on every 17. It looks at nothing but its own hand and
 * the dealer's open card, like everybody else.
 *
 * Its bets are more human than that. Only the most chips win, so it is bold: it
 * bets a good part of what it has, more at a big table and when it is behind,
 * and sits on its chips when it is ahead. Betting everything until you are in
 * front is no better than that, and betting little all night is a lot worse.
 */

import { rankOf, type Card } from "@/cards/cards";
import type { Rng } from "@/game/rng";
import type { PlayerId, TableInfo } from "@/hub/contract";
import type { Act } from "./engine";
import { countOf, pipsOf } from "./hands";
import type { Move, View } from "./rules";

/** A usual bet, as a part of everything it has: this much, and a bit more for everybody at the table. */
const USUAL = 0.2;
const USUAL_EACH = 0.05;
/** What is left of that when it is in the lead. */
const AHEAD = 0.3;
/** From here to the end it looks at how far the others are away. */
const LATE_ROUNDS = 3;
/** What it bets for a person whose phone is asleep. Nobody wants to wake up without a chip. */
const CAREFUL = 0.1;

export function chooseMove(view: View, me: PlayerId, rng: Rng, table: Pick<TableInfo, "seats">): Move | null {
  const { mine } = view;
  if (!mine || view.players[me].done) return null;
  const computer = table.seats.find((seat) => seat.id === me)?.bot ?? false;
  if (view.phase === "bet") return mine.bets && { type: "bet", amount: computer ? chooseBet(view, me, rng) : nearest(view, mine.bets.at(-1)!.amount * CAREFUL) };
  if (view.phase !== "play") return null;
  return { type: computer ? onAWhim(view, me) : decide(view), act: mine.act };
}

/* ------------------------------------------------------------------ */
/* Bets                                                                */
/* ------------------------------------------------------------------ */

/** The bet that comes nearest to this much. */
const nearest = (view: View, wanted: number): number => view.mine!.bets!.map((b) => b.amount).reduce((best, n) => (Math.abs(n - wanted) < Math.abs(best - wanted) ? n : best));

function chooseBet(view: View, me: PlayerId, rng: Rng): number {
  const open = view.mine!.bets!.map((b) => b.amount);
  const chips = open.at(-1)!;
  const others = Object.entries(view.players).filter(([id]) => id !== me);
  const ahead = view.players[me].net - Math.max(...others.map(([, p]) => p.net));
  const left = view.rounds - view.round;
  if (left < LATE_ROUNDS) {
    // Just enough to get past whoever is in front, shared out over what is left.
    if (ahead <= 0) return open.find((n) => n > -ahead / (left + 1)) ?? chips;
    // One chip more than the next one is enough in the end.
    if (left === 0) return nearest(view, Math.min(ahead - 1, chips * CAREFUL));
  }
  const usual = USUAL + USUAL_EACH * (others.length + 1);
  const mood = ahead > 0 ? AHEAD : 1 + Math.min(1, -ahead / 100);
  return nearest(view, chips * usual * mood * (0.4 + rng() * 1.2));
}

/* ------------------------------------------------------------------ */
/* Cards                                                               */
/* ------------------------------------------------------------------ */

/** What the book says about the hand that is being played. */
export function decide(view: View): Act {
  const mine = view.mine!;
  const can = mine.can!;
  const { cards } = mine.hands[mine.active!];
  if (!can.hit.can) return "stand";
  const up = pipsOf(view.dealer.cards[0]!);
  if (can.split.can && splits(rankOf(cards[0]), up)) return "split";
  const { total, soft } = countOf(cards);
  if (can.double.can && doubles(total, soft, up)) return "double";
  return hits(total, soft, up) ? "hit" : "stand";
}

/** `up` is the dealer's open card, 1 for an ace. */
const among = (up: number, from: number, to: number): boolean => up >= from && up <= to;

function splits(rank: string, up: number): boolean {
  switch (rank) {
    case "A":
    case "8":
      // Against anything: a dealer's blackjack only takes the first bet.
      return true;
    case "9":
      return among(up, 2, 9) && up !== 7;
    case "7":
    case "3":
    case "2":
      return among(up, 2, 7);
    case "6":
      return among(up, 2, 6);
    case "4":
      return among(up, 5, 6);
    default:
      return false;
  }
}

function doubles(total: number, soft: boolean, up: number): boolean {
  if (soft) return (total >= 17 && total <= 18 && among(up, 3, 6)) || (total >= 15 && total <= 16 && among(up, 4, 6)) || (total >= 13 && total <= 14 && among(up, 5, 6));
  return (total === 11 && up !== 1) || (total === 10 && among(up, 2, 9)) || (total === 9 && among(up, 3, 6));
}

function hits(total: number, soft: boolean, up: number): boolean {
  if (soft) return total <= 17 || (total === 18 && (up >= 9 || up === 1));
  if (total <= 11) return true;
  if (total === 12) return !among(up, 4, 6);
  return total <= 16 && !among(up, 2, 6);
}

/**
 * Computers at the table each have one bad habit, or none. It hangs on the seat
 * and the cards and not on chance, so that it is the same however often they
 * are asked. A person whose phone is asleep is played by the book.
 */
function onAWhim(view: View, me: PlayerId): Act {
  const mine = view.mine!;
  const best = decide(view);
  const { cards, total, soft } = mine.hands[mine.active!];
  if (!mine.can!.hit.can || soft) return best;
  const seat = me.charCodeAt(me.length - 1) % 3;
  // Never dares to take a card that could be too many, with a bad hand against a bad dealer's card.
  if (seat === 1 && best === "hit" && total >= 15 && cards.length > 2) return "stand";
  // Can't sit still.
  if (seat === 2 && best === "stand" && total === 12) return "hit";
  return best;
}

/** For tests: the same book, asked about any cards. */
export const byTheBook = { splits, doubles, hits: (cards: readonly Card[], up: number) => hits(countOf(cards).total, countOf(cards).soft, up) };
