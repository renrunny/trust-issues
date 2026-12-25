import { describe, expect, it } from "vitest";
import { armOrder, barred, loopOf, ride, showTimes, type Hold, type Sign } from "@/games/hang-on/engine";
import meta from "@/games/hang-on/meta";
import rules, { RIDES, type State, type View } from "@/games/hang-on/rules";
import { direct, onScene } from "@/games/hang-on/stage";
import { leftLine, ONE_LINE, rideLine, type Tale } from "@/games/hang-on/told";
import { ems } from "@/hub/kit/text";
import { TestTable } from "../hub/harness";

const table = (people: number, bots = 0) => new TestTable(meta, rules, { people, bots, seed: 5 });
const state = (t: TestTable) => t.table.state as State;
const grab = (t: TestTable, holds: Record<string, string>) => Object.entries(holds).forEach(([id, on]) => t.move(id, { type: "grab", on }));
/** Runs the clocks until this ride's show is on. */
const toShow = (t: TestTable) => {
  while (state(t).phase !== "show") t.pass();
};

describe("a ride", () => {
  it("pays a step for every step from the boat, and one for each person on you", () => {
    const r = ride({ a: "boat", b: "a", c: "b", d: "b" }, null);
    expect(r.depth).toEqual({ a: 1, b: 2, c: 3, d: 3 });
    expect(r.points).toEqual({ a: 2, b: 4, c: 3, d: 3 });
  });

  it("leaves behind whoever's chain ends in a circle, or at somebody holding nothing", () => {
    const r = ride({ a: "b", b: "c", c: "a", d: "a", e: "x", f: "boat" }, null);
    expect(r.left.sort()).toEqual(["a", "b", "c", "d", "e"]);
    expect(r.points).toEqual({ a: 0, b: 0, c: 0, d: 0, e: 0, f: 1 });
  });

  it("knows the circle from the people who hang on it", () => {
    const holds: Record<string, Hold> = { a: "b", b: "c", c: "b", d: "x" };
    expect(loopOf(holds, "a").sort()).toEqual(["b", "c"]);
    expect(loopOf(holds, "d")).toEqual([]);
  });

  it("knocks third in line off at the bridge, and still pays the person they hung on", () => {
    const r = ride({ a: "boat", b: "a", c: "b" }, "bridge");
    expect(r.bonked).toEqual(["c"]);
    expect(r.points).toEqual({ a: 2, b: 3, c: 0 });
  });

  it("sends second in line over the ramp, and doubles everything at the end", () => {
    expect(ride({ a: "boat", b: "a" }, "ramp").points).toEqual({ a: 2, b: 5 });
    expect(ride({ a: "boat", b: "a" }, null, 2).points).toEqual({ a: 4, b: 4 });
  });

  it("draws the arm everybody is waiting for last", () => {
    const order = (holds: Record<string, Hold>) => armOrder(holds, ride(holds, null)).join("");
    // The whole chain works: from the back, and the rope at the end.
    expect(order({ a: "boat", b: "a", c: "b", d: "c" })).toBe("dcba");
    // Two ride and two hold each other: the news is the second pair, and the arm that closes it.
    expect(order({ a: "boat", b: "a", c: "d", d: "c" })).toBe("bacd");
    // Hanging on somebody who hangs on a circle comes before the circle.
    expect(order({ a: "b", b: "c", c: "d", d: "c" })).toBe("abcd");
    expect(order({ a: "b", b: "x", c: "boat" })).toBe("cab");
  });

  it("takes long enough to be read, and never longer than the family's patience", () => {
    const of = (holds: Record<string, Hold>, sign: Sign = null) => {
      const r = ride(holds, sign);
      return showTimes({ ...r, order: armOrder(holds, r) }, sign);
    };
    const chain = (n: number): Record<string, Hold> => Object.fromEntries(Array.from({ length: n }, (_, i) => [`p${i}`, i ? `p${i - 1}` : "boat"]));
    expect(of(chain(4)).end).toBeLessThan(14);
    expect(of({ ...chain(8), y: "z", z: "y" }, "bridge").end).toBeLessThan(19);
    expect(of({}).end).toBeLessThan(11);
    // Whoever is left behind gets a moment alone on the lake, and the room gets time to read why. If nobody is, the wave comes at once.
    const left = of({ a: "boat", b: "c", c: "b" });
    expect(left.news - left.go).toBeGreaterThan(1.5);
    expect(left.wave! - left.news).toBeGreaterThan(2);
    expect(of(chain(2)).wave! - of(chain(2)).go).toBeLessThan(1.5);
    expect(of({ a: "b", b: "a" }).wave).toBeNull();
  });
});

