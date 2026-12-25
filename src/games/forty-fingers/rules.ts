/**
 * Forty Fingers. The answer to every question is a number, and the family has
 * to show it together on all its fingers, without a word. Everybody sees what
 * is wrong, everybody may change once, and nobody may say who does.
 *
 * A question goes: ask, stare, report (fill, lock), count. On the last one
 * the gong is a secret, so the stare runs into "fuse", which no screen can
 * time, and then "gong". A question about the house itself goes on: "tally"
 * is the biggest hand counting the real thing, and "truth" is what that does
 * to the plates.
 *
 * The game is played with hands and eyes. Phones are only asked afterwards
 * what their owner held up at the gong, and at the start, so that the TV can
 * say who moved. If somebody's phone stays silent, anybody may answer for
 * them: everybody saw it.
 */

import { z } from "zod";
import { randInt, shuffle, type Rng } from "@/game/rng";
import { defineRules, refuse, type PlayerId, type Results, type Seat, type Table } from "@/hub/contract";
import { present } from "@/party/rules";
import { deal, draw, type Deck, type Question } from "./draw";
import {
  askTimes,
  blameOf,
  choices,
  countOf,
  countTimes,
  entries,
  FREEZE,
  glueFor,
  INTRO,
  PLATES_EACH,
  QUESTIONS,
  remarks,
  SECRET,
  settle,
  stareTimes,
  stickiness,
  truthTimes,
  TWO_TEAMS_FROM,
  type Entry,
  type Kind,
  type Remark,
  type Round,
  type Rule,
  type Told,
  type Tower,
} from "./engine";
import { endLine, nobodySaid, TEAMS } from "./lines";

/** Two taps: at the gong, and before. */
const REPORT_SECONDS = 10;
/** Everybody but one has answered. They may still be picking their phone up. */
const HURRY_SECONDS = 6;
/** Whoever has given their first number gets at least this long for the second question, however late it is. */
const SECOND_SECONDS = 5;
/** For the phones that stayed silent, anybody may answer. */
const FILL_SECONDS = 7;
/** This many silent questions in a row, and the others are asked straight away. */
const SILENT_TWICE = 2;
/** Nothing on any screen changes, but a tap that was on its way still counts, and so does a second thought. */
const LOCK_SECONDS = 1;
/** The same when everybody is in before the time is up. Whoever was last has only just been told that a wrong number can be put right. */
const SETTLE_SECONDS = 3;
/** For the biggest hand to run, count and come back; or only to look around. */
const RUN_SECONDS = { away: 32, here: 20 };
/** Still no number. Now any phone will do. */
const LATE_SECONDS = 8;
/** There is a number. Anybody who doesn't believe it has this long. */
const DOUBT_SECONDS = 5;
/** Then it's counted once more, and that's that. */
const AGAIN_SECONDS = { away: 20, here: 12 };
/** Nobody counted. The TV says so and moves on. */
const SHRUG_SECONDS = 3;
/** A Skip this early was meant for the clock before. */
const STRAY_SECONDS = 0.7;

export type Phase = "intro" | "ask" | "stare" | "fuse" | "gong" | "report" | "fill" | "lock" | "count" | "tally" | "truth" | "over";

/** Somebody is counting the real thing. */
export interface Run {
  /** The biggest hand. Null if there is nobody to send: then any phone will do from the start. */
  runner: PlayerId | null;
  /** "run": no number yet. "doubt": there is one, and anybody may send the counter back. "again": the counter is counting once more. */
  stage: "run" | "doubt" | "again";
  /** Nobody has come back with a number: every phone may give one now. */
  late: boolean;
  /** Time is up. Taps that were on their way still count. */
  closing: boolean;
  /** The number, whose it is, and whether it has been counted twice. */
  counted: { n: number; by: PlayerId; twice: boolean } | null;
  doubter: PlayerId | null;
}

