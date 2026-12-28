/**
 * There's a Pie Coming. Everybody at once: eat a snack, duck, or throw a pie
 * that lands some rounds later. Everybody can see how long a pie still needs,
 * except the head it is over.
 *
 * A round goes: pick, lock, show. "lock" shares its step() with "pick", so that
 * a tap that was already on its way still counts. The show is worked out once,
 * when hands are off, and every phone plays it by showTimes() in engine.ts.
 *
 * What is a secret: how long a pie still needs, which kind it is and whose it
 * is, from the head it is over; and in the last round also that there is one.
 * view(state, null) is sent to every phone, so nothing about pies in the air is
 * in it. `look` has the other heads only. The clocks, the step names and the
 * length of the show depend on nothing but what everybody has seen.
 */

import { z } from "zod";
import { pickOne } from "@/game/rng";
import { defineRules, refuse, type PlayerId, type Refusal, type Table } from "@/hub/contract";
import { pay, present, standings, zeros, type Scores } from "@/party/rules";
import { AWAY_AFTER, inHand, isLast, KINDS, over, settle, showTimes, stillLands, timesOf, type Act, type Kind, type Outcome, type Pie } from "./engine";
import { HANDS_OFF, headline, whyNot } from "./told";

/** The first round explains the buttons, the second is the first with something to look up at, and in the last one the lights go out. The rest is for whoever can't decide. */
export const pickSeconds = (round: number): number => (round === 1 ? 24 : round === 2 || isLast(round) ? 18 : 14);
/** Everybody is in: a last chance to change your mind. */
export const CLOSING_SECONDS = 2;
export const LOCK_SECONDS = 1.2;
/** Somebody has left, and a pie was about to go their way. Whoever has to choose again gets this long. */
const AGAIN_SECONDS = 7;

export interface Show extends Omit<Outcome, "flinched"> {
  /** Who ducked at nothing, and how many times that is by now. */
  flinched: { id: PlayerId; times: number }[];
}

/** A pie that went over somebody's head and into the wall behind them. */
export interface Miss {
  at: PlayerId;
  kind: Kind;
}

export interface State {
  phase: "pick" | "lock" | "show" | "over";
  round: number;
  /** Everybody who was dealt in, in the order they sit. */
  row: PlayerId[];
  pies: Pie[];
  acts: Record<PlayerId, Act>;
  /** Everybody has answered, and the short clock is running. */
  closing: boolean;
  /** Who ducked last round and can't now, and which of them ducked at nothing. */
  knees: PlayerId[];
  jumpy: PlayerId[];
  /** Rounds in a row without an answer. */
  missed: Record<PlayerId, number>;
  /** How many times each has ducked at nothing. */
  flinches: Record<PlayerId, number>;
  /** Every pie that has missed so far, and behind whom. */
  wall: Miss[];
  /** What the last show left on whose face. Gone when the next one is over. */
  worn: Record<PlayerId, Kind[]>;
  gone: PlayerId[];
  show: Show | null;
  scores: Scores;
}

export type Move = Act;

/** What I can do right now. The words for a "no" are in told.ts. */
export interface Can {
  /** Always, except in the round after a duck. */
  duck: boolean;
  /** up: mine is still in the air. late: it wouldn't land any more. */
  pies: Record<Kind, "yes" | "up" | "late">;
  /** Whom I can throw at: everybody but me and whoever is away. */
  at: PlayerId[];
}

export interface Mine {
  /** What I have chosen. Can be changed until hands are off. */
  act: Act | null;
  /** How many pies are over my own head. Null in the last round: nobody is told. */
  coming: number | null;
  can: Can;
}

/** A pie over somebody else's head. */
export interface Seen {
  kind: Kind;
  /** 0: it lands this round. Otherwise so many rounds later. */
  left: number;
  /** I threw it. Whose the others are comes out when they land. */
  mine: boolean;
}

