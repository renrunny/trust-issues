/** Who sits where when somebody drops out, comes back, or falls asleep. */

import { describe, expect, it } from "vitest";
import { seededRng } from "@/game/rng";
import meta from "@/games/lowball/meta";
import lowball from "@/games/lowball/rules";
import { hubReduce, joinRoom, newRoom, playMove, type HubActor, type HubCtx, type Room } from "@/hub/room";
import { wakeAt } from "@/hub/table";
import type { HubAction } from "@/hub/types";
import { TestTable } from "./harness";

const HOST: HubActor = { kind: "host" };

/** A room with everybody awake, unless told otherwise. */
class Night {
  now = 1_700_000_000_000;
  room: Room = newRoom("ABCD", "host", this.now);
  asleep = new Set<string>();

  ctx(): HubCtx {
    this.now += 1000;
    const presence = Object.fromEntries(this.room.players.map((p) => [p.id, this.asleep.has(p.id) ? 0 : this.now]));
    return { now: this.now, rng: seededRng(this.now), presence };
  }
  join(name: string): string {
    const res = joinRoom(this.room, { name, tokenHash: `t:${name}:${this.now}` }, lowball, this.ctx());
    if (!res.ok) throw new Error(res.message);
    this.room = res.room;
    return res.playerId;
  }
  do(action: HubAction, actor = HOST): void {
    const res = hubReduce(this.room, actor, action, lowball, this.ctx());
    if (!res.ok) throw new Error(res.message);
    this.room = res.room;
  }
  leave(id: string): void {
    this.do({ do: "leave" }, { kind: "player", id });
  }
  play(): void {
    this.do({ do: "open", game: "lowball" });
    this.do({ do: "start" });
  }
  finish(): void {
    for (let i = 0; i < 100 && !this.room.table!.results; i++) this.do({ do: "skip", step: lowball.step(this.room.table!.state as never) });
    expect(this.room.table!.results).toBeTruthy();
  }
  get chairs(): string[] {
    return this.room.table!.seats.map((s) => s.id);
  }
}

describe("coming back to a chair", () => {
  it("gives it back to whoever left in the middle of a game, with everything in it", () => {
    const n = new Night();
    const [, bo] = ["Ana", "Bo", "Cy"].map((x) => n.join(x));
    n.play();
    const sent = playMove(n.room, bo, { step: lowball.step(n.room.table!.state as never), move: { type: "pick", n: 2 } }, lowball, n.ctx());
    if (!sent.ok) throw new Error(sent.message);
    n.room = sent.room;
    n.leave(bo);
    expect(n.room.table!.seats[1]).toMatchObject({ gone: true, was: { name: "Bo" } });

    expect(n.join("bo")).toBe(bo);
    expect(n.room.table!.seats[1]).toEqual({ id: bo });
    expect(n.room.players).toHaveLength(3);
    expect((n.room.table!.state as { picks: Record<string, number> }).picks[bo]).toBe(2);
  });

  it("doesn't hand a chair to a stranger, or one from a game that is over", () => {
    const n = new Night();
    const [, bo] = ["Ana", "Bo", "Cy"].map((x) => n.join(x));
    n.play();
    n.leave(bo);
    expect(n.join("Zed")).not.toBe(bo);
    n.finish();
    expect(n.join("Bo")).not.toBe(bo);
  });
});

describe("playing again", () => {
  it("keeps everyone in their chair and puts the newcomer in the empty one", () => {
    const n = new Night();
    const [ana, bo, cy, dee] = ["Ana", "Bo", "Cy", "Dee"].map((x) => n.join(x));
    n.play();
    expect(n.chairs).toEqual([ana, bo, cy, dee]);
    n.leave(bo);
    const eli = n.join("Eli");
    n.finish();
    n.do({ do: "again" });
    expect(n.chairs).toEqual([ana, eli, cy, dee]);
  });

  it("still lets whoever watched sit down before anyone plays twice", () => {
    const n = new Night();
    const ids = Array.from({ length: 11 }, (_, i) => n.join(`Player ${i + 1}`));
    n.play();
    expect(n.chairs).toEqual(ids.slice(0, 10));
    n.finish();
    n.do({ do: "again" });
    // The eleventh takes the chair of the one who sits this one out.
    expect(n.chairs).toEqual([...ids.slice(0, 9), ids[10]]);
    n.finish();
    n.do({ do: "again" });
    expect(n.chairs).toContain(ids[9]);
  });
});

describe("a phone that stays asleep", () => {
  it("gets twenty seconds once and seven from then on", () => {
    const t = new TestTable(meta, lowball, { people: 3 });
    // No clock, so that only the sleeping phone is being waited for.
    t.table.clock = null;
    const wait = (seen: number) => wakeAt(t.table, lowball, meta, { ...t.ctx(), presence: { ...t.presence, p2: seen }, now: t.now })! - t.table.stepAt;
    t.move("p1", { type: "pick", n: 1 });
    t.move("p3", { type: "pick", n: 2 });
    expect(wait(t.table.stepAt)).toBe(20_000);
    expect(wait(t.table.stepAt - 10_000)).toBe(20_000);
    expect(wait(t.table.stepAt - 30_000)).toBe(7_000);
    // Back in somebody's hand: the full time again.
    expect(wait(t.table.stepAt + 5_000)).toBe(25_000);
  });

  it("isn't waited for again until it has been heard from", () => {
    const t = new TestTable(meta, lowball, { people: 3 });
    t.table.clock = null;
    t.asleep.add("p2");
    const wait = () => wakeAt(t.table, lowball, meta, t.ctx())! - t.table.stepAt;
    const round = () => {
      const { step } = t;
      t.move("p1", { type: "pick", n: 1 });
      t.move("p3", { type: "pick", n: 2 });
      const waited = wait();
      while (t.step === step) t.pass();
      while (!lowball.waiting(t.table.state as never).length && !t.over) t.pass();
      t.table.clock = null;
      return waited;
    };
    expect(round()).toBeGreaterThan(5000);
    expect(round()).toBeLessThan(2500);
    t.asleep.delete("p2");
    t.ctx();
    t.move("p1", { type: "pick", n: 1 });
    t.move("p3", { type: "pick", n: 2 });
    expect(wait()).toBeGreaterThanOrEqual(20_000);
  });
});
