"use client";

/** Thin fetch wrappers for the game API. They never throw: failures come back as values. */

import type { Action, ClientView } from "@/game/types";
import type { HubAction, RoomView } from "@/hub/types";

export interface Session {
  /** "host", or a player id like "p3". */
  who: string;
  token: string;
}

export interface RealtimeConfig {
  url: string;
  key: string;
  topic: string;
}

export type ApiFailure = {
  ok: false;
  /** HTTP status, or 0 when the request never reached the server. */
  status: number;
  code: string;
  message: string;
};

export type ApiResult<T> = ({ ok: true } & T) | ApiFailure;

const OFFLINE: ApiFailure = { ok: false, status: 0, code: "offline", message: "Can't reach the game. Check your connection." };

async function call<T>(path: string, init: RequestInit, session: Session | null): Promise<ApiResult<T>> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (init.body) headers["Content-Type"] = "application/json";
  if (session) {
    headers["x-ti-token"] = session.token;
    headers["x-ti-who"] = session.who;
  }
  let res: Response;
  try {
    res = await fetch(path, { ...init, headers, cache: "no-store", signal: init.signal ?? AbortSignal.timeout(9000) });
  } catch {
    return OFFLINE;
  }
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    // Cut off halfway through good news: nobody knows what it said. Bad news is handled below.
    if (res.ok) return OFFLINE;
  }
  // A good status with nothing readable behind it is no answer either: a proxy, or a server halfway through a restart.
  if (!res.ok || typeof body !== "object" || body === null) {
    const err = (body as { error?: { code?: string; message?: string } } | null)?.error;
    return {
      ok: false,
      status: res.status,
      code: err?.code ?? "server_error",
      message: err?.message ?? "Something went wrong. Try again.",
    };
  }
  return { ok: true, ...(body as T) };
}

const post = <T>(path: string, body: unknown, session: Session | null = null, signal?: AbortSignal): Promise<ApiResult<T>> =>
  call(path, { method: "POST", body: JSON.stringify(body), signal }, session);

/* ------------------------------------------------------------------ */
/* Rooms                                                               */
/* ------------------------------------------------------------------ */

/** What a screen is sent about its room. `view` is the Trust Issues show, when that is on. */
export interface Screen {
  room: RoomView;
  view: ClientView | null;
}

/** Opens a room on the shelf, or with one game's box already open. */
export function createRoom(game?: string, opts: { /** For phones alone, without a TV. */ pocket?: boolean } = {}): Promise<ApiResult<{ code: string; hostToken: string }>> {
  return post("/api/rooms", { ...(game ? { game } : {}), ...(opts.pocket ? { pocket: true } : {}) });
}

/** The same from a phone, for phones alone. It sits down as the first one, and is in charge. */
export function openPocket(first: { name: string; avatar?: number }, game?: string): Promise<ApiResult<{ code: string; seat: { id: string; token: string; name: string } }>> {
  return post("/api/rooms", { pocket: true, first, ...(game ? { game } : {}) });
}

export interface JoinAsk {
  name: string;
  avatar?: number;
  /** "That's me": somebody from the house that is signed in on the TV. */
  profile?: string;
  /** Their other phone is awake, and they are sure. */
  takeOver?: boolean;
  /** New here, and wants to be remembered by the house. */
  keep?: boolean;
  /** Made up by the phone, the same for every try, so that a lost answer can't leave a ghost in the room. */
  attempt?: string;
}

export type Joined = Screen & { playerId: string; token: string; how: "joined" | "reclaimed" | "audience" };

export function joinRoom(code: string, ask: JoinAsk): Promise<ApiResult<Joined>> {
  return post(`/api/rooms/${code}/join`, ask);
}

export function fetchRoom(code: string, session: Session | null): Promise<ApiResult<Screen & { rt: RealtimeConfig | null; site?: string | null }>> {
  return call(`/api/rooms/${code}`, { method: "GET" }, session);
}

/** The server's clock, as quickly as it can be had. */
export function fetchNow(): Promise<ApiResult<{ now: number }>> {
  return call("/api/now", { method: "GET" }, null);
}

/** The three things a screen can send: a Trust Issues action, a request to the hub, a move in the game that is on. */
export type RoomAsk = { action: Action } | { hub: HubAction; at?: number; tag?: string } | { move: unknown; step: string; tag: string };

export function sendToRoom(code: string, session: Session, ask: RoomAsk, signal?: AbortSignal): Promise<ApiResult<Screen & { changed: boolean }>> {
  return post(`/api/rooms/${code}/action`, ask, session, signal);
}

/** Normalises what someone typed as a room code ("" if it can't be one). Mirrors the server's check. */
export function tidyCode(raw: string): string {
  const code = raw.toUpperCase().replace(/[^A-Z]/g, "");
  return /^[BCDFGHJKLMNPQRSTVWXZ]{4}$/.test(code) ? code : "";
}

/* ------------------------------------------------------------------ */
/* Houses                                                              */
/* ------------------------------------------------------------------ */

export interface Profile {
  id: string;
  name: string;
  avatar: number;
}

export interface House {
  name: string;
  people: Profile[];
  /** Who this phone is, if it has said so. */
  me: string | null;
  /** Signed in with the passphrase, so it may change who lives here. */
  keeper: boolean;
}

export type HouseAsk =
  | { do: "create" | "enter"; name: string; pass: string; room?: string }
  | { do: "leave"; room?: string }
  | { do: "add"; name: string; avatar: number }
  | { do: "edit"; id: string; name: string; avatar: number }
  | { do: "remove"; id: string }
  /** Both take the passphrase: a new one, or the present one to delete everything. */
  | { do: "pass" | "erase"; pass: string };

/** `ready` is false where the site can't sign anybody in yet. */
export function fetchHouse(): Promise<ApiResult<{ house: House | null; ready: boolean }>> {
  return call("/api/house", { method: "GET" }, null);
}

/** `session` is the TV's, when its open room should move into the house too. */
export function changeHouse(ask: HouseAsk, session: Session | null = null): Promise<ApiResult<{ house: House | null }>> {
  return post("/api/house", ask, session);
}

export interface Records {
  house: string;
  people: Profile[];
  totals: { profileId: string; gameId: string; played: number; wins: number; crowns: number; best: number | null; low: number | null }[];
  recent: { gameId: string; at: number; headline: string; winners: string[] }[];
}

export function fetchRecords(): Promise<ApiResult<Records>> {
  return call("/api/house/records", { method: "GET" }, null);
}

export interface Faces {
  house: string;
  people: (Profile & { here: boolean })[];
  me: string | null;
}

export function fetchFaces(code: string): Promise<ApiResult<{ faces: Faces | null }>> {
  return call(`/api/rooms/${code}/faces`, { method: "GET" }, null);
}

/** "Keep my wins": a guest becomes one of the house. */
export function keepMe(code: string, session: Session): Promise<ApiResult<object>> {
  return post(`/api/rooms/${code}/keep`, {}, session);
}
