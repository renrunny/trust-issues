"use client";

import { useCallback, useEffect, useState } from "react";
import { changeHouse, fetchHouse, type ApiResult, type House, type HouseAsk, type Session } from "@/client/api";

export interface HouseHandle {
  /** undefined while loading, null when nobody is signed in on this device. */
  house: House | null | undefined;
  /** Whether signing in is on offer at all. */
  ready: boolean;
  reload: () => void;
  change: (ask: HouseAsk, session?: Session | null) => Promise<ApiResult<{ house: House | null }>>;
}

/** The house this browser is signed in to. The sign-in itself is a cookie that scripts can't read. */
export function useHouse(): HouseHandle {
  const [house, setHouse] = useState<House | null | undefined>(undefined);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void fetchHouse().then((res) => {
      // No answer means no house for now. Playing never depends on it.
      if (cancelled) return;
      setHouse(res.ok ? res.house : null);
      setReady(res.ok && res.ready);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const reload = useCallback(() => {
    void fetchHouse().then((res) => {
      if (res.ok) setHouse(res.house);
    });
  }, []);

  const change = useCallback(async (ask: HouseAsk, session: Session | null = null) => {
    const res = await changeHouse(ask, session);
    if (res.ok) setHouse(res.house);
    return res;
  }, []);

  return { house, ready, reload, change };
}
