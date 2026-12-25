/**
 * Heavy Sleeper. A bear is asleep in the living room, and the family carries
 * him to the woods on a mattress. Eight heaves; in each of them everybody taps
 * LIFT once, and only the gap between the first and the last tap matters.
 *
 * It goes: grab, then eight times (set, lift, show), signs, over.
 *
 * - "set" announces who calls it and how, "lift" is the heave itself. They
 *   share one step(). NOTHING may move, sound or change on any screen when
 *   "lift" begins or while it lasts: people would lift on that. For the same
 *   reason the clocks are steady (no countdown), the buttons light up one by
 *   one, and nobody is told that somebody has already lifted.
 * - Phones stamp their own tap: `at` is view.base + the playhead, in seconds.
 *   When the clock is replaced in the middle of a lift, `base` is where the
 *   new one began, so the time simply goes on.
 * - Nothing counts before E.LIVE, when the last button is about to light up.
 *   Such a tap is turned away and the same thumb can lift later.
 * - If the bear wakes up, nobody scores and the stretch starts again with the
 *   same caller and another call. After the second time he stays awake.
 * - "Encore": most of this table has carried him before tonight. Then he sleeps
 *   less deeply, the first count changes its rule, and the order is mixed.
 */

import { z } from "zod";
import { randInt, shuffle } from "@/game/rng";
import { defineRules, refuse, type PlayerId, type Table } from "@/hub/contract";
import { fairTime, names, pay, standings, zeros, type Scores } from "@/party/rules";
import { callOf, COUNT, drawCalls, drawTwist, kindsFor, type Called } from "./calls";
import * as E from "./engine";
import { bearLine, bearPoolOf, earlyLine, endLine, poolOf, setLine, storyOf, verdictLine, type Pool } from "./words";

export interface State {
  phase: "grab" | "set" | "lift" | "show" | "signs" | "over";
  /** Not their first time tonight. */
  encore: boolean;
  /** What each stretch asks for. */
  kinds: E.Kind[];
  /** The rule that the first count changes, in an encore. */
  twist: E.Twist | null;
  /** 1 to 8. */
  stretch: number;
  /** This stretch is being done over, because he woke up. */
  again: boolean;
  /** Heaves so far, this one included. */
  heaves: number;
  gone: PlayerId[];
  /** Who has taken hold of the mattress. */
  grabbed: PlayerId[];
  /** Seconds of this step that had passed when the running clock was started. */
  base: number;
  /** The short clock is running. */
  closing: boolean;
  /** Somebody pressed Skip before anything could happen, and was let off once. */
  nudged: boolean;
  caller: PlayerId | null;
  /** The caller did this stretch before. */
  same: boolean;
  /** Who handed them the call. */
  from: PlayerId | null;
  /** Everybody who has handed on the call for this stretch. */
  passed: PlayerId[];
  /** Everybody who has done so in this game. Once is all you get. */
  handed: PlayerId[];
  /** The id of the call, or null when nobody calls. */
  call: string | null;
  heavy: PlayerId[];
  opens: Record<PlayerId, number>;
  lifts: Record<PlayerId, number>;
  result: E.Heave | null;
  sleep: E.Sleep;
  /** Whom he turned to when he last stirred. From the paw on, it lies on their shoulder. */
  near: PlayerId | null;
  deck: Record<Called, string[]>;
  /** The seat that calls first. */
  opener: number;
  /** How often each has been the caller. */
  calls: Record<PlayerId, number>;
  /** Heaves in a row that somebody let go by while others lifted. From two on nobody waits for them. */
  idle: Record<PlayerId, number>;
  named: Record<PlayerId, { late: number; early: number }>;
  /** How far from the middle they were, heave by heave. */
  offs: Record<PlayerId, number[]>;
  /** The same for the plain count at the very start. */
  first: Record<PlayerId, number>;
  tally: Record<PlayerId, E.Tally>;
  best: number | null;
  /** Where the lists of lines begin tonight, and how many of each have been read out. */
  luck: number;
  said: Partial<Record<Pool, number>>;
  /** The signs they get at the end. */
  labels: Record<PlayerId, E.Label> | null;
  scores: Scores;
}

export type Move =
  /** Takes a corner of the mattress. Before the first heave. */
  | { type: "grab" }
  /** The caller would rather not. Before their button lights up. */
  | { type: "hand"; to: PlayerId }
  /** `at`: view.base + this phone's playhead at the moment of the touch, in "lift". */
  | { type: "lift"; at: number };

