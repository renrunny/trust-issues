/** Nine Cats Between Us: the rules in words, the awkward moments, the sentences, the subjects, and whether a habit can win. */

import { describe, expect, it } from "vitest";
import { seededRng, type Rng } from "@/game/rng";
import { mostOf, SUBJECTS, type Kind } from "@/games/nine-cats/content";
import { drawDeck, enoughFor } from "@/games/nine-cats/deck";
import * as E from "@/games/nine-cats/engine";
import meta from "@/games/nine-cats/meta";
import rules, { type State, type View } from "@/games/nine-cats/rules";
import * as say from "@/games/nine-cats/told";
import { pocketMeta } from "@/hub/facts";
import { carryOnAt, joinTable, returnTable, viewTable } from "@/hub/table";
import { TestTable } from "../hub/harness";

const table = (people: number, seed = 5) => {
  const t = new TestTable(pocketMeta(meta)!, rules, { people, seed, pocket: true });
  // Everybody can have any number of cats.
  state(t).deck[0] = "cats";
  return t;
};
const state = (t: TestTable) => t.table.state as State;
const see = (t: TestTable, me: string | null = null) => t.view(me).view as View;
const phase = (t: TestTable) => state(t).phase;
/** What is left of the clock, in seconds. */
const left = (t: TestTable) => (t.table.clock!.at - t.now) / 1000;
const until = (t: TestTable, what: State["phase"]) => {
  for (let i = 0; phase(t) !== what; i++) {
    if (i > 60) throw new Error(`never got to ${what}, stuck at ${t.step}`);
    t.pass();
  }
};
const enter = (t: TestTable, numbers: Record<string, number>) => Object.entries(numbers).forEach(([id, n]) => t.move(id, { type: "number", n }));

/** Everybody's number is in, and the count is running. */
function count(t: TestTable, numbers: Record<string, number>) {
  enter(t, numbers);
  until(t, "climb");
  const start = t.now;
  const climb = state(t).climb!;
  return {
    climb,
    /** The second at which this place in the count comes up. */
    tick: (i: number) => climb.ticks[i],
    /** The first number that is too high for this total, as its place in the count. */
    tooHigh: (total: number) => climb.claims.findIndex((c) => c > total),
    /** Hits NO WAY at `at`; the message arrives `late` seconds after that. */
    noway: (id: string, at: number, late = 0.5) => {
      t.now = Math.max(t.now, start + (at + late) * 1000);
      return t.move(id, { type: "noway", at }, { quiet: true, step: `climb:${state(t).n}` });
    },
  };
}
const result = (t: TestTable) => {
  until(t, "show");
  return state(t).result!;
};

describe("the rules in words", () => {
  it("pays 3 for saying NO WAY when there are fewer", () => {
    const t = table(3);
    const c = count(t, { p1: 3, p2: 0, p3: 1 });
    c.noway("p2", c.tick(c.tooHigh(4)) + 0.4);
    expect(result(t)).toMatchObject({ verdict: "right", total: 4, callers: ["p2"], gained: { p1: 0, p2: 3, p3: 0 } });
  });

  it("pays the same for being right a little later, if nobody was faster", () => {
    const t = table(3);
    const c = count(t, { p1: 3, p2: 0, p3: 1 });
    c.noway("p1", c.tick(c.tooHigh(4) + 1) + 0.1);
    expect(result(t)).toMatchObject({ verdict: "right", gained: { p1: 3, p2: 0, p3: 0 } });
  });

  it("pays everybody else 1 when there really were that many, exactly that many included", () => {
    const t = table(3);
    const c = count(t, { p1: 3, p2: 0, p3: 1 });
    expect(c.climb.claims).toContain(4);
    c.noway("p2", c.tick(c.climb.claims.indexOf(4)) + 0.1);
    expect(result(t)).toMatchObject({ verdict: "wrong", claim: 4, total: 4, gained: { p1: 1, p2: 0, p3: 1 } });
  });

  it("counts the last one three times, and only that one", () => {
    expect(Array.from({ length: E.ROUNDS }, (_, i) => E.timesOf(i + 1))).toEqual([1, 1, 1, 1, 1, 1, 1, 3]);
    const t = table(2);
    until(t, "ask");
    state(t).n = E.ROUNDS;
    state(t).deck[E.ROUNDS - 1] = "cats";
    const c = count(t, { p1: 1, p2: 1 });
    c.noway("p1", c.tick(c.tooHigh(2)) + 0.1);
    expect(result(t).gained).toEqual({ p1: 9, p2: 0 });
  });

  it("lets the first thumb win, also when its message comes in second", () => {
    const t = table(3);
    const c = count(t, { p1: 1, p2: 1, p3: 1 });
    const at = c.tick(c.tooHigh(3));
    expect(c.noway("p1", at + 0.9, 0.3).ok).toBe(true);
    expect(phase(t)).toBe("lock");
    expect(c.noway("p2", at + 0.5, 1.6).ok).toBe(true);
    expect(result(t)).toMatchObject({ callers: ["p2"], beaten: [{ id: "p1", by: 0.4 }], gained: { p1: 0, p2: 3, p3: 0 } });
  });

  it("goes back to the number that thumb was looking at", () => {
    const t = table(2);
    const c = count(t, { p1: 4, p2: 4 });
    c.noway("p1", c.tick(3) + 0.1, 0.2);
    c.noway("p2", c.tick(3) - 0.2, 1);
    expect(result(t)).toMatchObject({ callers: ["p2"], claim: c.climb.claims[2] });
  });

  it("counts two thumbs within a tenth of a second as one voice: both are paid, or neither", () => {
    const right = table(3);
    let c = count(right, { p1: 1, p2: 1, p3: 1 });
    c.noway("p1", c.tick(c.tooHigh(3)) + 0.5);
    c.noway("p3", c.tick(c.tooHigh(3)) + 0.6);
    expect(result(right)).toMatchObject({ callers: ["p1", "p3"], beaten: [], gained: { p1: 3, p2: 0, p3: 3 } });
    const wrong = table(3);
    c = count(wrong, { p1: 1, p2: 1, p3: 9 });
    c.noway("p1", c.tick(1) + 0.5);
    c.noway("p2", c.tick(1) + 0.41);
    expect(result(wrong)).toMatchObject({ callers: ["p1", "p2"], gained: { p1: 0, p2: 0, p3: 1 } });
  });

  it("pays nobody when nobody says a word, too high or not", () => {
    for (const numbers of [{ p1: 1, p2: 1, p3: 0, p4: 0 }, { p1: 60, p2: 20, p3: 0, p4: 0 }]) {
      const t = table(4);
      const c = count(t, numbers);
      expect(result(t)).toMatchObject({ verdict: "silent", callers: [], claim: c.climb.claims.at(-1), gained: { p1: 0, p2: 0, p3: 0, p4: 0 } });
    }
  });

  it("turns the smallest number over first and keeps the one with the most explaining to do for last", () => {
    const t = table(5);
    count(t, { p1: 6, p2: 0, p3: 2, p4: 0, p5: 1 });
    expect(result(t)).toMatchObject({ rows: [{ id: "p2" }, { id: "p4" }, { id: "p5" }, { id: "p3" }, { id: "p1" }], sums: [0, 0, 1, 3, 9], most: ["p1"] });
  });

  it("puts everybody who shares the most in the spotlight, and nobody if it is zero", () => {
    const t = table(3);
    count(t, { p1: 2, p2: 0, p3: 2 });
    expect(result(t).most).toEqual(["p1", "p3"]);
    const u = table(3);
    count(u, { p1: 0, p2: 0, p3: 0 });
    expect(result(u).most).toEqual([]);
  });

  it("waits with the story until everybody carries on, and only then has the points in the standings", () => {
    const t = table(2);
    const c = count(t, { p1: 2, p2: 0 });
    c.noway("p2", c.tick(c.tooHigh(2)) + 0.2);
    until(t, "show");
    expect(state(t).scores).toEqual({ p1: 0, p2: 0 });
    t.pass();
    expect(phase(t)).toBe("story");
    expect(state(t).scores).toEqual({ p1: 0, p2: 3 });
    expect(left(t)).toBeGreaterThanOrEqual(2 * E.STORY_SECONDS);
    for (const id of ["p1", "p2"]) {
      const res = carryOnAt(t.table, rules, id, t.step, t.ctx());
      if (res.ok) t.table = res.table;
    }
    expect(t.step).toBe("ask:2:0");
  });

  it("takes eight subjects, and between eight and twelve minutes with stories", () => {
    for (const people of [2, 8]) {
      const t = table(people, 11);
      const began = t.now;
      const subjects = new Set<string>();
      while (!t.over) {
        if (phase(t) === "ask" && !state(t).go) {
          subjects.add(state(t).deck[state(t).n - 1]);
          t.now += 8000;
          for (const p of t.people) t.move(p.id, { type: "number", n: 1 });
        } else if (phase(t) === "climb") {
          t.now += 13_000;
          t.move("p1", { type: "noway", at: 13 });
        } else if (phase(t) === "story") {
          t.now += 20_000;
          t.skip();
        } else t.pass();
      }
      expect(subjects.size).toBe(E.ROUNDS);
      const minutes = (t.now - began) / 60_000;
      expect(minutes).toBeGreaterThan(7);
      expect(minutes).toBeLessThan(12);
    }
  });
});

