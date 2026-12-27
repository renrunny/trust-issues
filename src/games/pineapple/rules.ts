import { z } from "zod";
import { defineRules } from "@/hub/contract";

/** Placeholder until the rules are written. */
export type State = { over: boolean };
export type Move = { type: "ok" };
export type View = { over: boolean };

export default defineRules<State, Move, View>({
  moves: z.object({ type: z.literal("ok") }),
  start: (table) => (table.timer(5), { over: false }),
  move: (state) => state,
  timeout: () => ({ over: true }),
  view: (state) => ({ over: state.over }),
  step: (state) => String(state.over),
  waiting: () => [],
  results: (state, seats) => (state.over ? { places: seats.map((s) => ({ id: s.id, place: 1, score: 0 })), headline: "Nothing here yet." } : null),
  bot: () => ({ type: "ok" }),
});
