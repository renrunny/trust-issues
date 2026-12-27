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
 *     So a blocked WebSocket only makes a game a second slower, never stuck.
 *
 * Everything a screen sends is retried on network errors. Moves carry the step
 * they were aimed at and a tag of their own, so a repeat is never played twice.
 * That also means a tap in a dead spot can be kept, and sent as soon as the
 * phone is back, for as long as its step is on.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { fetchNow, fetchRoom, sendToRoom, type RealtimeConfig, type RoomAsk, type Screen, type Session } from "@/client/api";
import type { ClientView } from "@/game/types";
import { gameMeta } from "@/games/registry";
import { ServerClock } from "@/hub/client/serverClock";
import type { HubAction, RoomView } from "@/hub/types";

export type SendResult = { ok: true; changed: boolean } | { ok: false; code: string; message: string };

export type RoomPhase =
  /** First load still in flight. */
  | "loading"
  | "ready"
  /** The room does not exist (wrong code, or it expired). */
  | "gone"
  /** The deployment has no database configured yet. */
  | "setup";

export interface Hub {
  code: string;
  session: Session | null;
  room: RoomView | null;
  /** The Trust Issues show, while that is on. */
  show: ClientView | null;
  phase: RoomPhase;
  /** False while requests are failing; screens show a "reconnecting" hint. */
  online: boolean;
  /** True while live pings are connected and arriving (otherwise the screen is polling quickly). */
  live: boolean;
  /** The public address players should use, when the server knows it. */
  site: string | null;
  /** Asks something of the hub: open a box, start, vote, leave. */
  ask: (action: HubAction) => Promise<SendResult>;
  /** Plays a move in the game that is on. */
  move: (move: unknown) => Promise<SendResult>;
  /** Sends anything. `ask` and `move` are easier. */
  send: (body: RoomAsk) => Promise<SendResult>;
  /** The server's clock, as best this device can tell. */
  serverNow: () => number;
  /** The newest screen received, which may be a moment ahead of what is drawn. */
  peek: () => Screen | null;
  refresh: () => void;
}

const POLL_LIVE_MS = 5000;
const POLL_FALLBACK_MS = 1500;
const POLL_FASTEST_MS = 400;
const POLL_HIDDEN_MS = 8000;
/** A question to the server that has been out this long when a phone wakes up probably died with its connection. */
const STUCK_MS = 1200;
/** How often a screen asks for just the time when a game starts, so that all of them agree on it closely. */
const CLOCK_ASKS = 6;
/** Every request is tried this often, whatever it is. */
const TRIES = 4;
/** Something meant for the step that is on is kept this long, and sent again and again. */
const KEEP_MS = 20_000;
const AGAIN_MS = 1500;
/** A Skip this soon after the page has turned was meant for the page before. */
const JUST_TURNED_MS = 700;
/** While only computers are asked, pages turn by themselves all the time, and Skip hurries them along: then only a second press of the same Skip is ignored. */
const SKIP_AGAIN_MS = 400;
/** How many changes the slow poll may discover before pings are judged unreliable. */
const MISSED_PINGS_LIMIT = 2;
/**
 * A hidden clock is never sent to a screen, so screens can only keep asking
 * whether it has gone off. The TV asks often; phones ask now and then in case
 * it is asleep. An early question changes nothing and is told nothing.
 */
export const FUSE_ASK_MS = { host: 600, phone: 3000 } as const;

const newTag = () => Math.random().toString(36).slice(2, 12) || "0";

/**
 * Whether this was aimed at a step (or a scene) and that is still on, as far as
 * this screen knows. Then it is worth keeping while there is no connection. A
 * clock that has run out is not: whoever is still online says so.
 */
export function stillOn(body: RoomAsk, screen: Screen | null): boolean {
  if (!screen) return false;
  if ("action" in body) return body.action.type !== "tick" && "seq" in body.action && body.action.seq === screen.view?.seq;
  if ("move" in body) return body.step === screen.room.table?.step;
  return body.hub.do !== "tick" && body.at === screen.room.moment;
}

