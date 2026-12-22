"use client";

/**
 * Keeps the how-to-play cards personal. A phone remembers which games it has
 * already had explained and whether it wants to hear about new ones, tells the
 * room when it sits down, and learns as the show goes on.
 */

import { useCallback, useEffect, useRef } from "react";
import type { ClientView } from "@/game/types";
import { explained, rememberExplained, saveSkipsHowtos, skipsHowtos } from "./storage";
import type { RoomHandle } from "./useRoom";

export function useHowtos(view: ClientView | null, send: RoomHandle["send"]): void {
  const told = useRef<string | null>(null);
  const seat = view?.me.kind === "player" && view.me.id ? `${view.code}:${view.me.id}` : null;

  // Once per seat: what this phone knows already.
  useEffect(() => {
    if (!seat || told.current === seat) return;
    told.current = seat;
    const knows = explained();
    const want = !skipsHowtos();
    if (knows.length || !want) void send({ type: "howto", want, knows });
  }, [seat, send]);

  // Whatever is being explained to this player now needn't be explained on another night.
  const me = view?.me.id;
  const lesson = view?.stage === "intro" && view.intro?.first && me && view.intro.newTo?.includes(me) ? view.intro.key : null;
  useEffect(() => {
    if (lesson) rememberExplained(lesson);
  }, [lesson]);
  const opening = view?.stage === "opening" && view.beats.at(-1)?.t === "howto";
  useEffect(() => {
    if (opening && me) rememberExplained("show");
  }, [opening, me]);
}

/** Turns explanations on or off for this player, now and next time. */
export function useHowtoChoice(send: RoomHandle["send"]): (want: boolean) => Promise<void> {
  return useCallback(
    async (want: boolean) => {
      saveSkipsHowtos(!want);
      await send({ type: "howto", want });
    },
    [send],
  );
}
