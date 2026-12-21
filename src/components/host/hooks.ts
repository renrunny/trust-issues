"use client";

/** Browser plumbing for the TV: page class, wake lock, fullscreen, host actions and sound cues. */

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { play, type Cue } from "@/client/sound";
import type { Countdown, Outgoing, SendResult } from "@/client/useRoom";
import { RELAXED_FACTOR, TIMERS } from "@/game/constants";
import type { Beat, ClientView } from "@/game/types";

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

const never = () => () => {};

/** Where this page is served from, for the join instructions. Empty until the browser has hydrated. */
export function useOrigin(): { origin: string; host: string } {
  const origin = useSyncExternalStore(
    never,
    () => window.location.origin,
    () => "",
  );
  const host = useSyncExternalStore(
    never,
    () => window.location.host,
    () => "",
  );
  return { origin, host };
}

/** Marks <html> as a TV page so 1rem scales with the screen (see globals.css). */
export function useTvPage(): void {
  useEffect(() => {
    const root = document.documentElement;
    root.classList.add("tv");
    return () => root.classList.remove("tv");
  }, []);
}

type WakeLockLike = { release: () => Promise<void> };

/** Keeps the TV from dimming or sleeping mid-game, where the browser allows it. */
export function useWakeLock(): void {
  useEffect(() => {
    let lock: WakeLockLike | null = null;
    let stopped = false;
    const request = () => {
      if (stopped || document.visibilityState !== "visible") return;
      const api = (navigator as Navigator & { wakeLock?: { request: (type: "screen") => Promise<WakeLockLike> } }).wakeLock;
      if (!api) return;
      api
        .request("screen")
        .then((l) => {
          if (stopped) void l.release().catch(() => {});
          else lock = l;
        })
        .catch(() => {
          // Not allowed right now (battery saver, no user gesture). The game works without it.
        });
    };
    request();
    document.addEventListener("visibilitychange", request);
    return () => {
      stopped = true;
      document.removeEventListener("visibilitychange", request);
      void lock?.release().catch(() => {});
    };
  }, []);
}

function subscribeFullscreen(listener: () => void): () => void {
  document.addEventListener("fullscreenchange", listener);
  return () => document.removeEventListener("fullscreenchange", listener);
}

export function useFullscreen(): { on: boolean; toggle: () => void } {
  const on = useSyncExternalStore(
    subscribeFullscreen,
    () => document.fullscreenElement !== null,
    () => false,
  );
  const toggle = useCallback(() => {
    try {
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
      else void document.documentElement.requestFullscreen().catch(() => {});
    } catch {
      // Fullscreen is a nicety; some browsers and embedded views refuse it.
    }
  }, []);
  return { on, toggle };
}

/* ------------------------------------------------------------------ */
/* Host actions                                                        */
/* ------------------------------------------------------------------ */

export interface HostActions {
  /**
   * Sends a host action. A second call with the same key while the first is
   * still in flight does nothing, so a double press can never fire twice.
   */
  act: (action: Outgoing, key?: string) => Promise<SendResult | null>;
  /** Keys of the actions currently in flight. */
  busy: ReadonlySet<string>;
  /** Short message to show after a failed action, or null. */
  toast: string | null;
}

export function useHostActions(send: (action: Outgoing) => Promise<SendResult>): HostActions {
  const [busy, setBusy] = useState<ReadonlySet<string>>(() => new Set());
  const [toast, setToast] = useState<string | null>(null);
  const inFlight = useRef(new Set<string>());
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const act = useCallback(
    async (action: Outgoing, key: string = action.type): Promise<SendResult | null> => {
      if (inFlight.current.has(key)) return null;
      inFlight.current.add(key);
      setBusy(new Set(inFlight.current));
      const res = await send(action);
      inFlight.current.delete(key);
      setBusy(new Set(inFlight.current));
      // "stale" only means the step had already moved on; nothing to tell anyone.
      if (!res.ok && res.code !== "stale") {
        setToast(res.message);
        if (toastTimer.current) clearTimeout(toastTimer.current);
        toastTimer.current = setTimeout(() => setToast(null), 5000);
      }
      return res;
    },
    [send],
  );

  useEffect(
    () => () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    },
    [],
  );

  return { act, busy, toast };
}

/* ------------------------------------------------------------------ */
/* What the room is doing                                              */
/* ------------------------------------------------------------------ */

/** True while the room waits for phones (the clock runs and the host can skip). */
export function isInputStep(view: ClientView): boolean {
  if (view.stage === "prophecy") return true;
  return view.stage === "play" && !!view.round && view.round.step !== "reveal";
}

/** True when the host's Next button does something. */
export function nextAllowed(view: ClientView): boolean {
  switch (view.stage) {
    case "opening":
    case "intro":
    case "board":
    case "finale":
      return true;
    case "play":
      return view.round?.step === "reveal";
    default:
      return false;
  }
}

/** The beat being presented right now, if the room is in a beat-driven moment. */
export function currentBeat(view: ClientView): Beat | null {
  if (view.stage === "opening" || view.stage === "finale") return view.beats.at(-1) ?? null;
  if (view.stage === "play" && view.round?.step === "reveal") return view.round.beats.at(-1) ?? null;
  return null;
}

/** Players who have finished the step the room is waiting on. */
export function finishedIds(view: ClientView): string[] {
  if (view.stage === "prophecy") return view.prophecy?.voted ?? [];
  if (view.stage === "play" && view.round && view.round.step !== "reveal") return view.round.done;
  return [];
}

