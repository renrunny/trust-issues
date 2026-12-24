/** Crazy Eights: the pack, the pile and whose turn it is. Whether a move is allowed is decided in rules.ts. */

import { cardName, dealSome, pack, rankName, rankOf, shuffled, SUIT_NAMES, suitOf, without, type Card, type Rank, type Suit } from "@/cards/cards";
import { nextSeat } from "@/cards/tricks";
import { by, firstDealer, idsOf, some, tell, turnClock, type Talk } from "@/games/_shared/play";
import type { PlayerId, Table } from "@/hub/contract";

/** The winning card lies on the table for this long before the hands are turned over. */
export const OUT_SECONDS = 3;
/** The hands are counted up. */
export const SHOW_SECONDS = 10;
/**
 * When a computer is next and somebody has forgotten to say "Last card!", it
 * holds back for this long. Computers are quick, and people need a moment to
 * notice, to press the button after all, or to pounce.
 */
export const SLIP_SECONDS = 4;
/** After a catch or a late "Last card!" it only waits this long, so that everyone can read what happened. */
export const SETTLED_SECONDS = 2;

/** What a forgotten "Last card!" costs, and what each two costs the next player. */
export const PENALTY = 2;

/** What the last thing on the table was, for screens that move cards about. */
export interface Happening {
  /** Counts up for the whole game, so that a screen knows it is a new one. */
  n: number;
  kind: "deal" | "play" | "draw" | "pass" | "shout" | "catch";
  /** Who did it: the dealer, the player, the one who caught somebody. */
  who: PlayerId;
  /** The card, when one was played. */
  card?: Card;
  /** How many cards were taken, by `target` after a catch, otherwise by `who`. */
  cards?: number;
  /** The stock ran out while they were being taken, so the discards were shuffled and became the new stock. */
  shuffled?: boolean;
  /** What the card played did: named a suit, made the next player draw, skipped them, or turned the direction. */
  effect?: "suit" | "two" | "skip" | "turn";
  /** Who that hit: the one caught or skipped, the one facing the twos, or whose turn it is after an ace. */
  target?: PlayerId;
}

export interface State extends Talk {
  /** "out": the last card has just landed. "show": the hands are turned over. */
  phase: "turn" | "out" | "show" | "over";
  /** Goes up whenever old answers stop counting. */
  moment: number;
  round: number;
  rounds: number;
  /** Options, as they were when the game started. */
  tricks: boolean;
  shout: boolean;

  /** Everyone, in seat order. */
  order: PlayerId[];
  dealer: PlayerId;
  turn: PlayerId;
  direction: 1 | -1;

  /** Secret. */
  hands: Record<PlayerId, Card[]>;
  /** Secret, even from the TV. The top card is the last one. */
  stock: Card[];
  /** Face up, the top card last. */
  pile: Card[];
  /** The suit to follow: printed on the top card, or named with an eight. */
  suit: Suit;
  /** Cards the next player has to take, because of twos. */
  pending: number;

  /** The card the player has just drawn, while they decide whether to play it. */
  drawn: Card | null;
  /** What each player last picked up, until they do something else. */
  fresh: Record<PlayerId, Card[]>;

