/**
 * Your Problem Now. Everybody has a tower of trays. Drop one of two things on
 * yours so that it just about stands; then all towers slide one seat to the
 * right and lean further on the way.
 *
 * A round goes: drop, (lock), show. In "drop" one hook swings the same way on
 * every phone, planned here and shown from the shared clock. The phone says at
 * which second its thumb came down, and where the hook hung at that second is
 * where the thing lands. "lock" is two more seconds for taps that are still on
 * their way; it shares its step() with "drop" and only comes when somebody
 * hasn't let go. "show" is worked out once and played by all phones together:
 * the creaking stops, towers stand or fall, and then they slide.
 *
 * Two things are secret while the hook swings: what somebody has just dropped,
 * which only their own phone knows, and what everybody will hold in the next
 * round. That is known to nobody but the neighbor on their left, whose tower
 * they are about to get. The person it is about finds out when it is too late.
 */

import { z } from "zod";
import { defineRules, refuse, type PlayerId, type Table } from "@/hub/contract";
import { rowOf } from "@/party/row";
import { clamp, pay, standings, zeros, type Scores } from "@/party/rules";
import {
  deal,
  dropSeconds,
  falling,
  FINALE,
  freshTower,
  land,
  LAST_TIMES,
  letGo,
  LIMIT,
  LOCK_SECONDS,
  PULL,
  push,
  REACH,
  resolve,
  rightOf,
  ROUNDS,
  SHOW,
  swingOf,
  weightOf,
  type Drop,
  type Pair,
  type Show,
  type Swing,
  type Tower,
} from "./engine";
import { headline } from "./told";

/** After so many rounds without a tap nobody waits for that phone any more, until it taps again. */
const AWAY_AFTER = 2;
/** The hub may call time a blink early. More than this many seconds left: somebody pressed Skip. */
const EARLY = 0.5;
/** The bot lets go at least this long before the hook stops. */
const BOT_MARGIN = 0.3;

export interface State {
  phase: "drop" | "lock" | "show" | "over";
  /** From 1. */
  round: number;
  /** Everybody who is here, from the left end of the bar to the right. */
  row: PlayerId[];
  /** What everybody will hold in all eight rounds. */
  deal: Record<PlayerId, Pair[]>;
  /** What stands in front of whom as the round begins. */
  towers: Record<PlayerId, Tower>;
  swing: Swing;
  drops: Record<PlayerId, Drop>;
  /** Rounds in a row without a tap. */
  missed: Record<PlayerId, number>;
  /** Not waited for in this round, or skipped. The waiter plays for them and lets nothing fall. */
  away: PlayerId[];
  show: Show | null;
  scores: Scores;
}

/** `i`: which of the two. `at`: the second of the round, on the phone's own playhead, at which the thumb came down. */
export type Move = { type: "drop"; i: 0 | 1; at: number };

export interface Mine {
  /** My two things. */
  hand: Pair;
  /** What I have let go of, and what that does to my tower. Whether it stands is for the show. */
  drop: (Drop & { missed: boolean; lean: number }) | null;
  /** Who gets my tower. */
  right: PlayerId;
  /** What they will hold when it gets there. Null in the last round, when it is nothing, and in the first, which has enough to look at. */
  theirs: Pair | null;
}

export interface View {
  phase: State["phase"];
  round: number;
  rounds: number;
  /** What points are multiplied by in this round. */
  times: number;
  /** Everybody who is here, left to right. */
  row: PlayerId[];
  away: PlayerId[];
  /** Who has let go. */
  done: PlayerId[];
  /** One hook, the same for all: feed it to swingAt() with the playhead. */
  swing: Swing;
  /** How long the hook swings in this round, in seconds. */
  window: number;
  /** What stands in front of whom, before this round's drop. */
  towers: Record<PlayerId, Tower>;
  /** From the moment the creaking starts. Its clock is SHOW, or FINALE after the last drop. */
  show: Show | null;
  scores: Scores;
  /** Only on my own phone, and only if I'm still at the bar. */
  mine?: Mine;
}