export interface View {
  phase: State["phase"];
  /** They have carried him before tonight. */
  encore: boolean;
  /** The lines for "grab", at GRAB.story. */
  story: readonly string[];
  /** The stretch, from 1, and how many there are. */
  stretch: number;
  stretches: number;
  place: string;
  /** This stretch is being done over. */
  again: boolean;
  times: 1 | 2;
  /** Seconds of this step that had passed when the running clock started: now = base + playhead. */
  base: number;
  /** Everybody the bear is carried by. Whoever has left is not in here. */
  here: PlayerId[];
  /** Grab: who has a corner. Whoever has left lets go of it. */
  grabbed: PlayerId[];
  kind: E.Kind;
  /** Who calls it and how. Null for a silent heave, and before the first. */
  call: { who: PlayerId; say: string } | null;
  /** Who has the bear's heavy end, for 1 point extra. */
  heavy: PlayerId[];
  /** `stir` is an index into STIRS. `near`: whom he has a paw or two around, if he does. `watching`: he is awake for good. All of it before `result`. */
  bear: { stir: number; wakes: number; near: PlayerId | null; watching: boolean };
  /** The TV's line of text in "set", "lift", "signs" and "over". Empty otherwise. */
  line: string;
  scores: Scores;
  /** During "show". `line` belongs to its line beat, `bearLine` to its says beat (may be empty). */
  result: (E.Heave & { line: string; bearLine: string }) | null;
  /** From "signs" on, in the order in which they go up. */
  signs: ({ id: PlayerId } & E.Label)[] | null;
  /** Only on my own phone. */
  mine?: {
    grabbed: boolean;
    /** I call this one. */
    caller: boolean;
    /** Whom I could hand the call to until my button lights up, or null. */
    handTo: PlayerId | null;
    /** My button lights up this many seconds into "lift". */
    opens: number;
    /** I have lifted, at this second. */
    lifted: number | null;
  };
}

type Seats = Pick<Table, "seats">;

const kindOf = (s: State): E.Kind => s.kinds[s.stretch - 1];
const here = (s: State): PlayerId[] => Object.keys(s.scores).filter((id) => !s.gone.includes(id));

/** Everybody whose hands can be counted on: awake, and not asleep at the wheel for two heaves. */
function playing(s: State, table: Seats): PlayerId[] {
  return table.seats.filter((x) => !x.gone && x.connected && (s.idle[x.id] ?? 0) < 2).map((x) => x.id);
}

/** How many are in on this heave: it takes more than half of them. Whoever has lifted is, also after letting two go by. */
const crowd = (s: State, table: Seats): number => new Set([...playing(s, table), ...Object.keys(s.lifts)]).size;

/* ------------------------------------------------------------------ */
/* Before tonight                                                      */
/* ------------------------------------------------------------------ */

/**
 * `seen` is shared by every room there is, so it can't simply be asked whether
 * a call was played tonight: that may have been another family. Instead each
 * character that has carried him leaves a mark (there are only 32 of them, and
 * they say nothing about a person), and it's an encore if most of this table did.
 */
const markOf = (avatar: number): string => `carried-${avatar}`;
const TONIGHT_MS = 12 * 3600e3;

function isEncore(table: Pick<Table, "seats" | "seen" | "now">): boolean {
  const back = table.seats.filter((x) => table.now - (table.seen[markOf(x.avatar)] ?? -Infinity) < TONIGHT_MS).length;
  return back * 2 > table.seats.length;
}

/* ------------------------------------------------------------------ */
/* Who calls                                                           */
/* ------------------------------------------------------------------ */

/** Whoever has called least often, going round from the opener. `not`: anybody but these. */
function nextCaller(s: State, table: Seats, not: readonly PlayerId[] = []): PlayerId | null {
  const n = table.seats.length;
  const turn = (i: number) => (i - s.opener + n) % n;
  const awake = playing(s, table);
  // Before the first heave, whoever has taken hold is surely there.
  const can = (id: PlayerId) => (!awake.includes(id) ? 2 : s.heaves === 1 && !s.grabbed.includes(id) ? 1 : 0);
  return (
    table.seats
      .map((x, i) => ({ id: x.id, i, gone: x.gone }))
      .filter((x) => !x.gone && !not.includes(x.id))
      .sort((a, b) => can(a.id) - can(b.id) || (s.calls[a.id] ?? 0) - (s.calls[b.id] ?? 0) || turn(a.i) - turn(b.i))[0]?.id ?? null
  );
}

