/**
 * Hang On To Me. Everybody secretly grabs a boat's rope or somebody else.
 * Chains that end at a boat ride; the rest stay in the lake.
 *
 * A ride goes: grab, (call), lock, show. "lock" is one second in which nothing
 * can be changed on screen any more but taps that were already on their way
 * still count, which is why it shares its step() with the moment before it.
 * With a call there are two of them: one before the captain counts, one after.
 *
 * On phones alone (`table.pocket`) the points and the last picture stay up a
 * little longer, and nobody waits for a phone that has been lying on the bar
 * for two rides.
 */

import { z } from "zod";
import { pickOne } from "@/game/rng";
import { defineRules, refuse, type PlayerId, type Table } from "@/hub/contract";
import { names, pay, present, standings, zeros, type Scores } from "@/party/rules";
import { armOrder, barred, isBoat, LAP_SECONDS, linger, ride, showTimes, TWO_BOATS_FROM, type Hold, type Ride, type Sign } from "./engine";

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
/** On phones alone: after so many rides in a row without a tap, nobody waits for that phone any more. Its first tap puts an end to that. */
const AWAY_AFTER = 2;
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
  /** Has left the game. What they hold still counts; nobody waits for them. */
  gone: PlayerId[];
  last: Record<PlayerId, Hold>;
  /** Hands on each rope when the captain looked. */
  counted: Record<"boat" | "boat2", number> | null;
  boats: 1 | 2;
  result: (Ride & { order: PlayerId[] }) | null;
  scores: Scores;
  /** Only on phones alone: how many rides in a row a phone has said nothing. */
  quiet?: Record<PlayerId, number>;
}

/** After the captain's call, grabbing what you already have is saying that you're staying. */
export type Move = { type: "grab"; on: string };

export interface View {
  phase: State["phase"];
  ride: number;
  rides: number;
  sign: Sign;
  times: number;
  boats: 1 | 2;
  /** Hands are off for a moment, and the captain is about to say how many he counts. */
  counting: boolean;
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
const signOf = (n: number): Sign => SIGNS[n] ?? null;
const callComes = (s: State) => s.from === "grab" && s.ride >= CALL_FROM && Object.keys(s.holds).length > 0;
const here = (s: State) => Object.keys(s.scores).filter((id) => !s.gone.includes(id));
/** Who hasn't said anything yet since the last question. */
const undecided = (s: State) => here(s).filter((id) => (s.from === "call" ? !s.sure.includes(id) : s.holds[id] === undefined));

/** Whoever everybody else is waiting for. A phone that has been lying on the bar for a while isn't one of them, but its owner is still asked. */
const awaited = (s: State) => undecided(s).filter((id) => (s.quiet?.[id] ?? 0) < AWAY_AFTER);

/** Once everybody has answered, a short clock: enough to change your mind, not enough to get bored. Steady, so that nobody can add to it: no screen shows it, and fifteen seconds more would be fifteen seconds of nothing. */
function settle(s: State, table: Table): void {
  if ((s.phase !== "grab" && s.phase !== "call") || s.settling || !here(s).length || awaited(s).length) return;
  s.settling = true;
  table.timer(SETTLE_SECONDS, { steady: true });
}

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
  const result = ride(s.holds, signOf(s.ride), timesOf(s.ride));
  s.result = { ...result, order: armOrder(s.holds, result) };
  for (const id of s.quiet ? here(s) : []) if (s.holds[id] === undefined) s.quiet![id] = (s.quiet![id] ?? 0) + 1;
  table.timer(showTimes(s.result, signOf(s.ride)).end + (table.pocket ? linger(s.result) : 0), { steady: true });
  return s;
}

