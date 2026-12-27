/**
 * Runs one game at one table: seats, clock, pause, computer players, results.
 *
 * Pure, like the games themselves. The room service (src/server/rooms.ts) and
 * the shared tests both call it, so a game behaves the same in a test as it
 * does on the TV.
 */

import type { Rng } from "@/game/rng";
import {
  isRefusal,
  type ClockInfo,
  type GameMeta,
  type GameRules,
  type Options,
  type PlayerId,
  type Results,
  type Seat,
  type Table,
  type TableInfo,
} from "./contract";
import { hasTag, withTag, type Tags } from "./tags";

/** A computer player at the table. People are looked up in the room. */
export interface BotSeat {
  name: string;
  avatar: number;
}

export interface TableState {
  gameId: string;
  /** Which game of the night this is, from 1. */
  no: number;
  seats: { id: PlayerId; bot?: BotSeat; gone?: true; /** Name and character when they left the room. */ was?: BotSeat }[];
  options: Options;
  /** Played on phones alone. */
  pocket?: true;
  /** The game's own state. */
  state: unknown;
  clock: { at: number; total: number; hidden?: true; steady?: true; breath?: true; quiet?: true; reading?: true } | null;
  /** While paused: when that was. Clocks and computer players wait. */
  pausedAt: number | null;
  /** The last pause. */
  rest?: { from: number; to: number };
  /** When the current step began. Computer players and stand-ins count from here. */
  stepAt: number;
  /** Without a TV: who has seen enough of the picture that is up, and which step it belongs to. */
  seen?: { step: string; ids: PlayerId[] };
  /** When a computer last played. */
  botAt: number;
  /** People a computer has stood in for, and when their phone had last checked in by then. */
  stood?: Record<PlayerId, number>;
  /** Tags of the last moves from each player, so that a network retry isn't played twice. */
  last: Tags;
  results: Results | null;
  /** The hub has written the results down. */
  logged?: true;
}

export interface Person {
  id: PlayerId;
  name: string;
  avatar: number;
  gone: boolean;
}

export interface TableCtx {
  now: number;
  rng: Rng;
  people: readonly Person[];
  /** When each phone last checked in (epoch ms). */
  presence: Readonly<Record<string, number>>;
  /** Stretches every clock: 1, or more for a relaxed table. */
  pace: number;
  seen?: Readonly<Record<string, number>>;
}

/** What a game asked the hub to do besides changing its state. */
export interface Effects {
  seen: string[];
}

export type TableResult =
  | { ok: true; table: TableState; changed: boolean; effects: Effects }
  | { ok: false; code: "stale" | "invalid" | "not_now" | "forbidden"; message: string };

type Rules = GameRules<unknown, unknown, unknown>;

/** A phone counts as connected if it checked in this recently. */
export const CONNECTED_MS = 15_000;
/** How long a sleeping phone gets on its turn before the computer plays for it. */
export const ASLEEP_MS = 20_000;
/** After that the table knows, and only leaves time to pick the phone up. */
const STILL_ASLEEP_MS = 7_000;
/** Without a TV the phones are on the bar, and their owners are talking. They get longer. */
const POCKET_ASLEEP_MS = 45_000;
const POCKET_STILL_ASLEEP_MS = 12_000;
/** A "time's up" is accepted this much early, to absorb clock rounding. */
const EARLY_MS = 400;
/** A computer player's thinking time, and the gap between two of them. */
const THINK_MS = 900;
const THINK_SPREAD_MS = 700;
const BOT_GAP_MS = 350;

/* ------------------------------------------------------------------ */
/* Seats                                                               */
/* ------------------------------------------------------------------ */

