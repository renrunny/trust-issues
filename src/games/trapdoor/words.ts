/** Small things that both screens say or count in the same way. */

import { useEffect, useState } from "react";
import type { View } from "./rules";

/** "350" or "−50", with a proper minus. */
export const points = (n: number): string => n.toLocaleString("en-US").replace("-", "\u2212");

/** "+200" or "−400" */
export const change = (n: number): string => (n > 0 ? `+${points(n)}` : points(n));

/** "two queens", for cards that haven't been put down yet. */
export const claimed = (n: number, { ranks }: Pick<View, "ranks">): string => `${["no", "one", "two", "three"][n]} ${n === 1 ? ranks.slice(0, -1) : ranks}`;

/** "a queen", "an ace" */
export const single = ({ rank, ranks }: Pick<View, "rank" | "ranks">): string => `${rank === "A" ? "an" : "a"} ${ranks.slice(0, -1)}`;

/** "once", "3 times", "never" */
export const times = (n: number): string => ["never", "once", "twice"][n] ?? `${n} times`;

/** How long it takes to turn over the cards that were called, and to see what they are, in ms. */
export const turning = (cards: number): number => 1000 + cards * 350;

/**
 * False at first, true `ms` after `moment` began: a beat for the couch before
 * the screen says how it went. Straight away when `ms` is 0.
 */
export function useBeat(moment: string, ms: number): boolean {
  const [past, setPast] = useState("");
  useEffect(() => {
    if (!ms) return;
    const timer = setTimeout(() => setPast(moment), ms);
    return () => clearTimeout(timer);
  }, [moment, ms]);
  return !ms || past === moment;
}