export interface State {
  phase: Phase;
  /** Which question, from 1. */
  q: number;
  /** Goes up when a question is thrown back because the room changed. */
  again: number;
  /** Which team everybody is on. All 0 for one family. */
  side: Record<PlayerId, 0 | 1>;
  teams: boolean;
  /** Who is in the room. */
  here: PlayerId[];
  /** Whose fingers count for this question, by side. */
  hands: PlayerId[][];
  deck: Deck;
  question: Question | null;
  /** Who can't change on this question. A secret until the count: only their own phone says so. */
  glued: PlayerId[];
  told: Record<PlayerId, Told>;
  /** Who has answered for themselves. */
  own: PlayerId[];
  /** Whose number anybody may give. */
  open: PlayerId[];
  /** Gave a number when the time was as good as up. The count waits for their second answer. */
  second: PlayerId[];
  /** For how many questions in a row each phone has been silent. */
  silent: Record<PlayerId, number>;
  /** The clock has been cut short for the last one. */
  hurry: boolean;
  /** A stray Skip has been let go already in this question. */
  hasty?: boolean;
  run: Run | null;
  towers: Tower[];
  round: Round | null;
  /** What everybody did, question by question. */
  log: Record<PlayerId, (Entry | null)[]>;
  /** How far off each side was, question by question. Null if nobody ever found out. */
  past: (number | null)[][];
  blamed: PlayerId[];
}

export type Move =
  /** "I held up n at the gong, and `from` when the hands went up." The second half may come later. */
  | { type: "held"; n: number; from?: number }
  /** "Grandma held up n." Only for those who haven't said so themselves. */
  | { type: "for"; who: string; n: number }
  /** "There are n of them." */
  | { type: "counted"; n: number }
  /** "Never. Count again." */
  | { type: "doubt" };

export interface SideView {
  ids: PlayerId[];
  /** Ten for each of them. */
  fingers: number;
  plates: number;
  /** This many of them, from the top, have been put back together. */
  patched: number;
}

export interface View {
  phase: Phase;
  q: number;
  of: number;
  /** One family, or two teams: Salt (0) and Pepper (1). */
  sides: SideView[];
  /** Null before the first question and after the last. */
  question: {
    kind: Kind;
    text: string;
    /** For a sum: its parts, to be stacked with a plus between them. */
    lines: string[];
    rule: Rule | null;
    /** How many people on each side have glue on their hands. Everybody may know that, but not who. */
    glue: number;
    /** 2 for the last question: plates count double. */
    times: number;
    /** Nobody knows when the gong comes. */
    secret: boolean;
    /** What one person can hold up: the buttons on the phone. 0 to 10, or 0 to 5 and 10 to 15. */
    choices: number[];
    /** For a room question: somewhere else in the house. */
    away: boolean;
    /** What the counter is told. Only once the hands are down. */
    counting: string | null;
  } | null;
  /** Who has answered everything. */
  in: PlayerId[];
  /** Whose number anybody may give now. */
  missing: PlayerId[];
  /** The show: worked out before it starts. Without the answer while somebody still has to count. */
  round: Round | null;
  run: Run | null;
  /** With the answer: what the parts of a sum were worth, and a line for "says who?". */
  worth: number[];
  note: string | null;
  past: State["past"];
  /** On my own phone. */
  mine?: Told;
  /** On my own phone, from the sign to the gong: my hands are glued. */
  glued?: boolean;
  /** False for somebody who arrived in the middle of a question. */
  playing?: boolean;
  /** Once it is over. */
  end?: {
    /** With two teams. Null for a real tie. */
    winner: 0 | 1 | null;
    remarks: Remark[];
  };
}

/* ------------------------------------------------------------------ */
/* Who is who                                                          */
/* ------------------------------------------------------------------ */

const everyone = (s: State): PlayerId[] => s.hands.flat();
const missing = (s: State): PlayerId[] => everyone(s).filter((id) => s.told[id] === undefined);
/** Has tapped once, and is looking at the second question. */
const halfway = (s: State, id: PlayerId): boolean => s.own.includes(id) && s.told[id]?.from === undefined;
/** Hasn't tapped twice yet. Whoever was answered for doesn't have to any more, but may. */
const slow = (s: State): PlayerId[] => everyone(s).filter((id) => s.told[id] === undefined || halfway(s, id));
const secondsLeft = (table: Table): number => (table.clock ? table.clock.total - table.clock.elapsed : 0);

