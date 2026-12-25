import type { HouseRecords, HouseRow, ProfileRow, ResultRow, RoomRecord, RoomStore, SavedRoom, SessionRow } from "./types";

interface Row {
  state: SavedRoom;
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
  private houses = new Map<string, HouseRow>();
  private sessions = new Map<string, SessionRow & { expiresAt: number }>();
  private profiles = new Map<string, ProfileRow[]>();
  private results = new Map<string, ResultRow[]>();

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

  async create(code: string, state: SavedRoom, ttlSeconds: number): Promise<boolean> {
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

  async cas(code: string, version: number, state: SavedRoom, ttlSeconds: number): Promise<boolean> {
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

  async rateSpent(bucket: string, max: number): Promise<boolean> {
    const entry = this.limits.get(bucket);
    return !!entry && entry.expiresAt >= this.clock() && entry.hits >= max;
  }

  async hasHouses(): Promise<boolean> {
    return true;
  }

  async seen(): Promise<Record<string, number>> {
    return Object.fromEntries(this.played);
  }

  async markSeen(ids: readonly string[]): Promise<void> {
    for (const id of ids) this.played.set(id, this.clock());
  }

  async createHouse(house: HouseRow): Promise<boolean> {
    if ([...this.houses.values()].some((h) => h.key === house.key)) return false;
    this.houses.set(house.id, { ...house });
    return true;
  }

  async findHouse(by: { key: string } | { id: string }): Promise<HouseRow | null> {
    if ("id" in by) return this.houses.get(by.id) ?? null;
    return [...this.houses.values()].find((h) => h.key === by.key) ?? null;
  }

  async changeSecret(houseId: string, secret: string, keepTokenHash: string): Promise<void> {
    const house = this.houses.get(houseId);
    if (house) this.houses.set(houseId, { ...house, secret });
    for (const [hash, s] of this.sessions) if (s.houseId === houseId && hash !== keepTokenHash) this.sessions.delete(hash);
  }

  async dropHouse(houseId: string): Promise<void> {
    this.houses.delete(houseId);
    this.profiles.delete(houseId);
    this.results.delete(houseId);
    for (const [hash, s] of this.sessions) if (s.houseId === houseId) this.sessions.delete(hash);
  }

  async saveSession(tokenHash: string, session: SessionRow, ttlSeconds: number): Promise<void> {
    this.sessions.set(tokenHash, { ...session, expiresAt: this.clock() + ttlSeconds * 1000 });
  }

  async findSession(tokenHash: string): Promise<SessionRow | null> {
    const s = this.sessions.get(tokenHash);
    if (!s || s.expiresAt <= this.clock()) return null;
    return { houseId: s.houseId, profileId: s.profileId };
  }

  async dropSession(tokenHash: string): Promise<void> {
    this.sessions.delete(tokenHash);
  }

  async listProfiles(houseId: string): Promise<ProfileRow[]> {
    return structuredClone(this.profiles.get(houseId) ?? []);
  }

  async saveProfile(houseId: string, profile: ProfileRow): Promise<void> {
    const list = this.profiles.get(houseId) ?? [];
    const at = list.findIndex((p) => p.id === profile.id);
    if (at < 0) list.push({ ...profile });
    else list[at] = { ...profile };
    this.profiles.set(houseId, list);
  }

  async removeProfile(houseId: string, profileId: string): Promise<void> {
    const list = this.profiles.get(houseId) ?? [];
    const gone = list.find((p) => p.id === profileId);
    if (!gone) return;
    this.profiles.set(houseId, list.filter((p) => p !== gone));
    for (const [hash, s] of this.sessions) if (s.profileId === profileId) this.sessions.delete(hash);
    for (const r of this.results.get(houseId) ?? []) {
      const theirs = r.places.filter((p) => p.profileId === profileId);
      if (theirs.length && r.headline.includes(gone.name)) r.headline = "A game with somebody who has left";
      for (const p of theirs) Object.assign(p, { profileId: null, name: "Somebody" });
    }
  }

  async saveResult(houseId: string, result: ResultRow): Promise<void> {
    const list = this.results.get(houseId) ?? [];
    if (list.some((r) => r.night === result.night && r.no === result.no)) return;
    const people = this.profiles.get(houseId) ?? [];
    list.push({ ...structuredClone(result), places: result.places.map((p) => ({ ...p, profileId: people.some((x) => x.id === p.profileId) ? p.profileId : null })) });
    this.results.set(houseId, list);
  }

  async claimResults(houseId: string, night: string, name: string, profileId: string): Promise<void> {
    for (const r of this.results.get(houseId) ?? []) {
      if (r.night !== night) continue;
      for (const p of r.places) if (p.profileId === null && p.name === name) p.profileId = profileId;
    }
  }

  async records(houseId: string): Promise<HouseRecords> {
    const list = this.results.get(houseId) ?? [];
    const totals = new Map<string, HouseRecords["totals"][number]>();
    for (const r of list) {
      for (const p of r.places) {
        if (!p.profileId) continue;
        const key = `${p.profileId}/${r.gameId}`;
        const t = totals.get(key) ?? { profileId: p.profileId, gameId: r.gameId, played: 0, wins: 0, crowns: 0, best: null, low: null };
        t.played++;
        if (p.place === 1) t.wins++;
        t.crowns += p.crowns;
        if (p.score !== null) {
          t.best = Math.max(t.best ?? p.score, p.score);
          t.low = Math.min(t.low ?? p.score, p.score);
        }
        totals.set(key, t);
      }
    }
    const recent = [...list].sort((a, b) => b.at - a.at).slice(0, 20);
    return {
      totals: [...totals.values()],
      recent: recent.map((r) => ({ gameId: r.gameId, at: r.at, headline: r.headline, winners: r.places.filter((p) => p.place === 1).map((p) => p.name) })),
    };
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
