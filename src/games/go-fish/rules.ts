/** Go Fish: ask for what you hold, go fishing if they have none, and collect fours. */

import { z } from "zod";
import { byRank, cardName, RANKS, type Card, type Rank } from "@/cards/cards";
import { fromSeat } from "@/cards/tricks";
import { by, firstDealer, idsOf, placesBy, winnersOf, wins, type News } from "@/games/_shared/play";
import { defineRules, refuse, type PlayerId, type Refusal, type Results, type Seat, type Table } from "@/hub/contract";
import { chooseMove } from "./bot";
import * as game from "./engine";
import type { Asked, Book, State } from "./engine";
import { countOf, manyOf, oneOf, questionFor, replyFor } from "./words";

export type { Asked, Book, State } from "./engine";

export type Move = { type: "ask"; target: PlayerId; rank: Rank };

/* ------------------------------------------------------------------ */
/* What the screens get                                                */
/* ------------------------------------------------------------------ */

/** What everybody can see of one player. */
export interface PlayerView {
  /** How many cards they hold. */
  cards: number;
  /** The ranks they have laid down, oldest first. One book each. */
  books: Rank[];
  /** By books, 1 for the lead. Equal numbers share a place, so everybody is first at the start. */
  place: number;
  /** No cards left and an empty pond: they can't ask or be asked any more, and only their books still count. */
  out: boolean;
}

/** The question the table is looking at, ready to be acted out. */
export interface RequestView extends Asked {
  /** "Got any sevens?" */
  question: string;
  /** "Go fish!", or "Two. Here you go." Null while the question hangs in the air. */
  reply: string | null;
  /**
   * The asker got what they wanted, from `target` or from the pond. They go
   * again, unless that leaves them without cards and the pond is empty: wait
   * for `streak` in the next "turn" before saying so. Null while the question
   * hangs in the air.
   */
  worked: boolean | null;
  /**
   * Cards that lie face up for everybody: the ones handed over from `target`
   * to `asker`, or the fish that was shown because it matched. Empty otherwise,
   * so a card fished in secret is never in here.
   */
  cards: Card[];
}

/** A rank I hold, and so may ask for. */
export interface RankChoice {
  rank: Rank;
  /** "sevens" */
  name: string;
  /** "Got any sevens?" */
  question: string;
  /** My cards of this rank: one to three, or all four in the moment before they are laid down. */
  cards: Card[];
}

/** Somebody I might ask. */
export interface TargetChoice {
  id: PlayerId;
  /** How many cards they hold. */
  cards: number;
  /** I may ask them. */
  ok: boolean;
  /** Why not: "{p3} has no cards left. Ask somebody else." Null if I may. */
  why: string | null;
}

/** What only the owner of a hand is told. */
export interface MyView {
  /** My cards, low to high, matching ranks together. */
  hand: Card[];
  /** I may ask now. False while a forced question is about to ask itself. */
  turn: boolean;
  /** Why I can't ask now: "It's {p2}'s turn." Null when I can. */
  why: string | null;
  /** The same hand by rank, low to high: everything I may ask for when it is my turn. */
  ranks: RankChoice[];
  /** Everybody else, starting on my left. */
  targets: TargetChoice[];
  /** Cards that came into my hand since the last question was put, to be pointed out: handed over, or fished. */
  fresh: Card[];
  /** While I am being asked: the cards I am about to hand over, or [] if they will have to go fishing. Null at any other time. */
  giving: Card[] | null;
}

/** One line of the count at the end. */
export interface SummaryRow {
  id: PlayerId;
  /** Equal numbers of books share a place. */
  place: number;
  /** The ranks they collected, oldest first. */
  books: Rank[];
  /** Questions they asked. */
  asked: number;
  /** Cards they talked out of other people. */
  won: number;
  /** Cards other people talked out of them. */
  lost: number;
  /** Times they fished up just what they had asked for. */
  lucky: number;
}

