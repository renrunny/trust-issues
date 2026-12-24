import { supabaseEnv } from "./env";

/** Topic name shared by the server (sender) and the browsers (listeners). */
export function roomTopic(code: string): string {
  return `ti-room-${code}`;
}

type BroadcastResult = { ok: true } | { ok: false; reason: string };

/** Sends one message through Supabase Realtime's HTTP endpoint. Never throws. */
async function postBroadcast(topic: string, event: string, payload: Record<string, unknown>): Promise<BroadcastResult> {
  const env = supabaseEnv();
  if (!env) return { ok: false, reason: "not configured" };
  try {
    const res = await fetch(`${env.url}/realtime/v1/api/broadcast`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: env.secretKey,
        Authorization: `Bearer ${env.secretKey}`,
      },
      body: JSON.stringify({ messages: [{ topic, event, payload }] }),
      signal: AbortSignal.timeout(2500),
    });
    return res.ok ? { ok: true } : { ok: false, reason: `HTTP ${res.status}` };
  } catch (err) {
    return { ok: false, reason: err instanceof Error ? err.message : String(err) };
  }
}

/**
 * Tells every screen in a room that something changed.
 *
 * The ping carries only the new version number. It is safe to send over a
 * public channel: screens that hear it re-fetch their own view from the API,
 * where secrets are filtered per viewer. If a ping is lost, the screens'
 * background poll catches up a moment later.
 */
export async function broadcastBump(code: string, version: number, tvOnly = false): Promise<void> {
  if (!supabaseEnv()) return;
  // Some changes only show on the TV (a cheer during a reveal). Phones are told not to bother.
  const res = await postBroadcast(roomTopic(code), "bump", tvOnly ? { v: version, tv: true } : { v: version });
  if (!res.ok) console.warn(`[realtime] broadcast failed: ${res.reason}`);
}

/** For the health check: can this deployment send pings at all? */
export function broadcastCheck(): Promise<BroadcastResult> {
  return postBroadcast("ti-health", "check", { at: Date.now() });
}

/** What a browser needs to listen for pings. Both values are public by design. */
export function publicRealtimeConfig(): { url: string; key: string } | null {
  const env = supabaseEnv();
  if (!env || !env.publicKey) return null;
  return { url: env.url, key: env.publicKey };
}
