/** When things happen, in seconds. The rules' timers and the TV play by the same numbers. Safe for the client. */

import { LATE_FROM, ROUNDS } from "./engine";

export interface AnswerTimes {
  /** Faces land on what they tapped. */
  faces: number;
  /** The right thing turns over. Nothing else moves. */
  turn: number;
  /** Now it has been seen, so the TV may say it, and everybody may pull a face. */
  told: number;
  points: number;
  /** The letters of this clue leave the rail and are counted (see landings). */
  count: number;
  end: number;
}

/** The first clue of the game is the one that shows what counting is about. The TV says it once, and takes a second longer. */
export const explains = (round: number, n: number): boolean => round === 1 && n === 1;

/**
 * After the last guess on clue `n` of a round. Once only noises are left, the
 * sheet stays face down for a second longer: the room needs it to argue about
 * VVVZZZ. Nothing burns after the last round, so its letters aren't counted
 * and the show is shorter.
 */
export function answerTimes(round: number, n: number): AnswerTimes {
  const turn = round >= LATE_FROM ? 2 : 1;
  return { faces: 0.2, turn, told: turn + 0.36, points: turn + 0.5, count: turn + 0.9, end: turn + (round < ROUNDS ? 3.1 : 2.3) + (explains(round, n) ? 1 : 0) };
}

/** Seconds after `count` at which each letter of the clue just solved lands on its tile. All of them are down after 0.9. */
export const landings = (letters: number): number[] => Array.from({ length: letters }, (_, i) => 0.2 + (i * 0.7) / Math.max(5, letters - 1));
/** How long a letter is in the air before it lands. */
export const FLIGHT = 0.36;

export interface BackTimes {
  /** The notes turn over, and everybody can see who voted for what. */
  shown: number;
  /** The votes set off for the bucket. */
  votes: number;
  /** Something moves in the ashes. */
  rise: number;
  end: number;
}

/** The letter that comes back: who voted for what, a climb out of the ashes, and an offended walk home. `voted` is false if nobody did. */
export const backTimes = (voted = true): BackTimes => (voted ? { shown: 0.3, votes: 1.5, rise: 2.7, end: 5.7 } : { shown: 0.3, votes: 1.2, rise: 1.4, end: 4.4 });

export interface FireTimes {
  /** Everybody comes up to look over the counter. */
  peek: number;
  /** The drum starts and the letters in danger tremble. */
  drum: number;
  /** Tile i catches fire. */
  flames: number[];
  /** Music and lights go out, but for the last tile. This is where the couch shouts. */
  dark: number;
  /** The counter has been empty for a moment. Now everybody turns to whoever did it. */
  blame: number;
  /** And now the TV says it. */
  verdict: number;
  end: number;
}

/** The burning. The count is already standing on the tiles, so it goes straight to the drum. `written` is false if there wasn't a single clue. */
export function fireTimes(tiles: number, written = true): FireTimes {
  const small = Array.from({ length: Math.max(0, tiles - 1) }, (_, i) => 1.6 + i * 0.6);
  // Long enough for the last of them to burn out, and then for a letter to look left, right and up.
  const dark = (small.at(-1) ?? 1) + 0.85;
  const last = dark + 2.2;
  // The flame is out after 0.8. The rest is for the faces, in full light and without a sound.
  const blame = last + 1.35;
  return { peek: 0.6, drum: 1, flames: [...small, last], dark, blame, verdict: blame + (written ? 0.4 : 0), end: blame + (written ? 3.6 : 1.8) };
}
