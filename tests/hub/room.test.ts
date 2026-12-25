/** The room: one set of people, many games. Driven through the pure functions, with the sample game. */

import { describe, expect, it, vi } from "vitest";
import { joinRoom as joinOldGame, newGame } from "@/game/engine";
import { seededRng } from "@/game/rng";
import lowball from "@/games/lowball/rules";
import { asRoom, buildRoomView, crownsFor, hubAsk, hubReduce, joinRoom, newRoom, playMove, present, settleShow, type AnyRules, type HubActor, type HubCtx, type Room } from "@/hub/room";
import type { HubAction } from "@/hub/types";
import type { Table } from "@/hub/contract";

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
  join(name: string, more: { profileId?: string; takeOver?: boolean; attempt?: string } = {}) {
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
  /** The same request with what a real screen adds to it: the scene it was drawn in, and a tag. */
  send(action: HubAction, sent: { at?: number; tag?: string }) {
    const res = hubAsk(this.room, HOST, action, sent, this.rules(), this.ctx());
    if (res.ok) this.room = res.room;
    return res;
  }
  move(id: string, n: number, tag?: string) {
    const step = this.rules()!.step(this.room.table!.state);
    const res = playMove(this.room, id, { step, move: { type: "pick", n }, tag: tag ?? `${id}:${step}` }, this.rules(), this.ctx());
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

describe("requests that come late or twice", () => {
  it("don't stop the next game when they were meant for the last one", () => {
    const n = night("Ana", "Bo");
    n.ask(HOST, { do: "open", game: "lowball" });
    n.ask(HOST, { do: "start" });
    n.finish({ p1: 1 });
    const results = n.room.moment;
    expect(n.send({ do: "again" }, { at: results, tag: "a" })).toMatchObject({ ok: true, changed: true });
    expect(n.send({ do: "shelf" }, { at: results, tag: "b" })).toMatchObject({ ok: true, changed: false });
    expect(n.room.stage).toBe("table");
    expect(n.send({ do: "shelf" }, { at: n.room.moment, tag: "c" })).toMatchObject({ ok: true, changed: true });
  });

  it("don't swap two seats back", () => {
    const n = night("Ana", "Bo", "Cy");
    n.ask(HOST, { do: "open", game: "lowball" });
    const seats = () => n.view().box!.seats.map((s) => s.name);
    const swap = { do: "swap", a: "p1", b: "p2" } as const;
    n.send(swap, { at: n.room.moment, tag: "one" });
    n.send(swap, { at: n.room.moment, tag: "one" });
    expect(seats()).toEqual(["Bo", "Ana", "Cy"]);
    n.send(swap, { at: n.room.moment, tag: "two" });
    expect(seats()).toEqual(["Ana", "Bo", "Cy"]);
  });

  // A first try that got stuck on the way is sent again, and may still turn up after the taps that followed.
  it("don't undo a newer choice when the first copy dawdled", () => {
    const n = night("Ana", "Bo");
    n.ask(HOST, { do: "open", game: "lowball" });
    const rounds = () => n.view().box!.options.rounds;
    const at = n.room.moment;
    expect(n.send({ do: "option", key: "rounds", value: 5 }, { at, tag: "one" })).toMatchObject({ ok: true, changed: true });
    expect(n.send({ do: "option", key: "rounds", value: 8 }, { at, tag: "two" })).toMatchObject({ ok: true, changed: true });
    expect(n.send({ do: "option", key: "rounds", value: 5 }, { at, tag: "one" })).toMatchObject({ ok: true, changed: false });
    expect(rounds()).toBe(8);
  });

  it("don't bring back a move that somebody has since changed", () => {
    const n = night("Ana", "Bo");
    n.ask(HOST, { do: "open", game: "lowball" });
    n.ask(HOST, { do: "start" });
    expect(n.move("p1", 1, "one")).toMatchObject({ ok: true, changed: true });
    expect(n.move("p1", 2, "two")).toMatchObject({ ok: true, changed: true });
    expect(n.move("p1", 1, "one")).toMatchObject({ ok: true, changed: false });
    expect(n.view({ kind: "player", id: "p1" }).table!.view).toMatchObject({ mine: 2 });
  });

  it("are still known in a room saved when only the last one was kept", () => {
    const n = night("Ana", "Bo", "Cy");
    n.ask(HOST, { do: "open", game: "lowball" });
    n.room.asked = { host: "old" };
    expect(n.send({ do: "swap", a: "p1", b: "p2" }, { at: n.room.moment, tag: "old" })).toMatchObject({ ok: true, changed: false });
    n.ask(HOST, { do: "start" });
    n.room.table!.last = { p1: "older" };
    expect(n.move("p1", 1, "older")).toMatchObject({ ok: true, changed: false });
    expect(n.move("p1", 1, "newer")).toMatchObject({ ok: true, changed: true });
    expect(n.move("p1", 1, "older")).toMatchObject({ ok: true, changed: false });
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
  it("gives nobody the character of a computer player who is sitting at the table", () => {
    const n = night("Ana", "Bo");
    n.ask(HOST, { do: "open", game: "lowball" });
    n.ask(HOST, { do: "start" });
    const bot = n.room.table!.seats.find((s) => s.bot)!.bot!;
    expect(n.ask("p1", { do: "avatar", avatar: bot.avatar }).ok).toBe(false);
    const late = joinRoom(n.room, { name: "Cy", tokenHash: "t:cy", avatar: bot.avatar }, n.rules(), n.ctx());
    expect(late.ok && late.room.players.find((p) => p.name === "Cy")!.avatar).not.toBe(bot.avatar);
    // Once the game is over, the character is free again.
    n.finish();
    expect(n.ask("p1", { do: "avatar", avatar: bot.avatar }).ok).toBe(true);
  });

  it("gives a seat back by name once the old phone has gone quiet", () => {
    const n = night("Ana", "Bo");
    expect(n.join("ana")).toMatchObject({ ok: true, playerId: "p3" });
    expect(n.view().people.map((p) => p.name)).toEqual(["Ana", "Bo", "ana 2"]);
    n.pass(60_000, ["p2"]);
    expect(n.join("BO")).toMatchObject({ ok: true, playerId: "p2", how: "reclaimed" });
  });

  it("keeps them however often somebody leaves", () => {
    const n = night("Ana", "Sam");
    n.ask(HOST, { do: "open", game: "lowball" });
    n.ask(HOST, { do: "start" });
    n.finish({ p2: 1 });
    n.ask(HOST, { do: "shelf" });
    for (const id of ["p2", "p3", "p4"]) {
      n.ask(id, { do: "leave" });
      n.join("Sam");
    }
    expect(n.view().people.find((p) => p.name === "Sam")).toMatchObject({ id: "p5", crowns: 3, wins: 1 });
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

  it("sends the game to the TV and to whoever plays, and not to the phones of those who watch", () => {
    const n = night(...Array.from({ length: 11 }, (_, i) => `P${i + 1}`));
    n.ask(HOST, { do: "open", game: "lowball" });
    n.ask(HOST, { do: "start" });
    const view = (actor: HubActor | null) => n.view(actor).table!.view;
    expect(view(HOST)).not.toBeNull();
    expect(view({ kind: "player", id: "p1" })).not.toBeNull();
    // A second screen that opens the TV's page is nobody in the room.
    expect(view(null)).toEqual(view(HOST));
    expect(n.view({ kind: "player", id: "p11" }).table!.seats).toHaveLength(10);
    expect(view({ kind: "player", id: "p11" })).toBeNull();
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

  it("shares the watching out over a long night", () => {
    const n = night(...Array.from({ length: 12 }, (_, i) => `P${"abcdefghijkl"[i]}`));
    const watched: Record<string, number> = {};
    n.ask(HOST, { do: "open", game: "lowball" });
    for (let g = 0; g < 12; g++) {
      n.ask(HOST, { do: g ? "again" : "start" });
      const seated = n.room.table!.seats.map((s) => s.id);
      for (const p of present(n.room)) if (!seated.includes(p.id)) watched[p.id] = (watched[p.id] ?? 0) + 1;
      n.finish({ [seated[0]]: 1 });
      n.pass(1000);
    }
    // Two people watch each time. Over twelve games that is twice each.
    expect(Object.values(watched)).toEqual(Array(12).fill(2));
  });

  it("puts somebody who arrives during a full game in line for the next one", () => {
    const n = night(...Array.from({ length: 11 }, (_, i) => `P${"abcdefghijk"[i]}`));
    n.ask(HOST, { do: "open", game: "lowball" });
    n.ask(HOST, { do: "start" });
    n.join("Late");
    n.finish({ p1: 1 });
    n.ask(HOST, { do: "again" });
    const seated = n.room.table!.seats.map((s) => s.id);
    expect(seated).toContain("p11");
    expect(seated).toContain("p12");
  });

  it("gives nobody a seat for the rest of the night because they came late", () => {
    const n = night("Pa", "Pb", "Pc", "Pd", "Pe", "Pf", "Pg", "Ph", "Pi", "Pj");
    const watched: Record<string, number> = {};
    n.ask(HOST, { do: "open", game: "lowball" });
    for (let g = 0; g < 28; g++) {
      if (g === 6) n.join("Late");
      n.ask(HOST, { do: g ? "again" : "start" });
      const seated = n.room.table!.seats.map((s) => s.id);
      for (const p of present(n.room)) if (!seated.includes(p.id)) watched[p.name] = (watched[p.name] ?? 0) + 1;
      n.finish({ [seated[0]]: 1 });
      n.pass(1000);
    }
    // Eleven people for ten seats over 22 games: twice each, the newcomer included.
    expect(watched).toEqual(Object.fromEntries(present(n.room).map((p) => [p.name, 2])));
  });

  it("knows a phone that asks to join again because it never heard back", () => {
    const n = night();
    const first = n.join("Maya", { attempt: "a".repeat(20) });
    const second = n.join("Maya", { attempt: "a".repeat(20) });
    expect(first.ok && second.ok && second.playerId === first.playerId).toBe(true);
    expect(present(n.room).map((p) => [p.name, p.lead])).toEqual([["Maya", true]]);
    // Two people of the same name are still two people.
    n.join("Maya", { attempt: "b".repeat(20) });
    expect(present(n.room).map((p) => p.name)).toEqual(["Maya", "Maya 2"]);
    expect(JSON.stringify(n.view())).not.toContain("aaaaaaaa");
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
  it("lets everybody win or lose together", () => {
    for (const [together, crowns, wins] of [
      ["won", 3, 1],
      ["lost", 1, 0],
    ] as const) {
      const n = night("Ana", "Bo");
      n.ask(HOST, { do: "open", game: "lowball" });
      n.ask(HOST, { do: "start" });
      const rules = n.rules()!;
      const real = rules.results;
      const spy = vi.spyOn(rules, "results").mockImplementation((s, seats) => {
        const r = real(s, seats);
        return r && { ...r, places: r.places.map((p) => ({ ...p, place: 1 })), together };
      });
      n.finish({ p1: 2 });
      spy.mockRestore();
      expect(n.view().people.map((p) => [p.crowns, p.wins])).toEqual([
        [crowns, wins],
        [crowns, wins],
      ]);
      expect(n.view().night[0].together).toBe(together);
      // Nobody is first in a game that everybody lost: the house's records count first places.
      expect(n.view().night[0].places.map((p) => p.place)).toEqual(together === "won" ? [1, 1] : [2, 2]);
    }
  });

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

describe("Trust Issues in the room", () => {
  const roles = (n: Night) => Object.fromEntries(n.room.show!.players.filter((p) => !p.gone).map((p) => [p.name, p.role]));

  it("lets people sit it out, and changes their mind for them when they ask", () => {
    const n = night("Ana", "Bo", "Cy", "Dee");
    n.ask("p4", { do: "sit", out: true });
    n.ask(HOST, { do: "open", game: "trust-issues" });
    expect(roles(n)).toEqual({ Ana: "player", Bo: "player", Cy: "player", Dee: "audience" });
    n.ask("p4", { do: "sit", out: false });
    expect(roles(n).Dee).toBe("player");
    expect(present(n.room)).toHaveLength(4);
  });

  it("takes over the pace of the room", () => {
    const n = night("Ana", "Bo", "Cy");
    n.ask(HOST, { do: "pace", pace: "relaxed" });
    n.ask(HOST, { do: "open", game: "trust-issues" });
    expect(n.room.show!.settings.pace).toBe("relaxed");
  });

  it("gives an empty seat to somebody who was in the audience", () => {
    const n = night(...Array.from({ length: 11 }, (_, i) => `P${"abcdefghijk"[i]}`));
    n.ask(HOST, { do: "open", game: "trust-issues" });
    expect(roles(n).Pk).toBe("audience");
    n.ask(HOST, { do: "shelf" });
    n.ask("p1", { do: "leave" });
    n.ask(HOST, { do: "open", game: "trust-issues" });
    expect(roles(n).Pk).toBe("player");
  });

  it("seats people whose names look the same to it", () => {
    for (const names of [["Ana", "José", "Jose", "José"], ["Мама", "Мама", "Папа", "Папа"], ["😀", "😀", "🐶", "🐶"], ["Sam", "The Sam", "Sam", "Kim"]]) {
      const n = night(...names);
      n.ask(HOST, { do: "open", game: "trust-issues" });
      const pairs = (list: { id: string; name: string }[]) => list.map((p) => [p.id, p.name]);
      expect(pairs(n.room.show!.players)).toEqual(pairs(n.room.players));
      expect(present(n.room)).toHaveLength(4);
    }
  });

  it("knows what a phone told the room before it fell asleep", () => {
    const n = night("Ana", "Bo", "Cy");
    n.ask("p3", { do: "howtos", want: false, knows: ["fib"] });
    n.ask(HOST, { do: "open", game: "trust-issues" });
    expect(n.room.show!.players[2]).toMatchObject({ howto: false, knows: ["fib"] });
  });

  it("hands the remote on when whoever holds it leaves", () => {
    const n = night("Ana", "Bo", "Cy", "Dee");
    n.ask("p1", { do: "open", game: "trust-issues" });
    n.ask("p1", { do: "leave" });
    expect(n.room.show!.players.filter((p) => p.remote && !p.gone).map((p) => p.name)).toEqual(["Bo"]);
    expect(n.view().people.filter((p) => p.lead).map((p) => p.name)).toEqual(["Bo"]);
  });

  it("writes down the winner that was on the TV when points are level", () => {
    const n = night("Ana", "Bo", "Cy");
    n.ask(HOST, { do: "open", game: "trust-issues" });
    const show = n.room.show!;
    show.stage = "done";
    for (const p of show.players) p.score = p.id === "p3" ? 1000 : 3000;
    show.players[1].stats.fooled = 5;
    settleShow(n.room, n.now);
    expect(n.room.night[0].places.map((p) => [p.name, p.place])).toEqual([
      ["Bo", 1],
      ["Ana", 2],
      ["Cy", 3],
    ]);
    expect(n.room.night[0].headline).toContain("Bo wins");
  });

  it("remembers the questions that come up because somebody joins or comes back", () => {
    const n = night("Ana", "Bo", "Cy", "Dee");
    n.ask(HOST, { do: "open", game: "lowball" });
    n.ask(HOST, { do: "start" });
    const asks = { ...(lowball as object), roster: (s: unknown, table: Table) => (table.markSeen(["q7"]), s) } as AnyRules;
    const join = (name: string) => joinRoom(n.room, { name, tokenHash: `t:${name}` }, asks, n.ctx());
    // This one takes nobody in the middle of a game, so nothing happens.
    expect(join("Eli")).toMatchObject({ how: "joined", seen: [] });
    n.ask("p2", { do: "leave" });
    expect(join("Bo")).toMatchObject({ how: "reclaimed", seen: ["q7"] });
    // One that does.
    n.room.gameId = "forty-fingers";
    expect(join("Eli")).toMatchObject({ how: "joined", seen: ["q7"] });
  });
});
