import { timingSafeEqual } from "node:crypto";
import { connection } from "next/server";
import { cronSecret } from "@/server/env";
import { errorJson, handle, json } from "@/server/http";
import { cleanup } from "@/server/rooms";

function authorised(request: Request): boolean {
  const secret = cronSecret();
  // Without a secret configured the route stays closed in production.
  if (!secret) return process.env.NODE_ENV !== "production";
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const wanted = Buffer.from(`Bearer ${secret}`);
  return given.length === wanted.length && timingSafeEqual(given, wanted);
}

/**
 * Deletes expired rooms. Vercel Cron calls this twice a day (see vercel.json).
 * Those calls are also real database activity, which is what keeps a free
 * Supabase project from being paused after a quiet week.
 */
export async function GET(request: Request): Promise<Response> {
  // Outside the error wrapper, as in the health check: this is how Next.js learns that the route runs per request.
  await connection();
  return handle(async () => {
    if (!authorised(request)) return errorJson(401, "unauthorized", "Not allowed.");
    const removed = await cleanup();
    return json({ ok: true, removed });
  });
}