const handOf = (s: State, id: PlayerId): Pair => s.deal[id][s.round - 1];
/** Who the round is waiting for. */
const slow = (s: State): PlayerId[] => (s.phase === "drop" || s.phase === "lock" ? s.row.filter((id) => !s.drops[id] && !s.away.includes(id)) : []);

/** Brings the row up to date with who is here. Whoever left takes their tower along; whoever is back gets a fresh tray. */
function seat(s: State, table: Table): void {
  s.row = rowOf(table.seats);
  for (const id of Object.keys(s.towers))
    if (!s.row.includes(id)) {
      delete s.towers[id];
      delete s.drops[id];
    }
  for (const id of s.row) {
    s.towers[id] ??= freshTower();
    s.deal[id] ??= deal([id], table.rng)[id];
    s.scores[id] ??= 0;
  }
}

function open(s: State, table: Table): State {
  seat(s, table);
  if (s.row.length < 2) return over(s, table);
  s.phase = "drop";
  s.swing = swingOf(s.round, table.rng);
  s.drops = {};
  s.show = null;
  const awake = table.seats.filter((x) => x.connected).map((x) => x.id);
  s.away = s.row.filter((id) => (s.missed[id] ?? 0) >= AWAY_AFTER || !awake.includes(id));
  // A timeline, and not a deadline: where the hook hangs is worked out from it. The phones draw what is left of it themselves.
  table.timer(dropSeconds(s.round), { steady: true });
  return s;
}

function show(s: State, table: Table): State {
  s.phase = "show";
  for (const id of s.row) s.missed[id] = s.drops[id] ? 0 : (s.missed[id] ?? 0) + 1;
  s.show = resolve({ round: s.round, row: s.row, towers: s.towers, hands: Object.fromEntries(s.row.map((id) => [id, handOf(s, id)])), drops: s.drops, away: s.away });
  table.timer((s.show.finale ? FINALE : SHOW).end, { steady: true });
  return s;
}

function over(s: State, table: Table): State {
  s.phase = "over";
  table.timer(null);
  return s;
}

/** Once everybody we wait for has let go there is nothing to wait for: no drop can be taken back. */
const look = (s: State, table: Table): State => (Object.keys(s.drops).length > 0 && (s.phase === "drop" || s.phase === "lock") && slow(s).length === 0 ? show(s, table) : s);

