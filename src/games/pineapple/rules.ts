/**
 * Pineapple Stays. Six things stand on a bar, and one of them will be
 * official. Everybody secretly has a coaster under the one they want to win,
 * and every round everybody votes one out.
 *
 * A topic goes: pick, lock, (tip), then vote, lock, out until two are left,
 * then call, lock, ruling, table.
 *
 * - "pick" is the first coaster. If too many are under the same card it tips
 *   over ("tip").
 * - "vote" asks everybody the same thing, and nothing else.
 * - "out" shows what the vote did. It was all worked out when the vote ended.
 *   Coasters that lay under what goes slide under something else by themselves,
 *   for less, and only their owner learns where. Whoever has no coaster (came
 *   late, or was away) gets one the same way with the next vote.
 * - "call": two are left. Stay, or go over to the other one. More coasters wins.
 * - "lock" is the moment after a question in which answers that are on their
 *   way still count. It has the same step() as the question.
 * - "hold": fewer than two people are awake. Nobody rules alone, so it waits.
 *
 * Secret until the ruling: who has a coaster where, whose was under something
 * that went, and who has gone over. Secret for ever: who voted for what.
 */

import { z } from "zod";
import type { Rng } from "@/game/rng";
import { defineRules, refuse, type PlayerId, type Table } from "@/hub/contract";
import { pay, standings, zeros, type Scores } from "@/party/rules";
import { topic } from "./content";
import { drawCards, drawDeck } from "./deck";
import {
  CALL_SECONDS,
  cardsFor,
  CERTIFICATE_SECONDS,
  decide,
  fate,
  FIRST_PICK_SECONDS,
  FIRST_VOTE_SECONDS,
  HOLD_SECONDS,
  landing,
  LAST_CALL,
  LAST_TIMES,
  LEAST,
  LOCK_SECONDS,
  MISSES,
  outTimes,
  PICK_SECONDS,
  rulingTimes,
  SETTLE_SECONDS,
  SHORT_LOCK_SECONDS,
  slideTo,
  TABLE_SECONDS,
  TIP_TIMES,
  tipping,
  VOTE_SECONDS,
  worth,
  type Coaster,
  type Decision,
  type Fate,
  type OutTimes,
  type RulingTimes,
} from "./engine";
import { stubborn } from "./told";

type Question = "pick" | "vote" | "call";

/** What a vote did. */
export interface Out extends Fate {
  /** The card beside which each vote lands, one after the other. */
  order: number[];
  /** How many coasters lay under what goes. */
  under: number;
  /** How many of us there were. For the sentences: somebody may leave during the show. */
  here: number;
  times: OutTimes;
}

/** Too many of the first coasters under this one. */
export interface Tip {
  card: number;
  coasters: number;
  here: number;
}

/** The end of a topic, and everything that was secret about the coasters. */
export interface Ruling extends Decision {
  /** Everybody's coasters in the order in which they got there. `since` says how: 0 put there first, as many as there are cards went over at last call, anything else slid. */
  paths: Record<PlayerId, Coaster[]>;
  /** Under the winner when the last call began, and not when it ended. */
  walked: PlayerId[];
  /** Votes that the winner has survived. */
  against: number;
  /** What tipped over at the start of this topic. */
  tipped: number | null;
  here: number;
  times: RulingTimes;
}

/** One frame on the wall. */
export interface Official {
  title: string;
  winner: string;
  against: number;
}

