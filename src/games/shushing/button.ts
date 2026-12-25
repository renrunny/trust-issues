"use client";

/** A thumb on a button for as long as a sound lasts, and the messages about it. */

import { useCallback, useEffect, useRef, useState } from "react";
import type { SendResult, TableView } from "@/hub/contract";
import { usePlayhead } from "@/party";
import type { Move, View } from "./rules";
import { buttonsCount } from "./stage";

/** Without a listening phone the rules hear about it this often, in seconds, so that she keeps stirring. */
const AGAIN = 0.8;
/** The hub's way of saying "not now". Everything else is an answer. */
const NOT_NOW = /paused|couldn't reach/i;

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

export interface Button {
  held: boolean;
  /** The last time it was held in this stretch. */
  last: { from: number; to: number } | null;
  down(): void;
  up(): void;
}

/** `longest`: lets go by itself after that many seconds. */
export function useButton(what: "line" | "noise", view: View, table: TableView, send: (move: Move) => Promise<SendResult>, longest = Infinity): Button {
  const playhead = usePlayhead(table);
  const [held, setHeld] = useState(false);
  const [last, setLast] = useState<Button["last"]>(null);
  const hold = useRef<{ from: number; told: number } | null>(null);
  const latest = useRef({ view, paused: table.paused, send, longest, here: true });
  useEffect(() => {
    latest.current = { view, paused: table.paused, send, longest, here: true };
  });
  useEffect(
    () => () => {
      latest.current.here = false;
    },
    [],
  );
  const now = useCallback(() => latest.current.view.base + playhead(), [playhead]);

  const down = useCallback(() => {
    if (hold.current || latest.current.paused) return;
    const from = now();
    hold.current = { from, told: from };
    setHeld(true);
    setLast(null);
    void latest.current.send({ type: "pad", what, from, to: from, on: true });
  }, [now, what]);

  const up = useCallback(() => {
    if (!hold.current) return;
    const { from } = hold.current;
    const to = Math.max(from, Math.min(now(), from + latest.current.longest));
    hold.current = null;
    setHeld(false);
    setLast({ from, to });
    // Letting go has to arrive, or the line hangs in the air. A pause or a dead spot in the Wi-Fi only delays it.
    void (async () => {
      for (let tries = 0; tries < 12; tries++) {
        // The first wait is only a blink: if it is the pause that has lifted the thumb, this hook hears about it a moment later.
        do await wait(tries ? 300 : 0);
        while (latest.current.here && latest.current.paused);
        if (!latest.current.here) return;
        const res = await latest.current.send({ type: "pad", what, from, to, on: false });
        if (res.ok || !NOT_NOW.test(res.message)) return;
      }
    })();
  }, [now, what]);

  useEffect(() => {
    if (!held) return;
    const timer = setInterval(() => {
      const h = hold.current;
      if (!h || latest.current.paused) return;
      const t = now();
      if (t - h.from >= latest.current.longest) return up();
      if (t - h.told >= AGAIN && buttonsCount(latest.current.view, t)) {
        h.told = t;
        void latest.current.send({ type: "pad", what, from: h.from, to: t, on: true });
      }
    }, 100);
    return () => clearInterval(timer);
  }, [held, now, up, what]);

  return { held, last, down, up };
}
