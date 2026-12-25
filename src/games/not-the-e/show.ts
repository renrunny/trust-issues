/** When things happen, in seconds. The rules' timers and the TV play by the same numbers. Safe for the client. */

import { LATE_FROM } from "./engine";

export interface AnswerTimes {
  /** Faces land on what they tapped. */
  faces: number;
  /** The right thing turns over. */
  turn: number;
  /** Points, and the letters of this clue start flying onto their tiles (see landings). */
  points: number;
  end: number;
}

/** After the last guess. Once only noises are left, the sheet stays face down for a second longer: the room needs it to argue about VVVZZZ. */
export const answerTimes = (round: number): AnswerTimes => (round >= LATE_FROM ? { faces: 0.2, turn: 2, points: 2.6, end: 4.6 } : { faces: 0.2, turn: 1, points: 1.5, end: 3.6 });

/** Seconds after `points` at which each letter of the clue just solved lands on its tile. All of them are down after 0.9. */
export const landings = (letters: number): number[] => Array.from({ length: letters }, (_, i) => 0.2 + (i * 0.7) / Math.max(5, letters - 1));

/** The letter that comes back: votes land, it climbs out of the ashes, everybody looks at it. */
export const BACK = { votes: 0.3, rise: 1.7, end: 4.4 } as const;

export interface FireTimes {
  /** The drum starts and the letters in danger tremble. */
  drum: number;
  /** Tile i catches fire. */
  flames: number[];
  /** Music and lights go out, but for the last tile. This is where the couch shouts. */
  dark: number;
  /** The TV says who killed the last letter. */
  blame: number;
  end: number;
}

/** The burning. The count is already standing on the tiles, so it goes straight to the drum. `written` is false if there wasn't a single clue. */
export function fireTimes(tiles: number, written = true): FireTimes {
  const flames = Array.from({ length: tiles }, (_, i) => 1.6 + i * 0.6 + (i === tiles - 1 ? 1.2 : 0));
  const last = flames[tiles - 1] ?? 1.6;
  const blame = last + 0.8;
  return { drum: 1, flames, dark: last - 1.3, blame, end: blame + (written ? 2.4 : 1.4) };
}
