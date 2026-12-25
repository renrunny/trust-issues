/**
 * Who is with whom, what a reading is worth, and when things happen on the TV.
 * Pure and free of secrets, so that the rules, both screens and the
 * simulations agree.
 */

import { shuffle, type Rng } from "@/game/rng";
import type { PlayerId } from "@/hub/contract";

/** Rounds after the warm-up. The last one is spelled with bodies and counts triple. */
export const ROUNDS = 3;

/**
 * Photographers earn more from a photo than any one reader does, so a blurry
 * picture on purpose always costs its makers the most. And a reader who types
 * nonsense on purpose loses at least as much as the photographers do. That
 * second half needs somebody else to read along, so a table of three, where the
 * pair has a single reader, pays photographers differently (see Terms.few).
 */
export const PAY = {
  /** To the reader, for a letter in the right place. */
  letter: 1,
  /** To each photographer, for a photo that more than half of the readers read right... */
  most: 2,
  /** ...or that only some did. */
  some: 1,
  /** On top, to everybody who has the whole word... */
  word: 1,
  /** ...and again to whoever had it first, if there was anybody to be faster than. */
  first: 1,
  /** What the last round counts. */
  last: 3,
} as const;

/** One frame on the wall: a picture from a phone, or a drawing by its id. `by` is null for the TV's own. */
export interface Photo {
  by: PlayerId | null;
  /** From uploadClip(). Show it with clipUrl(code, clip). */
  clip?: string;
  /** A drawing by its code (content/things.ts) or, among the bodies, a wooden figure (poses.ts). Neither says what it is. */
  art?: string;
}

/** What somebody typed. A "." is a box left empty. `at` is seconds since the photos went up. */
export interface Guess {
  word: string;
  at: number;
}

/** The people who read the same letter, or null if they had no idea. */
export interface Tally {
  letter: string | null;
  who: PlayerId[];
}

/** The one thing worth saying about a reading. */
export interface Verdict {
  /**
   * clean: everybody read everything. same: everybody fell for the same wrong
   * letter. some: a few did. split: nobody got it, each in their own way.
   * lost: they left the box empty. empty: the only frames they stumbled over
   * never had a photo. silent: nobody typed anything.
   */
  kind: "clean" | "same" | "some" | "split" | "lost" | "empty" | "silent";
  /** The frame it is about. It is turned over last. */
  slot: number;
  /** The wrong letter most of them saw. */
  as: string | null;
  who: PlayerId[];
}

/** After these there is something to shout about, so the TV waits for it. */
export const arguable = (kind: Verdict["kind"]): boolean => kind === "same" || kind === "some" || kind === "split" || kind === "lost";

export interface Reading {
  /** What each reader had, by person. */
  words: Record<PlayerId, string>;
  /** How many could have typed something. "Everybody" is only true if they all did. */
  asked: number;
  /** Per frame: who read which letter, the largest group first. */
  tallies: Tally[][];
  /** Per frame: 2, 1 or 0, what it brings each photographer (before tripling). */
  worth: number[];
  /** At a table of three: what each photographer gets on top for readers who had the whole word (before tripling). */
  bonus: number;
  /** Whoever had the whole word first. Two only if they were equally fast. */
  first: PlayerId[];
  /** The order in which the frames are turned over: the most misread one last. */
  order: number[];
  verdict: Verdict;
  points: Record<PlayerId, number>;
}

export interface Terms {
  /** What the points are multiplied by: 1, or 3 in the last round. */
  times?: number;
  /** How many people could have typed something. Those who did, unless it says otherwise. */
  asked?: number;
  /**
   * A table of three. The pair's photos then have a single reader, who could
   * wipe out both photographers by typing nonsense and come out ahead. So a
   * photo pays 1 there, however many read it, and every reader with the whole
   * word brings 1 more.
   */
  few?: boolean;
}

/**
 * `guesses` has only the people who typed something: a sleeping phone costs the
 * photographers nothing, as long as somebody else reads. `makers` are those who
 * did their part.
 */