/** Puts whoever is here on their side, and evens the teams out if somebody left. */
function takeSides(s: State): PlayerId[][] {
  if (!s.teams) return [[...s.here]];
  const sides = () => [0, 1].map((k) => s.here.filter((id) => s.side[id] === k));
  let now = sides();
  while (Math.abs(now[0].length - now[1].length) > 1) {
    const from = now[0].length > now[1].length ? 0 : 1;
    s.side[now[from][now[from].length - 1]] = from ? 0 : 1;
    now = sides();
  }
  return now;
}

/* ------------------------------------------------------------------ */
/* From one step to the next                                           */
/* ------------------------------------------------------------------ */

const optionsOf = (table: Table) => ({ rules: table.options.rules !== false, hard: table.options.hard === true });

function ask(s: State, table: Table): State {
  s.phase = "ask";
  s.hands = takeSides(s);
  s.told = {};
  s.own = [];
  s.open = [];
  s.second = [];
  s.hurry = false;
  s.hasty = false;
  s.run = null;
  s.round = null;
  const opts = optionsOf(table);
  const sizes = sizesOf(s);
  const { question, used } = draw(s.deck, s.q, sizes, opts, table.rng);
  s.question = question;
  const glue = opts.rules ? glueFor(s.q, sizes) : 0;
  s.glued = s.hands.flatMap((ids) => stick(s, ids, glue, table.rng));
  table.markSeen(used);
  table.timer(askTimes(s.q, hasSign(question, glue)).end);
  return s;
}

/** Puts glue on `n` of these people's hands, whoever it was last time. */
function stick(s: State, ids: readonly PlayerId[], n: number, rng: Rng): PlayerId[] {
  const weight = (id: PlayerId) => stickiness((s.log[id] ?? []).filter((e) => e?.moved).length);
  const out: PlayerId[] = [];
  while (out.length < Math.min(n, ids.length)) {
    const left = ids.filter((id) => !out.includes(id));
    let at = rng() * left.reduce((sum, id) => sum + weight(id), 0);
    out.push(left.find((id) => (at -= weight(id)) < 0) ?? left[left.length - 1]);
  }
  return out;
}

const sizesOf = (s: State): number[] => {
  const sizes = s.hands.map((ids) => ids.length).filter((n) => n > 0);
  return sizes.length ? sizes : [1];
};
/** Something to read before the question comes up. */
const hasSign = (x: Question, glue: number): boolean => x.rule !== null || x.kind === "room" || x.times > 1 || glue > 0;

function report(s: State, table: Table): State {
  s.phase = "report";
  const awake = (id: PlayerId) => table.seats.some((x) => x.id === id && !x.gone && x.connected);
  s.open = everyone(s).filter((id) => !awake(id) || (s.silent[id] ?? 0) >= SILENT_TWICE);
  table.timer(REPORT_SECONDS);
  return collect(s, table);
}

/** Moves on as soon as nothing more can come in. */
function collect(s: State, table: Table): State {
  const late = slow(s);
  if (!late.length) return lock(s, table, SETTLE_SECONDS);
  if (s.phase === "fill") return missing(s).length || s.second.some((id) => halfway(s, id)) ? s : lock(s, table, SETTLE_SECONDS);
  // Nobody waits long for a phone that has left, or that has been silent all evening. Unless its owner has just picked it up.
  const waiting = late.filter((id) => !s.open.includes(id) || halfway(s, id));
  // Every phone was put down half a minute ago, so all of them may have gone to sleep. Then there are no others to ask, and everybody gets the time it takes to wake one.
  if (!waiting.length && !s.own.length) return s;
  if (!waiting.length) return missing(s).length ? fill(s, table) : lock(s, table, SETTLE_SECONDS);
  if (waiting.length === 1 && !s.hurry && s.own.length > 0) {
    s.hurry = true;
    table.timer(Math.min(secondsLeft(table), HURRY_SECONDS));
  }
  return s;
}

/**
 * Somebody has just given a number for the gong. "Did you change?" is what the
 * whole count is about, so they get to answer that too, also when the others
 * are done and the time is up. Once for everybody, so it always ends.
 */
function secondChance(s: State, me: PlayerId, table: Table): State {
  const enough = s.phase !== "lock" && secondsLeft(table) >= SECOND_SECONDS;
  if (s.second.includes(me) || (enough && s.phase === "report")) return s;
  s.second.push(me);
  if (s.phase === "lock") s.phase = "fill";
  if (!enough) table.timer(SECOND_SECONDS);
  return s;
}

