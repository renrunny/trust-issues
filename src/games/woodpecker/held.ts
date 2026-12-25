"use client";

import { useState } from "react";
import type { TableView } from "@/hub/contract";
import { useBeats } from "@/party";
import type { View } from "./rules";
import { playTimes } from "./timing";

/** What the last view that had one said, for as long as the key stays the same. The rules take things away a moment before the picture is done with them. */
export function useHeld<T>(key: string, value: T | undefined): T | undefined {
  const [held, hold] = useState<{ key: string; value: T | undefined }>({ key, value });
  if (held.key !== key || (value !== undefined && value !== held.value)) hold({ key, value });
  return value ?? (held.key === key ? held.value : undefined);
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

/** True from that note to the end of the turn. */
export function useUnwrapped(view: View, table: TableView): boolean {
  const at = unwrapsAt(view);
  const turn = view.turn?.n ?? 0;
  const [seen, see] = useState(0);
  const n = useBeats(table, typeof at === "number" ? [at] : [], undefined, `${table.step}:${view.phase}:${!!view.begun}`);
  const now = !!turn && (at === "already" || (typeof at === "number" && n > 0));
  if (now && seen !== turn) see(turn);
  return !!turn && (now || seen === turn) && (view.pass === 2 || view.phase === "reveal");
}
