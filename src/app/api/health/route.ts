import { handle, json } from "@/server/http";
import { publicRealtimeConfig } from "@/server/realtime";
import { storeStatus } from "@/server/store";
import { connection } from "next/server";

/** Deployment self-check: is the database configured, and can screens get live pings? */
export async function GET(): Promise<Response> {
  return handle(async () => {
    await connection();
    const store = storeStatus();
    return json({
      ok: store.ready,
      store: store.kind,
      realtime: publicRealtimeConfig() !== null,
    });
  });
}
