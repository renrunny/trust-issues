"use client";

/**
 * What the phones of the three nerve games share: a flood of colour behind the
 * screen, the player's own character with something in their hands, and the
 * patience to let the TV go first.
 */

import { useEffect, useEffectEvent, useState, type ReactNode } from "react";
import { buzz } from "@/client/sound";
import type { RoomHandle } from "@/client/useRoom";
import { stepSeconds } from "@/game/pacing";
import type { ClientView, PublicPlayer } from "@/game/types";
import { Character, type Mood } from "@/components/cast/Character";
import "./nerve.css";

/**
 * Seconds the TV may be behind a phone. Without live pings every screen asks
 * for news now and then, and the TV may be the last to have asked.
 */
const BEHIND = { live: 0.8, asking: 2.2 } as const;

/** How long the moment on the TV has been going. Without a clock running, it starts when this phone sees it. */
function secondsIn(view: ClientView, now: number): number {
  const total = stepSeconds(view);
  const left = view.pausedLeft ?? (view.deadline === null ? null : view.deadline - now);
  return total === null || left === null ? 0 : total - left / 1000;
}

/**
 * False until the TV has certainly got `after` seconds into the moment that is
 * on (see BEAT_TIMING): a phone in somebody's hand must never beat it. Goes by
 * the room's clock, so a phone that joins halfway is on time as well.
 */
export function useTvShown(room: RoomHandle, view: ClientView, after: number): boolean {
  const { serverNow } = room;
  const step = `${view.gameNo}:${view.seq}`;
  const at = after + (room.live ? BEHIND.live : BEHIND.asking);
  const paused = view.pausedLeft !== null;
  const [shown, setShown] = useState(() => (secondsIn(view, serverNow()) >= at ? step : null));
  const left = useEffectEvent(() => Math.max(0, at - secondsIn(view, serverNow())));
  useEffect(() => {
    if (paused) return;
    const t = setTimeout(() => setShown(step), left() * 1000);
    return () => clearTimeout(t);
  }, [step, at, paused]);
  return shown === step;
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
