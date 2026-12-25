/** Crazy Eights: what is on the table, and what can be said about it by looking. Nothing here changes anything. */

import { rankName, rankOf, SUIT_NAMES, suitOf, type Card, type Rank, type Suit } from "@/cards/cards";
import { nextSeat } from "@/cards/tricks";
import type { Talk } from "@/games/_shared/play";
import type { PlayerId } from "@/hub/contract";
import { ruleAbout, type RuleId } from "./rules-list";

/** Cards changing places. How many, never which ones. */
export interface Moved {
  from: PlayerId | "stock";
  /** "under" is the bottom of the pile, face down. */
  to: PlayerId | "pile" | "under";
  cards: number;
}

/** What the last thing on the table was, for screens that move cards about. */
export interface Happening {
  /** Counts up for the whole game, so that a screen knows it is a new one. */
  n: number;
  /**
   * "choice": somebody has decided what their card does, or everybody has chosen a card to pass on.
   * "rule": the winner of the hand has added one. "cap": the hand went on for too long and was stopped.
   */
  kind: "deal" | "play" | "draw" | "pass" | "shout" | "catch" | "choice" | "rule" | "cap";
  /** Who did it: the dealer, the player, the one who caught somebody, the one with the lowest hand after a "cap". */
  who: PlayerId;
  /** The card, when one was played. */
  card?: Card;
  /** The cards that changed places, in this order. */
  moved?: Moved[];
  /** The stock ran out while they were being taken, so the discards were shuffled and became the new stock. */
  shuffled?: boolean;
  /**
   * What the card played did, or what came of the choice:
   * "suit": an eight named one. "twos": `target` has to answer or take cards. "skip": `target` is
   * skipped. "turn": the game goes the other way round, and `target` is next. "again": `who` has another
   * turn. "strict": only the suit will do. "draw": the others, or `target`, drew a card (see `moved`).
   * "give": a card went to `target`. "swap": `who` and `target` swapped hands. "keep": `who` could have,
   * and didn't. "pass": everybody passed a card on. "tidy": `target` put a card under the pile.
   * "ask": somebody has to choose first (see `choice` in the view), and a "choice" will follow.
   */
  effect?: "suit" | "twos" | "skip" | "turn" | "again" | "strict" | "draw" | "give" | "swap" | "keep" | "pass" | "tidy" | "ask";
  /** Whom that hit, or who was caught. */
  target?: PlayerId;
}

/** The house rules that ask somebody to choose before the game goes on. */
export type Asking = "fives" | "sixes" | "sevens" | "tens" | "kings";

export interface Choice {
  rule: Asking;
  /** Who has to choose. Everybody after a ten, one person otherwise. */
  who: PlayerId[];
  /** After a ten: the cards chosen so far. Secret, and still in their hands until everybody is ready. */
  cards: Record<PlayerId, Card>;
}

/** Cards somebody has picked up, and why. */
export interface Arrival {
  cards: Card[];
  /**
   * "drew": on their own turn. "took": because of twos, or for being caught. "made": somebody's card made
   * them draw. "gift": somebody gave or passed it to them. "swap": the whole hand was somebody else's.
   */
  how: "drew" | "took" | "made" | "gift" | "swap";
  /** Whose doing it was. */
  from: PlayerId;
}

export interface State extends Talk {
  /**
   * "choice": the last card asks somebody to choose something. "out": the hand has just been won.
   * "show": the hands are turned over. "pick": the winner chooses a house rule. "added": everybody
   * reads it.
   */
  phase: "turn" | "choice" | "out" | "show" | "pick" | "added" | "over";
  /** Goes up whenever old answers stop counting. */
  moment: number;
  round: number;
  rounds: number;

  /** Options, as they were when the game started. `grows`: the winner of every hand but the last adds a rule. */
  grows: boolean;
  shout: boolean;
  /** The house rules in force, oldest first, and who added them. Nobody did if they came with the option. */
  rules: { id: RuleId; by: PlayerId | null }[];
  /** What the winner can choose from, during "pick". */
  offer: RuleId[];

  /** Everyone, in seat order. */
  order: PlayerId[];
  dealer: PlayerId;
  turn: PlayerId;
  direction: 1 | -1;
  /** How many turns this hand has had. */
  turns: number;

  /** Secret. */
  hands: Record<PlayerId, Card[]>;
  /** Secret, even from the TV. The top card is the last one. */
  stock: Card[];
  /** Face up, the top card last. */
  pile: Card[];
  /** Secret: what kings have sent under the pile, face down. */
  under: Card[];
  /** The suit to follow: printed on the top card, or named with an eight. */
  suit: Suit;
  /** Cards the next player has to take, because of twos. */
  pending: number;

  /** The card the player has just drawn, while they decide whether to play it. */
  drawn: Card | null;
  /** What has to be chosen, during "choice". */
  choice: Choice | null;
  /** Secret: what each player has picked up since they last did something themselves. */
  arrived: Record<PlayerId, Arrival[]>;

  /** Who has said "Last card!" and still means it. */
  said: PlayerId[];
  /** Who is down to one card without having said so, and can still be caught. */
  slip: PlayerId | null;
  /** A computer is next, and gives everyone time to notice a slip, to see what the last card did, or to read the rules on offer. */
  hold: boolean;

  scores: Record<PlayerId, number>;
  /** Who won each hand so far, and what it was worth. */
  history: { winner: PlayerId; points: number }[];
  last: Happening;
}

/* ------------------------------------------------------------------ */
/* What cards mean                                                     */
/* ------------------------------------------------------------------ */

export const isEight = (card: Card): boolean => rankOf(card) === "8";