/** Every way four people can grab: nothing, the boat, or one of the other three. */
function allFours(): Record<string, Hold>[] {
  const ids = ["Ana", "Bo", "Cy", "Dee"];
  const ways = (me: string): (Hold | null)[] => [null, "boat", ...ids.filter((o) => o !== me)];
  return ways("Ana").flatMap((a) => ways("Bo").flatMap((b) => ways("Cy").flatMap((c) => ways("Dee").map((d) => Object.fromEntries(Object.entries({ Ana: a, Bo: b, Cy: c, Dee: d }).filter(([, h]) => h !== null)) as Record<string, Hold>))));
}

describe("what the TV says", () => {
  it("fits on one line, however long the names are", () => {
    const names: Record<string, string> = { Ana: "Grandma Jo", Bo: "Christopher", Cy: "Aunt Theresa", Dee: "Grandpa Bill" };
    for (const holds of allFours())
      for (const sign of [null, "bridge", "ramp"] as const) {
        const r = ride(holds, sign);
        const tale: Tale = { holds, result: { ...r, order: armOrder(holds, r) }, sign, here: Object.keys(names), name: (id) => names[id] };
        for (const line of [leftLine(tale), rideLine(tale)]) expect(ems(line ?? ""), line ?? "").toBeLessThanOrEqual(ONE_LINE);
      }
  });

  it("is true, however four people grab", () => {
    const here = ["Ana", "Bo", "Cy", "Dee"];
    const all = allFours();
    expect(all).toHaveLength(625);
    for (const holds of all)
      for (const sign of [null, "bridge", "ramp"] as const) {
        const r = ride(holds, sign);
        const tale: Tale = { holds, result: { ...r, order: armOrder(holds, r) }, sign, here, name: (id) => id };
        const what = JSON.stringify(holds);
        const left = leftLine(tale);
        const rode = rideLine(tale)!;
        const riding = Object.keys(r.depth);
        if (/Everybody/.test(rode)) expect(riding, what).toHaveLength(4);
        if (/same sensible idea/.test(rode)) for (const id of here) expect(holds[id] === "boat", what).toBe(riding.includes(id));
        for (const [, id] of rode.matchAll(/Nobody got (\w+)/g)) expect(Object.values(holds).includes(id), what).toBe(false);
        for (const [, id] of rode.matchAll(/(\w+) is at the very end/g)) for (const o of riding) if (o !== id) expect(r.depth[o], what).toBeLessThan(r.depth[id]);
        if (r.left.length === 0) expect(left === null || Object.keys(holds).length === 0, what).toBe(true);
        for (const [, a, b] of (left ?? "").matchAll(/(Ana|Bo|Cy|Dee) held on to (\w+)\. /g)) {
          expect(holds[a], what).toBe(b);
          expect(holds[b], what).toBeUndefined();
        }
        const circle = here.filter((id) => holds[holds[holds[holds[id]]]] === id && holds[holds[id]] !== id);
        if (/^Everybody was holding on in a circle/.test(left ?? "")) expect(circle, what).toHaveLength(4);
        const pair = /^(\w+) and (\w+) were holding on to each other/.exec(left ?? "");
        if (pair) expect([holds[pair[1]], holds[pair[2]]], what).toEqual([pair[2], pair[1]]);
      }
  });
});

