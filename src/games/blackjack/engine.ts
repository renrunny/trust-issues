/**
 * Blackjack: a round as it is bet, dealt, played and paid.
 *
 * Everybody plays at the same time, each from a row of cards of their own that
 * is laid out at the deal. So nothing anybody does changes a card for somebody
 * else or for the dealer, and nobody can be blamed for taking the wrong card.
 *
 * Who may do what is in rules.ts, what a screen may see in view.ts, and how
 * the computer plays in bot.ts.
 */

import { cardName, pack, rankName, rankOf, shuffled, type Card } from "@/cards/cards";
import { AVATAR_COUNT } from "@/game/constants";
import { pickOne } from "@/game/rng";
import { by, some, tell, turnClock, type Talk } from "@/games/_shared/play";
import type { PlayerId, Table } from "@/hub/contract";
import { countOf, countText, dealerDraws, isBust, isNatural, MOST, outcomeOf, payFor, pipsOf, type Outcome } from "./hands";

/** Everybody's bet is in by itself, so there is only this to read. */
const FORCED_SECONDS = 2.5;
/** The bets are turned over and the cards go round. */
const DEAL_SECONDS = 3;
/** For the first few rounds every phone has a word of advice under the cards, which wants reading. */
const ADVICE_ROUNDS = 5;
const ADVICE_SECONDS = 1;
/** All hands are open, before the dealer moves. Longer for every player after the second. */
const SHOW_SECONDS = 3;
const SHOW_SECONDS_EACH = 0.4;
/** Somebody alone has seen their hand already. */
const SHOW_SECONDS_ALONE = 1.5;
/** The dealer turns the second card. */
const TURN_SECONDS = 2.8;
/** And takes another one: long enough to groan. */
const DRAW_SECONDS = 2.6;
/** Everybody is paid. */
const PAY_SECONDS = 5;
const PAY_SECONDS_EACH = 0.25;
/** After the last round, with everybody's chips counted and the loans paid back. */
const LAST_SECONDS = 9;

export const CHIPS = 100;
export const LOAN = 50;
export const MAX_LOANS = 2;
export const BETS = [5, 10, 25, 50] as const;
/** What somebody bets who has nothing left to bet. The house pays if it is lost. */
export const FREE_BET = 5;
/** From this many players there are two packs, so that the cards can never run out. */
const TWO_PACKS_FROM = 5;
/**
 * One row is enough for two hands of a split pair, whatever comes. The longest
 * way there is: two aces, the first one goes from 20 to 30, the second one is
 * at 20 again, and wants another card.
 */
const ROW_PIPS = 19 + 10 + 19 + 1;

/** One hand of a player: one, or two after a split. */
export interface Hand {
  cards: Card[];
  stake: number;
  doubled: boolean;
  /** How it was finished, or null while its owner still has to say. */
  done: "stand" | "blackjack" | "21" | "bust" | "double" | null;
}

/** What a round brought one player. */
export interface Pay {
  /** For each of their hands. */
  hands: { outcome: Outcome; change: number }[];
  /** All together. */
  change: number;
}

export interface State extends Talk {
  /**
   * "bet": everybody bets, in secret. "deal": the bets are open and the cards
   * go round. "play": everybody plays their own hand. "show": all hands are
   * open. "dealer": the dealer turns the second card, or takes one more. "pay":
   * everybody is paid. "over": the match is finished.
   */
  phase: "bet" | "deal" | "play" | "show" | "dealer" | "pay" | "over";
  /** Everybody, in seat order. The database may shuffle the keys of the records below, so never go by those. */
  order: PlayerId[];
  /** From 1. */
  round: number;
  rounds: number;
  /** Counts every new moment, so that no two of them share a step(). */
  beat: number;
  /** Which of the cast deals tonight. Nobody at the table. */
  character: number;
  /** Chips as they were when the round began, until everybody is paid. */
  chips: Record<PlayerId, number>;
  /** How often the house has lent somebody 50. */
  loans: Record<PlayerId, number>;
  /** Who has just been lent something, at the start of this round. */
  lent: PlayerId[];
  /** Only those who have bet are in here. Secret until everybody has. */
  bets: Record<PlayerId, number>;
  /** Who plays for the honour: no chips, no more loans, and a bet of 5 that costs nothing. */
  honour: PlayerId[];
  /** Secret, each to its owner, until everybody has played. */
  hands: Record<PlayerId, Hand[]>;
  /** How many moves everybody has made in this round. */
  acts: Record<PlayerId, number>;
  /** What each player would draw, next card last. Nobody ever sees these. */
  rows: Record<PlayerId, Card[]>;
  /** What the dealer would draw, next card last, and the rest of the pack. */
  shoe: Card[];
  dealer: {
    cards: Card[];
    /** The second card has been turned over. */
    turned: boolean;
  };
  /** From payday until the next bets. */
  paid: Record<PlayerId, Pay> | null;
  /** What every finished round brought everybody. */
  sheet: Record<PlayerId, number>[];
}

