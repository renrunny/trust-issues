/** Blackjack: what cards are worth, what may be done with them, and what a finished hand is paid. */

import { rankOf, rankValue, type Card } from "@/cards/cards";

export const MOST = 21;
/** The dealer stops here, also with an ace that counts 11. */
const DEALER_STANDS = 17;

export interface Count {
  /** With an ace as 11 wherever that fits. */
  total: number;
  /** An ace counts 11, so one more card can't be too many. */
  soft: boolean;
}

/** 1 for an ace, 10 for court cards. */
export const pipsOf = (card: Card): number => (rankOf(card) === "A" ? 1 : Math.min(10, rankValue(card)));

export function countOf(cards: readonly Card[]): Count {
  const low = cards.reduce((sum, card) => sum + pipsOf(card), 0);
  const soft = low + 10 <= MOST && cards.some((card) => rankOf(card) === "A");
  return { total: soft ? low + 10 : low, soft };
}

export const isBust = (cards: readonly Card[]): boolean => countOf(cards).total > MOST;

/** 21 with the first two cards. A hand from a split pair can't be one, which is for whoever asks to know. */
export const isNatural = (cards: readonly Card[]): boolean => cards.length === 2 && countOf(cards).total === MOST;

/** The dealer has no choice: another card below 17, and never one from there. */
export const dealerDraws = (cards: readonly Card[]): boolean => countOf(cards).total < DEALER_STANDS;

/** "17", "24", or "5 or 15" for an ace that still can be both: for as long as another card may come. */
export function countText(cards: readonly Card[], open: boolean): string {
  const { total, soft } = countOf(cards);
  return open && soft && total < MOST ? `${total - 10} or ${total}` : `${total}`;
}

/** How often one more card is too many, from 0 to 1, if every rank is as likely as the next. */
export function riskOf(cards: readonly Card[]): number {
  const { total, soft } = countOf(cards);
  const room = MOST - total;
  // With room for five, everything from a six up is too many: that is 13 ranks less 5.
  return soft || room >= 10 ? 0 : (13 - room) / 13;
}

/* ------------------------------------------------------------------ */
/* Against the dealer                                                  */
/* ------------------------------------------------------------------ */

/** "blackjack" is a win that pays more. "bust" is a loss the player saw to alone. */
export type Outcome = "blackjack" | "win" | "push" | "lose" | "bust";

/** A finished hand against the dealer's cards. `natural`: it is a blackjack, and not from a split pair. */
export function outcomeOf(cards: readonly Card[], natural: boolean, dealer: readonly Card[]): Outcome {
  if (isBust(cards)) return "bust";
  if (natural || isNatural(dealer)) return natural && isNatural(dealer) ? "push" : natural ? "blackjack" : "lose";
  if (isBust(dealer)) return "win";
  const [mine, theirs] = [countOf(cards).total, countOf(dealer).total];
  return mine === theirs ? "push" : mine > theirs ? "win" : "lose";
}

/** Chips won or lost. A blackjack pays 3 to 2, rounded up: 8 for 5. */
export function payFor(outcome: Outcome, stake: number): number {
  switch (outcome) {
    case "blackjack":
      return Math.ceil(stake * 1.5);
    case "win":
      return stake;
    case "push":
      return 0;
    default:
      // Not -stake, which would make a -0 of nothing.
      return 0 - stake;
  }
}
