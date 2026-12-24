/** The room: one set of people, many games. Driven through the pure functions, with the sample game. */

import { describe, expect, it } from "vitest";
import { joinRoom as joinOldGame, newGame } from "@/game/engine";
import { seededRng } from "@/game/rng";
import lowball from "@/games/lowball/rules";
import { asRoom, buildRoomView, crownsFor, hubReduce, joinRoom, newRoom, playMove, present, type AnyRules, type HubActor, type HubCtx, type Room } from "@/hub/room";
import type { HubAction } from "@/hub/types";

const T0 = 1_700_000_000_000;
const HOST: HubActor = { kind: "host" };
const rulesFor = (id: string): AnyRules | null => (id === "lowball" ? lowball : null);

/** A room with a hand on its clock. */
class Night {
  now = T0;
  room: Room = newRoom("BCDF", "host-hash", T0);
  presence: Record<string, number> = {};
  private rng = seededRng(7);

  ctx(): HubCtx {
    return { now: this.now, rng: this.rng, presence: { ...this.presence } };
  }
  rules() {
    return this.room.gameId ? rulesFor(this.room.gameId) : null;
  }
  join(name: string, more: { profileId?: string; takeOver?: boolean } = {}) {
    const res = joinRoom(this.room, { name, tokenHash: `t:${name}:${this.now}`, ...more }, this.rules(), this.ctx());
    if (res.ok) {
      this.room = res.room;
      this.presence[res.playerId] = this.now;
    }
    return res;
  }
  /** Everybody's phone checks in, except those named. */
  pass(ms: number, asleep: string[] = []) {
    this.now += ms;
    for (const p of present(this.room)) if (!asleep.includes(p.id)) this.presence[p.id] = this.now;
  }
  ask(actor: HubActor | string, action: HubAction) {
    const who: HubActor = typeof actor === "string" ? { kind: "player", id: actor } : actor;
    const rules = action.do === "open" ? rulesFor(action.game) : this.rules();
    const res = hubReduce(this.room, who, action, rules, this.ctx());
    if (res.ok) this.room = res.room;
    return res;
  }
  move(id: string, n: number) {
    const step = this.rules()!.step(this.room.table!.state);
    const res = playMove(this.room, id, { step, move: { type: "pick", n }, tag: `${id}:${step}` }, this.rules(), this.ctx());
    if (res.ok) this.room = res.room;
    return res;
  }
  view(actor: HubActor | null = HOST) {
    return buildRoomView(this.room, actor, this.rules(), { ...this.ctx(), version: 1 });
  }
  /** Skips the running game to its end, with one real move first if `moves`. */
  finish(moves: Record<string, number> = {}) {
    for (const [id, n] of Object.entries(moves)) expect(this.move(id, n).ok).toBe(true);
    for (let i = 0; i < 80 && !this.room.table!.results; i++) this.ask(HOST, { do: "skip", step: this.rules()!.step(this.room.table!.state) });
    expect(this.room.table!.results).not.toBeNull();
  }
}

function night(...names: string[]) {
  const n = new Night();
  for (const name of names) {
    n.join(name);
    n.now += 1000;
  }
  return n;
}