export function seatsOf(t: Pick<TableState, "seats" | "rest">, ctx: Pick<TableCtx, "people" | "presence" | "now">): Seat[] {
  // In a pause phones get put down and go dark. Whoever was there before it has as long to wake theirs as anybody
  // who loses the wifi. Otherwise the first person to tap after a pause would be the only one the game waits for.
  const here = (id: PlayerId) => {
    const seen = ctx.presence[id] ?? 0;
    return ctx.now - seen <= CONNECTED_MS || (!!t.rest && ctx.now - t.rest.to <= CONNECTED_MS && t.rest.from - seen <= CONNECTED_MS);
  };
  return t.seats.map((s) => {
    if (s.bot) return { id: s.id, name: s.bot.name, avatar: s.bot.avatar, bot: true, connected: true, gone: false };
    const p = ctx.people.find((x) => x.id === s.id);
    const gone = !!s.gone || !p || p.gone;
    return {
      id: s.id,
      name: p?.name ?? s.was?.name ?? "Someone",
      avatar: p?.avatar ?? s.was?.avatar ?? 0,
      bot: false,
      connected: !gone && here(s.id),
      gone,
    };
  });
}

function clockOf(t: Pick<TableState, "clock" | "pausedAt">, now: number): ClockInfo | null {
  if (!t.clock) return null;
  const left = t.clock.at - (t.pausedAt ?? now);
  return { elapsed: Math.min(t.clock.total, Math.max(0, t.clock.total - left)) / 1000, total: t.clock.total / 1000, steady: !!t.clock.steady };
}

/** What view() and bot() may know. A hidden clock stays hidden from both, so that neither can give it away. */
export function infoOf(t: TableState, ctx: Pick<TableCtx, "people" | "presence" | "now">): TableInfo {
  return { now: ctx.now, seats: seatsOf(t, ctx), options: t.options, gameNo: t.no, pocket: !!t.pocket, clock: t.clock?.hidden ? null : clockOf(t, ctx.now) };
}

/* ------------------------------------------------------------------ */
/* Calling the rules                                                   */
/* ------------------------------------------------------------------ */

interface Call {
  table: Table;
  /** undefined: the game didn't touch the clock. */
  clock: { seconds: number | null; hidden: boolean; steady: boolean; quiet: boolean } | undefined;
  effects: Effects;
}

function openCall(t: TableState, ctx: TableCtx): Call {
  const call: Call = {
    clock: undefined,
    effects: { seen: [] },
    table: {
      ...infoOf(t, ctx),
      clock: clockOf(t, ctx.now),
      rng: ctx.rng,
      seen: ctx.seen ?? {},
      markSeen: (ids) => void call.effects.seen.push(...ids),
      timer: (seconds, opts) => {
        call.clock = { seconds, hidden: !!opts?.hidden, steady: !!opts?.steady, quiet: !!opts?.quiet };
      },
    },
  };
  return call;
}

/**
 * A clock this short on which nobody is asked anything is only a breath after
 * the last answer. It gets no extra time: that would arrive a moment too late,
 * and everybody would wait for nobody.
 */
const BREATH_SECONDS = 4;

/**
 * Without a TV nobody presses Skip for everybody, and people look at their
 * phones when it suits them. So a picture that is there to be read, like the
 * scores after a hand, stays up longer, and goes as soon as everybody has
 * tapped "Carry on".
 */
const READ_SECONDS = 7;
const READ_LONGER = 2;

/** Stores what the game returned, and settles the clock, the step and the results. */
function settle(t: TableState, rules: Rules, next: unknown, call: Call, ctx: TableCtx, before: string | null): void {
  t.state = next;
  if (call.clock) {
    const { seconds, hidden, steady, quiet } = call.clock;
    const reading = !!t.pocket && !steady && !hidden && seconds !== null && seconds >= READ_SECONDS && !rules.waiting(t.state).length;
    const total = seconds === null ? 0 : Math.round(seconds * (steady ? 1 : ctx.pace) * (reading ? READ_LONGER : 1) * 1000);
    const breath = !steady && seconds !== null && seconds <= BREATH_SECONDS && !rules.waiting(t.state).length;
    t.clock =
      seconds === null
        ? null
        : {
            at: ctx.now + total,
            total,
            ...(hidden ? { hidden: true as const } : {}),
            ...(steady ? { steady: true as const } : {}),
            ...(breath ? { breath: true as const } : {}),
            ...(quiet ? { quiet: true as const } : {}),
            ...(reading ? { reading: true as const } : {}),
          };
  }
  if (before === null || rules.step(t.state) !== before) t.stepAt = ctx.now;
  t.results = rules.results(t.state, call.table.seats);
  if (t.results) t.clock = null;
}

