/** Lowball: the worked example of the hub's contract (docs/HUB.md). */

import { z } from "zod";
import { pickOne } from "@/game/rng";
import { defineRules, refuse, type PlayerId, type Results, type Table } from "@/hub/contract";

const PICK_SECONDS = 20;
const SHOW_SECONDS = 6;

export interface State {
  phase: "pick" | "show" | "over";
  round: number;
  rounds: number;
  /** Numbers on offer: 1 to top. */
  top: number;
  /** Secret until the reveal. */
  picks: Record<PlayerId, number>;
  scores: Record<PlayerId, number>;
  winner: PlayerId | null;
}

export type Move = { type: "pick"; n: number };

export interface View {
  phase: State["phase"];
  round: number;
  rounds: number;
  top: number;
  /** Who has chosen. */
  in: PlayerId[];
  scores: Record<PlayerId, number>;
  /** My own number, on my own phone. */
  mine?: number;
  /** Everyone's numbers, once they are on the TV. */
  picks?: Record<PlayerId, number>;
  winner?: PlayerId | null;
}

function open(s: State, table: Table): State {
  s.phase = "pick";
  s.picks = {};
  s.winner = null;
  table.timer(PICK_SECONDS);
  return s;
}

function show(s: State, table: Table): State {
  const count = (n: number) => Object.values(s.picks).filter((x) => x === n).length;
  const alone = Object.entries(s.picks).filter(([, n]) => count(n) === 1);
  alone.sort((a, b) => a[1] - b[1]);
  s.winner = alone[0]?.[0] ?? null;
  if (s.winner) s.scores[s.winner] += s.picks[s.winner];
  s.phase = "show";
  table.timer(SHOW_SECONDS);
  return s;
}

function results(s: State, names?: Table["seats"]): Results | null {
  if (s.phase !== "over") return null;
  const places = Object.entries(s.scores).map(([id, score]) => ({
    id,
    score,
    place: 1 + Object.values(s.scores).filter((x) => x > score).length,
  }));
  const top = places.filter((p) => p.place === 1);
  const name = names?.find((x) => x.id === top[0]?.id)?.name;
  return { places, headline: top.length === 1 && name ? `${name} wins with ${top[0].score}` : `A tie at ${top[0]?.score ?? 0}` };
}

export default defineRules<State, Move, View>({
  moves: z.object({ type: z.literal("pick"), n: z.number().int().min(1).max(20) }),

  start(table) {
    const scores = Object.fromEntries(table.seats.map((x) => [x.id, 0]));
    const top = Math.max(5, table.seats.length + 1);
    return open({ phase: "pick", round: 1, rounds: Number(table.options.rounds), top, picks: {}, scores, winner: null }, table);
  },

  move(s, me, move, table) {
    if (s.phase !== "pick") return refuse("Wait for the next round.");
    if (move.n > s.top) return refuse(`Numbers go up to ${s.top}.`);
    s.picks[me] = move.n;
    const everyone = table.seats.filter((x) => !x.gone);
    return everyone.every((x) => s.picks[x.id]) ? show(s, table) : s;
  },

  timeout(s, table) {
    if (s.phase === "pick") return show(s, table);
    if (s.phase === "show") {
      if (s.round >= s.rounds) s.phase = "over";
      else {
        s.round++;
        open(s, table);
      }
    }
    return s;
  },

  view(s, me) {
    const open = s.phase !== "pick";
    return {
      phase: s.phase,
      round: s.round,
      rounds: s.rounds,
      top: s.top,
      in: Object.keys(s.picks),
      scores: s.scores,
      ...(me && s.picks[me] ? { mine: s.picks[me] } : {}),
      ...(open ? { picks: s.picks, winner: s.winner } : {}),
    };
  },

  // The same label for the whole of a round, because everyone answers at once.
  step: (s) => `${s.phase}:${s.round}`,

  waiting: (s) => (s.phase === "pick" ? Object.keys(s.scores).filter((id) => !s.picks[id]) : []),

  scores: (s) => s.scores,

  results: (s, seats) => results(s, seats),

  bot(view, me, rng) {
    if (view.phase !== "pick" || view.in.includes(me)) return null;
    // Low numbers win more often; high ones pay better.
    const numbers = Array.from({ length: view.top }, (_, i) => i + 1);
    return { type: "pick", n: pickOne([...numbers, ...numbers.filter((n) => n <= view.top / 2)], rng) };
  },
});
