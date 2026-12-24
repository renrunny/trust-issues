/**
 * The site on a database that only has the first two migrations: no houses,
 * and not a thing missing otherwise. A small stand-in for Supabase's HTTP
 * interface answers for the functions that exist and refuses the rest, in
 * the words the real one uses.
 */

import { createServer, type Server } from "node:http";
import { readFileSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createHouse, facesFor, joinAs } from "@/server/houses";
import { getScreen, hubAct } from "@/server/rooms";
import * as rooms from "@/server/rooms";
import { MemoryStore } from "@/server/store/memory";
import { SupabaseStore } from "@/server/store/supabase";
import { NotSetUpError } from "@/server/store/types";

const sql = (file: string) => readFileSync(`supabase/migrations/${file}`, "utf8");
const functionsIn = (text: string) => [...text.matchAll(/create or replace function public\.(\w+)\s*\(/g)].map((m) => m[1]);
const have = new Set([...functionsIn(sql("0001_init.sql")), ...functionsIn(sql("0002_seen.sql"))]);

let server: Server;
let store: SupabaseStore;
const asked: string[] = [];

beforeAll(async () => {
  const db = new MemoryStore();
  const answer: Record<string, (a: Record<string, never>) => Promise<unknown>> = {
    ti_room_create: (a) => db.create(a.p_code, a.p_state, a.p_ttl_seconds),
    ti_room_cas: (a) => db.cas(a.p_code, a.p_version, a.p_state, a.p_ttl_seconds),
    ti_room_fetch: async (a) => {
      const rec = await db.fetch(a.p_code, a.p_who ? { who: a.p_who, tokenHash: a.p_token_hash } : undefined);
      return rec ? [{ state: rec.state, version: rec.version, presence: rec.presence, server_now: rec.now }] : [];
    },
    ti_rate_limit: (a) => db.rateLimit(a.p_bucket, a.p_max, a.p_window_seconds),
    ti_seen_list: () => db.seen(),
    ti_seen_mark: (a) => db.markSeen(a.p_ids),
  };
  server = createServer((req, res) => {
    const fn = req.url!.split("/").pop()!.split("?")[0];
    asked.push(fn);
    let body = "";
    req.on("data", (d) => (body += d));
    req.on("end", async () => {
      res.setHeader("content-type", "application/json");
      if (!have.has(fn) || !answer[fn]) {
        res.statusCode = 404;
        return res.end(JSON.stringify({ code: "PGRST202", message: `Could not find the function public.${fn}(…) in the schema cache`, details: null, hint: null }));
      }
      res.end(JSON.stringify((await answer[fn](JSON.parse(body))) ?? null));
    });
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  store = new SupabaseStore({ url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, secretKey: "test" } as ConstructorParameters<typeof SupabaseStore>[0]);
  (globalThis as unknown as { __tiStore?: unknown }).__tiStore = store;
});
afterAll(() => {
  server.close();
  (globalThis as unknown as { __tiStore?: unknown }).__tiStore = undefined;
});

describe("a database without houses", () => {
  it("plays a whole evening", async () => {
    const { code, hostToken } = await rooms.createRoom("10.1.1.1", { game: "lowball" });
    const ana = (await joinAs(code, "10.1.1.2", null, { name: "Ana", attempt: "a".repeat(20) })).joined;
    await joinAs(code, "10.1.1.3", null, { name: "Bo", keep: true });
    expect(await facesFor(code, "10.1.1.2", null)).toBeNull();
    await hubAct(code, hostToken, { do: "start" }, "10.1.1.1");
    let { room } = await getScreen(code, "host", hostToken, "10.1.1.1");
    await rooms.moveAct(code, ana.token, { move: { type: "pick", n: 2 }, step: room.table!.step, tag: "m" }, "10.1.1.2");
    for (let i = 0; i < 80 && !room.table!.results; i++) {
      await hubAct(code, hostToken, { do: "skip", step: room.table!.step }, "10.1.1.1");
      room = (await getScreen(code, "host", hostToken, "10.1.1.1")).room;
    }
    expect(room.night).toHaveLength(1);
    expect(room.people.map((p) => p.name)).toEqual(["Ana", "Bo"]);
  });

  it("still tires of somebody guessing room codes", async () => {
    let last: unknown;
    for (let i = 0; i < 60; i++) {
      const code = `Q${"BCDFGHJK"[i % 8]}${"BCDFGHJK"[Math.floor(i / 8)]}Z`;
      last = await rooms.joinRoom(code, "Eve", "10.9.9.9").catch((e: unknown) => e);
    }
    expect(last).toMatchObject({ status: 429 });
  });

  it("says that signing in isn't there, and asks no more than once a minute", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      expect(await store.hasHouses()).toBe(false);
      const before = asked.length;
      expect(await store.hasHouses()).toBe(false);
      expect(asked.length).toBe(before);
      // The day it is set up, the site notices by itself.
      have.add("hub_session_find");
      vi.setSystemTime(Date.now() + 61_000);
      const spy = vi.spyOn(store as unknown as { call: () => Promise<unknown> }, "call").mockResolvedValue(null);
      expect(await store.hasHouses()).toBe(true);
      spy.mockRestore();
    } finally {
      vi.useRealTimers();
      have.delete("hub_session_find");
    }
    await expect(createHouse("10.1.1.1", "The Smiths", "purple walrus")).rejects.toBeInstanceOf(NotSetUpError);
  });
});
