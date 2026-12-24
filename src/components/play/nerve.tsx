"use client";

/**
 * What the phones of the three nerve games share: a flood of colour behind the
 * screen, the player's own character with something in their hands, and the
 * patience to let the TV go first.
 */

import { useEffect, useState, type ReactNode } from "react";
import { buzz } from "@/client/sound";
import type { PublicPlayer } from "@/game/types";
import { Character, type Mood } from "@/components/cast/Character";
import "./nerve.css";

/**
 * Seconds after a step opens before a phone may say how it went. The TV holds
 * its breath first (BEAT_TIMING), and a phone in somebody's hand must never
 * beat it, not even when the TV gets the news a little later.
 */
export const TV_SHOWS = { doors: 3.7, boom: 1.6, hide: 2.7 } as const;

/** False until the TV has certainly shown it. Also with reduced motion: the phone can't know what the TV is set to. */
export function useTvShown(after: number): boolean {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setShown(true), after * 1000);
    return () => clearTimeout(t);
  }, [after]);
  return shown;
}

/** The phone itself reacts, once, where the browser allows it. */
export function useJolt(when: boolean): void {
  useEffect(() => {
    if (when && navigator.userActivation?.hasBeenActive) buzz([90, 60, 90, 60, 220]);
  }, [when]);
}

/** The whole phone changes colour (nerve.css looks for this from the root). */
export function Flood({ tone }: { tone: "night" | "red" | "gold" | "hot" | "dark" }) {
  return <div aria-hidden className="flood" data-tone={tone} />;
}

/** The player's own character, how they take it, and what they're carrying. */
export function Onlooker({ player, mood, title, prop, children }: { player: PublicPlayer; mood: Mood; title: ReactNode; prop?: ReactNode; children?: ReactNode }) {
  return (
    <section className="flex flex-1 flex-col items-center justify-center gap-4 py-4 text-center" role="status">
      <div className="onlooker">
        <Character key={mood} index={player.avatar} mood={mood} className="animate-pop" style={{ fontSize: "clamp(6.5rem, 23dvh, 12rem)" }} />
        {prop && <span className="onlooker-prop">{prop}</span>}
      </div>
      <h1 className="font-display text-4xl font-extrabold text-balance">{title}</h1>
      {children}
    </section>
  );
}
