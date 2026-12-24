/** Cheat: who may do what, and what each screen may see. The table itself is in engine.ts, the computer players are in bot.ts. */

import { z } from "zod";
import { byRank, holds, lowValue, rankName, rankOf, type Card, type Rank } from "@/cards/cards";
import { nextSeat } from "@/cards/tricks";
import { by, cap, placesBy, winnersOf, wins, type News } from "@/games/_shared/play";
import { defineRules, refuse, type PlayerId, type Results, type Seat, type Table } from "@/hub/contract";
import { believes, chooseCards } from "./bot";
import {
  aRank,
  beaten,
  bestLiar,
  call,
  CALLED,
  claimWords,
  closeWindow,
  endingWords,
  inWords,
  isHonest,
  letItGo,
  mostOf,
  newMatch,
  nextHand,
  noteComputers,
  pileSize,
  pileWords,
  putDown,
  rankAt,
  rankWord,
  takePile,
  takerOf,
  type Deeds,
  type Put,
  type State,
} from "./engine";

export type { State } from "./engine";

export type Move =
  /** Put these down and say they are the rank of the turn. The rank is not part of the move: nobody gets to choose it. */
  | { type: "play"; cards: Card[] }
  /** "Cheat!" */
  | { type: "call" }
  /** Let it go. */
  | { type: "pass" };

/**
 * Lines of text in a view work like the commentary: players are ids in braces,
 * "{p2} says two queens", and the screens fill in the names.
 */
export interface View {
  /**
   * play: somebody chooses cards. window: the others may call. reveal: the
   * cards are turned over. summary: the hand is over. over: so is the match.
   */
  phase: State["phase"];
  /** Which hand of the match this is, from 1. */
  hand: number;
  /** How many hands the match has. With 1 there are no points worth showing. */
  hands: number;
  /** One pack, or two from 6 players on. */
  packs: 1 | 2;
  /** The most cards that may be put down at once: 4, or 8 with two packs. */
  most: number;
  /** Counts the turns of this hand, from 1. Good as a key for animations. */
  turn: number;
  /** Whose turn it is; until the next turn starts, the one whose cards lie on top. */
  current: PlayerId;
  /** Who comes after them, and with which rank. Null once the hand is over. */
  next: { who: PlayerId; rank: Rank; name: string } | null;
  /** The rank of this turn: what the cards have to be called. */
  rank: Rank;
  /** That rank in words, for one and for several: "queen", "queens". */
  rankName: string;
  rankNames: string;
  /** One line for the TV that says what is going on right now. */
  line: string;
  /** Cards in the face-down pile, the ones just put down included. */
  pile: number;
  /** What everybody said about the cards in the pile, oldest first. Not necessarily true. */
  said: Claim[];
  /** The claim on the table that can be called or is being turned over. Null in the other phases. */
  claim: Claim | null;
  /** How many cards each player holds, and their points in the match so far. */
  seats: Record<PlayerId, { cards: number; points: number }>;
  /** The cards that were turned over. Only while phase is "reveal". */
  reveal: Reveal | null;
  /** How the hand ended. Only while phase is "summary" or "over". */
  summary: Summary | null;
  /** The last few lines of commentary, newest last. */
  news: News[];
  /** What only this phone may see. Left out for the TV and for people who are watching. */
  me?: Mine;
}

export interface Claim {
  who: PlayerId;
  rank: Rank;
  count: number;
  /** "two queens": what goes in the speech bubble. */
  words: string;
}

export interface Reveal {
  /** Who called. */
  caller: PlayerId;
  /** Whose cards they are. */
  who: PlayerId;
  /** The cards themselves, sorted. */
  cards: Card[];
  /** The ones among them that are not what was said. Empty if it was the truth. */
  wrong: Card[];
  honest: boolean;
  /** Who was wrong, and takes the pile when this phase ends. */
  taker: PlayerId;
  /** How many cards that is. */
  pile: number;
  /** "That is a seven, not a queen. {p2} takes the whole pile, 14 cards." Give people a second to look at the cards first. */
  line: string;
}