export function startTable(
  rules: Rules,
  args: Pick<TableState, "gameId" | "no" | "seats" | "options" | "pocket">,
  ctx: TableCtx,
): { table: TableState; effects: Effects } {
  const t: TableState = {
    ...args,
    state: null,
    clock: null,
    pausedAt: null,
    stepAt: ctx.now,
    botAt: 0,
    last: {},
    results: null,
  };
  const call = openCall(t, ctx);
  settle(t, rules, rules.start(call.table), call, ctx, null);
  return { table: t, effects: call.effects };
}

const nothing = (t: TableState): TableResult => ({ ok: true, table: t, changed: false, effects: { seen: [] } });

export function moveAt(
  prev: TableState,
  rules: Rules,
  me: PlayerId,
  sent: { step: string; move: unknown; tag?: string },
  ctx: TableCtx,
): TableResult {
  if (hasTag(prev.last, me, sent.tag)) return nothing(prev);
  const t = structuredClone(prev);
  if (t.results) return { ok: false, code: "stale", message: "That game is over." };
  if (!t.seats.some((s) => s.id === me && !s.bot && !s.gone)) {
    return { ok: false, code: "forbidden", message: "You're watching this one. You're in for the next game." };
  }
  if (t.pausedAt !== null) return { ok: false, code: "not_now", message: "The game is paused." };
  const before = rules.step(t.state);
  if (sent.step !== before) return { ok: false, code: "stale", message: "That moment has passed." };
  const parsed = rules.moves.safeParse(sent.move);
  if (!parsed.success) return { ok: false, code: "invalid", message: "That didn't make sense to the game." };
  const call = openCall(t, ctx);
  const next = rules.move(t.state, me, parsed.data, call.table);
  if (isRefusal(next)) return { ok: false, code: "invalid", message: next.refused };
  if (sent.tag) t.last = withTag(t.last, me, sent.tag);
  settle(t, rules, next, call, ctx, before);
  return { ok: true, table: t, changed: true, effects: call.effects };
}

function runTimeout(t: TableState, rules: Rules, ctx: TableCtx): Effects {
  const before = rules.step(t.state);
  // The game may still ask how long the clock that ran out had been going.
  const call = openCall(t, ctx);
  t.clock = null;
  settle(t, rules, rules.timeout(t.state, call.table), call, ctx, before);
  return call.effects;
}

/** The host presses Skip. */
export function skipAt(prev: TableState, rules: Rules, step: string, ctx: TableCtx): TableResult {
  if (prev.results || prev.pausedAt !== null || rules.step(prev.state) !== step) return nothing(prev);
  const t = structuredClone(prev);
  return { ok: true, effects: runTimeout(t, rules, ctx), table: t, changed: true };
}

/** Whose tap a picture waits for: everybody at the table with a phone that is awake. */
const readers = (seats: readonly Seat[]): PlayerId[] => seats.filter((s) => !s.bot && !s.gone && s.connected).map((s) => s.id);

/** At a big table somebody is always talking, or at the bar, and the others shouldn't have to call them back for every page. */
const spared = (n: number): number => (n >= 7 ? 2 : n >= 5 ? 1 : 0);

/** Without a TV: who has seen enough of the picture that is up, and how many more it takes to turn the page. */
function carriedOn(t: TableState, rules: Rules, seats: readonly Seat[]): { ids: PlayerId[]; left: number } | null {
  if (t.results || !t.clock?.reading) return null;
  const ids = t.seen?.step === rules.step(t.state) ? t.seen.ids : [];
  const missing = readers(seats).filter((id) => !ids.includes(id)).length;
  return { ids, left: Math.max(0, missing - spared(ids.length + missing)) };
}

/** Enough people have tapped. That can also come about by itself, when a phone that the page was waiting for goes dark. */
const pageTurns = (t: TableState, rules: Rules, seats: readonly Seat[]): boolean => {
  const on = carriedOn(t, rules, seats);
  return !!on && on.ids.length > 0 && on.left === 0;
};

