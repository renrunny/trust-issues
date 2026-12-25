"use client";

/** Pieces that the TV, the phones and the home page all draw. */

import type { CSSProperties, ReactNode } from "react";
import { TILES } from "@/games/client.generated";
import { cx } from "@/components/ui";
import { Wordmark } from "./brand";

/** A game's box art. Fills its parent. */
export function BoxArt({ game, className }: { game: string; className?: string }) {
  const Tile = TILES[game];
  return (
    <span aria-hidden className={cx("cq-box block size-full overflow-hidden", className)}>
      {Tile && <Tile />}
    </span>
  );
}

/** What games of every kind are paid in: 3 for winning, 2 for second, 1 for playing. 1em tall. */
export function Crown({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <svg viewBox="0 0 24 20" className={cx("inline-block shrink-0", className)} style={{ height: "1em", width: "1.2em", ...style }} aria-hidden>
      <path d="M2.2 5.2 7 9.4 12 2l5 7.4 4.8-4.2-1.9 10.3H4.1z" fill="var(--color-gold)" stroke="#8a6200" strokeWidth="1.1" strokeLinejoin="round" />
      <rect x="4.1" y="16.6" width="15.8" height="2.6" rx="1.1" fill="var(--color-gold)" stroke="#8a6200" strokeWidth="1.1" />
    </svg>
  );
}

export function Crowns({ n, className }: { n: number; className?: string }) {
  return (
    <span className={cx("text-gold font-display tabular inline-flex items-center gap-[0.25em] font-extrabold whitespace-nowrap", className)}>
      <Crown />
      <span aria-hidden>{n}</span>
      <span className="sr-only">
        {n} {n === 1 ? "crown" : "crowns"}
      </span>
    </span>
  );
}

/** Full-screen centred message for loading, missing rooms and errors. */
export function HubSplash({ title, children, spinner }: { title?: string; children?: ReactNode; spinner?: boolean }) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 p-8 text-center">
      <Wordmark className="text-3xl" />
      {spinner && <span role="status" aria-label="Loading" className="size-10 animate-spin rounded-full border-4 border-white/20 border-t-gold" />}
      {title && <h1 className="font-display text-3xl font-extrabold">{title}</h1>}
      {children && <div className="text-mute max-w-md text-lg">{children}</div>}
    </main>
  );
}

/** Reads as "players" next to a number, where there is no room for the word. */
export function PersonIcon() {
  return (
    <svg aria-hidden viewBox="0 0 20 20" className="mb-[0.1em] inline-block size-[0.95em]" fill="currentColor">
      <circle cx="10" cy="5.6" r="4.1" />
      <path d="M2.2 18.4c0-4.2 3.5-7 7.8-7s7.8 2.8 7.8 7z" />
    </svg>
  );
}
