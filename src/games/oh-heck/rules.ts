/** Oh Heck: say how many tricks you will take, then take exactly that many. */

import { z } from "zod";
import { bySuit, SUIT_NAMES, suitOf, type Card, type Suit } from "@/cards/cards";
import { ledSuit, winning, type Play } from "@/cards/tricks";
import { by, firstDealer, idsOf, placesBy, winnersOf, wins, type News } from "@/games/_shared/play";
import { defineRules, refuse, type PlayerId, type Refusal, type Results, type Seat, type Table } from "@/hub/contract";
import { chooseMove } from "./bot";
import * as game from "./engine";
import type { HandRecord, State, Trick } from "./engine";

export type { HandRecord, State, Trick } from "./engine";

export type Move = { type: "bid"; n: number } | { type: "play"; card: Card };

/** What everybody can see of one player. */
export interface PlayerView {
  /** How many cards they hold. */
  cards: number;
  /** What they said, or null if they have yet to speak. */
  bid: number | null;
  /** Tricks taken in this hand. */
  taken: number;
  /** Tricks still wanted: 0 is exactly right, below 0 is too many. Null before their bid. */
  needs: number | null;
  /**
   * How it is going for them. "open": wants more, and it can still be done.
   * "exact": has what they said, for now. "missed": can't come out right any
   * more, with too many tricks or too few left. Null before their bid.
   */
  mark: "open" | "exact" | "missed" | null;
  /** Points from the finished hands. */
  score: number;
  /** Place in the match so far, 1 for the lead. Equal scores share one. */
  place: number;
}

/**
 * What only the owner of a hand is told. While `forced` is true, `bids` or
 * `legal` holds the one thing that is about to happen by itself.
 */
export interface MyView {
  /** My cards, trumps first, then by suit from high to low. */
  hand: Card[];
  /** The numbers I may say now. Null when it isn't my turn to bid. */
  bids: number[] | null;
  /** The cards I may play now. Null when it isn't my turn to play. */
  legal: Card[] | null;
  /** Why the rest of my hand is dimmed: "You have to follow hearts." Null if nothing is. */
  why: string | null;
}

/** One line of the summary after a hand. */
export interface SummaryRow {
  id: PlayerId;
  bid: number;
  taken: number;
  /** Took exactly what they said. */
  right: boolean;
  /** For this hand. */
  points: number;
  /** For the match, this hand included. */
  total: number;
  /** Place in the match, this hand included. */
  place: number;
}

export interface View {
  /**
   * "deal": cards go round and trumps are turned up. "bid" and "play": it is
   * `turn`'s turn. "ready": everybody has bid, and there is a moment to look at
   * that. "trick": a finished trick is lying there. "score": the hand is added
   * up. "over": the match is finished.
   */
  phase: State["phase"];
  /** The hand being played, from 1. */
  handNo: number;
  /** Cards each, for every hand of the match: [7, 6, 5, 4, 3, 2, 1]. */
  sizes: number[];
  /** Cards each in this hand, and so the number of tricks to win. */
  size: number;
  dealer: PlayerId;
  /** The card that was turned up. It stays on the table, and nobody can play it. */
  upcard: Card;
  /** Its suit, which beats all the others. */
  trumps: Suit;
  /** Whose turn it is to bid or to play. Null in the other phases. */
  turn: PlayerId | null;
  /** There is nothing to decide, so the move plays itself after a moment: the last card, or a dealer with one number left. */
  forced: boolean;
  /** One line about what is going on, written to whoever is looking. Ids in braces are names, as in the news. */
  prompt: string;
  /** Everybody at the table, by id. */
  players: Record<PlayerId, PlayerView>;
  /** Tricks asked for so far, by everybody who has bid. */
  wanted: number;
  /**
   * Once everybody has bid: how many more tricks are wanted than there are.
   * Above 0 they will be fought over, below 0 nobody wants the last ones. It is
   * never 0. Null while the bidding is going on.
   */
  surplus: number | null;
  /** The number the dealer can't say, and why. Null until everybody else has bid, and when any number will do. */
  forbidden: { bid: number; why: string } | null;
  /** The cards on the table, in the order they were played. */
  trick: Play[];
  /** Whose card is winning the trick on the table; once the trick is finished, who took it. */
  winner: PlayerId | null;
  /** The tricks that were swept up in this hand, oldest first. Everybody saw them. */
  tricks: Trick[];
  /** The score sheet: every finished hand of the match, oldest first. */
  sheet: HandRecord[];
  /** The hand that has just been added up. Only in the phases "score" and "over". */
  summary: {
    /** "Only {p2} got it right, for 13 points." */
    line: string;
    /** Best total first. */
    rows: SummaryRow[];
    /** Cards each in the next hand, or null if that was the last one. */
    next: number | null;
  } | null;
  /** The running commentary, newest last. */
  news: News[];
  /** Only on the phone of somebody who is playing. */
  mine?: MyView;
}

