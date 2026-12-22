"use client";

import { useEffect, useState } from "react";

/** After this many seconds a parcel looks as hot as it gets. It says nothing about when it goes off. */
export const HOTTEST_AFTER = 28;

/** Milliseconds the fuse has burned, by this device's idea of the server's clock. */
export function useBurned(round: { burned: number; since: number }, running: boolean, serverNow: () => number): number {
  const { burned, since } = round;
  const [extra, setExtra] = useState(0);
  useEffect(() => {
    if (!running) return;
    const update = () => setExtra(Math.max(0, serverNow() - since));
    const first = setTimeout(update, 0);
    const timer = setInterval(update, 100);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [since, running, serverNow]);
  return burned + (running ? extra : 0);
}
