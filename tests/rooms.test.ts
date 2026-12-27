import { beforeEach, describe, expect, it } from "vitest";
import { PRESENCE_MS, RECLAIM_MS, ROOM_TTL_SECONDS, SHOW_EDITION } from "@/game/constants";
import type { ClientView } from "@/game/types";
import type { Action } from "@/game/types";
import * as service from "@/server/rooms";
import { ApiError, cleanup, joinRoom } from "@/server/rooms";
import { MemoryStore } from "@/server/store/memory";
import { hostMove, makePick, playerMove } from "./bot";
import { seededRng } from "@/game/rng";

/* Trust Issues through the hub: rooms that open straight into its lobby, looked at through its own view. */
const createRoom = (ip: string) => service.createRoom(ip, { game: "trust-issues" });
const getView = async (...args: Parameters<typeof service.getScreen>): Promise<ClientView> => (await service.getScreen(...args)).view!;
const act = async (code: string, token: string | null, action: Action) => {
  const res = await service.act(code, token, action);
  return { ...res, view: res.view! };
};

/** Swaps in a fresh in-memory store with a controllable clock. */
function useStore(latencyMs = 0) {
  const clock = { now: 1_700_000_000_000 };
  const store = new MemoryStore(() => clock.now, latencyMs);
  (globalThis as unknown as { __tiStore?: unknown }).__tiStore = store;
  return { clock, store };
}

interface Seat {
  id: string;
  token: string;
  name: string;
}

async function seat(code: string, name: string, ip = "10.0.0.1"): Promise<Seat> {
  const res = await joinRoom(code, name, ip);
  return { id: res.playerId, token: res.token, name };
}

async function room(n: number) {
  const { code, hostToken } = await createRoom("10.0.0.1");
  const seats: Seat[] = [];
  for (let i = 0; i < n; i++) seats.push(await seat(code, `Player${i + 1}`));
  return { code, hostToken, seats };
}

async function failure(p: Promise<unknown>): Promise<ApiError> {
  try {
    await p;
  } catch (err) {
    if (err instanceof ApiError) return err;
    throw err;
  }
  throw new Error("expected the call to fail");
}

/** Gets a started game to its first writing step. */
async function toFirstWrite(code: string, hostToken: string, seats: Seat[]): Promise<ClientView> {
  await act(code, hostToken, { type: "settings", patch: { prophecy: false, styles: ["fib"] } });
  let view = (await act(code, hostToken, { type: "start", tv: SHOW_EDITION })).view;
  while (!(view.stage === "play" && view.round?.kind === "fib" && view.round.step === "write")) {
    view = (await act(code, hostToken, { type: "next", seq: view.seq })).view;
  }
  expect(seats.length).toBeGreaterThan(0);
  return view;
}

describe("the memory of what has been played", () => {
  /** Starts a show in a new room and plays it for `items` games, bots and all. */
  async function show(items: number): Promise<{ code: string; hostToken: string }> {
    const { code, hostToken, seats } = await room(4);
    await act(code, hostToken, { type: "settings", patch: { prophecy: false, length: "short" } });
    let view = (await act(code, hostToken, { type: "start", tv: SHOW_EDITION })).view;
    let guard = 0;
    while ((view.progress.question - 1 < items || view.stage === "opening") && view.stage !== "done") {
      if (guard++ > 400) throw new Error("stuck");
      view = (await act(code, hostToken, view.stage === "play" && view.round?.step !== "reveal" ? { type: "skip", seq: view.seq } : { type: "next", seq: view.seq })).view;
    }
    expect(seats.length).toBe(4);
    return { code, hostToken };
  }

  it("remembers a question once it has come up, whichever room and whichever TV asked it", async () => {
    const { store } = useStore();
    await show(2);
    const first = Object.keys(await store.seen());
    expect(first.some((id) => id.startsWith("game:"))).toBe(true);
    const questions = first.filter((id) => !id.startsWith("game:"));
    await show(2);
    const later = await store.seen();
    // The second room was asked other things.
    expect(Object.keys(later).length).toBeGreaterThan(first.length);
    for (const id of questions) expect(later[id]).toBe((await store.seen())[id]);
  });

  it("doesn't use up questions that a show never got to", async () => {
    const { store } = useStore();
    const { code, hostToken } = await show(1);
    const before = Object.keys(await store.seen()).filter((id) => id.startsWith("game:"));
    await act(code, hostToken, { type: "abort" });
    expect(Object.keys(await store.seen()).filter((id) => id.startsWith("game:"))).toEqual(before);
    expect(before.length).toBeLessThanOrEqual(2);
  });

  it("plays on if the memory can't be reached", async () => {
    const { store } = useStore();
    store.seen = () => Promise.reject(new Error("down"));
    store.markSeen = () => Promise.reject(new Error("down"));
    const { code } = await show(1);
    expect(code).toMatch(/^[A-Z]{4}$/);
  });
});

