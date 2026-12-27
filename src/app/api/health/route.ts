import { publicOrigin } from "@/server/env";
import { clientIp, handle, json, softLimit } from "@/server/http";
import { broadcastCheck, publicRealtimeConfig } from "@/server/realtime";
import { getStore, storeStatus } from "@/server/store";
import { connection } from "next/server";

/**
 * Deployment self-check.
 *
 *   /api/health          is the database configured, and can screens get live pings?
 *   /api/health?deep=1   also makes one real database call and sends one real
 *                        test ping, and reports what happened. Open this after
 *                        deploying: both checks should say "ok".
 */
export async function GET(request: Request): Promise<Response> {
  // Outside the error wrapper on purpose: this is how Next.js is told the
  // route must run per request, and it handles that signal itself.
  await connection();
  return handle(async () => {
    const store = storeStatus();
    const summary = {
      ok: store.ready,
      store: store.kind,
      realtime: publicRealtimeConfig() !== null,
      /** Where QR codes send phones, or null for whatever address the TV is on. */
      site: publicOrigin(),
    };
    if (new URL(request.url).searchParams.get("deep") !== "1") return json(summary);

    softLimit(`health:${clientIp(request)}`, 6, 60_000);
    let database = "not configured";
    let pings = "not configured";
    // Not needed to play, so it doesn't count against "ok".
    let houses = "not configured";
    if (store.ready) {
      try {
        await getStore().ping();
        database = "ok";
        houses = (await getStore().hasHouses()) ? "ok" : "not set up yet: run supabase/migrations/0003_houses.sql";
      } catch (err) {
        database = err instanceof Error ? err.message : "failed";
      }
    }
    if (store.kind === "supabase") {
      const sent = await broadcastCheck();
      pings = sent.ok ? "ok" : sent.reason;
    } else if (store.kind === "memory") {
      pings = "off (screens poll instead)";
    }
    const healthy = database === "ok" && (store.kind === "memory" || pings === "ok");
    return json({ ...summary, ok: healthy, checks: { database, pings, houses } }, healthy ? 200 : 503);
  });
}