export interface View {
  phase: State["phase"];
  round: number;
  /** Dark, and everything counts double. */
  last: boolean;
  times: number;
  closing: boolean;
  /** Who has answered. */
  in: PlayerId[];
  /** Whose knees need this round off. */
  knees: PlayerId[];
  /** Who hasn't answered for a while: nobody waits for them or throws at them. Empty if that is everybody. */
  away: PlayerId[];
  scores: Scores;
  flinches: Record<PlayerId, number>;
  /** What is on the wall behind everybody, oldest first. Like the scores, as of the end of the last show. */
  wall: Miss[];
  /** What the last show left on whose face, for one round. Also as of the end of that show. */
  worn: Record<PlayerId, Kind[]>;
  /** From the moment hands are off. Play it by showTimes(show, last). */
  show?: Show;
  /** Only on my own phone, while there is something to choose. */
  mine?: Mine;
  /** Only while a thumb is held down. The pies over everybody else, whoever lands first in front. My own head isn't in here. */
  look?: Record<PlayerId, Seen[]>;
}

const here = (s: State): PlayerId[] => s.row.filter((id) => !s.gone.includes(id));
/** Whose phone has been silent for a while. */
const silent = (s: State): PlayerId[] => here(s).filter((id) => s.missed[id] >= AWAY_AFTER);
/** The same, unless it is all of them: then they are talking, and the game waits for them as it did before. */
const away = (s: State): PlayerId[] => (silent(s).length < here(s).length ? silent(s) : []);
const awake = (s: State): PlayerId[] => here(s).filter((id) => !away(s).includes(id));
const undecided = (s: State): PlayerId[] => awake(s).filter((id) => !s.acts[id]);

function canOf(s: State, me: PlayerId): Can {
  return {
    duck: !s.knees.includes(me),
    pies: Object.fromEntries(KINDS.map((k) => [k, !stillLands(k, s.round) ? "late" : inHand(s.pies, me, k) ? "yes" : "up"])) as Can["pies"],
    at: awake(s).filter((id) => id !== me),
  };
}

function open(s: State, table: Table): State {
  s.phase = "pick";
  s.acts = {};
  s.closing = false;
  s.show = null;
  table.timer(pickSeconds(s.round));
  return s;
}

/** Everybody who is awake has answered. The short clock is steady, so that nobody can add fifteen seconds of nothing to it. */
function close(s: State, table: Table): void {
  if (s.phase !== "pick" || s.closing || undecided(s).length) return;
  s.closing = true;
  table.timer(CLOSING_SECONDS, { steady: true });
}

function reveal(s: State, table: Table): State {
  const { round, pies, acts, knees, jumpy, scores, flinches } = s;
  const all = here(s);
  const { pies: up, flinched, ...out } = settle({ round, pies, acts, here: all, away: away(s), knees, jumpy, scores, flinches }, table.rng);
  s.phase = "show";
  s.pies = up;
  s.show = { ...out, flinched: flinched.map((id) => ({ id, times: (flinches[id] ?? 0) + 1 })) };
  s.knees = all.filter((id) => acts[id]?.type === "duck");
  s.jumpy = flinched;
  for (const id of all) if (!acts[id]) s.missed[id]++;
  table.timer(showTimes({ landings: out.landings, flinched }, isLast(round)).end, { steady: true });
  return s;
}

/** The show is over: what it was worth goes on the board, what missed stays on the wall, and what hit stays on for a round. */
function count(s: State): void {
  if (s.phase !== "show" || !s.show) return;
  pay(s.scores, s.show.won);
  for (const { id, times } of s.show.flinched) s.flinches[id] = times;
  s.worn = {};
  for (const { at, how, pies } of s.show.landings) {
    if (how === "ducked") s.wall.push(...pies.map((p) => ({ at, kind: p.kind })));
    if (how === "hit") s.worn[at] = pies.map((p) => p.kind);
  }
}

