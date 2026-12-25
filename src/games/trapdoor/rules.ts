/** Trapdoor: who may do what, and what each screen may see. The table itself is in engine.ts. */

import { z } from "zod";
import { byRank, holds, isJoker, rankName, rankOf, rankValue, type Card, type Rank } from "@/cards/cards";
import { by, tell, type News } from "@/games/_shared/play";
import { defineRules, refuse, type PlayerId, type Refusal, type Table } from "@/hub/contract";
import { chooseMove } from "./bot";
import { BOARDS, MOST, POINTS, callLie, claim, isLast, nextWithCards, open, passes, putDown, results, smallPack, turnPage, type Call, type Phase, type State } from "./engine";

export type { Phase, State } from "./engine";

export type Move = { type: "play"; cards: Card[] } | { type: "call" };

export interface SeatInfo {
  /** Cards in their hand. */
  cards: number;
  /** Cards they put down this round. */
  down: number;
  /** They have put down all their cards and are skipped for the rest of the round. */
  empty: boolean;
  /** Points tonight. Can be below zero. */
  score: number;
  /** Points won or lost in this round so far, for the summary: +200, +50, -400. */
  gained: number;
  /** Boards left in their trapdoor, 6 to 1. Their next step breaks it with a chance of 1 in this many. */
  odds: number;
  /** What they have done in this game. */
  tally: {
    /** Times they were right and got the points, as the caller or as the one called. */
    right: number;
    /** Steps on the trapdoor, and how many of those ended below. */
    steps: number;
    falls: number;
    /** Times their cards were turned over, and how many of those were lies. */
    called: number;
    caught: number;
    /** Lies that everybody swallowed. Only once the game is over; null until then. */
    gotAway: number | null;
  };
}

export interface Mine {
  /** My cards, sorted for holding: the ones that are really the rank come last. */
  hand: Card[];
  /** Those cards in my hand that are what I would say they are, jokers included. The rest are lies. */
  real: Card[];
  /** What I put down this round, in case I forget. Nobody else gets this. */
  down: Card[];
  /** I may put cards down now. */
  canPlay: boolean;
  /** Why not, in words for me. Null if I can. */
  whyNotPlay: string | null;
  /** I may call "Lie!" now. */
  canCall: boolean;
  /** Why not, in words for me. Null if I can. */
  whyNotCall: string | null;
  /** The most cards I may put down in one go, 1 to 3. */
  most: number;
  /**
   * If I put down my whole hand now, only one other player still has cards and
   * has to call me. Good news with real cards, bad news without.
   */
  lastCardsGetCalled: boolean;
  /** How many cards that pass for the rank I have not seen myself. A bigger claim than this has to be a lie. */
  elsewhere: number;
}

export interface View {
  /** See Phase in engine.ts for what each one is. Only "turn" waits for somebody. */
  phase: Phase;
  /** Which round this is, from 1. */
  round: number;
  /** How many rounds the game has. */
  rounds: number;
  /** The rank being collected, and its name in the plural: "Q" and "queens". */
  rank: Rank;
  ranks: string;
  /** The commentary. Names are ids in braces. */
  news: News[];
  /** What is going on right now in one line, also with ids in braces: "{p1} says two queens. Does {p2} believe it?" */
  status: string;
  /** Whose turn it is. During the deal: who is about to start. In "lastcall": who has to call. Null otherwise. */
  turn: PlayerId | null;
  /** Who will have to believe or call what `turn` puts down. Null when nobody is playing. */
  next: PlayerId | null;
  /** Everyone at the table. */
  seats: Record<PlayerId, SeatInfo>;
  /** What was put down this round, first to last, face down. */
  plays: { who: PlayerId; count: number }[];
  /** The last of those: the one that can be believed or called. Null before the first. */
  top: { who: PlayerId; count: number; /** "two queens" */ claim: string } | null;
  /** How many cards everybody together says they put down this round. */
  claimed: number;
  /** How many cards in the whole pack pass for the rank, jokers included. */
  possible: number;
  /** How many cards the pack has. */
  packSize: number;
  /** From the reveal to the end of the round: who called whom, the cards face up, and who was right. */
  call: (Call & { claim: string; cards: { card: Card; real: boolean }[]; /** What the winner got for it. */ points: number }) | null;
  /** From "stepping" to the end of the round: the trapdoor. */
  walk: {
    /** The one who was wrong. They also start the next round. */
    who: PlayerId;
    /** The chance of falling was 1 in this many. */
    odds: number;
    /** Null while they are stepping: it is not decided yet, on the server either. */
    outcome: "held" | "fell" | null;
    /** What it paid or cost. Null while they are stepping. */
    points: number | null;
  } | null;
  /** The numbers on the box: points for being right, for holding, for falling, and boards in a fresh trapdoor. */
  stakes: { right: number; holds: number; falls: number; boards: number };
  /** Only on the phone of somebody who has a seat. */
  mine?: Mine;
}