function fill(s: State, table: Table): State {
  s.phase = "fill";
  s.open = missing(s);
  table.timer(FILL_SECONDS);
  return s;
}

function lock(s: State, table: Table, seconds = LOCK_SECONDS): State {
  s.phase = "lock";
  table.timer(seconds, { steady: true });
  return s;
}

function result(s: State): Round {
  const { kind, rule, times, truth } = s.question!;
  return settle({ sides: s.hands, told: s.told, glued: s.glued, rule, truth, guess: kind === "room", times, towers: s.towers, blamed: s.blamed });
}

function count(s: State, table: Table): State {
  s.phase = "count";
  for (const id of everyone(s)) s.silent[id] = s.own.includes(id) ? 0 : (s.silent[id] ?? 0) + 1;
  s.round = result(s);
  table.timer(countTimes(s.round, countOf(s.question!.kind, s.question!.rule, s.q)).end, { steady: true });
  return s;
}

/** Sends the biggest hand to count. */
function send(s: State, table: Table): State {
  s.phase = "tally";
  // They take their phone along, so it has to be awake.
  const up = shuffle(table.seats.filter((x) => !x.gone && x.connected && everyone(s).includes(x.id)).map((x) => x.id), table.rng);
  // The hand that counts, as the TV has just shown it.
  const hand = (id: PlayerId) => s.round!.sides.find((x) => id in x.held)?.held[id] ?? -1;
  const runner = up.length ? up.reduce((a, b) => (hand(b) > hand(a) ? b : a)) : null;
  s.run = { runner, stage: "run", late: runner === null, closing: false, counted: null, doubter: null };
  table.timer(runner === null ? LATE_SECONDS : perPlace(s, RUN_SECONDS));
  return s;
}

const perPlace = (s: State, x: { away: number; here: number }): number => (s.question!.away ? x.away : x.here);

function reveal(s: State, table: Table): State {
  s.phase = "truth";
  s.question!.truth = s.run?.counted?.n ?? null;
  s.round = result(s);
  table.timer(s.question!.truth === null ? SHRUG_SECONDS : truthTimes(s.round).end, { steady: true });
  return s;
}

function next(s: State, table: Table): State {
  const round = s.round!;
  s.towers = round.sides.map((x) => x.after);
  s.past.push(round.sides.map((x) => x.off));
  s.blamed.push(...blameOf(round));
  // JSON has no holes: whoever wasn't in on a question has a null there.
  const now = entries(round);
  for (const [id, row] of Object.entries(s.log)) row.push(now[id] ?? null);
  if (s.q < QUESTIONS) {
    s.q++;
    return ask(s, table);
  }
  s.phase = "over";
  return s;
}

/* ------------------------------------------------------------------ */
/* The end                                                             */
/* ------------------------------------------------------------------ */

/** Which team won, and by what: more plates, closer on the last question, or closer all evening. Null for one family, and for a real tie. */
function winnerOf(s: State): { side: 0 | 1; by: "plates" | "last" | "evening" } | null {
  if (!s.teams) return null;
  const [a, b] = s.towers.map((t) => t.plates);
  if (a !== b) return { side: a > b ? 0 : 1, by: "plates" };
  const closer = s.round?.closer ?? null;
  if (closer !== null) return { side: closer, by: "last" };
  const [x, y] = [0, 1].map((k) => s.past.reduce((n, off) => n + Math.abs(off[k] ?? 0), 0));
  return x === y ? null : { side: x < y ? 0 : 1, by: "evening" };
}