/** "Carry on": somebody has seen enough. When (nearly) everybody has, the page turns. */
export function carryOnAt(prev: TableState, rules: Rules, me: PlayerId, step: string, ctx: TableCtx): TableResult {
  if (prev.results || prev.pausedAt !== null || !prev.clock?.reading || rules.step(prev.state) !== step) return nothing(prev);
  if (!prev.seats.some((s) => s.id === me && !s.bot && !s.gone)) return nothing(prev);
  const before = prev.seen?.step === step ? prev.seen.ids : [];
  if (before.includes(me)) return nothing(prev);
  const t = structuredClone(prev);
  t.seen = { step, ids: [...before, me] };
  return { ok: true, effects: pageTurns(t, rules, seatsOf(t, ctx)) ? runTimeout(t, rules, ctx) : { seen: [] }, table: t, changed: true };
}

/* ------------------------------------------------------------------ */
/* Computer players                                                    */
/* ------------------------------------------------------------------ */

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** When the computer will play for each seat the game is waiting for. */
function botTurns(t: TableState, rules: Rules, meta: GameMeta, ctx: Pick<TableCtx, "people" | "presence" | "now">): { id: PlayerId; at: number }[] {
  if (t.results || t.pausedAt !== null) return [];
  const waiting = rules.waiting(t.state);
  if (!waiting.length) return [];
  const seats = seatsOf(t, ctx);
  const step = rules.step(t.state);
  const out: { id: PlayerId; at: number }[] = [];
  for (const id of waiting) {
    const seat = seats.find((s) => s.id === id);
    if (!seat) continue;
    const think = THINK_MS + (hash(`${step}:${id}`) % THINK_SPREAD_MS) + out.length * BOT_GAP_MS;
    if (seat.bot) out.push({ id, at: t.stepAt + think });
    else if (meta.standIn === false) continue;
    else if (seat.gone) out.push({ id, at: t.stepAt + think });
    // Counted from the last check-in, so an awake phone never comes due. The TV
    // needs the time even while everybody is here: a phone that falls asleep in
    // a game without a clock would otherwise never be asked about again.
    else {
      const seen = ctx.presence[id] ?? 0;
      // Still not back since a computer played for them: the table needn't wait all over again.
      const [asleep, still] = t.pocket ? [POCKET_ASLEEP_MS, POCKET_STILL_ASLEEP_MS] : [ASLEEP_MS, STILL_ASLEEP_MS];
      if (t.stood?.[id] !== undefined && seen <= t.stood[id]) out.push({ id, at: t.stepAt + think });
      else out.push({ id, at: t.stepAt - seen > asleep ? t.stepAt + still : Math.max(t.stepAt, seen) + asleep });
    }
  }
  return out.map((b) => ({ id: b.id, at: Math.max(b.at, t.botAt + BOT_GAP_MS) }));
}

/** The next moment at which somebody has to ask the server to move things along, or null. */
export function wakeAt(t: TableState, rules: Rules, meta: GameMeta, ctx: Pick<TableCtx, "people" | "presence" | "now">): number | null {
  if (t.results || t.pausedAt !== null) return null;
  const times = botTurns(t, rules, meta, ctx).map((b) => b.at);
  if (t.clock && !t.clock.hidden) times.push(t.clock.at);
  if (pageTurns(t, rules, seatsOf(t, ctx))) times.push(t.stepAt);
  return times.length ? Math.min(...times) : null;
}

/**
 * Whatever is due by now: the clock running out, or a computer player's turn.
 * Harmless when nothing is. `due` is the moment the screen that asks was
 * waiting for. If that was an earlier clock, it hasn't heard of this one yet,
 * and this one runs to its very end: many games keep a step open for one last
 * second, for answers that are on their way.
 */