export interface Summary {
  winner: PlayerId;
  /** The winner's last cards, now face up for everyone, and what they were called. */
  last: { cards: Card[]; claim: string; honest: boolean; /** Somebody called them. */ called: boolean };
  /** Everyone, best first. */
  rows: ({
    id: PlayerId;
    /** Place in this hand; equal hands share one. */
    place: number;
    /** Cards they were left with. */
    cards: number;
    /** Points for this hand: one for every player they beat. */
    gained: number;
    /** Points in the match, this hand included. */
    points: number;
  } & Deeds)[];
  /** "{p2} has no cards left and wins the hand.", with the truth about those last cards. */
  line: string;
  /** "{p3} told 7 lies and was caught twice.", about whoever got away with the most. Null if there were no lies. */
  liar: string | null;
  /** That was the last hand of the match. */
  final: boolean;
}

export interface Mine {
  /** My hand, sorted by rank with aces first, the way the ranks are called. */
  cards: Card[];
  /** The cards in it that are of the rank of this turn, whoever's turn it is. */
  matching: Card[];
  /** The cards I picked up last. They stay marked until I play again. */
  fresh: Card[];
  /** My own cards in the pile. I put them there, so I may remember them. */
  inPile: Card[];
  /** The ranks I'll have to call on my next turns, soonest first. All thirteen; show two or three. */
  coming: Rank[];
  /** My turn: any one to `most` cards may go down. Every card is legal, a wrong one is just a lie. */
  canPlay: boolean;
  /** I may call "Cheat!" now. Still true after letting it go, as long as the window is open. */
  canCall: boolean;
  /** I may let it go, and haven't yet. */
  canPass: boolean;
  /** I have let it go. Nobody else is told. */
  letGo: boolean;
  /** My own cards while they are on the table to be called, and whether I told the truth. */
  putDown: { cards: Card[]; honest: boolean } | null;
  /** How many cards of this rank I can account for: in my hand, or put in the pile by me. */
  known: number;
  /** What is asked of me, in one line. */
  ask: string;
  /** What I know that could help: "You hold two of the four queens." Empty when there is nothing to say. */
  hint: string;
}

/* ------------------------------------------------------------------ */
/* What everybody may see                                              */
/* ------------------------------------------------------------------ */

const claimOf = (p: Put): Claim => ({ who: p.who, rank: p.rank, count: p.cards.length, words: claimWords(p.rank, p.cards.length) });

/** "{p2} says two queens." */
const says = (p: Put): string => `${by(p.who)} says: ${claimWords(p.rank, p.cards.length)}.`;

const handOver = (s: State): boolean => s.phase === "summary" || s.phase === "over";

function revealOf(s: State): Reveal | null {
  if (s.phase !== "reveal") return null;
  const put = s.pile.at(-1)!;
  const taker = takerOf(put, s.caller!);
  const wrong = put.cards.filter((c) => rankOf(c) !== put.rank);
  const n = put.cards.length;
  const verdict = !wrong.length
    ? n === 1
      ? `It really is ${aRank(put.rank)}.`
      : `They really are ${rankWord(put.rank, n)}.`
    : n === 1
      ? `That is ${aRank(rankOf(wrong[0]))}, not ${aRank(put.rank)}.`
      : wrong.length === n
        ? `There isn't a single ${rankWord(put.rank)} among them.`
        : `Only ${inWords(n - wrong.length)} of those ${n - wrong.length === 1 ? "is" : "are"} ${n - wrong.length === 1 ? aRank(put.rank) : rankWord(put.rank, 2)}.`;
  return {
    caller: s.caller!,
    who: put.who,
    cards: byRank(put.cards, lowValue),
    wrong,
    honest: !wrong.length,
    taker,
    pile: pileSize(s),
    line: `${verdict} ${by(taker)} takes ${pileWords(pileSize(s))}.`,
  };
}

function summaryOf(s: State): Summary | null {
  if (!handOver(s) || !s.ending) return null;
  const { put, called } = s.ending;
  const rows = placesBy(Object.fromEntries(s.order.map((id) => [id, s.holding[id].length])), "low").map(({ id, place, score }) => ({
    id,
    place,
    cards: score ?? 0,
    gained: beaten(s, id),
    points: s.points[id],
    ...s.deeds[id],
  }));
  return {
    winner: put.who,
    last: { cards: byRank(put.cards, lowValue), claim: claimWords(put.rank, put.cards.length), honest: isHonest(put), called },
    rows,
    line: endingWords(s),
    liar: bestLiar(s)?.line ?? null,
    final: s.hand >= s.hands,
  };
}

