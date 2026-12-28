/**
 * The room: the people in it, the shelf, the box that is open, the game that
 * is on, and what happened earlier tonight.
 *
 * Pure functions over one JSON document, like everything below them. The
 * service in src/server/rooms.ts loads the document, calls one of these and
 * saves the result with a compare-and-swap.
 *
 * Two fields are read by the database itself (ti_room_fetch checks tokens
 * there): `hostHash`, and `players[].id` with `players[].tokenHash`. They must
 * stay at the top level under these names.
 */

import { memberOf } from "@/components/cast/Character";
import { AVATAR_COUNT, NAME_MAX, PRESENCE_MS, RECLAIM_MS } from "@/game/constants";
import { shuffle, type Rng } from "@/game/rng";
import { cleanName, normalize } from "@/game/text";
import type { GameState, HowtoKey } from "@/game/types";
import { fullOptions, gameMeta, TRUST_ISSUES, validOption } from "@/games/registry";
import type { GameMeta, GameRules, Options, PlayerId, Results } from "./contract";
import { metaFor, playable } from "./facts";
import { addToShow, closeShow, inLine, leaveShow, openShow, seatShow, showResults } from "./show";
import {
  carryOnAt,
  extendTable,
  joinTable,
  leaveTable,
  moveAt,
  pauseTable,
  resumeAt,
  returnTable,
  skipAt,
  startTable,
  tickAt,
  viewTable,
  type TableCtx,
  type TableState,
} from "./table";
import { hasTag, withTag, type Tags } from "./tags";
import type { BoxSeat, BoxView, HubAction, NightEntry, Pace, RoomView, Stage } from "./types";

/* ------------------------------------------------------------------ */
/* The document                                                        */
/* ------------------------------------------------------------------ */

export interface Member {
  id: PlayerId;
  name: string;
  avatar: number;
  /** SHA-256 of the phone's secret token. The token itself is never stored. */
  tokenHash: string;
  joinedAt: number;
  /** Left or was removed. Kept so that results still have a name. */
  gone: boolean;
  /** In charge from their phone. */
  lead: boolean;
  /** Their entry in the signed-in house, so that wins are kept. */
  profileId?: string;
  crowns: number;
  wins: number;
  wants?: string | null;
  sitOut?: boolean;
  /** What their phone called its last try to join. Never sent to anybody. */
  attempt?: string;
  /** Games in a row they had to watch for lack of a seat. They are first in line for the next one. */
  missed: number;
  /** Games they have played tonight. Settles who watches when it is nobody's turn in particular. */
  games: number;
  /** Trust Issues: whether they want its how-tos, and which ones they have had. Their phone remembers. */
  howto?: boolean;
  knows?: HowtoKey[];
}

export interface Room {
  schema: 2;
  code: string;
  createdAt: number;
  /** SHA-256 of the host token. */
  hostHash: string;
  /** No TV: opened on a phone, and played on phones alone. Set when the room is made, for good. */
  pocket?: true;
  players: Member[];
  nextPlayerNo: number;
  house?: { id: string; name: string };
  stage: Stage;
  gameId: string | null;
  moment: number;
  pace: Pace;
  /** The host's choices for each game, remembered for the night. */
  options: Record<string, Options>;
  /** Seat order for the next game, computer players included. Anyone not listed comes after. */
  order: PlayerId[];
  /** Without a TV: who sits where, from left to right, as somebody last tapped it in. For the whole night. */
  row?: PlayerId[];
  /** Without a TV: the seats of the box that is open were shuffled, so `order` holds and not the row. */
  mixed?: true;
  /** How many computer players the host asked for, or null for the game's own default. */
  bots: number | null;
  /** Games started tonight. */
  gameNo: number;
  table: TableState | null;
  /** Trust Issues keeps its own state, with its own copy of who is playing. */
  show: GameState | null;
  /** Shows already written down, by their own number. */
  showLogged: number;
  night: NightEntry[];
  /** Tags of the last requests from each screen that changed something. */
  asked?: Tags;
  /** Games up to this number belong to a house the TV has since left. */
  booked?: number;
}

/** People in one room, watchers included. */
export const MAX_PEOPLE = 40;
/** Someone whose phone has been away this long isn't dealt in. */
const AWAY_MS = 3 * 60_000;
const EXTEND_SECONDS = 15;
const RELAXED = 1.5;
const NIGHT_LIMIT = 40;

export interface HubCtx {
  now: number;
  rng: Rng;
  presence: Readonly<Record<string, number>>;
  /** When this game's content was last played, by the game's own ids. Needed for start and again. */
  seen?: Readonly<Record<string, number>>;
}

