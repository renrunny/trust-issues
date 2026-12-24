/** Cheat: what each screen may see, and the words that go with it. This is the privacy boundary. */

import { byRank, lowValue, rankName, rankOf, type Card, type Rank } from "@/cards/cards";
import { nextSeat } from "@/cards/tricks";
import { by, cap, placesBy, type News } from "@/games/_shared/play";
import type { PlayerId } from "@/hub/contract";
import {
  aRank,
  beaten,
  bestLiar,
  CALLED,
  claimWords,
  endingWords,
  inWords,
  isHonest,
  mostOf,
  pileSize,
  pileWords,
  rankAt,
  rankWord,
  revealWords,
  takerOf,
  wrongOnes,
  type Deeds,
  type Put,
  type State,
} from "./engine";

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
  /** What everybody knows about each player. */
  seats: Record<PlayerId, Standing>;
  /** The cards that were turned over. Only while phase is "reveal". */
  reveal: Reveal | null;
  /** How the hand ended. Only while phase is "summary" or "over". */
  summary: Summary | null;
  /** The last few lines of commentary, newest last. */
  news: News[];
  /** What only this phone may see. Left out for the TV and for people who are watching. */
  me?: Mine;
}

export interface Standing {
  /** Cards in their hand. */
  cards: number;
  /** Points in the match so far. */
  points: number;
  /** Times their cards were turned over in this hand, and how many of those were lies. Their reputation, so to speak. */
  doubted: number;
  caught: number;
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
  /** "That is a seven, not a queen. {p2} takes the whole pile, 14 cards." Give people a second to look at the cards first. `me.ask` tells it to the two it is about. */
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
  /** What to say to somebody who tries to pick more than `most` cards. */
  limit: string;
  /** How many cards of this rank I can account for: in my hand, or put in the pile by me. */
  known: number;
  /** What is asked of me, in one line. During the reveal: how it went for me. */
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

const standingOf = (s: State, id: PlayerId): Standing => ({
  cards: s.holding[id].length,
  points: s.points[id],
  doubted: s.deeds[id].doubted,
  caught: s.deeds[id].caught,
});

export const handOver = (s: State): boolean => s.phase === "summary" || s.phase === "over";

function revealOf(s: State): Reveal | null {
  if (s.phase !== "reveal") return null;
  const put = s.pile.at(-1)!;
  return {
    caller: s.caller!,
    who: put.who,
    cards: byRank(put.cards, lowValue),
    wrong: byRank(wrongOnes(put), lowValue),
    honest: isHonest(put),
    taker: takerOf(put, s.caller!),
    pile: pileSize(s),
    line: revealWords(s),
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
  if (s.phase === "reveal") return verdictFor(s, me);
  const left = s.holding[me].length;
  return left === 0 ? "You got rid of every card. The hand is yours." : `You were left with ${left === 1 ? "one card" : `${left} cards`}.`;
}

/** The reveal, as it looks from my chair. */
function verdictFor(s: State, me: PlayerId): string {
  const { caller, who, honest, taker, pile } = revealOf(s)!;
  if (me !== caller && me !== who) return revealWords(s);
  const verdict = me === who ? (honest ? "You told the truth." : "You were caught.") : honest ? "It was the truth." : "You were right.";
  return taker === me ? `${verdict} You take ${pileWords(pile)}.` : `${verdict} ${by(taker)} takes ${pileWords(pile)}.`;
}

/** Why there is a limit to how many cards go down. */
export const limitWords = (s: State): string => `${cap(inWords(mostOf(s)))} cards at most. There are no more ${rankWord(rankAt(s.turn), 2)} than that.`;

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
    limit: limitWords(s),
    known: matching.length + buried,
    ask: askOf(s, me),
    hint: hintOf(s, me, matching.length, buried),
  };
}

export function view(s: State, me: PlayerId | null): View {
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
    seats: Object.fromEntries(s.order.map((id) => [id, standingOf(s, id)])),
    reveal: revealOf(s),
    summary: summaryOf(s),
    news: s.news,
    ...(me !== null && s.holding[me] ? { me: mineOf(s, me) } : {}),
  };
}
