"use client";

/** Seconds on the running clock, as state. */

import { useEffect, useState } from "react";
import type { TableView } from "@/hub/contract";
import { usePlayhead } from "@/party";

/**
 * Like useT(), but it knows which clock its seconds are from. `clock` changes
 * whenever the rules start a new one: until that has ticked it says 0, where
 * useT() would show the seconds of the last scene for one more frame. That is
 * enough for a wrong line to flash by at the start of every stretch.
 */
export function useSeconds(table: TableView, perSecond: number, clock: string, on = true): number {
  const playhead = usePlayhead(table);
  const [{ of, t }, tick] = useState({ of: clock, t: 0 });
  useEffect(() => {
    if (!on) return;
    let frame = 0;
    let last = -1;
    const loop = () => {
      const step = Math.floor(playhead() * perSecond);
      if (step !== last) {
        last = step;
        tick({ of: clock, t: step / perSecond });
      }
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [on, perSecond, clock, playhead]);
  return of === clock ? t : 0;
}
