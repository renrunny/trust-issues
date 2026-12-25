"use client";

/** Browser plumbing for the TV: page class, wake lock, fullscreen, host actions and sound cues. */

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { cue as play } from "@/client/show-audio";
import type { Cue } from "@/client/sound";
import type { Countdown, Outgoing, SendResult } from "@/client/useRoom";
import { isInputStep } from "@/game/pacing";
import { patchSettings } from "@/game/settings";
import type { Beat, ClientView, Settings } from "@/game/types";
import { Outbox } from "./outbox";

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
/* Tonight's show                                                      */
/* ------------------------------------------------------------------ */

export interface ShowSettings {
  /** The settings as the host has just left them, whether or not the server has heard yet. */
  settings: Settings;
  change: (patch: Partial<Settings>) => void;
  /** Sends whatever is still waiting. False if the server would not have it. */
  settle: () => Promise<boolean>;
}

/** The settings of the show, for a screen that changes them. A tap shows at once, before the server has heard of it. */
export function useShowSettings(server: Settings, act: HostActions["act"]): ShowSettings {
  const [unconfirmed, setUnconfirmed] = useState<Partial<Settings>[]>([]);
  const [outbox] = useState(() => new Outbox(setUnconfirmed));
  const send = async (patch: Partial<Settings>) => !!(await act({ type: "settings", patch }, "show"))?.ok;
  return {
    settings: unconfirmed.reduce<Settings>((settings, patch) => patchSettings(settings, patch), server),
    change: (patch) => outbox.add(patch, send),
    settle: () => outbox.flush(send),
  };
}

/* ------------------------------------------------------------------ */
/* What the room is doing                                              */
/* ------------------------------------------------------------------ */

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
  /** Everybody lets go: from here on you see who gets caught. */
  trustFall: 2.5,
  /** What the room said, and who has to answer for it. */
  readVerdict: 2.3,
  /** Who saw it coming. */
  readPoints: 1.9,
  /** Every card turns over at once. */
  dilemmaFlip: 1.5,
  /** What they led to. */
  dilemmaFallout: 1.3,
  /** The wrong ones are knocked out, and then somebody has won. */
  sortMark: 1.7,
  sortVerdict: 2.5,
  doomStamp: 1.0,
  ratName: 1.2,
  ratStamp: 2.0,
  memoName: 1.5,
  memoStamp: 2.4,
  faceName: 1.4,
  faceStamp: 2.3,
  doorRoll: 0.8,
  doorResult: 2.5,
  drumRoll: 1.05,
  verdicts: 2.6,
  boomStamp: 0.35,
  boomBill: 1.1,
  hideOpen: 1.5,
  giftFirst: 1.1,
  /** Boxes open one after another. */
  giftEach: 0.9,
  /** The needle settles, and the statement turns out to be one thing or the other. */
  verdict: 2.2,
  /** Everybody who made a call comes and stands by it. */
  verdictSides: 2.9,
  /** The points go where they belong. */
  verdictPay: 3.7,
  /** If it was a lie: what was really the case. */
  verdictTruth: 4.7,
} as const;

interface Snapshot {
  seq: number;
  stage: ClientView["stage"];
  input: boolean;
  finished: number;
  players: string[];
  /** Everyone's character, in order. */
  faces: string;
  /** Throws so far with the parcel in play. */
  passes: number;
}

function snapshot(view: ClientView): Snapshot {
  return {
    seq: view.seq,
    stage: view.stage,
    input: isInputStep(view),
    finished: finishedIds(view).length,
    players: view.players.map((p) => p.id),
    faces: view.players.map((p) => p.avatar).join(),
    passes: view.round?.kind === "hot" ? view.round.passes : 0,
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
    case "memoReveal":
      return [
        ["drum", 0],
        [beat.fooled.length > beat.spotted.length ? "lie" : "truth", T.memoStamp],
      ];
    case "faceTop":
      return [["laugh", 0.6]];
    case "faceUnmask":
      return [
        ["drum", 0],
        ["award", T.faceName],
      ];
    case "faceSilence":
      return [["crickets", 0]];
    case "doorsTurn":
      // Nobody left to roll for: just the sound of running feet.
      return beat.stayed.length
        ? [
            ["door", 0],
            ["drum", T.doorRoll],
            [beat.alarm ? "alarm" : "safe", T.doorResult],
          ]
        : [["door", 0]];
    case "hotBoom":
      return [["boom", 0]];
    case "hideSearch":
      return [
        ["drum", 0],
        [beat.found.length ? "truth" : "crickets", T.hideOpen],
      ];
    case "hideSafe":
      return [[beat.safe.length ? "award" : "ouch", 0.4]];
    case "giftOpen":
      return beat.gifts.map((g, i): [Cue, number] => [g.good ? "safe" : "lie", T.giftFirst + i * T.giftEach]);
    case "giftBest":
      return [
        ["reveal", 0],
        ["laugh", 2.3],
      ];
    case "dilemmaChoices":
      return [
        ["drum", 0],
        ["reveal", T.dilemmaFlip],
      ];
    case "dilemmaOutcome":
      return [[beat.losers.length ? "ouch" : "reveal", T.dilemmaFallout]];
    case "sortResult":
      return [["score", T.sortMark]];
    case "scores":
      return [["score", 0]];
    case "detectorResult":
      return [
        ["drum", 0],
        [beat.truth ? "truth" : "lie", T.verdict],
      ];
    case "sealed":
      return [["reveal", 0]];
    case "quote":
      return [
        ["reveal", 0],
        ["laugh", 2.4],
      ];
    case "bonds":
      return [["reveal", 0]];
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
      if (now.stage === "lobby") {
        if (now.players.some((id) => !was.players.includes(id))) play("join");
        else if (now.faces !== was.faces && now.players.length === was.players.length) play("pop");
      }
      if (now.passes > was.passes) play("toss");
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