function finish(s: State, seats: readonly Seat[]): Results {
  // Fingers nobody was ever told about don't win anything.
  const showed = (id: PlayerId) => (s.log[id] ?? []).some((e) => e !== null);
  const silent = !seats.some((x) => showed(x.id));
  const winner = winnerOf(s);
  const places = seats.map(({ id }) => {
    const side = s.side[id] ?? 0;
    return { id, place: silent ? 1 : !showed(id) ? 3 : winner === null || winner.side === side ? 1 : 2, score: showed(id) ? s.towers[side].plates : 0 };
  });
  // No gaps: if nobody on the winning team ever reported, the others come first.
  const taken = [...new Set(places.map((p) => p.place))].sort((a, b) => a - b);
  for (const p of places) p.place = taken.indexOf(p.place) + 1;
  places.sort((a, b) => a.place - b.place);
  if (silent) return { places, headline: nobodySaid(), together: "lost" };
  const plates = s.towers.map((t) => t.plates);
  // One family is on the same side, and so are two teams that have both lost everything.
  if (winner === null && (!s.teams || plates.every((n) => n === 0))) return { places, headline: endLine(plates, null), together: plates[0] > 0 ? "won" : "lost" };
  const first = winner && places.filter((p) => p.place === 1).map((p) => p.id);
  return { places, headline: endLine(plates, first && winner && { team: TEAMS[s.side[first[0]] ?? 0], by: winner.by }) };
}

const fingers = z.number().int().min(0).max(15);

