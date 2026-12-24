/**
 * Hang On To Me. Everybody secretly grabs a boat's rope or somebody else.
 * Chains that end at a boat ride; the rest stay in the lake.
 *
 * A ride goes: grab, (call), lock, show. "lock" is one second in which nothing
 * can be changed on screen any more but taps that were already on their way
 * still count, which is why it shares its step() with the moment before it.
 */

import { z } from "zod";
import { pickOne } from "@/game/rng";
import { defineRules, refuse, type PlayerId, type Table } from "@/hub/contract";
import { allIn, names, pay, present, standings, zeros, type Scores } from "@/party/rules";
import { armOrder, barred, isBoat, ride, showTimes, TWO_BOATS_FROM, type Hold, type Ride, type Sign } from "./engine";

export const RIDES = 8;
const GRAB_SECONDS = 14;
const FIRST_GRAB_SECONDS = 24;
const CALL_SECONDS = 9;
/** Everybody is in: a last chance to change your mind. */
const SETTLE_SECONDS = 2.5;
const LOCK_SECONDS = 1;
/** The captain counts hands from this ride on. */
const CALL_FROM = 3;
const DOUBLE_FROM = 7;
const SIGNS: Record<number, Sign> = { 4: "bridge", 6: "ramp" };

export interface State {
  phase: "grab" | "call" | "lock" | "show" | "over";
  /** What "lock" came after. Old answers stop counting when this or the ride changes. */
  from: "grab" | "call";
  ride: number;
  holds: Record<PlayerId, Hold>;
  /** Who has said "I'm staying" or switched since the captain called. */
  sure: PlayerId[];
  /** Everyone is in, and the short clock has started. */
  settling: boolean;
  last: Record<PlayerId, Hold>;
  /** Hands on each rope when the captain looked. */
  counted: Record<"boat" | "boat2", number> | null;
  boats: 1 | 2;
  result: (Ride & { order: PlayerId[] }) | null;
  scores: Scores;
}

export type Move = { type: "grab"; on: string } | { type: "stay" };

export interface View {
  phase: State["phase"];
  ride: number;
  rides: number;
  sign: Sign;
  times: number;
  boats: 1 | 2;
  /** Who has grabbed something (or, after the call, made up their mind). */
  in: PlayerId[];
  counted: State["counted"];
  scores: Scores;
  /** On my own phone. */
  mine?: Hold;
  sure?: boolean;
  barred?: Hold | null;
  /** The show, once hands are off. */
  show?: { holds: Record<PlayerId, Hold>; result: Ride & { order: PlayerId[] } };
}

const timesOf = (n: number) => (n >= DOUBLE_FROM ? 2 : 1);

function open(s: State, table: Table): State {
  s.phase = "grab";
  s.from = "grab";
  s.last = s.holds;
  s.holds = {};
  s.sure = [];
  s.settling = false;
  s.counted = null;
  s.result = null;
  table.timer(s.ride === 1 ? FIRST_GRAB_SECONDS : GRAB_SECONDS);
  return s;
}

function call(s: State, table: Table): State {
  s.phase = "call";
  s.from = "call";
  s.settling = false;
  s.sure = [];
  const count = (b: "boat" | "boat2") => Object.values(s.holds).filter((h) => h === b).length;
  s.counted = { boat: count("boat"), boat2: count("boat2") };
  table.timer(CALL_SECONDS);
  return s;
}

function lock(s: State, table: Table): State {
  s.phase = "lock";
  table.timer(LOCK_SECONDS, { steady: true });
  return s;
}

function show(s: State, table: Table): State {
  s.phase = "show";
  const result = ride(s.holds, SIGNS[s.ride] ?? null, timesOf(s.ride));
  s.result = { ...result, order: armOrder(s.holds, result) };
  table.timer(showTimes(s.result.order.length).end, { steady: true });
  return s;
}