describe("the count", () => {
  const paces = SUBJECTS.map((s) => ({ s, pace: { typ: s.typ, spread: s.spread, most: mostOf(s) } }));

  it("knows the subject and how many people are in it, and nobody's number", () => {
    const plan = (numbers: Record<string, number>) => {
      const t = table(4, 77);
      count(t, numbers);
      return state(t).climb;
    };
    expect(plan({ p1: 0, p2: 0, p3: 0, p4: 0 })).toEqual(plan({ p1: 40, p2: 9, p3: 1, p4: 80 }));
  });

  it("goes up in round numbers, starts well below what is usual and ends well above", () => {
    const rng = seededRng(3);
    for (const { s, pace } of paces)
      for (const people of [2, 3, 4, 6, 8]) {
        if (!enoughFor(s, people)) continue;
        const usual = s.typ * people;
        const { claims, ticks, end } = E.planClimb(pace, people, rng);
        const at = `${s.id} with ${people}: ${claims}`;
        expect(claims.every((c, i) => Number.isInteger(c) && c > (claims[i - 1] ?? 0)), at).toBe(true);
        for (let i = 2; i < claims.length; i++) expect(claims[i] - claims[i - 1], at).toBeGreaterThanOrEqual(claims[i - 1] - claims[i - 2]);
        expect(claims[0], at).toBeLessThanOrEqual(Math.max(1, usual * 0.62));
        expect(claims.length, at).toBeLessThanOrEqual(E.LONGEST);
        expect(claims.at(-1)!, at).toBeGreaterThan(Math.min(usual * 1.7, pace.most * people));
        // The number before the last can always be reached: nobody is asked to believe the impossible for long.
        expect(claims.at(-2)!, at).toBeLessThanOrEqual(pace.most * people);
        // Nobody waits longer than half a minute, and there is time to breathe between two numbers.
        expect(end, at).toBeLessThan(37);
        for (let i = 1; i < ticks.length; i++) expect(ticks[i] - ticks[i - 1], at).toBeGreaterThan(1.3);
      }
  });

  it("can't be beaten by counting its steps: where the usual total sits changes every time", () => {
    const rng = seededRng(9);
    const at: number[] = [];
    for (let i = 0; i < 400; i++) at.push(E.ladder({ typ: 7, spread: 5, most: 99 }, 6, rng).findIndex((c) => c > 42));
    expect(Math.max(...at) - Math.min(...at)).toBeGreaterThanOrEqual(4);
  });

  it("explains the button first, the first time", () => {
    const t = table(2);
    expect(count(t, { p1: 1, p2: 1 }).climb.ticks[0]).toBe(E.FIRST_LEAD);
    until(t, "ask");
    expect(count(t, { p1: 1, p2: 1 }).climb.ticks[0]).toBe(E.LEAD);
  });

  it("is up for the same number on every phone at every moment", () => {
    const c = { ticks: [2, 4, 6] };
    expect([0, 1.99, 2, 3.9, 4, 100].map((t) => E.rungAt(c, t))).toEqual([-1, -1, 0, 0, 1, 2]);
  });
});