describe("where everybody is", () => {
  const stageOf = (n: number, holds: Record<string, Hold>, sign: Sign = null) => {
    const ids = Array.from({ length: n }, (_, i) => `p${i + 1}`);
    const r = ride(holds, sign);
    return direct(ids, n >= 7 ? 2 : 1, { holds, result: { ...r, order: armOrder(holds, r) }, sign });
  };
  const chain = (n: number): Record<string, Hold> => Object.fromEntries(Array.from({ length: n }, (_, i) => [`p${i + 1}`, i ? `p${i}` : "boat"]));

  it("keeps everybody on the TV while the points are up, whatever happened", () => {
    for (const sign of [null, "bridge", "ramp"] as const)
      for (let n = 2; n <= 10; n++) {
        const s = stageOf(n, chain(n), sign);
        for (let t = s.times!.points; t < s.times!.end; t += 0.1)
          for (const id of s.riding) {
            const p = s.pose(id, t, t);
            const half = (p.size * p.k) / 2;
            expect(p.x - half, `${id} of ${n}, ${sign}`).toBeGreaterThan(-30);
            expect(p.x + half, `${id} of ${n}, ${sign}`).toBeLessThan(860);
            expect(p.y - p.lift - half * 2.3, `${id} of ${n}, ${sign}`).toBeGreaterThan(20);
            expect(p.y, `${id} of ${n}, ${sign}`).toBeLessThan(500);
          }
      }
  });

  it("takes the riders away and leaves the others exactly where they were", () => {
    const s = stageOf(4, { p1: "boat", p2: "p1", p3: "p4", p4: "p3" });
    const { go, wave, cut } = s.times!;
    for (let t = go; t < wave!; t += 0.05) for (const id of ["p3", "p4"]) expect(s.pose(id, t, 0)).toMatchObject({ x: s.home[id].x, size: s.home[id].size, out: false });
    for (const id of ["p1", "p2"]) expect(s.pose(id, wave! - 0.1, 0).out).toBe(true);
    for (const id of ["p3", "p4"]) expect(s.pose(id, cut!, 0).out).toBe(true);
    for (const id of ["p1", "p2"]) expect(s.pose(id, cut!, 0)).toMatchObject({ x: s.slot[id].x, out: false });
  });

  it("swings out whoever is really the last in line, with nobody behind them to swing into", () => {
    const s = stageOf(4, { p1: "p3", p2: "p1", p3: "boat", p4: "p1" });
    expect(s.tail).toBe("p2");
    expect(s.slot.p2.x).toBe(Math.min(...s.riding.map((id) => s.slot[id].x)));
  });

  it("lets the bridge hit whoever is third or further back, and nobody else", () => {
    const s = stageOf(4, chain(4), "bridge");
    expect(Object.keys(s.hits).sort()).toEqual(["p3", "p4"]);
    expect(s.hits.p3).toBeLessThan(s.hits.p4);
    // All of it is over before the points.
    expect(s.hits.p4 + 0.7).toBeLessThan(s.times!.points);
    expect(s.pose("p4", s.times!.points, 0).wet).toBe(true);
    expect(stageOf(4, chain(4), "ramp").lands.p2).toBeLessThan(s.times!.points);
  });

  it("stands still in calm mode", () => {
    for (const sign of [null, "bridge", "ramp"] as const) {
      const s = stageOf(4, { p1: "boat", p2: "p1", p3: "p2", p4: "p3" }, sign);
      const seen = new Set<string>();
      for (let t = 0; t < s.times!.end; t += 0.02) seen.add(JSON.stringify(s.pose("p4", s.still(t), t, true)));
      expect(seen.size).toBeLessThanOrEqual(3);
    }
  });

  it("finds a hand where the figure is", () => {
    const s = stageOf(4, chain(4));
    const p = s.pose("p1", 0, 0);
    // Chest deep: 84 units up from the feet is the surface.
    expect(onScene(p, { x: 100, y: 222 - 84 })).toEqual({ x: p.x, y: p.y });
  });
});

describe("wet hands", () => {
  it("bars the same person twice in a row, and the boat if you had it alone", () => {
    expect(barred({ a: "b", b: "boat" }, "a")).toBe("b");
    expect(barred({ a: "b", b: "boat" }, "b")).toBe("boat");
    expect(barred({ a: "boat", b: "boat" }, "a")).toBeNull();
    expect(barred({}, "a")).toBeNull();
  });

  it("always leaves everybody something to grab, even with two people", () => {
    const t = table(2);
    while (!t.over) {
      for (const id of ["p1", "p2"]) {
        const v = t.view(id).view as View;
        if (v.phase !== "grab") continue;
        const other = id === "p1" ? "p2" : "p1";
        t.move(id, { type: "grab", on: v.barred === "boat" ? other : "boat" });
      }
      t.pass();
    }
    expect(state(t).ride).toBe(RIDES);
  });
});