/* ------------------------------------------------------------------ */
/* Questions about the table                                           */
/* ------------------------------------------------------------------ */

const each = <T>(ids: readonly PlayerId[], value: (id: PlayerId) => T): Record<PlayerId, T> => Object.fromEntries(ids.map((id) => [id, value(id)]));

/** "{p1}, {p2} and {p3}", or "4 players" when they would no longer fit on a line. */
export function names(ids: readonly PlayerId[]): string {
  if (ids.length > 3) return `${ids.length} players`;
  return ids.length <= 1 ? ids.map(by).join("") : `${ids.slice(0, -1).map(by).join(", ")} and ${by(ids.at(-1)!)}`;
}

/** What somebody has staked in this round. */
export const stakeOf = (s: State, id: PlayerId): number => (s.hands[id] ?? []).reduce((sum, hand) => sum + hand.stake, 0) || (s.bets[id] ?? 0);

/** Chips that aren't on a hand. From payday on that is all of them. */
export const freeChips = (s: State, id: PlayerId): number => s.chips[id] - (s.paid || s.honour.includes(id) ? 0 : stakeOf(s, id));

/** Chips less loans: what the match is about. */
export const netOf = (s: State, id: PlayerId): number => s.chips[id] - s.loans[id] * LOAN;

export const netsOf = (s: State): Record<PlayerId, number> => each(s.order, (id) => netOf(s, id));

/** The bets somebody may make: 5, 10, 25 or 50 if they have that much, or everything. */
export function betsFor(s: State, id: PlayerId): number[] {
  if (s.honour.includes(id)) return [FREE_BET];
  const chips = s.chips[id];
  return [...BETS.filter((n) => n < chips), chips];
}

/** Which hand somebody is playing, or -1 if they are done. */
export const activeHand = (s: State, id: PlayerId): number => (s.hands[id] ?? []).findIndex((hand) => hand.done === null);

/** Who has yet to answer: with a bet, or with their cards. */
export function undecided(s: State): PlayerId[] {
  if (s.phase === "bet") return s.order.filter((id) => s.bets[id] === undefined);
  return s.phase === "play" ? s.order.filter((id) => activeHand(s, id) >= 0) : [];
}

/** 21 with the first two cards, and not from a split pair. */
export const hasBlackjack = (hands: readonly Hand[]): boolean => hands.length === 1 && isNatural(hands[0].cards);

/** The dealer's cards that everybody can see. */
export const openCards = (s: State): Card[] => (s.dealer.turned ? s.dealer.cards : s.dealer.cards.slice(0, 1));

/** What they count, "6 or 16" if there is an ace and the dealer isn't at the end yet. */
export const dealerText = (s: State): string => countText(openCards(s), !s.dealer.turned || dealerDraws(s.dealer.cards));

/** The dealer needs another card, because somebody's bet still hangs on it. */
export function mustDraw(s: State): boolean {
  if (!s.dealer.turned || isNatural(s.dealer.cards) || !dealerDraws(s.dealer.cards)) return false;
  return s.order.some((id) => !hasBlackjack(s.hands[id]) && s.hands[id].some((hand) => !isBust(hand.cards)));
}