describe("entering a number", () => {
  it("doesn't wait once everybody is in, and leaves a moment to fix a slip", () => {
    const t = table(3);
    enter(t, { p1: 22, p2: 0 });
    expect(left(t)).toBeGreaterThan(20);
    enter(t, { p3: 1 });
    expect(left(t)).toBeCloseTo(E.SETTLE_SECONDS);
    enter(t, { p1: 2 });
    until(t, "climb");
    expect(state(t).numbers).toEqual({ p1: 2, p2: 0, p3: 1 });
  });

  it("still takes a number that was on its way when the time ran out", () => {
    const t = table(3);
    enter(t, { p1: 1, p2: 1 });
    const step = t.step;
    t.pass();
    expect(phase(t)).toBe("lock");
    t.now += 1200;
    t.move("p3", { type: "number", n: 7 }, { step });
    until(t, "climb");
    expect(state(t).in).toEqual(["p1", "p2", "p3"]);
  });

  it("goes on without whoever has no number: not in the total, not in the points, and no NO WAY", () => {
    const t = table(3);
    const c = count(t, { p1: 5, p2: 0 });
    expect(see(t)).toMatchObject({ in: ["p1", "p2"], out: ["p3"] });
    expect(c.noway("p3", c.tick(0) + 0.1).ok).toBe(false);
    c.noway("p2", c.tick(0) + 0.1);
    expect(result(t).gained).toEqual({ p1: 1, p2: 0 });
    until(t, "ask");
    expect(state(t).scores).toEqual({ p1: 1, p2: 0, p3: 0 });
    // Back from the restroom, and in at once.
    enter(t, { p1: 1, p2: 1, p3: 1 });
    until(t, "climb");
    expect(state(t).in).toEqual(["p1", "p2", "p3"]);
  });

  it("stops waiting for a phone that missed two in a row, until it answers again", () => {
    const t = table(3);
    for (let n = 1; n <= 2; n++) {
      enter(t, { p1: 1, p2: 1 });
      expect(state(t).go).toBe(false);
      until(t, "climb");
      until(t, "ask");
    }
    expect(rules.waiting(state(t))).toEqual(["p1", "p2"]);
    enter(t, { p1: 1, p2: 1 });
    expect(state(t).go).toBe(true);
    // It can still get in.
    enter(t, { p3: 4 });
    until(t, "climb");
    expect(state(t).in).toEqual(["p1", "p2", "p3"]);
    until(t, "ask");
    expect(rules.waiting(state(t))).toEqual(["p1", "p2", "p3"]);
  });

  it("holds its breath for four minutes when only one of two is there, and goes on as soon as the other is back", () => {
    const t = table(2);
    enter(t, { p1: 3 });
    t.pass();
    t.pass();
    expect(see(t)).toMatchObject({ phase: "ask", patient: true, ready: ["p1"], counting: ["p2"] });
    expect(left(t)).toBeCloseTo(E.PATIENCE_SECONDS);
    t.now += 230_000;
    enter(t, { p2: 1 });
    expect(state(t)).toMatchObject({ go: true, patient: false });
    until(t, "climb");
    expect(state(t).numbers).toEqual({ p1: 3, p2: 1 });
  });

  it("gives the rest of the row a moment too, once the second one is back", () => {
    const t = table(4);
    for (let i = 0; i < 2; i++) t.pass();
    expect(state(t).patient).toBe(true);
    enter(t, { p1: 3 });
    expect(left(t)).toBeGreaterThan(200);
    enter(t, { p4: 1 });
    expect(left(t)).toBeCloseTo(E.BACK_SECONDS);
  });

  it("is over when everybody has wandered off, with the points as they were", () => {
    const t = table(2);
    const c = count(t, { p1: 2, p2: 0 });
    c.noway("p2", c.tick(c.tooHigh(2)) + 0.2);
    until(t, "ask");
    const from = t.now;
    while (!t.over) t.pass();
    expect((t.now - from) / 60_000).toBeLessThan(10);
    expect(t.table.results!.places).toMatchObject([{ id: "p2", place: 1, score: 3 }, { id: "p1", place: 2, score: 0 }]);
  });

  it("knows that there are only seven dwarfs", () => {
    const t = table(2);
    state(t).deck[0] = "dwarfs";
    const res = t.move("p1", { type: "number", n: 8 }, { quiet: true });
    expect(res).toMatchObject({ ok: false, message: "There are only 7. Nice try." });
    // Where there is no such limit, the highest number simply is the highest number.
    state(t).deck[0] = "cats";
    t.move("p1", { type: "number", n: 400 });
    expect(see(t, "p1").mine!.number).toBe(99);
  });

  it("takes longer when you have to go and look", () => {
    const t = table(2);
    count(t, { p1: 1, p2: 1 });
    state(t).deck[1] = "keys";
    until(t, "ask");
    expect(left(t)).toBeCloseTo(E.ASK_SECONDS + E.LOOK_SECONDS);
  });
});

describe("not this one", () => {
  it("swaps the subject when two people say so, and tells nobody who", () => {
    const t = table(4);
    enter(t, { p1: 1 });
    const before = [null, "p1", "p2", "p4"].map((id) => JSON.stringify(t.view(id)));
    t.move("p3", { type: "nope" });
    t.move("p3", { type: "nope" });
    expect([null, "p1", "p2", "p4"].map((id) => JSON.stringify(t.view(id)))).toEqual(before);
    expect(see(t, "p3").mine!.nope).toBe(true);
    const step = t.step;
    t.move("p1", { type: "nope" });
    expect(see(t)).toMatchObject({ phase: "ask", n: 1, instead: true, ready: [] });
    expect(see(t).subject.id).not.toBe("cats");
    // The number for the old one doesn't count for the new one.
    expect(t.move("p2", { type: "number", n: 3 }, { quiet: true, step }).ok).toBe(false);
  });

  it("takes only one of two people", () => {
    const t = table(2);
    t.move("p2", { type: "nope" });
    expect(see(t)).toMatchObject({ instead: true, n: 1 });
  });

  it("counts again when somebody leaves: one of two is enough, also if it was said when we were three", () => {
    const t = table(3);
    t.move("p1", { type: "nope" });
    t.leave("p3");
    expect(see(t)).toMatchObject({ instead: true, n: 1 });
    expect(see(t).subject.id).not.toBe("cats");
  });

  it("runs out of other subjects before anybody runs out of patience", () => {
    const t = table(2);
    for (let i = 0; i < E.SPARES; i++) t.move("p1", { type: "nope" });
    expect(see(t).nope.open).toBe(false);
    expect(t.move("p1", { type: "nope" }, { quiet: true }).ok).toBe(false);
    expect(new Set(state(t).deck.slice(0, E.ROUNDS)).size).toBe(E.ROUNDS);
  });
});

