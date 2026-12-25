"use client";

import { useEffect, useState } from "react";
import type { TableView } from "@/hub/contract";

export interface Clock {
  /** Whole seconds left, rounded up. Null when no clock is running (or a hidden one is). */
  seconds: number | null;
  /** 1 when the clock starts, 0 when it runs out. Null when no clock is running. */
  fraction: number | null;
  paused: boolean;
}

/** Ticks a few times a second while a clock is running. */
export function useClock(table: Pick<TableView, "clock" | "serverNow" | "paused">): Clock {
  const { clock, serverNow, paused } = table;
  const deadline = clock?.deadline ?? null;
  const total = clock?.total ?? 1;
  // Which deadline the reading belongs to, so a new step never shows the last one's zero.
  const [reading, setReading] = useState<{ deadline: number; left: number } | null>(null);

  useEffect(() => {
    if (deadline === null) return;
    const update = () => setReading({ deadline, left: Math.max(0, deadline - serverNow()) });
    // A page that opens during a pause has nothing to stand still at yet. While paused the deadline moves along.
    const first = setTimeout(() => (paused ? setReading((r) => r ?? { deadline, left: Math.max(0, deadline - serverNow()) }) : update()), 0);
    if (paused) return () => clearTimeout(first);
    const timer = setInterval(update, 200);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [deadline, paused, serverNow]);

  if (deadline === null) return { seconds: null, fraction: null, paused };
  // Before the first tick on a new deadline, read the clock here: last step's reading says nothing about this one.
  const ms = reading && (paused || reading.deadline === deadline) ? reading.left : Math.max(0, deadline - serverNow());
  return { seconds: Math.ceil(ms / 1000), fraction: Math.min(1, ms / Math.max(1, total)), paused };
}