/** What a card costs when it is left in the hand. */
export function pointsOf(card: Card): number {
  const rank = rankOf(card);
  if (rank === "8") return 50;
  if (rank === "A") return 1;
  return "TJQK".includes(rank) ? 10 : Number(rank);
}

export function pointsIn(cards: readonly Card[]): number {
  return cards.reduce((sum, card) => sum + pointsOf(card), 0);
}

export const inForce = (s: Pick<State, "rules">, id: RuleId): boolean => s.rules.some((r) => r.id === id);

/** The house rule that a card sets off, if there is one. */
export function ruleOf(s: Pick<State, "rules">, card: Card): RuleId | undefined {
  const id = ruleAbout(card);
  return id && inForce(s, id) ? id : undefined;
}

/* ------------------------------------------------------------------ */
/* What fits                                                           */
/* ------------------------------------------------------------------ */

type Pile = Pick<State, "rules" | "pile" | "suit" | "pending">;

const red = (suit: Suit): boolean => suit === "H" || suit === "D";

/** The top card is a nine, and nines are strict. That holds until something else lies on it. */
const strict = (s: Pile): boolean => ruleOf(s, s.pile.at(-1)!) === "nines";

/**
 * Whether a card may go on the pile now, whoever holds it. A two that wants an answer comes before
 * everything else, then a strict nine: not even a jack of the right colour gets round that.
 */
export function fits(s: Pile, card: Card): boolean {
  const rank = rankOf(card);
  if (s.pending) return rank === "2";
  if (rank === "8" || suitOf(card) === s.suit) return true;
  if (strict(s)) return false;
  return rank === rankOf(s.pile.at(-1)!) || (ruleOf(s, card) === "jacks" && red(suitOf(card)) === red(s.suit));
}

/** "an eight", "a nine" */
const oneOf = (rank: Rank): string => `${rank === "8" || rank === "A" ? "an" : "a"} ${rankName(rank)}`;

/** What would go on the pile, in words: "a heart, a nine or an eight". */
export function wanted(s: Pile): string {
  if (s.pending) return "a two";
  const top = rankOf(s.pile.at(-1)!);
  const ways = [`a ${SUIT_NAMES[s.suit].slice(0, -1)}`];
  if (top !== "8" && !strict(s)) ways.push(oneOf(top));
  if (top !== "J" && !strict(s) && inForce(s, "jacks")) ways.push(red(s.suit) ? "a red jack" : "a black jack");
  return `${ways.join(", ")} or an eight`;
}

/* ------------------------------------------------------------------ */
/* What somebody can do                                                */
/* ------------------------------------------------------------------ */

/** A hand is being played: people can be caught, and nobody has won yet. */
export const playing = (s: State): boolean => s.phase === "turn" || s.phase === "choice";

/** The player after this one, the way the game is going round. */
export const beside = (s: Pick<State, "order" | "direction">, id: PlayerId): PlayerId => nextSeat(s.order, id, s.direction);

/** On their left, whichever way the game is going round: seats run clockwise. */
export const leftOf = (s: Pick<State, "order">, id: PlayerId): PlayerId => nextSeat(s.order, id);

export const myTurn = (s: State, me: PlayerId): boolean => s.phase === "turn" && s.turn === me;

/** They have to choose something because of the last card, or have done so and may still change it. */
export const choosing = (s: State, me: PlayerId): boolean => s.phase === "choice" && s.choice!.who.includes(me);

/** Who the game is waiting for. */
export function waitingFor(s: State): PlayerId[] {
  if (s.phase === "turn") return s.hold ? [] : [s.turn];
  if (s.phase === "choice") return s.choice!.who.filter((id) => !s.choice!.cards[id]);
  return s.phase === "pick" && !s.hold ? [s.history.at(-1)!.winner] : [];
}

/** The cards this player may put down now. After drawing, that is only the new one. */
export function playable(s: State, me: PlayerId): Card[] {
  if (!myTurn(s, me)) return [];
  return s.drawn ? [s.drawn] : s.hands[me].filter((card) => fits(s, card));
}

/** How many cards can still be drawn, counting the discards that would be shuffled. */
export const drawable = (s: Pick<State, "stock" | "pile" | "under">): number => s.stock.length + s.under.length + s.pile.length - 1;

export const canDraw = (s: State, me: PlayerId): boolean => myTurn(s, me) && !s.drawn && drawable(s) > 0;

/** Only after drawing, or when there is neither a card to play nor one to draw. */
export function canPass(s: State, me: PlayerId): boolean {
  return myTurn(s, me) && (s.drawn !== null || (drawable(s) === 0 && playable(s, me).length === 0));
}

/** Whom they can choose, because of their own five or seven. */
export function choosable(s: State, me: PlayerId): PlayerId[] {
  if (!choosing(s, me) || (s.choice!.rule !== "fives" && s.choice!.rule !== "sevens")) return [];
  return s.order.filter((id) => id !== me);
}

/** The cards they can part with, because of a six, a ten or a king. */
export function givable(s: State, me: PlayerId): Card[] {
  if (!choosing(s, me) || s.choice!.rule === "fives" || s.choice!.rule === "sevens") return [];
  return s.hands[me];
}

/** Saying "Last card!" in good time: what they do next can leave them with one. */
export function canShout(s: State, me: PlayerId): boolean {
  if (!s.shout || s.said.includes(me)) return false;
  // Passing a card on brings another one, so a ten never leaves anybody with less than before.
  if (s.phase === "choice" && s.choice!.rule === "tens") return false;
  const others = choosable(s, me);
  if (others.length) return s.choice!.rule === "sevens" && others.some((id) => s.hands[id].length === 1);
  return s.hands[me].length === 2 && (playable(s, me).length > 0 || givable(s, me).length > 0);
}