describe("rooms and seats", () => {
  beforeEach(() => void useStore());

  it("creates a room with a four-letter code and a host token", async () => {
    const { code, hostToken } = await createRoom("1.1.1.1");
    expect(code).toMatch(/^[BCDFGHJKLMNPQRSTVWXZ]{4}$/);
    expect(hostToken.length).toBeGreaterThanOrEqual(32);
    const view = await getView(code, "host", hostToken);
    expect(view.me.kind).toBe("host");
    expect(view.stage).toBe("lobby");
  });

  it("never stores a token in the clear", async () => {
    const { store } = useStore();
    const { code, hostToken, seats } = await room(2);
    const saved = JSON.stringify((await store.fetch(code))!.state);
    expect(saved).not.toContain(hostToken);
    for (const s of seats) expect(saved).not.toContain(s.token);
  });

  it("treats a missing or wrong token as a guest who can only watch", async () => {
    const { code, hostToken } = await room(3);
    expect((await getView(code, null, null)).me.kind).toBe("guest");
    expect((await getView(code, "host", "x".repeat(32))).me.kind).toBe("guest");
    const err = await failure(act(code, "x".repeat(32), { type: "start", tv: SHOW_EDITION }));
    expect(err.status).toBe(403);
    // The real host token still works afterwards.
    expect((await getView(code, "host", hostToken)).me.kind).toBe("host");
  });

  it("stops a player from pressing host buttons", async () => {
    const { code, seats } = await room(3);
    const err = await failure(act(code, seats[0].token, { type: "start", tv: SHOW_EDITION }));
    expect(err.status).toBe(403);
    expect(err.code).toBe("forbidden");
  });

  it("numbers duplicate names while the first phone is still connected", async () => {
    const { code } = await createRoom("1.1.1.1");
    const a = await seat(code, "Sam");
    const b = await seat(code, "sam");
    expect(b.id).not.toBe(a.id);
    const view = await getView(code, b.id, b.token);
    expect(view.players.map((p) => p.name)).toEqual(["Sam", "sam 2"]);
  });

  it("gives a seat back by name once its phone has gone quiet, and retires the old token", async () => {
    const { clock } = useStore();
    const { code, hostToken } = await createRoom("1.1.1.1");
    const first = await seat(code, "Dana");
    await seat(code, "Eli");
    clock.now += RECLAIM_MS + 1;
    const again = await joinRoom(code, "Dana", "1.1.1.1");
    expect(again.how).toBe("reclaimed");
    expect(again.playerId).toBe(first.id);
    expect(again.token).not.toBe(first.token);
    const view = await getView(code, "host", hostToken);
    expect(view.players).toHaveLength(2);
    const err = await failure(act(code, first.token, { type: "avatar" }));
    expect(err.status).toBe(403);
    await act(code, again.token, { type: "avatar" });
  });

  it("shows who is connected, based on verified check-ins only", async () => {
    const { clock } = useStore();
    const { code, hostToken, seats } = await room(2);
    clock.now += PRESENCE_MS + 1;
    // Seat 0 checks in properly; someone tries to check in for seat 1 with the wrong token.
    await getView(code, seats[0].id, seats[0].token);
    await getView(code, seats[1].id, seats[0].token);
    const view = await getView(code, "host", hostToken);
    expect(view.players.find((p) => p.id === seats[0].id)!.connected).toBe(true);
    expect(view.players.find((p) => p.id === seats[1].id)!.connected).toBe(false);
  });

  it("returns 404 for unknown rooms and rate-limits code guessing", async () => {
    const err = await failure(joinRoom("ZZZZ", "Nosy", "9.9.9.9"));
    expect(err.status).toBe(404);
    // Asking for the same room again is somebody waiting for it, not somebody guessing.
    for (let i = 0; i < 25; i++) expect((await failure(joinRoom("ZZZZ", "Nosy", "9.9.9.9"))).status).toBe(404);
    let last = err;
    for (let i = 0; i < 25; i++) last = await failure(joinRoom(`ZZ${"BCDFG"[i % 5]}${"BCDFG"[Math.floor(i / 5)]}`, "Nosy", "9.9.9.9"));
    for (let i = 0; i < 25; i++) last = await failure(joinRoom(`YY${"BCDFG"[i % 5]}${"BCDFG"[Math.floor(i / 5)]}`, "Nosy", "9.9.9.9"));
    expect(last.status).toBe(429);
    // Another address is unaffected.
    expect((await failure(joinRoom("ZZZZ", "Nosy", "8.8.8.8"))).status).toBe(404);
  });

  it("rate-limits room creation per address", async () => {
    for (let i = 0; i < 12; i++) await createRoom("7.7.7.7");
    expect((await failure(createRoom("7.7.7.7"))).status).toBe(429);
    await createRoom("7.7.7.8");
  });

  it("expires idle rooms and cleans them up", async () => {
    const { clock } = useStore();
    const { code, hostToken } = await room(1);
    clock.now += ROOM_TTL_SECONDS * 1000 - 5_000;
    await getView(code, "host", hostToken); // reading alone does not keep a room alive
    clock.now += 10_000;
    expect((await failure(getView(code, "host", hostToken))).status).toBe(404);
    const other = await createRoom("1.1.1.1");
    clock.now += ROOM_TTL_SECONDS * 1000 + 1;
    expect(await cleanup()).toBe(1);
    expect((await failure(getView(other.code, null, null))).status).toBe(404);
  });

  it("keeps a room alive while people are playing", async () => {
    const { clock } = useStore();
    const { code, hostToken, seats } = await room(3);
    for (let i = 0; i < 6; i++) {
      clock.now += ROOM_TTL_SECONDS * 1000 - 60_000;
      await act(code, seats[0].token, { type: "avatar" });
    }
    expect((await getView(code, "host", hostToken)).stage).toBe("lobby");
  });
});