describe("secrets", () => {
  it("shows nobody a number but their own until the show", () => {
    const t = table(3);
    enter(t, { p1: 57, p2: 0 });
    for (const who of [null, "p2", "p3"]) {
      expect(JSON.stringify(t.view(who)), String(who)).not.toContain("57");
      expect(see(t, who).ready).toEqual(["p1", "p2"]);
    }
    expect(see(t, "p1").mine!.number).toBe(57);
    enter(t, { p3: 1 });
    until(t, "climb");
    // The claims are round numbers and could be anything. So look for the numbers themselves.
    for (const who of [null, "p2", "p3"]) expect(see(t, who)).toMatchObject({ show: null, stopped: false, subject: { tell: null } });
    for (const who of [null, "p2", "p3"]) expect(JSON.stringify(see(t, who))).not.toContain('"numbers"');
    until(t, "show");
    expect(see(t).show!.rows.at(-1)).toEqual({ id: "p1", n: 57 });
  });

  it("says that somebody stopped it, and not who, while an earlier one may still be on its way", () => {
    const t = table(3);
    const c = count(t, { p1: 1, p2: 1, p3: 1 });
    c.noway("p2", c.tick(1) + 0.2);
    for (const who of [null, "p1", "p3"]) {
      const v = see(t, who);
      expect(v).toMatchObject({ phase: "lock", stopped: true, show: null });
      expect(JSON.stringify({ ...v, in: [], scores: {} })).not.toContain("p2");
    }
    expect(see(t, "p2").mine!.called).toBeCloseTo(c.tick(1) + 0.2);
    expect(t.step).toBe("climb:1");
  });

  it("never sends how the count is paced", () => {
    const t = table(3);
    expect(Object.keys(see(t).subject)).not.toEqual(expect.arrayContaining(["typ"]));
    expect(see(t).subject).not.toHaveProperty("spread");
  });
});

describe("life at the bar", () => {
  it("takes a NO WAY that needed three seconds, at the number it was said to", () => {
    const t = table(2);
    const c = count(t, { p1: 9, p2: 9 });
    c.noway("p1", c.tick(1) + 0.3, 3.4);
    expect(result(t)).toMatchObject({ callers: ["p1"], claim: c.climb.claims[1] });
  });

  it("still takes one at the last number after the count has ended", () => {
    const t = table(2);
    const c = count(t, { p1: 1, p2: 1 });
    t.pass();
    expect(phase(t)).toBe("lock");
    expect(see(t).stopped).toBe(false);
    expect(c.noway("p2", c.climb.end - 0.2, 1).ok).toBe(true);
    expect(result(t)).toMatchObject({ callers: ["p2"], claim: c.climb.claims.at(-1) });
  });

  it("doesn't take one before there is a number, nor after it is over, nor from the future", () => {
    const t = table(2);
    const c = count(t, { p1: 1, p2: 1 });
    expect(c.noway("p1", 0.5).ok).toBe(false);
    // A phone whose clock runs ahead gets no more than a blink of it.
    c.noway("p1", c.tick(0) + 60, -60 + 0.2);
    expect(state(t).calls.p1).toBeLessThan(c.tick(0) + 0.5);
    until(t, "show");
    expect(t.move("p2", { type: "noway", at: 5 }, { quiet: true }).ok).toBe(false);
  });

  it("holds the count still during a pause", () => {
    const t = table(2);
    const c = count(t, { p1: 4, p2: 4 });
    t.now += (c.tick(2) + 0.1) * 1000;
    t.pause(60_000);
    t.now += 300;
    t.move("p1", { type: "noway", at: c.tick(2) + 0.3 });
    expect(result(t).claim).toBe(c.climb.claims[2]);
  });

  it("drops the number of somebody who leaves before the count, and keeps it once the count is on", () => {
    const t = table(4);
    enter(t, { p1: 1, p2: 1, p4: 9 });
    t.leave("p4");
    expect(state(t).go).toBe(false);
    enter(t, { p3: 1 });
    expect(state(t).go).toBe(true);
    until(t, "climb");
    t.leave("p3");
    expect(result(t).total).toBe(3);
    expect(rules.waiting(state(t))).toEqual([]);
  });

  it("starts at once when the only one still counting leaves", () => {
    const t = table(3);
    enter(t, { p1: 1, p2: 1 });
    t.leave("p3");
    expect(state(t).go).toBe(true);
  });

  it("ends when only one is left: there is nothing between one person", () => {
    const t = table(2);
    const c = count(t, { p1: 2, p2: 0 });
    c.noway("p2", c.tick(c.tooHigh(2)) + 0.2);
    t.leave("p1");
    until(t, "story");
    t.pass();
    expect(t.over).toBe(true);
    const u = table(2);
    u.leave("p1");
    expect(u.over).toBe(true);
  });

  it("keeps the last picture about the subject that was counted, when somebody leaves in the middle of it", () => {
    const t = table(2);
    count(t, { p1: 2, p2: 0 });
    t.leave("p1");
    while (!t.over) t.pass();
    expect(see(t)).toMatchObject({ phase: "over", n: 1, subject: { id: "cats" }, show: { total: 2 } });
  });

  it("seats a friend who arrives level with whoever is last, and only counts them from the next subject on", () => {
    const t = table(3);
    state(t).scores = { p1: 7, p2: 4, p3: 5 };
    count(t, { p1: 1, p2: 1, p3: 1 });
    t.people.push({ id: "p4", name: "Di", avatar: 9, gone: false });
    t.table = joinTable(t.table, rules, "p4", t.ctx()).table;
    expect(state(t).scores.p4).toBe(4);
    expect(see(t, "p4").mine!.in).toBe(false);
    until(t, "ask");
    expect(rules.waiting(state(t))).toContain("p4");
  });

  it("gives somebody who left by accident their points back", () => {
    const t = table(3);
    state(t).scores = { p1: 7, p2: 4, p3: 5 };
    t.leave("p1");
    t.people.find((p) => p.id === "p1")!.gone = false;
    t.table = returnTable(t.table, rules, "p1", t.ctx()).table;
    expect(state(t).scores.p1).toBe(7);
    enter(t, { p1: 1, p2: 1, p3: 1 });
    expect(state(t).go).toBe(true);
  });

  it("ends when somebody presses Skip on everything, with answers and without", () => {
    for (const answers of [true, false]) {
      const t = table(4);
      for (let i = 0; !t.over; i++) {
        expect(i, t.step).toBeLessThan(60);
        if (answers && phase(t) === "ask") enter(t, { p1: 1, p2: 0, p3: 2, p4: 1 });
        t.now += 800;
        t.skip();
      }
      expect(state(t).scores).toEqual({ p1: 0, p2: 0, p3: 0, p4: 0 });
    }
  });

  it("tells a phone that slept or was reloaded everything it needs, in every phase", () => {
    const t = table(3);
    enter(t, { p1: 4, p2: 1 });
    expect(see(t, "p1")).toMatchObject({ phase: "ask", mine: { number: 4 }, counting: ["p3"] });
    enter(t, { p3: 0 });
    until(t, "climb");
    const start = t.now;
    const { ticks } = state(t).climb!;
    t.now = start + (ticks[2] + 0.5) * 1000;
    expect(see(t, "p1").climb!.ticks).toEqual(ticks);
    expect(t.view("p1").clock).toMatchObject({ steady: true });
    t.move("p1", { type: "noway", at: ticks[2] + 0.4 });
    // The same tap once more, because the answer got lost: nothing changes.
    t.move("p1", { type: "noway", at: ticks[2] + 0.4 }, { quiet: true });
    expect(see(t, "p1")).toMatchObject({ phase: "lock", stopped: true, mine: { number: 4, in: true, called: ticks[2] + 0.4 } });
    until(t, "show");
    expect(see(t, "p1").show!.times).toEqual(see(t).show!.times);
    until(t, "story");
    expect(see(t, "p1")).toMatchObject({ subject: { id: "cats", tell: "Names, please. All of them." }, show: { most: ["p1"] } });
  });

  it("works with eight, all of whom hit it at once", () => {
    const t = table(8);
    const c = count(t, Object.fromEntries(t.people.map((p, i) => [p.id, i])));
    for (const [i, p] of t.people.entries()) c.noway(p.id, c.tick(2) + 0.05 * i, 0.4);
    const r = result(t);
    expect(r).toMatchObject({ total: 28, verdict: "wrong", callers: ["p1", "p2", "p3"], most: ["p8"] });
    expect(r.beaten.map((b) => b.id)).toEqual(["p4", "p5", "p6", "p7", "p8"]);
    expect(Object.values(r.gained)).toEqual([0, 0, 0, 1, 1, 1, 1, 1]);
    expect(r.times.end).toBeLessThan(17);
  });
});

