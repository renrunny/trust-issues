import { supabaseEnv } from "./env";

/** Topic name shared by the server (sender) and the browsers (listeners). */
export function roomTopic(code: string): string {
  return `ti-room-${code}`;
}

/**
 * Tells every screen in a room that something changed.
 *
 * The ping carries only the new version number. It is safe to send over a
 * public channel: screens that hear it re-fetch their own view from the API,
 * where secrets are filtered per viewer. If a ping is lost, the screens' slow
 * background poll catches up a few seconds later.
 */
export async function broadcastBump(code: string, version: number): Promise<void> {
  const env = supabaseEnv();
  if (!env) return;
  try {
    const res = await fetch(`${env.url}/realtime/v1/api/broadcast`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: env.secretKey,
        Authorization: `Bearer ${env.secretKey}`,
      },
      body: JSON.stringify({
        messages: [{ topic: roomTopic(code), event: "bump", payload: { v: version } }],
      }),
      signal: AbortSignal.timeout(2500),
    });
    if (!res.ok) console.warn(`[realtime] broadcast failed: HTTP ${res.status}`);
  } catch (err) {
    console.warn("[realtime] broadcast failed:", err instanceof Error ? err.message : err);
  }
}

/** What a browser needs to listen for pings. Both values are public by design. */
export function publicRealtimeConfig(): { url: string; key: string } | null {
  const env = supabaseEnv();
  if (!env || !env.publicKey) return null;
  return { url: env.url, key: env.publicKey };
}