export interface State {
  phase: Question | "lock" | "tip" | "out" | "ruling" | "table" | "hold" | "over";
  /** The question that is open, or that "lock" came after, or that comes when "hold" ends. */
  asks: Question;
  /** The topic, from 1. */
  n: number;
  deck: string[];
  cards: string[];
  /** Still standing, by their places. */
  up: number[];
  /** The vote, from 1. 0 while the first coasters go down. */
  round: number;
  coasters: Record<PlayerId, Coaster>;
  /** Where everybody was when the last call began. */
  before: Record<PlayerId, Coaster>;
  votes: Record<PlayerId, number>;
  /** Have said what they do at the last call. */
  said: PlayerId[];
  paths: Record<PlayerId, Coaster[]>;
  /** Votes that each card has survived, and in how many rounds. */
  old: number[];
  rounds: number[];
  tipped: number | null;
  /** Everybody has answered, and the short clock is running. */
  settling: boolean;
  /** Answers missed in a row. */
  missed: Record<PlayerId, number>;
  gone: PlayerId[];
  tip: Tip | null;
  out: Out | null;
  /** Whose coaster was under something that went in the last show, and under what. */
  lost: Record<PlayerId, number>;
  ruling: Ruling | null;
  wall: Official[];
  scores: Scores;
}

export type Move =
  /** My coaster goes under this card. At the last call this is also how I say that I stay. */
  | { type: "put"; card: number }
  | { type: "vote"; card: number }
  /** "I'm back." */
  | { type: "back" };

export interface View {
  phase: State["phase"];
  asks: Question;
  /** The topic, from 1, and how many there are. */
  n: number;
  of: number;
  /** What points are multiplied by: 1, and 2 for the last topic. */
  times: number;
  /** Goes in front of "is": "The best pizza topping". */
  title: string;
  /** What stands on the bar, by its place. The place never changes. */
  cards: string[];
  /** Still standing. During a show this is what stood when it began. */
  up: number[];
  round: number;
  /** How many of us there are now. */
  here: number;
  /** Coasters slid in the last show. Everybody saw it, and nobody knows whose. */
  moved: boolean;
  /** Who has answered. Never what. */
  in: PlayerId[];
  /** Who is still here and hasn't. */
  thinking: PlayerId[];
  /** Nobody waits for them any more. */
  away: PlayerId[];
  /** Everybody has answered, and it goes on in a moment. */
  go: boolean;
  /** Votes that each card has survived so far. */
  old: number[];
  /** Everybody keeps voting against it. */
  stubborn: { card: number; votes: number } | null;
  /** In "tip". */
  tip: Tip | null;
  /** In "out". */
  out: Out | null;
  /** In "ruling" and "table". */
  ruling: Ruling | null;
  /** What has been made official tonight. The last one is the certificate. */
  wall: Official[];
  scores: Scores;
  /** Only on my own phone, and only under my thumb. */
  mine?: {
    /** During a show already where it will be afterwards. Not to be shown before `slide`. */
    coaster: Coaster | null;
    vote: number | null;
    /** What I would be paid for staying at the last call. */
    stay: number | null;
    said: boolean;
    /** The card that went from over my coaster in the last show. Not to be shown before `slide`. */
    lost: number | null;
  };
}

const here = (s: State): PlayerId[] => Object.keys(s.scores).filter((id) => !s.gone.includes(id));
const awake = (s: State): PlayerId[] => here(s).filter((id) => (s.missed[id] ?? 0) < MISSES);
const asking = (s: State): boolean => s.phase === "pick" || s.phase === "vote" || s.phase === "call";
/** The question can still be answered. */
const open = (s: State): boolean => asking(s) || s.phase === "lock";
const answered = (s: State, id: PlayerId): boolean => (s.asks === "pick" ? s.coasters[id] !== undefined : s.asks === "vote" ? s.votes[id] !== undefined : s.said.includes(id));
const thinking = (s: State): PlayerId[] => awake(s).filter((id) => !answered(s, id));
const timesOf = (s: State): number => (s.n === s.deck.length ? LAST_TIMES : 1);

function over(s: State): State {
  s.phase = "over";
  return s;
}

function openTopic(s: State, table: Table): State {
  const t = topic(s.deck[s.n - 1]);
  s.cards = drawCards(t, cardsFor(here(s).length), table.rng);
  s.up = s.cards.map((_, i) => i);
  s.round = 0;
  s.coasters = {};
  s.before = {};
  s.paths = {};
  s.old = s.cards.map(() => 0);
  s.rounds = s.cards.map(() => 0);
  s.tipped = null;
  s.lost = {};
  s.ruling = null;
  table.markSeen([t.id]);
  return ask(s, "pick", table);
}

