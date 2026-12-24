"use client";

/** Showing the commentary (see play.ts): names filled in, and a sound for each new line on the TV. */

import { Fragment, useEffect, useRef } from "react";
import type { TableView } from "@/hub/contract";
import { cue, type Cue } from "@/hub/kit";
import type { News, Sound } from "./play";

const CUES: Record<Sound, Cue> = {
  card: "card",
  draw: "card",
  shuffle: "shuffle",
  dice: "dice",
  chips: "chips",
  knock: "knock",
  good: "safe",
  bad: "ouch",
  big: "award",
  win: "winner",
  reveal: "reveal",
};

/** A line with the names filled in, as plain text. */
export function plain(text: string, table: Pick<TableView, "who">): string {
  return text.replace(/\{([^}]+)\}/g, (_, id: string) => table.who(id).name);
}

/** A line with the names filled in and standing out. */
export function Line({ text, table }: { text: string; table: Pick<TableView, "who"> }) {
  return (
    <>
      {text.split(/(\{[^}]+\})/g).map((part, i) =>
        part.startsWith("{") ? (
          <b key={i} className="text-paper font-extrabold">
            {table.who(part.slice(1, -1)).name}
          </b>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        ),
      )}
    </>
  );
}

/**
 * Plays the sounds of lines that arrived since the last look, a beat apart.
 * For the TV only. Whatever was there when the screen opened stays silent.
 */
export function useNewsSounds(news: readonly News[]): void {
  const heard = useRef<number | null>(null);
  const newest = news.at(-1)?.n ?? 0;
  useEffect(() => {
    const from = heard.current;
    heard.current = newest;
    // A new game starts counting again from one.
    if (from === null || newest < from) return;
    const fresh = news.filter((x) => x.n > from && x.sound).slice(-4);
    const timers = fresh.map((x, i) => setTimeout(() => cue(CUES[x.sound!]), i * 260));
    return () => {
      // Lines that come thick and fast may cut each other short, but the first of each batch has already played.
      for (const t of timers.slice(1)) clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a line never changes once it is out
  }, [newest]);
}