function appoint(s: State, table: Seats): void {
  s.caller = nextCaller(s, table);
  s.same = false;
  s.from = null;
  if (s.caller) s.calls[s.caller] = (s.calls[s.caller] ?? 0) + 1;
}

/** Who would get the call if `me` handed it on now: somebody who is awake and hasn't just done the same. */
function takerFor(s: State, me: PlayerId | null, table: Seats): PlayerId | null {
  if (!me || s.caller !== me || s.handed.includes(me) || (s.phase !== "set" && s.phase !== "lift")) return null;
  const to = nextCaller(s, table, [me, ...s.passed]);
  return to && playing(s, table).includes(to) ? to : null;
}

/* ------------------------------------------------------------------ */
/* One step after the other                                            */
/* ------------------------------------------------------------------ */

function setUp(s: State, table: Table): State {
  const kind = kindOf(s);
  s.heaves++;
  s.result = null;
  s.passed = [];
  if (kind === "silent") {
    s.caller = null;
    s.from = null;
  } else if (!s.again || !s.caller || s.gone.includes(s.caller)) appoint(s, table);
  else {
    s.same = true;
    s.from = null;
  }
  if (!s.again) s.heavy = E.heavyEnd(s.scores, playing(s, table));
  s.heavy = s.heavy.filter((id) => !s.gone.includes(id));
  if (kind === "silent") s.call = null;
  else if (kind === "count") s.call = s.twist ?? COUNT.id;
  else s.call = s.deck[kind].shift() ?? COUNT.id;
  if (s.call && s.call !== COUNT.id) table.markSeen([s.call]);
  announce(s, table, E.setSeconds(kind, s.again));
  return s;
}

/** The announcement begins, or begins again: nobody has lifted, and every button is dark. */
function announce(s: State, table: Table, seconds: number): void {
  s.phase = "set";
  s.base = 0;
  s.closing = false;
  s.nudged = false;
  s.lifts = {};
  s.opens = E.openings(shuffle(here(s).filter((id) => id !== s.caller), table.rng), s.caller);
  table.timer(seconds, { steady: true });
}

function lift(s: State, table: Table): State {
  s.phase = "lift";
  table.timer(E.LIFT_SECONDS + E.LATE_SECONDS, { steady: true });
  return s;
}

/** Everybody who is here and awake has lifted: no need to wait for the clock. */
function lifted(s: State, table: Table): boolean {
  const awake = table.seats.filter((x) => !x.gone && x.connected).map((x) => x.id);
  return awake.length > 0 && awake.every((id) => s.lifts[id] !== undefined);
}

function show(s: State, table: Table): State {
  const h = E.heave({
    lifts: s.lifts,
    here: here(s),
    playing: crowd(s, table),
    caller: s.caller,
    heavy: s.heavy,
    stretch: s.stretch,
    sleep: s.sleep,
    best: s.best,
    named: s.named,
  });
  s.phase = "show";
  s.base = 0;
  s.closing = false;
  s.result = h;
  if (s.heaves === 1) table.markSeen(table.seats.filter((x) => s.lifts[x.id] !== undefined).map((x) => markOf(x.avatar)));
  table.timer(E.showTimes(h, s.stretch).end, { steady: true });
  return s;
}

