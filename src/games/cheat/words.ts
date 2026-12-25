/** Small things that both screens say or count in the same way. */

import { useEffect, useState } from "react";
import { cap } from "@/games/_shared/play";
import type { View } from "./rules";

const NUMBERS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight"];

export const inWords = (n: number): string => NUMBERS[n] ?? String(n);

/** "two eights", for cards that haven't been put down yet. */
export const claimed = (n: number, { rankName, rankNames }: Pick<View, "rankName" | "rankNames">): string => `${inWords(n)} ${n === 1 ? rankName : rankNames}`;

/** "Three sevens!", the way it is said out loud. */
export const spoken = (words: string): string => `${cap(words)}!`;

/** A line of the game's own words, sentence by sentence. */
export const sentences = (line: string): string[] => line.split(/(?<=\.) /);

/** "never", "once", "twice", "3 times" */
export const times = (n: number): string => ["never", "once", "twice"][n] ?? `${n} times`;

/** When a card of `count` is turned over, in seconds from the call, and when all of them are. */
export const turnsAt = (i: number, count: number): number => 0.7 + i * Math.min(0.42, 1.7 / count);
export const allTurned = (count: number): number => turnsAt(count - 1, count) + 0.5;

/**
 * False at first, true `seconds` after `moment` began: the couch gets a beat to
 * look before the screen says how it went. At once when there is nothing to wait for.
 */
export function useBeat(moment: string, seconds: number): boolean {
  const [past, setPast] = useState("");
  useEffect(() => {
    if (!seconds) return;
    const timer = setTimeout(() => setPast(moment), seconds * 1000);
    return () => clearTimeout(timer);
  }, [moment, seconds]);
  return !seconds || past === moment;
}