describe("a liar at the table", () => {
  it("gets no more than the others for a wild number, and nothing at all once they have learned to keep quiet", () => {
    const t = table(3);
    let c = count(t, { p1: 99, p2: 1, p3: 1 });
    c.noway("p2", c.tick(3));
    expect(result(t).gained).toEqual({ p1: 1, p2: 0, p3: 1 });
    until(t, "ask");
    state(t).deck[1] = "dogs";
    c = count(t, { p1: 99, p2: 1, p3: 1 });
    expect(result(t).gained).toEqual({ p1: 0, p2: 0, p3: 0 });
  });

  it("has to press a button that says I can explain, and so does a thumb that slipped", () => {
    const wild = see(table(3)).subject.wild!;
    expect(wild).toBe(12);
    expect([null, 0, 11, 12, 99].map((n) => say.enterLabel(n, wild))).toEqual(["That's my number", "That's my number", "That's my number", "I can explain", "I can explain"]);
    expect(say.enterLabel(7, null)).toBe("That's my number");
  });

  it("hears about it in front of everybody, and more so the second time", () => {
    const t = table(3);
    const name = (id: string) => ({ p1: "Joe", p2: "Bo", p3: "Cy" })[id]!;
    count(t, { p1: 40, p2: 1, p3: 1 });
    expect(result(t).wild).toBe(1);
    expect(say.spotlight(result(t), name)).toEqual({ who: "Joe", number: "40", line: "Joe says there's an explanation.", aside: "Carry on when you believe it." });
    expect(say.spotlight(result(t), name, "p1")).toMatchObject({ line: "You said you can explain.", aside: "They carry on when they believe it." });
    until(t, "ask");
    state(t).deck[1] = "dogs";
    count(t, { p1: 40, p2: 13, p3: 1 });
    expect(result(t).wild).toBe(2);
    expect(say.spotlight(result(t), name).line).toBe("Joe again. What a life Joe has had.");
    until(t, "ask");
    state(t).deck[2] = "cats";
    // Somebody else, for the first time.
    count(t, { p1: 1, p2: 12, p3: 1 });
    expect(result(t).wild).toBe(1);
    until(t, "ask");
    state(t).deck[3] = "cats";
    // An ordinary number, and one that two people share.
    count(t, { p1: 11, p2: 2, p3: 1 });
    expect(result(t).wild).toBe(0);
    until(t, "ask");
    state(t).deck[4] = "cats";
    count(t, { p1: 40, p2: 40, p3: 1 });
    expect(result(t).wild).toBe(0);
  });

  it("is hardly ever suspected of an honest number", () => {
    const r = seededRng(8);
    let wild = 0;
    for (let i = 0; i < 40_000; i++) {
      const s = SUBJECTS[i % SUBJECTS.length];
      const from = E.wildFrom({ typ: s.typ, spread: s.spread, most: mostOf(s) });
      if (from !== null && real(r, s.typ, s.spread, mostOf(s)) >= from) wild++;
    }
    expect(wild / 40_000).toBeLessThan(0.02);
  });
});

describe("the show", () => {
  it("lasts nine to seventeen seconds, zeros go quickly, and it holds its breath before the last one", () => {
    for (let n = 2; n <= 8; n++)
      for (const zeros of [0, n - 1, n]) {
        const rows = Array.from({ length: n }, (_, i) => ({ id: `p${i}`, n: i < zeros ? 0 : i + 1 }));
        const s = E.showTimes({ rows });
        expect(s.turns).toHaveLength(n);
        expect(s.turns[0]).toBeGreaterThan(s.caller + 1.5);
        for (let i = 1; i < n; i++) expect(s.turns[i] - s.turns[i - 1]).toBeGreaterThan(0.7);
        expect(s.turns[n - 1] - s.hush).toBeCloseTo(E.HUSH);
        expect(s.hush - s.turns[n - 2]).toBeGreaterThan(0.7);
        expect(s.end).toBeGreaterThan(9);
        expect(s.end).toBeLessThan(17);
        expect(s.caller < s.turns[0] && s.turns[n - 1] < s.verdict && s.verdict < s.points && s.points < s.end).toBe(true);
      }
  });
});

