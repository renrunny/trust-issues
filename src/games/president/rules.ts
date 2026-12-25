/**
 * President: get rid of your cards first, and the others will have to look up
 * to you. The cards are in engine.ts, what a screen sees in view.ts, and the
 * computer player in bot.ts.
 */

import { z } from "zod";
import { holds, rankOf, type Card, type Rank } from "@/cards/cards";
import { firstDealer, idsOf, placesBy, some, winnersOf, wins, type News } from "@/games/_shared/play";
import { defineRules, refuse, type PlayerId, type Refusal, type Results, type Seat, type Table } from "@/hub/contract";
import { chooseMove } from "./bot";
import * as game from "./engine";
import type { HandRecord, Laid, State, Title } from "./engine";
import { countWord, sameRank, setName, tooLow, valueOf } from "./sets";
import { isSwapping, viewFor } from "./view";

export type { HandRecord, Laid, State, Title } from "./engine";

export type Move =
  /** One to four cards of the same rank. */
  | { type: "play"; cards: Card[] }
  | { type: "pass" }
  /** The President and the Vice President, before the hand: what goes back. */
  | { type: "give"; cards: Card[] };

/** What everybody can see of one player. */
export interface PlayerView {
  /** How many cards they hold. 0 once they are out. */
  cards: number;
  /** Has passed since cards were last put down. Only for now: if it comes round again they may play. */
  passed: boolean;
  /** Their place in this hand once they are out: 1 for the President. Null while they hold cards. */
  out: number | null;
  /** What to call them: the title they have just earned or, until they are out, the one from the last hand. Null before their first. */
  title: Title | null;
  /** Points from the finished hands. */
  score: number;
  /** Place in the match so far, 1 for the lead. Equal scores share one. */
  place: number;
}

/** The cards to beat. */
export interface TopView {
  seat: PlayerId;
  cards: Card[];
  /** "a pair of nines" */
  name: string;
  /** What it takes: "two tens or higher". Null for twos, which nothing beats. */
  needs: string | null;
}

/** Two players trading cards before a hand. Which cards is between the two of them. */
export interface SwapView {
  /** Gave up their best. */
  from: PlayerId;
  /** Chooses what to give back. */
  to: PlayerId;
  /** How many cards go each way. */
  count: number;
  /** `to` has chosen. */
  done: boolean;
}

/** One rank that I may play from now. */
export interface Choice {
  rank: Rank;
  /** Every card I hold of it. Any of them will do, because suits don't matter. */
  cards: Card[];
  /** How many may go down at once, and what to write on the button: { count: 2, label: "Play two queens" }. */
  plays: { count: number; label: string }[];
}

/** My side of a swap. Only the two who trade are told which cards. */
export interface MySwap {
  /** Who I trade with. */
  with: PlayerId;
  /** How many cards go each way. */
  count: number;
  /** I still have to choose what to give back. */
  choosing: boolean;
  /** What I gave. If I choose, these stay in my hand until everybody has chosen. */
  gave: Card[];
  /** What I got. Good for marking the new cards in my hand. Empty while the other one is still choosing. */
  got: Card[];
}

/** What only the owner of a hand is told. */
export interface MyView {
  /** My cards from low to high: threes first, twos last. */
  hand: Card[];
  /** The cards I may use now: to play, or to give back. Null when there is nothing for me to do. */
  legal: Card[] | null;
  /** For every other card on my turn: why it is dimmed. "Too low. You need a ten or higher." */
  blocked: Record<Card, string>;
  /** What I may play now, one entry for each rank, low to high. Empty when it isn't my turn. */
  choices: Choice[];
  /** I may let this one go. False when I lead. */
  mayPass: boolean;
  /**
   * My turn plays itself in a moment, so no buttons are needed. "pass": nothing
   * I hold beats the pile. "lead": my last card has to be led.
   */
  auto: "pass" | "lead" | null;
  /** My part in the swaps, in the phases "swap" and "swapped". Null if I have none. */
  swap: MySwap | null;
}

