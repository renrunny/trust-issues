/**
 * Nine Cats Between Us. Everybody enters one true number about themselves. Then
 * a claim climbs by itself on all phones: "Between us we've had at least 4 ...
 * 5 ... 6 cats." The first NO WAY stops it, and the numbers turn over.
 *
 * A subject goes: ask, lock, climb, lock, show, story.
 *
 * - "ask" waits for everybody's number, but no longer than one clock. With
 *   fewer than two numbers there is nothing to add up, so then it waits once
 *   for four minutes: with two people that is what a trip to the restroom takes.
 * - "climb" is a timeline that is planned when it starts, from the subject and
 *   the number of people alone. Phones show it by the shared clock and stamp
 *   their own NO WAY with the second of the climb.
 * - "lock" is the second and a half after either of them. It shares its step()
 *   with the moment before it, so a number or a NO WAY that is on its way still
 *   counts. The earliest stamp wins, whenever it arrives, and until then
 *   nobody is told who it was: only that somebody said it.
 * - "show" was worked out once and plays by itself. "story" stays until
 *   everybody has heard it.
 *
 * Secret: everybody's number until the show, and who asked for another subject.
 */

import { z } from "zod";
import type { Rng } from "@/game/rng";
import { defineRules, refuse, type PlayerId, type Table } from "@/hub/contract";
import { fairTime, pay, standings, zeros, type Scores } from "@/party/rules";
import { mostOf, subject, type Kind, type Subject } from "./content";
import { drawDeck } from "./deck";
import {
  ASK_SECONDS,
  BACK_SECONDS,
  FIRST_ASK_SECONDS,
  FIRST_LEAD,
  LEAD,
  LOCK_SECONDS,
  LOOK_SECONDS,
  MISSES,
  NO_STORY_SECONDS,
  nopesNeeded,
  outcome,
  PATIENCE_SECONDS,
  planClimb,
  ROUNDS,
  rungAt,
  SETTLE_SECONDS,
  showTimes,
  STORY_SECONDS,
  timesOf,
  type Climb,
  type Pace,
  type Shown,
  wildFrom,
} from "./engine";

export interface State {
  phase: "ask" | "lock" | "climb" | "show" | "story" | "over";
  /** What "lock" came after. */
  from: "ask" | "climb";
  /** The subject, from 1. */
  n: number;
  /** All subjects of this game, and after them the spares. */
  deck: string[];
  /** So many spares have been used. */
  used: number;
  /** This subject is here because somebody said "Not this one" to another. */
  instead: boolean;
  numbers: Record<PlayerId, number>;
  /** "Not this one." */
  nopes: PlayerId[];
  /** Everybody's number is in, and the short clock is running. */
  go: boolean;
  /** Fewer than two numbers: the long clock is running. */
  patient: boolean;
  /** The long clock ran out as well, and nothing has been counted since. The second time, it is over. */
  empty: boolean;
  /** How many numbers in a row each of us has missed. */
  missed: Record<PlayerId, number>;
  gone: PlayerId[];
  /** Who is in this count, from the left, and who was here and isn't. */
  in: PlayerId[];
  out: PlayerId[];
  climb: Climb | null;
  /** The second of the climb at which it stopped. */
  at: number;
  calls: Record<PlayerId, number>;
  result: Shown | null;
  /** How many times each of us has had the most with a number that takes some believing. */
  wild: Record<PlayerId, number>;
  scores: Scores;
}

export type Move =
  /** My own number. Can be sent again until the count begins. */
  | { type: "number"; n: number }
  /** "Not this one." */
  | { type: "nope" }
  /** NO WAY. `at` is the second of the climb on the phone's own playhead when the thumb came down. */
  | { type: "noway"; at: number };

