/**
 * Hold'em: the state of a match, and every question about chips. What it costs
 * to stay in, who may raise and to what, and how the money splits into pots.
 *
 * Nothing in here changes anything. That is done in engine.ts.
 */

import type { Card } from "@/cards/cards";
import type { Talk } from "@/games/_shared/play";
import type { PlayerId, Results } from "@/hub/contract";
import type { HandResult } from "./showdown";

export const START_CHIPS = 1000;
export const LOAN = 500;
export const MAX_LOANS = 2;
/** The smallest chip there is. Every bet, blind and loan is a whole number of these, and so is every pot. */
export const CHIP = 10;

/**
 * Small and big blind, level by level. They stay at the last one, and that is
 * more than all the chips there can ever be: with blinds like that somebody is
 * all in every hand, so a match ends even if everybody does nothing but fold.
 */
const LEVELS = [
  { small: 10, big: 20 },
  { small: 20, big: 40 },
  { small: 50, big: 100 },
  { small: 100, big: 200 },
  { small: 200, big: 400 },
  { small: 500, big: 1000 },
  { small: 1000, big: 2000 },
  { small: 2000, big: 4000 },
  { small: 5000, big: 10_000 },
  { small: 10_000, big: 20_000 },
] as const;

export type Blinds = { small: number; big: number };

/** The last thing somebody did in this round of betting. */
export interface Deed {
  what: "small" | "big" | "fold" | "check" | "call" | "bet" | "raise" | "allin";
  /** For a speech bubble: "Raise to 120". */
  text: string;
}

export interface State extends Talk {
  phase: "shark" | "deal" | "bet" | "close" | "runout" | "won" | "showdown" | "count" | "over";
  /** Everybody, in seat order. */
  order: PlayerId[];
  /** Hands in the match. 0 means: until one player has everything. */
  hands: number;
  /** The hand being played, from 1. */
  handNo: number;
  /** Counts every new moment, so that no two of them share a step(). */
  beat: number;
  dealer: PlayerId;
  smallBlind: PlayerId;
  bigBlind: PlayerId;
  /** Still to be dealt, next card last. Nobody ever sees these. */
  deck: Card[];
  /** Face up in the middle. */
  board: Card[];
  /** Two cards for everybody who was dealt in, folded or not. Secret, each to its owner. */
  cards: Record<PlayerId, Card[]>;
  /** Whose two cards have been turned up. */
  open: PlayerId[];
  folded: PlayerId[];
  /** Out of the whole match, with no chips and no more credit, and after which hand. */
  out: Record<PlayerId, number>;
  /** In front of each player, without what they have bet in this hand. */
  chips: Record<PlayerId, number>;
  /** How often each player has been to the Loan Shark. */
  loans: Record<PlayerId, number>;
  /** How often each player has pushed everything in, in the whole match. Calling an all-in doesn't count. */
  allIns: Record<PlayerId, number>;
  /** How often each player has bet or raised with a large part of their chips at once, in the whole match. */
  bigBets: Record<PlayerId, number>;
  /** Bet in this round, and still in front of the player. */
  bets: Record<PlayerId, number>;
  /** Bet since the deal, this round included. */
  paid: Record<PlayerId, number>;
  /** The bet to match in this round. */
  high: number;
  /** The size of the last full bet or raise. The next raise has to be at least as big. */
  raiseBy: number;
  /** Who has had a say in this round of betting. The blinds don't count. */
  acted: PlayerId[];
  did: Record<PlayerId, Deed>;
  turn: PlayerId;
  /** While the last cards are dealt without betting: how likely each open hand is to win, in percent. */
  chances: Record<PlayerId, number> | null;
  /** The smallest chance each open hand has had in this hand, for a line about it if it wins after all. */
  slimmest: Record<PlayerId, number>;
  /** Before a hand: who has just borrowed, and who can't any more. */
  shark: { lent: PlayerId[]; out: PlayerId[] } | null;
  /** How the last hand ended, until the next one is dealt. */
  result: HandResult | null;
  /** The most that has been won in one hand of the match so far. `hand` is null if nobody had to show, or if different hands won a part. */
  biggest: { handNo: number; amount: number; winners: PlayerId[]; hand: string | null } | null;
}

/* ------------------------------------------------------------------ */
/* Who                                                                 */
/* ------------------------------------------------------------------ */

/** Still in the match. */
export const playing = (s: State): PlayerId[] => s.order.filter((id) => !(id in s.out));

/** Dealt in and not folded: these can win the pot. */
export const contenders = (s: State): PlayerId[] => s.order.filter((id) => s.cards[id] && !s.folded.includes(id));

/** Can win the pot, and still has chips to bet with. */
export const bettors = (s: State): PlayerId[] => contenders(s).filter((id) => s.chips[id] > 0);

export const isAllIn = (s: State, id: PlayerId): boolean => contenders(s).includes(id) && s.chips[id] === 0;

/* ------------------------------------------------------------------ */
/* The blinds                                                          */
/* ------------------------------------------------------------------ */

/** How many hands are played before the blinds go up, so that the last hand of any match is worth staying for. */
export function handsPerLevel(hands: number): number {
  if (hands >= 20) return 5;
  return hands && hands < 10 ? 2 : 3;
}

const levelOf = (hands: number, handNo: number): number => Math.min(LEVELS.length - 1, Math.floor((handNo - 1) / handsPerLevel(hands)));

export function blindsAt(hands: number, handNo: number): Blinds {
  return { ...LEVELS[levelOf(hands, handNo)] };
}