/* ------------------------------------------------------------------ */
/* Betting                                                             */
/* ------------------------------------------------------------------ */

export function newMatch(order: PlayerId[], rounds: number, table: Table): State {
  const seated = table.seats.map((seat) => seat.avatar);
  const free = Array.from({ length: AVATAR_COUNT }, (_, i) => i).filter((i) => !seated.includes(i));
  const s: State = {
    phase: "bet",
    order,
    round: 0,
    rounds,
    beat: 0,
    character: free.length ? pickOne(free, table.rng) : 0,
    chips: each(order, () => CHIPS),
    loans: each(order, () => 0),
    lent: [],
    bets: {},
    honour: [],
    hands: {},
    acts: {},
    rows: {},
    shoe: [],
    dealer: { cards: [], turned: false },
    paid: null,
    sheet: [],
    news: [],
  };
  return openBets(s, table);
}

function openBets(s: State, table: Table): State {
  s.phase = "bet";
  s.round++;
  s.beat++;
  const broke = s.order.filter((id) => s.chips[id] === 0);
  s.lent = broke.filter((id) => s.loans[id] < MAX_LOANS);
  s.honour = broke.filter((id) => !s.lent.includes(id));
  for (const id of s.lent) {
    s.loans[id]++;
    s.chips[id] += LOAN;
  }
  s.bets = {};
  s.hands = {};
  s.acts = each(s.order, () => 0);
  s.rows = {};
  s.shoe = [];
  s.dealer = { cards: [], turned: false };
  s.paid = null;
  tellRound(s);
  // Whoever has one thing left to bet has nothing to decide, and everybody can see that.
  for (const id of s.order) {
    const open = betsFor(s, id);
    if (open.length === 1) s.bets[id] = open[0];
  }
  if (undecided(s).length) turnClock(table);
  else table.timer(FORCED_SECONDS);
  return s;
}

function tellRound(s: State): void {
  const round = s.round === s.rounds ? "The last round." : `Round ${s.round} of ${s.rounds}.`;
  const again = s.lent.length > 0 && s.lent.every((id) => s.loans[id] === MAX_LOANS);
  const lent = s.lent.length ? ` The house lends ${names(s.lent)} ${LOAN} chips${s.lent.length > 1 ? " each" : ""}${again ? ", and not again" : ""}.` : "";
  tell(s, `${round}${lent || " Place your bets."}`, s.lent.length ? { sound: "chips", who: s.lent[0] } : { sound: "knock" });
}

/** `me` bets `amount`, which has been checked. They may think again for as long as somebody else is still thinking. */
export function bet(s: State, me: PlayerId, amount: number, table: Table): State {
  s.bets[me] = amount;
  return undecided(s).length ? s : deal(s, table);
}

/* ------------------------------------------------------------------ */
/* Dealing                                                             */
/* ------------------------------------------------------------------ */

/** The bets are in. A new pack for every round: two cards each, then a row for everybody to draw from. */
export function deal(s: State, table: Table): State {
  const shoe = shuffled(pack({ packs: s.order.length >= TWO_PACKS_FROM ? 2 : 1 }), table.rng);
  const two = () => [shoe.pop()!, shoe.pop()!];
  s.hands = each(s.order, (id) => [{ cards: two(), stake: s.bets[id], doubled: false, done: null }]);
  s.dealer = { cards: two(), turned: false };
  s.rows = each(s.order, () => {
    const row: Card[] = [];
    for (let pips = 0; pips < ROW_PIPS; pips += pipsOf(row[0])) row.unshift(shoe.pop()!);
    return row;
  });
  s.shoe = shoe;
  s.phase = "deal";
  s.beat++;
  const pot = s.order.reduce((sum, id) => sum + s.bets[id], 0);
  const all = s.order.filter((id) => s.bets[id] >= 25 && s.bets[id] === s.chips[id]);
  const brave = all.length ? ` ${names(all)} ${all.length === 1 ? "bets" : "bet"} everything.` : s.order.length > 1 ? ` ${pot} chips are on the table.` : "";
  tell(s, `The dealer shows ${article(s.dealer.cards[0])}.${brave}`, { sound: "shuffle" });
  table.timer(DEAL_SECONDS + (s.round <= ADVICE_ROUNDS ? ADVICE_SECONDS : 0));
  return s;
}