export default defineRules<State, Move, View>({
  moves: z.discriminatedUnion("type", [
    z.object({ type: z.literal("held"), n: fingers, from: fingers.optional() }),
    z.object({ type: z.literal("for"), who: z.string().max(12), n: fingers }),
    z.object({ type: z.literal("counted"), n: z.number().int().min(0).max(199) }),
    z.object({ type: z.literal("doubt") }),
  ]),

  start(table) {
    const teams = table.seats.length >= TWO_TEAMS_FROM;
    table.timer(INTRO.end, { steady: true });
    const s: State = {
      phase: "intro",
      q: 1,
      again: 0,
      side: Object.fromEntries(table.seats.map((x, i) => [x.id, teams && i % 2 ? 1 : 0])),
      teams,
      here: present(table.seats),
      hands: [],
      deck: { facts: [], parts: [], things: [], answers: [], flavors: [] },
      question: null,
      glued: [],
      told: {},
      own: [],
      open: [],
      second: [],
      silent: {},
      hurry: false,
      run: null,
      towers: [],
      round: null,
      log: Object.fromEntries(table.seats.map((x) => [x.id, []])),
      past: [],
      blamed: [],
    };
    s.hands = takeSides(s);
    s.deck = deal(table.rng, table.seen, sizesOf(s), optionsOf(table).hard);
    s.towers = s.hands.map((ids) => ({ plates: PLATES_EACH * Math.max(1, ids.length), patched: 0 }));
    return s;
  },

  move(s, me, move, table) {
    if (move.type === "counted") {
      const run = s.run;
      if (s.phase !== "tally" || !run) return refuse("Nothing to count right now.");
      if (run.stage === "doubt") return refuse("There's a number already.");
      if (run.stage === "again") {
        if (me !== run.counted?.by) return refuse("They're counting again. Point.");
        run.counted = { n: move.n, by: me, twice: true };
        return reveal(s, table);
      }
      if (me !== run.runner && !run.late) return refuse("Somebody is on their way. Point.");
      s.run = { ...run, stage: "doubt", closing: false, counted: { n: move.n, by: me, twice: false } };
      table.timer(DOUBT_SECONDS);
      return s;
    }
    if (move.type === "doubt") {
      if (s.phase !== "tally" || s.run?.stage !== "doubt") return refuse("Too late. That number stands.");
      if (!s.here.includes(s.run.counted!.by)) return refuse("They've left. That number stands.");
      s.run = { ...s.run, stage: "again", closing: false, doubter: me };
      table.timer(perPlace(s, AGAIN_SECONDS));
      return s;
    }

    if (s.phase !== "report" && s.phase !== "fill" && s.phase !== "lock") return refuse("Too late, we're already counting.");
    const can = choices(s.question!.rule);
    const who = move.type === "for" ? move.who : me;
    if (!everyone(s).includes(who)) return refuse(who === me ? "You're in from the next question on." : "They aren't in on this one.");
    if (!can.includes(move.n) || (move.type === "held" && move.from !== undefined && !can.includes(move.from))) return refuse("An open left hand is ten, a fist is nothing. That number can't be done.");
    if (move.type === "held") {
      const old = s.own.includes(me) ? s.told[me] : undefined;
      const said = old && old.n !== move.n ? (old.was ?? old.n) : old?.was;
      // Another number for the gong means asking about the change again.
      const from = move.from ?? (old?.n === move.n ? old.from : undefined);
      s.told[me] = { n: move.n, ...(from !== undefined ? { from } : {}), ...(said !== undefined ? { was: said } : {}) };
      if (!old) s.own.push(me);
      if (from === undefined) s = secondChance(s, me, table);
    } else {
      if (s.told[who] !== undefined) return refuse("Somebody already told us.");
      if (who !== me && !s.open.includes(who)) return refuse("Give them a second.");
      s.told[who] = { n: move.n };
    }
    return s.phase === "lock" ? s : collect(s, table);
  },

  timeout(s, table) {
    switch (s.phase) {
      case "intro":
        return ask(s, table);
      case "ask":
        s.phase = "stare";
        table.timer(stareTimes({ ...s.question!, teams: s.teams }).end, { steady: true });
        return s;
      case "stare":
        if (!s.question!.secret) return report(s, table);
        s.phase = "fuse";
        table.timer(0.3 + (SECRET.most - SECRET.least - 0.3) * table.rng(), { hidden: true });
        return s;
      case "fuse":
        s.phase = "gong";
        table.timer(s.teams ? FREEZE.teams : FREEZE.one, { steady: true });
        return s;
      case "gong":
        return report(s, table);
      case "report":
        return missing(s).length ? fill(s, table) : lock(s, table);
      case "fill":
        // The second half of a double Skip. It was meant for the clock before this one.
        if (!s.hasty && (table.clock?.elapsed ?? 0) < STRAY_SECONDS) {
          s.hasty = true;
          return fill(s, table);
        }
        return lock(s, table);
      case "lock":
        return count(s, table);
      case "count":
        return s.question!.kind === "room" ? send(s, table) : next(s, table);
      case "tally": {
        const run = s.run!;
        if (run.closing) return reveal(s, table);
        if (run.stage === "run" && !run.late) {
          run.late = true;
          table.timer(LATE_SECONDS);
        } else {
          run.closing = true;
          table.timer(LOCK_SECONDS, { steady: true });
        }
        return s;
      }
      case "truth":
        return next(s, table);
      case "over":
        return s;
    }
  },

  roster(s, table) {
    s.here = present(table.seats);
    for (const { id } of table.seats) {
      if (s.side[id] !== undefined) continue;
      const on = (k: 0 | 1) => s.here.filter((x) => s.side[x] === k).length;
      s.side[id] = s.teams && on(1) < on(0) ? 1 : 0;
      s.log[id] = s.past.map(() => null);
    }
    if (s.phase === "intro") s.hands = takeSides(s);
    const left = everyone(s).some((id) => !s.here.includes(id));
    const came = s.here.some((id) => !everyone(s).includes(id));
    // The number was picked for the hands in the room. If those change, so does the number.
    if (s.here.length && ((s.phase === "ask" && (left || came)) || ((s.phase === "stare" || s.phase === "fuse") && left))) {
      s.again++;
      return ask(s, table);
    }
    if (s.phase === "report" || s.phase === "fill") {
      s.open = [...new Set([...s.open, ...everyone(s).filter((id) => !s.here.includes(id))])];
      return collect(s, table);
    }
    // Whoever was counting has gone for good. The spoons are still there, or the first number stands.
    if (s.phase === "tally" && s.run!.stage === "run" && !s.run!.late && !s.here.includes(s.run!.runner!)) {
      s.run!.late = true;
      table.timer(LATE_SECONDS);
    }
    if (s.phase === "tally" && s.run!.stage === "again" && !s.here.includes(s.run!.counted!.by)) return reveal(s, table);
    return s;
  },

  /**
   * In a pause people put their hands down. So they are counted in again and
   * get the whole stare, unless the gong has been: then they know what they
   * held up. Nobody can do anything on a phone in here. The fuse of the last
   * question starts a clock of its own, and there is no way back from that.
   */
  rewind(s, { clock }) {
    if (s.phase !== "stare" || !clock) return 0;
    const { gong } = stareTimes({ ...s.question!, teams: s.teams });
    return gong !== null && clock.elapsed >= gong ? 0 : clock.elapsed;
  },

  view(s, me) {
    const { phase, question: q } = s;
    const show = phase === "count" || phase === "tally" || phase === "truth";
    const told = show && s.round !== null && s.round.truth !== null;
    const before = phase === "ask" || phase === "stare" || phase === "fuse" || phase === "gong";
    const late = slow(s);
    return {
      phase,
      q: s.q,
      of: QUESTIONS,
      sides: s.towers.map((t, i) => {
        const ids = phase === "over" ? Object.keys(s.side).filter((id) => s.side[id] === i) : (s.hands[i] ?? []);
        return { ids, fingers: ids.length * 10, plates: t.plates, patched: t.patched };
      }),
      question:
        q && phase !== "over"
          ? {
              kind: q.kind,
              text: q.text,
              lines: q.lines,
              rule: q.rule,
              glue: Math.max(...s.hands.map((ids) => ids.filter((id) => s.glued.includes(id)).length)),
              times: q.times,
              secret: q.secret,
              choices: [...choices(q.rule)],
              away: q.away,
              counting: phase === "tally" ? q.counting : null,
            }
          : null,
      in: phase === "over" ? [] : everyone(s).filter((id) => !late.includes(id)),
      missing: phase === "report" || phase === "fill" || phase === "lock" ? s.open.filter((id) => s.told[id] === undefined) : [],
      round: show ? s.round : null,
      run: phase === "tally" || phase === "truth" ? s.run : null,
      worth: told && q ? q.worth : [],
      note: told && q ? q.note : null,
      past: s.past,
      ...(me ? { mine: s.told[me], glued: before && s.glued.includes(me), playing: phase === "over" || everyone(s).includes(me) } : {}),
      ...(phase === "over" ? { end: { winner: winnerOf(s)?.side ?? null, remarks: remarks(s.log) } } : {}),
    };
  },

  step(s) {
    switch (s.phase) {
      case "ask":
      case "stare":
      case "fuse":
      case "gong":
        return `${s.phase}:${s.q}:${s.again}`;
      // One step for all three, so that a tap that was on its way when the time ran out still counts.
      case "report":
      case "fill":
      case "lock":
        return `report:${s.q}`;
      // Late and closing are still the same question.
      case "tally":
        return `tally:${s.q}:${s.run!.stage}`;
      case "intro":
      case "over":
        return s.phase;
      default:
        return `${s.phase}:${s.q}`;
    }
  },

  waiting(s) {
    if (s.phase === "report") return slow(s).filter((id) => s.here.includes(id));
    // Every phone asks, and one answer is enough.
    if (s.phase === "fill") return missing(s).length ? s.here : s.second.filter((id) => halfway(s, id) && s.here.includes(id));
    if (s.phase === "tally" && !s.run!.closing) {
      if (s.run!.stage === "run") return s.run!.late ? s.here : [s.run!.runner!];
      if (s.run!.stage === "again") return [s.run!.counted!.by];
    }
    return [];
  },

  // One family has one tower, and the TV can't show anything else. Two teams each want to know.
  scores: (s) => (s.teams ? Object.fromEntries(Object.entries(s.side).map(([id, k]) => [id, s.towers[k].plates])) : {}),

  results: (s, seats) => (s.phase === "over" ? finish(s, seats) : null),

  /**
   * Only for the tests: computer players get no seat, because there is nobody
   * to hold up their hands. A family that is roughly right most of the time.
   */
  bot(view, me, rng) {
    const { phase, question: q } = view;
    if (!q) return null;
    const some = () => q.choices[Math.min(q.choices.length - 1, 3 + randInt(rng, q.choices.length - 3))];
    if (phase === "report" || phase === "fill") {
      if (view.playing && view.mine?.from === undefined) {
        const n = view.mine?.n ?? some();
        return { type: "held", n, from: rng() < 0.6 ? n : some() };
      }
      const who = view.missing.find((id) => id !== me);
      return who ? { type: "for", who, n: some() } : null;
    }
    if (phase === "tally" && view.run && !view.run.counted) return { type: "counted", n: 4 + randInt(rng, 20) };
    if (phase === "tally" && view.run?.stage === "again") return { type: "counted", n: 4 + randInt(rng, 20) };
    return null;
  },
});
