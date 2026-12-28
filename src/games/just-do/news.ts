"use client";

/** What time it is in the game, and which piece of news this phone is showing. */

import { useCallback, useLayoutEffect, useRef, useState } from "react";
import type { PlayerId, TableView } from "@/hub/contract";
import { usePlayhead } from "@/party";
import { emptyList, owedAt, turnTo, type Playing } from "./playlist";
import type { News, View } from "./rules";

/** The second of the game, as in the rules. The clock is cut into pieces, and where two of them meet it may seem to step back a little: then it waits. */
export function useSecond(view: Pick<View, "from">, table: TableView): () => number {
  const playhead = usePlayhead(table);
  const { from } = view;
  const it = useRef({ from, last: 0 });
  useLayoutEffect(() => {
    it.current.from = from;
  }, [from]);
  return useCallback(() => {
    const now = it.current.from + playhead();
    const { last } = it.current;
    if (now < last && now > last - 2) return last;
    return (it.current.last = now);
  }, [playhead]);
}

export interface Showing {
  now: Playing | null;
  /** False before a newspaper spins, when everybody holds their breath. */
  begun: boolean;
  /** News whose peanuts are still on their way. */
  owed: News[];
}

const NOTHING: Showing = { now: null, begun: false, owed: [] };

/** `hold`: this phone is being asked something and shows nothing else. */
export function useNews(view: View, table: Pick<TableView, "paused">, me: PlayerId, second: () => number, hold: boolean): Showing {
  const { news, phase, held } = view;
  const { paused } = table;
  const list = useRef(emptyList());
  const [showing, setShowing] = useState<Showing>(NOTHING);
  const latest = useRef(news);
  useLayoutEffect(() => {
    latest.current = news;
  }, [news]);
  const key = news.map((x) => x.n).join(" ");
  const on = phase === "talk" || phase === "lock";
  const bell = phase === "lock" && !held;

  // Before anybody sees the new picture: otherwise the lobby would blink in between, with the lamps up and a newspaper gone.
  useLayoutEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const look = () => {
      const t = second();
      const next = turnTo(list.current, latest.current, { t, me, on, hold, bell });
      const { now } = list.current;
      const begun = !!now && t >= now.start;
      const owed = owedAt(list.current, t);
      setShowing((old) => (old.now === now && old.begun === begun && old.owed.length === owed.length && old.owed.every((x, i) => x === owed[i]) ? old : { now, begun, owed }));
      if (next !== null) timer = setTimeout(look, (next - t) * 1000 + 8);
    };
    if (!paused) look();
    return () => clearTimeout(timer);
  }, [key, on, bell, hold, paused, me, second]);
  return on ? showing : NOTHING;
}