describe("a room opened from a phone, without a TV", () => {
  it("gives that phone the first seat, and puts it in charge", async () => {
    useStore();
    const { code, seat: mine } = await service.createRoom("10.0.0.1", { pocket: true, first: { name: "Player1", avatar: 4 } });
    expect(mine).toMatchObject({ id: "p1", name: "Player1" });
    const view = (await service.getScreen(code, mine!.id, mine!.token)).room;
    expect(view).toMatchObject({ pocket: true, stage: "shelf", me: { id: "p1", canDrive: true } });
    expect(view.people).toMatchObject([{ id: "p1", name: "Player1", avatar: 4, lead: true }]);
    const second = await seat(code, "Player2");
    expect((await service.getScreen(code, second.id, second.token)).room.me.canDrive).toBe(false);
  });

  it("gives a TV no seat, and turns down a game that needs one", async () => {
    useStore();
    expect(await service.createRoom("10.0.0.1")).not.toHaveProperty("seat");
    const err = await failure(service.createRoom("10.0.0.1", { game: "trust-issues", pocket: true, first: { name: "Player1" } }));
    expect(err).toMatchObject({ status: 400, message: "Trust Issues needs a TV." });
  });
});

describe("concurrency and retries", () => {
  it("records ten lies sent at the same instant and moves on exactly once", async () => {
    useStore(4);
    const { code, hostToken, seats } = await room(10);
    const view = await toFirstWrite(code, hostToken, seats);
    const results = await Promise.all(
      seats.map((s) => act(code, s.token, { type: "lie", seq: view.seq, text: `lie by ${s.name}` })),
    );
    expect(results.every((r) => r.changed)).toBe(true);
    const after = await getView(code, "host", hostToken);
    expect(after.round!.kind).toBe("fib");
    expect(after.round!.step).toBe("pick");
    expect(after.seq).toBe(view.seq + 1);
    // The truth plus ten distinct lies.
    expect((after.round as { options?: unknown[] }).options).toHaveLength(11);
  });

  it("treats a repeated submission as a harmless no-op", async () => {
    useStore();
    const { code, hostToken, seats } = await room(3);
    const view = await toFirstWrite(code, hostToken, seats);
    const first = await act(code, seats[0].token, { type: "lie", seq: view.seq, text: "moon cheese" });
    const retry = await act(code, seats[0].token, { type: "lie", seq: view.seq, text: "something else" });
    expect(first.changed).toBe(true);
    expect(retry.changed).toBe(false);
    expect((retry.view.round as { my?: { lie?: string } }).my!.lie).toBe("MOON CHEESE");
  });

  it("turns away an answer that arrives after the step has moved on", async () => {
    useStore();
    const { code, hostToken, seats } = await room(3);
    const view = await toFirstWrite(code, hostToken, seats);
    await act(code, hostToken, { type: "skip", seq: view.seq });
    const err = await failure(act(code, seats[0].token, { type: "lie", seq: view.seq, text: "too late" }));
    expect(err.status).toBe(409);
    expect(err.code).toBe("stale");
  });

  it("advances once when the host's Next arrives twice", async () => {
    useStore(3);
    const { code, hostToken } = await room(3);
    await act(code, hostToken, { type: "settings", patch: { prophecy: false } });
    const started = (await act(code, hostToken, { type: "start", tv: SHOW_EDITION })).view;
    expect(started.stage).toBe("opening");
    const [a, b, c] = await Promise.all([
      act(code, hostToken, { type: "next", seq: started.seq }),
      act(code, hostToken, { type: "next", seq: started.seq }),
      act(code, hostToken, { type: "next", seq: started.seq }),
    ]);
    expect([a, b, c].filter((r) => r.changed)).toHaveLength(1);
    expect((await getView(code, "host", hostToken)).seq).toBe(started.seq + 1);
  });

  it("only lets the clock end a step once it has really run out", async () => {
    const { clock } = useStore();
    const { code, hostToken, seats } = await room(3);
    const view = await toFirstWrite(code, hostToken, seats);
    const early = await act(code, seats[1].token, { type: "tick", seq: view.seq });
    expect(early.changed).toBe(false);
    clock.now = view.deadline! + 1;
    const late = await act(code, seats[1].token, { type: "tick", seq: view.seq });
    expect(late.changed).toBe(true);
    expect(late.view.round!.step).toBe("pick");
  });
});

