"use client";

/** How a hand is shown, second by second. The TV and the phones keep to the same times, so that no phone gives away the end. */

import { useEffect, useState } from "react";
import type { View } from "./rules";

/** Seconds between one hand going up and the next. */
export const FLIP = 0.28;
/** How long "31!" stands over the table. */
export const CHEER = 3.2;

/** After so many seconds all hands are up and everybody can see who pays. */
export function allUp(summary: View["summary"]): number {
  if (!summary) return 0;
  return summary.reason === "31" ? CHEER : summary.rows.length * FLIP + 0.5;
}

/** How many of these moments (in seconds) have passed since `key` last changed. */
export function useBeats(key: string, at: readonly number[]): number {
  const [now, setNow] = useState({ key, beat: 0 });
  const plan = at.join();
  useEffect(() => {
    if (!plan) return;
    const timers = plan.split(",").map((s, i) => setTimeout(() => setNow({ key, beat: i + 1 }), Number(s) * 1000));
    return () => timers.forEach(clearTimeout);
  }, [key, plan]);
  return now.key === key ? now.beat : 0;
}
