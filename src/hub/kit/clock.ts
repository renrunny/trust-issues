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
  const [left, setLeft] = useState<number | null>(null);

  useEffect(() => {
    if (deadline === null || paused) return;
    const update = () => setLeft(Math.max(0, deadline - serverNow()));
    const first = setTimeout(update, 0);
    const timer = setInterval(update, 200);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [deadline, paused, serverNow]);

  if (deadline === null) return { seconds: null, fraction: null, paused };
  // Until the first tick, and while paused, the deadline itself is the best guess.
  const ms = left ?? total;
  return { seconds: Math.ceil(ms / 1000), fraction: Math.min(1, ms / Math.max(1, total)), paused };
}
