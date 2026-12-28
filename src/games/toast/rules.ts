/**
 * Don't Poke My Toast. Everybody's own character runs off, pops up out of a
 * toaster on somebody's phone and climbs from 2 to 5. Whoever pokes it, its
 * owner gets the number it shows. After an unknown while it walks off for
 * nothing. One hand per person, and from round two on two runaways.
 *
 * A round goes: ready, run, (lock), and the tally is up while everybody gets
 * ready for the next one. After the last round the tally is a show of its own.
 *
 * - The whole round is planned when it starts and sent to the phones during
 *   the count-in. From then on nothing depends on the network: each phone knows
 *   what pops up on it and judges its own pokes.
 * - Phones send in what was poked on them two or three times a round, always
 *   everything so far. The round ends when every phone has sent its last
 *   report. "lock" is the wait for the slow ones, which is why it shares its
 *   step() with "run".
 * - A phone can't know whose finger it was. Nothing here pretends it does.
 */

import { z } from "zod";
import { defineRules, refuse, type PlayerId, type Table } from "@/hub/contract";
import { present, standings, zeros, type Scores } from "@/party/rules";
import { COUNT_IN, dashesOn, HEARD_ALL, plan, reportTimes, ROUNDS, RUN_SECONDS, showTimes, stateAt, tallyUp, timesOf, type Dash, type Runaway, type Tally, type Times } from "./engine";
import { CUT_LINE, roundLine, yourLine } from "./told";

/** Glasses out of the way, phones flat, and a word about the rules. */
const FIRST_READY_SECONDS = 45;
/** The tally, complaints, and the button for the next round. */
const READY_SECONDS = 35;
/** More than half are ready: the others get this much longer, so that seven people don't wait half a minute for the eighth. */
const NUDGE_SECONDS = { first: 20, later: 12 } as const;
/** With fewer than two there is no game, and the clock starts again. After this many times, four minutes or so, that was the game. */
export const WAITS = 7;
/** How long the last reports may take. */
export const LOCK_SECONDS = 4;
/** A phone's clock may run this much ahead of ours. */
const SKEW_SECONDS = 0.3;
/** What a phone says has been on its way for up to this long, and it can't speak for what happened since. */
const DELAY_SECONDS = 2;
/** Whoever hasn't said they are ready this many times in a row isn't waited for until they do. */
const MISSES = 2;

/** The tally of a round with the sentences that go with it. */
export interface Told extends Tally {
  /** For everybody. */
  line: string;
  /** One for each of those who played, on their own phone. None after a round that was cut short. */
  lines: Record<PlayerId, string>;
}

export interface State {
  phase: "ready" | "run" | "lock" | "final" | "over";
  /** The round that is on or coming up, from 1. */
  round: number;
  /** Whose phone is down for the round that is coming up. */
  ready: PlayerId[];
  /** How often the clock has started again because there were fewer than two. */
  waits: number;
  /** More than half are ready, and the short clock is running. */
  nudged: boolean;
  /** Rounds in a row they weren't ready for. */
  missed: Record<PlayerId, number>;
  gone: PlayerId[];
  /** Who is playing this round, in the order of the stools. Gaps close up. */
  row: PlayerId[];
  all: Runaway[];
  /** The second of the round's clock at which each was poked, by its number. */
  pokes: Record<string, number>;
  /** Up to which second of the round's clock each phone has reported. HEARD_ALL: that was its last report. */
  heard: Record<PlayerId, number>;
  /** The second at which the run ended: when its clock ran out, or somebody pressed Skip. */
  ran: number;
  /** The last round that was played. */
  tally: Told | null;
  /** Kinds of sentences that have been used: "all:close", "p1:nose". */
  said: string[];
  scores: Scores;
}

export type Move =
  /** My phone is lying down and I'm here. */
  | { type: "ready" }
  /**
   * Everything that has been poked on this phone so far in this round, as pairs
   * of the runaway's number and the second of the round's clock. `last`: there
   * is nothing more to come.
   */
  | { type: "pokes"; pokes: [number, number][]; last: boolean };

export interface View {
  phase: State["phase"];
  round: number;
  rounds: number;
  /** 2 in the last round. The numbers on the runaways have it in them already. */
  times: Times;
  /** ready: whose phone is down. */
  ready: PlayerId[];
  /** ready: the clock has run out before, because it takes two. */
  lonely: boolean;
  /** run, lock: whose phones lie on the bar, left to right. */
  row: PlayerId[];
  /** Up to and including the last finished round. During the final show still without it. */
  scores: Scores;
  /** The last finished round. ready (from round two), final and over. */
  tally: Told | null;
  /** On my own phone. */
  mine?: {
    /** run, lock: I'm playing this round. If not, I came too late and am in the next one. */
    in: boolean;
    /** run, lock: everything that pops up on this phone. */
    here: Runaway[];
    /** run, lock: every dash across this phone. */
    dashes: Dash[];
    /** run, lock: what this phone has already reported, for one that has been reloaded. */
    poked: number[];
    /** run, lock: when to send reports, in seconds of the round's clock. */
    reports: number[];
  };
}

