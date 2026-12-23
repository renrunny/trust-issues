import "server-only";
import { PRESENCE_MS, ROOM_TTL_SECONDS } from "@/game/constants";
import { joinRoom as joinGame, newGame, reduce } from "@/game/engine";
import { shownIds } from "@/game/playlist";
import { cryptoRng } from "@/game/rng";
import type { Action, Actor, ClientView, GameState } from "@/game/types";
import { buildView, type Viewer } from "@/game/view";
import { getLibrary } from "./content";
import { rateLimitsDisabled } from "./env";
import { getStore } from "./store";
import type { RoomRecord, RoomStore } from "./store/types";
import { hashToken, ipKey, newRoomCode, newToken, sameHash } from "./tokens";

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

const rng = cryptoRng();
const MAX_SAVE_ATTEMPTS = 12;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function viewerFor(state: GameState, token: string | null): { viewer: Viewer; actor: Actor | null } {
  if (!token) return { viewer: { kind: "guest" }, actor: null };
  const hash = hashToken(token);
  if (sameHash(hash, state.hostHash)) return { viewer: { kind: "host" }, actor: { kind: "host" } };
  const player = state.players.find((p) => !p.gone && sameHash(hash, p.tokenHash));
  if (player) return { viewer: { kind: "player", id: player.id }, actor: { kind: "player", id: player.id } };
  return { viewer: { kind: "guest" }, actor: null };
}

function toView(rec: Pick<RoomRecord, "presence" | "now">, state: GameState, version: number, viewer: Viewer): ClientView {
  return buildView(state, viewer, { version, now: rec.now, presence: rec.presence });
}

async function limit(store: RoomStore, bucket: string, max: number, windowSeconds: number, what: string): Promise<void> {
  if (rateLimitsDisabled()) return;
  const allowed = await store.rateLimit(bucket, max, windowSeconds);
  if (!allowed) throw new ApiError(429, "rate_limited", `Too many ${what}. Give it a minute and try again.`);
}

/* ------------------------------------------------------------------ */

export async function createRoom(ip: string): Promise<{ code: string; hostToken: string }> {
  const store = getStore();
  await limit(store, `create:${ipKey(ip)}`, 12, 600, "new rooms");
  const hostToken = newToken();
  for (let attempt = 0; attempt < 10; attempt++) {
    const code = newRoomCode();
    const created = await store.create(code, newGame(code, hashToken(hostToken), Date.now()), ROOM_TTL_SECONDS);
    if (created) return { code, hostToken };
  }
  throw new ApiError(503, "busy", "Couldn't find a free room code. Please try again.");
}

/**
 * What has been played before, in any room and on any TV. If it can't be read
 * the show goes on; it just might bring a question back early.
 */
async function playedBefore(store: RoomStore): Promise<Record<string, number>> {
  try {
    return await store.seen();
  } catch (err) {
    console.error("[seen] could not read what has been played:", err);
    return {};
  }
}

/** Remembers a question as it goes up, and not before: a show that stops early hasn't used up the rest. */
async function rememberShown(store: RoomStore, before: GameState, after: GameState): Promise<void> {
  if (after.index === before.index && after.gameNo === before.gameNo) return;
  const ids = shownIds(after.playlist[after.index], after.round);
  if (!ids.length) return;
  try {
    await store.markSeen(ids);
  } catch (err) {
    console.error("[seen] could not remember what was played:", err);
  }
}