/** The TV has shown it: write everything down, and on to the next stretch. */
function after(s: State, table: Table): State {
  const h = s.result!;
  const kind = kindOf(s);
  for (const pool of [poolOf(h, { kind, caller: s.caller, turn: turnOf(s) }), bearPoolOf(h)]) if (pool) s.said[pool] = (s.said[pool] ?? 0) + 1;
  pay(s.scores, h.points);
  s.sleep = { stir: h.to, wakes: s.sleep.wakes + (h.awake ? 1 : 0) };
  if (h.awake) s.near = null;
  else if (!h.watched && h.to > h.from) s.near = h.near;
  // When nobody lifts, that's nobody's fault in particular: somebody pressed Skip, or the caller lost their nerve.
  if (h.tier !== "nobody") for (const id of here(s)) s.idle[id] = h.missing.includes(id) ? (s.idle[id] ?? 0) + 1 : 0;
  // A hand on its own is always exactly in the middle, so it proves nothing.
  if (h.tier !== "few") {
    for (const { id, at } of h.strip) {
      (s.offs[id] ??= []).push(at);
      if (s.stretch === 1 && !s.encore) s.first[id] = at;
    }
  }
  const tally = (id: PlayerId) => (s.tally[id] ??= { voice: 0, backbone: 0, pillow: 0 });
  if (h.bonus) tally(h.bonus).voice++;
  if (h.near && !h.watched && !h.awake && h.to > h.from && ["paw", "hug"].includes(E.STIRS[h.to])) tally(h.near).pillow++;
  if (!s.again) for (const id of s.heavy) tally(id).backbone++;
  const { kind: what, who } = h.verdict;
  // Whoever counts can't be early on their own three: they decide when it is.
  if (what === "late" || (what === "early" && !(kind === "count" && who[0] === s.caller))) (s.named[who[0]] ??= { late: 0, early: 0 })[what]++;
  if (h.tier === "perfect") s.best = Math.min(s.best ?? 9, h.gap ?? 9);
  s.again = h.awake;
  if (!h.awake && s.stretch >= E.STRETCHES) {
    s.phase = "signs";
    s.result = null;
    s.heavy = [];
    s.caller = null;
    s.labels = E.labelsOf(Object.fromEntries(here(s).map((id) => [id, s.offs[id] ?? []])), s.first, s.tally);
    table.timer(E.signTimes(Object.keys(s.labels).length).end, { steady: true });
    return s;
  }
  if (!h.awake) s.stretch++;
  return setUp(s, table);
}

const turnOf = (s: State) => (pool: Pool) => s.luck + (s.said[pool] ?? 0);
const ending = (s: State): string => endLine({ wakes: s.sleep.wakes, stir: s.sleep.stir, helped: Object.keys(s.offs).length > 0 });

