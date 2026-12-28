"use client";

import { useEffect, useState } from "react";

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