  /** Who has said "Last card!" and still means it. */
  said: PlayerId[];
  /** Who is down to one card without having said so, and can still be caught. */
  slip: PlayerId | null;
  /** The next player is a computer and is giving everyone time to notice the slip. */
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

/** Whether a card may go on the pile now, whoever holds it. */
export function fits(s: Pick<State, "pile" | "suit" | "pending">, card: Card): boolean {
  const rank = rankOf(card);
  if (s.pending) return rank === "2";
  return rank === "8" || suitOf(card) === s.suit || rank === rankOf(s.pile.at(-1)!);
}

/** The cards this player may put down now. After drawing, that is only the new one. */
export function playable(s: State, me: PlayerId): Card[] {
  if (s.phase !== "turn" || s.turn !== me) return [];
  return s.drawn ? [s.drawn] : s.hands[me].filter((card) => fits(s, card));
}

/** How many cards can still be drawn, counting the discards that would be shuffled. */
export const drawable = (s: Pick<State, "stock" | "pile">): number => s.stock.length + s.pile.length - 1;

/** "an eight", "a nine" */
const oneOf = (rank: Rank): string => `${rank === "8" || rank === "A" ? "an" : "a"} ${rankName(rank)}`;

/** What would go on the pile, in words: "a heart, a nine or an eight". */
export function wanted(s: Pick<State, "pile" | "suit" | "pending">): string {
  if (s.pending) return "a two";
  const suit = `a ${SUIT_NAMES[s.suit].slice(0, -1)}`;
  const top = rankOf(s.pile.at(-1)!);
  return top === "8" ? `${suit} or an eight` : `${suit}, ${oneOf(top)} or an eight`;
}

/** Eights, and with trick cards also twos, queens and aces, do something when they are played. */
function isPlain(s: State, card: Card): boolean {
  return !isEight(card) && !(s.tricks && "2QA".includes(rankOf(card)));
}

/* ------------------------------------------------------------------ */
/* Dealing                                                             */
/* ------------------------------------------------------------------ */

export function open(table: Table): State {
  const order = idsOf(table);
  const s: State = {
    phase: "turn",
    moment: 0,
    round: 0,
    rounds: Number(table.options.hands),
    tricks: table.options.tricks === true,
    shout: table.options.shout === true,
    order,
    // deal() moves the deal on by one, so start from the seat before.
    dealer: nextSeat(order, firstDealer(table), -1),
    turn: order[0],
    direction: 1,
    hands: {},
    stock: [],
    pile: [],
    suit: "S",
    pending: 0,
    drawn: null,
    fresh: {},
    said: [],
    slip: null,
    hold: false,
    scores: Object.fromEntries(order.map((id) => [id, 0])),
    history: [],
    last: { n: 0, kind: "deal", who: order[0] },
    news: [],
  };
  return deal(s, table);
}

export function deal(s: State, table: Table): State {
  const players = s.order.length;
  const cards = shuffled(pack({ packs: players >= 6 ? 2 : 1 }), table.rng);
  const { hands, stock } = dealSome(cards, players, players === 2 ? 7 : 5);

  s.phase = "turn";
  s.round++;
  s.dealer = nextSeat(s.order, s.dealer);
  s.direction = 1;
  s.hands = Object.fromEntries(s.order.map((id, i) => [id, hands[i]]));
  s.fresh = Object.fromEntries(s.order.map((id) => [id, []]));
  s.pending = 0;
  s.said = [];
  s.slip = null;

  // The first card up is an ordinary one, or the first player would face a two or an eight that nobody played.
  // It comes from the bottom, so that what is on top of the stock stays pure chance.
  const [first] = stock.splice(stock.findIndex((card) => isPlain(s, card)), 1);
  s.stock = stock;
  s.pile = [first];
  s.suit = suitOf(first);

  const starts = nextSeat(s.order, s.dealer);
  happened(s, { kind: "deal", who: s.dealer });
  const which = s.rounds === 1 ? "" : `Hand ${s.round} of ${s.rounds}. `;
  tell(s, `${which}${by(s.dealer)} deals and turns up the ${cardName(first)}. ${by(starts)} starts.`, { sound: "shuffle", who: s.dealer });
  return begin(s, starts, table);
}

/* ------------------------------------------------------------------ */
/* Turns                                                               */
/* ------------------------------------------------------------------ */

function happened(s: State, what: Omit<Happening, "n">): void {
  s.last = { n: s.last.n + 1, ...what };
}

/** Whether the hub plays this seat by itself, without waiting for a person. */
export function playsItself(table: Table, id: PlayerId): boolean {
  const seat = table.seats.find((x) => x.id === id);
  return !seat || seat.bot || seat.gone;
}

/**
 * Gives the turn to somebody.
 *
 * Somebody who can only draw still has to press the button themselves. Doing it for them would tell
 * the table what they hold, and would close the moment in which the player before can be caught.
 */
function begin(s: State, who: PlayerId, table: Table): State {
  // "Last card!" was too early if they have kept two cards after all.
  s.said = s.said.filter((id) => s.hands[id].length === 1);
  s.turn = who;
  s.drawn = null;
  s.moment++;
  s.hold = s.slip !== null && playsItself(table, who);
  if (s.hold) table.timer(SLIP_SECONDS);
  else turnClock(table);
  return s;
}

/** Everybody has had time to notice the slip: the computer may play. */
export function release(s: State, table: Table): State {
  s.hold = false;
  turnClock(table);
  return s;
}

/** Hands somebody cards from the stock: `n`, or as many as there are. */
function take(s: State, who: PlayerId, n: number, table: Table): { got: Card[]; ranOut: boolean } {
  const ranOut = s.stock.length < n && s.pile.length > 1;
  if (ranOut) {
    // The discards go under what is left of the stock. Only the top card stays where it is.
    s.stock = [...shuffled(s.pile.slice(0, -1), table.rng), ...s.stock];
    s.pile = s.pile.slice(-1);
  }
  const got = s.stock.splice(-n).reverse();
  s.hands[who].push(...got);
  s.fresh[who] = got;
  // Whoever picks up cards has to say it again when they are back down to one.
  s.said = s.said.filter((id) => id !== who);
  return { got, ranOut };
}

/** The rest of a line about taking cards, when the stock had to be made again. */
const again = (ranOut: boolean): string => (ranOut ? " The stock ran out, so the discards go round again." : "");

/**
 * Puts a card down, does what it says, and gives the turn to the right player. `suit` is the one named
 * with an eight. `aloud`: they say "Last card!" with it. The caller has checked that all of this is allowed.
 */
export function play(s: State, me: PlayerId, card: Card, how: { suit?: Suit; aloud?: boolean }, table: Table): State {
  s.hands[me] = without(s.hands[me], [card]);
  s.fresh[me] = [];
  s.pile.push(card);
  s.suit = how.suit ?? suitOf(card);
  s.slip = null;

  if (!s.hands[me].length) return goOut(s, me, card, table);

  if (how.aloud) s.said.push(me);
  const oneLeft = s.hands[me].length === 1;
  if (oneLeft && s.shout && !s.said.includes(me)) s.slip = me;

  const { next, words, effect } = apply(s, me, card);
  happened(s, { kind: "play", who: me, card, ...effect });
  // All in one line, because the TV shows only the newest one large.
  const left = how.aloud ? ": \"Last card!\"" : s.slip ? ", has one card left and says nothing." : oneLeft ? " and has one card left." : ".";
  tell(s, `${by(me)} plays the ${cardName(card)}${left}${words}`, { sound: how.aloud ? "knock" : effect.effect ? "reveal" : "card", who: me });
  return begin(s, next, table);
}

interface Outcome {
  next: PlayerId;
  /** The rest of the line that says what happened. */
  words: string;
  effect: Pick<Happening, "effect" | "target">;
}

/** What the card does to the others, and whose turn it is after that. */
function apply(s: State, me: PlayerId, card: Card): Outcome {
  const beside = nextSeat(s.order, me, s.direction);
  const rank = rankOf(card);
  if (isEight(card)) return { next: beside, words: ` Now it has to be ${SUIT_NAMES[s.suit]}.`, effect: { effect: "suit" } };
  if (!s.tricks) return { next: beside, words: "", effect: {} };
  if (rank === "2") {
    s.pending += PENALTY;
    return { next: beside, words: ` ${by(beside)} has to answer with a two or take ${some(s.pending, "card")}.`, effect: { effect: "two", target: beside } };
  }
  // With two at the table there is no other way round, so an ace skips as well.
  if (rank === "Q" || (rank === "A" && s.order.length === 2)) {
    const next = nextSeat(s.order, beside, s.direction);
    const again = next === me ? ` and ${by(me)} goes again` : "";
    return { next, words: ` ${by(beside)} is skipped${again}.`, effect: { effect: "skip", target: beside } };
  }
  if (rank === "A") {
    s.direction = s.direction === 1 ? -1 : 1;
    const next = nextSeat(s.order, me, s.direction);
    return { next, words: ` Everything goes the other way round, and ${by(next)} is next.`, effect: { effect: "turn", target: next } };
  }
  return { next: beside, words: "", effect: {} };
}

/** Takes the cards that the twos have piled up, or draws one. */
export function draw(s: State, me: PlayerId, table: Table): State {
  s.slip = null;
  const next = nextSeat(s.order, me, s.direction);
  if (s.pending) {
    const { got, ranOut } = take(s, me, s.pending, table);
    s.pending = 0;
    happened(s, { kind: "draw", who: me, cards: got.length, shuffled: ranOut });
    tell(s, `${by(me)} takes ${some(got.length, "card")} and loses the turn.${again(ranOut)}`, { sound: "bad", who: me });
    return begin(s, next, table);
  }
  const { got, ranOut } = take(s, me, 1, table);
  const [card] = got;
  const usable = fits(s, card);
  happened(s, { kind: "draw", who: me, cards: 1, shuffled: ranOut });
  tell(s, `${by(me)} draws a card${usable ? "" : " and passes"}.${again(ranOut)}`, { sound: ranOut ? "shuffle" : "draw", who: me });
  if (!usable) return begin(s, next, table);
  // The clock, if there is one, keeps running: it is still the same turn.
  s.drawn = card;
  s.moment++;
  return s;
}

export function pass(s: State, me: PlayerId, table: Table): State {
  s.slip = null;
  s.pending = 0;
  s.fresh[me] = [];
  happened(s, { kind: "pass", who: me });
  tell(s, s.drawn ? `${by(me)} keeps it and passes.` : `${by(me)} can't play, and there is nothing left to draw.`, { who: me });
  return begin(s, nextSeat(s.order, me, s.direction), table);
}

/* ------------------------------------------------------------------ */
/* Last card                                                           */
/* ------------------------------------------------------------------ */

/** Nobody can be caught any more, one way or the other. A computer that was holding back for it goes on soon. */
function settle(s: State, table: Table): void {
  s.slip = null;
  if (s.hold) table.timer(SETTLED_SECONDS);
}

/** Says "Last card!", in good time or only just. */
export function shout(s: State, me: PlayerId, table: Table): State {
  const late = s.slip === me;
  if (late) settle(s, table);
  s.said = [...s.said, me];
  happened(s, { kind: "shout", who: me });
  tell(s, late ? `${by(me)} remembers just in time: "Last card!"` : `${by(me)} says "Last card!"`, { sound: "knock", who: me });
  return s;
}

/** Somebody noticed. */
export function catchOut(s: State, me: PlayerId, target: PlayerId, table: Table): State {
  settle(s, table);
  const { got, ranOut } = take(s, target, PENALTY, table);
  happened(s, { kind: "catch", who: me, target, cards: got.length, shuffled: ranOut });
  tell(s, `${by(me)} catches ${by(target)}, who never said "Last card!" That costs ${some(got.length, "card")}.${again(ranOut)}`, { sound: "bad", who: me });
  // Everybody else may be in the middle of their move, which still counts. But a computer that has
  // just caught somebody on its own turn takes a breath before it plays.
  if (s.turn === me) s.moment++;
  return s;
}

/* ------------------------------------------------------------------ */
/* The end of a hand                                                   */
/* ------------------------------------------------------------------ */

function goOut(s: State, me: PlayerId, card: Card, table: Table): State {
  s.phase = "out";
  s.moment++;
  s.pending = 0;
  s.drawn = null;
  s.said = [];
  s.hold = false;
  const points = s.order.reduce((sum, id) => sum + pointsIn(s.hands[id]), 0);
  s.history.push({ winner: me, points });
  happened(s, { kind: "play", who: me, card });
  tell(s, `${by(me)} plays the ${cardName(card)} and is out of cards.`, { sound: "big", who: me });
  table.timer(OUT_SECONDS);
  return s;
}

/** Turns the hands over and counts them. */
export function show(s: State, table: Table): State {
  const { winner, points } = s.history.at(-1)!;
  s.phase = "show";
  s.moment++;
  s.scores[winner] += points;
  tell(s, `${by(winner)} gets ${some(points, "point")} for what the others still hold.`, { sound: "good", who: winner });
  table.timer(SHOW_SECONDS);
  return s;
}