export interface View {
  phase: State["phase"];
  /** The subject, from 1, and how many there are. */
  n: number;
  of: number;
  /** What the points of this one are multiplied by: 1, and 3 for the last. */
  times: number;
  subject: {
    id: string;
    kind: Kind;
    ask: string;
    /** For claimStart() and unitOf() in told.ts. */
    have: string;
    unit: string;
    /** The highest number that can be entered, and whether that is because there are only so many. */
    most: number;
    only: boolean;
    /** From this number on the button says "I can explain". Null if there is no such number. */
    wild: number | null;
    /** You may go and look. */
    look: boolean;
    /** What everybody asks whoever has the most. Null until the show. */
    tell: string | null;
  };
  /** Ask: whose number is in. */
  ready: PlayerId[];
  /** Ask: who is still counting. */
  counting: PlayerId[];
  /** Ask: that was everybody, and the count begins in a moment. */
  go: boolean;
  /** Ask: fewer than two numbers, and the game waits for as long as it takes. */
  patient: boolean;
  /** Ask: this one replaces another that somebody would rather not answer. */
  instead: boolean;
  /** Ask: "Not this one" can still be tapped, and how many people have to. */
  nope: { open: boolean; need: number };
  /** From the climb on: who is in the count, and who was here and isn't. */
  in: PlayerId[];
  out: PlayerId[];
  /** From the climb on. For the shared clock, and never to be printed ahead of it. */
  climb: Climb | null;
  /** In the lock after the climb: somebody has said NO WAY. Who and when comes with the show. */
  stopped: boolean;
  scores: Scores;
  /** Only on my own phone. */
  mine?: { number: number | null; nope: boolean; in: boolean; /** The second of the climb at which I hit it. */ called: number | null };
  /** From the show on. */
  show: Shown | null;
}

const topic = (s: State): Subject => subject(s.deck[s.n - 1]);
const here = (s: State): PlayerId[] => Object.keys(s.scores).filter((id) => !s.gone.includes(id));
/** Whom the ask waits for. Whoever missed the last two is left in peace, unless that leaves fewer than two of us. */
function awaited(s: State): PlayerId[] {
  const awake = here(s).filter((id) => (s.missed[id] ?? 0) < MISSES);
  return awake.length >= 2 && !s.patient ? awake : here(s);
}
/** What the count is allowed to know about it. */
const paceOf = (t: Subject): Pace => ({ typ: t.typ, spread: t.spread, most: mostOf(t) });
const counting = (s: State): PlayerId[] => awaited(s).filter((id) => s.numbers[id] === undefined);
const answered = (s: State): number => here(s).filter((id) => s.numbers[id] !== undefined).length;

function ask(s: State, table: Table): State {
  if (here(s).length < 2) return over(s);
  s.phase = "ask";
  s.from = "ask";
  s.numbers = {};
  s.nopes = [];
  s.instead = false;
  s.go = false;
  s.patient = false;
  s.in = [];
  s.out = [];
  s.climb = null;
  s.at = 0;
  s.calls = {};
  s.result = null;
  table.markSeen([s.deck[s.n - 1]]);
  table.timer((s.n === 1 && !s.used ? FIRST_ASK_SECONDS : ASK_SECONDS) + (topic(s).look ? LOOK_SECONDS : 0));
  return s;
}

function over(s: State): State {
  s.phase = "over";
  return s;
}

/** Enough of us would rather not. */
function refused(s: State): boolean {
  return s.nopes.length >= nopesNeeded(here(s).length) && spares(s) > 0;
}

/** Puts a spare where this subject was. The step changes with `used`, so numbers for the old one don't count for the new one. */
function swap(s: State, table: Table): State {
  s.deck[s.n - 1] = s.deck[ROUNDS + s.used];
  s.used++;
  ask(s, table);
  s.instead = true;
  return s;
}
const spares = (s: State): number => s.deck.length - ROUNDS - s.used;

/** After every change to who is here and whose number is in. */
function hurry(s: State, table: Table): State {
  if (s.phase !== "ask" || s.go || answered(s) < 2) return s;
  const back = s.patient;
  s.patient = false;
  if (!counting(s).length) {
    s.go = true;
    table.timer(SETTLE_SECONDS, { steady: true });
  } else if (back) table.timer(BACK_SECONDS);
  return s;
}

/** The asking is over: count, or wait for a second number. */
function begin(s: State, table: Table): State {
  const ids = here(s).filter((id) => s.numbers[id] !== undefined);
  if (ids.length < 2) {
    s.phase = "ask";
    s.go = false;
    s.patient = true;
    table.timer(PATIENCE_SECONDS, { steady: true });
    return s;
  }
  s.phase = "climb";
  s.from = "climb";
  s.empty = false;
  s.in = ids;
  s.out = here(s).filter((id) => !ids.includes(id));
  for (const id of here(s)) s.missed[id] = ids.includes(id) ? 0 : (s.missed[id] ?? 0) + 1;
  s.climb = planClimb(paceOf(topic(s)), ids.length, table.rng, s.n === 1 ? FIRST_LEAD : LEAD);
  table.timer(s.climb.end, { steady: true });
  return s;
}