function lineOf(s: State): string {
  if (s.phase === "play") return `${by(s.current)} has to put down ${rankWord(rankAt(s.turn), 2)}.`;
  if (s.phase === "window") return says(s.pile.at(-1)!);
  return revealOf(s)?.line ?? endingWords(s);
}

/* ------------------------------------------------------------------ */
/* What only I may see                                                 */
/* ------------------------------------------------------------------ */

/** The thirteen ranks in the order in which they come round to this player, their turn right now not included. */
function comingUp(s: State, me: PlayerId): Rank[] {
  if (handOver(s)) return [];
  const n = s.order.length;
  const away = (s.order.indexOf(me) - s.order.indexOf(s.current) + n) % n || n;
  // Thirteen is a prime number, so whatever the number of seats, every rank comes by before one comes back.
  return CALLED.map((_, i) => rankAt(s.turn + away + i * n));
}

function askOf(s: State, me: PlayerId): string {
  const ranks = rankWord(rankAt(s.turn), 2);
  const mine = s.current === me;
  if (s.phase === "play") return mine ? `Put down one to ${inWords(mostOf(s))} cards and say they are ${ranks}.` : `${by(s.current)} has to put down ${ranks}.`;
  if (s.phase === "window") {
    const put = s.pile.at(-1)!;
    if (mine) return isHonest(put) ? "You told the truth. Let them wonder." : "You lied. Look innocent.";
    if (s.letGo.includes(me)) return "You let it go. You can still change your mind.";
    return put.cards.length === 1 ? `Is that really ${aRank(put.rank)}?` : `Are those really ${claimWords(put.rank, put.cards.length)}?`;
  }
  if (s.phase === "reveal") return revealOf(s)!.line;
  const left = s.holding[me].length;
  return left === 0 ? "You got rid of every card. The hand is yours." : `You were left with ${left === 1 ? "one card" : `${left} cards`}.`;
}

function hintOf(s: State, me: PlayerId, held: number, buried: number): string {
  if (s.phase !== "play" && s.phase !== "window") return "";
  const rank = rankAt(s.turn);
  const mine = s.current === me;
  // Once their own cards are down, there is nothing left to work out.
  if (mine && s.phase === "window") return "";
  if (mine) return held ? `You have ${claimWords(rank, held)}.` : `You have no ${rankWord(rank, 2)}, so this has to be a lie.`;
  const all = `of the ${inWords(mostOf(s))} ${rankWord(rank, 2)}`;
  if (!buried) return `You hold ${held ? inWords(held) : "none"} ${all}.`;
  return held ? `You hold ${inWords(held)} ${all} and put ${inWords(buried)} in the pile.` : `You put ${inWords(buried)} ${all} in the pile yourself.`;
}

function mineOf(s: State, me: PlayerId): Mine {
  const rank = rankAt(s.turn);
  const cards = byRank(s.holding[me], lowValue);
  const matching = cards.filter((c) => rankOf(c) === rank);
  const inPile = byRank(s.pile.filter((p) => p.who === me).flatMap((p) => p.cards), lowValue);
  const buried = inPile.filter((c) => rankOf(c) === rank).length;
  const put = s.phase === "window" || s.phase === "reveal" ? s.pile.at(-1)! : null;
  const answering = s.phase === "window" && s.current !== me;
  return {
    cards,
    matching,
    fresh: s.fresh[me],
    inPile,
    coming: comingUp(s, me),
    canPlay: s.phase === "play" && s.current === me,
    canCall: answering,
    canPass: answering && !s.letGo.includes(me),
    letGo: answering && s.letGo.includes(me),
    putDown: put?.who === me ? { cards: byRank(put.cards, lowValue), honest: isHonest(put) } : null,
    known: matching.length + buried,
    ask: askOf(s, me),
    hint: hintOf(s, me, matching.length, buried),
  };
}

