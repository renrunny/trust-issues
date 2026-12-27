/**
 * Last One Humming. A number climbs from zero toward the answer. Everybody's
 * phone hums for as long as they hold their thumb down; whoever is still
 * humming when the number passes the answer blows a fuse.
 *
 * A question goes: ready, climb, (coast), result.
 *
 * - "ready" and "climb" share one step(), so a thumb that lands just as the
 *   counter starts still counts, and the phone keeps the same pad mounted.
 * - The climb is a timeline that every screen knows in advance. Phones stamp
 *   their own release and are the judge of their own bang, which they report.
 *   The result comes BREATH seconds after the bang if every phone that was
 *   still humming has reported by then. If not, the clock runs on until
 *   PATIENCE, and a release that was on its way still counts. That is this
 *   game's "lock".
 * - "coast": everybody has let go, so the counter races up to the answer.
 *
 * Letting go is public: the whole room hears it. Who somebody expects to blow
 * a fuse is not, and only shows up in the result. That a phone has reported
 * its bang is not public either, because the TV pretends not to have noticed.
 */

import { z } from "zod";
import type { Rng } from "@/game/rng";
import { defineRules, refuse, type PlayerId, type Table } from "@/hub/contract";
import type { Voice } from "@/party";
import { allIn, fairTime, pay, standings, zeros, type Scores } from "@/party/rules";
import { question } from "./content";
import { drawDeck } from "./deck";
import {
  BOARDING,
  BREATH,
  coastSeconds,
  DARK,
  LONGEST,
  numberAt,
  outcome,
  PATIENCE,
  planClimbs,
  QUESTIONS,
  scaleOf,
  showTimes,
  soloOf,
  stoppedAt,
  timeOf,
  timesOf,
  type Outcome,
  type Solo,
  type Times,
} from "./engine";
import { voiceOf } from "./words";

const CHECK_SECONDS = 30;
const READY_SECONDS = 12;
/** The first question also has to explain the game. */
const FIRST_READY_SECONDS = 20;
/** Everyone is in: at least this long from the last thumb to the start. */
const GO_SECONDS = 2;
/** However eager the thumbs, a question stays up this long before anything moves. */
const READ_SECONDS = 6;
/** Whoever presses Skip this early in a question meant the page before it: nobody can have read this one, and a slow laptop is only just closing the curtain. */
const STRAY_SECONDS = 3;
/** Longer when the game is being explained as well, or when there is something to work out. */
const SLOW_READ_SECONDS = 8;
/** A thumb that landed in time may take this long to get here. */
const LATE_SECONDS = 1.5;
/** A phone's clock may run this much ahead of ours. */
const SKEW_SECONDS = 0.3;

/* On phones alone people are talking, and have to pick theirs up first. */
const POCKET_CHECK_SECONDS = 24;
const POCKET_READY_SECONDS = 18;
const POCKET_FIRST_READY_SECONDS = 24;
/** Whoever has sat out this many questions in a row isn't waited for any more, until they put a thumb down again. Their phone lies on the bar wide awake, so the hub can't tell. */
const POCKET_PATIENCE = 2;
/** How long the last picture stays before the hub says who won: whoever hummed best takes a bow. */
const POCKET_BOW_SECONDS = 6;

export interface State {
  phase: "check" | "ready" | "climb" | "coast" | "result" | "over";
  /** The question, from 1. */
  n: number;
  /** Ids of all seven questions, and how many seconds each climb takes. */
  deck: string[];
  climbs: number[];
  voices: Record<PlayerId, { voice: Voice; key: number }>;
  /** What came out of the sound check. False: the TV hums for them. */
  heard: Record<PlayerId, boolean>;
  gone: PlayerId[];
  /** Everyone is in, and the short clock is running. */
  go: boolean;
  /** This question has had its false start: everybody off before second 2. There is only one. */
  again: boolean;
  /** Who has a thumb down (ready), or hummed at all (from the climb on). */
  on: PlayerId[];
  /** When they let go, in seconds of the climb. */
  stops: Record<PlayerId, number>;
  /** Who walked out of the game while humming, and when. */
  quits: Record<PlayerId, number>;
  /** Whose phone has reported that it went bang. */
  banged: PlayerId[];
  guesses: Record<PlayerId, PlayerId>;
  /** The second of the climb at which the running clock started. 0 until something restarts it. */
  from: number;
  /** Somebody pressed Skip before the question could be read, or before everybody could be on. Each of them is forgiven once. */
  hasty?: boolean;
  result: Outcome | null;
  scores: Scores;
  /** Phones alone: how many questions in a row everybody has sat out. */
  idle?: Record<PlayerId, number>;
}