function ask(s: State, what: Question, table: Table): State {
  s.asks = what;
  s.votes = {};
  s.said = [];
  s.settling = false;
  s.tip = null;
  s.out = null;
  if (here(s).length < 2) return over(s);
  if (awake(s).length < 2) {
    s.phase = "hold";
    table.timer(HOLD_SECONDS, { steady: true });
    return s;
  }
  if (what === "call") s.before = { ...s.coasters };
  s.phase = what;
  const first = s.n === 1;
  table.timer(what === "pick" ? (first ? FIRST_PICK_SECONDS : PICK_SECONDS) : what === "vote" ? (first && s.round === 1 ? FIRST_VOTE_SECONDS : VOTE_SECONDS) : CALL_SECONDS);
  return s;
}

/** Everybody has answered: long enough to change your mind, not long enough to get bored. Steady, so that nobody can add to it. */
function settle(s: State, table: Table): State {
  if (!asking(s) || s.settling || thinking(s).length) return s;
  s.settling = true;
  table.timer(SETTLE_SECONDS, { steady: true });
  return s;
}

function lock(s: State, table: Table): State {
  s.phase = "lock";
  table.timer(s.settling ? SHORT_LOCK_SECONDS : LOCK_SECONDS, { steady: true });
  return s;
}

/** Writes down where everybody is now. */
function note(s: State): void {
  for (const [id, c] of Object.entries(s.coasters)) {
    const path = (s.paths[id] ??= []);
    const last = path[path.length - 1];
    if (!last || last.card !== c.card || last.pays !== c.pays) path.push({ ...c });
  }
}

/** A card goes, and what lay under it lies nowhere. Returns how many coasters that were. */
function take(s: State, card: number): number {
  const ids = Object.keys(s.coasters).filter((id) => s.coasters[id].card === card);
  for (const id of ids) {
    delete s.coasters[id];
    s.lost[id] = card;
  }
  return ids.length;
}

/** Everybody of these who has no coaster now gets one under something that is still standing. */
function slide(s: State, up: readonly number[], who: (id: PlayerId) => boolean, table: Table): void {
  for (const id of here(s)) {
    if (s.coasters[id] || !who(id)) continue;
    const lying = Object.values(s.coasters).map((c) => c.card);
    s.coasters[id] = { card: slideTo(lying, up, here(s).length, table.rng), pays: worth(up.length), since: s.cards.length - up.length };
  }
  note(s);
}

function miss(s: State, did: (id: PlayerId) => boolean): void {
  for (const id of here(s)) s.missed[id] = did(id) ? 0 : (s.missed[id] ?? 0) + 1;
}

function picked(s: State, table: Table): State {
  miss(s, (id) => s.coasters[id] !== undefined);
  note(s);
  s.lost = {};
  const card = tipping(Object.values(s.coasters).map((c) => c.card), s.up, here(s).length);
  if (card === null) return nextVote(s, table);
  s.tipped = card;
  s.tip = { card, coasters: take(s, card), here: here(s).length };
  slide(s, s.up.filter((i) => i !== card), (id) => s.lost[id] !== undefined, table);
  s.phase = "tip";
  table.timer(TIP_TIMES.end, { steady: true });
  return s;
}

function nextVote(s: State, table: Table): State {
  if (s.up.length <= LAST_CALL) return ask(s, "call", table);
  s.round++;
  return ask(s, "vote", table);
}

function voted(s: State, table: Table): State {
  const did = (id: PlayerId) => s.votes[id] !== undefined;
  miss(s, did);
  s.lost = {};
  const votes = Object.values(s.votes);
  const f = fate(votes, s.up, s.cards.length, table.rng);
  const left = s.up.filter((i) => !f.out.includes(i));
  for (const i of left) {
    s.old[i] += f.counts[i];
    if (f.counts[i]) s.rounds[i]++;
  }
  const under = f.out.reduce((n, card) => n + take(s, card), 0);
  // A phone that does nothing gets nothing, so only whoever has voted.
  slide(s, left, did, table);
  s.phase = "out";
  s.out = { ...f, order: landing(f.counts, f.tied), under, here: here(s).length, times: outTimes(votes.length, f.how, under) };
  table.timer(s.out.times.end, { steady: true });
  return s;
}