export function tickAt(prev: TableState, rules: Rules, meta: GameMeta, ctx: TableCtx, due?: number): TableResult {
  if (prev.results || prev.pausedAt !== null) return nothing(prev);
  const { clock } = prev;
  const early = clock?.hidden || (clock && due !== undefined && due < clock.at) ? 0 : EARLY_MS;
  if ((clock && ctx.now >= clock.at - early) || pageTurns(prev, rules, seatsOf(prev, ctx))) {
    const t = structuredClone(prev);
    return { ok: true, effects: runTimeout(t, rules, ctx), table: t, changed: true };
  }
  const turns = botTurns(prev, rules, meta, ctx).filter((b) => ctx.now >= b.at - EARLY_MS);
  if (!turns.length) return nothing(prev);

  const t = structuredClone(prev);
  const effects: Effects = { seen: [] };
  const step = rules.step(t.state);
  let played = false;
  for (const { id } of turns) {
    // One computer's move may be what ends the step, and the rest are then no longer asked.
    if (t.results || rules.step(t.state) !== step || !rules.waiting(t.state).includes(id)) break;
    const info = infoOf(t, ctx);
    const move = rules.bot(rules.view(structuredClone(t.state), id, info), id, ctx.rng, info);
    if (move === null) continue;
    const call = openCall(t, ctx);
    const next = rules.move(structuredClone(t.state), id, rules.moves.parse(move), call.table);
    if (isRefusal(next)) continue;
    settle(t, rules, next, call, ctx, step);
    if (!t.seats.some((s) => s.id === id && (s.bot || s.gone))) t.stood = { ...t.stood, [id]: ctx.presence[id] ?? 0 };
    effects.seen.push(...call.effects.seen);
    played = true;
  }
  t.botAt = ctx.now;
  // A computer that can't make up its mind must not hold up the family.
  if (!played) effects.seen.push(...runTimeout(t, rules, ctx).seen);
  return { ok: true, table: t, changed: true, effects };
}

/* ------------------------------------------------------------------ */
/* The host's hand on the clock                                        */
/* ------------------------------------------------------------------ */

export function pauseTable(prev: TableState, now: number): TableState {
  if (prev.results || prev.pausedAt !== null) return prev;
  return { ...prev, pausedAt: now };
}

/** The pause is over, and the game may want to play a little of the clock again (see `rewind` in the contract). */
export function resumeAt(prev: TableState, rules: Rules, ctx: TableCtx): TableState {
  if (prev.pausedAt === null) return prev;
  return resumeTable(prev, ctx.now, rules.rewind?.(structuredClone(prev.state), infoOf(prev, ctx)) ?? 0);
}

/** `back`: seconds to play again. */
export function resumeTable(prev: TableState, now: number, back = 0): TableState {
  if (prev.pausedAt === null) return prev;
  const gone = clockOf(prev, now)?.elapsed ?? 0;
  const away = now - prev.pausedAt + Math.max(0, Math.min(back, gone)) * 1000;
  return {
    ...prev,
    pausedAt: null,
    rest: { from: prev.pausedAt, to: now },
    stepAt: prev.stepAt + away,
    clock: prev.clock ? { ...prev.clock, at: prev.clock.at + away } : null,
  };
}

export function extendTable(prev: TableState, seconds: number): TableState {
  if (!prev.clock || prev.clock.hidden || prev.clock.steady || prev.clock.breath || prev.results) return prev;
  const add = seconds * 1000;
  return { ...prev, clock: { ...prev.clock, at: prev.clock.at + add, total: prev.clock.total + add } };
}

/* ------------------------------------------------------------------ */
/* People coming and going                                             */
/* ------------------------------------------------------------------ */

/** Somebody left the room. Their seat stays, played by the computer or by nobody. */
export function leaveTable(prev: TableState, rules: Rules, who: Person, ctx: TableCtx): { table: TableState; effects: Effects } {
  const seat = prev.seats.find((s) => s.id === who.id);
  if (!seat || seat.gone || prev.results) return { table: prev, effects: { seen: [] } };
  const t = structuredClone(prev);
  Object.assign(t.seats.find((s) => s.id === who.id)!, { gone: true, was: { name: who.name, avatar: who.avatar } });
  return roster(t, rules, ctx);
}

