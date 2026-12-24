"use client";

/**
 * The live connection between one screen and its room.
 *
 * How a screen stays up to date:
 *  1. It fetches its own view from the API (the server decides what it may see).
 *  2. It listens on a Supabase Realtime channel for tiny "something changed"
 *     pings and re-fetches when one arrives. Pings carry no game data.
 *  3. It also re-fetches on a timer: slowly while pings are flowing (which
 *     doubles as the "I'm still here" heartbeat), quickly when they are not.
 *     So a blocked WebSocket only makes the game a second slower, never stuck.
 *
 * Every action is sent with the step number the screen was looking at, and is
 * retried on network errors. The server ignores repeats, so retries are safe.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { isInputStep } from "@/game/pacing";
import type { Action, ClientView } from "@/game/types";
import { fetchView, sendAction, type RealtimeConfig, type Session } from "./api";

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
/** An action without its step number; the hook stamps the current one on. */
export type Outgoing = DistributiveOmit<Action, "seq">;

export type SendResult = { ok: true; changed: boolean } | { ok: false; code: string; message: string };

export type RoomPhase =
  /** First load still in flight. */
  | "loading"
  | "ready"
  /** The room does not exist (wrong code, or it expired). */
  | "gone"
  /** The deployment has no database configured yet. */
  | "setup";

export interface RoomHandle {
  view: ClientView | null;
  phase: RoomPhase;
  /** False while requests are failing; screens show a "reconnecting" hint. */
  online: boolean;
  /** True while live pings are connected and arriving (otherwise the screen is polling quickly). */
  live: boolean;
  /** The public address players should use, when the server knows it. */
  site: string | null;
  send: (action: Outgoing) => Promise<SendResult>;
  /** The server's clock, as best this device can tell. Use for countdowns. */
  serverNow: () => number;
  refresh: () => void;
}

const POLL_LIVE_MS = 5000;
const POLL_FALLBACK_MS = 1500;
const POLL_HIDDEN_MS = 8000;
/** How many changes the slow poll may discover before pings are judged unreliable. */
const MISSED_PINGS_LIMIT = 2;

const NEEDS_SEQ = new Set<Action["type"]>([
  "next",
  "skip",
  "extend",
  "pause",
  "resume",
  "tick",
  "prophecy",
  "lie",
  "pick",
  "like",
  "ratVote",
  "read",
  "trust",
  "answer",
  "dilemma",
  "borrow",
  "memo",
  "memoVote",
  "joke",
  "faceVote",
  "faceGuess",
  "door",
  "sort",
  "gotit",
  "throw",
  "hide",
  "swear",
  "call",
  "seek",
  "pitch",
  "take",
]);

/**
 * Hot Goods hides its clock, so screens can only keep asking whether it has
 * gone off. The TV asks often; phones ask now and then in case it is asleep.
 * An early question changes nothing and is told nothing.
 */
const FUSE_ASK_MS = { host: 600, phone: 3000 } as const;

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * How long the TV may hold a moment past its clock while the host finishes a
 * sentence. Must stay under the server's idea of "the TV was away" (see the
 * tick action in game/engine.ts), or the moment would be played again.
 */
const MAX_HOLD_MS = 3500;

/**
 * Keeps one screen in step with the room.
 *
 * `talking` is asked before a watched moment is turned over: while it returns
 * true, the TV waits a little rather than cutting the host off.
 */
