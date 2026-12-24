import "server-only";
import { z } from "zod";
import { rateLimitsDisabled } from "./env";
import { ApiError } from "./rooms";
import { NotSetUpError, StoreUnavailableError } from "./store/types";
import { hashToken, parseRoomCode } from "./tokens";

/** Header carrying a device's secret token (the host's or a player's). */
export const TOKEN_HEADER = "x-ti-token";
/** Header saying which seat the token belongs to: "host" or a player id. */
export const WHO_HEADER = "x-ti-who";

const MAX_BODY_BYTES = 4096;

export function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      // Room views are per viewer and change constantly: never cache them anywhere.
      "Cache-Control": "no-store, max-age=0",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export function errorJson(status: number, code: string, message: string): Response {
  return json({ error: { code, message } }, status);
}

/** Best available client address behind Vercel's proxy. Used only for rate limiting. */
export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first.slice(0, 64);
  }
  return (request.headers.get("x-real-ip") ?? "local").slice(0, 64);
}

export function tokenFrom(request: Request): string | null {
  const token = request.headers.get(TOKEN_HEADER);
  if (!token || token.length < 16 || token.length > 128 || !/^[A-Za-z0-9_-]+$/.test(token)) return null;
  return token;
}

/** Cookie holding a browser's sign-in to a house. Not readable by scripts. */
export const HOUSE_COOKIE = "hub_house";

export function cookieFrom(request: Request): string | null {
  for (const part of (request.headers.get("cookie") ?? "").split(";")) {
    const at = part.indexOf("=");
    if (part.slice(0, at).trim() !== HOUSE_COOKIE) continue;
    const token = part.slice(at + 1).trim();
    return /^[A-Za-z0-9_-]{16,128}$/.test(token) ? token : null;
  }
  return null;
}

/** Sets or clears the sign-in on a response. Null leaves it alone. */
export function withCookie(response: Response, cookie: { token: string; maxAge: number } | { token: null } | null): Response {
  if (!cookie) return response;
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  const value = cookie.token === null ? "; Max-Age=0" : `; Max-Age=${cookie.maxAge}`;
  response.headers.append("Set-Cookie", `${HOUSE_COOKIE}=${cookie.token ?? ""}; Path=/; HttpOnly; SameSite=Lax${secure}${value}`);
  return response;
}

export function whoFrom(request: Request): string | null {
  const who = request.headers.get(WHO_HEADER);
  if (!who) return null;
  return who === "host" || /^p\d{1,4}$/.test(who) ? who : null;
}

export function codeFrom(raw: string): string {
  const code = parseRoomCode(raw);
  if (!code) throw new ApiError(404, "not_found", "That isn't a room code. Codes are four letters.");
  return code;
}

/** Reads a small JSON body and checks it against a schema. */
export async function readBody<T>(request: Request, schema: z.ZodType<T>): Promise<T> {
  // A form on another website can post text, but not JSON, and browsers say where a request came from.
  // Without this, such a page could sign a TV in to somebody else's house.
  if (request.headers.get("sec-fetch-site") === "cross-site") throw new ApiError(403, "forbidden", "That has to come from the game itself.");
  if (!/^application\/json\b/i.test(request.headers.get("content-type") ?? "")) throw new ApiError(415, "invalid", "Send that as JSON.");
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > MAX_BODY_BYTES) throw new ApiError(413, "too_large", "That request is too large.");
  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) throw new ApiError(413, "too_large", "That request is too large.");
  let raw: unknown;
  try {
    raw = JSON.parse(text || "{}");
  } catch {
    throw new ApiError(400, "invalid", "That request wasn't valid JSON.");
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) throw new ApiError(400, "invalid", "That request didn't make sense to the game.");
  return parsed.data;
}

/* ------------------------------------------------------------------ */
/* Soft per-instance rate limit                                        */
/* ------------------------------------------------------------------ */

/**
 * A cheap first line of defence that costs no database round trip. Each
 * serverless instance counts on its own, so this only stops one runaway
 * client hammering one instance; the limits that matter for abuse (creating
 * rooms, joining, guessing codes) are counted in the database instead.
 */
const hits = new Map<string, { n: number; resetAt: number }>();

export function softLimit(key: string, max: number, windowMs: number): void {
  if (rateLimitsDisabled()) return;
  const now = Date.now();
  if (hits.size > 5000) {
    for (const [k, v] of hits) if (v.resetAt <= now) hits.delete(k);
  }
  const entry = hits.get(key);
  if (!entry || entry.resetAt <= now) {
    hits.set(key, { n: 1, resetAt: now + windowMs });
    return;
  }
  entry.n++;
  if (entry.n > max) throw new ApiError(429, "rate_limited", "Slow down a little.");
}

/** Rate-limit key for a request: the device token if it sent one, otherwise its address. */
export function limitKey(request: Request): string {
  const token = tokenFrom(request);
  return token ? `t:${hashToken(token).slice(0, 16)}` : `ip:${clientIp(request)}`;
}

/* ------------------------------------------------------------------ */

/** Wraps a route so that every failure becomes a tidy JSON error. */
export async function handle(fn: () => Promise<Response>): Promise<Response> {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof ApiError) return errorJson(err.status, err.code, err.message);
    if (err instanceof NotSetUpError && err.message.includes(" hub_")) return errorJson(503, "no_houses", "Signing in isn't switched on yet. Everything else works without it.");
    if (err instanceof StoreUnavailableError) return errorJson(503, "not_configured", err.message);
    console.error("[api] unexpected error:", err);
    return errorJson(500, "server_error", "Something went wrong on our side. Try again.");
  }
}