/* eslint-disable-next-line @typescript-eslint/no-explicit-any */
export type AnyRules = GameRules<any, any, any>;

export type HubActor = { kind: "host" } | { kind: "player"; id: PlayerId };

export type HubResult =
  | { ok: true; room: Room; changed: boolean; seen: string[] }
  | { ok: false; code: "forbidden" | "invalid" | "stale" | "not_now" | "need_players"; message: string };

export function newRoom(code: string, hostHash: string, now: number, house?: { id: string; name: string }, pocket = false): Room {
  return {
    schema: 2,
    code,
    createdAt: now,
    hostHash,
    ...(pocket ? { pocket: true as const } : {}),
    players: [],
    nextPlayerNo: 1,
    ...(house ? { house } : {}),
    stage: "shelf",
    gameId: null,
    moment: 1,
    pace: "normal",
    options: {},
    order: [],
    bots: null,
    gameNo: 0,
    table: null,
    show: null,
    showLogged: 0,
    night: [],
  };
}

/** Rooms saved before there was a hub are one Trust Issues show. Wraps them; leaves the rest alone. */
export function asRoom(saved: Room | GameState): Room {
  if (saved.schema === 2) return saved;
  const show = saved;
  const room = newRoom(show.code, show.hostHash, show.createdAt);
  // Whoever has the show's remote runs the room, or else whoever came first.
  const lead = (show.players.find((p) => !p.gone && p.remote) ?? show.players.find((p) => !p.gone))?.id;
  return {
    ...room,
    players: show.players.map((p) => ({
      id: p.id,
      name: p.name,
      avatar: p.avatar,
      tokenHash: p.tokenHash,
      joinedAt: p.joinedAt,
      gone: p.gone,
      lead: p.id === lead,
      crowns: 0,
      wins: 0,
      missed: 0,
      games: 0,
    })),
    nextPlayerNo: show.nextPlayerNo,
    stage: "show",
    gameId: TRUST_ISSUES,
    pace: show.settings.pace,
    show,
    showLogged: show.gameNo - 1,
  };
}

/* ------------------------------------------------------------------ */
/* Small helpers                                                       */
/* ------------------------------------------------------------------ */

export const present = (room: Room): Member[] => room.players.filter((p) => !p.gone);

/** The box that is open or the game that is on, with the numbers it has in this room. */
function metaOf(room: Room): GameMeta | null {
  const meta = gameMeta(room.gameId);
  return meta && metaFor(meta, !!room.pocket);
}

const fail = (code: "forbidden" | "invalid" | "stale" | "not_now" | "need_players", message: string): HubResult => ({ ok: false, code, message });
const same = (room: Room): HubResult => ({ ok: true, room, changed: false, seen: [] });
const done = (room: Room, seen: string[] = []): HubResult => ({ ok: true, room, changed: true, seen });

function tableCtx(room: Room, ctx: HubCtx): TableCtx {
  return {
    now: ctx.now,
    rng: ctx.rng,
    people: room.players,
    presence: ctx.presence,
    pace: room.pace === "relaxed" ? RELAXED : 1,
    seen: ctx.seen,
  };
}

const sameKey = (name: string) => normalize(name) || name.toLowerCase();

/** Who goes as which character: the people here, and the computer players of the game that is on. */
function worn(room: Room): { id: PlayerId; avatar: number }[] {
  const bots = room.stage === "table" && room.table && !room.table.results ? room.table.seats : [];
  return [...present(room).map(({ id, avatar }) => ({ id, avatar })), ...bots.flatMap(({ id, bot }) => (bot ? [{ id, avatar: bot.avatar }] : []))];
}

function freeAvatar(room: Room, wanted: number | undefined, seed: number): number {
  const taken = new Set(worn(room).map((w) => w.avatar));
  if (wanted !== undefined && Number.isInteger(wanted) && wanted >= 0 && wanted < AVATAR_COUNT && !taken.has(wanted)) return wanted;
  for (let i = 0; i < AVATAR_COUNT; i++) {
    const at = (seed + i) % AVATAR_COUNT;
    if (!taken.has(at)) return at;
  }
  return seed % AVATAR_COUNT;
}

/** Somebody must always be able to run things from a phone. */
function keepLead(room: Room): void {
  const here = present(room);
  if (here.length && !here.some((p) => p.lead)) here[0].lead = true;
}

/**
 * What somebody who arrives, or is dealt back in, counts as having played. With
 * nothing to their name they would keep their seat until they had caught up,
 * while everybody else took turns to watch.
 */
