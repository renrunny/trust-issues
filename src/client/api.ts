"use client";

/** Thin fetch wrappers for the game API. They never throw: failures come back as values. */

import type { Action, ClientView } from "@/game/types";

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

async function call<T>(path: string, init: RequestInit, session: Session | null): Promise<ApiResult<T>> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (init.body) headers["Content-Type"] = "application/json";
  if (session) {
    headers["x-ti-token"] = session.token;
    headers["x-ti-who"] = session.who;
  }
  let res: Response;
  try {
    res = await fetch(path, { ...init, headers, cache: "no-store", signal: AbortSignal.timeout(9000) });
  } catch {
    return { ok: false, status: 0, code: "offline", message: "Can't reach the game. Check your connection." };
  }
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    // handled below
  }
  if (!res.ok) {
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

export function createRoom(): Promise<ApiResult<{ code: string; hostToken: string }>> {
  return call("/api/rooms", { method: "POST" }, null);
}

export function joinRoom(
  code: string,
  name: string,
  avatar?: number,
): Promise<ApiResult<{ playerId: string; token: string; how: "joined" | "reclaimed" | "audience"; view: ClientView }>> {
  return call(`/api/rooms/${code}/join`, { method: "POST", body: JSON.stringify({ name, avatar }) }, null);
}

export function fetchView(
  code: string,
  session: Session | null,
): Promise<ApiResult<{ view: ClientView; rt: RealtimeConfig | null; site?: string | null }>> {
  return call(`/api/rooms/${code}`, { method: "GET" }, session);
}

export function sendAction(
  code: string,
  session: Session,
  action: Action,
): Promise<ApiResult<{ view: ClientView; changed: boolean }>> {
  return call(`/api/rooms/${code}/action`, { method: "POST", body: JSON.stringify({ action }) }, session);
}

/** Normalises what someone typed as a room code ("" if it can't be one). Mirrors the server's check. */
export function tidyCode(raw: string): string {
  const code = raw.toUpperCase().replace(/[^A-Z]/g, "");
  return /^[BCDFGHJKLMNPQRSTVWXZ]{4}$/.test(code) ? code : "";
}