export type Move =
  | { type: "heard"; ok: boolean }
  /** Thumb down. */
  | { type: "hold" }
  /** Thumb up. `at` is the second of the climb on the phone's own playhead at that moment. */
  | { type: "letgo"; at: number }
  /** Still down at the bang. */
  | { type: "bang" }
  /** `at` as above, for the tap. */
  | { type: "guess"; who: string; at: number };

export interface View {
  phase: State["phase"];
  /** The question, from 1, and how many there are. */
  n: number;
  of: number;
  times: Times;
  /** The counter goes black at LIGHTS_OUT. */
  dark: boolean;
  voices: Record<PlayerId, { voice: Voice; key: number }>;
  /** Phones that can't be heard. The TV hums for them. */
  deaf: PlayerId[];
  /** During the sound check: who has answered. */
  checked: PlayerId[];
  /** Null during the sound check. */
  question: { text: string; unit: string } | null;
  /** Check and ready: everyone is in, and it starts when the clock runs out. */
  go: boolean;
  /** Ready: this is the second try, because everybody was off again before second 2. */
  again: boolean;
  /** Climb and coast: everybody who hummed on this question, in seat order. Who is not in `holding` any more has let go. */
  on: PlayerId[];
  /** Thumbs that are down right now, as far as the TV lets on: a bang only shows in the result. */
  holding: PlayerId[];
  /** Who has let go, and at which number. Null instead of the number while the counter is dark. */
  off: Record<PlayerId, number | null>;
  /** Climb and coast: the last one humming, and since when. See aloneSeconds(). */
  alone: Solo | null;
  /** Climb and coast: feed these to the engine. Never print what comes out at the bang. */
  climb: { scale: number; bangAt: number } | null;
  /** Climb: add this to the playhead to get the second of the climb. Coast: the second it starts from. */
  from: number;
  scores: Scores;
  /** Only on my own phone. `bang`: the server knows that this phone blew its fuse. */
  mine?: { holding: boolean; bang: boolean; number: number | null; guess: PlayerId | null; heard: boolean | null };
  /** From the result on. */
  result: (Outcome & { note: string | null }) | null;
}

const bangOf = (s: State) => s.climbs[s.n - 1];
const scale = (s: State) => scaleOf(question(s.deck[s.n - 1]).a, bangOf(s));
const holding = (s: State) => s.on.filter((id) => s.stops[id] === undefined && s.quits[id] === undefined && !s.gone.includes(id));
/** Which second of the climb it is. */
const second = (s: State, table: Pick<Table, "clock">) => s.from + (table.clock?.elapsed ?? 0);

/** How long people get to put their thumbs down. */
const readyTimer = (s: State, table: Table) => {
  const first = s.n === 1 && !s.again;
  table.timer(table.pocket ? (first ? POCKET_FIRST_READY_SECONDS : POCKET_READY_SECONDS) : first ? FIRST_READY_SECONDS : READY_SECONDS);
};

function ready(s: State, table: Table, again = false): State {
  s.phase = "ready";
  s.go = false;
  s.again = again;
  s.on = [];
  s.stops = {};
  s.quits = {};
  s.banged = [];
  s.guesses = {};
  s.from = 0;
  s.hasty = false;
  s.result = null;
  if (!again) table.markSeen([s.deck[s.n - 1]]);
  readyTimer(s, table);
  return s;
}

function climb(s: State, table: Table): State {
  // Everybody was on and nobody is any more: they tapped instead of holding. That gets a second try.
  if (!holding(s).length) return s.go && !s.again ? ready(s, table, true) : result(s, table);
  s.phase = "climb";
  s.hasty = false;
  table.timer(bangOf(s) + PATIENCE, { steady: true });
  return s;
}

