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

import { useCallback, useEffect, useEffectEvent, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { stepSeconds } from "@/game/pacing";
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
 * A TV that comes in halfway (somebody reloaded it) catches up with the clock.
 */
export function useCues(seq: number, times: readonly number[]): number {
  const { calm, view, serverNow } = useTv();
  const [passed, setPassed] = useState({ seq, n: 0 });
  const plan = times.join();
  const missed = useEffectEvent(() => {
    const total = stepSeconds(view);
    const left = view.pausedLeft ?? (view.deadline === null ? null : view.deadline - serverNow());
    const gone = total === null || left === null ? 0 : total - left / 1000;
    // Hearing about a new step a second late is normal, and no reason to rush it.
    return gone > 1.8 ? gone : 0;
  });
  useEffect(() => {
    const late = missed();
    const timers = plan
      .split(",")
      .filter(Boolean)
      .map((at, i) => setTimeout(() => setPassed({ seq, n: i + 1 }), Math.max(0, Number(at) - late) * 1000));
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
  const size = Math.min(biggest, pitch * 1.08, rows > 1 ? 18 / rows / 1.27 - 1.15 : biggest);
  ids.forEach((id, i) => {
    const row = Math.floor(i / cols);
    const here = Math.min(cols, ids.length - row * cols);
    spots.set(id, { x: (from + to) / 2 + ((i % cols) - (here - 1) / 2) * pitch, y: row * (size * 1.18 + 2.6), size, room: pitch * 0.96 });
  });
  return spots;
}

/** Letters of the text face at its boldest that are not about .62 em wide: measured. */
const WIDTHS: readonly (readonly [RegExp, number])[] = [
  [/\p{Extended_Pictographic}/u, 1.3],
  [/['’.,|! ]/, 0.25],
  [/[ijlI]/, 0.28],
  [/[frt]/, 0.42],
  [/[szJTL]/, 0.55],
  [/[wWmM@]/, 0.93],
  [/\p{Lu}/u, 0.74],
];

/** How wide a name is, in ems. The names are set a little tighter than the rest (see .plate). */
export function ems(name: string): number {
  let sum = 0;
  for (const c of name) sum += (WIDTHS.find(([which]) => which.test(c))?.[1] ?? 0.63) - 0.02;
  return sum;
}

export interface Plate {
  /** Room for the name, in rem. */
  width: number;
  /** Letter size, in rem. */
  size: number;
}

/** The smallest a name gets before it is cut short. */
const SMALLEST = 1.35;

/**
 * The names under a row of people. A long one may use the room a short one
 * next to it leaves over, and people who are as big as each other get letters
 * as big as each other's.
 */
export function plates(spots: Iterable<[PlayerId, Spot]>, name: (id: PlayerId) => string): Map<PlayerId, Plate> {
  const out = new Map<PlayerId, Plate>();
  const rows = new Map<number, [PlayerId, Spot][]>();
  for (const one of spots) if (one[1].room > 0) rows.set(one[1].y, [...(rows.get(one[1].y) ?? []), one]);
  for (const row of rows.values()) {
    row.sort(([, a], [, b]) => a.x - b.x);
    const wide = row.map(([id]) => ems(name(id)));
    const wish = row.map(([, s]) => Math.max(1.5, 1.4 + s.size * 0.055));
    // How far two neighbours would have to give way to each other.
    const give = (i: number, sizes: number[]) => (i < 0 || i + 1 >= row.length ? 1 : Math.min(1, (row[i + 1][1].x - row[i][1].x - 0.45) / ((wide[i] * sizes[i] + wide[i + 1] * sizes[i + 1]) / 2)));
    const own = wish.map((w, i) => w * Math.min(give(i - 1, wish), give(i, wish)));
    const sizes = row.map(([, s], i) => Math.max(SMALLEST, Math.min(...own.filter((_, j) => row[j][1].size === s.size), wish[i])));
    // Still too long for the floor: then the longer of two neighbours is cut short, not both.
    const widths = wide.map((w, i) => w * sizes[i] + 0.2);
    for (let i = 0; i + 1 < row.length; i++) {
      const over = widths[i] + widths[i + 1] - 2 * (row[i + 1][1].x - row[i][1].x - 0.2);
      if (over <= 0) continue;
      const diff = widths[i] - widths[i + 1];
      const [longer, other] = diff > 0 ? [i, i + 1] : [i + 1, i];
      const alone = Math.min(over, Math.abs(diff));
      widths[longer] -= alone + (over - alone) / 2;
      widths[other] -= (over - alone) / 2;
    }
    row.forEach(([id], i) => out.set(id, { size: sizes[i], width: widths[i] }));
  }
  return out;
}