function fewestGames(room: Room, except?: PlayerId): number {
  const others = present(room).filter((p) => !p.sitOut && p.id !== except);
  return others.length ? Math.min(...others.map((p) => p.games)) : 0;
}

/* ------------------------------------------------------------------ */
/* Joining                                                             */
/* ------------------------------------------------------------------ */

export type JoinOutcome =
  | { ok: true; room: Room; playerId: PlayerId; how: "joined" | "reclaimed" | "audience"; /** Questions that came up because of it. */ seen: string[] }
  | { ok: false; code: "invalid" | "full" | "here"; message: string };

/**
 * Adds somebody, or gives them their old seat back.
 *
 * - The same person of the house: their seat, whichever phone they hold now.
 *   If their other phone is awake they are asked first (`takeOver`).
 * - The same name as somebody whose phone has gone quiet: that seat.
 * - The same try again, because the answer to the first got lost: that seat.
 * - The same name as somebody who is still here: a number is added ("Sam 2").
 */
export function joinRoom(
  prev: Room,
  args: { name: string; tokenHash: string; avatar?: number; profileId?: string; takeOver?: boolean; attempt?: string },
  rules: AnyRules | null,
  ctx: HubCtx,
): JoinOutcome {
  const room = structuredClone(prev);
  const name = cleanName(args.name);
  if (!name) return { ok: false, code: "invalid", message: "Please enter a name." };

  const again = args.attempt ? present(room).find((p) => p.attempt === args.attempt) : undefined;
  if (again) {
    again.tokenHash = args.tokenHash;
    return { ok: true, room, playerId: again.id, how: seatedInShow(room, again.id, "joined"), seen: [] };
  }

  const awake = (p: Member, ms: number) => ctx.now - (ctx.presence[p.id] ?? 0) <= ms;
  const mine = args.profileId ? present(room).find((p) => p.profileId === args.profileId) : undefined;
  if (mine && awake(mine, PRESENCE_MS) && !args.takeOver) {
    return { ok: false, code: "here", message: `${mine.name} is already here on another phone. Is that you?` };
  }
  const key = sameKey(name);
  const namesake = present(room).find((p) => sameKey(p.name) === key);
  // A name in the house belongs to that person, so a guest can't take over their seat by typing it.
  const old = mine ?? (namesake && !awake(namesake, RECLAIM_MS) && (!namesake.profileId || namesake.profileId === args.profileId) ? namesake : undefined);
  if (old) {
    old.tokenHash = args.tokenHash;
    old.attempt = args.attempt;
    if (args.profileId) old.profileId = args.profileId;
    return { ok: true, room, playerId: old.id, how: seatedInShow(room, old.id), seen: [] };
  }

  if (present(room).length >= MAX_PEOPLE) return { ok: false, code: "full", message: `This room is full: ${MAX_PEOPLE} people is the most it holds.` };

  let given = name;
  if (namesake) {
    const taken = new Set(present(room).map((p) => p.name.toLowerCase()));
    for (let n = 2; n < 50; n++) {
      const suffix = ` ${n}`;
      const candidate = Array.from(name).slice(0, NAME_MAX - suffix.length).join("").trim() + suffix;
      if (!taken.has(candidate.toLowerCase())) {
        given = candidate;
        break;
      }
    }
  }

  // Somebody who left and came back keeps what they had won tonight.
  const past = room.players.filter((p) => p.gone && (args.profileId ? p.profileId === args.profileId : !p.profileId && sameKey(p.name) === key));
  const before = past.at(-1);
  // Their chair is still there while the game is on: they get it back, cards and all.
  if (before && rules && room.stage === "table" && room.table && !room.table.results && room.table.seats.some((s) => s.id === before.id && s.gone)) {
    before.gone = false;
    before.tokenHash = args.tokenHash;
    before.attempt = args.attempt;
    before.name = given;
    if (worn(room).some((w) => w.id !== before.id && w.avatar === before.avatar)) before.avatar = freeAvatar(room, args.avatar, room.nextPlayerNo * 7);
    const { table, effects } = returnTable(room.table, rules, before.id, tableCtx(room, ctx));
    room.table = table;
    settleTable(room, ctx);
    keepLead(room);
    return { ok: true, room, playerId: before.id, how: "reclaimed", seen: effects.seen };
  }
  const member: Member = {
    id: `p${room.nextPlayerNo++}`,
    name: given,
    avatar: freeAvatar(room, args.avatar, Math.floor(room.createdAt / 1000) + room.nextPlayerNo * 7),
    tokenHash: args.tokenHash,
    ...(args.attempt ? { attempt: args.attempt } : {}),
    joinedAt: ctx.now,
    gone: false,
    lead: false,
    ...(args.profileId ? { profileId: args.profileId } : {}),
    crowns: past.reduce((n, p) => n + p.crowns, 0),
    wins: past.reduce((n, p) => n + p.wins, 0),
    missed: before?.missed ?? 0,
    games: Math.max(before?.games ?? 0, fewestGames(room)),
    ...(before?.howto !== undefined ? { howto: before.howto } : {}),
    ...(before?.knows ? { knows: before.knows } : {}),
  };
  for (const p of past) {
    p.crowns = 0;
    p.wins = 0;
  }
  room.players.push(member);
  keepLead(room);

  if (room.stage === "show" && room.show) {
    addToShow(room.show, member, ctx.now);
    seatShow(room);
    return { ok: true, room, playerId: member.id, how: seatedInShow(room, member.id, "joined"), seen: [] };
  }
  const meta = metaOf(room);
  let seen: string[] = [];
  if (room.stage === "table" && room.table && rules && meta?.lateJoin && !room.table.results && room.table.seats.length < meta.players.max) {
    const { table, effects } = joinTable(room.table, rules, member.id, tableCtx(room, ctx));
    room.table = table;
    settleTable(room, ctx);
    seen = effects.seen;
  }
  // Came in the middle of a game without them: they are in line like everybody who had to watch it.
  else if (room.stage === "table" && !room.table?.results) member.missed++;
  return { ok: true, room, playerId: member.id, how: "joined", seen };
}