export default defineRules<State, Move, View>({
  moves: z.discriminatedUnion("type", [
    z.object({ type: z.literal("snack") }),
    z.object({ type: z.literal("duck") }),
    z.object({ type: z.literal("throw"), pie: z.enum(["cream", "frozen"]), at: z.string().max(12) }),
  ]),

  start(table) {
    const zero = zeros(table.seats);
    return open(
      {
        phase: "pick",
        round: 1,
        row: table.seats.map((x) => x.id),
        pies: [],
        acts: {},
        closing: false,
        knees: [],
        jumpy: [],
        missed: { ...zero },
        flinches: { ...zero },
        wall: [],
        worn: {},
        gone: table.seats.filter((x) => x.gone).map((x) => x.id),
        show: null,
        scores: zero,
      },
      table,
    );
  },

  move(s, me, move, table): State | Refusal {
    if (s.phase !== "pick" && s.phase !== "lock") return refuse(HANDS_OFF);
    const no = whyNot(move, me, canOf(s, me), s.round);
    if (no) return refuse(no);
    // The first one back after all of them were talking: the others are right there, so they are waited for again.
    if (silent(s).length === here(s).length) for (const id of here(s)) s.missed[id] = 0;
    s.missed[me] = 0;
    s.acts[me] = move;
    close(s, table);
    return s;
  },

  roster(s, table) {
    const left = table.seats.filter((x) => x.gone).map((x) => x.id);
    for (const id of s.gone) if (!left.includes(id)) s.missed[id] = 0;
    s.gone = left;
    if (s.phase === "over") return s;
    if (here(s).length < 2) {
      count(s);
      s.phase = "over";
      table.timer(null);
      return s;
    }
    if (s.phase === "show") return s;
    // What they threw stays up there. What was about to be thrown at them goes to somebody else.
    for (const id of left) delete s.acts[id];
    const spoiled = Object.entries(s.acts).flatMap(([id, act]) => (act.type === "throw" && left.includes(act.at) ? [id] : []));
    // Too late to ask again: then it is a snack.
    if (s.phase === "lock") for (const id of spoiled) s.acts[id] = { type: "snack" };
    else if (spoiled.length) {
      for (const id of spoiled) delete s.acts[id];
      const time = table.clock ? table.clock.total - table.clock.elapsed : 0;
      if (s.closing || time < AGAIN_SECONDS) table.timer(AGAIN_SECONDS);
      s.closing = false;
    }
    close(s, table);
    return s;
  },

  timeout(s, table) {
    if (s.phase === "pick") {
      s.phase = "lock";
      table.timer(LOCK_SECONDS, { steady: true });
    } else if (s.phase === "lock") reveal(s, table);
    else if (s.phase === "show") {
      count(s);
      if (isLast(s.round)) s.phase = "over";
      else {
        s.round++;
        open(s, table);
      }
    }
    return s;
  },

  view(s, me) {
    const choosing = s.phase === "pick" || s.phase === "lock";
    const all = here(s);
    return {
      phase: s.phase,
      round: s.round,
      last: isLast(s.round),
      times: timesOf(s.round),
      closing: s.closing,
      in: choosing ? all.filter((id) => s.acts[id]) : [],
      knees: choosing ? s.knees : [],
      away: away(s),
      scores: s.scores,
      flinches: s.flinches,
      wall: s.wall,
      worn: s.worn,
      ...(!choosing && s.show ? { show: s.show } : {}),
      ...(me && choosing
        ? {
            mine: { act: s.acts[me] ?? null, coming: isLast(s.round) ? null : over(s.pies, me).length, can: canOf(s, me) },
            look: Object.fromEntries(
              all
                .filter((id) => id !== me)
                .map((id) => [
                  id,
                  over(s.pies, id)
                    .map((p) => ({ kind: p.kind, left: p.lands - s.round, mine: p.by === me }))
                    .sort((a, b) => a.left - b.left),
                ]),
            ),
          }
        : {}),
    };
  },

  step: (s) => (s.phase === "lock" ? `pick:${s.round}` : `${s.phase}:${s.round}`),

  waiting: (s) => (s.phase === "pick" ? undecided(s) : []),

  scores: (s) => s.scores,

  results(s, seats) {
    if (s.phase !== "over") return null;
    const end = standings(s.scores, seats);
    return { ...end, headline: headline(end, s.flinches, seats) };
  },

  /** Somebody sensible who can't count: a bit nervous, a bit greedy, and fond of whoever is in front. */
  bot(view, me, rng, table) {
    const { mine } = view;
    if (view.phase !== "pick" || !mine || mine.act) return null;
    const { can, coming } = mine;
    if (can.duck && coming !== 0 && rng() < (coming === null ? 0.45 : coming > 1 ? 0.6 : 0.42)) return { type: "duck" };
    const pies = KINDS.filter((k) => can.pies[k] === "yes");
    const at = can.at.filter((id) => present(table.seats).includes(id));
    if (!pies.length || !at.length || rng() < 0.4) return { type: "snack" };
    const best = Math.max(...at.map((id) => view.scores[id] ?? 0));
    const target = pickOne(rng() < 0.4 ? at.filter((id) => (view.scores[id] ?? 0) === best) : at, rng);
    return { type: "throw", pie: pickOne(pies, rng), at: target };
  },
});