export default defineRules<State, Move, View>({
  moves: z.discriminatedUnion("type", [z.object({ type: z.literal("grab"), on: z.string().max(12) }), z.object({ type: z.literal("stay") })]),

  start(table) {
    return open(
      {
        phase: "grab",
        from: "grab",
        ride: 1,
        holds: {},
        sure: [],
        settling: false,
        last: {},
        counted: null,
        boats: table.seats.length >= TWO_BOATS_FROM ? 2 : 1,
        result: null,
        scores: zeros(table.seats),
      },
      table,
    );
  },

  move(s, me, move, table) {
    if (s.phase === "show" || s.phase === "over") return refuse("Too late, the boat is leaving.");
    if (move.type === "stay") {
      if (s.from !== "call") return refuse("Grab something first.");
    } else {
      const on = move.on;
      const known = on === "boat" || (on === "boat2" && s.boats === 2) || table.seats.some((x) => x.id === on && !x.gone);
      if (!known) return refuse("There's nobody there to grab.");
      if (on === me) return refuse("You can't hold on to yourself. Nice try.");
      if (barred(s.last, me) === on) return refuse(isBoat(on) ? "Your hands are still wet. Grab a person." : `You held on to ${names([on], table.seats)} last time.`);
      s.holds[me] = on;
    }
    if (s.from === "call" && !s.sure.includes(me)) s.sure.push(me);
    if (s.phase !== "lock" && !s.settling && allIn(table.seats, s.from === "call" ? s.sure : s.holds)) {
      s.settling = true;
      table.timer(SETTLE_SECONDS);
    }
    return s;
  },

  timeout(s, table) {
    if (s.phase === "grab" && s.ride >= CALL_FROM && Object.keys(s.holds).length > 0) return call(s, table);
    if (s.phase === "grab" || s.phase === "call") return lock(s, table);
    if (s.phase === "lock") return show(s, table);
    if (s.phase === "show") {
      pay(s.scores, s.result?.points ?? {});
      if (s.ride >= RIDES) s.phase = "over";
      else {
        s.ride++;
        open(s, table);
      }
    }
    return s;
  },

  view(s, me) {
    const open = s.phase === "show" || s.phase === "over";
    return {
      phase: s.phase,
      ride: s.ride,
      rides: RIDES,
      sign: SIGNS[s.ride] ?? null,
      times: timesOf(s.ride),
      boats: s.boats,
      in: s.from === "call" ? s.sure : Object.keys(s.holds),
      counted: s.counted,
      scores: s.scores,
      ...(me ? { mine: s.holds[me], sure: s.sure.includes(me), barred: barred(s.last, me) } : {}),
      ...(open && s.result ? { show: { holds: s.holds, result: s.result } } : {}),
    };
  },

  step: (s) => (s.phase === "lock" ? `${s.from}:${s.ride}` : `${s.phase}:${s.ride}`),

  waiting(s) {
    const ids = Object.keys(s.scores);
    if (s.phase === "grab") return ids.filter((id) => s.holds[id] === undefined);
    if (s.phase === "call") return ids.filter((id) => !s.sure.includes(id));
    return [];
  },

  scores: (s) => s.scores,

  results(s, seats) {
    return s.phase === "over" ? standings(s.scores, seats) : null;
  },

  bot(view, me, rng, table) {
    const others = present(table.seats).filter((id) => id !== me && id !== view.barred);
    const ropes = (view.boats === 2 ? (["boat", "boat2"] as const) : (["boat"] as const)).filter((b) => b !== view.barred);
    if (view.phase === "grab") {
      if (view.mine !== undefined) return null;
      if (ropes.length && (rng() < 0.32 || !others.length)) return { type: "grab", on: pickOne(ropes, rng) };
      return others.length ? { type: "grab", on: pickOne(others, rng) } : null;
    }
    if (view.phase === "call") {
      if (view.sure) return null;
      const empty = ropes.filter((b) => !view.counted?.[b]);
      if (empty.length === view.boats && rng() < 0.5) return { type: "grab", on: pickOne(empty, rng) };
      return { type: "stay" };
    }
    return null;
  },
});