/** Texts may name players by id in braces, "{p2}", exactly like the news. */
export interface View {
  /**
   * "deal": the cards go round. "turn": `turn` is choosing what to ask.
   * "asked": the question hangs in the air. "answered": cards are handed over,
   * or the asker goes fishing. "book": `laid` goes on the table. "over": all
   * thirteen books are made. "count": the same, but the phones are on their own
   * and show it first.
   */
  phase: State["phase"];
  /**
   * Whose turn it is, from choosing until their question is dealt with. While
   * books straight from the deal are laid down: who begins. Null during "deal",
   * "count" and "over".
   */
  turn: PlayerId | null;
  /** How many questions in a row have worked in this turn. Above 0 they are going again. */
  streak: number;
  /** There is only one question to ask, so it asks itself after a moment. */
  forced: boolean;
  /** One line about what is going on, written to whoever is looking. */
  prompt: string;
  /** A speech bubble: the question while it is asked, the reply while it is answered. Null at other times. */
  says: { id: PlayerId; text: string } | null;
  /** Everybody at the table, by id. */
  players: Record<PlayerId, PlayerView>;
  /** Cards left in the pond. */
  pond: number;
  /** Books still to be made, of thirteen. */
  booksLeft: number;
  /** The question being dealt with. While the next one is being thought up, still the last one. Null before the first. */
  request: RequestView | null;
  /** The books going down at this moment. Only in the phase "book", and then nearly always one. */
  laid: Book[];
  /** Every question that has been answered, oldest first: what somebody with a very good memory would know. */
  history: Asked[];
  /** The count at the end. Only when it is over. */
  summary: {
    /** "{p2} wins with five books." */
    line: string;
    /** Most books first. */
    rows: SummaryRow[];
  } | null;
  /** The running commentary, newest last. */
  news: News[];
  /** Only on the phone of somebody who is playing. */
  mine?: MyView;
}

/* ------------------------------------------------------------------ */
/* What a screen sees                                                  */
/* ------------------------------------------------------------------ */

const booksOf = (s: State): Record<PlayerId, number> => Object.fromEntries(s.order.map((id) => [id, s.books[id].length]));

const noCards = (name: string): string => `${name} has no cards left. Ask somebody else.`;

function playersOf(s: State): View["players"] {
  const places = placesBy(booksOf(s));
  return Object.fromEntries(
    s.order.map((id) => [id, { cards: s.hands[id].length, books: s.books[id], place: places.find((p) => p.id === id)!.place, out: game.isOut(s, id) }]),
  );
}

function requestOf(s: State): RequestView | null {
  const q = game.lastQuestion(s);
  if (!q) return null;
  return {
    ...q,
    question: questionFor(q.rank),
    reply: q.got === null ? null : replyFor(q.got),
    worked: q.got === null ? null : game.worked(q),
    cards: s.shown,
  };
}

function saysOf(s: State): View["says"] {
  const q = game.lastQuestion(s);
  if (s.phase === "asked") return { id: q!.asker, text: questionFor(q!.rank) };
  return s.phase === "answered" ? { id: q!.target, text: replyFor(q!.got!) } : null;
}

/** All thirteen books are made. */
const isCounted = (s: State): boolean => s.phase === "count" || s.phase === "over";

function summaryOf(s: State): View["summary"] {
  if (!isCounted(s)) return null;
  const places = placesBy(booksOf(s));
  const sum = (list: Asked[], of: (q: Asked) => number) => list.reduce((total, q) => total + of(q), 0);
  const rows = places.map(({ id, place }) => {
    const asked = s.questions.filter((q) => q.asker === id);
    return {
      id,
      place,
      books: s.books[id],
      asked: asked.length,
      won: sum(asked, (q) => q.got ?? 0),
      lost: sum(s.questions.filter((q) => q.target === id), (q) => q.got ?? 0),
      lucky: asked.filter((q) => q.drew === "match").length,
    };
  });
  const winners = rows.filter((r) => r.place === 1).map((r) => by(r.id));
  const names = winners.length === 1 ? winners[0] : `${winners.slice(0, -1).join(", ")} and ${winners.at(-1)}`;
  return { line: `${names} ${wins(places)} with ${rows[0].books.length} books${winners.length > 1 ? " each" : ""}.`, rows };
}

