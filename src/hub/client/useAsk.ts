"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { SendResult } from "./useHub";

export interface Asker {
  /**
   * Runs a request under a key. A second call with the same key while the
   * first is in flight does nothing, so a double press can never fire twice.
   */
  run: (key: string, request: () => Promise<SendResult>) => Promise<SendResult | null>;
  busy: ReadonlySet<string>;
  /** What went wrong, for a few seconds. Never says "too late": the new screen already shows that. */
  problem: string | null;
}

export function useAsk(): Asker {
  const [busy, setBusy] = useState<ReadonlySet<string>>(() => new Set());
  const [problem, setProblem] = useState<string | null>(null);
  const inFlight = useRef(new Set<string>());
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const run = useCallback<Asker["run"]>(async (key, request) => {
    if (inFlight.current.has(key)) return null;
    inFlight.current.add(key);
    setBusy(new Set(inFlight.current));
    const res = await request();
    inFlight.current.delete(key);
    setBusy(new Set(inFlight.current));
    if (timer.current) clearTimeout(timer.current);
    if (res.ok || res.code === "stale") setProblem(null);
    else {
      setProblem(res.message);
      timer.current = setTimeout(() => setProblem(null), 5000);
    }
    return res;
  }, []);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  return { run, busy, problem };
}
