/**
 * Twists: now and then a round has a rule of its own. It is announced on the
 * title card and stays on screen while the round is on.
 *
 * A twist only ever changes a game that everybody in the room already knows,
 * never the last one, and never twice in a night.
 */

import { DOORS, HOT } from "./constants";
import type { Ages, RoundKind, TwistId } from "./types";

export interface Twist {
  name: string;
  /** The whole rule, as people read it. */
  rule: string;
  /** The games it works for, or null for any game. */
  kinds: readonly RoundKind[] | null;
}

export const TWISTS: Record<TwistId, Twist> = {
  golden: { name: "Golden Round", rule: "Everything in this round counts double.", kinds: null },
  underdog: { name: "Underdog Bonus", rule: "Whoever is in last place earns double this round.", kinds: null },
  noself: { name: "No Egos", rule: "You can't bet on yourself.", kinds: ["trust"] },
  three: { name: "Three Words", rule: "Your answer gets three words. Not four.", kinds: ["face"] },
  clean: { name: "Clean Slate", rule: "There may be no wrong memo at all. You can accuse nobody.", kinds: ["memo"] },
  vault: { name: "Nervous Vault", rule: "Twice the loot behind every door, and a much jumpier alarm.", kinds: ["doors"] },
  fuses: { name: "Short Fuses", rule: "Three parcels, and none of them lasts long.", kinds: ["hot"] },
  swap: { name: "Switcheroo", rule: "Halfway through, the two piles swap sides.", kinds: ["sort"] },
};

export const TWIST_IDS = Object.keys(TWISTS) as TwistId[];

/** The twists a round of this game could have. */
export function twistsFor(kind: RoundKind, ages: Ages): TwistId[] {
  return TWIST_IDS.filter((id) => {
    if (kind === "detector") return false;
    // Counting words is one thing too many for somebody who is just learning to write them.
    if (id === "three" && ages === "kids") return false;
    const { kinds } = TWISTS[id];
    return kinds === null || kinds.includes(kind);
  });
}

/* ---- numbers that a twist changes ---- */

/** What is behind a door in One More Door. */
export function doorLoot(door: number, twist?: TwistId): number {
  return DOORS.loot[door] * (twist === "vault" ? 2 : 1);
}

/** What everybody starts with in their bag. */
export function doorStart(twist?: TwistId): number {
  return DOORS.start * (twist === "vault" ? 2 : 1);
}

/** Shortest and longest fuse for every parcel in Hot Goods. */
export function hotFuses(twist?: TwistId): readonly (readonly [number, number])[] {
  return twist === "fuses" ? HOT.short : HOT.fuses;
}

/** How many words an answer in Straight Face may have, or null for any number. */
export function wordLimit(twist?: TwistId): number | null {
  return twist === "three" ? 3 : null;
}

export function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}