describe("what the phones say", () => {
  const NAMES: Record<string, string> = { a: "Ana", b: "Bo", c: "Carol", d: "Dee" };
  const name = (id: string) => NAMES[id];
  const climb: E.Climb = { claims: [1, 2, 3, 4, 5, 6, 8, 10], ticks: [1, 2, 3, 4, 5, 6, 7, 8], end: 9 };

  /** Every way three or four people can have between 0 and 3, and anybody can stop it anywhere. */
  function* all(): Generator<{ ids: string[]; numbers: Record<string, number>; o: E.Outcome }> {
    for (const ids of [["a", "b"], ["a", "b", "c"], ["a", "b", "c", "d"]])
      for (let k = 0; k < 4 ** ids.length; k++) {
        const numbers = Object.fromEntries(ids.map((id, i) => [id, Math.floor(k / 4 ** i) % 4]));
        for (const callers of [[], ["a"], ["a", "b"], ids])
          for (const at of [1.5, 4.5, 8.5]) yield { ids, numbers, o: E.outcome({ ids, numbers, climb, calls: Object.fromEntries(callers.map((id) => [id, at])), ended: 9, times: 1 }) };
      }
  }

  it("is true, whatever anybody has and whoever stops it", () => {
    let seen = 0;
    for (const { ids, numbers, o } of all()) {
      seen++;
      const what = JSON.stringify({ numbers, callers: o.callers, claim: o.claim });
      const high = Math.max(...Object.values(numbers));
      const said = say.verdictLine(o, name);
      expect(/\bright\b/.test(said), what).toBe(o.callers.length > 0 && o.total < o.claim);
      expect(/\bwrong\b/.test(said), what).toBe(o.callers.length > 0 && o.total >= o.claim);
      if (/Exactly/.test(said)) expect(o.total, what).toBe(o.claim);
      expect(/nobody/i.test(`${said} ${say.callLine(o, name)}`), what).toBe(!o.callers.length);
      if (/by one/.test(said)) expect(o.total, what).toBe(o.claim - 1);
      if (/even close/.test(said)) expect(Math.abs(o.total - o.claim), what).toBeGreaterThan(3);
      if (/nobody said so/.test(said)) expect(o.total, what).toBeLessThan(o.claim);
      if (/was true/.test(said)) expect(o.total, what).toBeGreaterThanOrEqual(o.claim);
      for (const id of o.callers) expect(say.callLine(o, name), what).toContain(NAMES[id]);

      const gain = say.gainLine(o, name);
      const won = ids.filter((id) => o.gained[id] > 0);
      if (/everybody/.test(gain)) expect(won, what).toEqual(ids);
      else if (/Nobody/.test(gain)) expect(won, what).toEqual([]);
      else for (const id of ids) expect(gain.includes(NAMES[id]), `${what} ${gain}`).toBe(won.includes(id));

      const light = say.spotlight({ ...o, wild: 0 }, name);
      const top = ids.filter((id) => high > 0 && numbers[id] === high);
      expect(o.most, what).toEqual(top);
      if (!top.length) expect(light, what).toMatchObject({ who: "Nobody", number: "0" });
      else {
        expect(light.number, what).toBe(top.length > 1 ? `${high} each` : String(high));
        if (/All|only one/.test(light.aside ?? "")) expect(o.total, what).toBe(high);
        if (/half/.test(light.aside ?? "")) expect(high * 2 > o.total && high < o.total, what).toBe(true);
        if (/same number/.test(light.line)) expect(new Set(Object.values(numbers)).size, what).toBe(1);
      }
      for (const me of ids)
        for (const line of [say.callLine(o, name, me), say.verdictLine(o, name, me), say.gainLine(o, name, me), light.line, say.spotlight({ ...o, wild: 0 }, name, me).line]) {
          expect(line, what).toMatch(/^[A-Z0-9].*\.$/);
          expect(line, what).not.toMatch(/\bYou (was|has)\b|\b(Ana|Bo|Carol|Dee) (were|have)\b(?<!and \w+ (were|have))|undefined|NaN/);
        }
    }
    expect(seen).toBe((16 + 64 + 256) * 12);
  });

  it("speaks to whoever holds the phone", () => {
    const o = E.outcome({ ids: ["a", "b", "c"], numbers: { a: 3, b: 0, c: 0 }, climb, calls: { b: 2.5, c: 2.55, a: 2.9 }, ended: 9, times: 1 });
    expect(say.callLine(o, name)).toBe("Bo and Carol said no way to 2, together.");
    expect(say.callLine(o, name, "c")).toBe("You and Bo said no way to 2, together.");
    expect(say.verdictLine(o, name, "b")).toBe("You and Carol were wrong. It was true all along.");
    expect(say.gainLine(o, name)).toBe("1 for Ana.");
    expect(say.gainLine(o, name, "a")).toBe("1 for you.");
    expect(say.beatenLine(o, name)).toBe("Ana was 0.4 seconds behind.");
    expect(say.beatenLine(o, name, "a")).toBe("You were 0.4 seconds behind.");
    expect(say.spotlight({ ...o, wild: 0 }, name)).toEqual({ who: "Ana", number: "3", line: "Ana has some explaining to do.", aside: "All 3 come from Ana." });
    expect(say.spotlight({ ...o, wild: 0 }, name, "a")).toEqual({ who: "You", number: "3", line: "You have some explaining to do.", aside: "All 3 come from you." });
  });

  it("says what is special about this one, and only what is true", () => {
    const plain = { n: 4, times: 1, look: false, instead: false };
    expect(say.noteLine(plain)).toBeNull();
    expect(say.noteLine({ ...plain, n: 1 })).toBe("Whoever has the most has to explain it.");
    expect(say.noteLine({ ...plain, look: true })).toBe("You may go and look.");
    expect(say.noteLine({ ...plain, n: 8, times: 3 })).toBe("The last one. It counts triple.");
    expect(say.noteLine({ ...plain, instead: true })).toBe("Somebody would rather not. Try this one.");
    expect(say.noteLine({ ...plain, n: 8, times: 3, instead: true })).toBe("Somebody would rather not. This one counts triple.");
    expect(say.aloneLine({ n: 7, of: 8 })).toBe("This one goes on without you. You're in the next.");
    expect(say.aloneLine({ n: 8, of: 8 })).toBe("This one goes on without you.");
    expect(say.stoppedLine({ stopped: false, people: 4, called: false })).toBe("Nobody?");
    expect(say.stoppedLine({ stopped: true, people: 4, called: false })).toBe("Who was that?");
    expect(say.stoppedLine({ stopped: true, people: 4, called: true })).toBe("You said it.");
    expect(say.stoppedLine({ stopped: true, people: 2, called: false })).toBeNull();
  });

  it("knows who is missing, with one, with some and with a crowd", () => {
    expect(say.countingLine([], name)).toBeNull();
    expect(say.countingLine(["a"], name, "a")).toBeNull();
    expect(say.countingLine(["a", "b"], name, "a")).toBe("Bo is still counting.");
    expect(say.countingLine(["b", "c"], name, "a")).toBe("Bo and Carol are still counting.");
    expect(say.countingLine(["b", "c", "d", "e"], name, "a")).toBe("4 people are still counting.");
    expect(say.withoutLine([], name)).toBeNull();
    expect(say.withoutLine(["b"], name)).toBe("Without Bo");
    expect(say.withoutLine(["b", "c"], name, "c")).toBe("Without you and Bo");
    expect(say.withoutLine(["a", "b", "c", "d"], name)).toBe("Without 4 of us");
    expect(say.addedLine(["a", "b"], [], name, "a")).toBe("You and Bo, added up.");
    expect(say.addedLine(["a", "b"], ["c"], name, "c")).toBe("2 of us, added up.");
    expect(say.addedLine(["a", "b", "c", "d"], [], name, "a")).toBe("All 4 of us, added up.");
    expect(say.patienceLine(["b"], name, "a")).toBe("Waiting for Bo. No rush.");
    expect(say.patienceLine(["a", "b", "c"], name, "a")).toBe("Waiting for somebody else to have a number. No rush.");
  });
});