export async function joinRoom(
  code: string,
  name: string,
  ip: string,
  avatar?: number,
): Promise<{ playerId: string; token: string; how: string; view: ClientView; version: number }> {
  const store = getStore();
  await limit(store, `join:${ipKey(ip)}`, 60, 600, "join attempts");
  const token = newToken();
  const tokenHash = hashToken(token);

  for (let attempt = 0; attempt < MAX_SAVE_ATTEMPTS; attempt++) {
    const rec = await store.fetch(code);
    if (!rec) {
      // Wrong codes are counted separately, so guessing codes gets shut down quickly.
      await limit(store, `miss:${ipKey(ip)}`, 20, 600, "wrong room codes");
      throw new ApiError(404, "not_found", "No game with that code. Check the TV and try again.");
    }
    const res = joinGame(rec.state, { name, tokenHash, now: rec.now, presence: rec.presence, avatar });
    if (!res.ok) throw new ApiError(400, res.code, res.message);
    if (await store.cas(code, rec.version, res.state, ROOM_TTL_SECONDS)) {
      // Mark the new seat as present straight away, so the TV shows it connected.
      const fresh = await store.fetch(code, { who: res.playerId, tokenHash });
      const base = fresh ?? { ...rec, state: res.state, version: rec.version + 1 };
      return {
        playerId: res.playerId,
        token,
        how: res.how,
        version: base.version,
        view: toView(base, base.state, base.version, { kind: "player", id: res.playerId }),
      };
    }
    await sleep(10 + Math.random() * 30 * (attempt + 1));
  }
  throw new ApiError(503, "busy", "The room is very busy. Please try again.");
}

export async function getView(code: string, who: string | null, token: string | null, ip?: string): Promise<ClientView> {
  const store = getStore();
  const touch = who && token ? { who, tokenHash: hashToken(token) } : undefined;
  const rec = await store.fetch(code, touch);
  if (!rec) {
    // Looking up codes that don't exist is counted, the same as failed joins,
    // so nobody can go fishing for other people's rooms.
    if (ip) await limit(store, `miss:${ipKey(ip)}`, 20, 600, "wrong room codes");
    throw new ApiError(404, "not_found", "This game has ended or the code is wrong.");
  }
  const { viewer } = viewerFor(rec.state, token);
  return toView(rec, rec.state, rec.version, viewer);
}

/**
 * Applies one action to a room.
 *
 * Read, run the rules, save with compare-and-swap; if another request saved
 * first, start over with the fresh state. Every action names the step it was
 * aimed at, so replaying it against a newer state is harmless: it either still
 * applies or is turned away as stale.
 */
export async function act(
  code: string,
  token: string | null,
  action: Action,
): Promise<{ view: ClientView; changed: boolean; version: number }> {
  const store = getStore();
  const library = getLibrary();
  const seen = action.type === "start" ? await playedBefore(store) : undefined;
  for (let attempt = 0; attempt < MAX_SAVE_ATTEMPTS; attempt++) {
    const rec = await store.fetch(code);
    if (!rec) throw new ApiError(404, "not_found", "This game has ended or the code is wrong.");
    const { viewer, actor } = viewerFor(rec.state, token);
    if (!actor) throw new ApiError(403, "forbidden", "You're not signed in to this room. Rejoin with the room code.");

    const res = reduce(rec.state, actor, action, {
      now: rec.now,
      rng,
      library,
      seen,
      awake: (id) => rec.now - (rec.presence[id] ?? 0) <= PRESENCE_MS,
    });
    if (!res.ok) {
      const status = res.code === "forbidden" ? 403 : res.code === "stale" || res.code === "not_now" ? 409 : 400;
      throw new ApiError(status, res.code, res.message);
    }
    if (!res.changed) {
      return { view: toView(rec, rec.state, rec.version, viewer), changed: false, version: rec.version };
    }
    if (await store.cas(code, rec.version, res.state, ROOM_TTL_SECONDS)) {
      const version = rec.version + 1;
      await rememberShown(store, rec.state, res.state);
      return { view: toView(rec, res.state, version, viewer), changed: true, version };
    }
    await sleep(8 + Math.random() * 25 * (attempt + 1));
  }
  throw new ApiError(503, "busy", "The room is very busy. Please try again.");
}

export async function cleanup(): Promise<number> {
  return getStore().cleanup();
}