function mineOf(s: State, me: PlayerId): MyView {
  const hand = byRank(s.hands[me]);
  const q = game.lastQuestion(s);
  const turn = s.phase === "turn" && s.turn === me && !game.isForced(s);
  return {
    hand,
    turn,
    why: turn ? null : whyNotNow(s, me, by(s.turn)),
    ranks: game.ranksIn(hand).map((rank) => ({ rank, name: manyOf(rank), question: questionFor(rank), cards: game.cardsOf(hand, rank) })),
    targets: fromSeat(s.order, me)
      .slice(1)
      .map((id) => {
        const cards = s.hands[id].length;
        return { id, cards, ok: cards > 0, why: cards ? null : noCards(by(id)) };
      }),
    fresh: hand.filter((c) => s.fresh[me]?.includes(c)),
    giving: s.phase === "asked" && q!.target === me ? game.cardsOf(hand, q!.rank) : null,
  };
}

/** Why somebody can't ask at this moment. `name` is whose turn it is. */
function whyNotNow(s: State, me: PlayerId, name: string): string {
  if (!isCounted(s) && game.isOut(s, me)) return "You have no cards left, and neither has the pond. Put your feet up and see who gets the most books.";
  switch (s.phase) {
    case "deal":
      return "The cards are still going round. One moment.";
    case "book":
      return "Four of a kind go on the table. One moment.";
    case "turn":
      return s.turn === me ? "There is only one thing to ask, so this one asks itself." : `It's ${name}'s turn. Listen to who asks for what.`;
    case "count":
    case "over":
      return "All the books are made. The game is over.";
    default:
      return "One question at a time. Watch what happens to this one.";
  }
}

function promptFor(s: State, me: PlayerId | null): string {
  const mine = s.turn === me;
  const who = by(s.turn);
  const q = game.lastQuestion(s);
  switch (s.phase) {
    case "deal":
      return "The cards are going round.";
    case "turn":
      if (game.isForced(s)) return mine ? "One card and one person to ask, so this one asks itself." : `${who} has only one thing to ask.`;
      if (s.streak) return mine ? "That worked, so you go again." : `That worked, so ${who} goes again.`;
      return mine ? "Your turn. Pick a card, then who to ask." : `${who} is choosing who to ask.`;
    case "asked":
      return askedPrompt(s, q!, me);
    case "answered":
      return q!.got ? handedPrompt(q!, me) : fishedPrompt(s, q!, me);
    case "book":
      return s.laid.map((b) => `${b.who === me ? "You have" : `${by(b.who)} has`} all four ${manyOf(b.rank)}.`).join(" ");
    case "count":
    case "over":
      return summaryOf(s)!.line;
  }
}

function askedPrompt(s: State, q: Asked, me: PlayerId | null): string {
  if (q.asker === me) return `You ask ${by(q.target)} for ${manyOf(q.rank)}.`;
  if (q.target !== me) return `${by(q.asker)} asks ${by(q.target)} for ${manyOf(q.rank)}.`;
  const have = game.cardsOf(s.hands[me], q.rank).length;
  return `${by(q.asker)} wants ${manyOf(q.rank)}. ${have ? `You have ${countOf(have, q.rank)}, so over ${have === 1 ? "it goes" : "they go"}.` : "You have none. Go fish!"}`;
}

function handedPrompt(q: Asked, me: PlayerId | null): string {
  const cards = countOf(q.got!, q.rank);
  if (q.asker === me) return `${by(q.target)} gives you ${cards}.`;
  return q.target === me ? `You give ${by(q.asker)} ${cards}.` : `${by(q.target)} gives ${by(q.asker)} ${cards}.`;
}