function seatedInShow(room: Room, id: PlayerId, otherwise: "joined" | "reclaimed" = "reclaimed"): "joined" | "reclaimed" | "audience" {
  if (otherwise === "reclaimed") return "reclaimed";
  const p = room.stage === "show" ? room.show?.players.find((x) => x.id === id) : undefined;
  return p?.role === "audience" ? "audience" : otherwise;
}

/* ------------------------------------------------------------------ */
/* Who sits where                                                      */
/* ------------------------------------------------------------------ */

/** Without a TV: everybody from left to right. Whoever came after it was tapped in sits at the right end. */
function rowOf(room: Room): PlayerId[] {
  const here = present(room).map((p) => p.id);
  const row = (room.row ?? []).filter((id) => here.includes(id));
  return [...row, ...here.filter((id) => !row.includes(id))];
}

function plan(room: Room, meta: GameMeta, ctx: Pick<HubCtx, "now" | "presence">): { seats: TableState["seats"]; watching: PlayerId[]; bots: BoxView["bots"]; people: number } {
  const { max, fillTo } = meta.players;
  const willing = present(room).filter((p) => !p.sitOut && ctx.now - Math.max(ctx.presence[p.id] ?? 0, p.joinedAt) <= AWAY_MS);
  // Whoever watched the last game sits down first, then whoever has played least.
  const people = [...willing].sort(inLine).slice(0, max);
  const range = fillTo ? { min: Math.max(0, fillTo - people.length), max: Math.max(0, max - people.length) } : null;
  const bots = range ? { ...range, count: Math.min(range.max, Math.max(range.min, room.bots ?? range.min)) } : null;

  const used = new Set(present(room).map((p) => p.avatar));
  const cast: number[] = [];
  const start = (Math.floor(room.createdAt / 1000) + room.gameNo * 5) % AVATAR_COUNT;
  for (let i = 0; i < AVATAR_COUNT && cast.length < (bots?.count ?? 0); i++) {
    const at = (start + i * 7) % AVATAR_COUNT;
    if (!used.has(at)) cast.push(at);
  }
  const all: TableState["seats"] = [
    ...people.sort((a, b) => a.joinedAt - b.joinedAt).map((p) => ({ id: p.id })),
    ...cast.map((avatar, i) => ({ id: `b${i + 1}`, bot: { name: memberOf(avatar).name, avatar } })),
  ];
  // Everyone keeps their chair, and whoever is new takes the place of whoever has gone. So partners stay partners.
  const known = new Map(all.map((s) => [s.id, s]));
  // On phones alone they sit at the table as they sit at the bar, and nobody inherits a chair.
  const order = room.pocket && !room.mixed ? rowOf(room) : room.order;
  const fresh = all.filter((s) => !order.includes(s.id));
  const seats = [...order.map((id) => known.get(id) ?? (room.pocket ? undefined : fresh.shift())), ...fresh].filter((s) => s !== undefined);
  return { seats, bots, people: people.length, watching: present(room).filter((p) => !people.includes(p)).map((p) => p.id) };
}