function lock(s: State, table: Table): State {
  s.phase = "lock";
  table.timer(LOCK_SECONDS, { steady: true });
  return s;
}

function show(s: State, table: Table): State {
  s.phase = "show";
  const result = outcome({ ids: s.in, numbers: s.numbers, climb: s.climb!, calls: s.calls, ended: s.at, times: timesOf(s.n) });
  const [top, ...others] = result.most;
  const wild = top !== undefined && !others.length && s.numbers[top] >= (wildFrom(paceOf(topic(s))) ?? Infinity);
  if (wild) s.wild[top] = (s.wild[top] ?? 0) + 1;
  s.result = { ...result, times: showTimes(result), wild: wild ? s.wild[top] : 0 };
  table.timer(s.result.times.end, { steady: true });
  return s;
}

export default defineRules<State, Move, View>({
  moves: z.discriminatedUnion("type", [
    z.object({ type: z.literal("number"), n: z.number().int().min(0).max(999) }),
    z.object({ type: z.literal("nope") }),
    z.object({ type: z.literal("noway"), at: z.number().min(0).max(120) }),
  ]),

  start(table) {
    return ask(
      {
        phase: "ask",
        from: "ask",
        n: 1,
        deck: drawDeck(table.rng, table.seen, table.seats.filter((x) => !x.gone).length),
        used: 0,
        instead: false,
        numbers: {},
        nopes: [],
        go: false,
        patient: false,
        empty: false,
        missed: {},
        gone: table.seats.filter((x) => x.gone).map((x) => x.id),
        in: [],
        out: [],
        climb: null,
        at: 0,
        calls: {},
        result: null,
        wild: {},
        scores: zeros(table.seats),
      },
      table,
    );
  },

  move(s, me, move, table) {
    const asking = s.phase === "ask" || (s.phase === "lock" && s.from === "ask");
    if (move.type === "number") {
      if (!asking) return refuse("Too late for this one.");
      const most = mostOf(topic(s));
      if (move.n > most && topic(s).most !== undefined) return refuse(`There are only ${most}. Nice try.`);
      s.numbers[me] = Math.min(move.n, most);
      s.missed[me] = 0;
      return hurry(s, table);
    }
    if (move.type === "nope") {
      if (s.phase !== "ask") return refuse("Too late. This one stays.");
      if (!spares(s)) return refuse("No more swaps tonight. This one stays.");
      if (!s.nopes.includes(me)) s.nopes.push(me);
      return refused(s) ? swap(s, table) : s;
    }
    if (!s.climb || (s.phase !== "climb" && !(s.phase === "lock" && s.from === "climb"))) return refuse("Too late. It's over.");
    if (!s.in.includes(me)) return refuse("You're not in this one.");
    if (s.calls[me] !== undefined) return s;
    const now = (s.phase === "lock" ? s.at : 0) + (table.clock?.elapsed ?? 0);
    // However long it took to get here: nobody else has stopped the count meanwhile, or this one was first.
    const at = Math.min(fairTime(move.at, now, { behind: s.climb.end }), s.climb.end);
    if (rungAt(s.climb, at) < 0) return refuse("Wait for a number first.");
    s.calls[me] = at;
    if (s.phase === "lock") return s;
    s.at = now;
    return lock(s, table);
  },

  timeout(s, table) {
    if (s.phase === "ask") {
      if (s.go) return begin(s, table);
      if (!s.patient) return lock(s, table);
      // Four minutes, and still nobody to add up with.
      if (s.empty || !spares(s)) return over(s);
      s.empty = true;
      return swap(s, table);
    }
    if (s.phase === "climb") {
      s.at = Math.min(table.clock?.elapsed ?? 0, s.climb!.end);
      return lock(s, table);
    }
    if (s.phase === "lock") return s.from === "ask" ? begin(s, table) : show(s, table);
    if (s.phase === "show") {
      pay(s.scores, s.result!.gained);
      s.phase = "story";
      table.timer(s.result!.most.length ? STORY_SECONDS : NO_STORY_SECONDS);
      return s;
    }
    if (s.phase === "story") {
      // One person has nothing between them and anybody. The last picture stays what it was.
      if (s.n >= ROUNDS || here(s).length < 2) return over(s);
      s.n++;
      return ask(s, table);
    }
    return s;
  },

  roster(s, table) {
    s.gone = table.seats.filter((x) => x.gone).map((x) => x.id);
    // Whoever comes late starts level with whoever is last.
    const last = Math.min(...here(s).map((id) => s.scores[id]));
    for (const x of table.seats) s.scores[x.id] ??= Number.isFinite(last) ? last : 0;
    if (s.phase !== "ask" && !(s.phase === "lock" && s.from === "ask")) return s;
    for (const id of s.gone) delete s.numbers[id];
    s.nopes = s.nopes.filter((id) => !s.gone.includes(id));
    if (here(s).length < 2) return over(s);
    // With fewer of us it takes fewer to say no.
    if (s.phase === "ask" && refused(s)) return swap(s, table);
    return hurry(s, table);
  },

  view(s, me) {
    const t = topic(s);
    const asking = s.phase === "ask" || (s.phase === "lock" && s.from === "ask");
    const shown = s.phase === "show" || s.phase === "story" || s.phase === "over";
    return {
      phase: s.phase,
      n: s.n,
      of: ROUNDS,
      times: timesOf(s.n),
      subject: { id: t.id, kind: t.kind, ask: t.ask, have: t.have, unit: t.unit, most: mostOf(t), only: t.most !== undefined, wild: wildFrom(paceOf(t)), look: !!t.look, tell: shown ? t.tell : null },
      ready: asking ? here(s).filter((id) => s.numbers[id] !== undefined) : [],
      counting: asking ? counting(s) : [],
      go: s.phase === "ask" && s.go,
      patient: s.phase === "ask" && s.patient,
      instead: asking && s.instead,
      nope: { open: s.phase === "ask" && spares(s) > 0, need: nopesNeeded(here(s).length) },
      in: s.in,
      out: s.out,
      climb: s.climb,
      stopped: s.phase === "lock" && s.from === "climb" && Object.keys(s.calls).length > 0,
      scores: s.scores,
      ...(me ? { mine: { number: s.numbers[me] ?? null, nope: s.nopes.includes(me), in: s.in.includes(me), called: s.calls[me] ?? null } } : {}),
      show: shown ? s.result : null,
    };
  },

  step: (s) => (s.phase === "over" ? "over" : s.phase === "lock" ? (s.from === "ask" ? `ask:${s.n}:${s.used}` : `climb:${s.n}`) : s.phase === "ask" ? `ask:${s.n}:${s.used}` : `${s.phase}:${s.n}`),

  /** During the climb, everybody who may stop it: the phone buzzes when it begins, and the thumb is wanted. */
  waiting(s) {
    if (s.phase === "ask") return counting(s);
    return s.phase === "climb" ? s.in.filter((id) => !s.gone.includes(id)) : [];
  },

  scores: (s) => s.scores,

  results: (s, seats) => (s.phase === "over" ? standings(s.scores, seats) : null),

  /**
   * Plays like somebody who knows the others a little: an ordinary number, a
   * guess at everybody else's, and NO WAY when the count has passed it. It is
   * asked again and again during the climb. Used by the tests; computers don't
   * sit at this table, because they have never had a cat.
   */
  bot(view, me, rng, table) {
    if (!view.mine) return null;
    const { typ } = subject(view.subject.id);
    if (view.phase === "ask") {
      if (view.mine.number !== null) return null;
      return { type: "number", n: Math.min(view.subject.most, Math.round(typ * -Math.log(1 - rng()))) };
    }
    if (view.phase !== "climb" || !view.climb || !view.mine.in || view.mine.called !== null) return null;
    const t = table.clock?.elapsed ?? 0;
    const rung = rungAt(view.climb, t - 0.4);
    const sure = always(`${me}:${table.gameNo}:${view.n}:${view.subject.id}`);
    const guess = (view.mine.number ?? 0) + (view.in.length - 1) * typ * (0.7 + 0.7 * sure());
    return rung >= 0 && view.climb.claims[rung] > guess ? { type: "noway", at: t } : null;
  },
});

/** A die that always falls the same way for the same moment, so that a bot can be asked twice. */
function always(key: string): Rng {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822519) + 0x6d2b79f5;
    h ^= h >>> 13;
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
}