export function useRoom(code: string, session: Session | null, talking?: () => boolean): RoomHandle {
  const [view, setView] = useState<ClientView | null>(null);
  const [phase, setPhase] = useState<RoomPhase>("loading");
  const [online, setOnline] = useState(true);
  const [live, setLive] = useState(false);
  const [rt, setRt] = useState<RealtimeConfig | null>(null);
  const [site, setSite] = useState<string | null>(null);

  const viewRef = useRef<ClientView | null>(null);
  const sessionRef = useRef<Session | null>(session);
  const skewRef = useRef(0);
  const bestRttRef = useRef(Number.POSITIVE_INFINITY);
  const epochRef = useRef(0);
  const inFlightRef = useRef(false);
  const queuedRef = useRef(false);
  const failuresRef = useRef(0);
  const goneRef = useRef(false);
  const liveRef = useRef(false);
  /** Whether the in-flight fetch was started by the background timer. */
  const fromPollRef = useRef(false);
  /** Highest version a ping has announced. */
  const pingedRef = useRef(0);
  /** Changes found by the slow poll that no ping announced. */
  const missedRef = useRef(0);
  const refreshRef = useRef<() => void>(() => {});

  const serverNow = useCallback(() => Date.now() + skewRef.current, []);

  /** Takes in a view from the server, unless a newer one is already on screen. */
  const accept = useCallback((next: ClientView, sentAt: number, receivedAt: number) => {
    const current = viewRef.current;
    if (current && next.v < current.v) return;
    // Estimate the server clock from the quickest round trip seen so far.
    const rtt = receivedAt - sentAt;
    if (rtt <= bestRttRef.current + 150) {
      bestRttRef.current = Math.min(bestRttRef.current, rtt);
      skewRef.current = next.now - (sentAt + receivedAt) / 2;
    }
    viewRef.current = next;
    setView(next);
  }, []);

  /** Pings count as healthy while subscribed and not caught sleeping. */
  const pingsHealthy = useCallback(() => liveRef.current && missedRef.current < MISSED_PINGS_LIMIT, []);

  const refresh = useCallback((fromPoll = false) => {
    if (goneRef.current) return;
    if (inFlightRef.current) {
      queuedRef.current = true;
      return;
    }
    inFlightRef.current = true;
    fromPollRef.current = fromPoll;
    const epoch = epochRef.current;
    const sentAt = Date.now();
    void fetchView(code, sessionRef.current)
      .then((res) => {
        if (epoch !== epochRef.current) return;
        if (res.ok) {
          failuresRef.current = 0;
          setOnline(true);
          // If the slow background poll is the first to hear about a change,
          // a ping went missing. A couple of those and this screen stops
          // trusting pings and polls quickly instead, until one arrives again.
          const before = viewRef.current?.v;
          if (
            fromPollRef.current &&
            liveRef.current &&
            before !== undefined &&
            res.view.v > before &&
            res.view.v > pingedRef.current
          ) {
            missedRef.current++;
            if (missedRef.current === MISSED_PINGS_LIMIT) setLive(false);
          }
          accept(res.view, sentAt, Date.now());
          setPhase("ready");
          setSite(res.site ?? null);
          setRt((prev) =>
            prev?.url === res.rt?.url && prev?.key === res.rt?.key && prev?.topic === res.rt?.topic ? prev : res.rt,
          );
        } else if (res.status === 404) {
          goneRef.current = true;
          setPhase("gone");
        } else if (res.code === "not_configured") {
          setPhase("setup");
        } else {
          failuresRef.current++;
          if (failuresRef.current >= 2) setOnline(false);
        }
      })
      .finally(() => {
        inFlightRef.current = false;
        if (queuedRef.current) {
          queuedRef.current = false;
          refreshRef.current();
        }
      });
  }, [code, accept]);

  useEffect(() => {
    refreshRef.current = refresh;
  }, [refresh]);

  // A new identity (joined, rejoined, became host) invalidates anything in flight.
  useEffect(() => {
    sessionRef.current = session;
    epochRef.current++;
    inFlightRef.current = false;
    refresh();
  }, [session?.who, session?.token, refresh]); // eslint-disable-line react-hooks/exhaustive-deps

  // Background polling: the safety net, and the presence heartbeat.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;
    const loop = () => {
      if (stopped) return;
      const base = document.hidden ? POLL_HIDDEN_MS : pingsHealthy() ? POLL_LIVE_MS : POLL_FALLBACK_MS;
      const backoff = Math.min(failuresRef.current, 4) * 1000;
      timer = setTimeout(() => {
        refresh(true);
        loop();
      }, base + backoff);
    };
    loop();
    const wake = () => {
      if (!document.hidden) refresh();
    };
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("online", wake);
    window.addEventListener("focus", wake);
    window.addEventListener("pageshow", wake);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("online", wake);
      window.removeEventListener("focus", wake);
      window.removeEventListener("pageshow", wake);
    };
  }, [refresh, pingsHealthy]);

  // Live pings.
  useEffect(() => {
    if (!rt) return;
    let cancelled = false;
    let teardown: (() => void) | null = null;
    void import("@supabase/realtime-js")
      .then(({ RealtimeClient }) => {
        if (cancelled) return;
        const endpoint = `${rt.url.replace(/^http/, "ws")}/realtime/v1`;
        const client = new RealtimeClient(endpoint, { params: { apikey: rt.key } });
        const channel = client.channel(rt.topic, { config: { broadcast: { self: false } } });
        channel
          .on("broadcast", { event: "bump" }, (message: { payload?: { v?: number } }) => {
            const v = Number(message.payload?.v ?? 0);
            pingedRef.current = Math.max(pingedRef.current, v);
            if (missedRef.current >= MISSED_PINGS_LIMIT) setLive(true);
            missedRef.current = 0;
            if (!viewRef.current || v > viewRef.current.v) refresh();
          })
          .subscribe((status) => {
            const subscribed = status === "SUBSCRIBED";
            liveRef.current = subscribed;
            missedRef.current = 0;
            setLive(subscribed);
            // Anything missed while the socket was down is picked up here.
            if (subscribed) refresh();
          });
        teardown = () => {
          liveRef.current = false;
          void client.removeChannel(channel);
          void client.disconnect();
        };
      })
      .catch(() => {
        // Realtime is an optimisation. Polling carries on without it.
      });
    return () => {
      cancelled = true;
      teardown?.();
      setLive(false);
    };
  }, [rt, refresh]);

  const send = useCallback(
    async (action: Outgoing): Promise<SendResult> => {
      const who = sessionRef.current;
      const current = viewRef.current;
      if (!who || !current) return { ok: false, code: "forbidden", message: "You're not in this room yet." };
      const full = (NEEDS_SEQ.has(action.type) ? { ...action, seq: current.seq } : action) as Action;
      const epoch = epochRef.current;
      for (let attempt = 0; attempt < 4; attempt++) {
        const sentAt = Date.now();
        const res = await sendAction(code, who, full);
        if (res.ok) {
          failuresRef.current = 0;
          setOnline(true);
          if (epoch === epochRef.current) accept(res.view, sentAt, Date.now());
          return { ok: true, changed: res.changed };
        }
        // Network trouble or a busy server: try again. Repeats are harmless.
        const retryable = res.status === 0 || res.status === 503 || res.status === 502 || res.status === 504;
        if (!retryable) {
          if (res.status === 409 || res.status === 403 || res.status === 404) refresh();
          return { ok: false, code: res.code, message: res.message };
        }
        if (attempt === 1) setOnline(false);
        await sleep(350 * 2 ** attempt + Math.random() * 200);
      }
      refresh();
      return { ok: false, code: "offline", message: "Couldn't reach the game. Check your connection and try again." };
    },
    [code, accept, refresh],
  );

  // When the clock runs out, tell the server. Whoever gets there first wins;
  // the server checks the time itself and ignores everyone else. Moments that
  // are only watched are turned over by the TV alone, so phones leave them be.
  const seq = view?.seq;
  const deadline = view?.deadline;
  const isHost = session?.who === "host";
  const mayTick = session !== null && (isHost || (view !== null && isInputStep(view)));
  useEffect(() => {
    if (!mayTick || seq === undefined || deadline === null || deadline === undefined) return;
    // The TV asks first; phones follow a moment later in case the TV is asleep.
    const jitter = isHost ? 0 : 400 + Math.random() * 1200;
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;
    const arm = (delay: number) => {
      timer = setTimeout(
        () => {
          if (stopped) return;
          const current = viewRef.current;
          if (!current || current.seq !== seq || current.deadline === null) return;
          const left = current.deadline - serverNow();
          if (left > 0) {
            arm(left + jitter);
            return;
          }
          if (left > -MAX_HOLD_MS && !isInputStep(current) && talking?.()) {
            arm(200);
            return;
          }
          void send({ type: "tick" }).then(() => {
            if (!stopped) arm(2000 + Math.random() * 1500);
          });
        },
        Math.max(0, delay),
      );
    };
    arm(deadline - serverNow() + jitter);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [seq, deadline, isHost, mayTick, send, serverNow, talking]);

  const fuse = view?.fuse === true && view.pausedLeft === null;
  useEffect(() => {
    if (!mayTick || !fuse) return;
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;
    const ask = () => {
      timer = setTimeout(
        () => {
          void send({ type: "tick" }).then(() => {
            if (!stopped) ask();
          });
        },
        isHost ? FUSE_ASK_MS.host : FUSE_ASK_MS.phone + Math.random() * 1500,
      );
    };
    ask();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [fuse, seq, isHost, mayTick, send]);

  const refreshNow = useCallback(() => refresh(), [refresh]);

  return { view, phase, online, live, site, send, serverNow, refresh: refreshNow };
}

/* ------------------------------------------------------------------ */

export interface Countdown {
  /** Whole seconds left, rounded up. Null when the step is untimed. */
  seconds: number | null;
  /** Milliseconds left. Null when the step is untimed. */
  ms: number | null;
  paused: boolean;
}

/** Ticks a few times a second while a clock is running. */
export function useCountdown(room: RoomHandle): Countdown {
  const { view, serverNow } = room;
  const deadline = view?.deadline ?? null;
  const pausedLeft = view?.pausedLeft ?? null;
  const [ms, setMs] = useState<number | null>(null);

  useEffect(() => {
    if (deadline === null) return;
    const update = () => setMs(Math.max(0, deadline - serverNow()));
    const first = setTimeout(update, 0);
    const timer = setInterval(update, 200);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [deadline, serverNow]);

  if (pausedLeft !== null) return { seconds: Math.ceil(pausedLeft / 1000), ms: pausedLeft, paused: true };
  if (deadline === null || ms === null) return { seconds: null, ms: null, paused: false };
  return { seconds: Math.ceil(ms / 1000), ms, paused: false };
}
