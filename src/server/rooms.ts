import "server-only";
import { PRESENCE_MS, ROOM_TTL_SECONDS, SHOW_EDITION } from "@/game/constants";
import { reduce } from "@/game/engine";
import { shownIds } from "@/game/playlist";
import { cryptoRng } from "@/game/rng";
import type { Action, ClientView, GameState } from "@/game/types";
import { buildView } from "@/game/view";
import { gameMeta, shelf, TRUST_ISSUES } from "@/games/registry";
import { RULES } from "@/games/rules.generated";
import {
  asRoom,
  buildRoomView,
  hubAsk,
  hubReduce,
  joinRoom as joinPeople,
  newRoom,
  playMove,
  settleShow,
  type AnyRules,
  type HubActor,
  type HubCtx,
  type HubResult,
  type Room,
} from "@/hub/room";
import { readShow } from "@/hub/show";
import type { HubAction, NightEntry, RoomView } from "@/hub/types";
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

/** One loaded room, with old rooms already wrapped (see asRoom). */
type Loaded = Omit<RoomRecord, "state"> & { room: Room };

async function load(store: RoomStore, code: string, touch?: { who: string; tokenHash: string }): Promise<Loaded | null> {
  const rec = await store.fetch(code, touch);
  return rec && { room: asRoom(rec.state), version: rec.version, presence: rec.presence, now: rec.now };
}

function actorFor(room: Room, token: string | null): HubActor | null {
  if (!token) return null;
  const hash = hashToken(token);
  if (sameHash(hash, room.hostHash)) return { kind: "host" };
  const player = room.players.find((p) => !p.gone && sameHash(hash, p.tokenHash));
  return player ? { kind: "player", id: player.id } : null;
}

async function rulesFor(room: Room): Promise<AnyRules | null> {
  return room.gameId && RULES[room.gameId] ? await RULES[room.gameId]() : null;
}

/** What one screen gets: the room, and the show if Trust Issues is on. */
export interface Screen {
  room: RoomView;
  view: ClientView | null;
}

async function screenFor(room: Room, actor: HubActor | null, at: { version: number; now: number; presence: Readonly<Record<string, number>> }): Promise<Screen> {
  return {
    room: buildRoomView(room, actor, await rulesFor(room), at),
    view: room.stage === "show" && room.show ? buildView(room.show, actor ?? { kind: "guest" }, at) : null,
  };
}

export async function limit(store: RoomStore, bucket: string, max: number, windowSeconds: number, what: string): Promise<void> {
  if (rateLimitsDisabled()) return;
  const allowed = await store.rateLimit(bucket, max, windowSeconds);
  if (!allowed) throw new ApiError(429, "rate_limited", `Too many ${what}. Give it a minute and try again.`);
}

/** Wrong room codes one address may try in ten minutes. There are 160,000 codes, and a handful of rooms. */
const WRONG_CODES = 40;

/**
 * Someone asked about a room they aren't in. Once an address has used up its
 * wrong codes, the right one gets the same answer as all the others, so that
 * codes can't be found by trying. People who are in a room never come here.
 */
async function stopGuessing(store: RoomStore, ip: string | undefined): Promise<void> {
  if (!ip || rateLimitsDisabled()) return;
  if (await store.rateSpent(`miss:${ipKey(ip)}`, WRONG_CODES)) throw new ApiError(429, "rate_limited", "Too many wrong room codes. Give it ten minutes and try again.");
}

/** Counts a wrong code. The same one twice counts once: a phone left open on last night's room isn't guessing. */
async function wrongCode(store: RoomStore, ip: string | undefined, code: string): Promise<void> {
  if (!ip || rateLimitsDisabled()) return;
  if (await store.rateLimit(`miss:${ipKey(ip)}:${code}`, 1, 600)) await limit(store, `miss:${ipKey(ip)}`, WRONG_CODES, 600, "wrong room codes");
  else await stopGuessing(store, ip);
}

/** The browser tests play the sample game on a production build, so they may ask for drafts. */
const onShelf = (id: string) => shelf(process.env.NODE_ENV !== "production" || process.env.TI_ALLOW_DRAFTS === "1").some((m) => m.id === id);

/* ------------------------------------------------------------------ */