export default defineRules<State, Move, View>({
  moves: z.object({ type: z.literal("grab"), on: z.string().max(12) }),

  start(table) {
    return open(
      {
        phase: "grab",
        from: "grab",
        ride: 1,
        holds: {},
        sure: [],
        settling: false,
        gone: table.seats.filter((x) => x.gone).map((x) => x.id),
        last: {},
        counted: null,
        boats: table.seats.length >= TWO_BOATS_FROM ? 2 : 1,
        result: null,
        scores: zeros(table.seats),
        ...(table.pocket ? { quiet: {} } : {}),
      },
      table,
    );
  },

  move(s, me, move, table) {
    if (s.phase === "show" || s.phase === "over") return refuse("Too late, the boat is leaving.");
    const { on } = move;
    const known = on === "boat" || (on === "boat2" && s.boats === 2) || s.holds[me] === on || table.seats.some((x) => x.id === on && !x.gone);
    if (!known) return refuse("There's nobody there to grab.");
    if (on === me) return refuse("You can't hold on to yourself. Nice try.");
    if (barred(s.last, me) === on) return refuse(isBoat(on) ? "Your hands are still wet. Grab a person." : `You held on to ${names([on], table.seats)} last time.`);
    s.holds[me] = on;
    if (s.quiet) delete s.quiet[me];
    if (s.from === "call" && !s.sure.includes(me)) s.sure.push(me);
    settle(s, table);
    return s;
  },

  roster(s, table) {
    s.gone = table.seats.filter((x) => x.gone).map((x) => x.id);
    if (s.phase === "grab" || s.phase === "call") {
      // Whoever has hold of somebody who left with empty hands gets to choose again.
      const dropped = Object.keys(s.holds).filter((id) => s.gone.includes(s.holds[id]) && s.holds[s.holds[id]] === undefined);
      for (const id of dropped) delete s.holds[id];
      s.sure = s.sure.filter((id) => !dropped.includes(id));
      // Somebody leaves when the table has waited for them long enough, so there is seldom much left of the clock.
      if (dropped.length && table.clock && table.clock.total - table.clock.elapsed < CALL_SECONDS) {
        s.settling = false;
        table.timer(CALL_SECONDS);
      }
      settle(s, table);
    }
    return s;
  },

  timeout(s, table) {
    if (s.phase === "grab" || s.phase === "call") return lock(s, table);
    if (s.phase === "lock") return callComes(s) ? call(s, table) : show(s, table);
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
      sign: signOf(s.ride),
      times: timesOf(s.ride),
      boats: s.boats,
      counting: s.phase === "lock" && callComes(s),
      in: s.from === "call" ? s.sure : Object.keys(s.holds),
      counted: s.counted,
      scores: s.scores,
      ...(me ? { mine: s.holds[me], sure: s.sure.includes(me), barred: barred(s.last, me) } : {}),
      ...(open && s.result ? { show: { holds: s.holds, result: s.result } } : {}),
    };
  },

  step: (s) => (s.phase === "lock" ? `${s.from}:${s.ride}` : `${s.phase}:${s.ride}`),

  waiting(s) {
    return s.phase === "grab" || s.phase === "call" ? undecided(s) : [];
  },

  scores: (s) => s.scores,

  results(s, seats) {
    if (s.phase !== "over") return null;
    return { ...standings(s.scores, seats), ...(s.quiet ? { after: LAP_SECONDS } : {}) };
  },

  bot(view, me, rng, table) {
    const others = present(table.seats).filter((id) => id !== me && id !== view.barred);
    const ropes = (view.boats === 2 ? (["boat", "boat2"] as const) : (["boat"] as const)).filter((b) => b !== view.barred);
    const some = (): Hold | null => (ropes.length && (rng() < 0.32 || !others.length) ? pickOne(ropes, rng) : others.length ? pickOne(others, rng) : null);
    let on: Hold | null = null;
    if (view.phase === "grab" && view.mine === undefined) on = some();
    if (view.phase === "call" && !view.sure) {
      const nobody = !view.counted?.boat && !view.counted?.boat2;
      on = nobody && ropes.length && rng() < 0.5 ? pickOne(ropes, rng) : (view.mine ?? some());
    }
    return on ? { type: "grab", on } : null;
  },
});
