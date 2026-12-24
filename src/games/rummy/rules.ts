/** Rummy: sets, runs, and getting rid of your hand first. The rules as played here are in docs/TABLES.md. */

import { z } from "zod";
import type { Card } from "@/cards/cards";
import { by, firstDealer, idsOf, placesBy, some, tell, winnersOf, wins, type News, type Talk } from "@/games/_shared/play";
import { defineRules, isRefusal, type PlayerId, type Results, type Table } from "@/hub/contract";
import { bot } from "./bot";
import { act, count, deal, inTurn, nextHand, startTurn } from "./engine";
import type { Group } from "./melds";
import { view } from "./view";

/* ------------------------------------------------------------------ */
/* What is kept                                                        */
/* ------------------------------------------------------------------ */

/** A set or a run on the table. It belongs to whoever laid it, but anybody may add to it. */
export interface Meld extends Group {
  /** What add() calls it: "m2.3" is the third of the second hand. */
  id: string;
  /** Who laid it down. */
  owner: PlayerId;
}

/** The last thing that moved, so that the screens can show it moving. */
export type Happened =
  | { type: "deal" }
  /** `card` only when it came from the discards: nobody else knows what came off the stock. */
  | { type: "draw"; who: PlayerId; from: "stock" | "pile"; card?: Card }
  | { type: "meld"; who: PlayerId; meld: string; cards: Card[] }
  | { type: "add"; who: PlayerId; meld: string; card: Card }
  | { type: "discard"; who: PlayerId; card: Card };

/** The reckoning at the end of a hand. */
export interface Summary {
  /** Somebody went out, or the stock ran out for the second time. */
  how: "out" | "stock";
  /** Who takes the points. More than one only if the stock ran out and the lowest hands were equal. */
  winners: PlayerId[];
  /** Went out all in one turn, so the points count twice. Already included in `won`. */
  double: boolean;
  /**
   * Everybody, in seat order: the cards they were left with, what those count,
   * what they give the winner for them (twice as much for a double, only the
   * difference if the stock ran out), what they won, and their score now.
   */
  rows: { id: PlayerId; cards: Card[]; points: number; gives: number; won: number; score: number }[];
  /** That was the last hand of the match. */
  last: boolean;
}

export interface State extends Talk {
  /**
   * deal: the cards have been dealt. draw, lay: the two halves of a turn.
   * stop: the hand has just ended. count: the reckoning. over: the match is done.
   */
  phase: "deal" | "draw" | "lay" | "stop" | "count" | "over";
  order: PlayerId[];
  /** Which hand of the match, from 1. */
  hand: number;
  dealer: PlayerId;
  /** Whose turn it is. Stays with whoever was last when the hand ends. */
  turn: PlayerId;
  /** Counts everything that happens, so that no moment has the same label as another. */
  beat: number;
  hands: Record<PlayerId, Card[]>;
  /** Top card last. */
  stock: Card[];
  /** The discards, top card last. */
  pile: Card[];
  melds: Meld[];
  /** The stock has been made from the discards once already. */
  remade: boolean;
  /** What was drawn this turn. */
  drawn: { card: Card; from: "stock" | "pile" } | null;
  /** Who had put something on the table in an earlier turn of theirs. */
  down: PlayerId[];
  /** Whoever's turn it is has put something on the table this turn. */
  laid: boolean;
  last: Happened;
  scores: Record<PlayerId, number>;
  /** 1 means a single hand. */
  target: number;
  summary: Summary | null;
}

export type Move =
  | { type: "draw"; from: "stock" | "pile" }
  | { type: "meld"; cards: Card[] }
  /** Which end of a run needn't be said: with the ace low, a card only ever fits one. */
  | { type: "add"; card: Card; meld: string }
  | { type: "discard"; card: Card };

/* ------------------------------------------------------------------ */
/* What a screen sees                                                  */
/* ------------------------------------------------------------------ */

/** Text in a view may hold ids in braces, "{p2}", which the screens turn into names (see News). */
export interface View {
  phase: State["phase"];
  /** Which hand of the match this is, from 1. */
  hand: number;
  /** The score that ends the match, or null if it is a single hand. */
  target: number | null;
  /** What the table is waiting for, in one line: "It's {p2}'s turn to draw a card". */
  prompt: string;
  /** The last few things that happened, oldest first. */
  news: News[];
  /** The last thing that moved, for the animation. A card off the stock isn't named. */
  last: Happened;
  dealer: PlayerId;
  /** Whose turn it is. Null while nobody can do anything. */
  turn: PlayerId | null;
  /** Whose turn comes after that. */
  next: PlayerId | null;
  /** Everybody, in seat order. */
  seats: SeatInfo[];
  /** How many cards are in the stock. */
  stock: number;
  /** The stock has been remade once, so the hand ends when it runs out again. */
  lastStock: boolean;
  /** The discards: the top card, which anyone may take on their turn, and how many there are. */
  pile: { top: Card | null; count: number };
  /** Everything on the table, oldest first. */
  melds: MeldInfo[];
  /** The reckoning. Only during count and over; everybody's cards are face up by then. */
  summary: Summary | null;
  /** Only on the phone of somebody at the table. */
  mine?: Mine;
}