function needs(meta: GameMeta, people: number): string | null {
  const { min } = meta.players;
  if (people >= min) return null;
  const more = min - people;
  return people === 0 ? "Waiting for the first phone to join." : `${more} more ${more === 1 ? "player" : "players"} needed.`;
}

function optionsFor(room: Room, meta: GameMeta): Options {
  return fullOptions(meta, room.options[meta.id]);
}

/* ------------------------------------------------------------------ */
/* Results                                                             */
/* ------------------------------------------------------------------ */

/**
 * Crowns make very different games add up: 3 for winning, 2 for second, 1 for
 * having played. The last of several places always gets 1, so losing a game
 * for two is not the same as coming second out of six.
 */
export function crownsFor(place: number, places: readonly number[]): number {
  if (place === 1) return 3;
  const last = Math.max(...places);
  return place === last ? 1 : places.filter((p) => p < place).length > 0 && new Set(places.filter((p) => p < place)).size === 1 ? 2 : 1;
}

/** `played`: somebody did something. A game that was only skipped through to its end is worth nothing. */
function writeDown(room: Room, gameId: string, results: Results, now: number, played: boolean): void {
  const { together } = results;
  // On your own there is nobody to come first of. It's worth the crown for having played, unless the game says you beat it.
  const alone = results.places.length === 1;
  // Lost together, or alone: nobody is first, not even in the house's records.
  const all = results.places.map((p) => (together ? (together === "won" ? 1 : 2) : alone ? 2 : p.place));
  const places = results.places
    .map((p, i) => ({ ...p, place: all[i] }))
    .flatMap((p) => {
      const m = room.players.find((x) => x.id === p.id);
      return m ? [{ id: m.id, name: m.name, avatar: m.avatar, place: p.place, ...(p.score !== undefined ? { score: p.score } : {}), crowns: played ? crownsFor(p.place, all) : 0 }] : [];
    })
    .sort((a, b) => a.place - b.place);
  room.night.push({ no: (room.night.at(-1)?.no ?? 0) + 1, gameId, at: now, headline: results.headline, ...(together ? { together } : {}), ...(alone ? { alone: true as const } : {}), places });
  room.night = room.night.slice(-NIGHT_LIMIT);
  for (const p of places) {
    const m = room.players.find((x) => x.id === p.id)!;
    m.games++;
    m.crowns += p.crowns;
    if (played && p.place === 1) m.wins++;
  }
}

/** Call after anything that may have ended the game at the table. */
function settleTable(room: Room, ctx: HubCtx): void {
  const t = room.table;
  if (!t?.results || t.logged) return;
  t.logged = true;
  writeDown(room, t.gameId, t.results, ctx.now, Object.keys(t.last).length > 0);
}

/** The same for Trust Issues. Its service path calls this after every action. */
export function settleShow(room: Room, now: number): void {
  if (!room.show || room.showLogged >= room.show.gameNo) return;
  const results = showResults(room.show);
  if (!results) return;
  room.showLogged = room.show.gameNo;
  writeDown(room, TRUST_ISSUES, results, now, results.places.some((p) => p.score));
}

/* ------------------------------------------------------------------ */
/* What the hub can be asked to do                                     */
/* ------------------------------------------------------------------ */

function scene(room: Room, stage: Stage, gameId: string | null): void {
  room.stage = stage;
  room.gameId = gameId;
  room.moment++;
}

function start(room: Room, meta: GameMeta, rules: AnyRules, ctx: HubCtx): HubResult {
  const { seats, watching, people } = plan(room, meta, ctx);
  const need = needs(meta, people);
  if (need) return fail("need_players", need);
  room.gameNo++;
  room.order = seats.map((s) => s.id);
  for (const m of present(room)) {
    m.missed = watching.includes(m.id) && !m.sitOut ? m.missed + 1 : 0;
    m.wants = null;
  }
  const { table, effects } = startTable(rules, { gameId: meta.id, no: room.gameNo, seats, options: optionsFor(room, meta), ...(room.pocket ? { pocket: true as const } : {}) }, tableCtx(room, ctx));
  room.table = table;
  scene(room, "table", meta.id);
  settleTable(room, ctx);
  return done(room, effects.seen);
}

/** Requests aimed at the scene on the screen they came from. On any other scene they would do something nobody asked for. */
const SCENIC: ReadonlySet<HubAction["do"]> = new Set(["open", "shelf", "start", "again", "swap", "shuffle", "order", "bots", "option"]);

