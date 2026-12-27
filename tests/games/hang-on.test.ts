import { describe, expect, it } from "vitest";
import { MEMBERS } from "@/components/cast/members";
import { seededRng } from "@/game/rng";
import { armOrder, barred, BRIDGE_FROM, LAP_SECONDS, linger, loopOf, ride, showTimes, winners, WAVE_HALF, type Hold, type Sign } from "@/games/hang-on/engine";
import meta from "@/games/hang-on/meta";
import { coming, DECK, directPocket, FOOT, freeArm, marksOf, meets, nameAt, shapeOf, shin, sizeOf, SMALLEST, TAG, WAVE, waveY, WIDE, type PocketStage } from "@/games/hang-on/pocket-stage";
import rules, { RIDES, type State, type View } from "@/games/hang-on/rules";
import { direct, onScene, waveX } from "@/games/hang-on/stage";
import { leftLine, mineLine, ONE_LINE, rideLine, thinkingLine, type Tale } from "@/games/hang-on/told";
import { pocketMeta } from "@/hub/facts";
import { ems } from "@/hub/kit/text";
import { extendTable, pauseTable, resumeTable } from "@/hub/table";
import { TestTable } from "../hub/harness";

const table = (people: number, bots = 0) => new TestTable(meta, rules, { people, bots, seed: 5 });
const state = (t: TestTable) => t.table.state as State;
const grab = (t: TestTable, holds: Record<string, string>) => Object.entries(holds).forEach(([id, on]) => t.move(id, { type: "grab", on }));
/** What is left of the clock, in seconds. */
const left = (t: TestTable) => (t.table.clock!.at - (t.table.pausedAt ?? t.now)) / 1000;
const toRide = (t: TestTable, n: number) => {
  while (state(t).ride < n) t.pass();
};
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

  it("knows everybody who came first, and nobody when nobody has a point", () => {
    expect(winners({ a: 7, b: 9, c: 9, d: 9 })).toEqual(["b", "c", "d"]);
    expect(winners({ a: 0, b: 0 })).toEqual([]);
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

describe("what the TV says when somebody has left", () => {
  it("counts only who is here, before it says everybody", () => {
    // Dee grabbed and left. Ana, Bo and Dee are the circle, and Cy hangs on it.
    const holds: Record<string, Hold> = { Ana: "Bo", Bo: "Dee", Dee: "Ana", Cy: "Ana" };
    const r = ride(holds, null);
    const tale = { holds, result: { ...r, order: armOrder(holds, r) }, sign: null, name: (id: string) => id };
    expect(leftLine({ ...tale, here: ["Ana", "Bo", "Cy"] })).toBe("Ana, Bo and Dee were holding on in a circle.");
    expect(leftLine({ ...tale, here: ["Ana", "Bo"] })).toBe("Everybody was holding on in a circle.");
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

  it("has the whole TV under water when the lake gives way to the ride", () => {
    const { wave, cut } = stageOf(4, chain(4)).times!;
    // The TV reaches 32 units to both sides of the scene. The wave is 3040 wide, with 160 of crest before it.
    for (const t of [cut! - 0.06, cut!, cut! + 0.06]) {
      expect(waveX(t - wave!)).toBeLessThan(-32);
      expect(waveX(t - wave!) + 3040).toBeGreaterThan(1248);
    }
    expect(waveX(0) - 160).toBeGreaterThan(1248 - 32);
    expect(waveX(2 * (cut! - wave!)) + 3040 + 160).toBeLessThan(0);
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

  it("gives whoever is asked again the time to choose, however late somebody left", () => {
    const t = table(4);
    toRide(t, 2);
    grab(t, { p1: "boat", p2: "p4", p3: "p1" });
    t.now += 13_000;
    t.leave("p4");
    expect(rules.waiting(state(t))).toEqual(["p2"]);
    expect(left(t)).toBeGreaterThan(5);

    // After the captain's call, also for somebody who had already said that they stay.
    const u = table(4);
    toRide(u, 3);
    grab(u, { p1: "boat", p2: "p4", p3: "p1" });
    while (state(u).phase !== "call") u.pass();
    grab(u, { p1: "boat", p2: "p4", p3: "p1" });
    u.now += 8_000;
    u.leave("p4");
    expect(rules.waiting(state(u))).toEqual(["p2"]);
    expect(left(u)).toBeGreaterThan(5);

    // And when the host stops the game first.
    const v = table(4);
    grab(v, { p1: "boat", p2: "p4", p3: "p1" });
    v.now += 23_000;
    v.table = pauseTable(v.table, v.now);
    v.now += 60_000;
    v.leave("p4");
    v.table = resumeTable(v.table, v.now);
    expect(left(v)).toBeGreaterThan(5);

    // Nobody is hurried either: with most of the clock still there, it runs on.
    const w = table(4);
    grab(w, { p1: "boat", p2: "p4", p3: "p1" });
    w.leave("p4");
    expect(left(w)).toBeGreaterThan(20);
  });

  it("can't be given fifteen more seconds once everybody has answered", () => {
    const t = table(4);
    grab(t, { p1: "boat", p2: "p1", p3: "p2" });
    const before = left(t);
    t.table = extendTable(t.table, 15);
    expect(left(t)).toBeCloseTo(before + 15);
    grab(t, { p4: "p3" });
    t.table = extendTable(t.table, 15);
    expect(left(t)).toBeLessThan(3);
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

describe("on phones alone", () => {
  const pocket = (people: number) => new TestTable(pocketMeta(meta)!, rules, { people, bots: 0, seed: 5, pocket: true });
  const chain = { p1: "boat", p2: "p1", p3: "p2", p4: "p3" };

  it("leaves the points up for longer, and the TV's clock as it was", () => {
    for (const [holds, more] of [[chain, 2], [{ p1: "p2", p2: "p1" }, 0], [{}, 0]] as const) {
      const [tv, phones] = [table(4), pocket(4)];
      for (const t of [tv, phones]) {
        grab(t, holds);
        toShow(t);
      }
      const { end } = showTimes(state(tv).result!, null);
      expect(left(tv)).toBeCloseTo(end);
      expect(left(phones)).toBeCloseTo(end + more);
      expect(linger(state(phones).result!)).toBe(more);
    }
  });

  it("keeps the winner in the boat for a while, and changes nothing about the TV's ending", () => {
    for (const [t, after] of [[table(4), undefined], [pocket(4), LAP_SECONDS]] as const) {
      while (!t.over) {
        t.answer();
        t.pass();
      }
      expect(t.table.results!.after).toBe(after);
      expect("quiet" in state(t)).toBe(after !== undefined);
    }
  });

  it("stops waiting for a phone that has been lying on the bar for two rides, but still asks it", () => {
    const t = pocket(4);
    const others = () => {
      const free = (id: string) => ["boat", "p1", "p2", "p3"].find((on) => on !== id && on !== barred(state(t).last, id))!;
      for (const id of ["p1", "p2", "p3"]) t.move(id, { type: "grab", on: free(id) });
    };
    for (const n of [1, 2]) {
      expect(state(t).ride).toBe(n);
      others();
      expect(state(t).settling, `ride ${n}`).toBe(false);
      toShow(t);
      t.pass();
    }
    others();
    expect(state(t).settling).toBe(true);
    expect(rules.waiting(state(t))).toEqual(["p4"]);
    // Somebody picks it up again: from now on they are waited for like everybody else.
    t.move("p4", { type: "grab", on: "p1" });
    toShow(t);
    t.pass();
    others();
    expect(state(t).settling).toBe(false);
    // With a TV everybody is always waited for.
    const tv = table(4);
    toRide(tv, 4);
    grab(tv, { p1: "p2", p2: "p3", p3: "p1" });
    expect(state(tv).settling).toBe(false);
  });

  it("never waits for ever when every phone sleeps", () => {
    const t = pocket(3);
    for (let i = 0; !t.over; i++) {
      expect(i).toBeLessThan(200);
      t.pass();
    }
    expect(t.table.results!.together).toBe("lost");
  });
});

describe("the sum on my own phone", () => {
  it("adds up, and never says more than what happened", () => {
    for (const holds of allFours())
      for (const sign of [null, "bridge", "ramp"] as const)
        for (const times of [1, 2]) {
          const r = ride(holds, sign, times);
          for (const id of ["Ana", "Bo", "Cy", "Dee"]) {
            const { won, how } = mineLine({ holds, result: { ...r, order: armOrder(holds, r) } }, id, times);
            const n = r.points[id] ?? 0;
            expect(won).toBe(n ? `${n} for you` : "Nothing for you");
            if (n) expect([...how.matchAll(/(\d+) for/g)].reduce((sum, [, x]) => sum + Number(x), 0) * (/doubled/.test(how) ? 2 : 1), how).toBe(n);
            else if (/bridge/.test(how)) expect(r.bonked).toContain(id);
            else if (/floated/.test(how)) expect(holds[id]).toBeUndefined();
            else expect(r.left).toContain(id);
          }
        }
  });

  it("names whoever is still thinking, as long as that fits", () => {
    const name = (id: string) => ({ a: "Bo", b: "Sam", c: "Grandpa Bill", d: "Wilhelmina" })[id]!;
    expect(thinkingLine([], name)).toBeNull();
    expect(thinkingLine(["a"], name)).toBe("Look at Bo. Still thinking.");
    expect(thinkingLine(["a", "b"], name)).toBe("Bo and Sam are still thinking.");
    expect(thinkingLine(["c", "d"], name)).toBe("Two people are still thinking.");
    expect(thinkingLine(["a", "b", "c"], name)).toBe("Three people are still thinking.");
  });
});

describe("the lake on a phone", () => {
  const rng = seededRng(8);
  const any = (n: number) => Math.floor(rng() * n);
  /** Somebody's idea of a ride: more of them hold a boat than chance would have it. */
  const idea = (n: number): Record<string, Hold> => {
    const ids = Array.from({ length: n }, (_, i) => `p${i + 1}`);
    return Object.fromEntries(ids.filter(() => rng() < 0.95).map((id) => [id, rng() < 0.36 ? (n >= 7 && rng() < 0.5 ? "boat2" : "boat") : ids.filter((o) => o !== id)[any(n - 1)]]));
  };
  const cast = (n: number) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`p${i + 1}`, shapeOf(MEMBERS[any(MEMBERS.length)])]));
  const phone = (n: number, holds: Record<string, Hold>, sign: Sign, tall: number, shapes = cast(n), tags: Record<string, number> = {}): PocketStage => {
    const r = ride(holds, sign);
    return directPocket(Object.keys(shapes), n >= 7 ? 2 : 1, { holds, result: { ...r, order: armOrder(holds, r) }, sign }, tall, shapes, tags);
  };
  const PHONES = [SMALLEST, 616, 760];
  const SIGNS = [null, "bridge", "ramp"] as const;

  it("has room for everybody's face while something is asked, and for the button below", () => {
    for (const tall of PHONES)
      for (let n = 2; n <= 8; n++)
        for (let k = 0; k < 40; k++) {
          const shapes = cast(n);
          const { ask, home, shore } = directPocket(Object.keys(shapes), n >= 7 ? 2 : 1, null, tall, shapes);
          const spots = Object.values(ask);
          for (const s of spots) {
            expect(s.x - 0.36 * s.size, `${n} on ${tall}`).toBeGreaterThan(-1);
            expect(s.x + 0.36 * s.size, `${n} on ${tall}`).toBeLessThan(WIDE + 1);
            expect(s.y - 0.68 * s.size).toBeGreaterThan(shore.dock);
            expect(s.y + (n > 6 ? 2 * TAG - 4 : TAG)).toBeLessThanOrEqual(tall - FOOT);
            // With the reason under the name it still ends above the button, which is 54 high and 11 from the edge.
            expect(s.y + 2 * TAG - 2).toBeLessThanOrEqual(tall - 65);
            // Large enough for a thumb, and for a face to be a face.
            expect(s.size, `${n} on ${tall}`).toBeGreaterThan(82);
            expect(s.room).toBeGreaterThan(48);
          }
          // In the order they sit, and the front row covers nobody's face behind it.
          for (let i = 2; i < n; i++) expect(spots[i].x).toBeGreaterThan(spots[i - 2].x);
          // Names as wide as they may be don't touch, even where one has moved in from the edge.
          for (let i = 2; i < n; i++) expect(nameAt(spots[i].x, spots[i].room / 2) - spots[i].room / 2 - nameAt(spots[i - 2].x, spots[i - 2].room / 2) - spots[i - 2].room / 2, `${n} on ${tall}`).toBeGreaterThan(-1);
          for (const s of Object.values(home)) expect(s.y + TAG).toBeLessThan(tall);
        }
  });

  it("keeps every rider on the phone and nobody in front of a face, whoever grabs whom", () => {
    let small = 0;
    let all = 0;
    for (const tall of PHONES)
      for (const sign of SIGNS)
        for (let n = 2; n <= 8; n++)
          for (let k = 0; k < 40; k++) {
            const holds = idea(n);
            const s = phone(n, holds, sign, tall);
            if (!s.riding.length) continue;
            all++;
            if (sizeOf(s) < 70) small++;
            for (const id of s.riding) {
              const p = s.slot[id];
              expect(p.x, `${n} on ${tall}`).toBeGreaterThan(0.2 * p.size);
              expect(p.x).toBeLessThan(WIDE - 0.2 * p.size);
              expect(p.y).toBeLessThanOrEqual(tall - 20);
              expect(p.y - p.size).toBeGreaterThan(s.shore.horizon - 40);
              // Whoever hangs on somebody is further back, and larger.
              const on = s.slot[holds[id]];
              if (on) expect(p.y).toBeGreaterThan(on.y);
            }
          }
    // Only a very long line on a very small phone makes markers out of people.
    expect(small / all).toBeLessThan(0.04);
  });

  it("makes nobody small because of a long name, and no name covers another", () => {
    let small = 0;
    let all = 0;
    for (const sign of SIGNS)
      for (let n = 4; n <= 8; n++)
        for (let k = 0; k < 60; k++) {
          const shapes = cast(n);
          // As wide as a name can be in a crowd, all of them.
          const s = phone(n, idea(n), sign, SMALLEST, shapes, Object.fromEntries(Object.keys(shapes).map((id) => [id, 47])));
          if (!s.riding.length) continue;
          all++;
          if (sizeOf(s) < 60) small++;
          const names = s.riding.map((id) => ({ x: nameAt(s.slot[id].x, 47), y: s.slot[id].y - (sign === "bridge" && s.slot[id].depth >= BRIDGE_FROM ? 0.58 * s.slot[id].size : 0) - shin(s.slot[id].size) }));
          names.forEach((a, i) => {
            expect(a.x - 47).toBeGreaterThan(0);
            expect(a.x + 47).toBeLessThan(WIDE);
            for (const b of names.slice(i + 1)) if (sizeOf(s) > 45) expect(Math.abs(a.x - b.x) > 93.9 || Math.abs(a.y - b.y) > TAG - 0.1, `${n} ${sign}`).toBe(true);
          });
        }
    expect(small / all).toBeLessThan(0.02);
  });

  it("writes the points where they cover nobody's name, and keeps hands out of faces", () => {
    let marks = 0;
    let onNames = 0;
    for (const tall of PHONES)
      for (const sign of SIGNS)
        for (let n = 2; n <= 8; n++)
          for (let k = 0; k < 25; k++) {
            const shapes = cast(n);
            const s = phone(n, idea(n), sign, tall, shapes);
            const at = marksOf(s, shapes, {}, {}, "p1");
            expect(Object.keys(at).sort()).toEqual([...s.riding].sort());
            const names = s.riding.map((id) => {
              const p = s.ride(id, s.times!.points, 0, true);
              const y = p.wet ? p.y + 3 : p.y - p.lift - shin(p.size * p.k);
              return { l: p.x - 34, r: p.x + 34, t: y, b: y + TAG };
            });
            for (const id of s.riding) {
              const p = s.ride(id, s.times!.points, 0, true);
              const { dx, dy, size } = at[id];
              const [x, y] = [p.x + dx, p.y + dy];
              expect(size).toBeGreaterThanOrEqual(17);
              expect(x - 0.7 * size, `${n} on ${tall}`).toBeGreaterThan(0);
              expect(x + 0.7 * size, `${n} on ${tall}`).toBeLessThan(WIDE);
              expect(y).toBeGreaterThan(s.shore.horizon - 20);
              expect(y).toBeLessThan(tall);
              marks++;
              if (names.some((b) => x - 0.6 * size < b.r && x + 0.6 * size > b.l && y - 0.5 * size < b.b && y + 0.35 * size > b.t)) onNames++;
              expect(["out", "up", "hang"]).toContain(freeArm(s, shapes, id, dx > 0 ? 1 : -1));
            }
          }
    expect(onNames / marks).toBeLessThan(0.02);
  });

  it("shows the same thing at the same instant on every phone", () => {
    for (const sign of SIGNS)
      for (let k = 0; k < 60; k++) {
        const n = 2 + any(7);
        const [holds, shapes] = [idea(n), cast(n)];
        const all = PHONES.map((tall) => phone(n, holds, sign, tall, shapes));
        for (const s of all.slice(1)) {
          expect(s.hits).toEqual(all[0].hits);
          expect(s.lands).toEqual(all[0].lands);
          expect(s.times).toEqual(all[0].times);
          expect(s.tail).toBe(all[0].tail);
          for (const id of s.riding) expect(s.slot[id].v).toBe(all[0].slot[id].v);
        }
      }
  });

  it("lets the bridge hit whoever is third or further back, when it is there, and nobody else", () => {
    for (let k = 0; k < 80; k++) {
      const n = 3 + any(6);
      const [holds, tall] = [idea(n), PHONES[any(3)]];
      const s = phone(n, holds, "bridge", tall);
      const r = ride(holds, "bridge");
      expect(Object.keys(s.hits).sort()).toEqual([...r.bonked].sort());
      for (const id of r.bonked) {
        // Its foot is level with them, and its road level with their face.
        const { y, k: near } = coming(meets(s.slot[id].v), s.shore);
        expect(y).toBeCloseTo(s.slot[id].y, 0);
        const before = s.ride(id, s.hits[id] - 0.02, 0);
        const face = before.lift + 0.7 * before.size;
        expect(face).toBeGreaterThan(DECK.from * near * sizeOf(s) - 0.15 * before.size);
        expect(face).toBeLessThan(DECK.to * near * sizeOf(s));
        expect(s.ride(id, s.times!.points, 0)).toMatchObject({ wet: true, lift: 0, turn: 0 });
        expect(s.hits[id] + 0.7).toBeLessThan(s.times!.points);
      }
      for (const id of s.riding) if (!r.bonked.includes(id)) expect(s.ride(id, s.times!.points, 0).wet).toBe(false);
    }
  });

  it("puts whoever is second in line back on the water after the ramp, in time for the points", () => {
    const s = phone(4, { p1: "boat", p2: "p1", p3: "p2", p4: "p1" }, "ramp", SMALLEST);
    expect(Object.keys(s.lands).sort()).toEqual(["p2", "p4"]);
    for (const id of ["p2", "p4"]) {
      expect(s.lands[id]).toBeLessThan(s.times!.points);
      expect(s.ride(id, s.lands[id] - 0.45, 0).lift).toBeGreaterThan(40);
      expect(s.ride(id, s.lands[id] + 0.01, 0)).toMatchObject({ flip: 0, wet: false });
    }
  });

  it("takes the riders to the horizon before the wave comes, and leaves the others where they were", () => {
    const s = phone(5, { p1: "boat", p2: "p1", p3: "p4", p4: "p3", p5: "p2" }, null, SMALLEST);
    const { go, wave } = s.times!;
    for (let t = go; t < wave!; t += 0.05) for (const id of ["p3", "p4"]) expect(s.lake(id, t, 0)).toMatchObject({ x: s.home[id].x, k: 1, out: false });
    for (const id of ["p1", "p2", "p5"]) expect(s.lake(id, go + 1.1, 0).out).toBe(true);
    expect(s.boat("boat", go + 1.1)).toBeNull();
  });

  it("has the whole phone under water when the lake gives way to the ride", () => {
    for (const tall of PHONES) {
      for (const since of [WAVE_HALF - 0.04, WAVE_HALF, WAVE_HALF + 0.04]) {
        expect(waveY(since, tall), `${tall}`).toBeLessThan(0);
        expect(waveY(since, tall) + WAVE, `${tall}`).toBeGreaterThan(tall);
      }
      expect(waveY(0, tall) + WAVE + 60).toBeLessThanOrEqual(0);
      expect(waveY(2 * WAVE_HALF, tall) - 60).toBeGreaterThanOrEqual(tall);
    }
  });

  it("stands still in calm mode", () => {
    for (const sign of SIGNS) {
      const s = phone(4, { p1: "boat", p2: "p1", p3: "p2", p4: "p3" }, sign, SMALLEST);
      const seen = new Set<string>();
      for (let t = s.times!.cut!; t < s.times!.end; t += 0.02) seen.add(JSON.stringify([s.ride("p4", s.still(t), t, true), s.ahead(s.still(t), true)]));
      expect(seen.size).toBeLessThanOrEqual(2);
      const lake = new Set<string>();
      for (let t = 0; t < s.times!.cut!; t += 0.02) lake.add(JSON.stringify(s.lake("p4", s.still(t), t, true)));
      expect(lake.size).toBeLessThanOrEqual(2);
    }
  });
});

/** The rules as the box tells them, worked out from the boat outwards. */
function outwards(holds: Readonly<Record<string, Hold>>, n: number): Record<string, number> {
  const ids = Object.keys(holds);
  const points = Object.fromEntries(ids.map((id) => [id, 0]));
  let line = ids.filter((id) => holds[id] === "boat" || holds[id] === "boat2");
  for (let depth = 1; line.length; depth++) {
    const next = ids.filter((id) => line.includes(holds[id]));
    if (n !== 4 || depth < 3) for (const id of line) points[id] = (depth + next.filter((o) => holds[o] === id).length + (n === 6 && depth === 2 ? 3 : 0)) * (n >= 7 ? 2 : 1);
    line = next;
  }
  return points;
}

describe("a family that does as it pleases", () => {
  it("gets through every game, with the right points and time to answer", () => {
    for (let seed = 1; seed <= 150; seed++) {
      const rng = seededRng(seed);
      const int = (n: number) => Math.floor(rng() * n);
      const t = new TestTable(meta, rules, { people: 2 + int(9), seed });
      const total = Object.fromEntries(t.table.seats.map((s) => [s.id, 0]));
      for (let i = 0; !t.over; i++) {
        const at = `seed ${seed}, ${t.step}`;
        expect(i, at).toBeLessThan(3000);
        const was = state(t);
        const here = t.people.filter((p) => !p.gone && !t.asleep.has(p.id)).map((p) => p.id);
        const x = rng();
        if (x < 0.02 && here.length > 1) {
          t.leave(here[int(here.length)]);
          const freed = Object.keys(was.holds).filter((id) => state(t).holds[id] === undefined && !state(t).gone.includes(id));
          if (freed.length) {
            expect(rules.waiting(state(t)), at).toEqual(expect.arrayContaining(freed));
            expect(left(t), at).toBeGreaterThan(5);
          }
        } else if (x < 0.03) t.asleep.add(`p${1 + int(10)}`);
        else if (x < 0.05) t.table = extendTable(t.table, 15);
        else if (x < 0.07) t.skip();
        else if (x < 0.7 && here.length) {
          const on = ["boat", "boat2", ...t.table.seats.map((s) => s.id)][int(t.table.seats.length + 2)];
          t.move(here[int(here.length)], { type: "grab", on }, { quiet: true });
          t.now += int(1500);
          // Time runs out while people tap.
          if (left(t) < 0) t.pass();
        } else if (x < 0.8) t.now += rng() * left(t) * 1000;
        else expect(t.pass(), at).toBe(true);
        for (const id of rules.waiting(state(t))) expect(state(t).gone, at).not.toContain(id);
        if (was.phase !== "show" && state(t).phase === "show") expect(state(t).result!.points, at).toEqual(outwards(state(t).holds, was.ride));
        if (was.phase === "show" && state(t).phase !== "show") for (const [id, n] of Object.entries(outwards(was.holds, was.ride))) total[id] += n;
        expect(state(t).scores, at).toEqual(total);
      }
    }
  });
});