export async function createRoom(
  ip: string,
  opts: {
    game?: string;
    house?: { id: string; name: string };
    /** For phones alone, without a TV. */
    pocket?: boolean;
    /** Who is opening it, if that is a phone that wants to play as well: it gets the first seat, and is in charge. */
    first?: { name: string; avatar?: number };
  } = {},
): Promise<{ code: string; hostToken: string; seat?: { id: string; token: string; name: string } }> {
  const store = getStore();
  await limit(store, `create:${ipKey(ip)}`, 12, 600, "new rooms");
  if (opts.game && !onShelf(opts.game)) throw new ApiError(400, "invalid", "That game isn't on the shelf.");
  const hostToken = newToken();
  const seatToken = newToken();
  const now = Date.now();
  for (let attempt = 0; attempt < 10; attempt++) {
    const code = newRoomCode();
    let seat: { id: string; token: string; name: string } | undefined;
    let room = newRoom(code, hashToken(hostToken), now, opts.house, opts.pocket);
    if (opts.first) {
      const joined = joinPeople(room, { ...opts.first, tokenHash: hashToken(seatToken) }, null, { now, rng, presence: {} });
      if (!joined.ok) throw new ApiError(400, joined.code, joined.message);
      room = joined.room;
      seat = { id: joined.playerId, token: seatToken, name: room.players.find((p) => p.id === joined.playerId)!.name };
    }
    if (opts.game) {
      const opened = hubReduce(room, { kind: "host" }, { do: "open", game: opts.game }, null, { now, rng, presence: {} });
      if (!opened.ok) throw new ApiError(400, opened.code, opened.message);
      room = opened.room;
    }
    if (await store.create(code, room, ROOM_TTL_SECONDS)) return { code, hostToken, ...(seat ? { seat } : {}) };
  }
  throw new ApiError(503, "busy", "Couldn't find a free room code. Please try again.");
}

/* ------------------------------------------------------------------ */
/* What has been played before                                         */
/* ------------------------------------------------------------------ */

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
async function remember(store: RoomStore, ids: readonly string[]): Promise<void> {
  if (!ids.length) return;
  try {
    // The database takes forty at a time.
    for (let i = 0; i < ids.length; i += 40) await store.markSeen(ids.slice(i, i + 40));
  } catch (err) {
    console.error("[seen] could not remember what was played:", err);
  }
}

function shownInShow(before: GameState, after: GameState): string[] {
  if (after.index === before.index && after.gameNo === before.gameNo) return [];
  return shownIds(after.playlist[after.index], after.round);
}

/** Every game but Trust Issues keeps its questions under its own name, so that ids can't clash. */
const seenKey = (game: string, id: string) => `${game}/${id}`.slice(0, 80);

function seenBy(game: string, all: Record<string, number>): Record<string, number> {
  const prefix = `${game}/`;
  return Object.fromEntries(Object.entries(all).flatMap(([id, at]) => (id.startsWith(prefix) ? [[id.slice(prefix.length), at]] : [])));
}

/* ------------------------------------------------------------------ */
/* Joining and looking                                                 */
/* ------------------------------------------------------------------ */

export async function joinRoom(
  code: string,
  name: string,
  ip: string,
  opts: { avatar?: number; profileId?: string; takeOver?: boolean; attempt?: string } = {},
): Promise<{ playerId: string; token: string; how: string; version: number } & Screen> {
  const store = getStore();
  await limit(store, `join:${ipKey(ip)}`, 60, 600, "join attempts");
  const token = newToken();
  const tokenHash = hashToken(token);

  for (let attempt = 0; attempt < MAX_SAVE_ATTEMPTS; attempt++) {
    const rec = await load(store, code);
    if (!rec) {
      await wrongCode(store, ip, code);
      throw new ApiError(404, "not_found", "No game with that code. Look at the four letters again.");
    }
    if (attempt === 0) await stopGuessing(store, ip);
    const res = joinPeople(rec.room, { name, tokenHash, ...opts }, await rulesFor(rec.room), { now: rec.now, rng, presence: rec.presence });
    if (!res.ok) throw new ApiError(res.code === "here" ? 409 : 400, res.code, res.message);
    if (await store.cas(code, rec.version, res.room, ROOM_TTL_SECONDS)) {
      await remember(store, res.seen);
      // Mark the new seat as present straight away, so the TV shows it connected.
      const fresh = await load(store, code, { who: res.playerId, tokenHash });
      const base = fresh ?? { ...rec, room: res.room, version: rec.version + 1 };
      return {
        playerId: res.playerId,
        token,
        how: res.how,
        version: base.version,
        ...(await screenFor(base.room, { kind: "player", id: res.playerId }, base)),
      };
    }
    await sleep(10 + Math.random() * 30 * (attempt + 1));
  }
  throw new ApiError(503, "busy", "The room is very busy. Please try again.");
}

/** What this screen may see right now. Also marks its seat as still here. */
export async function getScreen(code: string, who: string | null, token: string | null, ip?: string): Promise<Screen> {
  const store = getStore();
  const touch = who && token ? { who, tokenHash: hashToken(token) } : undefined;
  const rec = await load(store, code, touch);
  if (!rec) {
    await wrongCode(store, ip, code);
    throw new ApiError(404, "not_found", "This game has ended or the code is wrong.");
  }
  const actor = actorFor(rec.room, token);
  if (!actor) await stopGuessing(store, ip);
  return screenFor(rec.room, actor, rec);
}