function fishedPrompt(s: State, q: Asked, me: PlayerId | null): string {
  const mine = q.asker === me;
  if (q.drew === "none") return "Go fish! But the pond is empty.";
  if (q.drew === "match") return `${mine ? "You fish" : `${by(q.asker)} fishes`} up ${oneOf(q.rank)}. Just what ${mine ? "you" : "they"} asked for.`;
  // Which card it was is for the asker's own phone.
  return mine ? `Go fish! You pull out the ${cardName(s.fresh[me!][0])}.` : `Go fish! ${by(q.asker)} takes a card from the pond.`;
}

function viewFor(s: State, me: PlayerId | null): View {
  return {
    phase: s.phase,
    turn: s.phase === "deal" || isCounted(s) ? null : s.turn,
    streak: s.streak,
    forced: game.isForced(s),
    prompt: promptFor(s, me),
    says: saysOf(s),
    players: playersOf(s),
    pond: s.pond.length,
    booksLeft: game.booksLeft(s),
    request: requestOf(s),
    laid: s.laid,
    history: s.questions.filter((q) => q.got !== null),
    summary: summaryOf(s),
    news: s.news,
    ...(me && s.hands[me] ? { mine: mineOf(s, me) } : {}),
  };
}

/* ------------------------------------------------------------------ */
/* Moves                                                               */
/* ------------------------------------------------------------------ */

function tryAsk(s: State, me: PlayerId, move: Move, table: Table): State | Refusal {
  const nameOf = (id: PlayerId) => table.seats.find((x) => x.id === id)?.name ?? "Someone";
  if (s.phase !== "turn" || s.turn !== me) return refuse(whyNotNow(s, me, nameOf(s.turn)));
  if (move.target === me) return refuse("You can't ask yourself. Pick somebody else.");
  if (!s.order.includes(move.target)) return refuse("Pick somebody at the table.");
  if (!game.cardsOf(s.hands[me], move.rank).length) return refuse(`You have no ${manyOf(move.rank)}. Ask for something you do have.`);
  if (!s.hands[move.target].length) return refuse(noCards(nameOf(move.target)));
  return game.ask(s, move.target, move.rank, table);
}

/** Time is up for whoever's turn it is, or there was nothing to choose: ask what the computer would in their seat. */
function moveAlong(s: State, table: Table): State {
  if (game.isForced(s)) return game.ask(s, game.askable(s, s.turn)[0], game.ranksIn(s.hands[s.turn])[0], table);
  const move = chooseMove(viewFor(s, s.turn), s.turn, table.rng)!;
  return game.ask(s, move.target, move.rank, table, true);
}

function results(s: State, seats: readonly Seat[]): Results | null {
  if (s.phase !== "over") return null;
  const places = placesBy(booksOf(s));
  const several = places.filter((p) => p.place === 1).length > 1;
  return { places, headline: `${winnersOf(places, seats)} ${wins(places)} with ${places[0].score} books${several ? " each" : ""}` };
}

export default defineRules<State, Move, View>({
  moves: z.object({ type: z.literal("ask"), target: z.string().max(20), rank: z.enum(RANKS) }),

  start: (table) => game.newGame(idsOf(table), firstDealer(table), table),

  move: (s, me, move, table) => tryAsk(s, me, move, table),

  timeout(s, table) {
    switch (s.phase) {
      case "deal":
      case "answered":
        return game.layBooks(s, table);
      case "turn":
        return moveAlong(s, table);
      case "asked":
        return game.answer(s, table);
      case "book":
        return game.openTurn(s, table);
      case "count":
        return game.close(s);
      case "over":
        return s;
    }
  },

  view: (s, me) => viewFor(s, me),

  step: (s) => `${s.phase}:${s.beat}`,

  // Nobody is kept waiting for a question that asks itself.
  waiting: (s) => (s.phase === "turn" && !game.isForced(s) ? [s.turn] : []),

  scores: booksOf,

  results,

  bot: (view, me, rng) => chooseMove(view, me, rng),
});