/** "an ace", "a nine" */
function article(card: Card): string {
  const rank = rankName(rankOf(card));
  return `${/^[ae]/.test(rank) ? "an" : "a"} ${rank}`;
}

/** Everybody has seen their cards, and plays them. */
export function openPlay(s: State, table: Table): State {
  s.phase = "play";
  s.beat++;
  turnClock(table);
  return s;
}

/* ------------------------------------------------------------------ */
/* Playing                                                             */
/* ------------------------------------------------------------------ */

export type Act = "hit" | "stand" | "double" | "split";

/** `me` does something with the hand they are playing, which has been checked. Nobody else hears of it. */
export function act(s: State, me: PlayerId, what: Act, table: Table): State {
  const hands = s.hands[me];
  const at = activeHand(s, me);
  const hand = hands[at];
  s.acts[me]++;
  switch (what) {
    case "stand":
      hand.done = hasBlackjack(hands) ? "blackjack" : "stand";
      break;
    case "hit":
      drawTo(s, me, hand);
      break;
    case "double":
      hand.stake *= 2;
      hand.doubled = true;
      drawTo(s, me, hand);
      hand.done ??= "double";
      break;
    case "split": {
      const second: Hand = { cards: [hand.cards.pop()!], stake: hand.stake, doubled: false, done: null };
      hands.splice(at + 1, 0, second);
      drawTo(s, me, hand);
      drawTo(s, me, second);
    }
  }
  return undecided(s).length ? s : showHands(s, table);
}

/** Over 21 the hand is lost, and with 21 there is nothing left to wish for. */
function drawTo(s: State, me: PlayerId, hand: Hand): void {
  hand.cards.push(s.rows[me].pop()!);
  const { total } = countOf(hand.cards);
  if (total > MOST) hand.done = "bust";
  else if (total === MOST) hand.done = "21";
}

/* ------------------------------------------------------------------ */
/* The dealer                                                          */
/* ------------------------------------------------------------------ */

function showHands(s: State, table: Table): State {
  s.phase = "show";
  s.beat++;
  tell(s, showLine(s), { sound: "reveal" });
  table.timer(s.order.length === 1 ? SHOW_SECONDS_ALONE : SHOW_SECONDS + (s.order.length - 2) * SHOW_SECONDS_EACH);
  return s;
}

function showLine(s: State): string {
  const lucky = s.order.filter((id) => hasBlackjack(s.hands[id]));
  const over = s.order.filter((id) => s.hands[id].every((hand) => isBust(hand.cards)));
  if (lucky.length) return `${names(lucky)} ${lucky.length === 1 ? "has" : "have"} a blackjack.`;
  if (over.length === s.order.length) return s.order.length === 1 ? `${by(s.order[0])} went over 21.` : "Everybody went over 21. The dealer hardly had to turn up.";
  if (over.length) return `${names(over)} went over 21.${over.length < 3 ? " The others wait for the dealer." : ""}`;
  if (s.order.length === 1) return "Now it is up to the dealer.";
  // One hand of a split may still be gone.
  return s.order.some((id) => s.hands[id].some((hand) => isBust(hand.cards))) ? "All hands are open. Now it is up to the dealer." : "All hands are open, and nobody went over 21.";
}

/** The hidden card is turned over. */
function turnCard(s: State, table: Table): State {
  s.dealer.turned = true;
  s.phase = "dealer";
  s.beat++;
  const [, second] = s.dealer.cards;
  const start = `The dealer turns over ${article(second)}`;
  if (isNatural(s.dealer.cards)) tell(s, `${start}. That is a blackjack.`, { sound: "bad" });
  else tell(s, `${start} and has ${dealerText(s)}.`, { sound: "card" });
  table.timer(TURN_SECONDS);
  return s;
}

