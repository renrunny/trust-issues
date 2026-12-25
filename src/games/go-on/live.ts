"use client";

/** The running talk, for the TV and for the couch's phones. */

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { TableView } from "@/hub/contract";
import { usePlayhead } from "@/party";
import type { View } from "./rules";

/**
 * How many seconds the talker has been going. The clock of a talk is started
 * again every few seconds, so this is always the playhead plus what was on the
 * clock before. In every other phase it is the playhead and nothing else.
 */
export function useSpoken(table: TableView, view: View): () => number {
  const now = usePlayhead(table);
  const lead = useRef(0);
  useLayoutEffect(() => {
    lead.current = view.lead ?? 0;
  });
  return useCallback(() => now() + lead.current, [now]);
}

/** Something worked out from the running time, as state: the screen is only drawn again when the answer changes. */
export function useWhen<T extends string | number | boolean | null>(read: () => T, first: T): T {
  const [value, set] = useState<T>(first);
  const latest = useRef(read);
  useLayoutEffect(() => {
    latest.current = read;
  });
  useEffect(() => {
    let frame = 0;
    let last: T | undefined;
    const loop = () => {
      const next = latest.current();
      if (next !== last) set((last = next));
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, []);
  return value;
}
