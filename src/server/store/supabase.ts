import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { GameState } from "@/game/types";
import type { SupabaseEnv } from "../env";
import { StoreUnavailableError, type RoomRecord, type RoomStore } from "./types";

/**
 * Rooms in Supabase Postgres, reached over HTTPS (PostgREST), which suits
 * serverless functions: no connection pool to exhaust.
 *
 * Every call is one SQL function from supabase/migrations. The
 * tables have row level security switched on with no policies, and the
 * functions are executable by the service role only, so the browser-safe key
 * cannot read or write a single row.
 */
export class SupabaseStore implements RoomStore {
  readonly kind = "supabase" as const;
  private client: SupabaseClient;

  constructor(env: SupabaseEnv) {
    this.client = createClient(env.url, env.secretKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
  }

  private async call<T>(fn: string, args: Record<string, unknown>): Promise<T> {
    const { data, error } = await this.client.rpc(fn, args);
    if (error) {
      const hint =
        error.code === "PGRST202" || /could not find the function/i.test(error.message)
          ? " The database is missing the Trust Issues tables: run the files in supabase/migrations, in order."
          : "";
      throw new StoreUnavailableError(`Supabase ${fn} failed: ${error.message}.${hint}`);
    }
    return data as T;
  }

  async create(code: string, state: GameState, ttlSeconds: number): Promise<boolean> {
    return this.call<boolean>("ti_room_create", { p_code: code, p_state: state, p_ttl_seconds: ttlSeconds });
  }

  async fetch(code: string, touch?: { who: string; tokenHash: string }): Promise<RoomRecord | null> {
    const rows = await this.call<
      { state: GameState; version: number; presence: Record<string, number> | null; server_now: number }[] | null
    >("ti_room_fetch", {
      p_code: code,
      p_who: touch?.who ?? null,
      p_token_hash: touch?.tokenHash ?? null,
    });
    const row = Array.isArray(rows) ? rows[0] : null;
    if (!row) return null;
    return {
      state: row.state,
      version: row.version,
      presence: row.presence ?? {},
      now: Number(row.server_now),
    };
  }

  async cas(code: string, version: number, state: GameState, ttlSeconds: number): Promise<boolean> {
    return this.call<boolean>("ti_room_cas", {
      p_code: code,
      p_version: version,
      p_state: state,
      p_ttl_seconds: ttlSeconds,
    });
  }

  async ping(): Promise<void> {
    // No room can have this code, so this reads nothing and changes nothing.
    await this.call("ti_room_fetch", { p_code: "----", p_who: null, p_token_hash: null });
  }

  async rateLimit(bucket: string, max: number, windowSeconds: number): Promise<boolean> {
    return this.call<boolean>("ti_rate_limit", { p_bucket: bucket, p_max: max, p_window_seconds: windowSeconds });
  }

  async seen(): Promise<Record<string, number>> {
    return (await this.call<Record<string, number> | null>("ti_seen_list", {})) ?? {};
  }

  async markSeen(ids: readonly string[]): Promise<void> {
    await this.call("ti_seen_mark", { p_ids: ids });
  }

  async cleanup(): Promise<number> {
    return this.call<number>("ti_cleanup", {});
  }
}