/** Whose room this is and who is asking, for routes that hang off a room. Null if the token fits nobody in it. */
export async function whoIsIn(code: string, token: string | null, ip?: string): Promise<{ actor: HubActor; houseId: string | null; name: string; avatar: number; profileId: string | null } | null> {
  const store = getStore();
  const rec = await load(store, code);
  const actor = rec && actorFor(rec.room, token);
  if (!rec || !actor) {
    await wrongCode(store, ip, code);
    return null;
  }
  const member = actor.kind === "player" ? rec.room.players.find((p) => p.id === actor.id) : undefined;
  return { actor, houseId: rec.room.house?.id ?? null, name: member?.name ?? "", avatar: member?.avatar ?? 0, profileId: member?.profileId ?? null };
}

/** The house of a room and who from it is already here, for the join screen. Null if there is no such room. */
export async function houseOf(
  code: string,
  ip: string,
  attempt?: string,
): Promise<{ house: { id: string; name: string } | null; here: string[]; /** Who an earlier try with the same id already added to the house. */ added: string | null } | null> {
  const store = getStore();
  const rec = await load(store, code);
  if (!rec) {
    await wrongCode(store, ip, code);
    return null;
  }
  await stopGuessing(store, ip);
  const here = rec.room.players.filter((p) => !p.gone && p.profileId);
  return {
    house: rec.room.house ?? null,
    here: here.map((p) => p.profileId!),
    added: (attempt && here.find((p) => p.attempt === attempt)?.profileId) || null,
  };
}

/* ------------------------------------------------------------------ */
/* Changing a room                                                     */
/* ------------------------------------------------------------------ */

export interface Changed extends Screen {
  changed: boolean;
  version: number;
}

type Step = { ok: true; room: Room; changed: boolean; seen: readonly string[] } | { ok: false; code: string; message: string };

const STATUS: Record<string, number> = { forbidden: 403, stale: 409, not_now: 409 };

/**
 * Applies one change to a room.
 *
 * Read, run the rules, save with compare-and-swap; if another request saved
 * first, start over with the fresh state. Every request names the step it was
 * aimed at, so replaying it against a newer state is harmless: it either still
 * applies or is turned away as stale.
 */
async function change(
  code: string,
  token: string | null,
  ip: string | undefined,
  step: (room: Room, actor: HubActor, ctx: HubCtx) => Step | Promise<Step>,
): Promise<Changed> {
  const store = getStore();
  for (let attempt = 0; attempt < MAX_SAVE_ATTEMPTS; attempt++) {
    const rec = await load(store, code);
    const actor = rec && actorFor(rec.room, token);
    // A token that fits nobody counts as a wrong code, whether or not there is such a room.
    if (!actor) await wrongCode(store, ip, code);
    if (!rec) throw new ApiError(404, "not_found", "This game has ended or the code is wrong.");
    if (!actor) throw new ApiError(403, "forbidden", "You're not signed in to this room. Rejoin with the room code.");

    const res = await step(rec.room, actor, { now: rec.now, rng, presence: rec.presence });
    if (!res.ok) throw new ApiError(STATUS[res.code] ?? 400, res.code, res.message);
    if (!res.changed) return { ...(await screenFor(rec.room, actor, rec)), changed: false, version: rec.version };
    if (await store.cas(code, rec.version, res.room, ROOM_TTL_SECONDS)) {
      const version = rec.version + 1;
      await remember(store, res.seen);
      if (res.room.night.at(-1)?.no !== rec.room.night.at(-1)?.no || res.room.house?.id !== rec.room.house?.id) await keepResults(store, res.room);
      return { ...(await screenFor(res.room, actor, { ...rec, version })), changed: true, version };
    }
    await sleep(8 + Math.random() * 25 * (attempt + 1));
  }
  throw new ApiError(503, "busy", "The room is very busy. Please try again.");
}

/** An action in Trust Issues. */
export async function act(code: string, token: string | null, action: Action, ip?: string): Promise<Changed> {
  const library = getLibrary();
  const seen = action.type === "start" ? await playedBefore(getStore()) : undefined;
  return change(code, token, ip, (room, actor, ctx) => {
    if (room.stage !== "show" || !room.show) return { ok: false, code: "stale", message: "Trust Issues isn't on right now." };
    if (action.type === "start" && actor.kind === "host" && action.tv !== SHOW_EDITION) {
      return { ok: false, code: "old_screen", message: "The show has been updated. Reload this page, then start it again. Everybody keeps their seat." };
    }
    const before = room.show;
    const res = reduce(before, actor, action, {
      now: ctx.now,
      rng,
      library,
      seen,
      awake: (id) => ctx.now - (ctx.presence[id] ?? 0) <= PRESENCE_MS,
    });
    if (!res.ok) return res;
    if (!res.changed) return { ok: true, room, changed: false, seen: [] };
    const next: Room = { ...structuredClone({ ...room, show: null }), show: res.state };
    readShow(next, before);
    settleShow(next, ctx.now);
    return { ok: true, room: next, changed: true, seen: shownInShow(before, res.state) };
  });
}

