import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { SupabaseEnv } from "../env";
import {
  NotSetUpError,
  StoreUnavailableError,
  type HouseRecords,
  type HouseRow,
  type ProfileRow,
  type ResultRow,
  type RoomRecord,
  type RoomStore,
  type SavedRoom,
  type SessionRow,
} from "./types";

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
  private houses = { ready: false, askAgainAt: 0 };

  constructor(env: SupabaseEnv) {
    this.client = createClient(env.url, env.secretKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
  }

  private async call<T>(fn: string, args: Record<string, unknown>): Promise<T> {
    const { data, error } = await this.client.rpc(fn, args);
    if (error) {
      const text = `Supabase ${fn} failed: ${error.message}.`;
      if (error.code === "PGRST202" || /could not find the function/i.test(error.message)) {
        throw new NotSetUpError(`${text} The database is missing some of its tables: run the files in supabase/migrations, in order.`);
      }
      throw new StoreUnavailableError(text);
    }
    return data as T;
  }

  async create(code: string, state: SavedRoom, ttlSeconds: number): Promise<boolean> {
    return this.call<boolean>("ti_room_create", { p_code: code, p_state: state, p_ttl_seconds: ttlSeconds });
  }

  async fetch(code: string, touch?: { who: string; tokenHash: string }): Promise<RoomRecord | null> {
    const rows = await this.call<
      { state: SavedRoom; version: number; presence: Record<string, number> | null; server_now: number }[] | null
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

  async cas(code: string, version: number, state: SavedRoom, ttlSeconds: number): Promise<boolean> {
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

  async rateSpent(bucket: string, max: number): Promise<boolean> {
    try {
      return await this.call<boolean>("ti_rate_spent", { p_bucket: bucket, p_max: max });
    } catch (err) {
      // It came with the houses. Joining must work before they are set up, and wrong codes are still counted.
      if (err instanceof NotSetUpError) return false;
      throw err;
    }
  }

  /** Asked once a minute until the answer is yes, and then never again. */
  async hasHouses(): Promise<boolean> {
    if (this.houses.ready || Date.now() < this.houses.askAgainAt) return this.houses.ready;
    try {
      await this.call("hub_session_find", { p_token_hash: "-" });
      this.houses.ready = true;
    } catch (err) {
      if (!(err instanceof NotSetUpError)) throw err;
      this.houses.askAgainAt = Date.now() + 60_000;
    }
    return this.houses.ready;
  }

  async seen(): Promise<Record<string, number>> {
    return (await this.call<Record<string, number> | null>("ti_seen_list", {})) ?? {};
  }

  async markSeen(ids: readonly string[]): Promise<void> {
    await this.call("ti_seen_mark", { p_ids: ids });
  }

  async createHouse(house: HouseRow): Promise<boolean> {
    return this.call<boolean>("hub_house_create", { p_id: house.id, p_key: house.key, p_name: house.name, p_secret: house.secret });
  }

  async findHouse(by: { key: string } | { id: string }): Promise<HouseRow | null> {
    return this.call<HouseRow | null>("hub_house_find", { p_key: "key" in by ? by.key : null, p_id: "id" in by ? by.id : null });
  }

  async changeSecret(houseId: string, secret: string, keepTokenHash: string): Promise<void> {
    await this.call("hub_house_secret", { p_house: houseId, p_secret: secret, p_keep: keepTokenHash });
  }

  async dropHouse(houseId: string): Promise<void> {
    await this.call("hub_house_drop", { p_house: houseId });
  }

  async saveSession(tokenHash: string, session: SessionRow, ttlSeconds: number): Promise<void> {
    await this.call("hub_session_save", {
      p_token_hash: tokenHash,
      p_house: session.houseId,
      p_profile: session.profileId,
      p_ttl_seconds: ttlSeconds,
    });
  }

  async findSession(tokenHash: string): Promise<SessionRow | null> {
    return this.call<SessionRow | null>("hub_session_find", { p_token_hash: tokenHash });
  }

  async dropSession(tokenHash: string): Promise<void> {
    await this.call("hub_session_drop", { p_token_hash: tokenHash });
  }

  async listProfiles(houseId: string): Promise<ProfileRow[]> {
    return (await this.call<ProfileRow[] | null>("hub_profiles", { p_house: houseId })) ?? [];
  }

  async saveProfile(houseId: string, profile: ProfileRow): Promise<void> {
    await this.call("hub_profile_save", { p_house: houseId, p_id: profile.id, p_name: profile.name, p_avatar: profile.avatar });
  }

  async removeProfile(houseId: string, profileId: string): Promise<void> {
    await this.call("hub_profile_remove", { p_house: houseId, p_id: profileId });
  }

  async saveResult(houseId: string, result: ResultRow): Promise<void> {
    await this.call("hub_result_save", {
      p_house: houseId,
      p_night: result.night,
      p_no: result.no,
      p_game: result.gameId,
      p_at: new Date(result.at).toISOString(),
      p_headline: result.headline,
      p_places: result.places,
    });
  }

  async claimResults(houseId: string, night: string, name: string, profileId: string): Promise<void> {
    await this.call("hub_result_claim", { p_house: houseId, p_night: night, p_name: name, p_profile: profileId });
  }

  async records(houseId: string): Promise<HouseRecords> {
    return this.call<HouseRecords>("hub_records", { p_house: houseId });
  }

  async cleanup(): Promise<number> {
    return this.call<number>("ti_cleanup", {});
  }
}
