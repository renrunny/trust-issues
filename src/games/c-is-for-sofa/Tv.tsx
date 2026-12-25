"use client";

import { useEffect, useRef } from "react";
import type { TvProps } from "@/hub/contract";
import { clipUrl, useBeats, useMusic, type Mood } from "@/party";
import { Exhibition } from "./Exhibition";
import { Hunt } from "./Hunt";
import { Reading } from "./Reading";
import type { View } from "./rules";

/** Late photos are fetched while the lights are off, so that no cloth comes off a gray hole. */
function usePreload(code: string, clips: readonly string[] | undefined): void {
  const kept = useRef(new Map<string, HTMLImageElement>());
  useEffect(() => {
    for (const id of clips ?? []) {
      if (kept.current.has(id)) continue;
      const img = new Image();
      img.src = clipUrl(code, id);
      kept.current.set(id, img);
    }
  }, [code, clips]);
}

export function Tv({ view, table }: TvProps<View>) {
  const { phase } = view;
  usePreload(table.code, view.preload);

  // Nothing plays while the plates turn and the room argues, and nothing in the dark.
  const playing = phase !== "show" && phase !== "develop";
  const total = table.clock ? table.clock.total / 1000 : 0;
  const hunting = phase === "hunt" && !view.settling && total > 20;
  const ending = useBeats(table, hunting ? [total - 10] : [], undefined, `${view.round}:${phase}:${view.settling}`) > 0;
  const mood: Mood = phase === "lock" || (hunting && ending) ? "tense" : phase === "read" ? "soft" : "easy";
  useMusic(table, playing ? "tango" : null, mood);

  if (phase === "over") return <Exhibition view={view} table={table} />;
  if (view.card) return <Reading key={`${view.round}:${view.card.team}`} view={view} table={table} />;
  return <Hunt key={view.round} view={view} table={table} />;
}
