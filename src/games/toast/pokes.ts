"use client";

/**
 * What has been poked on this phone, and telling the others about it. A poke
 * counts here and now, whatever the network does. Every report holds all of
 * them, so that a lost one doesn't matter.
 */

import { useCallback, useEffect, useRef, type RefObject } from "react";
import type { PlayerId, SendResult, TableView } from "@/hub/contract";
import { HOLD_SECONDS, type Runaway } from "./engine";
import type { Move, View } from "./rules";

/** Each runaway that was poked here, by its number, and the second at which it was. Null: before this page was opened, and only the server knows when. */
export type Pokes = Map<number, number | null>;

/** How often a phone looks whether it has something to say, in ms. */
const LOOK = 120;
/** And how long it waits after it was turned away. */
const AGAIN = 600;

const read = (key: string): [number, number][] => {
  try {
    const list: unknown = JSON.parse(sessionStorage.getItem(key) ?? "[]");
    return Array.isArray(list) ? list.filter((p): p is [number, number] => Array.isArray(p) && typeof p[0] === "number" && typeof p[1] === "number") : [];
  } catch {
    return [];
  }
};

/** Nothing more will happen on this phone: when that was, or null as long as something may. */
function doneAt(here: readonly Runaway[], pokes: Pokes): number | null {
  let last = 0;
  for (const r of here) {
    const at = pokes.get(r.n);
    if (at === undefined) return null;
    last = Math.max(last, at ?? r.open);
  }
  return here.length ? last : null;
}

export function usePokes({ view, table, me, send, second }: { view: View; table: TableView; me: PlayerId; send: (m: Move) => Promise<SendResult>; /** The second of the round's clock. */ second: () => number }): { pokes: RefObject<Pokes>; add: (n: number, t: number) => void } {
  const { phase, round, mine } = view;
  const live = (phase === "run" || phase === "lock") && !!mine?.in;
  const key = `toast:${table.code}:${table.gameNo}:${round}:${me}`;
  const pokes = useRef<Pokes>(new Map());
  const book = useRef({ key: "", sent: 0, last: false, busy: false, wait: 0 });

  // Once per round: what this phone remembers, and what it has told before it was reloaded.
  const told = mine?.poked.join(" ") ?? "";
  useEffect(() => {
    if (!live) return;
    if (book.current.key !== key) {
      book.current = { key, sent: 0, last: false, busy: false, wait: 0 };
      pokes.current = new Map(read(key));
    }
    for (const n of told ? told.split(" ").map(Number) : []) if (!pokes.current.has(n)) pokes.current.set(n, null);
  }, [live, key, told]);

  const add = useCallback(
    (n: number, t: number) => {
      // As it is: rounded, it might say another number than the one people saw.
      pokes.current.set(n, t);
      if (!live) return;
      try {
        sessionStorage.setItem(key, JSON.stringify([...pokes.current].filter((p) => p[1] !== null)));
      } catch {
        // Somebody has switched it off. Then a reload forgets.
      }
    },
    [live, key],
  );

  const latest = useRef({ view, send, second, paused: table.paused });
  useEffect(() => {
    latest.current = { view, send, second, paused: table.paused };
  });
  useEffect(() => {
    if (!live) return;
    const look = () => {
      const it = book.current;
      const { view: v, second: clock, paused, send: tell } = latest.current;
      if (it.key !== key || it.busy || it.last || paused || !v.mine || performance.now() < it.wait) return;
      const t = clock();
      const [first, next, end] = v.mine.reports;
      const done = doneAt(v.mine.here, pokes.current);
      const last = v.phase === "lock" || t >= end || (done !== null && t >= done + HOLD_SECONDS);
      const due = t >= next ? 2 : t >= first ? 1 : 0;
      if (!last && due <= it.sent) return;
      it.busy = true;
      const list = [...pokes.current].filter((p): p is [number, number] => p[1] !== null);
      void tell({ type: "pokes", pokes: list, last }).then((res) => {
        it.busy = false;
        if (res.ok) {
          it.sent = Math.max(it.sent, due);
          it.last ||= last;
        } else it.wait = performance.now() + AGAIN;
      });
    };
    const timer = setInterval(look, LOOK);
    return () => clearInterval(timer);
  }, [live, key]);

  return { pokes, add };
}