/** After every change on the way up: is there still anything to wait for? */
function look(s: State, table: Table): State {
  if (s.phase !== "climb") return s;
  const t = second(s, table);
  const left = holding(s);
  if (!left.length) {
    if (t >= bangOf(s)) return result(s, table);
    // All of them slipped off before everybody was on: that is a false start and not a round.
    if (!s.again && Math.max(0, ...Object.values(s.stops), ...Object.values(s.quits)) < BOARDING) return ready(s, table, true);
    s.phase = "coast";
    s.from = t;
    table.timer(coastSeconds(t, bangOf(s)), { steady: true });
  } else if (left.every((id) => s.banged.includes(id))) {
    // Every phone has said how it ended. Only the rest of the held breath is left.
    const rest = bangOf(s) + BREATH - t;
    if (rest <= 0) return result(s, table);
    s.from = t;
    table.timer(rest, { steady: true });
  }
  return s;
}

function result(s: State, table: Table): State {
  s.phase = "result";
  const q = question(s.deck[s.n - 1]);
  // Somebody who walked out while humming is not blown up behind their back.
  const ids = Object.keys(s.scores).filter((id) => !s.gone.includes(id) || s.stops[id] !== undefined);
  s.result = outcome({
    truth: q.a,
    scale: scale(s),
    bangAt: bangOf(s),
    times: timesOf(s.n),
    ids,
    on: s.on.filter((id) => ids.includes(id) && s.quits[id] === undefined),
    stops: s.stops,
    quits: s.quits,
    guesses: s.guesses,
  });
  if (table.pocket) s.idle = Object.fromEntries(Object.keys(s.scores).map((id) => [id, s.on.includes(id) ? 0 : (s.idle?.[id] ?? 0) + 1]));
  table.timer(showTimes(s.result, !!q.note, table.pocket).end, { steady: true });
  return s;
}

/**
 * Everyone whose phone is awake has done their part: a short clock instead of
 * the long one. Nobody waits for a phone that is asleep; whoever picks it up
 * can still get on until second 2 of the climb.
 */
function hurry(s: State, table: Table): State {
  const awake = table.seats.filter((x) => x.connected && !((s.idle?.[x.id] ?? 0) >= POCKET_PATIENCE && !s.on.includes(x.id)));
  if (s.go || !((s.phase === "check" && allIn(awake, s.heard)) || (s.phase === "ready" && allIn(awake, s.on)))) return s;
  s.go = true;
  const read = s.phase === "check" || s.again ? 0 : s.n === 1 || question(s.deck[s.n - 1]).sum ? SLOW_READ_SECONDS : READ_SECONDS;
  table.timer(Math.max(GO_SECONDS, read - (table.clock?.elapsed ?? 0)), { steady: true });
  return s;
}