describe("a night in one room", () => {
  it("keeps everybody while the games change, and adds up their crowns", () => {
    const n = night("Ana", "Bo", "Cy");
    n.ask(HOST, { do: "open", game: "lowball" });
    expect(n.room.stage).toBe("box");
    expect(n.view().box?.seats.map((s) => s.name)).toEqual(["Ana", "Bo", "Cy"]);
    expect(n.ask(HOST, { do: "start" }).ok).toBe(true);
    // Ana alone on 3, the others share 1.
    n.finish({ p1: 3, p2: 1, p3: 1 });
    expect(n.view().people.map((p) => [p.name, p.crowns, p.wins])).toEqual([
      ["Ana", 3, 1],
      ["Bo", 1, 0],
      ["Cy", 1, 0],
    ]);
    n.ask(HOST, { do: "shelf" });
    n.ask(HOST, { do: "open", game: "trust-issues" });
    expect(n.room.stage).toBe("show");
    expect(n.room.show!.players.map((p) => [p.id, p.name])).toEqual([
      ["p1", "Ana"],
      ["p2", "Bo"],
      ["p3", "Cy"],
    ]);
    n.ask(HOST, { do: "shelf" });
    expect(n.view().people.map((p) => p.crowns)).toEqual([3, 1, 1]);
    expect(n.view().night).toHaveLength(1);
  });

  it("counts a finished game once, however often it is looked at", () => {
    const n = night("Ana", "Bo");
    n.ask(HOST, { do: "open", game: "lowball" });
    n.ask(HOST, { do: "start" });
    n.finish({ p1: 2 });
    for (let i = 0; i < 5; i++) n.ask(HOST, { do: "tick" });
    expect(n.room.night).toHaveLength(1);
    expect(n.view().people[0].crowns).toBe(3);
  });

  it("gives nobody anything for a game that nobody played", () => {
    const n = night("Ana", "Bo");
    n.ask(HOST, { do: "open", game: "lowball" });
    n.ask(HOST, { do: "start" });
    n.finish();
    expect(n.view().people.map((p) => p.crowns)).toEqual([0, 0]);
    expect(n.view().people.map((p) => p.wins)).toEqual([0, 0]);
  });

  it("doesn't count a game that was stopped", () => {
    const n = night("Ana", "Bo");
    n.ask(HOST, { do: "open", game: "lowball" });
    n.ask(HOST, { do: "start" });
    n.move("p1", 1);
    expect(n.ask(HOST, { do: "shelf" }).ok).toBe(true);
    expect(n.room.night).toHaveLength(0);
    expect(n.room.table).toBeNull();
  });
});

describe("who is in charge", () => {
  it("is the first one in, and passes on when they leave", () => {
    const n = night("Ana", "Bo", "Cy");
    expect(n.view().people.filter((p) => p.lead).map((p) => p.name)).toEqual(["Ana"]);
    n.ask("p1", { do: "leave" });
    expect(n.view().people.filter((p) => p.lead).map((p) => p.name)).toEqual(["Bo"]);
  });

  it("lets only the TV and the one in charge run things", () => {
    const n = night("Ana", "Bo");
    for (const action of [{ do: "open", game: "lowball" }, { do: "shelf" }, { do: "start" }, { do: "kick", pid: "p1" }, { do: "lead", pid: "p2" }] as HubAction[]) {
      const res = n.ask("p2", action);
      expect([action.do, res.ok]).toEqual([action.do, false]);
    }
    expect(n.ask("p1", { do: "open", game: "lowball" }).ok).toBe(true);
    // Anyone may say what they want to play.
    n.ask("p1", { do: "shelf" });
    expect(n.ask("p2", { do: "vote", game: "lowball" }).ok).toBe(true);
    expect(n.view().people[1].wants).toBe("lowball");
  });

  it("gives the show's remote to whoever fetched it from their phone", () => {
    const n = night("Ana", "Bo", "Cy");
    n.ask("p1", { do: "open", game: "trust-issues" });
    expect(n.room.show!.players.map((p) => !!p.remote)).toEqual([true, false, false]);
  });
});