export interface SeatInfo {
  id: PlayerId;
  /** How many cards they hold. */
  cards: number;
  /** Points in the match so far. */
  score: number;
  /** They put something on the table in an earlier turn, so going out won't count double for them. */
  down: boolean;
}

export interface MeldInfo extends Meld {
  /** "three sevens", "hearts from five to eight" */
  name: string;
  /** The cards that can still be added, whoever holds them. Empty once it is complete. */
  fits: Card[];
}

export interface Mine {
  /** What I have to do now: draw a card; lay down, add or throw away; or wait. */
  doing: "draw" | "lay" | "wait";
  /** The same in one line. */
  prompt: string;
  /** My cards by suit, low to high with the ace first. */
  hand: Card[];
  /** The same cards by rank, for people who collect sets. */
  byRank: Card[];
  /** What my cards count against me if somebody else goes out now. */
  points: number;
  /** The card I drew this turn, so that the eye finds it. */
  drawn: Card | null;
  /** If I took the top discard I could use it at once, and this says for what. Null if it is no use, or while I'm not drawing. */
  pileHelps: string | null;
  /**
   * Every group of cards in my hand that is a set or a run, so a pick of cards
   * can be laid down exactly if it is one of these. Also filled in while I
   * wait. Those with `button` deserve one of their own; the best come first.
   */
  melds: { cards: Card[]; kind: Group["kind"]; name: string; button: boolean }[];
  /**
   * Every card of mine that goes on something on the table right now, and
   * where, the best place first. Also filled in while I wait. Without `button`
   * it is allowed, but the card is worth more in a set or run of my own.
   */
  adds: { card: Card; meld: string; name: string; button: boolean }[];
  /** The cards I can throw away now. Empty while I can't. */
  discards: Card[];
  /** The one card in my hand that I can't throw away this turn, because I just took it from the discards. */
  locked: Card | null;
  /** Why not, for whoever taps it. */
  lockedWhy: string | null;
  /** I can get rid of every card in this turn. Only while doing is "lay". */
  canGoOut: boolean;
  /** Going out in one turn would count double, because I haven't put anything down before it. */
  double: boolean;
}

/* ------------------------------------------------------------------ */
/* The contract                                                        */
/* ------------------------------------------------------------------ */

/** Somebody took too long. The rest of their turn is played, or a table with a clock would wait for it twice. */
function finishTurn(s: State, table: Table): State {
  const late = s.turn;
  tell(s, `Time moves on, so ${by(late)}'s turn is played for them.`, { who: late });
  while (inTurn(s) && s.turn === late) {
    const move = bot(view(s, late), late);
    if (!move || isRefusal(act(s, late, move, table))) break;
  }
  return s;
}

/** Time is up, or the host pressed Skip: play for whoever is late, or turn to the next page. */
function moveOn(s: State, table: Table): State {
  s.beat++;
  if (inTurn(s)) return finishTurn(s, table);
  if (s.phase === "deal") return startTurn(s, table);
  if (s.phase === "stop") return count(s, table);
  if (s.phase === "count" && !s.summary!.last) return nextHand(s, table);
  s.phase = "over";
  return s;
}

function results(s: State, seats: Table["seats"]): Results | null {
  if (s.phase !== "over") return null;
  const places = placesBy(s.scores);
  return { places, headline: `${winnersOf(places, seats)} ${wins(places)} with ${some(places[0].score ?? 0, "point")}` };
}

const card = z.string().max(3);

export default defineRules<State, Move, View>({
  moves: z.discriminatedUnion("type", [
    z.object({ type: z.literal("draw"), from: z.enum(["stock", "pile"]) }),
    z.object({ type: z.literal("meld"), cards: z.array(card).max(13) }),
    z.object({ type: z.literal("add"), card, meld: z.string().max(12) }),
    z.object({ type: z.literal("discard"), card }),
  ]),

  start(table) {
    const order = idsOf(table);
    const dealer = firstDealer(table);
    const state: State = {
      phase: "deal",
      order,
      hand: 1,
      dealer,
      turn: dealer,
      beat: 0,
      hands: {},
      stock: [],
      pile: [],
      melds: [],
      remade: false,
      drawn: null,
      down: [],
      laid: false,
      last: { type: "deal" },
      scores: Object.fromEntries(order.map((id) => [id, 0])),
      target: Number(table.options.target ?? 100),
      summary: null,
      news: [],
    };
    return deal(state, table);
  },

  move: act,

  timeout: moveOn,

  view: (s, me) => view(s, me),

  scores: (s) => s.scores,

  step: (s) => `${s.phase}:${s.hand}:${s.beat}`,

  waiting: (s) => (inTurn(s) ? [s.turn] : []),

  results,

  bot: (v, me) => bot(v, me),
});
