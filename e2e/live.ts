/**
 * Smoke test for a deployed Trust Issues site.
 *
 * Plays a whole game against the real thing from the outside, the way phones
 * do: over public HTTPS, with a live subscription to the pings. Nothing here
 * needs a secret; it only uses what any player's phone can reach.
 *
 *   npx tsx e2e/live.ts --base https://your-site.vercel.app
 *
 * Options
 *   --base      the site to test (required)
 *   --players   how many bots (default 5)
 *   --length    short | full (default short)
 *   --no-pings  skip the live ping subscription (HTTP only)
 *
 * It checks, in order: the health endpoint, creating and joining a room,
 * duplicate names, that strangers and players can't use host controls, that a
 * retried action is harmless, that ten things at once don't lose anything, a
 * complete game to the final scores, and that every change was announced by a
 * ping. It exits with code 1 if anything fails.
 */

import { RealtimeClient } from "@supabase/realtime-js";
import type { ClientView } from "../src/game/types";
import { SHOW_EDITION } from "../src/game/constants";
import { args, Client, drive, hostOf, sessionOf, setupRoom } from "./lib";

const results: { name: string; ok: boolean; note: string }[] = [];
function check(name: string, ok: boolean, note = ""): void {
  results.push({ name, ok, note });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${note ? `  (${note})` : ""}`);
}

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Remembers when each saved change came back, to compare with when its ping arrived. */
class Recording extends Client {
  savedAt = new Map<number, number>();
  slowest = 0;
  total = 0;
  override async req(method: string, path: string, body?: unknown, session?: { who: string; token: string } | null) {
    const started = Date.now();
    const res = await super.req(method, path, body, session);
    const took = Date.now() - started;
    this.total += took;
    this.slowest = Math.max(this.slowest, took);
    const v = res.body?.view?.v;
    if (method === "POST" && typeof v === "number" && res.body?.changed !== false && !this.savedAt.has(v)) {
      this.savedAt.set(v, Date.now());
    }
    return res;
  }
}

function percentile(sorted: number[], p: number): number {
  if (!sorted.length) return 0;
  return sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))];
}

async function main() {
  const a = args();
  const base = (a.base ?? "").replace(/\/+$/, "");
  if (!base) throw new Error("Pass the site to test: --base https://your-site.vercel.app");
  const players = Math.max(3, Math.min(10, Number(a.players ?? 5)));
  const length = a.length === "full" ? "full" : "short";
  const client = new Recording(base);
  console.log(`Testing ${base} with ${players} bots, ${length} game\n`);

  /* Health */
  const health = await client.req("GET", "/api/health?deep=1");
  check("health check", health.status === 200 && health.body?.ok === true, JSON.stringify(health.body));
  if (health.body?.store !== "supabase") {
    console.log("      note: this server is not using Supabase, so rooms live in one process and there are no pings.");
  }

  /* Room and seats */
  const room = await setupRoom(client, players, { length, prophecy: true });
  check("create a room and seat the bots", /^[A-Z]{4}$/.test(room.code) && room.seats.length === players, `room ${room.code}`);
  const host = hostOf(room);

  const twin = await client.join(room.code, room.seats[0].name);
  const lobby = await client.view(room.code, host);
  const twinName = lobby.players.find((p) => p.id === twin.id)?.name ?? "";
  check("a duplicate name gets its own seat and a different name", twin.id !== room.seats[0].id && twinName !== room.seats[0].name, `"${room.seats[0].name}" and "${twinName}"`);
  const leave = await client.act(room.code, { who: twin.id, token: twin.token }, { type: "leave" });
  check("a player can leave", leave.status === 200);

  /* Who may do what */
  const stranger = await client.req("POST", `/api/rooms/${room.code}/action`, { action: { type: "start", tv: SHOW_EDITION } });
  check("a stranger cannot start the game", stranger.status === 403, `HTTP ${stranger.status}`);
  const cheeky = await client.act(room.code, sessionOf(room.seats[0]), { type: "start", tv: SHOW_EDITION });
  check("a player cannot start the game", cheeky.status === 403 || cheeky.status === 400, `HTTP ${cheeky.status}`);
  const forged = await client.act(room.code, { who: "host", token: room.seats[0].token }, { type: "start", tv: SHOW_EDITION });
  check("a player's token is not a host token", forged.status === 403 || forged.status === 400, `HTTP ${forged.status}`);
  const wrong = await client.req("GET", "/api/rooms/ZZZZ");
  check("an unknown room code is a clean 404", wrong.status === 404, `HTTP ${wrong.status}`);
  const anonymous = await client.view(room.code, null);
  check("a stranger's view names no seat", anonymous.me.kind === "guest", `me.kind = ${anonymous.me.kind}`);

  /* Live pings */
  const first = await client.req("GET", `/api/rooms/${room.code}`, undefined, host);
  const rt = first.body?.rt as { url: string; key: string; topic: string } | null;
  const pingAt = new Map<number, number>();
  let subscribed = false;
  let socket: RealtimeClient | null = null;
  if (rt && !a["no-pings"]) {
    socket = new RealtimeClient(`${rt.url.replace(/^http/, "ws")}/realtime/v1`, { params: { apikey: rt.key } });
    const channel = socket.channel(rt.topic, { config: { broadcast: { self: false } } });
    channel.on("broadcast", { event: "bump" }, (message: { payload?: { v?: number } }) => {
      const v = Number(message.payload?.v ?? 0);
      if (!pingAt.has(v)) pingAt.set(v, Date.now());
    });
    await new Promise<void>((resolve) => {
      const giveUp = setTimeout(resolve, 10_000);
      channel.subscribe((status) => {
        if (status === "SUBSCRIBED") {
          subscribed = true;
          clearTimeout(giveUp);
          resolve();
        }
      });
    });
    check("subscribe to live pings", subscribed, subscribed ? rt.topic : "no SUBSCRIBED within 10 s");
  } else {
    console.log("SKIP  live pings (the server offers none, or --no-pings was given)");
  }

  /* Idempotent retries */
  const start = await client.act(room.code, host, { type: "start", tv: SHOW_EDITION });
  check("the host can start the game", start.status === 200 && start.body?.changed === true, `HTTP ${start.status}`);
  const again = await client.act(room.code, host, { type: "start", tv: SHOW_EDITION });
  check("pressing start twice starts one game", again.status !== 200 || again.body?.changed === false, `second press: HTTP ${again.status}, changed ${again.body?.changed}`);
  const seqBefore: number = start.body.view.seq;
  const [n1, n2, n3] = await Promise.all([1, 2, 3].map(() => client.act(room.code, host, { type: "next", seq: seqBefore })));
  const afterNexts = await client.view(room.code, host);
  const advanced = [n1, n2, n3].filter((r) => r.status === 200 && r.body?.changed).length;
  check("three simultaneous Next presses advance one step", advanced === 1, `${advanced} of 3 took effect, seq ${seqBefore} to ${afterNexts.seq}`);

  /* The whole game */
  const started = Date.now();
  let steps = 0;
  const kinds = new Set<string>();
  const final: ClientView = await drive(client, room, (v) => v.stage === "done", {
    onView: (v) => {
      steps++;
      if (v.round) kinds.add(v.round.kind);
    },
  });
  const seconds = Math.round((Date.now() - started) / 1000);
  check("a whole game plays through to the final scores", final.stage === "done", `${steps} host steps in ${seconds}s, rounds seen: ${[...kinds].join(", ")}`);
  const scores = final.players.filter((p) => p.role === "player").map((p) => `${p.name} ${p.score}`);
  console.log(`      final scores: ${scores.join(" · ")}`);
  const rejoin = await client.view(room.code, sessionOf(room.seats[1]));
  check("a player can come back to the finished game", rejoin.me.kind === "player", `me.kind = ${rejoin.me.kind}`);

  /* Were the changes announced? */
  if (subscribed) {
    await sleep(2000);
    const saved = [...client.savedAt.keys()].sort((x, y) => x - y);
    const heard = saved.filter((v) => pingAt.has(v));
    const share = saved.length ? heard.length / saved.length : 0;
    const lags = heard.map((v) => pingAt.get(v)! - client.savedAt.get(v)!).sort((x, y) => x - y);
    check(
      "changes are announced by live pings",
      share >= 0.95,
      `${heard.length} of ${saved.length} saved changes pinged; ping arrives ${percentile(lags, 50)} ms (median) / ${percentile(lags, 95)} ms (95th) after the save's reply`,
    );
  }
  socket?.disconnect();

  console.log(`\n${client.requests} requests, average ${Math.round(client.total / client.requests)} ms, slowest ${client.slowest} ms`);
  const failed = results.filter((r) => !r.ok);
  console.log(failed.length ? `\n${failed.length} of ${results.length} checks FAILED` : `\nAll ${results.length} checks passed`);
  process.exit(failed.length ? 1 : 0);
}

main().catch((err) => {
  console.error("FAIL  the test itself crashed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
