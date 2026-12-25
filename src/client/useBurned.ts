"use client";

import { useEffect, useState } from "react";

/** After this many seconds a parcel looks as hot as it gets. It says nothing about when it goes off. */
export const HOTTEST_AFTER = 28;

/** Milliseconds the fuse has burned, by this device's idea of the server's clock. `every` is how often it is counted, in milliseconds. */
export function useBurned(round: { burned: number; since: number }, running: boolean, serverNow: () => number, every = 100): number {
  const { burned, since } = round;
  // Kept with the moment it was counted from: after a throw, the seconds of the last holder are not the new one's.
  const [extra, setExtra] = useState({ since, ms: 0 });
  useEffect(() => {
    if (!running) return;
    const update = () => setExtra({ since, ms: Math.max(0, serverNow() - since) });
    const first = setTimeout(update, 0);
    const timer = setInterval(update, every);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [since, running, serverNow, every]);
  return burned + (running && extra.since === since ? extra.ms : 0);
}
