/**
 * Euchre cards: a 24-card deck, two bowers, and who beats whom.
 *
 * A card is two characters, rank then suit: "JH" is the jack of hearts and
 * "TD" the ten of diamonds. Everything here is pure.
 */

export type Suit = "C" | "D" | "S" | "H";
export type Rank = "9" | "T" | "J" | "Q" | "K" | "A";
export type Card = `${Rank}${Suit}`;

/** Alternating colours, the way people fan a hand. */
export const SUITS: readonly Suit[] = ["C", "D", "S", "H"];
/** Low to high in a plain suit. */
export const RANKS: readonly Rank[] = ["9", "T", "J", "Q", "K", "A"];
export const DECK: readonly Card[] = SUITS.flatMap((s) => RANKS.map((r) => `${r}${s}` as Card));

export const SUIT_NAMES: Record<Suit, string> = { C: "clubs", D: "diamonds", S: "spades", H: "hearts" };
export const RANK_NAMES: Record<Rank, string> = { "9": "nine", T: "ten", J: "jack", Q: "queen", K: "king", A: "ace" };

export const rankOf = (card: Card): Rank => card[0] as Rank;
/** The suit printed on the card. For what it counts as, see `suitIn`. */
export const printedSuit = (card: Card): Suit => card[1] as Suit;

export const isCard = (x: unknown): x is Card => typeof x === "string" && (DECK as readonly string[]).includes(x);
export const isSuit = (x: unknown): x is Suit => typeof x === "string" && (SUITS as readonly string[]).includes(x);

export function cardName(card: Card): string {
  return `${RANK_NAMES[rankOf(card)]} of ${SUIT_NAMES[printedSuit(card)]}`;
}

/** The other suit of the same colour. */
export function twin(suit: Suit): Suit {
  return { C: "S", S: "C", D: "H", H: "D" }[suit] as Suit;
}

export const isRight = (card: Card, trump: Suit | null): boolean => trump !== null && card === `J${trump}`;
export const isLeft = (card: Card, trump: Suit | null): boolean => trump !== null && card === `J${twin(trump)}`;

/** The suit a card counts as once trump is known: the left bower belongs to trump. */
export function suitIn(card: Card, trump: Suit | null): Suit {
  return isLeft(card, trump) ? trump! : printedSuit(card);
}

export const isTrump = (card: Card, trump: Suit | null): boolean => trump !== null && suitIn(card, trump) === trump;

/** Strength within its own suit: 0 for a nine up to 5 for an ace, then 6 and 7 for the two bowers. */
export function height(card: Card, trump: Suit | null): number {
  if (isRight(card, trump)) return 7;
  if (isLeft(card, trump)) return 6;
  return RANKS.indexOf(rankOf(card));
}

/** How a card fares in a trick: any trump beats the led suit, which beats everything else (0). */
export function power(card: Card, trump: Suit | null, led: Suit): number {
  if (isTrump(card, trump)) return 100 + height(card, trump);
  return printedSuit(card) === led ? 1 + height(card, trump) : 0;
}

/** Index of the winning card. The first card sets the suit to follow. */
export function winnerOf(cards: readonly Card[], trump: Suit | null): number {
  const led = suitIn(cards[0], trump);
  let best = 0;
  for (let i = 1; i < cards.length; i++) if (power(cards[i], trump, led) > power(cards[best], trump, led)) best = i;
  return best;
}

/** What may be played: the led suit if there is any in the hand, otherwise anything. */
export function legalCards(hand: readonly Card[], trump: Suit | null, led: Suit | null): Card[] {
  if (led === null) return hand.slice();
  const follow = hand.filter((c) => suitIn(c, trump) === led);
  return follow.length ? follow : hand.slice();
}

/** A hand in the order people hold it: trump first, then suits in alternating colours, high to low. */
export function sortHand(hand: readonly Card[], trump: Suit | null = null): Card[] {
  const order = suitOrder(hand, trump);
  return hand
    .slice()
    .sort((a, b) => order.indexOf(suitIn(a, trump)) - order.indexOf(suitIn(b, trump)) || height(b, trump) - height(a, trump));
}

function suitOrder(hand: readonly Card[], trump: Suit | null): Suit[] {
  const held = new Set(hand.map((c) => suitIn(c, trump)));
  const red = (s: Suit) => s === "D" || s === "H";
  const left = SUITS.filter((s) => held.has(s));
  const out: Suit[] = [];
  if (trump && held.has(trump)) out.push(trump);
  let rest = left.filter((s) => s !== trump);
  // Start with whichever colour there is more of, so that two suits of a colour end up apart.
  while (rest.length) {
    const last = out.at(-1);
    const other = last === undefined ? majority(rest, red) : rest.filter((s) => red(s) !== red(last));
    const next = (other.length ? other : rest)[0];
    out.push(next);
    rest = rest.filter((s) => s !== next);
  }
  return out;
}

function majority(suits: Suit[], red: (s: Suit) => boolean): Suit[] {
  const reds = suits.filter(red);
  const blacks = suits.filter((s) => !red(s));
  return reds.length > blacks.length ? reds : blacks;
}