describe("Hang On To Me at the table", () => {
  it("shows nobody what anybody holds until the hands are off", () => {
    const t = table(4);
    grab(t, { p1: "boat", p2: "p1" });
    for (const who of [null, "p2", "p3"]) expect(JSON.stringify(t.view(who).view)).not.toContain('"holds"');
    expect((t.view("p3").view as View).mine).toBeUndefined();
    expect((t.view(null).view as View).in).toEqual(["p1", "p2"]);
  });

  it("still takes a tap that was on its way when the time ran out", () => {
    const t = table(4);
    grab(t, { p1: "boat", p2: "p1", p3: "p2" });
    const step = t.step;
    t.pass();
    expect(state(t).phase).toBe("lock");
    t.move("p4", { type: "grab", on: "p3" }, { step });
    t.pass();
    expect(state(t).result!.depth).toEqual({ p1: 1, p2: 2, p3: 3, p4: 4 });
    expect(t.move("p4", { type: "grab", on: "boat" }, { quiet: true }).ok).toBe(false);
  });

  it("still takes a late tap before the captain counts", () => {
    const t = table(4);
    while (state(t).ride < 3) t.pass();
    grab(t, { p1: "p2", p2: "p1", p3: "p1" });
    const step = t.step;
    t.pass();
    expect(state(t).phase).toBe("lock");
    expect(t.move("p4", { type: "grab", on: "boat" }, { step, quiet: true }).ok).toBe(true);
    t.pass();
    expect(state(t).counted).toEqual({ boat: 1, boat2: 0 });
  });

  it("doesn't wait for anybody who has left, and lets go of them", () => {
    const t = table(4);
    grab(t, { p1: "boat", p2: "p4", p3: "p1" });
    t.leave("p4");
    // p2 was holding somebody with empty hands, so p2 is asked again, and nobody else.
    expect(rules.waiting(state(t))).toEqual(["p2"]);
    grab(t, { p2: "p1" });
    expect(state(t).settling).toBe(true);
    const u = table(4);
    grab(u, { p1: "boat", p2: "p1", p3: "p1" });
    u.leave("p4");
    expect(state(u).settling).toBe(true);
    expect(rules.waiting(state(u))).toEqual([]);
  });

  it("turns away yourself, strangers and the second boat when there is only one", () => {
    const t = table(4);
    for (const on of ["p1", "p9", "boat2", ""]) expect(t.move("p1", { type: "grab", on }, { quiet: true }).ok, on).toBe(false);
  });

  it("has the captain count hands from the third ride on, and lets people switch", () => {
    const t = table(4);
    for (let n = 1; n < 3; n++) {
      toShow(t);
      t.pass();
    }
    grab(t, { p1: "p2", p2: "p3", p3: "p1", p4: "p1" });
    t.pass();
    expect((t.view(null).view as View).counting).toBe(true);
    t.pass();
    expect(state(t).phase).toBe("call");
    expect((t.view(null).view as View).counted).toEqual({ boat: 0, boat2: 0 });
    t.move("p3", { type: "grab", on: "boat" });
    toShow(t);
    expect(state(t).result!.depth).toEqual({ p3: 1, p2: 2, p1: 3, p4: 4 });
  });

  it("carries on when somebody who was being held leaves, or falls asleep", () => {
    const t = table(5);
    grab(t, { p1: "boat", p2: "p1", p3: "p2" });
    t.leave("p2");
    t.asleep.add("p4");
    while (!t.over) {
      t.answer();
      t.pass();
    }
    expect(t.table.results!.places).toHaveLength(5);
  });

  it("only hands out points when the TV has shown them", () => {
    const t = table(4);
    grab(t, { p1: "boat", p2: "p1", p3: "p2", p4: "p3" });
    toShow(t);
    expect(state(t).scores).toEqual({ p1: 0, p2: 0, p3: 0, p4: 0 });
    t.pass();
    expect(state(t).scores).toEqual({ p1: 2, p2: 3, p3: 4, p4: 4 });
  });

  it("ties up a second boat for a crowd", () => {
    expect(state(table(6)).boats).toBe(1);
    const t = table(8);
    expect(state(t).boats).toBe(2);
    t.move("p1", { type: "grab", on: "boat2" });
  });
});