describe("whole games through the service", () => {
  for (const [players, length] of [
    [3, "short"],
    [6, "full"],
    [10, "full"],
  ] as const) {
    it(`${players} bots finish a ${length} game using only their own views`, async () => {
      const { clock } = useStore(1);
      const { code, hostToken, seats } = await room(players);
      await act(code, hostToken, { type: "settings", patch: { length } });
      const pick = makePick(seededRng(players * 7 + 1));
      let hostView = await getView(code, "host", hostToken);
      let guard = 0;
      while (hostView.stage !== "done") {
        if (guard++ > 400) throw new Error(`stuck at ${hostView.stage}/${hostView.round?.kind}/${hostView.round?.step}`);
        const move = hostMove(hostView);
        if (move) {
          hostView = (await act(code, hostToken, move)).view;
          continue;
        }
        if (hostView.fuse) {
          // Nobody is told how long the fuse is, so the TV just keeps asking.
          clock.now += 1500;
          hostView = (await act(code, hostToken, { type: "tick", seq: hostView.seq })).view;
          if (!hostView.fuse) continue;
        }
        // Everyone with something to do answers at the same moment.
        const views = await Promise.all(seats.map((s) => getView(code, s.id, s.token)));
        const moves = views.map((v, i) => ({ seat: seats[i], move: playerMove(v, pick) })).filter((m) => m.move);
        if (moves.length === 0) {
          // Only the oath in the Lie Detector is left standing for a moment after the last answer.
          if (hostView.round?.kind !== "detector" || hostView.deadline === null) throw new Error("room is waiting on players but no bot has a move");
          clock.now = hostView.deadline + 1;
          hostView = (await act(code, hostToken, { type: "tick", seq: hostView.seq })).view;
          continue;
        }
        await Promise.allSettled(moves.map((m) => act(code, m.seat.token, m.move!)));
        hostView = await getView(code, "host", hostToken);
      }
      const final = hostView.beats.at(-1);
      expect(final?.t).toBe("winner");
      expect(hostView.players.filter((p) => p.role === "player")).toHaveLength(players);
      expect(hostView.players.some((p) => p.score > 0)).toBe(true);
    });
  }
});

describe("a screen from before an update", () => {
  it("is asked to reload instead of being given a show it can't draw", async () => {
    useStore();
    const { code, hostToken } = await room(3);
    const err = await failure(act(code, hostToken, { type: "start" }));
    expect(err.message).toContain("Reload this page");
    expect((await act(code, hostToken, { type: "start", tv: SHOW_EDITION })).view.stage).not.toBe("lobby");
  });
});
