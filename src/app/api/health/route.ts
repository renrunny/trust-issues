import { handle, json } from "@/server/http";
import { publicRealtimeConfig } from "@/server/realtime";
import { storeStatus } from "@/server/store";
import { connection } from "next/server";

/** Deployment self-check: is the database configured, and can screens get live pings? */
export async function GET(): Promise<Response> {
  // Outside the error wrapper on purpose: this is how Next.js is told the
  // route must run per request, and it handles that signal itself.
  await connection();
  return handle(async () => {
    const store = storeStatus();
    return json({
      ok: store.ready,
      store: store.kind,
      realtime: publicRealtimeConfig() !== null,
    });
  });
}