export default defineRules<State, Move, View>({
  moves: z.object({ type: z.literal("drop"), i: z.union([z.literal(0), z.literal(1)]), at: z.number().min(0).max(60) }),

  start(table) {
    const row = rowOf(table.seats);
    return open({ phase: "drop", round: 1, row, deal: deal(row, table.rng), towers: {}, swing: { period: 1, phase: 0 }, drops: {}, missed: {}, away: [], show: null, scores: zeros(table.seats) }, table);
  },

  move(s, me, move, table) {
    if (s.phase !== "drop" && s.phase !== "lock") return refuse("Too late. Everything is creaking already.");
    if (!s.row.includes(me)) return refuse("You're not at the bar right now.");
    if (s.drops[me]) return refuse("That one is already on its way down.");
    // The phone's own second counts, however late the news gets here: it has shown its owner where the thing landed.
    s.drops[me] = { i: move.i, x: letGo(s.swing, s.round, move.at) };
    s.away = s.away.filter((id) => id !== me);
    return look(s, table);
  },

  timeout(s, table) {
    // Skipped, and not run out: whoever hadn't let go yet is looked after like somebody who is away, so that nobody gets paid for pressing a button.
    if (table.clock && table.clock.total - table.clock.elapsed > EARLY) s.away.push(...slow(s));
    if (s.phase === "drop") {
      s.phase = "lock";
      table.timer(LOCK_SECONDS, { steady: true });
      return s;
    }
    if (s.phase === "lock") return show(s, table);
    if (s.phase !== "show" || !s.show) return s;
    pay(s.scores, s.show.gained);
    if (s.round >= ROUNDS) return over(s, table);
    s.towers = s.show.next;
    s.round++;
    return open(s, table);
  },

  roster(s, table) {
    // The show goes on with everybody who was in it. The next round counts again.
    if (s.phase !== "drop" && s.phase !== "lock") return s;
    seat(s, table);
    if (s.row.length < 2) return over(s, table);
    return look(s, table);
  },

  view(s, me) {
    const drop = me === null ? undefined : s.drops[me];
    const landed = me !== null && drop && s.towers[me] ? land(s.towers[me], handOf(s, me)[drop.i], drop.x) : null;
    const right = me !== null && s.row.includes(me) ? rightOf(s.row, me) : null;
    return {
      phase: s.phase,
      round: s.round,
      rounds: ROUNDS,
      times: s.round >= ROUNDS ? LAST_TIMES : 1,
      row: s.row,
      away: s.away,
      done: Object.keys(s.drops),
      swing: s.swing,
      window: dropSeconds(s.round),
      towers: s.towers,
      show: s.show,
      scores: s.scores,
      ...(me !== null && right !== null
        ? { mine: { hand: handOf(s, me), drop: drop && landed ? { ...drop, missed: landed.missed, lean: landed.lean } : null, right, theirs: s.round > 1 ? (s.deal[right][s.round] ?? null) : null } }
        : {}),
    };
  },

  step: (s) => (s.phase === "lock" ? `drop:${s.round}` : `${s.phase}:${s.round}`),

  // Nobody during the lock: phones that are too late needn't buzz.
  waiting: (s) => (s.phase === "drop" ? slow(s) : []),

  scores: (s) => s.scores,

  results(s, seats) {
    return s.phase === "over" ? standings(s.scores, seats, headline(s.scores, seats) ?? undefined) : null;
  },

  /**
   * Plays like somebody sensible with a drink in the other hand: looks at what
   * the neighbor will hold, sends a mean tower to light hands and a decent one
   * to heavy ones, and is some hundredths of a second off.
   */
  bot(view, me, rng, table) {
    const { mine, swing } = view;
    if (!mine || mine.drop || (view.phase !== "drop" && view.phase !== "lock")) return null;
    const { lean } = view.towers[me];
    const strong = mine.theirs !== null && Math.max(...mine.theirs.map(weightOf)) > 2;
    const want = Math.sign(lean || rng() - 0.5) * LIMIT * (strong || view.away.includes(mine.right) ? 0.2 : 0.85);
    const plans = ([0, 1] as const).map((i) => {
      const piece = mine.hand[i];
      const x = clamp((want - lean) / (PULL * weightOf(piece)), -0.85, 0.85);
      const after = lean + push(piece, x);
      return { i, x, cost: Math.abs(after - want) + (falling(after) ? 50 : 0) - (strong ? weightOf(piece) : 0) };
    });
    const { i, x } = plans[0].cost <= plans[1].cost ? plans[0] : plans[1];
    // The next time after a moment's thought that the hook comes past there.
    const from = (table.clock && view.phase === "drop" ? table.clock.elapsed : 0) + 0.8 + rng() * 1.5;
    const turn = Math.asin(x / REACH) / (2 * Math.PI);
    const way = rng() < 0.5 ? turn : 0.5 - turn;
    const next = (Math.ceil(from / swing.period + swing.phase - way) + way - swing.phase) * swing.period;
    // Too late for that one? Then the last time it did.
    const missed = Math.max(0, Math.ceil((next - (view.window - BOT_MARGIN)) / swing.period));
    return { type: "drop", i, at: clamp(next - missed * swing.period + (rng() + rng() - 1) * 0.12, 0, view.window) };
  },
});
