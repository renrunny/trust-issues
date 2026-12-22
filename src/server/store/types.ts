import type { GameState } from "@/game/types";

export interface RoomRecord {
  state: GameState;
  /** Increases by one with every successful save. */
  version: number;
  /** Who has checked in, and when (epoch ms on the store's clock). */
  presence: Record<string, number>;
  /** The store's clock. One clock for the whole room, whichever server instance asks. */
  now: number;
}

/**
 * Where rooms live. Two implementations: Supabase (production) and an
 * in-memory map (local development and tests).
 */
export interface RoomStore {
  readonly kind: "supabase" | "memory";
  /** Returns false if the code is already taken by a live room. */
  create(code: string, state: GameState, ttlSeconds: number): Promise<boolean>;
  /**
   * Loads a room. If `touch` is given and its token hash matches that seat,
   * the seat is marked as seen "now" in the same round trip.
   */
  fetch(code: string, touch?: { who: string; tokenHash: string }): Promise<RoomRecord | null>;
  /**
   * Compare-and-swap save: succeeds only if nobody else has saved since
   * `version` was read. This is what keeps ten phones submitting at the same
   * instant from overwriting each other.
   */
  cas(code: string, version: number, state: GameState, ttlSeconds: number): Promise<boolean>;
  /** One cheap round trip, for the health check. Throws if the store can't be reached. */
  ping(): Promise<void>;
  /** Counts a hit against `bucket`; false once it exceeds `max` within the window. */
  rateLimit(bucket: string, max: number, windowSeconds: number): Promise<boolean>;
  /** When each question, deck, box and game was last played, in any room (epoch ms). */
  seen(): Promise<Record<string, number>>;
  /** Notes that these are being played now. */
  markSeen(ids: readonly string[]): Promise<void>;
  /** Deletes expired rooms and counters. Returns how many rooms were removed. */
  cleanup(): Promise<number>;
}

export class StoreUnavailableError extends Error {}
