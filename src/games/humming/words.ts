/** Lines that both screens may print. No questions and no answers in here. */

import type { PlayerId } from "@/hub/contract";
import type { Voice } from "@/party";
import type { Outcome, Times } from "./engine";

/**
 * The voices in a ring. The ring turns with every game, so nobody is the
 * fridge all night. `key` tunes them: any four neighbors hum four different
 * notes of one chord, so that a voice that stops takes its note out of it and
 * the room hears who it was. It also lifts the low ones to where a phone's
 * speaker can play them.
 */
export const RING: readonly { voice: Voice; key: number }[] = [
  { voice: "fridge", key: 3 },
  { voice: "kettle", key: 1 },
  { voice: "cello", key: 2.5 },
  { voice: "bee", key: 1.75 },
  { voice: "engine", key: 3 },
  { voice: "theremin", key: 1 },
  { voice: "organ", key: 1.25 },
  { voice: "wind", key: 7 },
];

/** "You are the old fridge." "Bo is the kettle." */
export const VOICE_NAMES: Readonly<Record<Voice, string>> = {
  kettle: "the kettle",
  bee: "the bee",
  cello: "the cello",
  fridge: "the old fridge",
  engine: "the lawn mower",
  organ: "the organ",
  theremin: "the flying saucer",
  wind: "the draft under the door",
};

/** From the ninth seat on, two people share a voice; the second hums a fifth higher. */
export function voiceOf(seat: number, gameNo: number): { voice: Voice; key: number } {
  const { voice, key } = RING[(seat + gameNo - 1) % RING.length];
  return { voice, key: seat >= RING.length ? key * 1.5 : key };
}

const list = (names: readonly string[]): string => (names.length < 2 ? (names[0] ?? "Nobody") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`);

/* ------------------------------------------------------------------ */
/* Under the counter                                                   */
/* ------------------------------------------------------------------ */

/** The whole game in two lines. On question 1 the TV shows the first until all thumbs are down, and then the second. */
export const RULE: readonly [string, string] = ["Hold your thumb on your phone.", "Let go before the number passes the answer."];
/** That one stays up until this second of the climb. */
const RULE_UNTIL = 4;
/** From this second on the TV says whose thumb is missing. */
const NAMES_AFTER = 6;

const COUNTS: Readonly<Record<Times, string>> = { 1: "", 2: "double", 3: "triple" };

/** "Waiting for Grandpa's thumb." "Waiting for Bo's and Grandpa's thumbs." "Waiting for 3 thumbs." */
export function waitingFor(names: readonly string[]): string {
  if (names.length > 2) return `Waiting for ${names.length} thumbs.`;
  return `Waiting for ${names.map((n) => `${n}'s`).join(" and ")} thumb${names.length === 1 ? "" : "s"}.`;
}

/**
 * What the TV says under the counter, if anything. One line at a time: a second
 * one would sit on people's heads. `missing` are the names of everybody who is
 * awake and hasn't put a thumb down yet; it only matters in "ready". The clock
 * starts again in the held breath after a bang, and nothing may show up there,
 * so the climb goes by its own seconds.
 */
export function underCounter(v: { phase: string; n: number; dark: boolean; times: Times; go: boolean; again: boolean; from: number }, missing: readonly string[], playhead: number): string | null {
  const t = v.from + playhead;
  if (v.phase === "coast") return "Everybody let go. How far was it?";
  if (v.phase === "climb") return v.n === 1 && t < RULE_UNTIL ? RULE[1] : null;
  if (v.phase !== "ready") return null;
  if (v.n === 1 && v.go) return RULE[1];
  if (!v.go && t >= NAMES_AFTER && missing.length) return waitingFor(missing);
  if (v.again) return "False start. Everybody hold again.";
  if (v.n === 1) return RULE[0];
  if (v.dark) return "This time the counter goes dark. Count in your head.";
  return v.times > 1 ? `Last one. It counts ${COUNTS[v.times]}.` : null;
}

/* ------------------------------------------------------------------ */
/* The result                                                          */
/* ------------------------------------------------------------------ */

/** The one line on the TV about how it went. It comes when the picture has told it already, see showTimes(). */
export function verdict(o: Outcome, n: number, name: (id: PlayerId) => string): string {
  const bangs = o.rows.filter((r) => r.bang).map((r) => name(r.id));
  const safe = o.rows.filter((r) => r.n !== null);
  const best = o.rows.filter((r) => r.best).map((r) => name(r.id));
  const solo = o.rows.find((r) => r.solo);
  if (!bangs.length && !safe.length) return "Nobody hummed on that one.";
  if (safe.some((r) => r.n === o.truth)) return `${list(best)} let go right on it.`;
  if (!safe.length) return o.rows.every((r) => r.bang) && bangs.length > 1 ? "Everybody blew a fuse." : `${list(bangs)} blew a fuse. Nobody else was humming.`;
  if (bangs.length === 1) return [`${bangs[0]} blew a fuse.`, `${bangs[0]} hummed right past it.`, `We all heard ${bangs[0]}.`][n % 3];
  if (bangs.length > 3) return `${bangs.length} of you blew a fuse.`;
  if (bangs.length > 1) return `${list(bangs)} blew a fuse.`;
  if (!best.length) return "Everybody let go at zero.";
  if (solo) return `${name(solo.id)} got away with it.`;
  return best.length === 1 ? `All safe. ${best[0]} got closest.` : `All safe. ${list(best)} got closest.`;
}