/* ------------------------------------------------------------------ */
/* What a screen sees                                                  */
/* ------------------------------------------------------------------ */

function markOf(needs: number, tricksLeft: number): PlayerView["mark"] {
  if (needs === 0) return "exact";
  return needs < 0 || needs > tricksLeft ? "missed" : "open";
}

function playersOf(s: State): View["players"] {
  const places = placesBy(game.scoresOf(s));
  const left = game.tricksLeft(s);
  return Object.fromEntries(
    s.order.map((id) => {
      const { score, place } = places.find((p) => p.id === id)!;
      const bid = s.bids[id] ?? null;
      const taken = s.taken[id];
      const needs = bid === null ? null : bid - taken;
      const mark = needs === null ? null : markOf(needs, left);
      return [id, { cards: s.hands[id].length, bid, taken, needs, mark, score: score!, place }];
    }),
  );
}

function forbiddenOf(s: State): View["forbidden"] {
  const n = s.phase === "bid" ? game.forbiddenBid(s) : null;
  return n === null ? null : { bid: n, why: whyForbidden(s, n) };
}

const whyForbidden = (s: State, n: number): string => `${n} would make the bids add up to exactly ${game.sizeOf(s)}.`;

function summaryOf(s: State): View["summary"] {
  const hand = s.sheet.at(-1);
  if (!hand || (s.phase !== "score" && s.phase !== "over")) return null;
  const right = game.rightIn(hand);
  const rows = placesBy(game.scoresOf(s)).map(({ id, score, place }) => ({
    id,
    bid: hand.bids[id],
    taken: hand.taken[id],
    right: right.includes(id),
    points: hand.points[id],
    total: score!,
    place,
  }));
  return { line: game.scoreLine(hand), rows, next: s.sizes[s.handNo] ?? null };
}

function promptFor(s: State, me: PlayerId | null): string {
  const who = by(s.turn);
  const mine = s.turn === me;
  const forced = game.isForced(s);
  switch (s.phase) {
    case "deal":
      return s.dealer === me ? "You are dealing." : `${by(s.dealer)} is dealing.`;
    case "bid":
      if (forced) return mine ? "Only one number is left for you." : `Only one number is left for ${who}.`;
      return mine ? "How many tricks will you win?" : `${who} is bidding.`;
    case "ready":
      return mine ? "You lead the first trick." : `${who} leads the first trick.`;
    case "play":
      if (forced) return mine ? `Your ${game.sizeOf(s) === 1 ? "only" : "last"} card plays itself.` : `${who} has one card left.`;
      return mine ? playPrompt(s) : s.trick.length ? `${who} is next.` : `${who} leads.`;
    case "trick":
      return mine ? "The trick is yours." : `${who} takes the trick.`;
    default:
      return game.scoreLine(s.sheet.at(-1)!);
  }
}

/** For the player whose turn it is. */
function playPrompt(s: State): string {
  const led = ledSuit(s.trick);
  if (!led) return "You lead. Play any card.";
  const suit = SUIT_NAMES[led];
  return s.hands[s.turn].some((c) => suitOf(c) === led) ? `Follow ${suit}.` : `You have no ${suit}, so play any card.`;
}

function mineOf(s: State, me: PlayerId): MyView {
  const hand = bySuit(s.hands[me], game.trumpsOf(s));
  const playing = s.phase === "play" && s.turn === me;
  const open = playing ? game.openCards(s) : [];
  return {
    hand,
    bids: s.phase === "bid" && s.turn === me ? game.openBids(s) : null,
    legal: playing ? hand.filter((c) => open.includes(c)) : null,
    why: playing && open.length < hand.length ? mustFollow(s) : null,
  };
}

const mustFollow = (s: State): string => `You have to follow ${SUIT_NAMES[ledSuit(s.trick)!]}.`;