/** One line of the summary after a hand. */
export interface SummaryRow {
  id: PlayerId;
  /** Their place in this hand, 1 for the President. */
  out: number;
  title: Title;
  /** The title they came into the hand with. Null in the first hand. */
  before: Title | null;
  /** For this hand: one for each player they beat. */
  points: number;
  /** For the match, this hand included. */
  total: number;
  /** Place in the match, this hand included. */
  place: number;
}

export interface View {
  /**
   * "deal": the pack goes round. "swap": the President and the Vice President
   * choose what to give back, at the same time. "swapped": the new cards are
   * looked at. "play": it is `turn`'s turn. "out": somebody has just got rid of
   * their last card, see `moment`. "sweep": the pile is finished and about to go
   * away. "score": the hand is added up. "over": the match is finished.
   */
  phase: State["phase"];
  /** The hand being played, from 1. */
  handNo: number;
  /** How many hands the match lasts. */
  hands: number;
  /** One line about what is going on, written to whoever is looking. Ids in braces are names, as in the news. */
  prompt: string;
  dealer: PlayerId;
  /** Whose turn it is, also while it plays itself. Null in every phase but "play". */
  turn: PlayerId | null;
  /** Who leads the next pile, once that is settled: in the phases "swapped" and "sweep", and in "out" if the pile is swept. Null otherwise. */
  leads: PlayerId | null;
  /** Everybody at the table, by id. */
  players: Record<PlayerId, PlayerView>;
  /** Everything put down since the last sweep, oldest first. The last one is on top. */
  pile: Laid[];
  /** The top of the pile, in words as well. Null when it is empty and anything may be led. */
  top: TopView | null;
  /** The pile is finished: it goes away when this phase ends. */
  sweeping: boolean;
  /** Cards swept away in this hand, low to high. Everybody saw them. */
  gone: Card[];
  /** The swaps, in the phases "swap" and "swapped". The President's comes first. Empty otherwise. */
  swaps: SwapView[];
  /** Somebody has just gone out. Only in the phase "out". */
  moment: { id: PlayerId; out: number; title: Title } | null;
  /** The hand that has just been added up. Only in the phases "score" and "over". */
  summary: {
    /** "{p1} is President. {p4} gets the broom." */
    line: string;
    /** Best total first. */
    rows: SummaryRow[];
    /** How many cards the Sweeper was left with. */
    left: number;
    /** What the next hand begins with: who gives their best cards to whom. Null if that was the last one. */
    next: { from: PlayerId; to: PlayerId; count: number }[] | null;
  } | null;
  /** The score sheet: every finished hand of the match, oldest first. */
  sheet: HandRecord[];
  /** The running commentary, newest last. */
  news: News[];
  /** Only on the phone of somebody who is playing. */
  mine?: MyView;
}

/* ------------------------------------------------------------------ */
/* Moves                                                               */
/* ------------------------------------------------------------------ */

const NOT_YOURS = "You don't have those cards. Pick from your own hand.";

/** Why nobody can play or pass right now, or null if somebody can. */
function notNow(s: State, me: PlayerId): string | null {
  if (s.phase === "deal") return "The cards are still going round. One moment.";
  if (isSwapping(s)) return "The cards are being swapped first. One moment.";
  if (s.phase === "score" || s.phase === "over") return "This hand is over.";
  if (!s.hands[me].length) return "You are out already. Sit back and watch.";
  if (s.phase === "out") return "One moment. Somebody has just gone out.";
  if (s.phase !== "play") return "One moment, the table is being cleared.";
  return s.turn === me ? null : "It isn't your turn yet.";
}

function tryPlay(s: State, me: PlayerId, cards: Card[], table: Table): State | Refusal {
  const wait = notNow(s, me);
  if (wait) return refuse(wait);
  if (!holds(s.hands[me], cards)) return refuse(NOT_YOURS);
  if (!sameRank(cards)) return refuse("Cards you play together have to be the same rank, like two queens.");
  const top = game.topOf(s);
  if (top && cards.length !== top.length) {
    const lying = setName(rankOf(top[0]), top.length);
    return refuse(`To beat ${lying}, play ${top.length === 1 ? "just one card" : `${countWord(top.length)} cards of the same rank`}.`);
  }
  if (top && valueOf(cards[0]) <= valueOf(top[0])) return refuse(tooLow(cards, top));
  return game.playCards(s, cards, table);
}

