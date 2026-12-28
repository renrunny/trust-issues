/** Fingers Crossed at the hub's table: its clock, its seats and its results. The show itself is in engine.ts. */

import { z } from "zod";
import { defineRules, type OptionValue, type Results, type Table, type TableInfo } from "@/hub/contract";
import { playerMove } from "./bot";
import { CONTENT } from "./content";
import { arrive, comeBack, leave, momentSeconds, newShow, play, timeUp, waitingFor } from "./engine";
import { GAME_ORDER, isInputStep, SHORT_SHOW } from "./pacing";
import type { Ctx } from "./stage";
import type { Beat, ClientView, GameState, Move, PlayerId, Settings } from "./types";
import { buildView } from "./view";

const id = z.string().max(8);
const points = z.number().int().min(0).max(100_000);

const moves: z.ZodType<Move> = z.discriminatedUnion("type", [
  z.object({ type: z.literal("ready") }),
  z.object({ type: z.literal("grudge"), id: z.number().int(), on: z.boolean() }),
  z.object({ type: z.literal("swap") }),
  z.object({ type: z.literal("call"), who: id, lie: z.boolean() }),
  z.object({ type: z.literal("dispute"), who: id, on: z.boolean() }),
  z.object({ type: z.literal("bid"), price: points.nullable() }),
  z.object({ type: z.literal("spot"), target: id }),
  z.object({ type: z.literal("quit") }),
  z.object({ type: z.literal("judge"), yes: z.boolean() }),
  z.object({ type: z.literal("vow"), to: id.nullable() }),
  z.object({ type: z.literal("press"), on: z.boolean() }),
  z.object({ type: z.literal("who"), performer: id, as: id }),
  z.object({ type: z.literal("reroll") }),
  z.object({ type: z.literal("deal"), choice: z.enum(["straight", "dive"]) }),
  z.object({ type: z.literal("bet"), make: z.boolean() }),
  z.object({ type: z.literal("count"), n: points }),
  z.object({ type: z.literal("accuse"), dive: z.boolean() }),
  z.object({ type: z.literal("cut"), cuts: z.record(id, points) }),
  z.object({ type: z.literal("demand"), amount: points }),
  z.object({ type: z.literal("vote"), yes: z.boolean() }),
]);

function settingsFrom(options: Readonly<Record<string, OptionValue>>): Settings {
  return { games: [...(options.length === "short" ? SHORT_SHOW : GAME_ORDER)], howto: options.howto !== false, calls: options.calls !== false };
}

const awakeAt = (table: TableInfo) => (pid: PlayerId) => table.seats.find((s) => s.id === pid)?.connected ?? false;

const ctxFor = (table: Table): Ctx => ({
  rng: table.rng,
  content: CONTENT,
  seen: table.seen,
  played: (card) => table.markSeen([card]),
  awake: awakeAt(table),
});

const burning = (s: GameState) => s.stage === "play" && s.round?.kind === "button" && s.round.step === "hold";

/** Every new moment gets its clock here, in one place, however it came about. */
function wind(s: GameState, table: Table): GameState {
  if (over(s)) table.timer(null);
  else table.timer(momentSeconds(s), { hidden: burning(s), quiet: !isInputStep(s) });
  return s;
}

const winnerBeat = (s: GameState): Extract<Beat, { t: "winner" }> | null => {
  const beat = s.stage === "finale" ? s.stageBeats[s.beat] : undefined;
  return beat?.t === "winner" ? beat : null;
};
const over = (s: GameState) => winnerBeat(s) !== null;

/** When the TV has said who won: the drum roll, the name, and a moment to enjoy it. */
const WINNER_AFTER = 4.5;

function headline(s: GameState, rows: Extract<Beat, { t: "winner" }>["rows"]): string {
  const name = (pid: PlayerId) => s.players.find((p) => p.id === pid)?.name ?? "Somebody";
  const winners = rows.filter((r) => r.place === 1).map((r) => name(r.id));
  if (!winners.length) return "Everybody has gone home";
  if (winners.length > 1) return `${winners.slice(0, -1).join(", ")} and ${winners.at(-1)} are level at the top`;
  const { broken: lies, kept } = s.players.find((p) => p.id === rows[0].id)!.stats;
  if (lies === 0) return kept ? `${winners[0]} wins, and kept every promise` : `${winners[0]} wins, and promised nobody anything`;
  return `${winners[0]} wins, with ${lies === 1 ? "one broken promise" : `${lies} broken promises`}`;
}

export default defineRules<GameState, Move, ClientView>({
  moves,

  start(table) {
    return wind(newShow(table.seats, settingsFrom(table.options), ctxFor(table)), table);
  },

  move(s, me, move, table) {
    const before = s.seq;
    const reply = play(s, me, move, ctxFor(table));
    if (typeof reply === "object") return reply;
    return s.seq === before ? s : wind(s, table);
  },

  timeout(s, table) {
    const clock = table.clock;
    timeUp(s, !!clock && clock.elapsed < clock.total, ctxFor(table));
    return wind(s, table);
  },

  roster(s, table) {
    const before = s.seq;
    const ctx = ctxFor(table);
    for (const seat of table.seats) {
      const p = s.players.find((x) => x.id === seat.id);
      if (!p) arrive(s, seat);
      else if (seat.gone && !p.gone) leave(s, seat.id, ctx);
      else if (!seat.gone && p.gone) comeBack(s, seat.id);
    }
    return s.seq === before ? s : wind(s, table);
  },

  view: (s, me, table) => buildView(s, me, awakeAt(table)),

  step(s) {
    const r = s.round;
    const at = s.stage === "play" && r ? `${r.kind}:${r.step}${r.kind === "dive" ? `:${r.challengeNo}` : ""}` : s.stage;
    return `${s.seq}:${at}`;
  },

  waiting: waitingFor,

  scores(s) {
    // Until the last palm has been read, nobody's points are anybody's business.
    if (s.stage === "opening" || (s.stage === "finale" && !over(s))) return {};
    return Object.fromEntries(s.players.filter((p) => p.role === "player").map((p) => [p.id, p.score]));
  },

  results(s): Results | null {
    const beat = winnerBeat(s);
    if (!beat) return null;
    const placed = new Set(beat.rows.map((r) => r.id));
    // Whoever left, or came in for the palms, is after everybody who saw it through.
    const rest = s.players.filter((p) => !placed.has(p.id)).map((p) => ({ id: p.id, place: beat.rows.length + 1, score: p.score }));
    return { places: [...beat.rows.map(({ id: pid, place, score }) => ({ id: pid, place, score })), ...rest], headline: headline(s, beat.rows), after: WINNER_AFTER };
  },

  bot: (view, me, rng) => playerMove(view, me, rng),
});
