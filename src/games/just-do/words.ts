/** The few words that the screens add to told.ts, and how large words can be. */

import { ems } from "@/hub/kit";

export const HOLD = "Hold to read";
export const TAKE = "Take this one";
export const WHO = "Who just did it?";
export const DID = "Did it";
export const SWAP = "Swap it";
export const SAY = "I'm saying it";
export const NEVER = "Never mind";
export const CLOSE = "Close enough counts.";
export const LAST_ANSWER = "One last answer.";
export const SO_LONG = "All this time?";
export const MASTHEAD = "The Daily Habit";

export const paysLine = (n: number): string => `Pays ${n}`;
export const backLine = (seconds: number): string => `Back in 0:${String(Math.max(0, Math.min(59, seconds))).padStart(2, "0")}`;

/** While the others are still reading: how it goes on, for whoever has nothing to do. */
export function waitLine(names: readonly string[]): string {
  return names.length === 0 ? "Everybody has one." : names.length === 1 ? `Waiting for ${names[0]}.` : names.length === 2 ? `Waiting for ${names[0]} and ${names[1]}.` : `Waiting for ${names.length} people.`;
}

/** The largest type, in units, in which a text fits on one line of `wide` units. Our display type is a little narrower than ems() says. */
export const fitLine = (text: string, wide: number, most: number, least = 13): number => Math.max(least, Math.min(most, wide / (ems(text) * 0.98 + 0.05)));

/**
 * The largest type in which a text fits a box, in as many lines as that takes.
 * Tries sizes from the top and breaks the lines as a browser would.
 */
export function fitBox(text: string, wide: number, high: number, most: number, least = 15, lead = 1.06): number {
  const words = text.split(" ");
  for (let size = most; size > least; size -= 1) {
    const room = wide / size;
    let lines = 1;
    let used = 0;
    let fits = true;
    for (const word of words) {
      const w = ems(word) * 1.02;
      if (w > room) fits = false;
      if (used && used + 0.3 + w > room) {
        lines++;
        used = w;
      } else used += (used ? 0.3 : 0) + w;
    }
    if (fits && lines * size * lead <= high) return size;
  }
  return least;
}