/** Carries out a request, unless it comes too late or for the second time. Then nothing happens, which is what the sender wants. */
export function hubAsk(
  prev: Room,
  actor: HubActor,
  action: HubAction,
  sent: { /** The scene (`moment`) on the sender's screen. */ at?: number; tag?: string },
  rules: AnyRules | null,
  ctx: HubCtx,
): HubResult {
  if (sent.at !== undefined && sent.at !== prev.moment && SCENIC.has(action.do)) return same(prev);
  const who = actor.kind === "host" ? "host" : actor.id;
  if (hasTag(prev.asked, who, sent.tag)) return same(prev);
  const res = hubReduce(prev, actor, action, rules, ctx);
  // The clock asks all the time, and asking it twice does no harm.
  if (sent.tag && action.do !== "tick" && res.ok && res.changed) res.room.asked = withTag(res.room.asked, who, sent.tag);
  return res;
}

export function hubReduce(prev: Room, actor: HubActor, action: HubAction, rules: AnyRules | null, ctx: HubCtx): HubResult {
  const me = actor.kind === "player" ? present(prev).find((p) => p.id === actor.id) : undefined;
  if (actor.kind === "player" && !me) return fail("forbidden", "You're not in this room. Join again with the code.");
  const drives = actor.kind === "host" || !!me?.lead;
  const forbidden = () => fail("forbidden", "Whoever is in charge does that.");

  const room = structuredClone(prev);
  const self = me ? room.players.find((p) => p.id === me.id)! : null;
  const meta = metaOf(room);
  const tctx = tableCtx(room, ctx);

  switch (action.do) {
    case "open": {
      if (!drives) return forbidden();
      const next = gameMeta(action.game);
      if (!next) return fail("invalid", "That game isn't on the shelf.");
      if (!playable(next, !!room.pocket)) return fail("invalid", room.pocket ? `${next.title} needs a TV.` : `${next.title} is for phones alone.`);
      if (room.stage === "show" || (room.stage === "table" && !room.table?.results)) return fail("not_now", "Finish this game first.");
      room.table = null;
      room.order = room.order.filter((id) => !id.startsWith("b"));
      delete room.mixed;
      room.bots = null;
      if (next.id === TRUST_ISSUES) {
        room.show = openShow(room, ctx.now);
        // Whoever fetched the show from their phone goes on driving it from there.
        // Opened on the TV, only the one in charge keeps a remote they had before.
        for (const p of room.show.players) p.remote = me ? p.id === me.id : p.remote && !!room.players.find((m) => m.id === p.id)?.lead;
        for (const m of present(room)) m.wants = null;
        scene(room, "show", next.id);
      } else scene(room, "box", next.id);
      return done(room);
    }

    case "shelf": {
      if (!drives) return forbidden();
      if (room.stage === "shelf") return same(prev);
      if (room.stage === "show" && room.show) closeShow(room.show, ctx);
      room.table = null;
      scene(room, "shelf", null);
      return done(room);
    }

    case "option": {
      if (!drives) return forbidden();
      if (room.stage !== "box" || !meta) return fail("not_now", "That can only change before the game starts.");
      if (!validOption(meta, action.key, action.value)) return fail("invalid", "That isn't one of the choices.");
      room.options[meta.id] = { ...optionsFor(room, meta), [action.key]: action.value };
      return done(room);
    }

    case "swap":
    case "shuffle": {
      if (!drives) return forbidden();
      if (room.stage !== "box" || !meta) return fail("not_now", "Seats can only change before the game starts.");
      const order = plan(room, meta, ctx).seats.map((s) => s.id);
      if (action.do === "shuffle") room.order = shuffle(order, ctx.rng);
      else {
        const a = order.indexOf(action.a);
        const b = order.indexOf(action.b);
        if (a < 0 || b < 0) return fail("invalid", "They aren't both at the table.");
        [order[a], order[b]] = [order[b], order[a]];
        room.order = order;
      }
      if (room.pocket) room.mixed = true;
      return done(room);
    }

    case "order": {
      if (!drives) return forbidden();
      if (room.stage === "table" && !room.table?.results) return fail("not_now", "Seats can only change before the game starts.");
      const here = new Set(present(room).map((p) => p.id));
      const first = [...new Set(action.ids)].filter((id) => here.has(id));
      if (room.pocket) {
        room.row = first;
        delete room.mixed;
        return room.row.join() === prev.row?.join() && !prev.mixed ? same(prev) : done(room);
      }
      // Whoever wasn't named keeps their place after the others.
      room.order = [...first, ...room.order.filter((id) => !first.includes(id))];
      return room.order.join() === prev.order.join() ? same(prev) : done(room);
    }

    case "bots": {
      if (!drives) return forbidden();
      if (room.stage !== "box" || !meta) return fail("not_now", "That can only change before the game starts.");
      const { bots } = plan(room, meta, ctx);
      if (!bots) return fail("invalid", "This game is for people only.");
      room.bots = Math.min(bots.max, Math.max(bots.min, action.count));
      return done(room);
    }

    case "start":
    case "again": {
      if (!drives) return forbidden();
      // A double tap on Start lands here with the game already on.
      if (room.stage === "table" && !room.table?.results) return same(prev);
      const ready = action.do === "start" ? room.stage === "box" : room.stage === "table";
      if (!ready || !meta || !rules) return fail("not_now", "Pick a game first.");
      return start(room, meta, rules, ctx);
    }

    case "pause":
    case "resume":
    case "extend": {
      if (!drives) return forbidden();
      if (room.stage !== "table" || !room.table || !rules) return same(prev);
      if (action.do === "extend" && rules.step(room.table.state) !== action.step) return same(prev);
      const t = room.table;
      if (action.do === "pause") room.table = pauseTable(t, ctx.now);
      else if (action.do === "resume") room.table = resumeAt(t, rules, tctx);
      else room.table = extendTable(t, EXTEND_SECONDS);
      return room.table === t ? same(prev) : done(room);
    }

    case "skip": {
      if (!drives) return forbidden();
      if (room.stage !== "table" || !room.table || !rules) return same(prev);
      return finishTable(room, prev, skipAt(room.table, rules, action.step, tctx), ctx);
    }

    case "carryOn": {
      if (room.stage !== "table" || !room.table || !rules || !self) return same(prev);
      return finishTable(room, prev, carryOnAt(room.table, rules, self.id, action.step, tctx), ctx);
    }

    case "tick": {
      if (room.stage !== "table" || !room.table || !rules || !meta) return same(prev);
      return finishTable(room, prev, tickAt(room.table, rules, meta, tctx, action.due), ctx);
    }

    case "pace": {
      if (!drives) return forbidden();
      room.pace = action.pace;
      return done(room);
    }

    case "lead": {
      // Without a TV nobody could go on once the one in charge has put their phone away. Then anybody may step in.
      const lead = present(room).find((p) => p.lead);
      const orphaned = !!room.pocket && action.pid === self?.id && !!lead && ctx.now - (ctx.presence[lead.id] ?? 0) > PRESENCE_MS;
      if (!drives && !orphaned) return forbidden();
      const target = present(room).find((p) => p.id === action.pid);
      if (!target) return same(prev);
      for (const p of room.players) p.lead = p.id === target.id;
      // The show has a remote of its own. It goes along.
      if (room.stage === "show" && room.show) for (const p of room.show.players) p.remote = p.id === target.id;
      return done(room);
    }

    case "vote": {
      if (!self) return fail("forbidden", "Only players vote.");
      const wanted = gameMeta(action.game);
      const game = wanted && playable(wanted, !!room.pocket) ? wanted.id : null;
      if ((self.wants ?? null) === game) return same(prev);
      self.wants = game;
      return done(room);
    }

    case "sit": {
      const target = action.pid ? present(room).find((p) => p.id === action.pid) : self;
      if (!target) return same(prev);
      if (target.id !== self?.id && !drives) return forbidden();
      if (target.sitOut && !action.out) target.games = Math.max(target.games, fewestGames(room, target.id));
      target.sitOut = action.out;
      if (room.stage === "show") seatShow(room);
      return done(room);
    }

    case "howtos": {
      if (!self) return fail("forbidden", "Only players can choose that.");
      self.howto = action.want;
      self.knows = [...new Set([...(self.knows ?? []), ...action.knows])];
      return done(room);
    }

    case "avatar": {
      if (!self) return fail("forbidden", "Only players have characters.");
      if (!Number.isInteger(action.avatar) || action.avatar < 0 || action.avatar >= AVATAR_COUNT) return fail("invalid", "Choose from the characters shown.");
      if (self.avatar === action.avatar) return same(prev);
      if (worn(room).some((w) => w.id !== self.id && w.avatar === action.avatar)) return fail("invalid", "Someone got there first. Pick another.");
      self.avatar = action.avatar;
      const p = room.show?.players.find((x) => x.id === self.id);
      if (p) p.avatar = action.avatar;
      return done(room);
    }

    case "kick":
    case "leave": {
      if (action.do === "kick" && !drives) return forbidden();
      const target = action.do === "kick" ? room.players.find((p) => p.id === action.pid && !p.gone) : self;
      if (!target) return same(prev);
      return done(room, removeMember(room, target.id, rules, ctx));
    }
  }
}