export function judge(word: string, photos: readonly (Photo | null)[], guesses: Readonly<Record<PlayerId, Guess>>, makers: readonly PlayerId[], terms: Terms = {}): Reading {
  const ids = Object.keys(guesses);
  const { times = 1, asked = ids.length, few = false } = terms;
  const tallies = [...word].map((_, i) => {
    const groups: Tally[] = [];
    for (const id of ids) {
      const typed = guesses[id].word[i] ?? ".";
      const letter = typed === "." ? null : typed;
      const group = groups.find((g) => g.letter === letter);
      if (group) group.who.push(id);
      else groups.push({ letter, who: [id] });
    }
    return groups.sort((a, b) => b.who.length - a.who.length);
  });
  const right = [...word].map((letter, i) => tallies[i].find((t) => t.letter === letter)?.who.length ?? 0);
  const worth = right.map((n, i) => (!photos[i] || n === 0 ? 0 : n * 2 > ids.length && !few ? PAY.most : PAY.some));

  // Phones stamp their own time, to the tenth of a second.
  const solved = ids.filter((id) => guesses[id].word === word);
  const best = Math.min(...solved.map((id) => Math.round(guesses[id].at * 10)));
  const first = asked > 1 ? solved.filter((id) => Math.round(guesses[id].at * 10) === best) : [];
  const bonus = few ? solved.length * PAY.word : 0;

  const points: Record<PlayerId, number> = {};
  for (const id of ids) {
    const letters = [...word].filter((l, i) => guesses[id].word[i] === l).length;
    points[id] = (letters * PAY.letter + (letters === word.length ? PAY.word : 0) + (first.includes(id) ? PAY.first : 0)) * times;
  }
  const made = (worth.reduce<number>((a, b) => a + b, 0) + bonus) * times;
  for (const id of makers) points[id] = made;

  /** The largest group that saw the same wrong letter in this frame, or else those who saw nothing. */
  const wrong = (i: number) => tallies[i].find((t) => t.letter !== word[i] && t.letter !== null) ?? tallies[i].find((t) => t.letter === null);
  const missed = (i: number) => ids.length - right[i];
  /** What makes a frame the last to turn, the weightiest reason first. An empty nail never steals the moment from a couch. */
  const drama = (i: number): number[] => [photos[i] && missed(i) ? 1 : 0, missed(i), wrong(i)?.letter ? 1 : 0, wrong(i)?.who.length ?? 0, i];
  const order = [...word]
    .map((_, i) => i)
    .sort((a, b) => {
      const [x, y] = [drama(a), drama(b)];
      const k = x.findIndex((n, j) => n !== y[j]);
      return x[k] - y[k];
    });
  const slot = order[order.length - 1];
  const crowd = wrong(slot);
  const n = missed(slot);
  const verdictKind = (): Verdict["kind"] => {
    if (!ids.length) return "silent";
    if (!n || !crowd) return "clean";
    if (!photos[slot]) return "empty";
    if (n === ids.length && crowd.who.length < n) return "split";
    if (crowd.letter === null) return "lost";
    return n === ids.length && n > 1 ? "same" : "some";
  };
  return {
    words: Object.fromEntries(ids.map((id) => [id, guesses[id].word])),
    asked,
    tallies,
    worth,
    bonus,
    first,
    order,
    verdict: { kind: verdictKind(), slot, as: crowd?.letter ?? null, who: crowd?.who ?? [] },
    points,
  };
}

/* ------------------------------------------------------------------ */
/* Partners                                                            */
/* ------------------------------------------------------------------ */

/** Pairs, and one team of three if there is somebody left over. Three people are a pair against one, two are one each. */
export function teamSizes(people: number): number[] {
  if (people <= 2) return Array.from({ length: people }, () => 1);
  if (people === 3) return [2, 1];
  return Array.from({ length: Math.floor(people / 2) }, (_, i) => (i === 0 && people % 2 ? 3 : 2));
}

const pairKey = (a: PlayerId, b: PlayerId) => (a < b ? `${a}+${b}` : `${b}+${a}`);

/**
 * How often two people have been together, and how often somebody was alone or
 * in a team of three, in one bag: "p1+p2", "1:p3", "3:p3".
 */
export type Met = Record<string, number>;

