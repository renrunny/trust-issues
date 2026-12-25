/** Lines that both screens may print. No questions and no answers in here. */

import type { PlayerId } from "@/hub/contract";
import type { Voice } from "@/party";
import { ALONE_MAX, type Outcome, type Times } from "./engine";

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

/** The whole game in two lines. The TV shows them on question 1. */
export const RULE: readonly [string, string] = ["Hold your thumb on your phone.", "Let go before the number passes the answer."];
/** They stay up until this second of the first climb. */
export const RULE_UNTIL = 4;
/** From this second on the TV says whose thumb is missing. */
export const NAMES_AFTER = 6;

const COUNTS: Readonly<Record<Times, string>> = { 1: "", 2: "double", 3: "triple" };

/** "Waiting for Grandpa's thumb." "Waiting for Bo's and Grandpa's thumbs." "Waiting for 3 thumbs." */
export function waitingFor(names: readonly string[]): string {
  if (names.length > 2) return `Waiting for ${names.length} thumbs.`;
  return `Waiting for ${names.map((n) => `${n}'s`).join(" and ")} thumb${names.length === 1 ? "" : "s"}.`;
}

/**
 * What the TV says under the counter, one or two lines, or none. `t` is the
 * playhead. `missing` are the names of everybody who is awake and hasn't put a
 * thumb down yet; it only matters in "ready".
 */
export function underCounter(v: { phase: string; n: number; dark: boolean; times: Times; go: boolean; again: boolean }, missing: readonly string[], t: number): string[] {
  if (v.phase === "coast") return ["Everybody let go. How far was it?"];
  if (v.phase === "climb") return v.n === 1 && t < RULE_UNTIL ? [...RULE] : [];
  if (v.phase !== "ready") return [];
  const news = !v.go && t >= NAMES_AFTER && missing.length ? waitingFor(missing) : v.again ? "False start. Everybody hold again." : null;
  if (v.n === 1) return [news ?? RULE[0], RULE[1]];
  if (news) return [news];
  if (v.dark) return ["This time the counter goes dark. Count in your head."];
  return v.times > 1 ? [`Last one. It counts ${COUNTS[v.times]}.`] : [];
}

/* ------------------------------------------------------------------ */
/* The result                                                          */
/* ------------------------------------------------------------------ */

/** The one line on the TV once the smoke has cleared. */
export function verdict(o: Outcome, n: number, name: (id: PlayerId) => string): string {
  const bangs = o.rows.filter((r) => r.bang).map((r) => name(r.id));
  const safe = o.rows.filter((r) => r.n !== null);
  const best = o.rows.filter((r) => r.best).map((r) => name(r.id));
  const solo = o.rows.find((r) => r.alone >= 2 && !r.bang);
  if (!bangs.length && !safe.length) return "Nobody hummed on that one.";
  if (safe.some((r) => r.n === o.truth)) return `${list(best)} let go right on it.`;
  if (!safe.length) return o.rows.every((r) => r.bang) && bangs.length > 1 ? "Everybody blew a fuse." : `${list(bangs)} blew a fuse. Nobody else was humming.`;
  if (bangs.length === 1) return [`${bangs[0]} blew a fuse.`, `${bangs[0]} hummed right past it.`, `We all heard ${bangs[0]}.`][n % 3];
  if (bangs.length > 3) return `${bangs.length} of you blew a fuse.`;
  if (bangs.length > 1) return `${list(bangs)} blew a fuse.`;
  if (!best.length) return "Everybody let go at zero.";
  if (solo) return `${name(solo.id)} hummed alone for ${solo.alone < ALONE_MAX ? `${solo.alone} seconds` : "ages"} and got away with it.`;
  return best.length === 1 ? `All safe. ${best[0]} got closest.` : `All safe. ${list(best)} got closest.`;
}
