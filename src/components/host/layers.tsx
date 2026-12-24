"use client";

/**
 * Two places outside the scene's own box: behind everything on the TV (part of
 * the set, under the words and the cast) and in front of everything. Scenes
 * use them for what has to reach the edges of the screen, such as an alarm
 * going off: `Fit` may shrink a scene, and then nothing inside it is as wide
 * as the screen any more.
 *
 * Both measure in rem from the middle of the floor, like the scenes, so what
 * hangs here lines up with the actors on every shape of screen.
 */

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import type { PlayerId } from "@/game/types";
import { useTv } from "./bits";
import "./layers.css";

function Layer({ behind = false, children }: { behind?: boolean; children: ReactNode }) {
  const [host, setHost] = useState<Element | null>(null);
  const find = useCallback(
    (el: HTMLElement | null) => {
      const tv = el?.closest(".tv-root") ?? null;
      setHost(behind ? (tv?.querySelector(".tv-behind") ?? null) : tv);
    },
    [behind],
  );
  return (
    <>
      <span hidden ref={find} />
      {host && createPortal(children, host)}
    </>
  );
}

/** Part of the scenery: a box of 80 x 31 rem that stands where the scenes stand. What sticks out of it is seen too. */
export function Behind({ children }: { children: ReactNode }) {
  return (
    <Layer behind>
      <div className="tv-floor">{children}</div>
    </Layer>
  );
}

/** Over everything, buttons and players' strip included. For a flash or a flood of light, never for words. */
export function InFront({ children }: { children: ReactNode }) {
  return (
    <Layer>
      <div className="tv-front" aria-hidden>
        {children}
      </div>
    </Layer>
  );
}

/**
 * How many of these moments have passed since step `seq` came up. Unlike
 * useLater it starts again with every step, so one scene can play through
 * several without being taken down. With reduced motion all have passed.
 */
export function useCues(seq: number, times: readonly number[]): number {
  const { calm } = useTv();
  const [passed, setPassed] = useState({ seq, n: 0 });
  const plan = times.join();
  useEffect(() => {
    const timers = plan
      .split(",")
      .filter(Boolean)
      .map((at, i) => setTimeout(() => setPassed({ seq, n: i + 1 }), Number(at) * 1000));
    return () => timers.forEach(clearTimeout);
  }, [seq, plan]);
  return calm ? times.length : passed.seq === seq ? passed.n : 0;
}

/* ------------------------------------------------------------------ */
/* Standing people in a scene                                          */
/* ------------------------------------------------------------------ */

/** Where someone's feet are and how big they are, in rem. A scene is 76 x 31 and y counts up from the players' strip. */
export interface Spot {
  x: number;
  y: number;
  size: number;
  /** Width there is for a name. */
  room: number;
}

/** Spreads a crowd over a piece of floor, in rows if it is a big one. The front row fills first. */
export function spread(ids: readonly PlayerId[], from: number, to: number, biggest: number, perRow: number, widest = biggest * 1.3): Map<PlayerId, Spot> {
  const spots = new Map<PlayerId, Spot>();
  const rows = Math.max(1, Math.ceil(ids.length / perRow));
  const cols = Math.max(1, Math.ceil(ids.length / rows));
  const pitch = Math.min(widest, (to - from) / cols);
  const size = Math.min(biggest, pitch * 1.08, rows > 1 ? 18 / rows / 1.27 - 1 : biggest);
  ids.forEach((id, i) => {
    const row = Math.floor(i / cols);
    const here = Math.min(cols, ids.length - row * cols);
    spots.set(id, { x: (from + to) / 2 + ((i % cols) - (here - 1) / 2) * pitch, y: row * (size * 1.18 + 2), size, room: pitch * 0.96 });
  });
  return spots;
}

/** As big as the space under somebody's feet allows, and never too small for the couch. */
export function nameSize(length: number, room: number, size: number): string {
  return `${Math.max(1.5, Math.min(1.4 + size * 0.055, room / (length * 0.6))).toFixed(2)}rem`;
}