function drawCard(s: State, table: Table): State {
  const card = s.shoe.pop()!;
  s.dealer.cards.push(card);
  s.beat++;
  const { total } = countOf(s.dealer.cards);
  const start = `The dealer draws the ${cardName(card)}`;
  if (total > MOST) tell(s, `${start}: ${total}, too many!`, { sound: "big" });
  else tell(s, `${start} and has ${dealerText(s)}.`, { sound: dealerDraws(s.dealer.cards) ? "card" : "reveal" });
  table.timer(DRAW_SECONDS);
  return s;
}

/** The last picture has been watched. The dealer moves on by one card, or pays. */
export function dealerGoesOn(s: State, table: Table): State {
  if (!s.dealer.turned) return turnCard(s, table);
  return mustDraw(s) ? drawCard(s, table) : pay(s, table);
}

/* ------------------------------------------------------------------ */
/* Paying                                                              */
/* ------------------------------------------------------------------ */

/**
 * How somebody's hands do against the dealer's cards, and what that pays. A
 * dealer's blackjack only takes the first bet, as it does where the dealer
 * looks for one before anybody plays: what was put on top for a double or a
 * split comes back, because nobody would have done that if they had known.
 */
export function settle(s: State, id: PlayerId): Pay {
  const natural = hasBlackjack(s.hands[id]);
  // Only what lies open: a hand that is over 21 is asked about before the second card is turned.
  const dealer = openCards(s);
  const hands = s.hands[id].map((hand, i) => {
    const outcome = outcomeOf(hand.cards, natural, dealer);
    const stake = natural || !isNatural(dealer) ? hand.stake : i ? 0 : s.bets[id];
    const change = payFor(outcome, stake);
    // A bet that cost nothing can't be lost.
    return { outcome, change: s.honour.includes(id) ? Math.max(0, change) : change };
  });
  return { hands, change: hands.reduce((sum, hand) => sum + hand.change, 0) };
}

function pay(s: State, table: Table): State {
  s.paid = each(s.order, (id) => settle(s, id));
  for (const id of s.order) s.chips[id] += s.paid[id].change;
  s.sheet.push(each(s.order, (id) => s.paid![id].change));
  s.phase = "pay";
  s.beat++;
  tellPay(s);
  const seconds = s.round === s.rounds ? LAST_SECONDS : PAY_SECONDS + Math.max(0, s.order.length - 4) * PAY_SECONDS_EACH;
  table.timer(seconds);
  return s;
}

function tellPay(s: State): void {
  const change = (id: PlayerId) => s.paid![id].change;
  const most = Math.max(...s.order.map(change));
  const best = s.order.filter((id) => change(id) === most);
  const won = s.order.filter((id) => change(id) > 0);
  if (won.length === s.order.length && won.length > 1) return tell(s, "Everybody wins, and the dealer is not amused.", { sound: "win" });
  if (won.length) {
    const more = won.length > best.length ? ", the most this round" : "";
    return tell(s, `${names(best)} ${best.length === 1 ? "wins" : "win"} ${some(most, "chip")}${best.length > 1 ? " each" : ""}${more}.`, { sound: "chips", who: best[0] });
  }
  const outcomes = (id: PlayerId) => s.paid![id].hands.map((hand) => hand.outcome);
  const back = s.order.filter((id) => outcomes(id).includes("push"));
  // After a split only one of the two bets may come back.
  const whole = back.every((id) => outcomes(id).every((outcome) => outcome === "push"));
  if (back.length) return tell(s, `Nobody wins. ${names(back)} ${back.length === 1 ? "gets" : "get"} ${whole ? "the" : "one"} bet back.`, { sound: "knock" });
  // One hand won and the other one lost.
  if (s.order.some((id) => outcomes(id).includes("win"))) return tell(s, "Nobody comes out ahead this round.", { sound: "knock" });
  tell(s, s.order.length === 1 ? "The house takes the bet." : "The house takes every single bet.", { sound: "bad" });
}

/** Everybody has been paid. The next round, or the end. */
export function nextRound(s: State, table: Table): State {
  if (s.round < s.rounds) return openBets(s, table);
  s.phase = "over";
  s.beat++;
  tell(s, "The table is closed.", { sound: "win" });
  return s;
}