/** Takes somebody out of the room and out of whatever is being played. */
function removeMember(room: Room, id: PlayerId, rules: AnyRules | null, ctx: HubCtx): string[] {
  const target = room.players.find((p) => p.id === id)!;
  target.gone = true;
  target.lead = false;
  target.wants = null;
  keepLead(room);
  if (room.stage === "show" && room.show) {
    const drove = room.show.players.some((p) => p.id === id && p.remote);
    room.show = leaveShow(room.show, id, ctx);
    // The remote doesn't leave the house in somebody's pocket.
    if (drove) for (const p of room.show.players) p.remote = !p.gone && !!room.players.find((m) => m.id === p.id)?.lead;
    seatShow(room);
  }
  if (room.stage !== "table" || !room.table || !rules) return [];
  const { table, effects } = leaveTable(room.table, rules, target, tableCtx(room, ctx));
  room.table = table;
  settleTable(room, ctx);
  return effects.seen;
}

function finishTable(room: Room, prev: Room, res: ReturnType<typeof tickAt>, ctx: HubCtx): HubResult {
  if (!res.ok) return res;
  if (!res.changed) return same(prev);
  room.table = res.table;
  settleTable(room, ctx);
  return done(room, res.effects.seen);
}

/** One move by a player in the game that is on. */
export function playMove(prev: Room, me: PlayerId, sent: { step: string; move: unknown; tag?: string }, rules: AnyRules | null, ctx: HubCtx): HubResult {
  if (prev.stage !== "table" || !prev.table || !rules) return fail("stale", "That game is over.");
  const res = moveAt(prev.table, rules, me, sent, tableCtx(prev, ctx));
  return finishTable({ ...structuredClone(prev), table: null }, prev, res, ctx);
}

