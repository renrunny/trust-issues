"use client";

import { useEffect, useRef, useState } from "react";
import { fmt } from "@/hub/kit";

/** A number that runs to its new value, in steps that a score can really have. */
export function Climb({ to, calm }: { to: number; calm: boolean }) {
  const [shown, setShown] = useState(to);
  const now = useRef(to);
  useEffect(() => {
    const from = calm ? to : now.current;
    const start = performance.now();
    let frame = requestAnimationFrame(function run(t) {
      const f = from === to ? 1 : Math.min(1, Math.max(0, t - start) / 600);
      now.current = f === 1 ? to : Math.round((from + (to - from) * (1 - (1 - f) ** 3)) / 50) * 50;
      setShown(now.current);
      if (f < 1) frame = requestAnimationFrame(run);
    });
    return () => cancelAnimationFrame(frame);
  }, [to, calm]);
  return <>{fmt(calm ? to : shown)}</>;
}