/** How long one try may take. A dead spot swallows requests without a word, so a tap that may be repeated is soon sent again. Slow connections get more time with every try. */
const patience = (attempt: number, repeatable: boolean) => (repeatable ? Math.min(2500 + 1500 * Math.max(0, attempt - 1), 9000) : 9000);

export function useHub(code: string, session: Session | null): Hub {
  const [screen, setScreen] = useState<Screen | null>(null);
  const [phase, setPhase] = useState<RoomPhase>("loading");
  const [online, setOnline] = useState(true);
  const [live, setLive] = useState(false);
  const [rt, setRt] = useState<RealtimeConfig | null>(null);
  const [site, setSite] = useState<string | null>(null);

  const screenRef = useRef<Screen | null>(null);
  const sessionRef = useRef<Session | null>(session);
  const [clock] = useState(() => new ServerClock());
  const epochRef = useRef(0);
  const inFlightRef = useRef(false);
  /** Counts the fetches, so that one that was given up on can't answer for a newer one. */
  const fetchRef = useRef(0);
  const sentRef = useRef(0);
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
  /** When this screen last saw a new step. */
  const turnedRef = useRef(0);
  const skippedRef = useRef(0);
  /** One for everything that is being sent, or waits to be sent again: gets it going when the phone wakes up, or is just back online. */
  const nudgesRef = useRef(new Set<(back: boolean) => void>());

  const serverNow = useCallback(() => clock.now(), [clock]);

  /** Takes in a screen from the server, unless a newer one is already up. */
  const accept = useCallback((next: Screen, sentAt: number, receivedAt: number) => {
    const current = screenRef.current;
    if (current && next.room.v < current.room.v) return;
    clock.take(sentAt, receivedAt, next.room.now);
    screenRef.current = next;
    setScreen(next);
  }, [clock]);

  /** Pings count as healthy while subscribed and not caught sleeping. */
  const pingsHealthy = useCallback(() => liveRef.current && missedRef.current < MISSED_PINGS_LIMIT, []);

  const refresh = useCallback(
    (fromPoll = false) => {
      if (goneRef.current) return;
      if (inFlightRef.current) {
        queuedRef.current = true;
        return;
      }
      inFlightRef.current = true;
      fromPollRef.current = fromPoll;
      const turn = ++fetchRef.current;
      const sentAt = Date.now();
      sentRef.current = sentAt;
      void fetchRoom(code, sessionRef.current)
        .then((res) => {
          if (turn !== fetchRef.current) return;
          if (res.ok) {
            failuresRef.current = 0;
            setOnline(true);
            // If the slow background poll is the first to hear about a change,
            // a ping went missing. A couple of those and this screen stops
            // trusting pings and polls quickly instead, until one arrives again.
            const before = screenRef.current?.room.v;
            if (fromPollRef.current && liveRef.current && before !== undefined && res.room.v > before && res.room.v > pingedRef.current) {
              missedRef.current++;
              if (missedRef.current === MISSED_PINGS_LIMIT) setLive(false);
            }
            accept({ room: res.room, view: res.view }, sentAt, Date.now());
            setPhase("ready");
            setSite(res.site ?? null);
            setRt((prev) => (prev?.url === res.rt?.url && prev?.key === res.rt?.key && prev?.topic === res.rt?.topic ? prev : res.rt));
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
          if (turn !== fetchRef.current) return;
          inFlightRef.current = false;
          if (queuedRef.current) {
            queuedRef.current = false;
            refreshRef.current();
          }
        });
    },
    [code, accept],
  );

  useEffect(() => {
    refreshRef.current = refresh;
  }, [refresh]);

  // A new identity (joined, rejoined, became host) invalidates anything in flight.
  useEffect(() => {
    sessionRef.current = session;
    epochRef.current++;
    fetchRef.current++;
    inFlightRef.current = false;
    queuedRef.current = false;
    refresh();
  }, [session?.who, session?.token, refresh]); // eslint-disable-line react-hooks/exhaustive-deps

  // Some games judge tenths of a second, so each one begins by setting the clock.
  const table = screen?.room.stage === "table" ? screen.room.moment : null;
  const step = screen?.room.table?.step;
  useEffect(() => {
    turnedRef.current = Date.now();
  }, [table, step]);
  useEffect(() => {
    if (table === null) return;
    let stopped = false;
    void (async () => {
      for (let i = 0; i < CLOCK_ASKS && !stopped; i++) {
        const sentAt = Date.now();
        const res = await fetchNow();
        if (!res.ok || stopped) return;
        clock.take(sentAt, Date.now(), res.now);
        await new Promise((resolve) => setTimeout(resolve, 120));
      }
    })();
    return () => {
      stopped = true;
    };
  }, [table, clock]);

  // Background polling: the safety net, and the presence heartbeat.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;
    const loop = () => {
      if (stopped) return;
      const room = screenRef.current?.room;
      const wanted = room?.stage === "table" && !room.table?.results ? gameMeta(room.gameId)?.pollMs : undefined;
      const fallback = wanted === undefined ? POLL_FALLBACK_MS : Math.max(POLL_FASTEST_MS, wanted);
      const base = document.hidden ? POLL_HIDDEN_MS : pingsHealthy() ? POLL_LIVE_MS : fallback;
      const backoff = Math.min(failuresRef.current, 4) * 1000;
      timer = setTimeout(() => {
        refresh(true);
        loop();
      }, base + backoff);
    };
    loop();
    const wake = (e: Event) => {
      if (document.hidden) return;
      if (inFlightRef.current && Date.now() - sentRef.current > STUCK_MS) {
        fetchRef.current++;
        inFlightRef.current = false;
        queuedRef.current = false;
      }
      for (const nudge of [...nudgesRef.current]) nudge(e.type === "online");
      refresh();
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
          .on("broadcast", { event: "bump" }, (message: { payload?: { v?: number; tv?: boolean } }) => {
            const v = Number(message.payload?.v ?? 0);
            pingedRef.current = Math.max(pingedRef.current, v);
            if (missedRef.current >= MISSED_PINGS_LIMIT) setLive(true);
            missedRef.current = 0;
            // A cheer only shows on the TV. Phones pick it up with whatever comes next.
            if (message.payload?.tv && sessionRef.current?.who !== "host") return;
            if (!screenRef.current || v > screenRef.current.room.v) refresh();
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
    async (body: RoomAsk): Promise<SendResult> => {
      const who = sessionRef.current;
      if (!who || !screenRef.current) return { ok: false, code: "forbidden", message: "You're not in this room yet." };
      const epoch = epochRef.current;
      const nudges = nudgesRef.current;
      const since = Date.now();
      const on = () => epoch === epochRef.current && stillOn(body, screenRef.current);
      for (let attempt = 0; ; attempt++) {
        const sentAt = Date.now();
        const cut = new AbortController();
        const limit = setTimeout(() => cut.abort(), patience(attempt, on()));
        // Like a fetch, a request that was out when the phone fell asleep or lost its connection has probably died.
        let dropped = false;
        const drop = (back: boolean) => {
          if (!(back && on()) && Date.now() - sentAt <= STUCK_MS) return;
          dropped = true;
          cut.abort();
        };
        nudges.add(drop);
        const res = await sendToRoom(code, who, body, cut.signal);
        clearTimeout(limit);
        nudges.delete(drop);
        if (res.ok) {
          failuresRef.current = 0;
          setOnline(true);
          if (epoch === epochRef.current) accept({ room: res.room, view: res.view }, sentAt, Date.now());
          return { ok: true, changed: res.changed };
        }
        // Network trouble or a busy server: try again. Repeats are harmless.
        const retryable = res.status === 0 || res.status === 503 || res.status === 502 || res.status === 504;
        if (!retryable) {
          if (res.status === 409 || res.status === 403 || res.status === 404) refresh();
          return { ok: false, code: res.code, message: res.message };
        }
        if (dropped) continue;
        if (attempt === 1) setOnline(false);
        if (attempt + 1 >= TRIES && (!on() || Date.now() - since > KEEP_MS)) break;
        await new Promise<void>((resolve) => {
          const go = () => {
            clearTimeout(timer);
            nudges.delete(go);
            resolve();
          };
          const timer = setTimeout(go, Math.min(350 * 2 ** attempt, AGAIN_MS) + Math.random() * 200);
          nudges.add(go);
        });
      }
      refresh();
      return { ok: false, code: "offline", message: "Couldn't reach the game. Check your connection and try again." };
    },
    [code, accept, refresh],
  );

  // Every request says which scene it was meant for, and carries a tag, so that one that
  // arrives late or twice does nothing (see hubAsk).
  const ask = useCallback(
    (action: HubAction) => {
      if (action.do === "skip") {
        const asked = screenRef.current?.room.table?.seats.filter((s) => s.waiting) ?? [];
        const computers = asked.length > 0 && asked.every((s) => s.bot);
        const now = Date.now();
        // What the server says to a Skip that comes too late.
        if (computers ? now - skippedRef.current < SKIP_AGAIN_MS : now - turnedRef.current < JUST_TURNED_MS) return Promise.resolve<SendResult>({ ok: true, changed: false });
        skippedRef.current = now;
      }
      return send({ hub: action, at: screenRef.current?.room.moment, tag: newTag() });
    },
    [send],
  );

  const move = useCallback(
    (m: unknown) => {
      const table = screenRef.current?.room.table;
      if (!table) return Promise.resolve<SendResult>({ ok: false, code: "stale", message: "That game is over." });
      return send({ move: m, step: table.step, tag: newTag() });
    },
    [send],
  );

  // Without a TV, the first phone that is awake asks as promptly as the TV would.
  const first = screen?.room.pocket ? screen.room.people.find((p) => p.connected)?.id : undefined;
  const isHost = session?.who === "host" || (first !== undefined && session?.who === first);
  useTableClock({ room: screen?.room ?? null, isHost, enabled: session !== null, ask, serverNow, screenRef });

  const refreshNow = useCallback(() => refresh(), [refresh]);
  const peek = useCallback(() => screenRef.current, []);

  return useMemo<Hub>(
    () => ({
      code,
      session,
      room: screen?.room ?? null,
      show: screen?.view ?? null,
      phase,
      online,
      live,
      site,
      ask,
      move,
      send,
      serverNow,
      peek,
      refresh: refreshNow,
    }),
    [code, session, screen, phase, online, live, site, ask, move, send, serverNow, peek, refreshNow],
  );
}

/**
 * Tells the server when something is due at the table: the clock has run out,
 * or a computer player has thought long enough. Whoever gets there first wins;
 * the server checks the time itself and ignores everyone else. The TV asks
 * first (or one of the phones, where there is no TV), and the other phones
 * follow a moment later in case it is asleep.
 */
function useTableClock({
  room,
  isHost,
  enabled,
  ask,
  serverNow,
  screenRef,
}: {
  room: RoomView | null;
  isHost: boolean;
  enabled: boolean;
  ask: Hub["ask"];
  serverNow: () => number;
  screenRef: React.RefObject<Screen | null>;
}): void {
  const table = room?.stage === "table" ? room.table : null;
  const mayAsk = enabled && room !== null && room.me.kind !== "guest";
  const wake = table?.wake ?? null;
  const fuse = !!table?.fuse && !table.paused && !table.results;
  const step = table?.step;

  useEffect(() => {
    if (!mayAsk || wake === null) return;
    const jitter = isHost ? 0 : 500 + Math.random() * 1200;
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;
    const arm = (delay: number) => {
      timer = setTimeout(
        () => {
          // A newer view may have moved the moment; that view has armed its own timer.
          if (stopped || screenRef.current?.room.table?.wake !== wake) return;
          void ask({ do: "tick", due: wake }).then(() => {
            if (!stopped) arm(1500 + Math.random() * 1000);
          });
        },
        Math.max(0, delay),
      );
    };
    arm(wake - serverNow() + jitter);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [wake, step, mayAsk, isHost, ask, serverNow, screenRef]);

  useEffect(() => {
    if (!mayAsk || !fuse) return;
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;
    const next = () => {
      timer = setTimeout(
        () => {
          void ask({ do: "tick" }).then(() => {
            if (!stopped) next();
          });
        },
        isHost ? FUSE_ASK_MS.host : FUSE_ASK_MS.phone + Math.random() * 1500,
      );
    };
    next();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [fuse, step, mayAsk, isHost, ask]);
}