export default defineRules<State, Move, View>({
  moves: z.discriminatedUnion("type", [
    z.object({ type: z.literal("grab") }),
    z.object({ type: z.literal("hand"), to: z.string().max(12) }),
    z.object({ type: z.literal("lift"), at: z.number().min(0).max(60) }),
  ]),

  start(table) {
    const encore = isEncore(table);
    table.timer(E.GRAB.longest, { steady: true });
    return {
      phase: "grab",
      encore,
      kinds: kindsFor(table.rng, encore),
      twist: encore ? drawTwist(table.rng, table.seen) : null,
      stretch: 1,
      again: false,
      heaves: 0,
      gone: table.seats.filter((x) => x.gone).map((x) => x.id),
      grabbed: [],
      base: 0,
      closing: false,
      nudged: false,
      caller: null,
      same: false,
      from: null,
      passed: [],
      handed: [],
      call: null,
      heavy: [],
      opens: {},
      lifts: {},
      result: null,
      sleep: { stir: E.stirAtStart(encore), wakes: 0 },
      near: null,
      deck: drawCalls(table.rng, table.seen, 1 + E.WAKES),
      opener: randInt(table.rng, table.seats.length),
      calls: {},
      idle: {},
      named: {},
      offs: {},
      first: {},
      tally: {},
      best: null,
      luck: randInt(table.rng, 1000),
      said: {},
      labels: null,
      scores: zeros(table.seats),
    };
  },

  move(s, me, move, table) {
    const now = s.base + (table.clock?.elapsed ?? 0);
    if (move.type === "grab") {
      if (s.phase !== "grab") return refuse("You already have a corner. Lift it.");
      if (!s.grabbed.includes(me)) s.grabbed.push(me);
      return gather(s, table);
    }
    if (move.type === "hand") {
      // A second tap on the same button.
      if (s.passed.includes(me)) return s;
      if (s.caller !== me || (s.phase !== "set" && s.phase !== "lift")) return refuse("That isn't yours to hand on.");
      if (s.handed.includes(me)) return refuse("You've handed one on already. This one is yours.");
      if (s.phase === "lift" && (now > E.OPEN.all + E.LATE_SECONDS || Object.keys(s.lifts).length)) return refuse("Too late. This one is yours.");
      if (!playing(s, table).includes(move.to) || s.passed.includes(move.to) || move.to === me) return refuse("That one isn't free. This one is yours.");
      s.passed.push(me);
      s.handed.push(me);
      s.from = me;
      s.caller = move.to;
      s.same = false;
      s.calls[move.to] = (s.calls[move.to] ?? 0) + 1;
      announce(s, table, E.HAND_SECONDS);
      return s;
    }
    if (s.phase !== "set" && s.phase !== "lift") return refuse("Not yet. Wait for your button.");
    // The first tap is the one that counts.
    if (s.lifts[me] !== undefined) return s;
    // Phones keep such a tap to themselves. This is for the ones whose clock is off.
    if (s.phase === "set" || move.at < E.LIVE) {
      return refuse(earlyLine({ caller: s.caller && names([s.caller], table.seats), mine: s.caller === me, lit: s.phase === "lift" && move.at >= (s.opens[me] ?? E.OPEN.all) }));
    }
    s.lifts[me] = Math.round(fairTime(move.at, Math.max(now, E.OPEN.all)) * 1000) / 1000;
    if (lifted(s, table)) return show(s, table);
    if (!s.closing) {
      const pack = E.packOf(s.lifts, crowd(s, table));
      const left = s.lifts[pack?.[0] ?? me] + E.PACK_SECONDS + E.LATE_SECONDS - now;
      // Without a pack only if time is nearly up: this may be the first of them, and the others are right behind.
      if (pack || (table.clock && left > table.clock.total - table.clock.elapsed)) {
        s.closing = !!pack;
        s.base = now;
        table.timer(Math.max(0.2, left), { steady: true });
      }
    }
    return s;
  },

  timeout(s, table) {
    if (s.phase === "grab") {
      // Whoever hasn't said a word yet is not waited for, but can join in at any moment. If that is most of them,
      // they have been watching the story and not their phones, or the host has skipped it: then they get one heave to show up.
      const quiet = here(s).filter((id) => !s.grabbed.includes(id));
      for (const id of quiet) s.idle[id] = quiet.length * 2 > here(s).length ? 1 : 2;
      return setUp(s, table);
    }
    if (s.phase === "set") return lift(s, table);
    if (s.phase === "lift") {
      const now = s.base + (table.clock?.elapsed ?? Infinity);
      if (!s.nudged && now < E.NUDGE && !Object.keys(s.lifts).length) {
        s.nudged = true;
        s.base = now;
        table.timer(E.LIFT_SECONDS + E.LATE_SECONDS - now, { steady: true });
        return s;
      }
      return show(s, table);
    }
    if (s.phase === "show") return after(s, table);
    if (s.phase === "signs") {
      for (const [id, l] of Object.entries(s.labels ?? {})) if (l.type === "metronome") s.scores[id] += E.METRONOME_BONUS;
      s.phase = "over";
    }
    return s;
  },

  /** Nobody goes on calling where the doorbell cut them short. As long as no hand is up, the lift begins again. */
  rewind: (s, { clock }) => (s.phase === "lift" && !Object.keys(s.lifts).length ? (clock?.elapsed ?? 0) : 0),

  roster(s, table) {
    s.gone = table.seats.filter((x) => x.gone).map((x) => x.id);
    s.heavy = s.heavy.filter((id) => !s.gone.includes(id));
    for (const x of table.seats) {
      if (s.scores[x.id] !== undefined) continue;
      s.scores[x.id] = 0;
      s.idle[x.id] = 2;
      s.opens[x.id] = E.OPEN.all;
    }
    if (s.phase === "grab") return gather(s, table);
    if (s.phase === "set" || s.phase === "lift") {
      if (s.phase === "lift" && lifted(s, table)) return show(s, table);
      if (s.caller && s.gone.includes(s.caller)) {
        appoint(s, table);
        // Whoever has to take over gets a moment to read it, unless the heave is already on its way.
        if (!Object.keys(s.lifts).length) announce(s, table, E.HAND_SECONDS);
        else if (s.caller) s.opens[s.caller] = E.OPEN.all;
      }
    }
    return s;
  },

  view(s, me, table) {
    const kind = kindOf(s);
    const heaving = s.phase === "set" || s.phase === "lift";
    const said = heaving || s.phase === "show";
    const name = (id: PlayerId | null) => (id ? names([id], table.seats) : "Somebody");
    const caller = name(s.caller);
    const over = s.phase === "signs" || s.phase === "over";
    const wakes = s.sleep.wakes;
    const turn = turnOf(s);
    return {
      phase: s.phase,
      encore: s.encore,
      story: storyOf(s.encore),
      stretch: s.stretch,
      stretches: E.STRETCHES,
      place: E.PLACES[s.stretch - 1],
      again: s.again,
      times: E.timesOf(s.stretch),
      base: s.base,
      here: here(s),
      grabbed: s.phase === "grab" ? s.grabbed.filter((id) => !s.gone.includes(id)) : [],
      kind,
      call: said && s.caller && s.call ? { who: s.caller, say: callOf(kind, s.call).say } : null,
      heavy: s.heavy,
      bear: { stir: s.sleep.stir, wakes, near: s.near && !s.gone.includes(s.near) && s.sleep.stir >= E.STIRS.indexOf("paw") ? s.near : null, watching: E.watching(s.sleep) },
      line: heaving ? setLine({ kind, caller, from: s.from && name(s.from), again: s.again, same: s.same, last: s.stretch === E.STRETCHES, encore: s.encore }) : over ? ending(s) : "",
      scores: s.scores,
      result:
        s.phase === "show" && s.result
          ? {
              ...s.result,
              line: verdictLine(s.result, { kind, twist: kind === "count" ? s.twist : null, caller: s.caller, seats: table.seats, turn }),
              bearLine: bearLine(s.result, { wakes: wakes + (s.result.awake ? 1 : 0), stretch: s.stretch, seats: table.seats, turn }),
            }
          : null,
      signs: s.labels && E.labelOrder(s.labels).map((id) => ({ id, ...s.labels![id] })),
      ...(me
        ? { mine: { grabbed: s.grabbed.includes(me), caller: heaving && s.caller === me, handTo: takerFor(s, me, table), opens: s.opens[me] ?? E.OPEN.all, lifted: s.lifts[me] ?? null } }
        : {}),
    };
  },

  // "set" and "lift" are one step, so that no phone buzzes when the lifting starts.
  step: (s) => (s.phase === "grab" || s.phase === "signs" || s.phase === "over" ? s.phase : `${s.phase === "show" ? "show" : "heave"}:${s.heaves}`),

  // Everybody, also those who have lifted: the TV must not show that somebody has.
  waiting(s) {
    if (s.phase === "grab") return here(s).filter((id) => !s.grabbed.includes(id));
    return s.phase === "set" || s.phase === "lift" ? here(s) : [];
  },

  scores: (s) => s.scores,

  results(s, seats) {
    if (s.phase !== "over") return null;
    const table = standings(s.scores, seats);
    const top = table.places.filter((p) => p.place === 1);
    const best = top[0]?.score ?? 0;
    return { ...table, headline: best > 0 ? `${ending(s)} ${names(top.map((p) => p.id), seats)} lifted best, with ${best}.` : `${ending(s)} Nobody scored a thing.` };
  },

  /**
   * For the tests only. Computers don't sit at this table: they can't hear
   * anybody say "cheddar". They pretend the call came right after the buttons
   * went live, and lift the way people do, some of them after three.
   */
  bot(view, me, rng, table) {
    if (view.phase === "grab") return view.mine?.grabbed ? null : { type: "grab" };
    if (view.phase !== "lift" || !view.mine || view.mine.lifted !== null) return null;
    const now = view.base + (table.clock?.elapsed ?? 0);
    const habit = habitOf(me, table.gameNo) / Math.sqrt(view.stretch);
    const shaky = (rng() + rng() + rng() - 1.5) * (view.kind === "silent" ? 0.5 : view.kind === "count" ? 0.12 : 0.25);
    return { type: "lift", at: Math.min(Math.max(now, E.OPEN.all) + 0.1, Math.max(E.OPEN.all, 2.1 + habit + shaky)) };
  },
});

/** Out of five, three lift on three, one after, and one a little before. The same all game long. */
function habitOf(id: PlayerId, gameNo: number): number {
  let h = 2166136261;
  for (const c of `${id}:${gameNo}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return [0, 0, 0, 0.7, -0.15][((h ^ (h >>> 13)) >>> 0) % 5];
}

/** Once everybody has a corner, the story is told to its end and off they go. */
function gather(s: State, table: Table): State {
  const now = s.base + (table.clock?.elapsed ?? 0);
  if (s.closing || !here(s).length || !here(s).every((id) => s.grabbed.includes(id))) return s;
  s.closing = true;
  s.base = now;
  table.timer(Math.max(E.GRAB.shortest - now, E.GRAB.settle), { steady: true });
  return s;
}
