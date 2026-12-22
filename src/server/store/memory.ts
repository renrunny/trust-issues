import type { GameState } from "@/game/types";
import type { RoomRecord, RoomStore } from "./types";

interface Row {
  state: GameState;
  version: number;
  expiresAt: number;
  presence: Map<string, number>;
}

/**
 * Rooms held in this process's memory. For local development and tests only:
 * it mirrors the behaviour of the SQL functions in supabase/migrations.
 */
export class MemoryStore implements RoomStore {
  readonly kind = "memory" as const;
  private rooms = new Map<string, Row>();
  private limits = new Map<string, { hits: number; expiresAt: number }>();
  private played = new Map<string, number>();

  constructor(
    private clock: () => number = Date.now,
    /** Artificial delay per call, so tests can provoke save conflicts. */
    private latencyMs = 0,
  ) {}

  private async lag(): Promise<void> {
    if (this.latencyMs > 0) await new Promise((r) => setTimeout(r, Math.random() * this.latencyMs));
  }

  private liveRow(code: string): Row | undefined {
    const row = this.rooms.get(code);
    if (!row) return undefined;
    if (row.expiresAt <= this.clock()) {
      this.rooms.delete(code);
      return undefined;
    }
    return row;
  }

  async create(code: string, state: GameState, ttlSeconds: number): Promise<boolean> {
    await this.lag();
    if (this.liveRow(code)) return false;
    this.rooms.set(code, {
      state: structuredClone(state),
      version: 1,
      expiresAt: this.clock() + ttlSeconds * 1000,
      presence: new Map(),
    });
    return true;
  }

  async fetch(code: string, touch?: { who: string; tokenHash: string }): Promise<RoomRecord | null> {
    await this.lag();
    const row = this.liveRow(code);
    if (!row) return null;
    const now = this.clock();
    if (touch) {
      const valid =
        (touch.who === "host" && row.state.hostHash === touch.tokenHash) ||
        row.state.players.some((p) => p.id === touch.who && p.tokenHash === touch.tokenHash);
      if (valid) row.presence.set(touch.who, now);
    }
    return {
      state: structuredClone(row.state),
      version: row.version,
      presence: Object.fromEntries(row.presence),
      now,
    };
  }

  async cas(code: string, version: number, state: GameState, ttlSeconds: number): Promise<boolean> {
    await this.lag();
    const row = this.liveRow(code);
    if (!row || row.version !== version) return false;
    row.state = structuredClone(state);
    row.version = version + 1;
    row.expiresAt = this.clock() + ttlSeconds * 1000;
    return true;
  }

  async ping(): Promise<void> {}

  async rateLimit(bucket: string, max: number, windowSeconds: number): Promise<boolean> {
    const now = this.clock();
    const entry = this.limits.get(bucket);
    if (!entry || entry.expiresAt < now) {
      this.limits.set(bucket, { hits: 1, expiresAt: now + windowSeconds * 1000 });
      return 1 <= max;
    }
    entry.hits++;
    return entry.hits <= max;
  }

  async seen(): Promise<Record<string, number>> {
    return Object.fromEntries(this.played);
  }

  async markSeen(ids: readonly string[]): Promise<void> {
    for (const id of ids) this.played.set(id, this.clock());
  }

  async cleanup(): Promise<number> {
    const now = this.clock();
    let removed = 0;
    for (const [code, row] of this.rooms) {
      if (row.expiresAt <= now) {
        this.rooms.delete(code);
        removed++;
      }
    }
    for (const [bucket, entry] of this.limits) {
      if (entry.expiresAt < now) this.limits.delete(bucket);
    }
    return removed;
  }
}