const here = (s: State, ids: readonly PlayerId[]) => ids.filter((id) => !s.gone.includes(id));
/** The second of the round's clock. The lock begins where the run has ended. */
const second = (s: State, table: Pick<Table, "clock">) => (s.phase === "lock" ? s.ran : 0) + (table.clock?.elapsed ?? 0);

function getReady(s: State, table: Table): State {
  s.phase = "ready";
  s.ready = [];
  s.waits = 0;
  s.nudged = false;
  s.row = [];
  s.all = [];
  s.pokes = {};
  s.heard = {};
  s.ran = 0;
  table.timer(s.round === 1 ? FIRST_READY_SECONDS : READY_SECONDS);
  return s;
}

/** Who can play: ready, and the phone is still awake. Nobody's runaways should pop up on a black screen. */
const lineUp = (s: State, table: Table) => table.seats.filter((x) => !x.gone && x.connected && s.ready.includes(x.id)).map((x) => x.id);

function run(s: State, table: Table): State {
  s.phase = "run";
  s.row = lineUp(s, table);
  for (const id of present(table.seats)) s.missed[id] = s.ready.includes(id) ? 0 : (s.missed[id] ?? 0) + 1;
  s.all = plan(s.row, s.round, table.rng);
  table.timer(RUN_SECONDS, { steady: true });
  return s;
}

/** Everybody whose phone is awake is ready: no need to wait for the clock. Most of them: no need to wait for all of it. */
function hurry(s: State, table: Table): State {
  const ready = lineUp(s, table);
  if (s.phase !== "ready" || ready.length < 2) return s;
  const missing = table.seats.filter((x) => !x.gone && x.connected && (s.missed[x.id] ?? 0) < MISSES && !ready.includes(x.id));
  if (!missing.length) return run(s, table);
  const left = table.clock ? table.clock.total - table.clock.elapsed : 0;
  const nudge = s.round === 1 ? NUDGE_SECONDS.first : NUDGE_SECONDS.later;
  if (!s.nudged && ready.length > missing.length && left > nudge) {
    s.nudged = true;
    table.timer(nudge);
  }
  return s;
}

/** Works out what the round came to, once. */
function count(s: State, table: Table): Told {
  const name = (id: PlayerId) => table.seats.find((x) => x.id === id)?.name ?? "Someone";
  const end = s.phase === "lock" ? s.ran : second(s, table);
  const tally = tallyUp({ all: s.all, row: s.row, round: s.round, pokes: s.pokes, heard: s.heard, end, gone: s.gone, scores: s.scores });
  if (tally.cut) return { ...tally, line: CUT_LINE, lines: {} };
  const kinds = (who: string) => s.said.filter((k) => k.startsWith(`${who}:`)).map((k) => k.slice(who.length + 1));
  const line = roundLine(tally, name, s.round >= ROUNDS, kinds("all"));
  const mine = here(s, s.row).map((id) => ({ id, ...yourLine(tally, id, name, kinds(id)) }));
  s.said.push(`all:${line.kind}`, ...mine.map((l) => `${l.id}:${l.kind}`));
  return { ...tally, line: line.text, lines: Object.fromEntries(mine.map((l) => [l.id, l.text])) };
}

function finish(s: State, table: Table): State {
  s.tally = count(s, table);
  if (s.round >= ROUNDS) {
    s.phase = "final";
    table.timer(showTimes(s.round).end, { steady: true });
    return s;
  }
  s.scores = s.tally.after;
  s.round++;
  return getReady(s, table);
}

/** Every phone in the round has said that nothing more is coming. */
const allDone = (s: State) => here(s, s.row).every((id) => s.heard[id] === HEARD_ALL);