export default defineRules<State, Move, View>({
  moves: z.discriminatedUnion("type", [
    z.object({ type: z.literal("heard"), ok: z.boolean() }),
    z.object({ type: z.literal("hold") }),
    z.object({ type: z.literal("letgo"), at: z.number().min(0).max(120) }),
    z.object({ type: z.literal("bang") }),
    z.object({ type: z.literal("guess"), who: z.string().max(12), at: z.number().min(0).max(120) }),
  ]),

  start(table) {
    table.timer(table.pocket ? POCKET_CHECK_SECONDS : CHECK_SECONDS);
    return {
      phase: "check",
      n: 1,
      deck: drawDeck(table.rng, table.seen, table.options.easy === true),
      climbs: planClimbs(table.rng),
      voices: Object.fromEntries(table.seats.map((x, i) => [x.id, voiceOf(i, table.gameNo)])),
      heard: {},
      gone: [],
      go: false,
      again: false,
      on: [],
      stops: {},
      quits: {},
      banged: [],
      guesses: {},
      from: 0,
      result: null,
      scores: zeros(table.seats),
    };
  },

  move(s, me, move, table) {
    const t = second(s, table);
    if (move.type === "heard") {
      // Also later on, for the phone that turns out to be silent after all.
      s.heard[me] = move.ok;
      return hurry(s, table);
    }
    if (move.type === "hold") {
      if (s.phase !== "ready" && s.phase !== "climb") return refuse("Not yet. The next question is coming.");
      if (s.phase === "climb") {
        if (t > BOARDING + LATE_SECONDS || s.stops[me] > BOARDING) return refuse(s.stops[me] === undefined ? "Too late to start humming." : "You already let go. Sit this one out.");
        delete s.stops[me];
        delete s.quits[me];
        delete s.guesses[me];
      }
      if (!s.on.includes(me)) s.on.push(me);
      if (s.idle) s.idle[me] = 0;
      return hurry(s, table);
    }
    if (move.type === "guess") {
      const at = fairTime(move.at, t, { behind: LONGEST + PATIENCE });
      if (s.phase !== "climb" || at >= bangOf(s)) return refuse("Too late to call it.");
      if (holding(s).includes(me)) return refuse("Let go first.");
      if (s.guesses[me]) return refuse("You already called it.");
      if (s.on.filter((id) => id !== me && !((s.stops[id] ?? s.quits[id]) <= at)).length < 2) return refuse(table.pocket ? "Only one left. Look at them." : "Only one left. Look up.");
      if (!holding(s).includes(move.who)) return refuse("They already let go. Pick somebody else.");
      s.guesses[me] = move.who;
      return s;
    }
    if (move.type === "letgo" && s.phase === "ready") s.on = s.on.filter((id) => id !== me);
    if (s.phase !== "climb" || !holding(s).includes(me) || s.banged.includes(me)) return s;
    const claimed = move.type === "letgo" ? move.at : Infinity;
    if (claimed >= bangOf(s) && t >= bangOf(s) - SKEW_SECONDS) s.banged.push(me);
    else if (move.type === "letgo") s.stops[me] = fairTime(claimed, t, { behind: LONGEST + PATIENCE });
    return look(s, table);
  },

  timeout(s, table) {
    if (s.phase === "check") return ready(s, table);
    if (s.phase === "ready") {
      // Without this, one press too many would cost everybody the question. Once all thumbs are down there is nothing to lose.
      if (!s.go && !s.hasty && (table.clock?.elapsed ?? 0) < STRAY_SECONDS) {
        s.hasty = true;
        readyTimer(s, table);
        return s;
      }
      return climb(s, table);
    }
    if (s.phase === "climb") {
      const t = second(s, table);
      // The second press of an S that was pressed twice. "ready" and "climb" are one step, so the hub can't tell, and it would cost everybody a question.
      if (t < BOARDING && !s.hasty) {
        s.hasty = true;
        s.from = t;
        table.timer(bangOf(s) + PATIENCE - t, { steady: true });
        return s;
      }
      // The host pressed Skip on the way up: everyone still humming lets go right here.
      if (t < bangOf(s)) for (const id of holding(s)) s.stops[id] = t;
      return result(s, table);
    }
    if (s.phase === "coast") return result(s, table);
    if (s.phase === "result") {
      pay(s.scores, s.result?.gained ?? {});
      if (s.n >= QUESTIONS) s.phase = "over";
      else {
        s.n++;
        ready(s, table);
      }
    }
    return s;
  },

  roster(s, table) {
    const t = second(s, table);
    for (const x of table.seats.filter((x) => x.gone && !s.gone.includes(x.id) && holding(s).includes(x.id))) {
      if (s.phase === "ready") s.on = s.on.filter((id) => id !== x.id);
      if (s.phase === "climb") s.quits[x.id] = t;
    }
    s.gone = table.seats.filter((x) => x.gone).map((x) => x.id);
    table.seats.forEach((x, i) => {
      s.scores[x.id] ??= 0;
      s.voices[x.id] ??= voiceOf(i, table.gameNo);
    });
    hurry(s, table);
    return look(s, table);
  },

  view(s, me) {
    const q = s.phase === "check" ? null : question(s.deck[s.n - 1]);
    const moving = s.phase === "climb" || s.phase === "coast";
    const shown = s.phase === "result" || s.phase === "over";
    const dark = DARK.includes(s.n);
    const at = (id: PlayerId) => stoppedAt(scale(s), bangOf(s), s.stops[id]);
    return {
      phase: s.phase,
      n: s.n,
      of: QUESTIONS,
      times: timesOf(s.n),
      dark,
      voices: s.voices,
      deaf: Object.keys(s.heard).filter((id) => !s.heard[id]),
      checked: s.phase === "check" ? Object.keys(s.heard) : [],
      question: q && { text: q.q, unit: q.unit },
      go: s.go && (s.phase === "check" || s.phase === "ready"),
      again: s.again && s.phase === "ready",
      on: moving ? Object.keys(s.scores).filter((id) => s.on.includes(id)) : [],
      holding: s.phase === "ready" || moving ? holding(s) : [],
      off: moving ? Object.fromEntries(Object.keys(s.stops).map((id) => [id, dark ? null : at(id)])) : {},
      alone: moving ? soloOf(s.on, { ...s.quits, ...s.stops }) : null,
      climb: moving ? { scale: scale(s), bangAt: bangOf(s) } : null,
      from: moving ? s.from : 0,
      scores: s.scores,
      ...(me
        ? {
            mine: {
              holding: holding(s).includes(me) && !shown,
              bang: s.banged.includes(me),
              number: s.stops[me] === undefined ? null : at(me),
              guess: s.guesses[me] ?? null,
              heard: s.heard[me] ?? null,
            },
          }
        : {}),
      result: shown && s.result ? { ...s.result, note: q?.note ?? null } : null,
    };
  },

  step: (s) => (s.phase === "check" || s.phase === "over" ? s.phase : s.phase === "ready" || s.phase === "climb" ? `question:${s.n}` : `${s.phase}:${s.n}`),

  /**
   * Nobody during the climb: the hub buzzes a phone when its turn comes, and
   * that would tell everybody to look down at the moment they should look up.
   */
  waiting(s) {
    const here = Object.keys(s.scores).filter((id) => !s.gone.includes(id));
    if (s.phase === "check") return here.filter((id) => s.heard[id] === undefined);
    if (s.phase === "ready") return here.filter((id) => !s.on.includes(id));
    return [];
  },

  scores: (s) => s.scores,

  // Not a word about the winner before the curtain has opened on them. Phones alone keep the picture up for as long as this says.
  results: (s, seats) => (s.phase === "over" ? { ...standings(s.scores, seats), after: s.idle ? POCKET_BOW_SECONDS : 1.2 } : null),

  /**
   * Plays like one of five kinds of people, the same kind for a whole game. It
   * is asked again and again during the climb and answers when its moment has
   * come. Used by the tests; computers don't sit at this table, because the
   * game is about hearing somebody you know lose their nerve.
   */
  bot(view, me, _rng, table) {
    if (view.phase === "check") return view.mine?.heard === null ? { type: "heard", ok: true } : null;
    if (view.phase === "ready") return view.mine?.holding ? null : { type: "hold" };
    if (view.phase !== "climb" || !view.climb || !view.mine) return null;
    const t = view.from + (table.clock?.elapsed ?? 0);
    if (t >= view.climb.bangAt) return view.mine.holding && !view.mine.bang ? { type: "bang" } : null;
    const person = chance(`${me}:${table.gameNo}`);
    const style = Math.floor(person() * 5);
    const skill = person();
    const now = chance(`${me}:${table.gameNo}:${view.n}:${view.question?.text}`);
    if (!view.mine.holding) {
      if (view.mine.guess || view.holding.length < 2) return null;
      const off = view.mine.number === null ? 0 : timeOf(view.climb.scale, view.mine.number);
      const slow = 1 + now() * 2;
      return now() < 0.85 && t > off + slow ? { type: "guess", who: view.holding[Math.floor(now() * view.holding.length)], at: t } : null;
    }
    return t >= plan(view, me, style, skill, now) ? { type: "letgo", at: t } : null;
  },
});