describe("the subjects", () => {
  it("are more than 200, about a third of each kind, and each is there once", () => {
    expect(SUBJECTS.length).toBeGreaterThanOrEqual(200);
    expect(new Set(SUBJECTS.map((s) => s.id)).size).toBe(SUBJECTS.length);
    expect(new Set(SUBJECTS.map((s) => s.ask)).size).toBe(SUBJECTS.length);
    for (const kind of ["pop", "life", "now"] as Kind[]) expect(SUBJECTS.filter((s) => s.kind === kind).length / SUBJECTS.length, kind).toBeGreaterThan(0.25);
  });

  it("read well with one and with many, and fit on a phone", () => {
    for (const s of SUBJECTS) {
      const [one, many] = [1, 9].map((n) => say.claimLine(s, n));
      for (const line of [one, many, s.ask, s.tell]) {
        expect(line, s.id).not.toMatch(/[()[\]|]|undefined| {2}|—|–|!|at at/);
        // The straight quote is fine; what we never want is an emoji or a letter that the font hasn't got.
        expect(line, s.id).toMatch(/^[\x20-\x7e]+$/);
      }
      expect(one, s.id).toMatch(/^Between us .* at least 1 [A-Za-z]/);
      expect(s.ask.length, s.ask).toBeLessThanOrEqual(60);
      expect(say.claimStart(s).length, s.have).toBeLessThanOrEqual(58);
      expect(say.unitOf(s.unit, 9).length, s.unit).toBeLessThanOrEqual(42);
      expect(s.tell.length, s.tell).toBeLessThanOrEqual(48);
      expect(s.tell, s.id).toMatch(/^[A-Z].*[.?]$/);
      expect(s.typ, s.id).toBeGreaterThan(0);
      expect(s.typ, s.id).toBeLessThan(mostOf(s));
      // Empty in January, and on the first of the month.
      expect(`${s.ask} ${s.unit}`, s.id).not.toMatch(/this (year|month|week)/);
      expect(`${one} ${s.ask} ${s.tell}`.toLowerCase(), s.id).not.toMatch(/\b(ex|exes|beer|wine|drunk|vodka|shots?|weigh|diet|debt|church|vote|voted|doctor|hospital|funeral|god|sexy?|naked)\b/);
    }
    expect(say.claimLine({ have: "we've had", unit: "cat(s)" }, 9)).toBe("Between us we've had at least 9 cats");
    expect(say.claimLine({ have: "we've snuck out of", unit: "[party|parties] this year" }, 1)).toBe("Between us we've snuck out of at least 1 party this year");
  });

  it("make a good evening: easy first, kinds in turn, no lookalikes, enough to count", () => {
    for (let seed = 1; seed <= 60; seed++) {
      const people = 2 + (seed % 7);
      const ids = drawDeck(seededRng(seed), {}, people);
      expect(new Set(ids).size).toBe(E.ROUNDS + E.SPARES);
      const deck = ids.map((id) => SUBJECTS.find((s) => s.id === id)!);
      const game = deck.slice(0, E.ROUNDS);
      // The one in the title, the first time. After that something as easy.
      expect(game[0].id).toBe("cats");
      const later = drawDeck(seededRng(seed), { cats: 1 }, people).map((id) => SUBJECTS.find((s) => s.id === id)!);
      expect(later[0].id).not.toBe("cats");
      expect(later[0].typ).toBeLessThanOrEqual(5);
      expect(later[0].look || later[0].big).toBeFalsy();
      for (let i = 1; i < E.ROUNDS; i++) expect(later[i].kind).not.toBe(later[i - 1].kind);
      expect(game[0].look || game[0].big).toBeFalsy();
      expect(game.at(-1)!.look || game.at(-1)!.big).toBeFalsy();
      for (let i = 1; i < game.length; i++) expect(game[i].kind).not.toBe(game[i - 1].kind);
      expect(game.filter((s) => s.big).length).toBeLessThanOrEqual(2);
      expect(game.filter((s) => s.look).length).toBeLessThanOrEqual(2);
      const sets = game.flatMap((s) => s.set ?? []);
      expect(new Set(sets).size).toBe(sets.length);
      // A spare can end up in any place, also in the last one.
      for (const s of deck.slice(E.ROUNDS)) expect(s.look || s.big, s.id).toBeFalsy();
      for (const s of deck) expect(enoughFor(s, people), `${s.id} with ${people}`).toBe(true);
    }
  });

  it("don't come back before the others have had their turn", () => {
    const seen: Record<string, number> = {};
    const rng = seededRng(4);
    let again = 0;
    for (let game = 1; game <= 12; game++)
      for (const id of drawDeck(rng, seen, 4).slice(0, E.ROUNDS)) {
        if (seen[id]) again++;
        seen[id] = game;
      }
    expect(again).toBeLessThanOrEqual(2);
  });
});