/** Rules hand out ids of their own; the database wants them under the game's name. */
function named(res: HubResult): Step {
  return res.ok ? { ...res, seen: res.seen.map((id) => seenKey(res.room.gameId ?? "", id)) } : res;
}

/** Something asked of the hub itself: open a box, start, pause, vote, leave. */
export async function hubAct(code: string, token: string | null, action: HubAction, ip?: string, sent: { at?: number; tag?: string } = {}): Promise<Changed> {
  if (action.do === "open" && !onShelf(action.game)) throw new ApiError(400, "invalid", "That game isn't on the shelf.");
  const all = action.do === "start" || action.do === "again" ? await playedBefore(getStore()) : null;
  return change(code, token, ip, async (room, actor, ctx) => {
    const seen = all && room.gameId ? seenBy(room.gameId, all) : undefined;
    return named(hubAsk(room, actor, action, sent, await rulesFor(room), { ...ctx, seen }));
  });
}

/** One move in the game that is on. */
export async function moveAct(code: string, token: string | null, sent: { step: string; move: unknown; tag?: string }, ip?: string): Promise<Changed> {
  return change(code, token, ip, async (room, actor, ctx) => {
    if (actor.kind !== "player") return { ok: false, code: "forbidden", message: "Only players make moves." };
    return named(playMove(room, actor.id, sent, await rulesFor(room), ctx));
  });
}

/** The TV signed in (or out) while the room was open. */
export async function moveHouse(code: string, token: string | null, house: { id: string; name: string } | null, ip?: string): Promise<Changed> {
  return change(code, token, ip, (room, actor) => {
    if (actor.kind !== "host") return { ok: false, code: "forbidden", message: "Do that on the TV." };
    if ((room.house?.id ?? null) === (house?.id ?? null)) return { ok: true, room, changed: false, seen: [] };
    const next = structuredClone(room);
    // Games played before anybody signed in come along. Another house's don't.
    if (room.house) next.booked = room.night.at(-1)?.no ?? 0;
    if (house) next.house = house;
    else delete next.house;
    // People belong to the house they were kept in.
    for (const p of next.players) delete p.profileId;
    return { ok: true, room: next, changed: true, seen: [] };
  });
}

/** Ties a seat to somebody in the house, so that their wins count from now on, tonight's earlier ones included. */
export async function keepMember(code: string, token: string | null, profileId: string): Promise<Changed & { claim: { night: string; name: string } }> {
  let claim = { night: "", name: "" };
  const res = await change(code, token, undefined, (room, actor) => {
    const next = structuredClone(room);
    const me = actor.kind === "player" ? next.players.find((p) => p.id === actor.id) : undefined;
    if (!me || !room.house) return { ok: false, code: "invalid", message: "There's no house signed in on the TV." };
    me.profileId = profileId;
    claim = { night: nightKey(room), name: me.name };
    return { ok: true, room: next, changed: true, seen: [] };
  });
  return { ...res, claim };
}

const nightKey = (room: Pick<Room, "code" | "createdAt">) => `${room.code}-${room.createdAt}`;

/**
 * Writes tonight's games into the house's records: all of them, every time one
 * ends. The store ignores the ones it has, so a save that failed is made up for.
 */
async function keepResults(store: RoomStore, room: Room): Promise<void> {
  const house = room.house;
  if (!house) return;
  const entries: NightEntry[] = room.night.filter((n) => n.no > (room.booked ?? 0) && n.places.some((p) => p.crowns > 0));
  const save = (entry: NightEntry) =>
    store.saveResult(house.id, {
      night: nightKey(room),
      no: entry.no,
      gameId: entry.gameId,
      at: entry.at,
      headline: entry.headline,
      places: entry.places.map((p) => ({
        profileId: room.players.find((m) => m.id === p.id)?.profileId ?? null,
        name: p.name,
        place: p.place,
        score: p.score ?? null,
        crowns: p.crowns,
      })),
    });
  const saved = await Promise.allSettled(entries.map((entry) => save(entry).catch(() => save(entry))));
  for (const res of saved) if (res.status === "rejected") console.error("[results] could not write down who won:", res.reason);
}

/** Makes sure everything up to now is written down, before it is given to somebody. */
export async function saveNight(code: string): Promise<void> {
  const store = getStore();
  const rec = await load(store, code);
  if (rec) await keepResults(store, rec.room);
}

export async function cleanup(): Promise<number> {
  return getStore().cleanup();
}

export { gameMeta, TRUST_ISSUES };