/** Somebody who left is back while their chair is still at the table: it is theirs again, with everything in it. */
export function returnTable(prev: TableState, rules: Rules, id: PlayerId, ctx: TableCtx): { table: TableState; effects: Effects } {
  if (prev.results || !prev.seats.some((s) => s.id === id && s.gone)) return { table: prev, effects: { seen: [] } };
  const t = structuredClone(prev);
  const seat = t.seats.find((s) => s.id === id)!;
  delete seat.gone;
  delete seat.was;
  return roster(t, rules, ctx);
}

/** Somebody arrived and the game takes latecomers. */
export function joinTable(prev: TableState, rules: Rules, id: PlayerId, ctx: TableCtx): { table: TableState; effects: Effects } {
  if (prev.results || prev.seats.some((s) => s.id === id)) return { table: prev, effects: { seen: [] } };
  const t = structuredClone(prev);
  t.seats.push({ id });
  return roster(t, rules, ctx);
}

function roster(t: TableState, rules: Rules, now: TableCtx): { table: TableState; effects: Effects } {
  if (!rules.roster) return { table: t, effects: { seen: [] } };
  // During a pause it is still the moment the pause began. Resuming then adds the wait to everything alike.
  const ctx = t.pausedAt === null ? now : { ...now, now: t.pausedAt };
  const before = rules.step(t.state);
  const call = openCall(t, ctx);
  settle(t, rules, rules.roster(t.state, call.table), call, ctx, before);
  return { table: t, effects: call.effects };
}

/* ------------------------------------------------------------------ */
/* What a screen sees                                                  */
/* ------------------------------------------------------------------ */

export interface TableWire {
  gameId: string;
  no: number;
  seats: (Seat & { index: number; team: number | null; waiting: boolean; score: number | null })[];
  options: Options;
  step: string;
  clock: { deadline: number; total: number; steady?: true; breath?: true; quiet?: true } | null;
  /** A hidden clock is burning, and somebody has to keep asking whether it has gone off. */
  fuse: boolean;
  paused: boolean;
  /** Without a TV, while there is something to read: who has tapped "Carry on", and how many more it takes. Otherwise null. */
  carryOn: { ids: PlayerId[]; left: number } | null;
  /** When to ask the server to move things along (see wakeAt). */
  wake: number | null;
  results: Results | null;
  /** Null for somebody in the room who has no seat: their phone says who is playing, and nothing it could draw. */
  view: unknown;
  /** Only on phones that play without a TV: what the TV would have been sent. */
  tv?: unknown;
}

export function viewTable(t: TableState, rules: Rules, meta: GameMeta, me: PlayerId | null, ctx: Pick<TableCtx, "now" | "people" | "presence">): TableWire {
  const info = infoOf(t, ctx);
  const { seats } = info;
  const scores = rules.scores?.(t.state) ?? {};
  const waiting = t.results ? [] : rules.waiting(t.state);
  const seated = me !== null && t.seats.some((s) => s.id === me && !s.bot && !s.gone);
  const teams = meta.teams?.length ?? 0;
  // While paused the clock stands still: the deadline is given as if the pause ended right now.
  const held = t.pausedAt === null ? 0 : ctx.now - t.pausedAt;
  return {
    gameId: t.gameId,
    no: t.no,
    seats: seats.map((s, index) => ({ ...s, index, team: teams ? index % teams : null, waiting: waiting.includes(s.id), score: scores[s.id] ?? null })),
    options: t.options,
    step: rules.step(t.state),
    clock:
      t.clock && !t.clock.hidden
        ? {
            deadline: t.clock.at + held,
            total: t.clock.total,
            ...(t.clock.steady ? { steady: true as const } : {}),
            ...(t.clock.breath ? { breath: true as const } : {}),
            ...(t.clock.quiet ? { quiet: true as const } : {}),
          }
        : null,
    fuse: !!t.clock?.hidden,
    paused: t.pausedAt !== null,
    carryOn: carriedOn(t, rules, seats),
    wake: wakeAt(t, rules, meta, ctx),
    results: t.results,
    view: me === null || seated ? rules.view(structuredClone(t.state), me, info) : null,
    ...(t.pocket && seated ? { tv: rules.view(structuredClone(t.state), null, info) } : {}),
  };
}