/* ------------------------------------------------------------------ */
/* May I?                                                              */
/* ------------------------------------------------------------------ */

function notNow(s: State, me: PlayerId): string | null {
  if (s.phase === "deal") return "Have a look at your cards first. It starts in a moment.";
  if (s.phase === "lastcall") return "Only one player still has cards, so this call makes itself.";
  if (s.phase === "over") return "That was the last round.";
  if (s.phase !== "turn") return isLast(s) ? "Watch the TV. This is how it ends." : "Watch the TV. New cards are coming after this.";
  if (s.turn === me) return null;
  return s.hands[me]?.length ? "It's not your turn yet." : "You're out of cards. Sit back and watch the others.";
}

function noCall(s: State, me: PlayerId): string | null {
  return notNow(s, me) ?? (s.plays.length ? null : "Nobody has said anything yet. You start, so put cards down.");
}

function act(s: State, me: PlayerId, move: Move, table: Table): State | Refusal {
  if (move.type === "call") {
    const no = noCall(s, me);
    return no ? refuse(no) : callLie(s, me, table);
  }
  const no = notNow(s, me);
  if (no) return refuse(no);
  if (!move.cards.length) return refuse("Pick one, two or three cards first.");
  if (move.cards.length > MOST) return refuse("Three cards at most. Put one back.");
  if (!holds(s.hands[me], move.cards)) return refuse("You don't have those cards. Pick from your hand.");
  return putDown(s, me, move.cards, table);
}

/* ------------------------------------------------------------------ */
/* Who sees what                                                       */
/* ------------------------------------------------------------------ */

function statusOf(s: State): string {
  const turn = s.turn ? by(s.turn) : "";
  const top = s.plays.at(-1);
  switch (s.phase) {
    case "deal":
      return `We're collecting ${rankName(s.rank)}s. ${turn} starts.`;
    case "turn":
      return top ? `${by(top.who)} says ${claim(top.cards.length, s.rank)}. Does ${turn} believe it?` : `${turn} starts. One, two or three ${rankName(s.rank)}s, or so they'll say.`;
    case "lastcall":
      return `Only ${turn} still has cards, so they have to call it.`;
    case "reveal":
      return s.call!.lie ? `${by(s.call!.accused)} was lying.` : `${by(s.call!.accused)} was telling the truth.`;
    case "stepping":
      return `${by(s.walk!.who)} steps on the trapdoor. The chance of falling is 1 in ${s.walk!.boards}.`;
    case "landed":
      return aftermath(s);
    default:
      return "That was the last round.";
  }
}

/** How the walk ended, and what it means for the next one. */
function aftermath(s: State): string {
  const { who, fell } = s.walk!;
  if (fell) return `${by(who)} fell through.${isLast(s) ? "" : " Their trapdoor gets six new boards."}`;
  if (isLast(s)) return `The trapdoor holds. ${by(who)} is safe.`;
  return `The trapdoor holds. ${s.boards[who] === 1 ? `Only the rotten board is left for ${by(who)}.` : `Next time it's 1 in ${s.boards[who]} for ${by(who)}.`}`;
}

function seatInfo(s: State, id: PlayerId): SeatInfo {
  const { right, steps, falls, called, caught, lies } = s.tally[id];
  return {
    cards: s.hands[id].length,
    down: s.plays.filter((p) => p.who === id).reduce((n, p) => n + p.cards.length, 0),
    empty: s.hands[id].length === 0,
    score: s.scores[id],
    gained: s.gained[id],
    odds: s.boards[id],
    tally: { right, steps, falls, called, caught, gotAway: s.phase === "over" ? lies - caught : null },
  };
}

