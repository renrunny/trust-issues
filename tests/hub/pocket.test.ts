/** Rooms without a TV: the phones are all there is, and whoever is in charge does what the TV would. */

import { describe, expect, it } from "vitest";
import { PRESENCE_MS } from "@/game/constants";
import { seededRng } from "@/game/rng";
import { gameMeta, shelfFor } from "@/games/registry";
import lowball from "@/games/lowball/rules";
import yacht from "@/games/yacht/rules";
import type { GameMeta, Results } from "@/hub/contract";
import { asksRow, metaFor, playable, pocketMeta } from "@/hub/facts";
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
    for (const name of ["Ana", "Bo", "Cy", "Dee", "Eli", "Fay", "Gus", "Hal"].slice(0, people)) this.join(name);
  }
  join(name: string): void {
    const res = joinRoom(this.room, { name, tokenHash: `t-${name}` }, null, this.ctx());
    if (!res.ok) throw new Error(res.message);
    this.room = res.room;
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

describe("who sits next to whom", () => {
  const seats = (bar: Bar) => bar.see("p1").box!.seats.map((s) => s.id);

  it("knows nothing until somebody has said so, and asks again when somebody comes", () => {
    const bar = new Bar(3);
    expect(bar.see("p1")).toMatchObject({ row: ["p1", "p2", "p3"], rowSet: false });
    bar.ask("p1", { do: "order", ids: ["p2", "p3", "p1"] });
    expect(bar.see("p1")).toMatchObject({ row: ["p2", "p3", "p1"], rowSet: true });
    expect(bar.ask("p1", { do: "order", ids: ["p2", "p3", "p1"] })).toMatchObject({ ok: true, changed: false });
    bar.join("Dee");
    expect(bar.see("p1")).toMatchObject({ row: ["p2", "p3", "p1", "p4"], rowSet: false });
    expect(new Bar(3, false).see("p1")).toMatchObject({ row: [], rowSet: false });
  });

  it("keeps it for the whole night, and nobody slips into the chair of somebody who left", () => {
    const bar = new Bar(4);
    bar.ask("p1", { do: "order", ids: ["p3", "p1", "p4", "p2"] });
    bar.started();
    bar.ask("p1", { do: "shelf" });
    bar.ask("p1", { do: "kick", pid: "p4" });
    bar.join("Eli");
    bar.ask("p1", { do: "open", game: "lowball" });
    expect(seats(bar)).toEqual(["p3", "p1", "p2", "p5"]);
    bar.ask("p1", { do: "kick", pid: "p3" });
    expect(seats(bar)).toEqual(["p1", "p2", "p5"]);
  });

  it("shuffles for one game only", () => {
    const bar = new Bar(4);
    const row = ["p3", "p1", "p4", "p2"];
    bar.ask("p1", { do: "order", ids: row });
    bar.ask("p1", { do: "open", game: "lowball" });
    bar.ask("p1", { do: "swap", a: "p3", b: "p2" });
    expect(seats(bar)).toEqual(["p2", "p1", "p4", "p3"]);
    expect(bar.see("p1").row).toEqual(row);
    // Tapping it in again puts it right, even if it's the same as before.
    expect(bar.ask("p1", { do: "order", ids: row })).toMatchObject({ ok: true, changed: true });
    expect(seats(bar)).toEqual(row);
    bar.ask("p1", { do: "shuffle" });
    bar.ask("p1", { do: "shelf" });
    bar.ask("p1", { do: "open", game: "lowball" });
    expect(seats(bar)).toEqual(row);
  });

  it("is asked for by the games that are about it", () => {
    const base = gameMeta("lowball")!;
    expect(asksRow(base)).toBe(false);
    expect(asksRow({ ...base, pocket: { row: true } })).toBe(true);
  });
});

describe("when the phone in charge goes dark", () => {
  it("lets anybody step in for themselves, and only then", () => {
    const bar = new Bar(3);
    expect(bar.ask("p2", { do: "lead", pid: "p2" }).ok).toBe(false);
    bar.asleep.add("p1");
    bar.now += PRESENCE_MS + 1;
    expect(bar.ask("p2", { do: "lead", pid: "p3" }).ok).toBe(false);
    expect(bar.ask("p2", { do: "lead", pid: "p2" })).toMatchObject({ ok: true, changed: true });
    expect(bar.see("p2").people.filter((p) => p.lead).map((p) => p.id)).toEqual(["p2"]);
    expect(bar.see("p2").me.canDrive).toBe(true);
    // Back again, the first one is a player like the others.
    bar.asleep.delete("p1");
    expect(bar.ask("p1", { do: "lead", pid: "p1" }).ok).toBe(false);
  });

  it("stays with the TV where there is one", () => {
    const home = new Bar(3, false);
    home.asleep.add("p1");
    home.now += PRESENCE_MS + 1;
    expect(home.ask("p2", { do: "lead", pid: "p2" }).ok).toBe(false);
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
    expect(bar.see("p1").table!.carryOn).toEqual({ ids: [], left: 3 });
    bar.ask("p1", { do: "carryOn", step: "show:1" });
    expect(bar.ask("p1", { do: "carryOn", step: "show:1" })).toMatchObject({ changed: false });
    bar.ask("p2", { do: "carryOn", step: "show:1" });
    expect(bar.see("p3").table!.carryOn).toEqual({ ids: ["p1", "p2"], left: 1 });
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

  it("spares one at a table of five or six, and two at seven or eight", () => {
    for (const [people, taps] of [[4, 4], [5, 4], [6, 5], [7, 5], [8, 6]]) {
      const bar = show(people);
      for (let i = 1; i <= taps; i++) {
        expect(bar.see("p1").table, `${people} people, ${i - 1} taps`).toMatchObject({ step: "show:1", carryOn: { left: taps - i + 1 } });
        bar.ask(`p${i}`, { do: "carryOn", step: "show:1" });
      }
      expect(bar.see("p1").table!.step, `${people} people, ${taps} taps`).toBe("pick:2");
    }
  });

  it("asks for no more taps when somebody who has tapped goes dark", () => {
    const bar = show(5);
    for (const id of ["p1", "p2", "p3"]) bar.ask(id, { do: "carryOn", step: "show:1" });
    bar.asleep.add("p3");
    bar.now += 15_500;
    expect(bar.see("p1").table!.carryOn).toEqual({ ids: ["p1", "p2", "p3"], left: 1 });
  });

  it("turns the page by itself when the last phone it was waiting for goes dark", () => {
    for (const dark of [false, true]) {
      const bar = show(3);
      for (const id of ["p1", "p2"]) bar.ask(id, { do: "carryOn", step: "show:1" });
      if (dark) bar.asleep.add("p3");
      bar.now += 15_100;
      const { wake, step } = bar.see("p1").table!;
      expect(step).toBe("show:1");
      // Asleep: there is something to do right now. Awake: not before the time is up.
      expect(wake! <= bar.now).toBe(dark);
      expect(bar.ask("p1", { do: "tick", due: wake! })).toMatchObject({ ok: true, changed: dark });
      expect(bar.see("p1").table!.step).toBe(dark ? "pick:2" : "show:1");
    }
  });

  it("never turns a page that nobody has tapped, however many phones are dark", () => {
    const bar = show(3);
    for (const id of ["p2", "p3"]) bar.asleep.add(id);
    bar.now += 15_100;
    expect(bar.ask("p1", { do: "tick" })).toMatchObject({ ok: true, changed: false });
  });

  it("is for rooms without a TV", () => {
    const home = show(3, false);
    expect(home.room.table!.clock!.total).toBe(8_000);
    expect(home.see("p1").table!.carryOn).toBeNull();
    expect(home.ask("p1", { do: "carryOn", step: "show:1" })).toMatchObject({ ok: true, changed: false });
  });
});

describe("playing alone", () => {
  /** Yacht on your own, stopped after the first move with whatever ending is asked for. */
  const alone = (ending: Partial<Results>) => {
    const bar = new Bar(1);
    const over = { ...yacht, results: () => ({ places: [{ id: "p1", place: 1, score: 213 }], headline: "Ana finishes with 213 points", ...ending }) } as unknown as AnyRules;
    const take = (res: HubResult) => {
      if (!res.ok) throw new Error(res.message);
      bar.room = res.room;
    };
    take(hubReduce(bar.room, { kind: "player", id: "p1" }, { do: "open", game: "yacht" }, yacht as AnyRules, bar.ctx()));
    take(hubReduce(bar.room, { kind: "player", id: "p1" }, { do: "start" }, yacht as AnyRules, bar.ctx()));
    const table = bar.room.table!;
    expect(table.seats).toHaveLength(1);
    const view = buildRoomView(bar.room, { kind: "player", id: "p1" }, yacht as AnyRules, { ...bar.ctx(), version: 1 }).table!;
    const move = (yacht as AnyRules).bot(view.view, "p1", bar.rng, { ...view, pocket: true } as never);
    take(playMove(bar.room, "p1", { step: (yacht as AnyRules).step(table.state), move, tag: "one" }, over, bar.ctx()));
    return { entry: bar.room.night.at(-1)!, me: bar.room.players[0] };
  };

  it("is worth the crown for having played, and is nobody's win", () => {
    const { entry, me } = alone({});
    expect(entry).toMatchObject({ alone: true, places: [{ id: "p1", place: 2, score: 213, crowns: 1 }] });
    expect(me).toMatchObject({ games: 1, crowns: 1, wins: 0 });
  });

  it("is a win when the game says it was beaten, and none when it wasn't", () => {
    expect(alone({ together: "won" })).toMatchObject({ entry: { together: "won", alone: true, places: [{ place: 1, crowns: 3 }] }, me: { wins: 1 } });
    expect(alone({ together: "lost" })).toMatchObject({ entry: { together: "lost", alone: true, places: [{ place: 2, crowns: 1 }] }, me: { wins: 0 } });
  });

  it("is something else than playing against the computer", () => {
    const bar = new Bar(2).started();
    expect(bar.room.table!.seats.length).toBeGreaterThan(2);
    for (let i = 0; i < 200 && !bar.room.table!.results; i++) {
      for (const id of ["p1", "p2"]) bar.pick(id, 1);
      bar.now += 60_000;
      bar.ask("p1", { do: "tick" });
    }
    expect(bar.room.night.at(-1)).not.toHaveProperty("alone");
  });
});