export default defineRules<State, Move, View>({
  moves: z.discriminatedUnion("type", [
    z.object({ type: z.literal("ready") }),
    z.object({ type: z.literal("pokes"), pokes: z.array(z.tuple([z.number().int().min(0).max(500), z.number().min(0).max(120)])).max(80), last: z.boolean() }),
  ]),

  start(table) {
    return getReady(
      {
        phase: "ready",
        round: 1,
        ready: [],
        waits: 0,
        nudged: false,
        missed: {},
        gone: table.seats.filter((x) => x.gone).map((x) => x.id),
        row: [],
        all: [],
        pokes: {},
        heard: {},
        ran: 0,
        tally: null,
        said: [],
        scores: zeros(table.seats),
      },
      table,
    );
  },

  move(s, me, move, table) {
    if (move.type === "ready") {
      if (s.phase !== "ready") return refuse("This round is already on. You're in the next one.");
      s.missed[me] = 0;
      if (!s.ready.includes(me)) s.ready.push(me);
      return hurry(s, table);
    }
    if (s.phase !== "run" && s.phase !== "lock") return refuse("That round is over.");
    if (!s.row.includes(me)) return s;
    const now = second(s, table) + SKEW_SECONDS;
    for (const [n, at] of move.pokes) {
      const r = s.all[n];
      // What was poked stays poked: the first time counts.
      if (r?.phone === me && s.pokes[n] === undefined && at <= now && stateAt(r, at) === "out") s.pokes[n] = at;
    }
    s.heard[me] = Math.max(s.heard[me] ?? 0, move.last ? HEARD_ALL : now - DELAY_SECONDS);
    return allDone(s) ? finish(s, table) : s;
  },

  timeout(s, table) {
    if (s.phase === "ready") {
      if (lineUp(s, table).length >= 2) return run(s, table);
      if (++s.waits > WAITS) s.phase = "over";
      else table.timer(READY_SECONDS);
      return s;
    }
    if (s.phase === "run") {
      s.phase = "lock";
      s.ran = table.clock?.elapsed ?? RUN_SECONDS;
      table.timer(LOCK_SECONDS, { steady: true });
      return s;
    }
    if (s.phase === "lock") return finish(s, table);
    if (s.phase === "final") {
      s.scores = s.tally?.after ?? s.scores;
      s.phase = "over";
    }
    return s;
  },

  roster(s, table) {
    s.gone = table.seats.filter((x) => x.gone).map((x) => x.id);
    for (const x of table.seats) s.scores[x.id] ??= 0;
    const live = s.phase === "run" || s.phase === "lock";
    if (present(table.seats).length < 2 && (live || s.phase === "ready")) {
      // Nobody left to play with. What the round has brought so far is theirs.
      if (live) {
        s.tally = count(s, table);
        s.scores = s.tally.after;
      }
      s.phase = "over";
      return s;
    }
    if (live && (here(s, s.row).length < 2 || allDone(s))) return finish(s, table);
    return hurry(s, table);
  },

  /** Nobody can do anything during "3, 2, 1", so after a pause it starts again. */
  rewind: (s, table) => (s.phase === "run" && (table.clock?.elapsed ?? 0) < COUNT_IN ? (table.clock?.elapsed ?? 0) : 0),

  view(s, me) {
    const live = s.phase === "run" || s.phase === "lock";
    const all = live ? s.all.filter((r) => !s.gone.includes(r.owner)) : [];
    const at = me ? s.row.indexOf(me) : -1;
    return {
      phase: s.phase,
      round: s.round,
      rounds: ROUNDS,
      times: timesOf(s.round),
      ready: here(s, s.ready),
      lonely: s.phase === "ready" && s.waits > 0,
      row: live ? s.row : [],
      scores: s.scores,
      tally: live ? null : s.tally,
      ...(me
        ? {
            mine: {
              in: live && at >= 0,
              here: all.filter((r) => r.phone === me),
              dashes: dashesOn(all, s.row, me),
              poked: live ? s.all.filter((r) => r.phone === me && s.pokes[r.n] !== undefined).map((r) => r.n) : [],
              reports: live && at >= 0 ? reportTimes(s.all, at) : [],
            },
          }
        : {}),
    };
  },

  step: (s) => (s.phase === "ready" ? `ready:${s.round}` : s.phase === "run" || s.phase === "lock" ? `run:${s.round}` : s.phase),

  /** Nobody during a round: phones would buzz, and hands are busy. */
  waiting(s) {
    if (s.phase === "ready") {
      const missing = here(s, Object.keys(s.scores)).filter((id) => !s.ready.includes(id));
      const awaited = missing.filter((id) => (s.missed[id] ?? 0) < MISSES);
      // If only those are left who have missed so much, it is up to them after all.
      return awaited.length ? awaited : missing;
    }
    if (s.phase === "lock") return here(s, s.row).filter((id) => s.heard[id] !== HEARD_ALL);
    return [];
  },

  /** None at the top of the screen while the racks are filling: it would tell how the round went before they do. */
  scores: (s) => (s.phase === "ready" && s.tally ? {} : s.scores),

  results(s, seats) {
    if (s.phase !== "over") return null;
    return s.tally ? standings(s.scores, seats) : standings(s.scores, seats, "It takes two. The toast went cold.");
  },

  /**
   * Ready at once. It has no hands, so for a round it makes up what the people
   * around this phone would have done to it: about what the simulations say.
   */
  bot(view, me, rng) {
    if (view.phase === "ready") return view.ready.includes(me) ? null : { type: "ready" };
    if (view.phase !== "lock" || !view.mine?.in) return null;
    const pokes = view.mine.here.flatMap((r): [number, number][] => {
      if (view.mine?.poked.includes(r.n) || rng() < 0.08) return [];
      const u = rng();
      const wait = (u < 0.34 ? 0 : u < 0.6 ? 1 : u < 0.93 ? 2 : 3) + 0.1 + rng() * 0.5;
      return r.open + wait < r.leaves ? [[r.n, r.open + wait]] : [];
    });
    return { type: "pokes", pokes, last: true };
  },
});