function viewFor(s: State, me: PlayerId | null): View {
  const asking = s.phase === "bid" || s.phase === "play";
  const allBid = Object.keys(s.bids).length === s.order.length;
  return {
    phase: s.phase,
    handNo: s.handNo,
    sizes: s.sizes,
    size: game.sizeOf(s),
    dealer: s.dealer,
    upcard: s.upcard,
    trumps: game.trumpsOf(s),
    turn: asking ? s.turn : null,
    forced: game.isForced(s),
    prompt: promptFor(s, me),
    players: playersOf(s),
    wanted: game.wantedOf(s),
    surplus: allBid ? game.wantedOf(s) - game.sizeOf(s) : null,
    forbidden: forbiddenOf(s),
    trick: s.trick,
    winner: winning(s.trick, { trumps: game.trumpsOf(s) })?.seat ?? null,
    tricks: s.tricks,
    sheet: s.sheet,
    summary: summaryOf(s),
    news: s.news,
    ...(me && s.hands[me] ? { mine: mineOf(s, me) } : {}),
  };
}

/* ------------------------------------------------------------------ */
/* Moves                                                               */
/* ------------------------------------------------------------------ */

function tryBid(s: State, me: PlayerId, n: number, table: Table): State | Refusal {
  if (s.phase === "deal") return refuse("The cards are still going round. One moment.");
  if (s.phase !== "bid") return refuse("The bidding is over for this hand.");
  if (s.turn !== me) return refuse("It isn't your turn to bid yet.");
  const size = game.sizeOf(s);
  if (n > size) return refuse(size === 1 ? "There is only one trick. Say 0 or 1." : `There are only ${size} tricks. Say a number from 0 to ${size}.`);
  if (!game.openBids(s).includes(n)) return refuse(`${whyForbidden(s, n)} Say another number.`);
  return game.bid(s, n, table);
}

function tryPlay(s: State, me: PlayerId, card: Card, table: Table): State | Refusal {
  if (s.phase === "deal" || s.phase === "bid") return refuse("Everybody has to bid before the first card is played.");
  if (s.phase === "ready") return refuse("Everybody has just bid. One moment.");
  if (s.phase !== "play") return refuse(s.phase === "trick" ? "Wait for the next trick." : "Wait for the next hand.");
  if (s.turn !== me) return refuse("It isn't your turn to play yet.");
  if (!s.hands[me].includes(card)) return refuse("You don't have that card. Pick one from your hand.");
  if (!game.openCards(s).includes(card)) return refuse(mustFollow(s));
  return game.playCard(s, card, table);
}

/** Time is up for whoever's turn it is: the computer plays what it would have played in their seat. */
function moveAlong(s: State, table: Table): State {
  if (game.isForced(s)) return s.phase === "bid" ? game.bid(s, game.openBids(s)[0], table) : game.playCard(s, s.hands[s.turn][0], table);
  const move = chooseMove(viewFor(s, s.turn), s.turn)!;
  return move.type === "bid" ? game.bid(s, move.n, table) : game.playCard(s, move.card, table);
}

function results(s: State, seats: readonly Seat[]): Results | null {
  if (s.phase !== "over") return null;
  const places = placesBy(game.scoresOf(s));
  const best = places[0].score!;
  const headline = best === 0 ? "Not one right bid in the whole match. Oh heck." : `${winnersOf(places, seats)} ${wins(places)} with ${best}`;
  return { places, headline };
}

export default defineRules<State, Move, View>({
  moves: z.discriminatedUnion("type", [
    z.object({ type: z.literal("bid"), n: z.number().int().min(0).max(7) }),
    z.object({ type: z.literal("play"), card: z.string().length(2) }),
  ]),

  start: (table) => game.newMatch(idsOf(table), firstDealer(table), table.options.length, table),

  move: (s, me, move, table) => (move.type === "bid" ? tryBid(s, me, move.n, table) : tryPlay(s, me, move.card, table)),

  timeout(s, table) {
    switch (s.phase) {
      case "deal":
        return game.openBidding(s, table);
      case "bid":
      case "play":
        return moveAlong(s, table);
      case "ready":
        return game.openPlay(s, table);
      case "trick":
        return game.sweep(s, table);
      case "score":
        return game.nextHand(s, table);
      default:
        return s;
    }
  },

  view: (s, me) => viewFor(s, me),

  step: (s) => `${s.phase}:${s.handNo}:${s.beat}`,

  // Nobody is kept waiting for a move that plays itself.
  waiting: (s) => ((s.phase === "bid" || s.phase === "play") && !game.isForced(s) ? [s.turn] : []),

  scores: game.scoresOf,

  results,

  bot: (view, me) => chooseMove(view, me),
});