/** Full length in seconds of the step whose clock is running, for the countdown ring. */
export function stepSeconds(view: ClientView): number | null {
  const factor = view.settings.pace === "relaxed" ? RELAXED_FACTOR : 1;
  let base: number | null = null;
  if (view.stage === "prophecy") base = TIMERS.prophecy;
  else if (view.stage === "intro") base = TIMERS.introAuto;
  else if (view.stage === "play" && view.round) {
    const r = view.round;
    if (r.kind === "fib") base = r.step === "write" ? TIMERS.write : r.step === "pick" ? TIMERS.pick : r.step === "ratVote" ? TIMERS.ratVote : null;
    else if (r.kind === "read") base = r.step === "answer" ? (r.sub === "scale" ? TIMERS.scale : TIMERS.read) : null;
    else if (r.kind === "trust") base = r.step === "trust" ? TIMERS.trust : r.step === "answer" ? TIMERS.answer : null;
    else base = r.step === "choose" ? TIMERS.dilemma : null;
  }
  return base === null ? null : base * factor;
}

/* ------------------------------------------------------------------ */
/* Sound                                                               */
/* ------------------------------------------------------------------ */

/**
 * When each staged reveal lands, in seconds after the beat appears. The
 * scenes use the same numbers for their animation delays, so picture and
 * sound stay together.
 */
export const BEAT_TIMING = {
  liePickers: 0.7,
  lieStamp: 1.5,
  lieAuthor: 2.1,
  truthStamp: 0.9,
  trustAnswer: 0.9,
  doomStamp: 1.0,
  ratName: 1.2,
  ratStamp: 2.0,
  drumRoll: 1.05,
  verdicts: 2.6,
} as const;

interface Snapshot {
  seq: number;
  stage: ClientView["stage"];
  input: boolean;
  finished: number;
  players: string[];
}

function snapshot(view: ClientView): Snapshot {
  return {
    seq: view.seq,
    stage: view.stage,
    input: isInputStep(view),
    finished: finishedIds(view).length,
    players: view.players.map((p) => p.id),
  };
}

/** [cue, seconds after the beat appears] for the moment now on screen. */
function cuesFor(view: ClientView): Array<[Cue, number]> {
  if (view.stage === "intro" || view.stage === "board") return [["round", 0]];
  const beat = currentBeat(view);
  if (!beat) return [];
  const T = BEAT_TIMING;
  switch (beat.t) {
    case "fibLie":
      return [
        ["reveal", 0],
        ["lie", T.lieStamp],
      ];
    case "fibTruth":
      return [["truth", T.truthStamp]];
    case "trustAnswer":
      return [["truth", T.trustAnswer]];
    case "ratAlert":
      return [["rat", 0]];
    case "ratReveal":
      return [
        ["drum", 0],
        [beat.caught ? "truth" : "lie", T.ratStamp],
      ];
    case "dilemmaOutcome":
      return [[beat.losers.length ? "ouch" : "reveal", 0]];
    case "scores":
      return [["score", 0]];
    case "doomed":
      return beat.doomed.length
        ? [
            ["drum", 0],
            ["ouch", T.doomStamp],
          ]
        : [["reveal", 0]];
    case "award":
    case "podium":
      return [
        ["drum", 0],
        ["award", T.drumRoll],
      ];
    case "winner":
      return [
        ["drum", 0],
        ["winner", T.drumRoll],
      ];
    default:
      return [["reveal", 0]];
  }
}

/**
 * Plays the show's sound cues. Each cue fires once, when the room's step
 * counter moves (or, inside a step, when someone joins or locks in). Every
 * cue has a visual twin on screen, so nothing depends on hearing it.
 */
export function useShowSound(view: ClientView, clock: Countdown, calm: boolean): void {
  const prev = useRef<Snapshot | null>(null);
  const timers = useRef<Array<ReturnType<typeof setTimeout>>>([]);
  const lastTick = useRef("");

  useEffect(() => {
    const now = snapshot(view);
    const was = prev.current;
    prev.current = now;
    // The first view is not news: the page may have been opened mid-game.
    if (!was) return;

    if (now.seq === was.seq) {
      if (now.stage === "lobby" && now.players.some((id) => !was.players.includes(id))) play("join");
      if (now.finished > was.finished) play("lock");
      return;
    }

    const pending = timers.current;
    for (const t of pending) clearTimeout(t);
    pending.length = 0;

    if (was.stage === "lobby" && now.stage !== "lobby") {
      play("start");
      return;
    }
    const ended = was.input;
    if (ended) play("timeup");
    const cues = cuesFor(view);
    if (calm) {
      // Reduced motion shows the end state at once, so only the final cue matters.
      const last = cues.at(-1);
      if (last && !(ended && last[0] === "reveal")) play(last[0]);
      return;
    }
    for (const [cue, at] of cues) {
      // The "time is up" sting already covers the opening whoosh.
      if (ended && cue === "reveal" && at === 0) continue;
      if (at === 0) play(cue);
      else pending.push(setTimeout(() => play(cue), at * 1000));
    }
  }, [view, calm]);

  useEffect(() => {
    const pending = timers.current;
    return () => {
      for (const t of pending) clearTimeout(t);
    };
  }, []);

  // The last five seconds of an input step tick.
  const input = isInputStep(view);
  const { seconds, paused } = clock;
  const seq = view.seq;
  useEffect(() => {
    if (!input || paused || seconds === null || seconds < 1 || seconds > 5) return;
    const key = `${seq}:${seconds}`;
    if (lastTick.current === key) return;
    lastTick.current = key;
    play("tick");
  }, [input, paused, seconds, seq]);
}