/** The first hand in which the blinds are higher than in this one. Null if that never comes. */
export function nextLevel(s: Pick<State, "hands" | "handNo">): (Blinds & { handNo: number }) | null {
  const level = levelOf(s.hands, s.handNo) + 1;
  const handNo = level * handsPerLevel(s.hands) + 1;
  if (level >= LEVELS.length || (s.hands && handNo > s.hands)) return null;
  return { ...LEVELS[level], handNo };
}

/* ------------------------------------------------------------------ */
/* The price of staying in                                             */
/* ------------------------------------------------------------------ */

/**
 * What somebody still has to add to stay in. It can be more than they have:
 * then everything they have will do.
 *
 * Nobody has to put in more than the others can still win from them. So when
 * all the others are all in, only the largest of their bets counts. That
 * matters when a player couldn't pay the whole blind.
 */
export function owes(s: State, id: PlayerId): number {
  const others = contenders(s).filter((x) => x !== id);
  const price = others.some((x) => s.chips[x] > 0) ? s.high : Math.max(0, ...others.map((x) => s.bets[x]));
  return Math.max(0, price - s.bets[id]);
}

/** Does this player still have something to say in this round of betting? */
export function mustAct(s: State, id: PlayerId): boolean {
  if (!bettors(s).includes(id)) return false;
  if (owes(s, id) > 0) return true;
  // Nothing to pay: they may bet, but only if they haven't spoken, and if there is anybody to bet against.
  return !s.acted.includes(id) && bettors(s).length > 1;
}

/** Why this player can't raise now, told to them. Null if they can. */
export function whyNoRaise(s: State, id: PlayerId): string | null {
  if (!bettors(s).some((x) => x !== id)) return "Everybody else is all in, so there is nobody left to raise.";
  if (s.chips[id] <= owes(s, id)) return "You don't have enough chips to raise. You can still call with everything you have.";
  // Whoever has spoken may only raise again after a full raise. An all-in for less doesn't give them another go.
  if (s.acted.includes(id) && owes(s, id) < s.raiseBy) return "That all-in was too small to count as a raise, so you can only call or fold.";
  return null;
}

/**
 * The smallest and the largest number this player may raise to. The largest is
 * everything they have. The smallest is a full raise, or all they have if it
 * isn't enough for one.
 */
export function raiseRange(s: State, id: PlayerId): { min: number; max: number } {
  const max = s.bets[id] + s.chips[id];
  return { min: Math.min(s.high + s.raiseBy, max), max };
}

/* ------------------------------------------------------------------ */
/* The pots                                                            */
/* ------------------------------------------------------------------ */

export interface Pot {
  amount: number;
  /** Who can win it, in seat order. */
  who: PlayerId[];
}

/** Everything bet since the deal, by everybody. */
export const potSize = (s: State): number => Object.values(s.paid).reduce((sum, n) => sum + n, 0);

/** What has been swept into the middle: all bets but those of this round. */
export function swept(s: State): Record<PlayerId, number> {
  return Object.fromEntries(Object.keys(s.paid).map((id) => [id, s.paid[id] - s.bets[id]]));
}

/**
 * Splits the money into the main pot and the side pots. Somebody who went all
 * in with 100 can win at most 100 from each of the others; what the rest bet on
 * top of that is a side pot between them. Folded money stays in the pots it
 * went into.
 */
export function potsOf(paid: Readonly<Record<PlayerId, number>>, contending: readonly PlayerId[]): Pot[] {
  const levels = [...new Set(contending.map((id) => paid[id]))].filter((n) => n > 0).sort((a, b) => a - b);
  return levels.map((level, i) => {
    const floor = levels[i - 1] ?? 0;
    const slice = (n: number) => Math.max(0, Math.min(n, level) - floor);
    return {
      amount: Object.values(paid).reduce((sum, n) => sum + slice(n), 0),
      who: contending.filter((id) => paid[id] >= level),
    };
  });
}

/** The part of the highest bet that nobody has matched. It goes back to whoever made it. */
export function uncalled(s: State): { id: PlayerId; amount: number } | null {
  const [first, second] = Object.entries(s.bets).sort((a, b) => b[1] - a[1]);
  const amount = first[1] - (second?.[1] ?? 0);
  return amount > 0 ? { id: first[0], amount } : null;
}

/** Splits a pot in whole chips. What is left over goes one chip at a time to the winners, in the order given. */
export function split(amount: number, winners: readonly PlayerId[]): Record<PlayerId, number> {
  const chips = amount / CHIP;
  const each = Math.floor(chips / winners.length);
  const left = chips - each * winners.length;
  return Object.fromEntries(winners.map((id, i) => [id, (each + (i < left ? 1 : 0)) * CHIP]));
}

/* ------------------------------------------------------------------ */
/* The score                                                           */
/* ------------------------------------------------------------------ */

export const debtOf = (s: State, id: PlayerId): number => s.loans[id] * LOAN;

/**
 * Chips less loans. During a hand, chips that are in the pot still count for
 * whoever bet them, so that the standings only move when a hand is decided.
 */
export function scoresOf(s: State): Record<PlayerId, number> {
  return Object.fromEntries(s.order.map((id) => [id, s.chips[id] + (s.paid[id] ?? 0) - debtOf(s, id)]));
}

/**
 * Everybody's place by that score. Whoever is out of the match owes the same as
 * the others who are, so among them it counts who lasted longer.
 */
export function placesOf(s: State): Results["places"] {
  const scores = scoresOf(s);
  const lasted = (id: PlayerId) => s.out[id] ?? Infinity;
  const beats = (a: PlayerId, b: PlayerId) => scores[a] > scores[b] || (scores[a] === scores[b] && lasted(a) > lasted(b));
  return s.order.map((id) => ({ id, score: scores[id], place: 1 + s.order.filter((x) => beats(x, id)).length })).sort((a, b) => a.place - b.place);
}