/** A die that always falls the same way for the same moment, so that a bot can be asked twice. */
function chance(key: string): Rng {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822519) + 0x6d2b79f5;
    h ^= h >>> 13;
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
}

/** When this kind of person would let go, in seconds, going by what they believe the answer is. */
function plan(view: View, me: PlayerId, style: number, skill: number, die: Rng): number {
  const { scale, bangAt } = view.climb!;
  const truth = numberAt(scale, bangAt) - 1;
  const bell = die() + die() + die() - 1.5;
  const sure = die() < (view.dark || view.n === 1 ? 0.9 : 0.1 + skill * 0.2);
  // In the dark they know the answer but not the number.
  const belief = truth * Math.exp(bell * (sure ? (view.dark ? 0.35 : 0.03) : 1.1 - skill * 0.5));
  const nerve = sure ? [0.8, 0.9, 0.96, 0.9, 0.5][style] : [0.6, 0.75, 0.95, 1.1, 0.5][style];
  const mine = Math.max(1, timeOf(scale, belief * nerve) + die() * 0.4);
  // Alone with the room listening, most people want at least one more second of it.
  if (view.alone?.id === me && !sure && style !== 0) return Math.max(mine, view.alone.since + 1 + die() * 3);
  if (style !== 3) return mine;
  // The copycat goes shortly after the first other person who does.
  const others = Object.entries(view.off).filter(([id]) => id !== me);
  if (!others.length) return mine;
  const first = Math.min(...others.map(([, n]) => (n === null ? mine : timeOf(scale, n))));
  return Math.min(mine, first + 0.4 + die() * 1.2);
}
