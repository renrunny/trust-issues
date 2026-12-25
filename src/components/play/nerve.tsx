"use client";

/**
 * What the phones of the three nerve games share: a flood of colour behind the
 * screen, and the player's own character with something in their hands.
 */

import { useEffect, type ReactNode } from "react";
import { buzz } from "@/client/sound";
import type { PublicPlayer } from "@/game/types";
import { Character, type Mood } from "@/components/cast/Character";
import "./nerve.css";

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
    <section className="onlooker-screen flex flex-1 flex-col items-center justify-center text-center" role="status">
      <div className="onlooker">
        <Character key={mood} index={player.avatar} mood={mood} className="animate-pop" style={{ fontSize: "clamp(6.5rem, 23dvh, 12rem)" }} />
        {prop && <span className="onlooker-prop">{prop}</span>}
      </div>
      <h1 className="font-display text-4xl font-extrabold text-balance">{title}</h1>
      {children}
    </section>
  );
}
