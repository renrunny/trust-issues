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
    let res: SendResult;
    try {
      res = await request();
    } finally {
      // Whatever goes wrong, the button comes back.
      inFlight.current.delete(key);
      setBusy(new Set(inFlight.current));
    }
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

/**
 * A setting that changes under the finger. It shows what was asked for at
 * once, and however fast the taps come, the last one is what the room ends
 * up with: while one request is out, only the newest wish waits for its turn.
 */
export function useWanted<T>(actual: T, send: (value: T) => Promise<SendResult | null>): [T, (value: T) => void] {
  const [wanted, setWanted] = useState<{ value: T } | null>(null);
  const newest = useRef<{ value: T } | null>(null);
  const sendRef = useRef(send);
  useEffect(() => {
    sendRef.current = send;
  });

  const want = useCallback((value: T) => {
    const waiting = newest.current !== null;
    newest.current = { value };
    setWanted({ value });
    if (waiting) return;
    void (async () => {
      let ok = true;
      let sent: { value: T } | null = null;
      while (ok && newest.current && newest.current !== sent) {
        sent = newest.current;
        ok = (await sendRef.current(sent.value))?.ok ?? false;
      }
      newest.current = null;
      setWanted(null);
    })();
  }, []);

  return [wanted ? wanted.value : actual, want];
}