function called(s: State, table: Table): State {
  miss(s, (id) => s.said.includes(id));
  note(s);
  const row = table.seats.map((x) => x.id).filter((id) => here(s).includes(id));
  const d = decide(s.coasters, s.up, row, timesOf(s), table.rng);
  s.phase = "ruling";
  s.ruling = {
    ...d,
    paths: s.paths,
    walked: row.filter((id) => s.before[id]?.card === d.winner && s.coasters[id]?.card !== d.winner),
    against: s.old[d.winner],
    tipped: s.tipped,
    here: row.length,
    times: rulingTimes(d),
  };
  table.timer(s.ruling.times.end, { steady: true });
  return s;
}

export default defineRules<State, Move, View>({
  moves: z.discriminatedUnion("type", [
    z.object({ type: z.literal("put"), card: z.number().int().min(0).max(7) }),
    z.object({ type: z.literal("vote"), card: z.number().int().min(0).max(7) }),
    z.object({ type: z.literal("back") }),
  ]),

  start(table) {
    return openTopic(
      {
        phase: "pick",
        asks: "pick",
        n: 1,
        deck: drawDeck(table.rng, table.seen, Number(table.options.topics)),
        cards: [],
        up: [],
        round: 0,
        coasters: {},
        before: {},
        votes: {},
        said: [],
        paths: {},
        old: [],
        rounds: [],
        tipped: null,
        settling: false,
        missed: {},
        gone: table.seats.filter((x) => x.gone).map((x) => x.id),
        tip: null,
        out: null,
        lost: {},
        ruling: null,
        wall: [],
        scores: zeros(table.seats),
      },
      table,
    );
  },

  move(s, me, move, table) {
    if (move.type === "back") {
      s.missed[me] = 0;
      return s.phase === "hold" && awake(s).length >= 2 ? ask(s, s.asks, table) : s;
    }
    if (!open(s)) return refuse("Too late for that one.");
    if (!s.up.includes(move.card)) return refuse("That one is gone.");
    if (move.type === "vote") {
      if (s.asks !== "vote") return refuse("Nobody is voting right now.");
      s.votes[me] = move.card;
    } else if (s.asks === "pick") {
      s.coasters[me] = { card: move.card, pays: worth(s.up.length), since: 0 };
    } else if (s.asks === "call") {
      const stay = s.before[me]?.card === move.card;
      s.coasters[me] = stay ? { ...s.before[me] } : { card: move.card, pays: LEAST, since: s.cards.length };
      if (!s.said.includes(me)) s.said.push(me);
    } else return refuse("Not now. Vote one out.");
    s.missed[me] = 0;
    return settle(s, table);
  },

  timeout(s, table) {
    switch (s.phase) {
      case "pick":
      case "vote":
      case "call":
        return lock(s, table);
      case "lock":
        return s.asks === "pick" ? picked(s, table) : s.asks === "vote" ? voted(s, table) : called(s, table);
      case "tip":
        s.up = s.up.filter((i) => i !== s.tip!.card);
        return nextVote(s, table);
      case "out":
        s.up = s.up.filter((i) => !s.out!.out.includes(i));
        return nextVote(s, table);
      case "ruling":
        pay(s.scores, s.ruling!.gained);
        s.wall.push({ title: topic(s.deck[s.n - 1]).title, winner: s.cards[s.ruling!.winner], against: s.ruling!.against });
        s.phase = "table";
        table.timer(TABLE_SECONDS);
        return s;
      case "table":
        if (s.n >= s.deck.length || here(s).length < 2) return over(s);
        s.n++;
        return openTopic(s, table);
      default:
        return over(s);
    }
  },

  roster(s, table) {
    const were = s.gone;
    s.gone = table.seats.filter((x) => x.gone).map((x) => x.id);
    // Whoever walks back in is awake.
    for (const id of were) if (!s.gone.includes(id)) s.missed[id] = 0;
    // Whoever comes late starts level with whoever is last.
    const last = Math.min(...here(s).map((id) => s.scores[id]));
    for (const x of table.seats) s.scores[x.id] ??= Number.isFinite(last) ? last : 0;
    for (const id of s.gone) {
      delete s.coasters[id];
      delete s.votes[id];
      delete s.before[id];
    }
    if (!open(s) && s.phase !== "hold") return s;
    if (here(s).length < 2) return over(s);
    if (s.phase === "hold") return awake(s).length >= 2 ? ask(s, s.asks, table) : s;
    return settle(s, table);
  },

  view(s, me) {
    const shown = s.phase === "ruling" || s.phase === "table" || s.phase === "over";
    const ids = here(s);
    return {
      phase: s.phase,
      asks: s.asks,
      n: s.n,
      of: s.deck.length,
      times: timesOf(s),
      title: topic(s.deck[s.n - 1]).title,
      cards: s.cards,
      up: s.up,
      round: s.round,
      here: ids.length,
      moved: Object.keys(s.lost).length > 0,
      in: open(s) ? ids.filter((id) => answered(s, id)) : [],
      thinking: open(s) ? thinking(s) : [],
      away: ids.filter((id) => !awake(s).includes(id)),
      go: s.settling,
      old: s.old,
      stubborn: s.asks !== "pick" && open(s) ? stubborn(s.old, s.rounds, s.up, ids.length) : null,
      tip: s.phase === "tip" ? s.tip : null,
      out: s.phase === "out" ? s.out : null,
      ruling: shown ? s.ruling : null,
      wall: s.wall,
      scores: s.scores,
      ...(me
        ? {
            mine: {
              coaster: s.coasters[me] ?? null,
              vote: s.votes[me] ?? null,
              stay: s.asks === "call" ? (s.before[me]?.pays ?? null) : null,
              said: s.said.includes(me),
              lost: s.lost[me] ?? null,
            },
          }
        : {}),
    };
  },

  step: (s) => (s.phase === "over" ? "over" : `${s.phase === "lock" ? s.asks : s.phase}:${s.n}:${s.round}`),

  waiting: (s) => (asking(s) ? thinking(s) : s.phase === "hold" ? here(s).filter((id) => !awake(s).includes(id)) : []),

  scores: (s) => s.scores,

  results: (s, seats) => (s.phase === "over" ? { ...standings(s.scores, seats), after: CERTIFICATE_SECONDS } : null),

  /**
   * Has a taste of its own and guesses at everybody else's: puts its coaster
   * under what it likes and votes out what the others may like. Used by the
   * tests; computers don't sit at this table.
   */
  bot(view, me, rng) {
    if (!view.mine) return null;
    if (view.phase === "hold") return view.away.includes(me) ? { type: "back" } : null;
    const all = (card: number) => die(view.cards[card])();
    const like = (card: number) => 0.45 * all(card) + 0.55 * die(`${me}:${view.cards[card]}`)() + 0.25 * rng();
    const best = (cards: readonly number[], score: (card: number) => number) => {
      const scores = cards.map(score);
      return cards[scores.indexOf(Math.max(...scores))];
    };
    const { coaster, vote, said } = view.mine;
    if (view.phase === "pick" && !coaster) return { type: "put", card: best(view.up, like) };
    if (view.phase === "vote" && vote === null) {
      const others = view.up.filter((i) => i !== coaster?.card);
      return { type: "vote", card: rng() < 0.5 ? best(others, (i) => all(i) + 0.4 * rng()) : best(others, (i) => -like(i)) };
    }
    if (view.phase === "call" && !said) return { type: "put", card: coaster && rng() < 0.9 ? coaster.card : best(view.up, like) };
    return null;
  },
});

/** A die that always falls the same way for the same words, so that a bot keeps its taste. */
function die(key: string): Rng {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822519) + 0x6d2b79f5;
    h ^= h >>> 13;
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
}
