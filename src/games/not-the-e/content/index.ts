/** The walls and the clues we wrote for them. Server only. */

import { ALPHABET, trouble } from "../engine";
import { EARLY } from "./early";
import { LATE_THINGS, LATE_WALLS } from "./late";

export interface Wall {
  /** Stable for good: rooms remember which walls they have had. */
  id: string;
  things: readonly string[];
}

const lines = (text: string): string[] => text.trim().split("\n");

/** Our own clues for each thing, the most obvious first. */
export const CLUES: Record<string, string[]> = {};

function learn(line: string): string {
  const [thing, clues] = line.split(": ");
  CLUES[thing] = [...new Set([...(CLUES[thing] ?? []), ...clues.split(" ")])];
  return thing;
}

/** Rounds 1 and 2: words. */
export const EARLY_WALLS: readonly Wall[] = EARLY.trim()
  .split("# ")
  .filter(Boolean)
  .map((block) => {
    const [id, ...rest] = lines(block);
    return { id, things: rest.map(learn) };
  });

for (const line of lines(LATE_THINGS)) learn(line);

/** Rounds 3 to 5: noises, then shapes. */
export const LATE_WALLS_LIST: readonly Wall[] = lines(LATE_WALLS).map((line) => {
  const [id, things] = line.split(": ");
  return { id, things: things.split(", ") };
});

const BY_ID = new Map([...EARLY_WALLS, ...LATE_WALLS_LIST].map((w) => [w.id, w]));
export const wallOf = (id: string): Wall => BY_ID.get(id) ?? EARLY_WALLS[0];

const FAIR: Record<string, string[]> = {};
/** Our clues for a thing that can still be typed. */
export function typable(thing: string, alive: string = ALPHABET): string[] {
  FAIR[thing] ??= (CLUES[thing] ?? []).filter((c) => trouble(c, thing, ALPHABET) === null);
  return FAIR[thing].filter((c) => [...c].every((x) => alive.includes(x)));
}
