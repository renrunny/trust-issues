/**
 * Small helpers for the rules of the party games in this repository's own
 * collection. Pure and safe on the server: no React, no browser.
 */

import type { PlayerId, Results, Seat } from "@/hub/contract";

export type Scores = Record<PlayerId, number>;

/** A zero for everyone at the table. */
export function zeros(seats: readonly Pick<Seat, "id">[]): Scores {
  return Object.fromEntries(seats.map((s) => [s.id, 0]));
}

/** Adds what was won this round to the running scores, in place, and gives the scores back. */
export function pay(scores: Scores, won: Readonly<Scores>): Scores {
  for (const [id, n] of Object.entries(won)) scores[id] = (scores[id] ?? 0) + n;
  return scores;
}

/** Everyone who hasn't left. Rounds end early once all of these have answered. */
export function present(seats: readonly Seat[]): PlayerId[] {
  return seats.filter((s) => !s.gone).map((s) => s.id);
}

/** True once everyone who is still here is in `done`. False for an empty room, so that a round can't end before it began. */
export function allIn(seats: readonly Seat[], done: Readonly<Record<PlayerId, unknown>> | readonly PlayerId[]): boolean {
  const has = Array.isArray(done) ? (id: PlayerId) => done.includes(id) : (id: PlayerId) => (done as Record<PlayerId, unknown>)[id] !== undefined;
  const here = present(seats);
  return here.length > 0 && here.every(has);
}

export function clamp(n: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, n));
}

/** "Ana", "Ana and Bo", "Ana, Bo and Cy". */
export function names(ids: readonly PlayerId[], seats: readonly Pick<Seat, "id" | "name">[]): string {
  const all = ids.map((id) => seats.find((s) => s.id === id)?.name ?? "Someone");
  return all.length <= 1 ? (all[0] ?? "Nobody") : `${all.slice(0, -1).join(", ")} and ${all[all.length - 1]}`;
}

/**
 * The final standings by points. Equal points share a place. Nobody scored at
 * all? Then it is lost together: a table of zeros is no shared win with three
 * crowns for everybody.
 */
export function standings(scores: Readonly<Scores>, seats: readonly Seat[], headline?: string): Results {
  const score = (id: PlayerId) => scores[id] ?? 0;
  const places = seats.map((s) => ({
    id: s.id,
    score: score(s.id),
    place: 1 + seats.filter((o) => score(o.id) > score(s.id)).length,
  }));
  places.sort((a, b) => a.place - b.place);
  const top = places.filter((p) => p.place === 1);
  const best = top[0]?.score ?? 0;
  const line =
    best <= 0 ? "Nobody scored a thing. Impressive." : top.length === 1 ? `${names([top[0].id], seats)} wins with ${best}` : `${names(top.map((p) => p.id), seats)} share it with ${best}`;
  return { places, headline: headline ?? line, ...(best <= 0 ? { together: "lost" as const } : {}) };
}

/**
 * What a phone claims about the moment it was touched, checked against the
 * server's clock. Phones stamp their own taps so that the network can't steal
 * a tenth of a second, but nobody gets to claim the future or the distant past.
 *
 * `claimed` and `elapsed` are seconds since the stretch began.
 */
export function fairTime(claimed: number, elapsed: number, opts: { ahead?: number; behind?: number } = {}): number {
  const { ahead = 0.15, behind = 3 } = opts;
  return Math.max(0, clamp(claimed, elapsed - behind, elapsed + ahead));
}
