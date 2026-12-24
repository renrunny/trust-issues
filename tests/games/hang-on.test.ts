import { describe, expect, it } from "vitest";
import { armOrder, barred, loopOf, ride, showTimes, type Hold } from "@/games/hang-on/engine";
import meta from "@/games/hang-on/meta";
import rules, { RIDES, type State, type View } from "@/games/hang-on/rules";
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

  it("draws the rope last if somebody has it", () => {
    const holds: Record<string, Hold> = { a: "boat", b: "a", c: "b", d: "c" };
    expect(armOrder(holds, ride(holds, null)).at(-1)).toBe("a");
    const all = showTimes(10);
    expect(all.arms).toHaveLength(10);
    expect(all.end).toBeLessThan(18);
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
