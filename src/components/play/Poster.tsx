"use client";

/**
 * The picture on a phone that has nothing to ask: this player's own character,
 * on their own colour, taking it the way they should be taking it. Whoever
 * else the moment is about stands beside them.
 */

import type { CSSProperties, ReactNode } from "react";
import type { PublicPlayer } from "@/game/types";
import { Character, memberOf, type Mood } from "@/components/cast/Character";
import { Polly } from "@/components/cast/Polly";
import { cx } from "@/components/ui";
import type { Sticker } from "./aside";

/** Two eyes looking up at something better. */
export function EyesIcon({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 48 30" className={cx("h-[0.95em] w-auto shrink-0", className)}>
      {[13, 35].map((x) => (
        <g key={x}>
          <ellipse cx={x} cy="15" rx="11" ry="13.5" fill="#fff" />
          <circle cx={x + 1.5} cy="8.5" r="5.2" fill="#22143f" />
        </g>
      ))}
    </svg>
  );
}

interface Spot {
  /** Middle of the figure, in percent of the picture's width. */
  x: number;
  /** Standing on the step at the back. */
  up?: boolean;
}

/** Where the others stand, for one, two, and more of them. */
const SPOTS: Record<1 | 2 | 3 | 4, readonly Spot[]> = {
  1: [{ x: 79 }],
  2: [{ x: 15 }, { x: 85 }],
  3: [{ x: 63 }, { x: 86 }, { x: 75, up: true }],
  4: [{ x: 63 }, { x: 86 }, { x: 63, up: true }, { x: 86, up: true }],
};

export function Poster({
  player,
  mood = "idle",
  crowned,
  others = [],
  othersMood = "idle",
  sticker,
  tag,
  children,
}: {
  player?: PublicPlayer;
  mood?: Mood;
  crowned?: boolean;
  others?: readonly PublicPlayer[];
  othersMood?: Mood;
  sticker?: Sticker;
  /** The small print in the corner. */
  tag?: ReactNode;
  /** A prop, standing on the floor beside them. */
  children?: ReactNode;
}) {
  const crowd = others.slice(0, 4);
  const n = crowd.length as 0 | 1 | 2 | 3 | 4;
  return (
    <div className="poster" data-with={children ? "prop" : n} data-crowned={crowned || undefined} style={{ "--tone": player ? memberOf(player.avatar).color : "var(--color-violet)" } as CSSProperties} aria-hidden>
      <span className="poster-spot" />
      <span className="poster-floor" />
      {n > 2 && <span className="poster-step" />}
      {n > 0 &&
        crowd
          .map((p, i) => ({ p, at: SPOTS[n as 1 | 2 | 3 | 4][i], i }))
          // The ones at the back first, so that the front row stands in front.
          .sort((a, b) => Number(!!b.at.up) - Number(!!a.at.up))
          .map(({ p, at, i }) => (
            <span key={p.id} className="poster-other" data-up={at.up} style={{ left: `${at.x}%` }}>
              {/* Everybody faces the one the picture is about. */}
              <Character index={p.avatar} mood={othersMood} flip={at.x > 50} still={n > 2} className="animate-pop" style={{ animationDelay: `${0.12 + i * 0.09}s` }} />
            </span>
          ))}
      {children && (
        <span className="poster-prop">
          <span className="animate-pop">{children}</span>
        </span>
      )}
      <span className="poster-me">
        {player ? <Character key={mood} index={player.avatar} mood={mood} crowned={crowned} className="animate-pop" /> : <Polly mood={mood} />}
      </span>
      {tag && <span className="poster-tag">{tag}</span>}
      {sticker && (
        <span key={sticker.text} className="poster-sticker animate-stamp font-display tabular" data-tone={sticker.tone}>
          {sticker.text}
        </span>
      )}
    </div>
  );
}