function tryPass(s: State, me: PlayerId, table: Table): State | Refusal {
  const wait = notNow(s, me);
  if (wait) return refuse(wait);
  if (!s.pile.length) return refuse("You lead, so you can't pass. Play anything you like.");
  return game.pass(s, table);
}

function tryGive(s: State, me: PlayerId, cards: Card[], table: Table): State | Refusal {
  if (s.phase !== "swap") return refuse("There is nothing to swap right now.");
  const swap = s.swaps.find((x) => x.to === me);
  if (!swap) return refuse("Only the President and the Vice President choose cards to give back.");
  if (swap.back) return refuse("You have chosen already. One moment.");
  if (!holds(s.hands[me], cards)) return refuse(NOT_YOURS);
  if (cards.length !== swap.count) return refuse(swap.count === 1 ? "Pick just one card to give back." : "Pick two cards to give back.");
  return game.giveBack(s, me, cards, table);
}

/* ------------------------------------------------------------------ */
/* When time is up                                                     */
/* ------------------------------------------------------------------ */

/** The computer chooses for everybody who hasn't. */
function finishSwaps(s: State, table: Table): State {
  for (const { to, back } of [...s.swaps]) {
    if (back) continue;
    const move = chooseMove(viewFor(s, to), to, table.rng);
    if (move?.type === "give") game.giveBack(s, to, move.cards, table);
  }
  return s;
}

/** Whoever's turn it is gets the move the computer would have made in their seat. */
function moveAlong(s: State, table: Table): State {
  const move = chooseMove(viewFor(s, s.turn), s.turn, table.rng);
  return move?.type === "play" ? game.playCards(s, move.cards, table) : game.pass(s, table);
}

function results(s: State, seats: readonly Seat[]): Results | null {
  if (s.phase !== "over") return null;
  const places = placesBy(game.scoresOf(s));
  return { places, headline: `${winnersOf(places, seats)} ${wins(places)} with ${some(places[0].score!, "point")}` };
}

const cards = z.array(z.string().length(2)).min(1).max(4);

export default defineRules<State, Move, View>({
  moves: z.discriminatedUnion("type", [
    z.object({ type: z.literal("play"), cards }),
    z.object({ type: z.literal("pass") }),
    z.object({ type: z.literal("give"), cards }),
  ]),

  start: (table) => game.newMatch(idsOf(table), firstDealer(table), Number(table.options.hands), table),

  move(s, me, move, table) {
    if (move.type === "give") return tryGive(s, me, move.cards, table);
    return move.type === "pass" ? tryPass(s, me, table) : tryPlay(s, me, move.cards, table);
  },

  timeout(s, table) {
    switch (s.phase) {
      case "deal":
        return game.afterDeal(s, table);
      case "swap":
        return finishSwaps(s, table);
      case "swapped":
        return game.afterSwap(s, table);
      case "play":
        return moveAlong(s, table);
      case "out":
        return game.afterOut(s, table);
      case "sweep":
        return game.afterSweep(s, table);
      case "score":
        return game.nextHand(s, table);
      default:
        return s;
    }
  },

  view: (s, me) => viewFor(s, me),

  // Everybody who has to give cards back does so in the same step.
  step: (s) => `${s.phase}:${s.handNo}:${s.beat}`,

  // Nobody is kept waiting for a turn that plays itself.
  waiting(s) {
    if (s.phase === "swap") return s.swaps.filter((x) => !x.back).map((x) => x.to);
    return s.phase === "play" && !game.autoMove(s) ? [s.turn] : [];
  },

  scores: (s) => game.scoresOf(s),

  results,

  bot: (view, me, rng) => chooseMove(view, me, rng),
});
