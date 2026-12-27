/** Rooms without a TV: the phones are all there is, and whoever is in charge does what the TV would. */

import { describe, expect, it } from "vitest";
import { seededRng } from "@/game/rng";
import { gameMeta, shelfFor } from "@/games/registry";
import lowball from "@/games/lowball/rules";
import type { GameMeta } from "@/hub/contract";
import { metaFor, playable, pocketMeta } from "@/hub/facts";
import { buildRoomView, hubReduce, joinRoom, newRoom, playMove, type AnyRules, type HubActor, type HubCtx, type HubResult, type Room } from "@/hub/room";
import type { HubAction, RoomView } from "@/hub/types";

const T0 = 1_700_000_000_000;
const rules = lowball as AnyRules;

class Bar {
  now = T0;
  rng = seededRng(7);
  presence: Record<string, number> = {};
  asleep = new Set<string>();
  room: Room;

  constructor(people: number, pocket = true) {
    this.room = newRoom("BCDF", "host-hash", T0, undefined, pocket);
    for (let i = 0; i < people; i++) {
      const res = joinRoom(this.room, { name: ["Ana", "Bo", "Cy", "Dee", "Eli"][i], tokenHash: `t${i}` }, null, this.ctx());
      if (!res.ok) throw new Error(res.message);
      this.room = res.room;
    }
  }
  ctx(): HubCtx {
    for (const p of this.room?.players ?? []) if (!this.asleep.has(p.id)) this.presence[p.id] = this.now;
    return { now: this.now, rng: this.rng, presence: this.presence };
  }
  take(res: HubResult): HubResult {
    if (res.ok) this.room = res.room;
    return res;
  }
  ask(who: string, action: HubAction): HubResult {
    const actor: HubActor = who === "host" ? { kind: "host" } : { kind: "player", id: who };
    return this.take(hubReduce(this.room, actor, action, rules, this.ctx()));
  }
  pick(who: string, n: number): HubResult {
    return this.take(playMove(this.room, who, { step: rules.step(this.room.table!.state), move: { type: "pick", n } }, rules, this.ctx()));
  }
  see(who: string | null): RoomView {
    return buildRoomView(this.room, who === null ? null : who === "host" ? { kind: "host" } : { kind: "player", id: who }, rules, { ...this.ctx(), version: 1 });
  }
  started(): this {
    this.ask("p1", { do: "open", game: "lowball" });
    const res = this.ask("p1", { do: "start" });
    if (!res.ok) throw new Error(res.message);
    return this;
  }
}

describe("a game's numbers without a TV", () => {
  const base = { id: "x", title: "X", tagline: "With a TV", players: { min: 2, max: 10, best: 5 }, minutes: 10, howto: ["a"] } as GameMeta;

  it("fills in what the game leaves out", () => {
    const meta = { ...base, pocket: { players: { max: 8 }, tagline: "Without" } };
    expect(pocketMeta(meta)).toMatchObject({ players: { min: 2, max: 8, best: 5 }, minutes: 10, howto: ["a"], tagline: "Without" });
    expect(metaFor(meta, false)).toBe(meta);
  });

  it("knows which rooms a game is for", () => {
    expect([playable(base, false), playable(base, true)]).toEqual([true, false]);
    expect([playable({ ...base, pocket: true }, false), playable({ ...base, pocket: true }, true)]).toEqual([true, true]);
    expect([playable({ ...base, pocket: { only: true } }, false), playable({ ...base, pocket: { only: true } }, true)]).toEqual([false, true]);
    expect(pocketMeta(base)).toBeNull();
  });

  it("puts only those games on the shelf, with those numbers", () => {
    expect(shelfFor(true, true).find((m) => m.id === "lowball")!.players.max).toBe(8);
    expect(shelfFor(false, true).find((m) => m.id === "lowball")!.players.max).toBe(gameMeta("lowball")!.players.max);
    expect(shelfFor(true, true).every((m) => m.pocket)).toBe(true);
  });
});

