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

/** The same on a paper tag in the first try, on phones alone. */
export const VOICE_WORDS: Readonly<Record<Voice, string>> = { kettle: "kettle", bee: "bee", cello: "cello", fridge: "fridge", engine: "mower", organ: "organ", theremin: "saucer", wind: "draft" };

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
/* In the pit, on phones alone                                         */
/* ------------------------------------------------------------------ */

/** What to do or what to look at, and one smaller line that goes with it. */
export interface Words {
  ask: string;
  more?: string;
}

/** What is special about this question, if anything. */
const special = (v: { n: number; dark: boolean; times: Times }): string | null => (v.n === 1 ? RULE[1] : v.dark ? "This time the counter goes dark. Count in your head." : v.times > 1 ? `Last one. It counts ${COUNTS[v.times]}.` : null);

/** "Waiting for Bo." */
const waitingOn = (names: readonly string[]): string => `Waiting for ${names.length > 2 ? `${names.length} people` : list(names)}.`;

export interface Thumbs {
  /** The phase and the question, as in the view. `from` is the second of the climb at which its clock started. */
  view: { phase: string; n: number; dark: boolean; times: Times; go: boolean; again: boolean; from: number };
  holding: boolean;
  /** The sound check, which without sound is a first try: they have hummed. */
  tried: boolean;
  /** It went up during a pause. */
  loose: boolean;
  /** It was on the glass before the button was. */
  early: boolean;
  /** They let go at once, as if it were a tap. */
  tapped: boolean;
  /** Names of those who are awake and not on yet. */
  missing: readonly string[];
  /** Points so far as the last one humming. Null if they aren't. */
  solo: number | null;
}

/** What it says above the button, `t` seconds into this step. */
export function byTheButton({ view, holding, tried, loose, early, tapped, missing, solo }: Thumbs, t: number): Words {
  const { phase } = view;
  if (phase === "check") {
    if (holding) return { ask: "That's you, humming." };
    if (tried || view.go) return { ask: missing.length && !view.go ? waitingOn(missing) : "Here we go." };
    return { ask: "Hold to hum", more: "A lit phone is a phone that hums." };
  }
  if (loose) return { ask: "Thumb back down", more: "The game is about to go on." };
  if (!holding) {
    if (early) return { ask: "Lift your thumb", more: "Then put it down again and hold." };
    if (phase === "climb") return { ask: tapped ? "Hold, don't tap" : "Hold to hum" };
    return { ask: view.again || tapped ? "Hold, don't tap" : "Hold to hum", more: view.again ? "False start. Everybody once more." : view.n > 1 && view.dark ? "This time the counter goes dark." : (special(view) ?? undefined) };
  }
  if (phase === "climb") {
    if (solo !== null) return { ask: solo ? `Only you now: +${solo}` : "Only you now." };
    return { ask: view.n === 1 && view.from + t < RULE_UNTIL ? RULE[1] : "" };
  }
  if (!view.go && missing.length && (t >= NAMES_AFTER || !special(view))) return { ask: waitingFor(missing) };
  return { ask: special(view) ?? (view.go ? "Here it comes." : "You're in.") };
}

/** What it says to whoever has let go, while others are still at it. `others` are the names of those. */
export function fromTheSide({ others, number, dark, played, guess, coast }: { others: readonly string[]; number: string | null; dark: boolean; played: boolean; guess: string | null; coast: boolean }): Words {
  const mine = !played ? "Too late to start humming." : dark ? "You let go in the dark." : number !== null ? `You let go at ${number}.` : undefined;
  if (coast) return { ask: "Everybody let go. How far was it?" };
  if (!others.length) return { ask: mine ?? "" };
  if (others.length === 1) return { ask: `Look at ${others[0]}.`, more: guess === others[0] ? "You saw it coming. Maybe." : mine };
  if (guess) return { ask: `${guess} it is.`, more: "Keep an eye on that thumb." };
  return { ask: "Who blows a fuse?", more: `${mine ?? ""} Tap somebody.`.trim() };
}

/** Right after the pops, while nothing else happens: the best thing to look at is not on this phone. */
export function lookAt(names: readonly string[], me: boolean): string {
  if (me) return names.length === 1 ? `Everybody is looking at you and ${names[0]}.` : "Everybody is looking at you.";
  return names.length > 3 ? "Look around." : `Look at ${list(names)}.`;
}

/** Where somebody's points came from: "+3 for 61 of 206, +2 highest". */
export function breakdown(row: { n: number | null; reach: number; solo: number; best: boolean; right: boolean }, truth: string, number: string, best: number, call: number): string {
  return [row.n !== null ? `+${row.reach} for ${number} of ${truth}` : null, row.solo ? `+${row.solo} alone` : null, row.best ? `+${best} highest` : null, row.right ? `+${call} right call` : null].filter((x) => x !== null).join(", ");
}

/* ------------------------------------------------------------------ */
/* The result                                                          */
/* ------------------------------------------------------------------ */

/** The one line on the TV about how it went. It comes when the picture has told it already, see showTimes(). `heard`: the room has. In a loud bar nobody has heard a thing. */
export function verdict(o: Outcome, n: number, name: (id: PlayerId) => string, heard = true): string {
  const bangs = o.rows.filter((r) => r.bang).map((r) => name(r.id));
  const safe = o.rows.filter((r) => r.n !== null);
  const best = o.rows.filter((r) => r.best).map((r) => name(r.id));
  const solo = o.rows.find((r) => r.solo);
  if (!bangs.length && !safe.length) return "Nobody hummed on that one.";
  if (safe.some((r) => r.n === o.truth)) return `${list(best)} let go right on it.`;
  if (!safe.length) return o.rows.every((r) => r.bang) && bangs.length > 1 ? "Everybody blew a fuse." : `${list(bangs)} blew a fuse. Nobody else was humming.`;
  if (bangs.length === 1) return [`${bangs[0]} blew a fuse.`, `${bangs[0]} hummed right past it.`, heard ? `We all heard ${bangs[0]}.` : `${bangs[0]} never let go.`][n % 3];
  if (bangs.length > 3) return `${bangs.length} of you blew a fuse.`;
  if (bangs.length > 1) return `${list(bangs)} blew a fuse.`;
  if (!best.length) return "Everybody let go at zero.";
  if (solo) return `${name(solo.id)} got away with it.`;
  return best.length === 1 ? `All safe. ${best[0]} got closest.` : `All safe. ${list(best)} got closest.`;
}