const keysOf = (team: readonly PlayerId[]): string[] => [
  ...team.flatMap((a, i) => team.slice(i + 1).map((b) => pairKey(a, b))),
  ...(team.length === 2 ? [] : team.map((id) => `${team.length}:${id}`)),
];

/** New teams, as little like the earlier ones as possible. With four people everyone has been with everyone after three rounds. */
export function pairUp(ids: readonly PlayerId[], met: Readonly<Met>, rng: Rng): PlayerId[][] {
  let best: PlayerId[][] = [];
  let least = Infinity;
  for (let i = 0; i < 150 && least > 0; i++) {
    const pool = shuffle(ids, rng);
    const teams = teamSizes(ids.length).map((size) => pool.splice(0, size));
    const cost = teams.flatMap(keysOf).reduce((sum, k) => sum + (met[k] ?? 0) ** 2 * (k.includes(":") ? 5 : 3), 0);
    if (cost < least) [best, least] = [teams, cost];
  }
  return shuffle(best, rng);
}

export function remember(met: Met, teams: readonly (readonly PlayerId[])[], times = 1): void {
  for (const key of teams.flatMap(keysOf)) met[key] = (met[key] ?? 0) + times;
}

/** Somebody turned up late and joins a team that has already been formed. */
export function squeezeIn(met: Met, team: PlayerId[], id: PlayerId): void {
  remember(met, [team], -1);
  team.push(id);
  remember(met, [team]);
}

/**
 * The next empty frame for one member of a team, by their place in it: the
 * first person works from the left, the second from the right, the third from
 * the middle, so that two people never go and look for the same letter. Null
 * when the wall is full.
 */
export function nextFrame(frames: readonly unknown[], place: number): number | null {
  const empty = frames.flatMap((f, i) => (f ? [] : [i]));
  if (!empty.length) return null;
  return place === 0 ? empty[0] : place === 1 ? empty[empty.length - 1] : empty[Math.floor((empty.length - 1) / 2)];
}

/* ------------------------------------------------------------------ */
/* The clock on the TV                                                 */
/* ------------------------------------------------------------------ */

/** With this many teams there is a lot to see, up to fifteen readings, so everything goes a little faster. */
export const isQuick = (teams: number): boolean => teams >= 4;

/**
 * When the cloths come off, in seconds from the start of a reading. Before that
 * the photographers walk in and the room catches its breath. The first ones of
 * the evening wait until the box of the game has left the screen.
 */
export const readTimes = (letters: number, warmup = false): number[] => Array.from({ length: letters }, (_, i) => (warmup ? 3 + i * 0.45 : 1 + i * 0.35));

export interface ShowTimes {
  /** What everybody typed appears under the frames. */
  typed: number;
  /** When each frame turns over, in the order of `Reading.order`. */
  flips: number[];
  /** The verdict is printed. */
  verdict: number;
  /** The question to the room is printed under the photo. Null when there is nothing to argue about. */
  ask: number | null;
  /** The points go up. */
  points: number;
  end: number;
}

/**
 * When things happen in the show, in seconds. Up to the last flip it is the
 * same for every reading, so that nobody can tell from the rhythm what is
 * coming. After it the room gets a second to gasp before anything is said. Then
 * a misread photo gets time for the argument, and a word that everybody could
 * read makes room for the next one.
 */
export function showTimes(letters: number, teams: number, kind: Verdict["kind"]): ShowTimes {
  const quick = isQuick(teams);
  const gap = quick ? 0.75 : 0.9;
  /** Before the last frame everything holds its breath. */
  const breath = quick ? 1.1 : 1.8;
  const flips = Array.from({ length: letters }, (_, i) => 2.3 + i * gap + (i === letters - 1 ? breath : 0));
  const last = flips[letters - 1];
  if (!arguable(kind)) return { typed: 0.5, flips, verdict: last + 1.3, ask: null, points: last + 2.4, end: last + 4.3 };
  return quick ? { typed: 0.5, flips, verdict: last + 1.4, ask: last + 2.8, points: last + 5.4, end: last + 7.2 } : { typed: 0.5, flips, verdict: last + 1.6, ask: last + 3.4, points: last + 8.4, end: last + 10.4 };
}