describe("a room without a TV", () => {
  it("is run from the phone of whoever is in charge", () => {
    const bar = new Bar(3);
    expect(bar.see("p1").pocket).toBe(true);
    expect(bar.see("p1").me.canDrive).toBe(true);
    for (const action of [
      { do: "open", game: "lowball" },
      { do: "option", key: "rounds", value: 8 },
      { do: "bots", count: 1 },
      { do: "shuffle" },
      { do: "start" },
      { do: "pause" },
      { do: "resume" },
      { do: "kick", pid: "p3" },
      { do: "shelf" },
      { do: "lead", pid: "p2" },
    ] as HubAction[]) {
      const res = bar.ask("p1", action);
      expect(res.ok && res.changed, action.do).toBe(true);
    }
    expect(bar.ask("p1", { do: "open", game: "lowball" }).ok).toBe(false);
    expect(bar.ask("p2", { do: "open", game: "lowball" }).ok).toBe(true);
  });

  it("turns down games that need a TV", () => {
    const bar = new Bar(3);
    expect(bar.ask("p1", { do: "open", game: "trust-issues" })).toMatchObject({ ok: false, message: "Trust Issues needs a TV." });
    expect(bar.ask("p2", { do: "vote", game: "trust-issues" })).toMatchObject({ ok: true, changed: false });
  });

  it("sends every player the table as the TV would show it, and nobody else", () => {
    const bar = new Bar(2).started();
    bar.pick("p1", 2);
    const mine = bar.see("p1").table!;
    expect(mine.tv).toMatchObject({ in: ["p1"] });
    expect(JSON.stringify(bar.see("p2").table)).not.toContain('"mine"');
    expect(bar.see("host").table).not.toHaveProperty("tv");
    const home = new Bar(2, false).started();
    expect(home.see("p1").table).not.toHaveProperty("tv");
  });

  it("seats people in the order they sit along the bar", () => {
    const bar = new Bar(4);
    expect(bar.ask("p2", { do: "order", ids: ["p3", "p1", "p4", "p2"] }).ok).toBe(false);
    bar.ask("p1", { do: "order", ids: ["p3", "p1", "p9", "p4", "p3", "p2"] });
    bar.ask("p1", { do: "open", game: "lowball" });
    expect(bar.see("p1").box!.seats.map((s) => s.id)).toEqual(["p3", "p1", "p4", "p2"]);
    bar.ask("p1", { do: "start" });
    expect(bar.room.table!.seats.map((s) => s.id)).toEqual(["p3", "p1", "p4", "p2"]);
    expect(bar.ask("p1", { do: "order", ids: ["p1", "p2"] })).toMatchObject({ ok: false, code: "not_now" });
  });
});

describe("carry on", () => {
  // Lowball shows its numbers for six seconds. For this it wants eight, which counts as something to read.
  const long = { ...rules, timeout: rules.timeout, move: (s: never, me: string, m: never, table: never) => {
    const next = rules.move(s, me, m, table);
    if ((next as { phase?: string }).phase === "show") (table as { timer(n: number): void }).timer(8);
    return next;
  } } as AnyRules;
  const show = (people: number, pocket = true) => {
    const bar = new Bar(people, pocket).started();
    for (let i = 1; i <= people; i++) bar.take(playMove(bar.room, `p${i}`, { step: "pick:1", move: { type: "pick", n: i } }, long, bar.ctx()));
    return bar;
  };

  it("gives people longer to read, and goes on once all of them have tapped", () => {
    const bar = show(3);
    expect(bar.room.table!.clock!.total).toBe(16_000);
    expect(bar.see("p1").table!.carryOn).toEqual({ ids: [], of: 3 });
    bar.ask("p1", { do: "carryOn", step: "show:1" });
    expect(bar.ask("p1", { do: "carryOn", step: "show:1" })).toMatchObject({ changed: false });
    bar.ask("p2", { do: "carryOn", step: "show:1" });
    expect(bar.see("p3").table!.carryOn).toEqual({ ids: ["p1", "p2"], of: 3 });
    expect(bar.see("p3").table!.step).toBe("show:1");
    bar.ask("p3", { do: "carryOn", step: "show:1" });
    expect(bar.see("p3").table).toMatchObject({ step: "pick:2", carryOn: null });
  });

  it("doesn't wait for a phone that has gone dark, and ignores a tap that comes late", () => {
    const bar = show(3);
    bar.asleep.add("p3");
    // The computer that filled a chair has nothing to read either.
    bar.now += 15_500;
    bar.ask("p1", { do: "carryOn", step: "show:1" });
    bar.ask("p2", { do: "carryOn", step: "show:1" });
    expect(bar.see("p1").table!.step).toBe("pick:2");
    expect(bar.ask("p1", { do: "carryOn", step: "show:1" })).toMatchObject({ ok: true, changed: false });
  });

  it("is for rooms without a TV", () => {
    const home = show(3, false);
    expect(home.room.table!.clock!.total).toBe(8_000);
    expect(home.see("p1").table!.carryOn).toBeNull();
    expect(home.ask("p1", { do: "carryOn", step: "show:1" })).toMatchObject({ ok: true, changed: false });
  });
});