describe("coming and going", () => {
  it("gives a seat back by name once the old phone has gone quiet", () => {
    const n = night("Ana", "Bo");
    expect(n.join("ana")).toMatchObject({ ok: true, playerId: "p3" });
    expect(n.view().people.map((p) => p.name)).toEqual(["Ana", "Bo", "ana 2"]);
    n.pass(60_000, ["p2"]);
    expect(n.join("BO")).toMatchObject({ ok: true, playerId: "p2", how: "reclaimed" });
  });

  it("asks before moving somebody from the house to another phone", () => {
    const n = night("Ana");
    const first = n.join("Bo", { profileId: "x1" });
    expect(n.join("Bo", { profileId: "x1" })).toMatchObject({ ok: false, code: "here" });
    expect(n.join("Bo", { profileId: "x1", takeOver: true })).toMatchObject({ ok: true, playerId: first.ok && first.playerId });
  });

  it("doesn't let a guest take the seat of somebody from the house by typing their name", () => {
    const n = night("Ana");
    n.join("Bo", { profileId: "x1" });
    n.pass(120_000, ["p2"]);
    expect(n.join("Bo")).toMatchObject({ ok: true, playerId: "p3" });
  });

  it("keeps tonight's crowns for somebody who leaves and comes back", () => {
    const n = night("Ana", "Bo");
    n.ask(HOST, { do: "open", game: "lowball" });
    n.ask(HOST, { do: "start" });
    n.finish({ p1: 2 });
    n.ask(HOST, { do: "shelf" });
    n.ask("p1", { do: "leave" });
    n.pass(60_000);
    n.join("Ana");
    expect(n.view().people.find((p) => p.name === "Ana")?.crowns).toBe(3);
  });

  it("seats whoever watched the last game first in the next one", () => {
    const n = night(...Array.from({ length: 12 }, (_, i) => `P${i + 1}`));
    n.ask(HOST, { do: "open", game: "lowball" });
    expect(n.view().box!.seats).toHaveLength(10);
    n.ask(HOST, { do: "start" });
    n.finish({ p1: 1 });
    n.pass(1000);
    n.ask(HOST, { do: "again" });
    const seated = n.view().table!.seats.map((s) => s.id);
    expect(seated).toContain("p11");
    expect(seated).toContain("p12");
    expect(seated).toHaveLength(10);
  });

  it("leaves out people who are sitting out", () => {
    const n = night("Ana", "Bo", "Cy");
    n.ask("p2", { do: "sit", out: true });
    n.ask(HOST, { do: "open", game: "lowball" });
    // The computer makes up the numbers.
    expect(n.view().box!.seats.map((s) => (s.bot ? "bot" : s.name))).toEqual(["Ana", "Cy", "bot"]);
  });
});

describe("crowns", () => {
  it("pays 3, 2 and 1, and only 1 for coming last", () => {
    const pay = (places: number[]) => places.map((p) => crownsFor(p, places));
    expect(pay([1, 2])).toEqual([3, 1]);
    expect(pay([1, 2, 3])).toEqual([3, 2, 1]);
    expect(pay([1, 2, 3, 4])).toEqual([3, 2, 1, 1]);
    expect(pay([1, 1, 3, 3])).toEqual([3, 3, 1, 1]);
    expect(pay([1, 1, 3, 4])).toEqual([3, 3, 2, 1]);
  });
});

describe("rooms from before there was a hub", () => {
  it("carry on in the middle of the show", () => {
    let old = newGame("BCDF", "host-hash", T0);
    for (const name of ["Ana", "Bo", "Cy"]) {
      const res = joinOldGame(old, { name, tokenHash: `t:${name}`, now: T0, presence: {} });
      if (!res.ok) throw new Error(res.message);
      old = res.state;
    }
    const n = new Night();
    n.room = asRoom(JSON.parse(JSON.stringify(old)));
    expect(n.room.stage).toBe("show");
    expect(n.room.hostHash).toBe("host-hash");
    expect(n.room.players.map((p) => [p.id, p.tokenHash])).toEqual([
      ["p1", "t:Ana"],
      ["p2", "t:Bo"],
      ["p3", "t:Cy"],
    ]);
    n.pass(1000);
    expect(n.join("Dee")).toMatchObject({ ok: true, playerId: "p4" });
    expect(n.room.show!.players.map((p) => p.id)).toEqual(["p1", "p2", "p3", "p4"]);
    // Wrapped once, it is an ordinary room.
    expect(asRoom(n.room)).toBe(n.room);
  });
});