function view(s: State, me: PlayerId | null): View {
  const rank = rankAt(s.turn);
  const nextRank = rankAt(s.turn + 1);
  const claims = s.pile.map(claimOf);
  return {
    phase: s.phase,
    hand: s.hand,
    hands: s.hands,
    packs: s.packs,
    most: mostOf(s),
    turn: s.turn,
    current: s.current,
    next: handOver(s) ? null : { who: nextSeat(s.order, s.current), rank: nextRank, name: rankWord(nextRank, 2) },
    rank,
    rankName: rankName(rank),
    rankNames: rankWord(rank, 2),
    line: lineOf(s),
    pile: pileSize(s),
    said: claims,
    claim: s.phase === "window" || s.phase === "reveal" ? claims.at(-1)! : null,
    seats: Object.fromEntries(s.order.map((id) => [id, { cards: s.holding[id].length, points: s.points[id] }])),
    reveal: revealOf(s),
    summary: summaryOf(s),
    news: s.news,
    ...(me !== null && s.holding[me] ? { me: mineOf(s, me) } : {}),
  };
}

/* ------------------------------------------------------------------ */
/* Playing                                                             */
/* ------------------------------------------------------------------ */

const nameOf = (table: Pick<Table, "seats">, id: PlayerId): string => table.seats.find((x) => x.id === id)?.name ?? "someone else";

function results(s: State, seats: readonly Seat[]): Results | null {
  if (s.phase !== "over") return null;
  // Level on points: whoever was left with fewer cards over the whole match is ahead.
  const most = 1 + Math.max(...s.order.map((id) => s.left[id]));
  const ranked = placesBy(Object.fromEntries(s.order.map((id) => [id, s.points[id] * most - s.left[id]])));
  // One hand is about who got rid of their cards. Points only mean something in a longer match.
  if (s.hands === 1) {
    const places = ranked.map(({ id, place }) => ({ id, place }));
    return { places, headline: `${winnersOf(places, seats)} got rid of every card and wins` };
  }
  const places = ranked.map(({ id, place }) => ({ id, place, score: s.points[id] }));
  return { places, headline: `${winnersOf(places, seats)} ${wins(places)} with ${places[0].score} points` };
}

export default defineRules<State, Move, View>({
  moves: z.discriminatedUnion("type", [
    z.object({ type: z.literal("play"), cards: z.array(z.string().max(4)).max(104) }),
    z.object({ type: z.literal("call") }),
    z.object({ type: z.literal("pass") }),
  ]),

  start: newMatch,

  move(s, me, move, table) {
    if (handOver(s)) return refuse("This hand is over.");
    if (s.phase === "reveal") return refuse("Wait a moment, the cards are being turned over.");
    if (move.type === "play") {
      if (s.phase === "window") return refuse("Wait until everyone has had the chance to call.");
      if (s.current !== me) return refuse(`It's ${nameOf(table, s.current)}'s turn.`);
      if (!move.cards.length) return refuse("Pick at least one card to put down.");
      if (move.cards.length > mostOf(s)) return refuse(`${cap(inWords(mostOf(s)))} cards at most. There are no more ${rankWord(rankAt(s.turn), 2)} than that.`);
      if (!holds(s.holding[me], move.cards)) return refuse("You don't have those cards. Pick again.");
      return putDown(s, move.cards, table);
    }
    if (s.phase === "play") return refuse("There is nothing to call yet. Wait until the cards are down.");
    if (s.current === me) return refuse("Those are your own cards. Let the others wonder.");
    return move.type === "call" ? call(s, me, table) : letItGo(s, me, table);
  },

  timeout(s, table) {
    if (s.phase === "play") return putDown(s, chooseCards(view(s, s.current), table.rng), table);
    if (s.phase === "window") return closeWindow(s, table);
    if (s.phase === "reveal") return takePile(s, table);
    if (s.phase === "summary") return nextHand(s, table);
    return s;
  },

  roster(s, table) {
    noteComputers(s, table);
    return s;
  },

  view,

  // The same label for the whole of a window, because everyone may answer at once.
  step: (s) => `${s.hand}:${s.turn}:${s.phase}`,

  waiting(s) {
    if (s.phase === "play") return [s.current];
    if (s.phase !== "window") return [];
    // The screens mark everyone on this list. People stay on it after letting it go, or everybody could see that they
    // have. Computer players come off, because the hub asks them again for as long as they are on it.
    return s.order.filter((id) => id !== s.current && !(s.letGo.includes(id) && s.computers.includes(id)));
  },

  results,

  bot(view, me, rng) {
    if (view.me?.canPlay) return { type: "play", cards: chooseCards(view, rng) };
    if (view.me?.canPass) return { type: believes(view, me, rng) ? "pass" : "call" };
    return null;
  },
});
