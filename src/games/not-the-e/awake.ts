"use client";

import { useEffect, useRef, type RefObject } from "react";

/** False for a moment after something has appeared: whoever taps by then was still busy with what stood there before. */
export function useAwake(ms: number): RefObject<boolean> {
  const awake = useRef(false);
  useEffect(() => {
    const timer = setTimeout(() => {
      awake.current = true;
    }, ms);
    return () => clearTimeout(timer);
  }, [ms]);
  return awake;
}
