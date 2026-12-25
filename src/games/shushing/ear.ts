/**
 * The phone on the table that listens. It turns loudness into one thing only:
 * from when to when there was sound. No recording leaves the phone, and none
 * is kept.
 *
 * Pure: the phone's screen measures the loudness (an AnalyserNode, 20 to 40
 * times a second, decibels) and calls hear() with it, and sends whatever
 * report() gives back. Everything about when a sound is a sound is in here,
 * where it can be tested without a microphone.
 */

import type { Span } from "./sleep";

/** Louder than the room's own hush by this much is a sound. */
export const ABOVE = 7;
/** It is over once it drops this much below that. */
const SLACK = 2.5;
/** Shorter than this is a cup, a couch or a thumb. */
export const SHORT = 0.15;
/** Quiet for this long ends it. */
export const HELD = 0.15;
/** Goes on for longer than this without a gap: that's a dishwasher, not a person. */
const MACHINE = 7;
/** Nothing measured for this long: a call came in. Whatever was going on before that is over. */
const GAP = 1;
/** If a voice isn't this much louder than the hush, the phone can't tell them apart. */
export const CLEAR = 10;
/** Most often, and least often, that it reports (seconds). */
const OFTEN = 0.5;
const SELDOM = 1;
/** Every report repeats this many seconds, so that a lost one does no harm. */
export const WINDOW = 5;

export interface Ear {
  /** The room at rest, in dB. */
  hush: number;
  /** What was measured while everybody was asked to be quiet. */
  samples: number[];
  /** The loudest anybody has been, a cough or a slammed door smoothed away. */
  voice: number;
  /** A sound that is going on: when it began. */
  open: number | null;
  /** Loud, but not for long enough to say so. */
  maybe: number | null;
  /** Quiet since, but not for long enough to call it over. */
  fading: number | null;
  /** The quietest it has been since the sound began. */
  floor: number;
  spans: Span[];
  /** Its first measurement in this stretch, or null before that. */
  begun: number | null;
  t: number;
  sent: { t: number; edges: number };
  edges: number;
}

export interface Report {
  type: "heard";
  /** Replaces everything from here on. */
  since: number;
  upTo: number;
  /** It is still loud at `upTo`. */
  on: boolean;
  spans: Span[];
}

/** What digital silence counts as. */
const NOTHING = -90;

/** How loud a stretch of samples is (each from -1 to 1), in decibels. 0 is as loud as it gets, a quiet room is about -55. */
export function decibels(samples: ArrayLike<number>): number {
  let sum = 0;
  for (let i = 0; i < samples.length; i++) sum += samples[i] * samples[i];
  return Math.max(NOTHING, 10 * Math.log10(sum / Math.max(1, samples.length) + 1e-12));
}

/** Nobody has said anything yet. */
const MUTE = -100;

export const newEar = (): Ear => ({
  hush: -50,
  samples: [],
  voice: MUTE,
  open: null,
  maybe: null,
  fading: null,
  floor: 0,
  spans: [],
  begun: null,
  t: 0,
  sent: { t: -10, edges: 0 },
  edges: 0,
});

/** A new stretch: the same ear and the same room, but the clock starts again. */
export function fresh(ear: Ear): Ear {
  return { ...newEar(), hush: ear.hush, voice: ear.voice, samples: ear.samples };
}

/** While everybody is quiet, before the first night. */
export function hushed(ear: Ear, db: number): void {
  ear.samples.push(db);
  if (ear.samples.length > 400) ear.samples.shift();
  const sorted = [...ear.samples].sort((a, b) => a - b);
  // Somebody always coughs, so not the loudest.
  ear.hush = sorted[Math.floor(sorted.length * 0.7)];
}

/** One measurement: seconds on the playhead, and how loud it is. */
export function hear(ear: Ear, t: number, db: number): void {
  if (t - ear.t > GAP && ear.begun !== null) close(ear, ear.t);
  const dt = Math.max(0, Math.min(0.5, t - ear.t));
  ear.t = t;
  ear.begun ??= t;
  const loud = db >= ear.hush + ABOVE - (ear.open !== null || ear.maybe !== null ? SLACK : 0);
  if (loud) {
    ear.fading = null;
    if (ear.open === null) {
      ear.maybe ??= t;
      ear.floor = Math.min(ear.floor === 0 ? db : ear.floor, db);
      if (t - ear.maybe >= SHORT) {
        ear.open = ear.maybe;
        ear.maybe = null;
        ear.floor = db;
        ear.edges++;
      }
      return;
    }
    if (db > ear.voice) ear.voice += (db - ear.voice) * Math.min(1, dt / 0.2);
    ear.floor = Math.min(ear.floor + dt * 0.5, db);
    if (t - ear.open >= MACHINE) {
      // The dishwasher has started. From now on it is part of the silence.
      ear.hush = Math.max(ear.hush, ear.floor);
      close(ear, t);
    }
    return;
  }
  if (ear.open !== null || ear.maybe !== null) {
    ear.fading ??= t;
    if (t - ear.fading >= HELD) {
      if (ear.open !== null) close(ear, ear.fading);
      ear.maybe = null;
      ear.fading = null;
    }
    return;
  }
  // The hush follows the room: quickly down, slowly up.
  ear.hush += (db - ear.hush) * Math.min(1, dt / (db < ear.hush ? 1.5 : 6));
}

function close(ear: Ear, at: number): void {
  if (ear.open !== null) {
    if (at > ear.open) ear.spans.push([ear.open, at]);
    ear.edges++;
  }
  ear.open = null;
  ear.maybe = null;
  ear.fading = null;
}

/** Can this phone tell a voice from the room? Ask after everybody has said good night. */
export const clear = (ear: Ear): boolean => ear.voice - ear.hush >= CLEAR;

/** It has heard them, but hardly louder than the room. If it has heard nothing at all, moving it won't help. */
export const faint = (ear: Ear): boolean => ear.voice > MUTE && !clear(ear);

const round = (n: number) => Math.round(n * 100) / 100;

/** What to send now, or null if it can wait. Call it as often as you like. */
export function report(ear: Ear): Report | null {
  const t = ear.t;
  const since = t - ear.sent.t;
  const news = ear.edges !== ear.sent.edges || ear.open !== null;
  if (since < (news ? OFTEN : SELDOM)) return null;
  ear.sent = { t, edges: ear.edges };
  // A phone that was reloaded in the middle has nothing to say about the time before that, or a laugh could be wiped out with one tap.
  const from = Math.max(ear.begun ?? t, t - WINDOW);
  const spans = [...ear.spans, ...(ear.open !== null ? [[ear.open, ear.fading ?? t] as Span] : [])]
    .filter((s) => s[1] > from)
    .map(([a, b]): Span => [round(Math.max(a, from)), round(b)])
    .filter((s) => s[1] > s[0]);
  return { type: "heard", since: round(from), upTo: round(t), on: ear.open !== null, spans: spans.slice(-24) };
}
