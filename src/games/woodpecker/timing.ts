/**
 * Every number that is measured in seconds. The rules set their clocks with
 * these and the screens play by the same ones. No songs in here, so any screen
 * may import it.
 *
 * All times inside a show are seconds on the playhead (usePlayhead), which
 * starts at 0 when the phase begins.
 */

/** How many songs the last round has. */
export const LAST_SONGS = 2;
/** The second is played a little faster. */
export const LAST_SPEED = [1, 1.2] as const;

export const SECONDS = {
  /** Pick an instrument for somebody. The first screen of the game, so it has time to be played with. */
  voice: 20,
  /** Pick a song. */
  song: 16,
  /** Everyone is in: a last chance to change your mind. */
  settle: 2.5,
  /** The same in the middle of a song, where the whole room is waiting for the end of it. */
  rethink: 1.5,
  /** "Ana knocks." The first one also has to explain the game. */
  curtain: 3.2,
  firstCurtain: 5.5,
  /** From "go" to the performer's first tap. */
  begin: 10,
  /** The same for somebody whose phone is asleep: long enough to pick it up. */
  pickUp: 8,
  /** This long without a tap, and the TV asks for one by name. */
  nudge: 4,
  /** From the first tap to the last. */
  live: 10,
  /** Hands off. Nothing can be touched, but taps and answers already on their way still count. */
  lock: 1,
  /** After the playback, for whoever hasn't answered. It is played once more. */
  tail: 6,
  /** "Last round." */
  last: 6,
} as const;

/** How long after the start of its phase the first tap of a playback sounds. */
export const LEAD = {
  /** The TV plays back what was tapped. A TV on slow Wi-Fi hears of it half a second late, and a song without its first knock is another song. */
  replay: 1,
  /** Once more, in the tail. */
  again: 0.6,
  /** In the last round every phone needs its part before the music starts. */
  relayKnocks: 2,
  /** This lead also carries the count, so there is no separate count step in the last round. */
  relayNotes: 3.2,
  /** Under the title. It has to be up there before the first note. */
  reveal: 1.4,
} as const;
/** The last note gets this long to ring. */
export const RING = 0.9;
/** Once more has to fit into the tail, so a slow performance is played faster the second time (ms). */
export const AGAIN_MS = 5000;

/** "Dad said 3." "0 of 3 hear it." */
export const COUNT = { said: 0.4, heard: 1.7, end: 4.2 } as const;
/** The same words over the lead of the notes in the last round. */
export const RELAY_COUNT = { heard: 0.4, gone: 2.8 } as const;

/**
 * The first note of the second pass, in seconds from that note. It has two
 * jokes, and tells one at a time: what it is, then who did that. After that
 * the performer goes back to the piano.
 */
export const ERUPTION = { cloth: 0.7, tag: 1.3, back: 3.8 } as const;

/** One note of a tune: which tap it belongs to, and when it sounds, in ms from the first tap. */
export interface Sound {
  tap: number;
  note: number;
  at: number;
}

/** Something to play: taps in ms, the first one at 0, and in the second pass the notes they bring out. */
export interface Tapped {
  taps: readonly number[];
  tune?: readonly Sound[];
  /** Seconds from the start of the phase to the first tap. */
  lead: number;
}

export interface PlayTimes {
  /** When each tap comes. */
  taps: number[];
  /** When each note of `tune` sounds. Empty while there are only knocks. */
  tune: number[];
  /** When the last of it has rung out. */
  end: number;
}

export function playTimes({ taps, tune, lead }: Tapped): PlayTimes {
  const on = (ms: number) => lead + ms / 1000;
  const last = Math.max(0, taps.at(-1) ?? 0, tune?.at(-1)?.at ?? 0);
  return { taps: taps.map(on), tune: (tune ?? []).map((n) => on(n.at)), end: on(last) + RING };
}

export interface RevealTimes {
  /** Eleven signs go up. One stays. */
  alone: number;
  /** It turns to gold and becomes the title. */
  title: number;
  /** The words of the song, under the title. */
  words: number;
  /** Who heard it, who didn't, and what they heard instead. */
  faces: number;
  /** The line at the top: what the performer predicted, and what happened. */
  line: number;
  /** Whoever is at the piano gets up: after the last note, and not before there is something to say. */
  rest: number;
  points: number;
  end: number;
}

/** The end of a turn. With `play` the tune sounds under it. */
export function revealTimes(play: Tapped | null): RevealTimes {
  const over = play ? playTimes(play).end - RING : 0;
  // The faces wait for most of the tune, but never for a slow one.
  const faces = play ? Math.min(3.6, Math.max(2, over * 0.6)) : 1.9;
  const line = faces + 1.3;
  const points = Math.max(line + 1.5, over - 0.6);
  return { alone: 0.3, title: 0.7, words: 1.1, faces, line, rest: Math.max(line, over + 0.1), points, end: points + 2.1 };
}
