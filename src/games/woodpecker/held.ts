"use client";

import { useMemo, useState } from "react";
import type { TableView } from "@/hub/contract";
import { useBeats, usePlayhead } from "@/party";
import type { View } from "./rules";
import { ERUPTION, playTimes } from "./timing";

type Clocked = Pick<TableView, "clock" | "serverNow" | "paused">;

/** What the last view that had one said, for as long as the key stays the same. The rules take things away a moment before the picture is done with them. */
export function useHeld<T>(key: string, value: T | undefined): T | undefined {
  const [held, hold] = useState<{ key: string; value: T | undefined }>({ key, value });
  if (held.key !== key || (value !== undefined && value !== held.value)) hold({ key, value });
  return value ?? (held.key === key ? held.value : undefined);
}

/**
 * A clock that starts when this screen gets to know that something has
 * happened. A phone's tap needs up to a second and a half to arrive here, and a
 * show that ran on the server's clock would be half over by then. null: it
 * hasn't happened yet. "before": it already had when this screen was opened.
 */
export function useSince(table: Clocked, key: string, happened: boolean): Clocked | null | "before" {
  const { serverNow, paused } = table;
  const [is, set] = useState<{ key: string; start: number | null | "before"; paused: number | null }>({ key, start: happened ? "before" : null, paused: null });
  if (is.key !== key) set({ key, start: happened ? serverNow() : null, paused: null });
  else if (happened && is.start === null) set({ key, start: serverNow(), paused: null });
  // A pause takes as long as it takes, and none of it counts.
  else if (typeof is.start === "number" && paused && is.paused === null) set({ ...is, paused: serverNow() });
  else if (typeof is.start === "number" && !paused && is.paused !== null) set({ ...is, start: is.start + serverNow() - is.paused, paused: null });
  const start = is.key === key ? is.start : null;
  return useMemo(() => (typeof start === "number" ? { clock: { deadline: start + 600_000, total: 600_000 }, serverNow, paused } : start), [start, serverNow, paused]);
}

/**
 * When the room hears tonight's instrument for the first time, in seconds on
 * the playhead of this phase. null: not in this phase. "already": it has.
 *
 * Normally that is the performer's own first tap. If their phone is silent, or
 * the woodpecker plays, it is the first note that comes from the TV.
 */
export function unwrapsAt(view: View): number | null | "already" {
  const { phase, performer, reveal, play, begun, locked, quiet, voices, count } = view;
  if (!performer || !voices[performer]) return null;
  const loud = !quiet.includes(performer);
  if (phase === "live") return !begun || !loud ? null : 0;
  if (phase === "tail") return "already";
  if (phase === "replay") return loud && !(play?.stand ?? count?.stand) ? "already" : locked ? "already" : play ? playTimes(play).tune[0] : null;
  if (phase === "reveal") return !reveal?.play || (loud && !reveal.play.stand) ? "already" : playTimes(reveal.play).tune[0];
  return null;
}

export interface Eruption {
  /** The instrument is out of its crate. */
  open: boolean;
  /** It is happening right now, in this phase. */
  now: boolean;
  /** Everybody knows who did it. */
  told: boolean;
  /** Back to the music. */
  back: boolean;
  /** Seconds since the first note. Negative: still under its cloth. */
  since: () => number;
}

/** The moment of the game. `began`: the clock of the performer's first tap (see useSince). */
export function useEruption(view: View, table: Clocked & Pick<TableView, "step">, began: Clocked | null | "before", onBeat: (what: "cloth" | "tag") => void): Eruption {
  const turn = view.turn?.n ?? 0;
  const key = `${table.step}:${view.phase}`;
  const [seen, see] = useState<{ turn: number; key: string } | null>(null);
  const at = unwrapsAt(view);
  const live = view.phase === "live";
  const already = !!turn && (at === "already" || (at !== null && live && began === "before") || (seen?.turn === turn && seen.key !== key));
  const starts = already || typeof at !== "number" ? null : at;
  // On the phone's own time while the phone plays, and on the TV's when the TV does.
  const clock = live && began && began !== "before" ? began : table;
  const playhead = usePlayhead(clock);
  const n = useBeats(clock, starts === null ? [] : [starts, starts + ERUPTION.tag, starts + ERUPTION.back], (i) => i < 2 && onBeat(i ? "tag" : "cloth"), `${key}:${starts}`);
  const now = starts !== null && (n > 0 || starts === 0);
  if ((now || already) && turn && seen?.turn !== turn) see({ turn, key: already ? "" : key });
  return { open: already || now, now, told: already || n > 1, back: already || n > 2, since: () => (already ? 99 : starts === null ? -1 : playhead() - starts) };
}

/** For a phone, which only has to know whether it has happened. */
export function useUnwrapped(view: View, table: TableView): boolean {
  const at = unwrapsAt(view);
  const turn = view.turn?.n ?? 0;
  const [seen, see] = useState(0);
  const n = useBeats(table, typeof at === "number" ? [at] : [], undefined, `${table.step}:${view.phase}:${!!view.begun}`);
  const now = !!turn && (at === "already" || (typeof at === "number" && n > 0));
  if (now && seen !== turn) see(turn);
  return !!turn && (now || seen === turn) && (view.pass === 2 || view.phase === "reveal");
}