describe("an evening at a loud bar", () => {
  it("survives whatever eight people do to it", () => {
    for (let seed = 1; seed <= 60; seed++) {
      const rng = seededRng(seed);
      const int = (n: number) => Math.floor(rng() * n);
      const t = table(2 + int(7), seed);
      for (let i = 0; !t.over; i++) {
        const at = `seed ${seed}, ${t.step}`;
        expect(i, at).toBeLessThan(3000);
        const before = state(t);
        const people = t.people.filter((p) => !p.gone);
        const x = rng();
        const who = people[int(people.length)]?.id;
        if (x < 0.01 && people.length > 1) t.leave(who);
        else if (x < 0.02) t.pause(int(90_000));
        else if (x < 0.03) t.skip();
        else if (x < 0.05) t.move(who, { type: "nope" }, { quiet: true });
        else if (x < 0.55 && phase(t) !== "climb") t.move(who, { type: "number", n: int(12) }, { quiet: true });
        else if (x < 0.6) t.move(who, { type: "noway", at: rng() * 30 }, { quiet: true });
        else if (x < 0.8) t.now += Math.max(0, rng() * left(t) * 1000);
        else expect(t.pass(), at).toBe(true);
        const s = state(t);
        for (const id of rules.waiting(s)) expect(s.gone, at).not.toContain(id);
        if (s.phase === "climb") expect(s.in.length, at).toBeGreaterThanOrEqual(2);
        for (const p of [null, ...t.people.map((q) => q.id)]) viewTable(t.table, rules, t.meta, p, t.ctx());
        if (before.phase === "show" && s.phase === "story") {
          const { gained, verdict } = before.result!;
          for (const id of Object.keys(gained)) expect(s.scores[id] - before.scores[id], at).toBe(gained[id]);
          for (const id of before.out) expect(s.scores[id], at).toBe(before.scores[id]);
          if (verdict === "silent") expect(Object.values(gained).every((n) => n === 0), at).toBe(true);
        }
      }
      expect(t.table.results!.places).toHaveLength(t.table.seats.length);
    }
  });

  it("plays whole games with people who listen, guess and hit it", () => {
    for (const people of [2, 5, 8]) {
      const t = table(people, people);
      let stopped = 0;
      while (!t.over) {
        if (phase(t) === "climb") {
          const id = rules.waiting(state(t)).find((x) => rules.bot(see(t, x), x, t.rng, t.info()) !== null);
          if (!id) {
            t.now += 250;
            if (left(t) <= 0) t.pass();
            continue;
          }
          t.move(id, rules.bot(see(t, id), id, t.rng, t.info())!);
          stopped++;
        } else if (t.answer() === 0) t.pass();
      }
      expect(stopped).toBeGreaterThanOrEqual(6);
      expect(Math.max(...t.table.results!.places.map((p) => p.score ?? 0))).toBeGreaterThan(5);
    }
  });
});

/* ------------------------------------------------------------------ */
/* Can a habit win?                                                    */
/* ------------------------------------------------------------------ */

const bell = (r: Rng) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
/** How many of it somebody has: mostly few, now and then a lot. */
function real(r: Rng, typ: number, spread: number, most: number): number {
  const s = Math.sqrt(Math.log(1 + (spread / typ) ** 2));
  return Math.min(most, Math.round(typ * Math.exp(s * bell(r) - (s * s) / 2)));
}

/** From somebody's guess at the total to the number at which they have had enough. */
const HABITS: Record<string, (guess: number, claims: number[]) => number> = {
  jumpy: (g) => g * 0.7,
  guess: (g) => g,
  late: (g) => g * 1.7,
  never: () => Infinity,
  // Always at the same step, whatever the subject.
  clockwork: (_, claims) => claims[4] - 1,
};
const KEYS = Object.keys(HABITS);

/** One game between people who know each other a little. Gives back how it went and what happened on the way. */
function evening(habits: string[], r: Rng) {
  const ids = habits.map((_, i) => `p${i}`);
  const scores: Record<string, number> = Object.fromEntries(ids.map((id) => [id, 0]));
  const know = 0.25 + r() * 0.45;
  let moments = 0;
  let wrong = 0;
  let ahead: string[] = [];
  const pool = SUBJECTS.filter((s) => enoughFor(s, ids.length));
  for (let n = 1; n <= E.ROUNDS; n++) {
    const s = pool[Math.floor(r() * pool.length)];
    const most = mostOf(s);
    const crowd = Math.exp(bell(r) * 0.3);
    const numbers = Object.fromEntries(ids.map((id) => [id, real(r, s.typ * crowd, s.spread * crowd, most)]));
    const climb = E.planClimb({ typ: s.typ, spread: s.spread, most }, ids.length, r);
    const calls: Record<string, number> = {};
    ids.forEach((id, i) => {
      const usual = s.typ * Math.exp(bell(r) * 0.35);
      const others = ids.filter((o) => o !== id).reduce((sum, o) => sum + know * numbers[o] * Math.exp(bell(r) * 0.3) + (1 - know) * usual, 0);
      const limit = HABITS[habits[i]](numbers[id] + others, climb.claims);
      const rung = climb.claims.findIndex((c) => c > limit);
      if (rung >= 0) calls[id] = climb.ticks[rung] + 0.25 + Math.exp(bell(r) * 0.5 - 0.7);
    });
    const o = E.outcome({ ids, numbers, climb, calls, ended: climb.end, times: E.timesOf(n) });
    if (n === E.ROUNDS) ahead = ids.filter((id) => scores[id] === Math.max(...Object.values(scores)));
    for (const id of ids) scores[id] += o.gained[id];
    if (o.verdict === "wrong") wrong++;
    // Somebody was sure, everybody had little, and then the last phone turned over.
    const top = o.rows.at(-1)!.n;
    if (o.verdict === "wrong" && o.crossed === ids.length - 1 && top >= 2 && top >= (3 * (o.total - top)) / (ids.length - 1)) moments++;
  }
  const best = ids.filter((id) => scores[id] === Math.max(...Object.values(scores)));
  return { best, moments, wrong, held: best.filter((id) => ahead.includes(id)).length / best.length };
}

describe("a good evening", () => {
  it("is won by guessing your friends right, and by no habit", () => {
    // One person with a habit among people who guess. 1 is what everybody gets by chance.
    for (const people of [2, 4, 8]) {
      const r = seededRng(people);
      const games = 900;
      const share: Record<string, number> = {};
      for (const k of KEYS) {
        let won = 0;
        for (let g = 0; g < games; g++) {
          const { best } = evening([k, ...Array(people - 1).fill("guess")], r);
          if (best.includes("p0")) won += people / best.length;
        }
        share[k] = won / games;
      }
      const at = `${people}: ${JSON.stringify(share)}`;
      expect(share.guess, at).toBeGreaterThan(0.85);
      expect(share.jumpy, at).toBeLessThan(0.85);
      expect(share.late, at).toBeLessThan(0.5);
      expect(share.clockwork, at).toBeLessThan(0.55);
      // Entering a number and then only watching.
      expect(share.never, at).toBeLessThan(0.45);
    }
  });

  it("has its moment two or three times, is a coin toss for whoever says NO WAY, and can still be turned by the last one", () => {
    for (const people of [2, 4, 8]) {
      const r = seededRng(100 + people);
      const sum = { moments: 0, wrong: 0, held: 0 };
      const games = 400;
      for (let g = 0; g < games; g++) {
        const e = evening(Array(people).fill("guess"), r);
        sum.moments += e.moments / games;
        sum.wrong += e.wrong / games / E.ROUNDS;
        sum.held += e.held / games;
      }
      const at = `${people}: ${JSON.stringify(sum)}`;
      expect(sum.moments, at).toBeGreaterThan(1.2);
      expect(sum.moments, at).toBeLessThan(4);
      expect(sum.wrong, at).toBeGreaterThan(0.35);
      expect(sum.wrong, at).toBeLessThan(0.8);
      expect(sum.held, at).toBeLessThan(0.82);
    }
  });
});
