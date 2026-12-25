/** Rhythm: reading the songs, comparing them, choosing the wrong answers, and splitting a tune over the phones. Pure. */

import { shuffle, type Rng } from "@/game/rng";
import type { PlayerId } from "@/hub/contract";
import { goesOn } from "./stage";
import type { Sound } from "./timing";
import { TUNES, type Tune } from "./tunes";

/* ------------------------------------------------------------------ */
/* Reading a tune                                                      */
/* ------------------------------------------------------------------ */

const STEPS: Record<string, number> = { d: 0, di: 1, ra: 1, r: 2, ri: 3, me: 3, m: 4, f: 5, fi: 6, se: 6, s: 7, si: 8, le: 8, l: 9, li: 10, te: 10, t: 11 };

/** "s," with do on 65 is 60. Throws on anything that isn't solfege. */
function midi(word: string, home: number): number {
  const m = /^([a-z]+)([',]*)$/.exec(word);
  const step = m ? STEPS[m[1]] : undefined;
  if (!m || step === undefined) throw new Error(`"${word}" is not a note`);
  return home + step + [...m[2]].reduce((n, c) => n + (c === "'" ? 12 : -12), 0);
}

/** "Jin-gle bells" gives ["Jin-", "gle", "bells"]: a syllable that goes on keeps its hyphen, whichever kind it is. */
export const syllables = (words: string): string[] => words.split(" ").flatMap((w) => w.match(/[^-\u2011]*[-\u2011]|[^-\u2011]+$/g) ?? [w]);

/** The opening line as people write it. */
export const lineOf = (t: Tune): string => t.line ?? t.words.replaceAll("-", "").replaceAll("\u2011", "-");

/** One tap per syllable, one syllable per word of `sol`. */
export const countOf = (t: Tune): number => t.sol.split(" ").length;
/** How long each note lasts, tap by tap. Most taps have one, a slur has two. */
const lasting = (t: Tune): number[][] => t.beats.split(" ").map((b) => b.split("~").map(Number));
/** How long each tap lasts. */
export const beatsOf = (t: Tune): number[] => lasting(t).map((b) => b.reduce((n, x) => n + x, 0));

/** Every note of a tune. `into`: how much of its tap has gone by when it comes, 0 for all but the second note of a slur. */
export function notesOf(t: Tune): { tap: number; note: number; into: number }[] {
  const long = lasting(t);
  return t.sol.split(" ").flatMap((sung, tap) => {
    const notes = sung.split("~");
    if (notes.length !== long[tap]?.length) throw new Error(`${t.id}: "${sung}" has no length to match`);
    const all = long[tap].reduce((n, x) => n + x, 0);
    return notes.map((word, i) => ({ tap, note: midi(word, t.home), into: long[tap].slice(0, i).reduce((n, x) => n + x, 0) / all }));
  });
}

/** The moments of the taps in ms when a song is knocked exactly as written. */
export function perfect(t: Tune, speed = 1): number[] {
  let at = 0;
  return beatsOf(t).map((b) => {
    const now = at;
    at += (b * t.beat * 1000) / speed;
    return Math.round(now);
  });
}

/**
 * The notes that these taps bring out. A slur's second note comes by itself, as
 * far into the time before the next tap as it is written: people who play
 * slowly get slow slurs.
 */
export function sing(t: Tune, taps: readonly number[]): Sound[] {
  const written = perfect(t);
  const last = taps.length - 1;
  // How long the last tap lasts is anybody's guess, so it goes by how fast the others were.
  const pace = last >= 3 ? Math.min(1.7, Math.max(0.6, taps[last] / written[last])) : 1;
  const lasts = (tap: number) => (tap < last ? taps[tap + 1] - taps[tap] : beatsOf(t)[tap] * t.beat * 1000 * pace);
  return notesOf(t)
    .filter((n) => n.tap <= last)
    .map(({ tap, note, into }) => ({ tap, note, at: Math.round(taps[tap] + (into ? into * lasts(tap) : 0)) }));
}

/* ------------------------------------------------------------------ */
/* What was tapped                                                     */
/* ------------------------------------------------------------------ */

/** Nobody means a pause this long; it is where they lost their place. */
const LONGEST_GAP = 1700;
const SHORTEST_GAP = 50;
/** However slowly it was tapped, nobody sits through more than this. */
const LONGEST_PASS = 9000;

/** The same rhythm, played faster if it would take longer than `ms`. */
export function within(taps: readonly number[], ms: number): number[] {
  const end = taps.at(-1) ?? 0;
  return end > ms ? taps.map((t) => Math.round((t * ms) / end)) : taps.slice();
}

/**
 * Makes what a phone sent fit to be played: starts at 0, never runs backwards,
 * no more taps than syllables, long hesitations cut short, and the whole of it
 * sped up if it still goes on for too long.
 */
export function tidy(taps: readonly number[], count: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < Math.min(taps.length, count); i++) {
    const gap = i === 0 ? 0 : Math.min(LONGEST_GAP, Math.max(SHORTEST_GAP, taps[i] - taps[i - 1]));
    out.push(Math.round((out[i - 1] ?? 0) + gap));
  }
  return within(out, LONGEST_PASS);
}

const median = (xs: number[]): number => {
  const s = xs.slice().sort((a, b) => a - b);
  return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
};

/**
 * How different two rhythms are, whatever their speed: 0 is identical, 0.1 is
 * a person tapping it well, 0.7 is another song. `a` and `b` are the gaps
 * between taps, in any unit.
 */
export function rhythmGap(a: readonly number[], b: readonly number[]): number {
  const n = Math.min(a.length, b.length);
  if (n === 0) return 2;
  // Plain loops: every board compares seventy songs, and the simulations deal thousands of boards.
  const logs: number[] = [];
  for (let i = 0; i < n; i++) logs.push(Math.log(Math.max(1e-3, a[i]) / Math.max(1e-3, b[i])));
  const mid = median(logs);
  let off = 0;
  for (const x of logs) off += Math.abs(x - mid);
  return off / n + Math.abs(a.length - b.length) * 0.12;
}

/** The gaps between taps that a tune asks for: one fewer than it has syllables. */
export const gapsOf = (t: Tune): number[] => beatsOf(t).slice(0, -1);
export const gapsIn = (taps: readonly number[]): number[] => taps.slice(1).map((t, i) => t - taps[i]);

/** How well a song was knocked, 0 to 100. Speed doesn't matter, only the pattern. Pays nothing, settles arguments. */
export function inTime(taps: readonly number[], t: Tune): number {
  if (taps.length < 3) return 0;
  const gaps = gapsIn(taps);
  const want = gapsOf(t);
  const missing = Math.max(0, want.length - gaps.length) / want.length;
  return Math.round(100 * Math.exp(-0.9 * rhythmGap(gaps, want.slice(0, gaps.length))) * (1 - missing));
}

/* ------------------------------------------------------------------ */
/* Twelve titles                                                       */
/* ------------------------------------------------------------------ */

export const BOARD = 12;
/** This many titles have exactly as many syllables as the right one, itself included... */
const SAME_COUNT = 5;
/** ...and never fewer than this, or counting the knocks would be enough. */
const LEAST_SAME = 4;

/** Two songs that nobody could tell apart by their knocks. */
export const twins = (a: Tune, b: Tune): boolean => a.id !== b.id && countOf(a) === countOf(b) && rhythmGap(gapsOf(a), gapsOf(b)) < 0.001;

/** What a title is sorted by. */
const plain = (title: string) => title.replace(/^The /, "").replace("\u00a0", " ").toLowerCase();

/**
 * Twelve titles, the right one among them, chosen by rhythm: five or so share
 * its number of syllables, and the others are the ones that knock most like it.
 *
 * `tonight` are the songs other people have or had, and `rather` the ones
 * somebody was offered and turned down. They would know that it isn't those, so
 * the first only get on the board when there are too few of the right length,
 * and the second when nothing knocks as much like it.
 */
export function board(answer: Tune, opts: { carols: boolean; tonight: ReadonlySet<string>; rather: ReadonlySet<string> }, rng: Rng): string[] {
  const want = gapsOf(answer);
  const on: Tune[] = [answer];
  const clash = (t: Tune) => on.some((o) => o.id === t.id || (o.sameTuneAs !== undefined && o.sameTuneAs === t.sameTuneAs));
  // A little chance, so that the same song isn't always surrounded by the same eleven.
  const pool = shuffle(TUNES, rng)
    .filter((t) => t.id !== answer.id && (opts.carols || !t.carol))
    .map((t) => ({ t, far: rhythmGap(want, gapsOf(t)) + rng() * 0.15 + (opts.rather.has(t.id) ? 1.5 : 0) }))
    .sort((a, b) => a.far - b.far)
    .map((x) => x.t);
  const add = (from: Tune[], upTo: number) => {
    for (const t of from) if (on.length < upTo && !clash(t)) on.push(t);
  };
  const same = pool.filter((t) => countOf(t) === countOf(answer));
  const fresh = (t: Tune) => !opts.tonight.has(t.id);
  add(same.filter(fresh), SAME_COUNT);
  add(same, LEAST_SAME);
  add(pool.filter(fresh), BOARD);
  return on.sort((a, b) => (plain(a.title) < plain(b.title) ? -1 : 1)).map((t) => t.id);
}

/* ------------------------------------------------------------------ */
/* One tune, several phones                                            */
/* ------------------------------------------------------------------ */

/** A stretch of a tune, played by one phone: taps `from` up to but not including `to`. */
export interface Part {
  by: PlayerId;
  from: number;
  to: number;
}

/** No more phones than this share a tune, or nobody gets more than a hiccup. */
const MOST_PARTS = 5;

/**
 * Hands a tune round the couch: one stretch each, two taps at the very least.
 * The cuts are made after long notes and at the ends of words and lines. Two
 * phones are never exactly together, and a breath is where that shows least.
 */
export function split(t: Tune, players: readonly PlayerId[]): Part[] {
  const beats = beatsOf(t);
  const words = syllables(t.words);
  const n = Math.min(players.length, MOST_PARTS, Math.floor(beats.length / 3));
  if (n <= 0) return [];
  /** What it costs to cut before tap `c`, if `ideal` would be a fair share. */
  const cost = (c: number, ideal: number) => Math.abs(c - ideal) - Math.log2(beats[c - 1] / Math.min(...beats)) - (/[,?!]$/.test(words[c - 1]) ? 2 : 0) + (goesOn(words[c - 1]) ? 2.5 : 0);
  const cuts: number[] = [0];
  for (let i = 1; i < n; i++) {
    const options = Array.from({ length: beats.length - 2 * (n - i) - cuts[i - 1] - 1 }, (_, k) => cuts[i - 1] + 2 + k);
    const ideal = (i * beats.length) / n;
    cuts.push(options.reduce((best, c) => (cost(c, ideal) < cost(best, ideal) ? c : best)));
  }
  return cuts.map((from, i) => ({ by: players[i], from, to: cuts[i + 1] ?? beats.length }));
}
