/**
 * What every classic game's rules have in common: the running commentary, the
 * optional turn clock, and turning scores into places. Pure and server-safe.
 */

import { nextSeat } from "@/cards/tricks";
import type { OptionSpec, PlayerId, Results, Seat, Table } from "@/hub/contract";

/* ------------------------------------------------------------------ */
/* What just happened                                                  */
/* ------------------------------------------------------------------ */

/**
 * What a line sounds like on the TV. The screens turn these into cues; a line
 * without one is silent.
 */
export type Sound = "card" | "draw" | "shuffle" | "dice" | "chips" | "knock" | "good" | "bad" | "big" | "win" | "reveal";

/**
 * One line about what just happened, for the TV and the phones.
 *
 * Names are never copied into a game's state, so a line holds ids in braces
 * instead: "{p2} plays the queen of spades". The screens fill the names in.
 * Everybody can read every line, so never put a secret in one.
 */
export interface News {
  /** Counts up for the whole game, so that a screen knows which lines are new. */
  n: number;
  text: string;
  sound?: Sound;
  /** Whose doing it was. */
  who?: PlayerId;
}

/** The part of a game's state that holds the commentary. */
export interface Talk {
  news: News[];
}

/** Adds a line. Only the last few are kept; that is all a screen shows. */
export function tell(s: Talk, text: string, opts: { sound?: Sound; who?: PlayerId } = {}): void {
  const n = (s.news.at(-1)?.n ?? 0) + 1;
  s.news = [...s.news, { n, text, ...opts }].slice(-6);
}

/** How a line names a player. */
export const by = (id: PlayerId): string => `{${id}}`;

/** "spades" to "Spades", for the start of a line. */
export const cap = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

/** "one card", "4 cards" */
export function some(n: number, thing: string, many = `${thing}s`): string {
  return n === 1 ? `one ${thing}` : `${n} ${many}`;
}

/* ------------------------------------------------------------------ */
/* Turns                                                               */
/* ------------------------------------------------------------------ */

/**
 * Most families want no clock at a card table: nobody likes having a card
 * played for them. Every turn-taking game offers one all the same.
 */
export const CLOCK: OptionSpec = {
  type: "choice",
  key: "clock",
  label: "Turn clock",
  hint: "When it runs out, a sensible move is made for you.",
  choices: [
    { value: 0, label: "Take your time" },
    { value: 60, label: "60 seconds" },
    { value: 25, label: "25 seconds" },
  ],
  default: 0,
};

/** Starts the clock for one person's turn, or stops it if the host chose none. */
export function turnClock(table: Table, factor = 1): void {
  const seconds = Number(table.options.clock ?? 0);
  table.timer(seconds ? Math.round(seconds * factor) : null);
}

/** Everyone's id, in seat order. Seats never change during a classic game. */
export function idsOf(table: Pick<Table, "seats">): PlayerId[] {
  return table.seats.map((s) => s.id);
}

/** Who deals first tonight: a different seat every game. */
export function firstDealer(table: Pick<Table, "seats" | "gameNo">): PlayerId {
  return table.seats[(table.gameNo - 1) % table.seats.length].id;
}

/** The next seat round the table that `ok` says yes to. Null if there is none. The seat itself is asked last. */
export function nextWho(order: readonly PlayerId[], from: PlayerId, ok: (id: PlayerId) => boolean, direction: 1 | -1 = 1): PlayerId | null {
  let id = from;
  for (let i = 0; i < order.length; i++) {
    id = nextSeat(order, id, direction);
    if (ok(id)) return id;
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* The end                                                             */
/* ------------------------------------------------------------------ */

/** Scores into places. Equal scores share a place, and the place after a tie is skipped: 1, 1, 3. */
export function placesBy(scores: Readonly<Record<PlayerId, number>>, best: "high" | "low" = "high"): Results["places"] {
  const all = Object.values(scores);
  const beats = (a: number, b: number) => (best === "high" ? a > b : a < b);
  return Object.entries(scores)
    .map(([id, score]) => ({ id, score, place: 1 + all.filter((x) => beats(x, score)).length }))
    .sort((a, b) => a.place - b.place);
}

/** "Ana", "Ana and Bo", "Ana, Bo and Cy" for the winners of `places`. */
export function winnersOf(places: Results["places"], seats: readonly Seat[]): string {
  const names = places.filter((p) => p.place === 1).map((p) => seats.find((s) => s.id === p.id)?.name ?? "Someone");
  return names.length <= 1 ? (names[0] ?? "Nobody") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

/** "wins" for one, "share it" for several. */
export function wins(places: Results["places"], one = "wins", several = "share the win"): string {
  return places.filter((p) => p.place === 1).length === 1 ? one : several;
}