/* ------------------------------------------------------------------ */
/* What a screen sees                                                  */
/* ------------------------------------------------------------------ */

function boxView(room: Room, meta: GameMeta, ctx: Pick<HubCtx, "now" | "presence">): BoxView {
  const { seats, watching, bots, people } = plan(room, meta, ctx);
  const teams = meta.teams?.length ?? 0;
  return {
    options: optionsFor(room, meta),
    seats: seats.map((s, i): BoxSeat => {
      const p = room.players.find((x) => x.id === s.id);
      return { id: s.id, name: s.bot?.name ?? p?.name ?? "Someone", avatar: s.bot?.avatar ?? p?.avatar ?? 0, bot: !!s.bot, team: teams ? i % teams : null };
    }),
    watching,
    bots,
    need: needs(meta, people),
  };
}

export function buildRoomView(
  room: Room,
  viewer: HubActor | null,
  rules: AnyRules | null,
  ctx: Pick<HubCtx, "now" | "presence"> & { version: number },
): RoomView {
  const me = viewer?.kind === "player" ? present(room).find((p) => p.id === viewer.id) : undefined;
  const meta = metaOf(room);
  return {
    code: room.code,
    v: ctx.version,
    now: ctx.now,
    stage: room.stage,
    gameId: room.gameId,
    moment: room.moment,
    pace: room.pace,
    pocket: !!room.pocket,
    row: room.pocket ? rowOf(room) : [],
    rowSet: !!room.pocket && !!room.row && present(room).every((p) => room.row!.includes(p.id)),
    people: present(room).map((p) => ({
      id: p.id,
      name: p.name,
      avatar: p.avatar,
      connected: ctx.now - (ctx.presence[p.id] ?? 0) <= PRESENCE_MS,
      lead: p.lead,
      kept: !!p.profileId,
      crowns: p.crowns,
      wins: p.wins,
      wants: p.wants ?? null,
      sitOut: !!p.sitOut,
    })),
    house: room.house?.name ?? null,
    me: viewer?.kind === "host" ? { kind: "host", canDrive: true } : me ? { kind: "player", id: me.id, canDrive: me.lead } : { kind: "guest", canDrive: false },
    box: room.stage === "box" && meta ? boxView(room, meta, ctx) : null,
    table: room.stage === "table" && room.table && rules && meta ? viewTable(room.table, rules, meta, me?.id ?? null, { now: ctx.now, people: room.players, presence: ctx.presence }) : null,
    night: [...room.night].reverse(),
  };
}