function mineOf(s: State, me: PlayerId, possible: number): Mine {
  const hand = byRank(s.hands[me], (c) => (!isJoker(c) && rankOf(c) === s.rank ? 14.5 : rankValue(c)));
  const real = hand.filter((c) => passes(c, s.rank));
  const down = s.plays.filter((p) => p.who === me).flatMap((p) => p.cards);
  const whyNotPlay = notNow(s, me);
  const whyNotCall = noCall(s, me);
  return {
    hand,
    real,
    down,
    canPlay: whyNotPlay === null,
    whyNotPlay,
    canCall: whyNotCall === null,
    whyNotCall,
    most: Math.min(MOST, hand.length),
    lastCardsGetCalled: hand.length <= MOST && s.order.filter((id) => id !== me && s.hands[id].length).length === 1,
    elsewhere: possible - real.length - down.filter((c) => passes(c, s.rank)).length,
  };
}

function viewOf(s: State, me: PlayerId | null): View {
  const cards = smallPack(s.order.length);
  const possible = cards.filter((c) => passes(c, s.rank)).length;
  const plays = s.plays.map((p) => ({ who: p.who, count: p.cards.length }));
  const top = plays.at(-1);
  return {
    phase: s.phase,
    round: s.round,
    rounds: s.rounds,
    rank: s.rank,
    ranks: `${rankName(s.rank)}s`,
    news: s.news,
    status: statusOf(s),
    turn: s.turn,
    next: s.turn && s.phase !== "lastcall" ? nextWithCards(s, s.turn) : null,
    seats: Object.fromEntries(s.order.map((id) => [id, seatInfo(s, id)])),
    plays,
    top: top ? { ...top, claim: claim(top.count, s.rank) } : null,
    claimed: plays.reduce((n, p) => n + p.count, 0),
    possible,
    packSize: cards.length,
    call: s.call && {
      ...s.call,
      claim: claim(top!.count, s.rank),
      cards: s.plays.at(-1)!.cards.map((card) => ({ card, real: passes(card, s.rank) })),
      points: POINTS.right,
    },
    walk: s.walk && {
      who: s.walk.who,
      odds: s.walk.boards,
      outcome: s.walk.fell === null ? null : s.walk.fell ? "fell" : "held",
      points: s.walk.fell === null ? null : s.walk.fell ? POINTS.falls : POINTS.holds,
    },
    stakes: { ...POINTS, boards: BOARDS },
    ...(me && s.hands[me] ? { mine: mineOf(s, me, possible) } : {}),
  };
}

/** Everybody's points without the ones from this round. */
const before = (s: State): Record<PlayerId, number> => Object.fromEntries(s.order.map((id) => [id, s.scores[id] - s.gained[id]]));

/* ------------------------------------------------------------------ */
/* The rules                                                           */
/* ------------------------------------------------------------------ */

export default defineRules<State, Move, View>({
  // A little longer than allowed, so that too many cards get a proper answer.
  moves: z.discriminatedUnion("type", [
    z.object({ type: z.literal("play"), cards: z.array(z.string().max(3)).max(6) }),
    z.object({ type: z.literal("call") }),
  ]),

  start: (table) => open(table),

  move: (s, me, move, table) => act(s, me, move, table),

  timeout(s, table) {
    if (s.phase !== "turn") return turnPage(s, table);
    const me = s.turn!;
    // Not "Time's up": without a turn clock it can only have been the host pressing Skip.
    tell(s, `The computer plays this one for ${by(me)}.`, { who: me });
    const move = chooseMove(viewOf(s, me), table.rng) ?? { type: "play", cards: s.hands[me].slice(0, 1) };
    return act(s, me, move, table) as State;
  },

  view: (s, me) => viewOf(s, me),

  step: (s) => `${s.phase}:${s.moment}`,

  waiting: (s) => (s.phase === "turn" ? [s.turn!] : []),

  // Phones show these the moment they change, which would tell the caller how it went before the cards are over.
  scores: (s) => (s.phase === "reveal" ? before(s) : s.scores),

  results: (s, seats) => results(s, seats),

  bot: (view, _me, rng) => chooseMove(view, rng),
});
