/**
 * How asleep the librarian is. 0 is fast asleep, 100 is awake.
 *
 * Any sound lifts her at a steady rate, however loud it is, and silence lets
 * her sink back. So all there is to know is when there was sound: a list of
 * spans. The rules, the TV and the phones run this same code over the same
 * list, which is why the picture and the score can't disagree.
 *
 * Pure, no React, no server.
 */

/** From and to, in seconds since the stretch began. */
export type Span = [from: number, to: number];

/** A moment, and how awake she is then. */
export type Corner = [at: number, level: number];

export interface Sleeper {
  /** Where she is when the stretch begins. */
  start: number;
  /** Per second of sound. */
  lift: number;
  /** Per second of silence. */
  sink: number;
}

export const AWAKE = 100;
/** A breath between two words isn't silence. */
export const BREATH = 0.15;

/** All spans as one list: in order, no overlaps, short gaps closed. */
export function merge(spans: readonly Readonly<Span>[], gap = BREATH): Span[] {
  const out: Span[] = [];
  for (const [from, to] of [...spans].filter((s) => s[1] > s[0]).sort((a, b) => a[0] - b[0])) {
    const last = out[out.length - 1];
    if (last && from <= last[1] + gap) last[1] = Math.max(last[1], to);
    else out.push([from, to]);
  }
  return out;
}

/**
 * The corners of her curve up to `until`: straight lines in between. Stops
 * where she wakes up. `sound` as merge() gives it.
 */
export function curve(sound: readonly Readonly<Span>[], her: Sleeper, until: number): Corner[] {
  const out: Corner[] = [[0, her.start]];
  let t = 0;
  let level = her.start;
  const rest = (to: number) => {
    if (to <= t) return;
    const floor = t + level / her.sink;
    if (floor < to && level > 0) out.push([floor, 0]);
    level = Math.max(0, level - (to - t) * her.sink);
    t = to;
    out.push([t, level]);
  };
  for (const [from, to] of sound) {
    if (from >= until) break;
    rest(Math.max(t, from));
    const end = Math.min(to, until);
    if (end <= t) continue;
    const wakes = t + (AWAKE - level) / her.lift;
    if (wakes <= end) {
      out.push([wakes, AWAKE]);
      return out;
    }
    level += (end - t) * her.lift;
    t = end;
    out.push([t, level]);
  }
  rest(until);
  return out;
}

/** Reads a curve at one moment. */
export function levelAt(corners: readonly Readonly<Corner>[], t: number): number {
  for (let i = corners.length - 1; i >= 0; i--) {
    const [at, level] = corners[i];
    if (at > t) continue;
    const next = corners[i + 1];
    return next && next[0] > at ? level + ((next[1] - level) * (t - at)) / (next[0] - at) : level;
  }
  return corners[0]?.[1] ?? 0;
}

/** How asleep she is at `t`. */
export function sleepAt(sound: readonly Readonly<Span>[], her: Sleeper, t: number): number {
  return levelAt(curve(sound, her, Math.max(0, t)), t);
}

/** When she wakes up, or null if she sleeps through until `until`. */
export function wakesAt(sound: readonly Readonly<Span>[], her: Sleeper, until: number): number | null {
  const [at, level] = curve(sound, her, until).at(-1)!;
  return level >= AWAKE ? at : null;
}

/** The nearest she came to waking up between two moments. */
export function highest(corners: readonly Readonly<Corner>[], from: number, to: number): number {
  return Math.max(levelAt(corners, from), levelAt(corners, to), ...corners.filter(([t]) => t >= from && t <= to).map(([, level]) => level));
}

/** Seconds of sound between two moments. */
export function soundIn(sound: readonly Readonly<Span>[], from: number, to: number): number {
  return sound.reduce((sum, s) => sum + Math.max(0, Math.min(to, s[1]) - Math.max(from, s[0])), 0);
}

/** What is left of `sound` once everything in `known` has been taken out: the noises nobody has signed for. */
export function without(sound: readonly Readonly<Span>[], known: readonly Readonly<Span>[]): Span[] {
  let left: Span[] = sound.map(([a, b]) => [a, b]);
  for (const [from, to] of known) {
    left = left.flatMap(([a, b]): Span[] => {
      if (to <= a || from >= b) return [[a, b]];
      const parts: Span[] = [];
      if (from > a) parts.push([a, from]);
      if (to < b) parts.push([to, b]);
      return parts;
    });
  }
  return left;
}

/** When at least `need` people were holding their button at the same time. Two buttons on one phone are still one person. */
export function agreed(tells: readonly { who: string; from: number; to: number }[], need: number): Span[] {
  const each = [...new Set(tells.map((x) => x.who))].map((who) => merge(tells.filter((x) => x.who === who).map((x): Span => [x.from, x.to])));
  if (need <= 1) return merge(each.flat());
  const edges = each.flat().flatMap(([a, b]): [number, 1 | -1][] => [[a, 1], [b, -1]]);
  edges.sort((x, y) => x[0] - y[0] || x[1] - y[1]);
  const out: Span[] = [];
  let hands = 0;
  let since = 0;
  for (const [at, by] of edges) {
    if (hands < need && hands + by >= need) since = at;
    if (hands >= need && hands + by < need) out.push([since, at]);
    hands += by;
  }
  return merge(out);
}
