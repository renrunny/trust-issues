"use client";

import type { CSSProperties } from "react";
import { useCalm } from "@/client/storage";
import "./kit.css";

const COLOURS = ["var(--color-gold)", "var(--color-coral)", "var(--color-mint)", "var(--color-sky)", "var(--color-violet)"];

/** Confetti over the whole screen. Left out entirely when motion is reduced. */
export function Confetti({ delay = 0 }: { delay?: number }) {
  const calm = useCalm();
  if (calm) return null;
  return (
    <div className="pointer-events-none fixed inset-0 z-20 overflow-hidden" aria-hidden>
      {Array.from({ length: 72 }, (_, i) => (
        <span
          key={i}
          className="kit-confetti"
          style={
            {
              left: `${(i * 37 + 11) % 100}%`,
              background: COLOURS[i % COLOURS.length],
              animationDelay: `${delay + ((i * 53) % 34) / 10}s`,
              "--drift": `${((i * 29) % 21) - 10}vw`,
              "--spin": `${360 + ((i * 97) % 720)}deg`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}
