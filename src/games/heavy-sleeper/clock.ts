"use client";

/**
 * Time in this game is `view.base` + the playhead, because the rules replace
 * the clock in the middle of "grab" and "lift". These hooks read both in one
 * go, so that no frame ever sees the new clock with the old base.
 */

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { TableView } from "@/hub/contract";
import { usePlayhead } from "@/party";
import type { View } from "./rules";
import { crew, type Spot } from "./stage";

type Clocked = Pick<TableView, "clock" | "serverNow" | "paused">;

/**
 * A function that tells the seconds of this step. Always the same function.
 *
 * In a pause it stays where it stopped, except when somebody is sent home
 * meanwhile and the rules start another clock. That one stands at its
 * beginning, so it is behind. The server's word is never early, only late.
 */
export function useNow(view: Pick<View, "base">, table: Clocked): () => number {
  const { base } = view;
  const { clock, serverNow, paused } = table;
  const playhead = usePlayhead(table);
  const from = useRef(base);
  const held = useRef<number | null>(null);
  useLayoutEffect(() => {
    from.current = base;
    if (!paused) {
      held.current = null;
      return;
    }
    const t = base + (clock ? Math.max(0, clock.total - (clock.deadline - serverNow())) / 1000 : 0);
    if (held.current === null || t < held.current - 0.5) held.current = t;
  }, [base, clock, serverNow, paused]);
  return useCallback(() => held.current ?? from.current + playhead(), [playhead]);
}

/**
 * Like useBeats, on the time of useNow: how many of `moments` are over, and a
 * call for each as it passes. What was over more than half a second before this
 * screen heard of it is counted, not called. `grace` can give it longer. While
 * it is watching it may be a second late, but a TV that comes back from another
 * tab doesn't make up for all the noises it has missed.
 *
 * A pause that it hears of late takes time back a little. What has happened has
 * happened. Only when it goes back by a second or more, everything starts over.
 */
export function useMoments(now: () => number, moments: readonly number[], onBeat?: (i: number) => void, key = "", grace?: (i: number) => number | undefined): number {
  const [seen, setSeen] = useState({ key, n: 0 });
  const latest = useRef({ key, moments, onBeat, grace });
  useLayoutEffect(() => {
    latest.current = { key, moments, onBeat, grace };
  });
  useEffect(() => {
    let frame = 0;
    let n = -1;
    let last = 0;
    const loop = () => {
      const { key: current, moments: list, onBeat: call, grace: extra } = latest.current;
      // The next step can be on the screen a frame before this loop is stopped. Its moments belong to the next loop.
      if (current !== key) return;
      const t = now();
      const over = list.filter((m) => m <= t).length;
      if (over > n || (over < n && t <= last - 1)) {
        for (let i = Math.max(0, n); i < over; i++) if (t - list[i] < (extra?.(i) ?? (n < 0 ? 0.5 : 1))) call?.(i);
        n = over;
        setSeen({ key, n });
      }
      last = t;
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [now, key]);
  return seen.key === key ? seen.n : 0;
}

/** The first value it saw for this `key`. For what must not change in the middle of a step, whoever comes or goes. */
export function useSteady<T>(key: string, value: T): T {
  const [kept, setKept] = useState({ key, value });
  if (kept.key !== key) {
    setKept({ key, value });
    return value;
  }
  return kept.value;
}

/** True once the call has gone to somebody else in the middle of a heave: then nobody walks anywhere again. */
export function useHanded(view: Pick<View, "phase" | "call">, table: Pick<TableView, "step">): { handed: boolean; from: string | null } {
  const { step } = table;
  const who = view.call?.who ?? null;
  const heaving = view.phase === "set" || view.phase === "lift";
  const [kept, setKept] = useState<{ step: string; who: string | null; from: string | null }>({ step, who, from: null });
  if (kept.step !== step) setKept({ step, who, from: null });
  else if (heaving && kept.who !== who) setKept({ step, who, from: kept.who });
  return kept.step === step && heaving && kept.who === who ? { handed: kept.from !== null, from: kept.from } : { handed: false, from: null };
}

interface Places {
  spots: Record<string, Spot>;
  /** Where they stood until now, for whoever has to change places. Null at first, also on a TV that has just been switched on. */
  before: Record<string, Spot> | null;
}

/** Who stands where in this step. Remembers the last one, so that nobody moves without a reason. */
export function useCrew(step: string, ids: string, heavy: string): Places {
  const deal = (old: Places["before"]): Places & { step: string } => ({ step, spots: crew(ids.split(" "), heavy ? heavy.split(" ") : [], old ?? undefined), before: old });
  const [kept, setKept] = useState(() => deal(null));
  if (kept.step === step) return kept;
  const next = deal(kept.spots);
  setKept(next);
  return next;
}

/** Who of these came at least `seconds` ago. `onLand` is called once for each of them, as it happens. */
export function useLanded(ids: readonly string[], seconds: number, onLand: () => void): ReadonlySet<string> {
  const [landed, setLanded] = useState<ReadonlySet<string>>(new Set());
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const call = useRef(onLand);
  useEffect(() => {
    call.current = onLand;
  });
  const all = ids.join(" ");
  useEffect(() => {
    for (const id of all.split(" ")) {
      if (!id || timers.current.has(id)) continue;
      timers.current.set(
        id,
        setTimeout(() => {
          setLanded((old) => new Set(old).add(id));
          call.current();
        }, seconds * 1000),
      );
    }
  }, [all, seconds]);
  useEffect(() => {
    const running = timers.current;
    return () => {
      running.forEach(clearTimeout);
      running.clear();
    };
  }, []);
  return landed;
}
