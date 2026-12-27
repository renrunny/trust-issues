/**
 * Helpers for driving a running Trust Issues server from the outside: an HTTP
 * client, rooms full of bots, and "play until the game reaches this moment".
 *
 * Used by e2e/play.ts (the end-to-end test), e2e/table.ts (one whole game from
 * the shelf, with phones and a TV), e2e/shot.ts (screenshots of any
 * moment in the game) and e2e/live.ts (smoke test of a deployed site).
 */

import { spawn, type ChildProcess } from "node:child_process";
import { existsSync } from "node:fs";
import { createServer } from "node:net";
import type { HubAction, RoomView } from "../src/hub/types";
import type { Action, ClientView, Settings } from "../src/game/types";
import { hostMove, makePick, playerMove } from "../tests/bot";

export interface Session {
  who: string;
  token: string;
}

export interface Seat {
  id: string;
  token: string;
  name: string;
}

export interface Room {
  code: string;
  hostToken: string;
  seats: Seat[];
}

export class Client {
  requests = 0;
  /** How many times the server asked this client to slow down. */
  throttled = 0;
  constructor(public base: string) {}

  async req(method: string, path: string, body?: unknown, session?: Session | null): Promise<{ status: number; body: any }> { // eslint-disable-line @typescript-eslint/no-explicit-any
    const headers: Record<string, string> = { Accept: "application/json" };
    if (body !== undefined) headers["Content-Type"] = "application/json";
    if (session) {
      headers["x-ti-token"] = session.token;
      headers["x-ti-who"] = session.who;
    }
    // Bots are far quicker than people, so they can trip the "slow down" limit
    // that protects the server. When that happens, wait and ask again.
    for (let attempt = 0; ; attempt++) {
      this.requests++;
      const res = await fetch(this.base + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
      let parsed: any = null; // eslint-disable-line @typescript-eslint/no-explicit-any
      try {
        parsed = await res.json();
      } catch {
        // empty or non-JSON body
      }
      const slowDown = res.status === 429 && parsed?.error?.message?.startsWith("Slow down");
      if (slowDown && attempt < 12) {
        this.throttled++;
        await new Promise((r) => setTimeout(r, 1200));
        continue;
      }
      return { status: res.status, body: parsed };
    }
  }

  /** A room with Trust Issues already open, unless you ask for another game or, with null, for the bare shelf. */
  async createRoom(game: string | null = "trust-issues", pocket = false): Promise<{ code: string; hostToken: string }> {
    const res = await this.req("POST", "/api/rooms", { ...(game ? { game } : {}), ...(pocket ? { pocket } : {}) });
    if (res.status !== 201) throw new Error(`create room failed: ${res.status} ${JSON.stringify(res.body)}`);
    return res.body;
  }

  async join(code: string, name: string): Promise<Seat & { how: string }> {
    const res = await this.req("POST", `/api/rooms/${code}/join`, { name });
    if (res.status !== 201) throw new Error(`join failed: ${res.status} ${JSON.stringify(res.body)}`);
    return { id: res.body.playerId, token: res.body.token, name, how: res.body.how };
  }

  async view(code: string, session?: Session | null): Promise<ClientView> {
    const res = await this.req("GET", `/api/rooms/${code}`, undefined, session);
    if (res.status !== 200) throw new Error(`view failed: ${res.status} ${JSON.stringify(res.body)}`);
    return res.body.view;
  }

  /** Asks the hub for something: open a game, start it, go back to the shelf. */
  hub(code: string, session: Session, hub: HubAction) {
    return this.req("POST", `/api/rooms/${code}/action`, { hub }, session);
  }

  async room(code: string, session?: Session | null): Promise<RoomView> {
    const res = await this.req("GET", `/api/rooms/${code}`, undefined, session);
    if (res.status !== 200) throw new Error(`room failed: ${res.status} ${JSON.stringify(res.body)}`);
    return res.body.room;
  }

  act(code: string, session: Session, action: Action) {
    return this.req("POST", `/api/rooms/${code}/action`, { action }, session);
  }
}

export const hostOf = (room: Room): Session => ({ who: "host", token: room.hostToken });
export const sessionOf = (seat: Seat): Session => ({ who: seat.id, token: seat.token });

export const DEFAULT_NAMES = ["Ethan", "Maya", "Grandma Jo", "Uncle Rob", "Priya", "Sam", "Lucía", "Dev", "Noor", "Big Tony"];

export async function setupRoom(
  client: Client,
  players: number | string[],
  settings: Partial<Settings> = {},
): Promise<Room> {
  const { code, hostToken } = await client.createRoom();
  const names = typeof players === "number" ? DEFAULT_NAMES.slice(0, players) : players;
  const seats: Seat[] = [];
  for (const name of names) {
    const s = await client.join(code, name);
    seats.push({ id: s.id, token: s.token, name });
  }
  const room = { code, hostToken, seats };
  if (Object.keys(settings).length) {
    const res = await client.act(code, hostOf(room), { type: "settings", patch: settings });
    if (res.status !== 200) throw new Error(`settings failed: ${JSON.stringify(res.body)}`);
  }
  return room;
}

/** Lets some seats answer whatever is currently being asked of them. */
export async function answer(client: Client, room: Room, seats: Seat[], rand: () => number = Math.random): Promise<number> {
  const pick = makePick(rand);
  let sent = 0;
  let seq: number | null = null;
  for (let round = 0; round < 3; round++) {
    const views = await Promise.all(seats.map((s) => client.view(room.code, sessionOf(s))));
    // Stay inside one step: once the room has moved on, the caller decides what happens next.
    if (seq === null) seq = views[0]?.seq ?? null;
    else if (views.some((v) => v.seq !== seq)) break;
    const moves = views.map((v, i) => ({ seat: seats[i], move: playerMove(v, pick) })).filter((m) => m.move);
    if (!moves.length) break;
    await Promise.all(moves.map((m) => client.act(room.code, sessionOf(m.seat), m.move!)));
    sent += moves.length;
  }
  return sent;
}

export class Unreached extends Error {}

/**
 * Plays the game forward with bots until `until` is true for the host's view.
 * Throws `Unreached` if the game ends first.
 */
export async function drive(
  client: Client,
  room: Room,
  until: (view: ClientView) => boolean,
  opts: { rand?: () => number; maxSteps?: number; onView?: (view: ClientView) => void; pace?: number; before?: (view: ClientView) => Promise<void> } = {},
): Promise<ClientView> {
  const host = hostOf(room);
  const max = opts.maxSteps ?? 600;
  for (let step = 0; step < max; step++) {
    const view = await client.view(room.code, host);
    opts.onView?.(view);
    if (until(view)) return view;
    // An optional breather between steps, so real screens watching the room get to draw them.
    if (opts.pace) await new Promise((r) => setTimeout(r, opts.pace));
    await opts.before?.(view);
    if (view.stage === "done") throw new Unreached("the game ended before reaching the target");
    const move = hostMove(view);
    if (move) {
      const res = await client.act(room.code, host, move);
      if (res.status !== 200) throw new Error(`host ${move.type} failed: ${res.status} ${JSON.stringify(res.body)}`);
      continue;
    }
    if (view.fuse) {
      // The parcel burns in real time. Throw it about at a human pace and keep asking whether it has gone off.
      await new Promise((r) => setTimeout(r, 300));
      await client.act(room.code, host, { type: "tick", seq: view.seq });
    }
    const sent = await answer(client, room, room.seats, opts.rand);
    if (sent === 0) {
      // Nobody has anything to do: the step must be ending on its clock. Skip it.
      await client.act(room.code, host, { type: "skip", seq: view.seq });
    }
  }
  throw new Error("drive: too many steps");
}

/**
 * Turns "play:fib:pick" style targets into a test on the host's view.
 *
 *   lobby | prophecy | board | done
 *   opening[:doomed|howto]
 *   intro[:<kind>][.sub]            e.g. intro:dilemma.rob
 *   play:<kind>[.sub][:<step>][:<lastBeat>]         e.g. play:fib:pick
 *                                                        play:read.scale:reveal:scaleTally
 *                                                        play:fib:reveal:ratAlert
 *   finale[:award|prophecyVotes|places|podium|winner]
 */
export function target(spec: string): (view: ClientView) => boolean {
  const [stage, kindSub = "", step = "", beat = ""] = spec.split(":");
  const [kind, sub] = kindSub.split(".");
  return (v) => {
    if (v.stage !== stage) return false;
    if (stage === "intro") {
      return (!kind || v.intro?.kind === kind) && (!sub || v.intro?.sub === sub);
    }
    if (stage === "opening" || stage === "finale") {
      return !kind || v.beats.at(-1)?.t === kind;
    }
    if (stage === "play") {
      const r = v.round;
      if (!r) return false;
      if (kind && r.kind !== kind) return false;
      if (sub && (r as { sub?: string }).sub !== sub) return false;
      if (step && r.step !== step) return false;
      if (beat && r.beats.at(-1)?.t !== beat) return false;
      return true;
    }
    return true;
  };
}

/** Reads `--name value` and `--flag` style arguments. */
export function args(argv = process.argv.slice(2)): Record<string, string> {
  const out: Record<string, string> = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith("--")) continue;
    const key = a.slice(2);
    const next = argv[i + 1];
    if (next === undefined || next.startsWith("--")) out[key] = "true";
    else {
      out[key] = next;
      i++;
    }
  }
  return out;
}

