import type { GameState } from "@/game/types";
import type { Room } from "@/hub/room";

/** Rooms saved before the hub existed are a bare Trust Issues state. See asRoom in hub/room.ts. */
export type SavedRoom = Room | GameState;

export interface RoomRecord {
  state: SavedRoom;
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
  create(code: string, state: SavedRoom, ttlSeconds: number): Promise<boolean>;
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
  cas(code: string, version: number, state: SavedRoom, ttlSeconds: number): Promise<boolean>;
  /** One cheap round trip, for the health check. Throws if the store can't be reached. */
  ping(): Promise<void>;
  /** Counts a hit against `bucket`; false once it exceeds `max` within the window. */
  rateLimit(bucket: string, max: number, windowSeconds: number): Promise<boolean>;
  /** Whether `bucket` has had `max` hits in its window. Counts nothing. */
  rateSpent(bucket: string, max: number): Promise<boolean>;
  /** When each question, deck, box and game was last played, in any room (epoch ms). */
  seen(): Promise<Record<string, number>>;
  /** Notes that these are being played now. */
  markSeen(ids: readonly string[]): Promise<void>;

  /* Houses: who lives here, and what they have won (see server/houses.ts). */

  /** False while the database has no tables for them. Everything else works without. */
  hasHouses(): Promise<boolean>;

  /** False if a house already has this key. */
  createHouse(house: HouseRow): Promise<boolean>;
  /** Looks a house up by its key ("the-smiths") or its id. */
  findHouse(by: { key: string } | { id: string }): Promise<HouseRow | null>;
  /** A new passphrase. Signs out every device but the one whose token this is. */
  changeSecret(houseId: string, secret: string, keepTokenHash: string): Promise<void>;
  /** The house, its people, their sign-ins and all results. */
  dropHouse(houseId: string): Promise<void>;
  saveSession(tokenHash: string, session: SessionRow, ttlSeconds: number): Promise<void>;
  findSession(tokenHash: string): Promise<SessionRow | null>;
  dropSession(tokenHash: string): Promise<void>;
  listProfiles(houseId: string): Promise<ProfileRow[]>;
  /** Adds a profile or changes the one with this id. */
  saveProfile(houseId: string, profile: ProfileRow): Promise<void>;
  /** Takes somebody out for good: their sign-ins, their wins, and their name in what was played before. */
  removeProfile(houseId: string, profileId: string): Promise<void>;
  /** Writes down one finished game. Safe to repeat: a game of a night is only kept once. */
  saveResult(houseId: string, result: ResultRow): Promise<void>;
  /** Gives tonight's results under this name to somebody who has just been added to the house. */
  claimResults(houseId: string, night: string, name: string, profileId: string): Promise<void>;
  records(houseId: string): Promise<HouseRecords>;

  /** Deletes expired rooms and counters. Returns how many rooms were removed. */
  cleanup(): Promise<number>;
}

export interface HouseRow {
  id: string;
  /** What is typed to sign in, tidied: "The Smiths" becomes "the-smiths". */
  key: string;
  name: string;
  /** scrypt hash of the passphrase, with its salt. */
  secret: string;
}

export interface SessionRow {
  houseId: string;
  /** Set on phones that have said who they are. */
  profileId: string | null;
}

export interface ProfileRow {
  id: string;
  name: string;
  avatar: number;
}

export interface ResultRow {
  /** The room and when it was opened: one evening. */
  night: string;
  no: number;
  gameId: string;
  at: number;
  headline: string;
  places: { profileId: string | null; name: string; place: number; score: number | null; crowns: number }[];
}

export interface HouseRecords {
  /** Per person and game. */
  totals: { profileId: string; gameId: string; played: number; wins: number; crowns: number; /** Their highest and lowest score. */ best: number | null; low: number | null }[];
  /** The latest games, newest first. */
  recent: { gameId: string; at: number; headline: string; winners: string[] }[];
}

export class StoreUnavailableError extends Error {}

/** The database is there, but this part of it has not been set up. */
export class NotSetUpError extends StoreUnavailableError {}
