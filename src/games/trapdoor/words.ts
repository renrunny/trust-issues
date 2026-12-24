/** Small things that both screens say or count in the same way. */

import { useEffect, useState } from "react";

/** "350" or "−50", with a proper minus. */
export const points = (n: number): string => n.toLocaleString("en-US").replace("-", "\u2212");

/** "+200" or "−400" */
export const change = (n: number): string => (n > 0 ? `+${points(n)}` : points(n));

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