/** A port of its own, so that two runs at once don't share a server that the first to finish shuts down. */
export const freePort = () =>
  new Promise<number>((resolve, reject) => {
    const probe = createServer();
    probe.once("error", reject);
    probe.listen(0, () => {
      const at = probe.address();
      probe.close(() => (at && typeof at === "object" ? resolve(at.port) : reject(new Error("No free port."))));
    });
  });

export async function startServer(port: number): Promise<{ base: string; stop: () => void }> {
  if (!existsSync(".next/BUILD_ID")) throw new Error("No production build found. Run `npm run build` first, or pass --base.");
  const child: ChildProcess = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(port)], {
    env: { ...process.env, TI_ALLOW_MEMORY_STORE: "1", TI_ALLOW_DRAFTS: "1", SUPABASE_URL: "", SUPABASE_SECRET_KEY: "", NEXT_PUBLIC_SUPABASE_URL: "", SUPABASE_SERVICE_ROLE_KEY: "" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let log = "";
  child.stdout?.on("data", (d) => (log += d));
  child.stderr?.on("data", (d) => (log += d));
  const base = `http://localhost:${port}`;
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch(`${base}/api/health`);
      if (res.ok) return { base, stop: () => child.kill() };
    } catch {
      // not up yet
    }
    if (child.exitCode !== null) throw new Error(`The server stopped while starting:\n${log}`);
    await new Promise((r) => setTimeout(r, 500));
  }
  child.kill();
  throw new Error(`The server did not come up:\n${log}`);
}
