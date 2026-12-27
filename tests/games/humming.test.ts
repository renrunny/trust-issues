/** Last One Humming: the climb, the scoring, the awkward moments, the questions, and whether anybody can win. */

import { describe, expect, it } from "vitest";
import { seededRng, type Rng } from "@/game/rng";
import { ALL, question } from "@/games/humming/content";
import { drawDeck, LEVELS } from "@/games/humming/deck";
import * as E from "@/games/humming/engine";
import { crownAt, faceAt } from "@/games/humming/figure";
import meta from "@/games/humming/meta";
import { LAST_CALL, news, type Phone } from "@/games/humming/news";
import { momentsOf } from "@/games/humming/parts";
import { bowOf, cardAt, closer, DOME_HIGH, linesOf, PIT_WIDE, pitSizes, planOf, POCKET_WIDE, TITLE_WIDE, titleSize, type Mode, type Plan } from "@/games/humming/pocket-stage";
import rules, { type State, type View } from "@/games/humming/rules";
import { beside, finale, FLOOR, seating } from "@/games/humming/stage";
import { THINGS } from "@/games/humming/things";
import { breakdown, byTheButton, fromTheSide, lookAt, RING, RULE, underCounter, verdict, voiceOf, VOICE_NAMES, waitingFor } from "@/games/humming/words";
import { ems } from "@/hub/kit";
import type { TableView } from "@/hub/contract";
import { CONNECTED_MS, pauseTable, resumeTable } from "@/hub/table";
import { TestTable } from "../hub/harness";

const table = (people = 4, seed = 1, options = {}) => new TestTable(meta, rules, { people, seed, options });
const state = (t: TestTable) => t.table.state as State;
const see = (t: TestTable, me: string | null = null) => t.view(me).view as View;
const answer = (t: TestTable) => question(state(t).deck[state(t).n - 1]).a;
const bangAt = (t: TestTable) => state(t).climbs[state(t).n - 1];
const ids = (t: TestTable) => t.people.filter((p) => !p.gone).map((p) => p.id);

/** Through the sound check, everybody's thumb down, and off we go. */
function toClimb(t: TestTable, who = ids(t)) {
  if (state(t).phase === "check") {
    for (const id of ids(t)) t.move(id, { type: "heard", ok: true });
    t.pass();
  }
  expect(state(t).phase).toBe("ready");
  for (const id of who) t.move(id, { type: "hold" });
  t.pass();
  if (who.length) expect(state(t).phase).toBe("climb");
  const start = t.now;
  return {
    /** Lets go at `at` seconds; the message arrives `late` seconds after that. */
    go: (id: string, at: number, late = 0.4) => {
      t.now = Math.max(t.now, start + (at + late) * 1000);
      return t.move(id, { type: "letgo", at });
    },
    at: (s: number) => void (t.now = Math.max(t.now, start + s * 1000)),
    /** Calls `who` at `at` seconds; the message arrives `late` seconds after that. */
    call: (id: string, who: string, at: number, late = 0.4) => {
      t.now = Math.max(t.now, start + (at + late) * 1000);
      return t.move(id, { type: "guess", who, at }, { quiet: true });
    },
    /** Still humming at the bang, and the phone says so `late` seconds after it. */
    bang: (id: string, late = 0.4) => {
      t.now = Math.max(t.now, start + (bangAt(t) + late) * 1000);
      return t.move(id, { type: "bang" });
    },
    second: () => (t.now - start) / 1000,
  };
}

const people = (n: number) => Array.from({ length: n }, (_, i) => `p${i}`);

function toQuestion(t: TestTable, n: number) {
  while (state(t).n < n || state(t).phase !== "ready") {
    if (state(t).phase === "over") throw new Error("over already");
    t.pass();
  }
}

describe("the climb", () => {
  it("shows the answer last and goes bang right after it", () => {
    for (const q of ALL)
      for (const bang of [8, 13.37, 22]) {
        const scale = E.scaleOf(q.a, bang);
        expect(E.numberAt(scale, 0)).toBe(0);
        expect(E.numberAt(scale, bang - 1e-4), q.id).toBeLessThanOrEqual(q.a);
        expect(E.numberAt(scale, bang + 1e-4), q.id).toBeGreaterThan(q.a);
        expect(E.stoppedAt(scale, bang, bang - 1e-9)).toBe(q.a);
        expect(E.numberAt(scale, E.timeOf(scale, 10) + 1e-6)).toBe(10);
      }
  });

  it("lasts between 8 and 22 seconds, and never long the first time", () => {
    for (let seed = 1; seed < 200; seed++) {
      const plan = E.planClimbs(seededRng(seed));
      expect(plan).toHaveLength(7);
      for (const s of plan) expect(s >= E.SHORTEST && s <= E.LONGEST).toBe(true);
      expect(plan[0]).toBeLessThanOrEqual(E.FIRST_LONGEST);
    }
  });

  it("tells somebody who has timed the first six climbs nothing about the seventh", () => {
    const after: Record<"short" | "long", number[]> = { short: [], long: [] };
    const free = { hit: 0, all: 0 };
    for (let seed = 0; seed < 6000; seed++) {
      const plan = E.planClimbs(seededRng(seed));
      const six = plan.slice(0, 6);
      after[six.reduce((x, y) => x + y) < 86 ? "short" : "long"].push(plan[6]);
      // "We haven't had one of about that length yet": the two-second boxes that nobody has seen.
      const box = (s: number) => Math.min(6, Math.floor((s - E.SHORTEST) / 2));
      const open = [0, 1, 2, 3, 4, 5, 6].filter((k) => !six.map(box).includes(k));
      free.all += open.length / 7;
      if (open.includes(box(plan[6]))) free.hit++;
    }
    const mean = (x: number[]) => x.reduce((p, q) => p + q, 0) / x.length;
    expect(Math.abs(mean(after.short) - 15)).toBeLessThan(0.4);
    expect(Math.abs(mean(after.long) - 15)).toBeLessThan(0.4);
    expect(free.hit / free.all).toBeCloseTo(1, 1);
  });

  it("coasts to the answer without a jump", () => {
    for (const from of [0.5, 6, 14, 19.5, 19.99]) {
      const bang = 20;
      const scale = E.scaleOf(1665, bang);
      const whole = E.coastSeconds(from, bang);
      expect(whole).toBeLessThanOrEqual(5);
      expect(E.coastTime(from, bang, 0)).toBeCloseTo(from);
      let last = 0;
      for (let t = 0; t <= whole + 0.5; t += 0.05) {
        const at = E.coastTime(from, bang, t);
        expect(at).toBeGreaterThanOrEqual(last);
        last = at;
      }
      expect(E.numberAt(scale, last)).toBe(1665);
    }
  });

  it("hums by the clock, never by the answer", () => {
    expect(E.humAt.length).toBeLessThanOrEqual(2);
    expect(E.humAt(20)).toBeCloseTo(600);
  });
});

describe("what it is worth", () => {
  const eiffel = { truth: 1665, bangAt: 16, scale: E.scaleOf(1665, 16), times: 1 as const, ids: ["grandpa", "ella", "mum", "dad"], on: ["grandpa", "ella", "mum", "dad"], guesses: {} };
  const at = (n: number) => E.timeOf(eiffel.scale, n) + 1e-6;
  const stops = { grandpa: at(800), ella: at(1150), mum: at(1500) };

  it("pays the round from the design", () => {
    const o = E.outcome({ ...eiffel, stops });
    expect(o.gained).toEqual({ grandpa: 4, ella: 6, mum: 11, dad: 0 });
    expect(o.rows.map((r) => r.id)).toEqual(["grandpa", "ella", "mum", "dad"]);
    expect(o.rows.map((r) => r.n)).toEqual([800, 1150, 1500, null]);
    // Dad had the room to himself for a second. It went up in smoke.
    expect(o.rows.filter((r) => r.bang)).toMatchObject([{ id: "dad", alone: 1, solo: 0 }]);
    expect(verdict(o, 3, (id) => id)).toBe("dad blew a fuse.");
  });

  it("pays the last one humming for every full second alone, up to five", () => {
    const alone = (until: number) => E.outcome({ ...eiffel, stops: { grandpa: 4, ella: 5, mum: 6.5, dad: until } }).rows.find((r) => r.id === "dad")!;
    expect([6.5, 7.4, 7.5, 9.6, 11.5, 15.9].map((s) => alone(s).solo)).toEqual([0, 0, 3, 9, 15, 15]);
    const o = E.outcome({ ...eiffel, stops: { grandpa: 4, ella: 5, mum: 6.5, dad: 9.6 } });
    expect(o.gained.dad).toBe(Math.floor((10 * E.stoppedAt(eiffel.scale, 16, 9.6)) / 1665) + 9 + 2);
    expect(o.rows.filter((r) => r.id !== "dad").every((r) => r.alone === 0)).toBe(true);
    expect(verdict(o, 1, (id) => id)).toBe("dad got away with it.");
  });

  it("knows who is alone", () => {
    expect(E.soloOf(["a", "b", "c"], { a: 5 })).toBeNull();
    expect(E.soloOf(["a", "b", "c"], { a: 5, c: 7 })).toEqual({ id: "b", since: 7, until: null });
    expect(E.soloOf(["a", "b", "c"], { a: 5, c: 7, b: 9 })).toEqual({ id: "b", since: 7, until: 9 });
    // Together to the end, or gone together: nobody was alone.
    expect(E.soloOf(["a", "b"], { a: 7, b: 7 })).toBeNull();
    // Until second 2 somebody may still join in.
    expect(E.soloOf(["a"], {})).toEqual({ id: "a", since: 2, until: null });
    expect(E.soloOf(["a", "b"], { a: 0.5 })).toEqual({ id: "b", since: 2, until: null });
    expect(E.soloOf([], {})).toBeNull();
    expect([1, 2.9, 3, 4.5, 30].map((t) => E.aloneSeconds(2, t))).toEqual([0, 0, 1, 2, 5]);
  });

  it("triples everything on the last question, and says so everywhere", () => {
    const o = E.outcome({ ...eiffel, stops: { grandpa: 4, ella: 5, mum: at(1500), dad: at(1500) - 2.5 }, times: 3, guesses: {} });
    expect(o.gained.mum).toBe(3 * (9 + 2 + 6));
    expect(E.outcome({ ...eiffel, stops, times: 3, guesses: { grandpa: "dad", ella: "mum" } }).gained).toEqual({ grandpa: 18, ella: 18, mum: 33, dad: 0 });
    expect(E.timesOf(7)).toBe(E.LAST_TIMES);
    expect(E.timesOf(6)).toBe(1);
    const word = { 1: "", 2: "double", 3: "triple" }[E.LAST_TIMES];
    expect(meta.howto.at(-1)).toContain(`counts ${word}`);
    expect(underCounter({ phase: "ready", n: 7, dark: false, times: E.timesOf(7), go: false, again: false, from: 0 }, [], 1)).toBe(`Last one. It counts ${word}.`);
    expect(meta.howto[1]).toContain(`${E.BEST_BONUS} extra`);
    expect(meta.howto[2]).toContain(`${E.ALONE_POINTS} more per second alone, up to ${E.ALONE_POINTS * E.ALONE_MAX}.`);
    expect(meta.howto[3]).toContain(`worth ${E.GUESS_POINTS}`);
  });

  it("pays 2 for calling the bang", () => {
    const o = E.outcome({ ...eiffel, stops, guesses: { grandpa: "dad", ella: "mum" } });
    expect(o.gained).toEqual({ grandpa: 6, ella: 6, mum: 11, dad: 0 });
  });

  it("gives the bonus to everyone who shares the highest number, and 10 for dead on", () => {
    const o = E.outcome({ ...eiffel, stops: { ...stops, ella: 16 - 1e-7, mum: 16 - 1e-7 } });
    expect(o.gained).toMatchObject({ ella: 12, mum: 12 });
    expect(verdict(o, 1, (id) => id)).toBe("ella and mum let go right on it.");
  });

  it("gives nothing for nothing", () => {
    expect(E.outcome({ ...eiffel, on: [], stops: {} }).gained).toEqual({ grandpa: 0, ella: 0, mum: 0, dad: 0 });
    const early = E.outcome({ ...eiffel, on: ["ella"], stops: { ella: 0 } });
    expect(early.gained.ella).toBe(0);
    expect(early.rows.some((r) => r.best)).toBe(false);
  });

  it("never takes a point back from the card of the last one humming", () => {
    for (const since of [2, 5.03, 9.4])
      for (const alone of [0.3, 1.2, 2.6, 4.9, 9]) {
        const until = since + alone;
        const bangAt = 14;
        const paid = E.aloneSeconds(since, Math.min(until, bangAt));
        // The TV hears `late` seconds afterwards that they have let go. If they never do, the clock runs on after the bang.
        for (let late = 0; late <= E.NEWS_LAG; late += 0.05) {
          let last = 0;
          for (let t = since; t < bangAt + E.PATIENCE; t += 0.05) {
            const shown = E.cardSeconds({ id: "a", since, until: until < bangAt && t >= until + late ? until : null }, t, bangAt);
            expect(shown).toBeGreaterThanOrEqual(last);
            last = shown;
          }
          expect(last).toBe(paid);
        }
      }
  });

  /** The first `blown` of them hold through the bang, `out` never got on, and the others let go one by one. */
  const show = (n: number, blown: number, out = 0) => {
    const all = people(n);
    const stops = Object.fromEntries(all.slice(blown, n - out).map((id, i) => [id, 3 + i]));
    const guesses = blown && n - out > blown ? { [`p${blown}`]: "p0" } : {};
    const o = E.outcome({ ...eiffel, ids: all, on: all.slice(0, n - out), stops, guesses });
    return { o, s: E.showTimes(o, true) };
  };

  it("keeps every result show in order and under ten seconds", () => {
    for (let n = 1; n <= 10; n++)
      for (let blown = 0; blown <= n; blown++)
        for (const out of new Set([0, n - blown])) {
          const { s } = show(n, blown, out);
          const order = [s.truth, ...s.pops, s.laugh, ...s.rows, s.solo, s.best, s.guess, s.note, s.end];
          expect(s.line).toBeGreaterThanOrEqual(s.rows[0]);
          if (out < n) expect(s.note - s.line).toBeGreaterThan(1.49);
          const sorted = order.slice().sort((a, b) => a - b);
          // With no bang nobody waits for the laugh.
          expect(s.pops.length ? order : order.slice(1)).toEqual(s.pops.length ? sorted : sorted.slice(1));
          expect(s.pops).toHaveLength(blown);
          expect(s.end, `${n} people, ${blown} blown`).toBeLessThan(10);
          expect(s.end - s.note).toBeGreaterThanOrEqual(2.5);
        }
  });

  it("makes a show of somebody who hummed alone and got away with it", () => {
    for (let n = 1; n <= 10; n++)
      for (const until of [15.5, 16 - 1e-7]) {
        const all = people(n);
        const o = E.outcome({ ...eiffel, ids: all, on: all, stops: { ...Object.fromEntries(all.map((id, i) => [id, 3 + i])), p0: until } });
        const s = E.showTimes(o, true);
        // The room looks at the number and at them, for more than a second. Then the points, and what they dared for comes last.
        expect(s.rows[0] - s.truth).toBeGreaterThan(1.5);
        expect(s.solo).toBeGreaterThan(s.rows.at(-1)!);
        expect(s.best).toBeGreaterThan(s.solo);
        // The words come with the cheer. When they are about the number, with the wreath.
        expect(s.line).toBe(until > 15.9 ? s.best : s.solo);
        expect(s.note).toBeGreaterThan(s.best + 1.2);
        expect(s.end, `${n} people`).toBeLessThan(10);
      }
  });

  it("lets everybody look at whoever blew a fuse for two seconds before anything else happens", () => {
    for (let n = 1; n <= 10; n++)
      for (let blown = 1; blown <= n; blown++) {
        const { o, s } = show(n, blown);
        // The number has landed by 0.47. Time to read it, and to see who is in trouble.
        expect(s.pops[0]).toBeGreaterThan(1.1);
        expect(s.pops.at(-1)! - s.pops[0]).toBeLessThan(0.91);
        expect(s.laugh - s.pops.at(-1)!).toBeCloseTo(2);
        expect(s.rows[0]).toBeGreaterThan(s.laugh);
        // Nothing to say about a blown fuse once the points are up: they come with the last of the others.
        const safe = o.rows.filter((r) => r.n !== null).length;
        expect(new Set(s.rows).size).toBe(Math.max(1, safe));
      }
  });
});

describe("where everybody sits", () => {
  it("keeps people above their names when the hub breaks them into two rows", () => {
    // The hub's grid: ceil(n / 2) columns, at most 19 rem and half a rem apart, in the middle.
    for (const n of [5, 6, 7, 8, 9, 10]) {
      const columns = Math.ceil(n / 2);
      const pitch = Math.min(312, 1224 / columns);
      const spots = seating(n, true);
      spots.forEach((spot, i) => {
        const column = 608 + ((i % columns) - (columns - 1) / 2) * pitch;
        expect(spot.back).toBe(i < columns);
        expect(Math.abs(spot.x - column)).toBeLessThanOrEqual(pitch / 4 + 12.01);
      });
      // Front and back take turns, so nobody hides behind anybody.
      const xs = spots.map((x) => x.x).sort((a, b) => a - b);
      xs.slice(1).forEach((x, i) => expect(x - xs[i]).toBeGreaterThanOrEqual(pitch / 2 - 0.01));
    }
  });

  it("has room for everybody at the end", () => {
    // The stage is 1216 wide, and the picture goes on for another 32 on both sides.
    for (let n = 2; n <= 10; n++)
      for (const first of [1, 2]) {
        const ids = people(n);
        const { spots, winners } = finale(ids, Object.fromEntries(ids.map((id, i) => [id, i < first ? 50 : 40 - i])));
        expect(winners).toEqual(ids.slice(0, first));
        for (const id of ids) {
          expect(spots[id].x - spots[id].room / 2).toBeGreaterThanOrEqual(-10);
          expect(spots[id].x + spots[id].room / 2).toBeLessThanOrEqual(1226);
        }
        if (first === 1) expect(spots.p0).toMatchObject({ x: 608, y: FLOOR });
      }
  });

  it("puts nobody's points across their face or off the screen", () => {
    // "+44" is the widest anybody can get: 1.83 em, and the outline.
    const wide = (size: number) => 1.95 * size * 16;
    for (let n = 2; n <= 10; n++)
      for (const two of n < 5 ? [false] : n > 8 ? [true] : [false, true])
        for (const { seat } of Object.values(THINGS))
          for (let avatar = 0; avatar < 32; avatar++)
            for (const spot of seating(n, two)) {
              const size = two || n > 5 ? 2.3 : 3;
              const crown = crownAt(avatar, seat);
              const [calm, cheers] = [false, true].map((up) => beside(spot, crown, up, size));
              // It never changes sides, and makes room for a glove.
              expect(cheers.side).toBe(calm.side);
              expect(Math.abs(cheers.x - calm.x)).toBeCloseTo(22 * spot.k);
              for (const { x, side } of [calm, cheers]) {
                expect(Math.abs(x - spot.x - crown.x * spot.k)).toBeGreaterThanOrEqual(56 * spot.k - 0.01);
                expect(side === "l" ? x - wide(size) : x).toBeGreaterThanOrEqual(-31);
                expect(side === "l" ? x : x + wide(size)).toBeLessThanOrEqual(1247);
              }
            }
  });
});

describe("what the TV says", () => {
  const plain = { phase: "ready", n: 2, dark: false, times: 1 as const, go: false, again: false, from: 0 };

  it("explains the game on question 1, one line at a time, until second 4 of the climb", () => {
    expect(underCounter({ ...plain, n: 1 }, ["Bo"], 1)).toBe(RULE[0]);
    expect(underCounter({ ...plain, n: 1 }, ["Bo"], 7)).toBe("Waiting for Bo's thumb.");
    expect(underCounter({ ...plain, n: 1, again: true }, ["Bo"], 1)).toBe("False start. Everybody hold again.");
    // All thumbs are down: now it matters when to let go.
    expect(underCounter({ ...plain, n: 1, go: true }, [], 7)).toBe(RULE[1]);
    expect(underCounter({ ...plain, n: 1, phase: "climb" }, [], 3.9)).toBe(RULE[1]);
    expect(underCounter({ ...plain, n: 1, phase: "climb" }, [], 4)).toBeNull();
    expect(underCounter({ ...plain, phase: "climb" }, [], 1)).toBeNull();
    // In the held breath the clock has only just started, and the climb is long since over.
    expect(underCounter({ ...plain, n: 1, phase: "climb", from: 13 }, [], 0.5)).toBeNull();
  });

  it("names whose thumb is missing", () => {
    expect(waitingFor(["Grandpa"])).toBe("Waiting for Grandpa's thumb.");
    expect(waitingFor(["Bo", "Grandpa"])).toBe("Waiting for Bo's and Grandpa's thumbs.");
    expect(waitingFor(["Bo", "Cy", "Dee"])).toBe("Waiting for 3 thumbs.");
    expect(underCounter(plain, ["Bo"], 5.9)).toBeNull();
    expect(underCounter(plain, ["Bo"], 6)).toBe("Waiting for Bo's thumb.");
    expect(underCounter({ ...plain, go: true }, ["Bo"], 6)).toBeNull();
  });

  it("announces the dark, the false start and the end", () => {
    expect(underCounter({ ...plain, dark: true }, [], 0)).toBe("This time the counter goes dark. Count in your head.");
    expect(underCounter({ ...plain, again: true }, ["Bo"], 0)).toBe("False start. Everybody hold again.");
    expect(underCounter({ ...plain, phase: "coast" }, [], 0)).toBe("Everybody let go. How far was it?");
  });

  it("only says everybody when it was everybody", () => {
    const on = (stops: Record<string, number>, who: string[]) => E.outcome({ truth: 100, bangAt: 10, scale: E.scaleOf(100, 10), times: 1, ids: ["Ana", "Bo", "Cy", "Dee"], on: who, stops, guesses: {} });
    const say = (o: E.Outcome) => verdict(o, 3, (id) => id);
    expect(say(on({}, ["Ana", "Bo", "Cy", "Dee"]))).toBe("Everybody blew a fuse.");
    expect(say(on({}, ["Ana", "Bo"]))).toBe("Ana and Bo blew a fuse. Nobody else was humming.");
    expect(say(on({}, ["Ana"]))).toBe("Ana blew a fuse. Nobody else was humming.");
    expect(say(on({}, []))).toBe("Nobody hummed on that one.");
    expect(say(on({ Ana: 0, Bo: 0 }, ["Ana", "Bo"]))).toBe("Everybody let go at zero.");
    expect(say(on({ Ana: 5, Bo: 6, Cy: 6.5, Dee: 6.9 }, ["Ana", "Bo", "Cy", "Dee"]))).toBe("All safe. Dee got closest.");
    expect(say(on({ Ana: 3, Bo: 3 }, ["Ana", "Bo", "Cy", "Dee"]))).toBe("Cy and Dee blew a fuse.");
    expect(say(on({ Ana: 3, Bo: 3, Cy: 3, Dee: 9 }, ["Ana", "Bo", "Cy", "Dee"]))).toBe("Dee got away with it.");
  });
});

describe("awkward moments", () => {
  /** Through the sound check and up to a question that isn't the first and needs no sums. */
  const plainQuestion = (t: TestTable) => {
    for (const id of ids(t)) if (!t.asleep.has(id)) t.move(id, { type: "heard", ok: true });
    do t.pass();
    while (state(t).phase !== "ready" || state(t).n === 1 || question(state(t).deck[state(t).n - 1]).sum);
  };

  it("leaves every question up for six seconds, however eager the thumbs are", () => {
    const t = table(3);
    plainQuestion(t);
    t.now += 1000;
    for (const id of ids(t)) t.move(id, { type: "hold" });
    expect(see(t).go).toBe(true);
    expect(t.table.clock).toMatchObject({ total: 5000, steady: true });
  });

  it("leaves the first one up longer, because the rule is up there too", () => {
    const t = table(3);
    for (const id of ids(t)) t.move(id, { type: "heard", ok: true });
    expect(t.table.clock).toMatchObject({ total: 2000, steady: true });
    t.pass();
    for (const id of ids(t)) t.move(id, { type: "hold" });
    expect(t.table.clock!.total).toBe(8000);
  });

  it("starts two seconds after the last thumb when that one is slow", () => {
    const t = table(3);
    for (const id of ids(t)) t.move(id, { type: "heard", ok: id !== "p2" });
    expect(see(t).deaf).toEqual(["p2"]);
    t.pass();
    t.move("p1", { type: "hold" });
    t.move("p2", { type: "hold" });
    expect(see(t).go).toBe(false);
    t.move("p2", { type: "letgo", at: 1 });
    expect(see(t).holding).toEqual(["p1"]);
    t.move("p2", { type: "hold" });
    t.now += 9000;
    t.move("p3", { type: "hold" });
    expect(see(t).go).toBe(true);
    expect(t.table.clock).toMatchObject({ total: 2000, steady: true });
  });

  it("doesn't wait for a phone that is asleep", () => {
    const t = table(4);
    t.asleep.add("p4");
    t.now += CONNECTED_MS + 1000;
    for (const id of ["p1", "p2", "p3"]) t.move(id, { type: "heard", ok: true });
    expect(see(t).go).toBe(true);
    t.pass();
    for (const id of ["p1", "p2", "p3"]) t.move(id, { type: "hold" });
    expect(see(t).go).toBe(true);
    t.pass();
    expect(state(t).phase).toBe("climb");
    // Awake again, and just in time.
    t.asleep.delete("p4");
    t.now += 1500;
    t.move("p4", { type: "hold" });
    expect(see(t).holding).toHaveLength(4);
  });

  it("goes back to the start, once, when everybody slips off in the first two seconds", () => {
    const t = table(2);
    const climb = toClimb(t, ["p1"]);
    climb.go("p1", 0.3);
    expect(state(t).phase).toBe("ready");
    expect(t.step).toBe("question:1");
    expect(see(t)).toMatchObject({ again: true, go: false, holding: [] });
    // The thumb that was late for the first try, and the one that slipped.
    t.move("p2", { type: "hold" });
    t.move("p1", { type: "hold" });
    expect(t.table.clock).toMatchObject({ total: 2000, steady: true });
    t.pass();
    expect(state(t).phase).toBe("climb");
    const start = t.now;
    t.now = start + 1000;
    t.move("p1", { type: "letgo", at: 0.8 });
    t.move("p2", { type: "letgo", at: 0.9 });
    expect(state(t).phase).toBe("coast");
    t.pass();
    t.pass();
    expect(see(t)).toMatchObject({ n: 2, again: false });
  });

  it("gives a second try to a family that taps instead of holding", () => {
    const t = table(3);
    for (const id of ids(t)) t.move(id, { type: "heard", ok: true });
    t.pass();
    for (const id of ids(t)) t.move(id, { type: "hold" });
    for (const id of ids(t)) t.move(id, { type: "letgo", at: 0 });
    t.pass();
    expect(see(t)).toMatchObject({ phase: "ready", n: 1, again: true });
    // But not to one that has gone to the kitchen.
    t.pass();
    expect(see(t).phase).toBe("result");
  });

  it("ends the held breath early once every phone has said how it ended", () => {
    const t = table();
    const climb = toClimb(t);
    climb.go("p1", 5);
    climb.go("p2", 6);
    climb.bang("p3", 0.3);
    const before = JSON.stringify(see(t));
    climb.bang("p4", 0.5);
    // The TV must not notice: only the clock has changed, and the counter goes on where it was.
    expect(JSON.parse(before)).toMatchObject({ holding: ["p3", "p4"], from: 0 });
    expect(see(t)).toMatchObject({ phase: "climb", holding: ["p3", "p4"] });
    expect(see(t).from).toBeCloseTo(bangAt(t) + 0.5);
    expect(see(t, "p3").mine!.bang).toBe(true);
    t.pass();
    expect(climb.second()).toBeCloseTo(bangAt(t) + E.BREATH, 1);
    expect(see(t).result!.rows.filter((r) => r.bang)).toHaveLength(2);
  });

  it("waits for a phone that is a second and a half behind", () => {
    for (const late of [0.4, 1.1, 1.5, 2]) {
      const t = table();
      const climb = toClimb(t);
      climb.go("p1", 5);
      climb.go("p2", 6);
      const bang = bangAt(t);
      if (late > 0.6) climb.bang("p3", 0.4);
      expect(climb.go("p4", bang - 0.15, late).ok).toBe(true);
      while (state(t).phase !== "result") t.pass();
      expect(see(t).result!.rows.find((r) => r.id === "p4")).toMatchObject({ bang: false, best: true });
    }
  });

  it("doesn't let a phone be both safe and blown", () => {
    const t = table();
    const climb = toClimb(t);
    climb.go("p1", 5);
    climb.at(6);
    // Far too early to be true.
    t.move("p2", { type: "bang" });
    expect(state(t).banged).toEqual([]);
    climb.bang("p2", 0.3);
    t.move("p2", { type: "letgo", at: 7 });
    expect(state(t).stops).not.toHaveProperty("p2");
    // Let go after the bang is the same as a bang.
    climb.go("p3", bangAt(t) + 0.1, 0.4);
    expect(state(t).banged).toEqual(["p2", "p3"]);
  });

  it("turns releases away once the result is up, and nobody can claim the future", () => {
    const t = table();
    const climb = toClimb(t);
    const step = t.step;
    climb.at(3);
    t.move("p1", { type: "letgo", at: 7 });
    expect(state(t).stops.p1).toBeLessThanOrEqual(3.2);
    t.pass();
    expect(t.move("p2", { type: "letgo", at: 5 }, { step, quiet: true }).ok).toBe(false);
  });

  it("lets a thumb on for two seconds, and lets a slipped one back on", () => {
    const t = table(5);
    const climb = toClimb(t, ["p1", "p2", "p3"]);
    climb.go("p1", 0.4);
    t.move("p1", { type: "hold" });
    expect(see(t).holding).toContain("p1");
    climb.at(1.8);
    t.move("p4", { type: "hold" });
    expect(see(t).holding).toHaveLength(4);
    climb.go("p4", 3.5);
    expect(t.move("p4", { type: "hold" }, { quiet: true })).toMatchObject({ ok: false, message: "You already let go. Sit this one out." });
    expect(t.move("p5", { type: "hold" }, { quiet: true })).toMatchObject({ ok: false, message: "Too late to start humming." });
    t.pass();
    expect(t.move("p5", { type: "hold" }, { quiet: true })).toMatchObject({ ok: false, message: "Not yet. The next question is coming." });
  });

  it("only takes one guess, about somebody who is still humming, from somebody who isn't", () => {
    const t = table(5);
    const climb = toClimb(t, ["p1", "p2", "p3", "p5"]);
    expect(climb.call("p1", "p2", 3)).toMatchObject({ ok: false, message: "Let go first." });
    // Missing the start doesn't mean sitting there with nothing to do.
    expect(climb.call("p4", "p2", 3.1).ok).toBe(true);
    climb.go("p1", 4);
    expect(climb.call("p2", "p1", 4.1).ok).toBe(false);
    expect(climb.call("p1", "p1", 4.2).ok).toBe(false);
    climb.go("p3", 5);
    expect(climb.call("p1", "p3", 5.1)).toMatchObject({ ok: false, message: "They already let go. Pick somebody else." });
    expect(climb.call("p1", "p5", 5.2).ok).toBe(true);
    expect(climb.call("p1", "p2", 5.3).ok).toBe(false);
    climb.go("p5", 5.8);
    while (state(t).phase !== "result") t.pass();
    expect(see(t).result!.gained).toMatchObject({ p4: 2, p2: 0 });
    expect(see(t).result!.rows.find((r) => r.id === "p1")).toMatchObject({ guess: "p5", right: false });
  });

  it("keeps the calling closed while somebody hums alone, by the time of the tap", () => {
    const t = table(4);
    const climb = toClimb(t);
    climb.go("p1", 4);
    climb.go("p2", 5);
    climb.go("p3", 6);
    expect(see(t).alone).toEqual({ id: "p4", since: 6, until: null });
    // Tapped while two were humming, and still on its way when it was one.
    expect(climb.call("p1", "p4", 5.9, 0.8).ok).toBe(true);
    expect(climb.call("p2", "p4", 6.5)).toMatchObject({ ok: false, message: "Only one left. Look up." });
  });

  it("doesn't take a call from somebody who waited for the bang", () => {
    const t = table(4);
    const climb = toClimb(t);
    climb.go("p1", 3);
    climb.go("p2", 3.5);
    const bang = bangAt(t);
    // Tapped in time, arrived in the held breath: that one counts.
    expect(climb.call("p2", "p4", bang - 0.1, 0.6).ok).toBe(true);
    expect(climb.call("p1", "p4", bang + 0.1, 0.8)).toMatchObject({ ok: false, message: "Too late to call it." });
  });

  it("shows who hums alone, also in the dark, and what they got away with", () => {
    const t = table(4, 6);
    for (const n of [1, 4]) {
      toQuestion(t, n);
      const climb = toClimb(t);
      climb.go("p1", 3);
      climb.go("p2", 3.5);
      expect(see(t).alone).toBeNull();
      climb.go("p3", 4);
      expect(see(t).alone).toEqual({ id: "p4", since: 4, until: null });
      climb.go("p4", 7.2);
      expect(see(t)).toMatchObject({ phase: "coast", alone: { id: "p4", since: 4, until: 7.2 } });
      t.pass();
      expect(see(t).result!.rows.find((r) => r.id === "p4")).toMatchObject({ alone: 3, solo: 9, best: true });
    }
  });

  it("races to the answer once everybody has let go", () => {
    const t = table(3);
    const climb = toClimb(t);
    climb.go("p1", 3);
    climb.go("p2", 4);
    climb.go("p3", 5);
    expect(state(t).phase).toBe("coast");
    expect(t.step).toBe("coast:1");
    expect(see(t).from).toBeCloseTo(5.4, 1);
    const before = t.now;
    t.pass();
    expect((t.now - before) / 1000).toBeLessThan(5);
    expect(see(t).result!.truth).toBe(answer(t));
    expect(see(t).result!.rows.some((r) => r.bang)).toBe(false);
  });

  it("goes straight to the answer when nobody hums", () => {
    const t = table(3);
    toClimb(t, []);
    expect(state(t).phase).toBe("result");
    expect(Object.values(see(t).result!.gained)).toEqual([0, 0, 0]);
    expect(verdict(see(t).result!, 1, (id) => id)).toBe("Nobody hummed on that one.");
  });

  it("gives a phone that does nothing exactly 0", () => {
    const t = table(3);
    t.asleep.add("p3");
    for (let i = 0; i < 400 && !t.over; i++) {
      for (const id of ["p1", "p2"]) if (state(t).phase === "ready" && !state(t).on.includes(id)) t.move(id, { type: "hold" });
      if (state(t).phase === "climb") {
        t.now += 5000;
        if (!state(t).stops.p1) t.move("p1", { type: "letgo", at: 5 });
      }
      t.pass();
    }
    expect(t.table.results!.places.find((p) => p.id === "p3")!.score).toBe(0);
    expect(t.table.results!.places[0]).toMatchObject({ id: "p1", place: 1 });
  });

  it("carries on when somebody walks out while humming", () => {
    const t = table(3);
    const climb = toClimb(t);
    climb.go("p1", 3);
    climb.call("p1", "p3", 3.5);
    climb.go("p2", 4);
    expect(state(t).phase).toBe("climb");
    t.leave("p3");
    expect(state(t).phase).toBe("coast");
    t.pass();
    expect(see(t).result!.rows.map((r) => r.id)).toEqual(["p1", "p2"]);
    expect(see(t).result!.rows[0]).toMatchObject({ guess: "p3", right: false });
    // And the next question doesn't wait for them.
    t.pass();
    t.move("p1", { type: "hold" });
    t.move("p2", { type: "hold" });
    expect(see(t).go).toBe(true);
  });

  it("only counts somebody as alone from the moment the other one walked out", () => {
    const t = table(2);
    const climb = toClimb(t);
    climb.at(5);
    t.leave("p2");
    expect(see(t).alone).toMatchObject({ id: "p1", since: 5 });
    climb.go("p1", 7.5);
    t.pass();
    expect(see(t).result!.rows).toMatchObject([{ id: "p1", alone: 2, solo: 6 }]);
  });

  it("doesn't climb on for an empty stage", () => {
    const t = table(3);
    toClimb(t, ["p3"]);
    t.now += 3000;
    t.leave("p3");
    expect(state(t).phase).toBe("coast");
    t.pass();
    expect(see(t).result!.rows.map((r) => r.points)).toEqual([0, 0]);
  });

  it("holds still while the game is paused", () => {
    const t = table(2);
    const climb = toClimb(t);
    climb.at(3);
    t.table = pauseTable(t.table, t.now);
    t.now += 60_000;
    expect(t.move("p1", { type: "letgo", at: 3 }, { quiet: true }).ok).toBe(false);
    t.table = resumeTable(t.table, t.now);
    t.now += 1000;
    t.move("p1", { type: "letgo", at: 3 });
    expect(state(t).stops.p1).toBeCloseTo(3);
  });

  it("lets everybody off when the host skips a climb", () => {
    const t = table(3);
    const climb = toClimb(t);
    climb.at(4);
    t.skip();
    expect(state(t).phase).toBe("result");
    expect(see(t).result!.rows.every((r) => !r.bang && r.n !== null)).toBe(true);
  });

  it("doesn't lose a question to somebody who presses Skip twice", () => {
    const t = table(4);
    const climb = toClimb(t);
    climb.at(0.35);
    t.skip();
    expect(see(t)).toMatchObject({ phase: "climb", n: 1, holding: ["p1", "p2", "p3", "p4"] });
    expect(see(t).from).toBeCloseTo(0.35);
    // The climb goes on by the same seconds, and the bang hasn't moved.
    climb.go("p1", 5);
    expect(state(t).stops.p1).toBeCloseTo(5);
    climb.bang("p2");
    expect(state(t).banged).toEqual(["p2"]);
  });

  it("lets a third Skip through", () => {
    const t = table(3);
    const climb = toClimb(t);
    climb.at(0.3);
    t.skip();
    climb.at(0.6);
    t.skip();
    expect(state(t).phase).toBe("result");
  });

  /** The result of question `n` has been up for a while. */
  const toResult = (t: TestTable, n: number) => {
    if (n) toQuestion(t, n);
    if (n) toClimb(t);
    while (state(t).phase !== "result") t.pass();
    t.now += 4000;
  };

  it("doesn't lose the next question to a Skip that was meant for the page before it", () => {
    // One press just after the page has turned by itself.
    const late = table(4);
    toResult(late, 2);
    late.pass();
    expect(late.step).toBe("question:3");
    late.now += 2500;
    late.skip();
    expect(see(late)).toMatchObject({ phase: "ready", n: 3 });
    expect(late.table.clock!.total).toBe(12_000);
    // Two presses, because the first one seemed to do nothing. After question 6 the triple one is at stake.
    const twice = table(4);
    toResult(twice, 6);
    twice.skip();
    twice.now += 400;
    twice.skip();
    expect(see(twice)).toMatchObject({ phase: "ready", n: 7 });
    // The same on the sound check, and there the first question keeps its longer clock.
    const check = table(4);
    check.now += 9000;
    check.skip();
    check.now += 400;
    check.skip();
    expect(see(check)).toMatchObject({ phase: "ready", n: 1 });
    expect(check.table.clock!.total).toBe(20_000);
  });

  it("forgives that once, and a press on the climb once more", () => {
    const t = table(3);
    toResult(t, 1);
    t.skip();
    t.now += 400;
    t.skip();
    const climb = toClimb(t);
    climb.at(0.4);
    t.skip();
    expect(see(t)).toMatchObject({ phase: "climb", n: 2 });
    t.pass();
    t.pass();
    // Somebody who has read the question and doesn't like it gets rid of it at once.
    t.now += 3100;
    t.skip();
    expect(see(t)).toMatchObject({ phase: "result", n: 3 });
    t.skip();
    t.skip();
    t.skip();
    expect(see(t)).toMatchObject({ phase: "result", n: 4 });
  });

  it("starts at once when everybody is on and the host presses Skip", () => {
    const t = table(3);
    for (const id of ids(t)) t.move(id, { type: "heard", ok: true });
    t.pass();
    for (const id of ids(t)) t.move(id, { type: "hold" });
    t.now += 500;
    t.skip();
    expect(see(t)).toMatchObject({ phase: "climb", n: 1 });
  });

  it("knows a false start from a stray Skip, also when the last thumb was slow", () => {
    const t = table(2);
    for (const id of ids(t)) t.move(id, { type: "heard", ok: true });
    t.pass();
    t.now += 15_000;
    for (const id of ids(t)) t.move(id, { type: "hold" });
    expect(t.table.clock!.total).toBe(2000);
    for (const id of ids(t)) t.move(id, { type: "letgo", at: 0 });
    // The hub asks up to 0.4 seconds early.
    t.now += 1700;
    t.skip();
    expect(see(t)).toMatchObject({ phase: "ready", n: 1, again: true, go: false });
  });

  it("doesn't buzz anybody's phone when the climb begins", () => {
    const t = table(3);
    toClimb(t, ["p1", "p2"]);
    expect(t.view(null).seats.some((x) => x.waiting)).toBe(false);
  });

  it("works with two people and with ten", () => {
    for (const people of [2, 10]) {
      const t = playLive(people, 3);
      expect(t.table.results!.places).toHaveLength(people);
      expect(t.table.results!.places[0].score).toBeGreaterThan(0);
    }
  });

  it("gives any four neighbors four voices and four notes of one chord, and other ones next time", () => {
    // What a phone really plays: the loudest part of each voice in src/party/audio.ts, as a ratio of the pitch it is given.
    const heard: Record<string, number> = { fridge: 0.5, kettle: 4, cello: 0.5, bee: 1, engine: 0.5, theremin: 2, organ: 1, wind: 1 };
    const note = (v: { voice: string; key: number }) => {
      const x = Math.log2(v.key * heard[v.voice]);
      return 2 ** (x - Math.floor(x));
    };
    for (let game = 1; game < 9; game++) {
      const four = [0, 1, 2, 3].map((i) => voiceOf(i, game));
      expect(new Set(four.map((v) => v.voice)).size).toBe(4);
      expect(four.map(note).sort()).toEqual([1, 1.25, 1.5, 1.75]);
    }
    // Nothing below what a phone's speaker can do.
    for (const v of RING) expect(E.humAt(0, v.key) * heard[v.voice], v.voice).toBeGreaterThan(180);
    expect(voiceOf(0, 1).voice).not.toBe(voiceOf(0, 2).voice);
    const ten = Array.from({ length: 10 }, (_, i) => voiceOf(i, 1));
    expect(new Set(ten.map((v) => `${v.voice}${v.key}`)).size).toBe(10);
    expect(RING).toHaveLength(8);
  });
});

describe("what a phone tells the server", () => {
  const mine = { holding: false, bang: false, number: null, guess: null, heard: null };
  const climb = { phase: "climb" as const, mine, deaf: [] as string[] };
  const phone: Phone = { me: "p1", thumb: "down", t: 1, liftedAt: null, sound: true, helped: false, hidden: false };
  const holding = { ...climb, mine: { ...mine, holding: true } };

  it("says what the thumb does, once", () => {
    expect(news({ ...climb, phase: "ready" }, { ...phone, t: 0 })).toEqual({ type: "hold" });
    expect(news(climb, phone)).toEqual({ type: "hold" });
    expect(news(holding, phone)).toBeNull();
    expect(news(holding, { ...phone, thumb: "off", t: 7, liftedAt: 6.5 })).toEqual({ type: "letgo", at: 6.5 });
    expect(news(climb, { ...phone, thumb: "off", t: 7, liftedAt: 6.5 })).toBeNull();
    expect(news(holding, { ...phone, thumb: "blown", t: 14 })).toEqual({ type: "bang" });
    expect(news({ ...climb, phase: "result" }, phone)).toBeNull();
  });

  it("leaves the talking to the tab that has the thumb", () => {
    // The code was scanned twice: this is the first tab, open behind the second one, and it has never had a thumb.
    const behind: Phone = { ...phone, thumb: "up", hidden: true };
    expect(news(holding, behind)).toBeNull();
    expect(news({ ...holding, phase: "ready" }, { ...behind, t: 0 })).toBeNull();
    expect(news(holding, { ...behind, thumb: "off" })).toBeNull();
    // A phone call hides the page too, but this one knows when its thumb went up.
    expect(news(holding, { ...behind, thumb: "off", t: 7, liftedAt: 6.5 })).toEqual({ type: "letgo", at: 6.5 });
    // And a page that has been reloaded is in front.
    expect(news(holding, { ...behind, hidden: false, t: 7 })).toEqual({ type: "letgo", at: 7 });
  });

  it("doesn't hum on for nobody when its thumb reached the server too late", () => {
    const t = table(3);
    const climbing = toClimb(t, ["p1", "p2"]);
    // p3's thumb lands at 1.6, and the message takes 2.2 seconds.
    climbing.at(3.8);
    expect(t.move("p3", { type: "hold" }, { quiet: true }).ok).toBe(false);
    const view = see(t, "p3");
    expect(view.mine!.holding).toBe(false);
    expect(news(view, { ...phone, me: "p3", t: 3.8 })).toBe("drop");
    expect(news(view, { ...phone, me: "p3", t: LAST_CALL - 0.1 })).toEqual({ type: "hold" });
  });

  it("asks the TV to hum for it while it has no sound, and takes over again", () => {
    expect(news(holding, { ...phone, sound: false })).toEqual({ type: "heard", ok: false });
    // Not before the climb: one tap may still wake it.
    expect(news({ ...holding, phase: "ready" }, { ...phone, sound: false })).toBeNull();
    const deaf = { ...holding, deaf: ["p1"] };
    expect(news(deaf, { ...phone, sound: false, helped: true })).toBeNull();
    expect(news(deaf, { ...phone, helped: true })).toEqual({ type: "heard", ok: true });
    // Whoever said in the sound check that they can't hear it knows better than the phone.
    expect(news(deaf, phone)).toBeNull();
  });
});

describe("secrets", () => {
  it("never sends the answer, the dry line or a guess before the result", () => {
    const t = table(4, 6);
    for (let n = 1; n <= 7; n++) {
      toQuestion(t, n);
      const q = question(state(t).deck[n - 1]);
      const closed = (phase: string) => {
        for (const me of [null, "p2", "p3"]) {
          const wire = JSON.stringify(see(t, me));
          expect(see(t, me).result, phase).toBeNull();
          if (q.note) expect(wire).not.toContain(q.note);
          expect(wire).not.toContain('"truth"');
          expect(wire).not.toContain(q.id);
        }
      };
      closed("ready");
      const climb = toClimb(t);
      closed("climb");
      climb.go("p1", 4);
      const before = JSON.stringify([see(t), see(t, "p2")]);
      t.move("p1", { type: "guess", who: "p3", at: 4.3 });
      expect(JSON.stringify([see(t), see(t, "p2")])).toBe(before);
      expect(see(t, "p1").mine!.guess).toBe("p3");
      const dark = E.DARK.includes(n);
      expect(see(t).dark).toBe(dark);
      expect(see(t).off.p1 === null).toBe(dark);
      expect(see(t, "p1").mine!.number).not.toBeNull();
      t.pass();
      expect(see(t).result!.truth).toBe(q.a);
      expect(see(t).result!.rows.find((r) => r.id === "p1")!.guess).toBe("p3");
    }
  });

  it("adds the points once they have been shown", () => {
    const t = table(2);
    const climb = toClimb(t);
    climb.go("p1", 7);
    t.pass();
    expect(see(t).result!.gained.p1).toBeGreaterThan(3);
    expect(see(t).scores.p1).toBe(0);
    t.pass();
    expect(see(t).scores.p1).toBeGreaterThan(3);
  });
});

describe("the questions", () => {
  it("has enough of every kind, and at least half from the living room", () => {
    expect(ALL.length).toBeGreaterThanOrEqual(240);
    const count = (f: (q: (typeof ALL)[number]) => boolean) => ALL.filter(f).length;
    expect(count((q) => q.level === 1)).toBeGreaterThanOrEqual(50);
    expect(count((q) => q.level === 2)).toBeGreaterThanOrEqual(80);
    expect(count((q) => q.level === 3)).toBeGreaterThanOrEqual(30);
    // Known is known: nothing to work out, and room for 15 games at three each.
    expect(count((q) => q.level === 1 && !!q.sum)).toBe(0);
    expect(count((q) => !!q.sum) / ALL.length).toBeLessThan(0.2);
    expect(count((q) => ["tv", "film", "music", "games", "home", "books"].includes(q.topic)) / ALL.length).toBeGreaterThan(0.5);
  });

  it("is written properly", () => {
    expect(new Set(ALL.map((q) => q.id)).size).toBe(ALL.length);
    expect(new Set(ALL.map((q) => q.q)).size).toBe(ALL.length);
    for (const q of ALL) {
      expect(Number.isInteger(q.a) && q.a >= 45, q.id).toBe(true);
      expect(q.id).toMatch(/^[a-z]+-[a-z0-9]+$/);
      expect(q.q.length, q.id).toBeLessThanOrEqual(76);
      expect(q.q, q.id).toMatch(/[?.]$/);
      expect(q.unit.length, q.id).toBeLessThanOrEqual(14);
      expect(q.src.length, q.id).toBeGreaterThan(3);
      if (q.note) expect(q.note.length, q.id).toBeLessThanOrEqual(70);
      for (const text of [q.q, q.note ?? ""]) expect(text, q.id).not.toMatch(/[—–!]|\s\s/);
      // The answer must not stand in its own question.
      expect(q.q.replaceAll(",", ""), q.id).not.toMatch(new RegExp(`(?<!\\d)${q.a}(?!\\d)`));
    }
  });

  it("does its sums right", () => {
    const sum = (n: number, f: (i: number) => number) => Array.from({ length: n }, (_, i) => f(i + 1)).reduce((a, b) => a + b, 0);
    const checks: Record<string, number> = {
      "music-twelvedays": sum(12, (n) => n * (13 - n)),
      "game-chessall": sum(8, (n) => n * n),
      "game-dominodots": sum(6, (n) => n * 8),
      "game-poolsum": sum(15, (n) => n),
      "game-clue": 6 * 6 * 9,
      "game-rubik": 6 * 9,
      "game-sudoku": 9 * 9,
      "game-scrabblesquares": 15 * 15,
      "home-hoursweek": 7 * 24,
      "home-minutesday": 24 * 60,
      "home-secondshour": 60 * 60,
      "home-minutesyear": 365 * 24 * 60,
      "home-secondsday": 24 * 3600,
      "home-yardsmile": 5280 / 3,
      "home-inchesmile": 5280 * 12,
      "home-teaspoons": 16 * 3,
      "home-teaspoonsgallon": 16 * 16 * 3,
      "home-ozgallon": 4 * 32,
      "home-tonounces": 2000 * 16,
      "home-handsfeet": 2 * 27 + 2 * 26,
      "count-candles10": sum(10, (n) => n),
      "count-candles21": sum(21, (n) => n),
      "count-handshakes10": 45,
      "count-handshakes20": 190,
      "count-spiders": 7 * 8,
      "count-tentacles": 6 * 8,
      "count-stopsigns": 12 * 8,
      "count-eggs": 7 * 12,
      "count-weeks": 2 * 52,
      "count-decade": 10 * 12,
      "count-summer": 30 + 31 + 31,
      "count-roman89": 50 + 30 + 9,
      "count-roman444": 400 + 40 + 4,
      "count-fourscore": 4 * 20 + 7,
      "count-clockstrikes": 2 * sum(12, (n) => n),
      "count-halloween": (Date.UTC(2025, 11, 25) - Date.UTC(2025, 9, 31)) / 864e5,
      "count-goalline": 100 * 36,
      "count-workweek": 40 * 60,
      "sport-hoop": 10 * 12,
      "sport-homerun": 4 * 90,
      "sport-bowlingpins": 12 * 10,
      "sport-footballfield": 100 + 10 + 10,
      "sport-nflminutes": 4 * 15,
      "sport-daytona": 200 * 2.5,
      "sport-longmatch": 11 * 60 + 5,
      "tv-jeopardy": 30 + 30 + 1,
    };
    // Every question that has to be worked out is in this list, so none of them can be wrong.
    for (const q of ALL) if (q.sum) expect(checks, q.id).toHaveProperty(q.id);
    for (const [id, n] of Object.entries(checks)) expect(question(id).a, id).toBe(n);
  });

  it("deals varied decks, and new questions for as long as there are any", () => {
    const seen: Record<string, number> = {};
    const met = new Set<string>();
    for (let game = 0; game < 40; game++) {
      const ids = drawDeck(seededRng(game), seen);
      const deck = ids.map(question);
      expect(new Set(ids).size).toBe(7);
      expect(deck.map((q) => q.level)).toEqual(LEVELS);
      expect(new Set(deck.map((q) => q.a)).size).toBe(7);
      // One bit of homework at most, and never where everybody should simply know it.
      expect(deck.filter((q) => q.sum).length).toBeLessThanOrEqual(1);
      for (const n of [1, ...E.DARK]) expect(deck[n - 1]).toMatchObject({ level: 1 });
      const sets = deck.map((q) => q.set).filter(Boolean);
      expect(new Set(sets).size).toBe(sets.length);
      deck.forEach((q, i) => expect(q.topic).not.toBe(deck[i - 1]?.topic));
      if (game < 15) for (const id of ids) expect(met.has(id), `game ${game}: ${id} again`).toBe(false);
      for (const id of ids) {
        met.add(id);
        seen[id] = 1000 + game;
      }
    }
    for (let seed = 0; seed < 20; seed++) expect(drawDeck(seededRng(seed), {}, true).every((id) => question(id).level === 1)).toBe(true);
  });
});

/* ------------------------------------------------------------------ */
/* Whole games                                                         */
/* ------------------------------------------------------------------ */

/** Everybody plays with bot(), asked every quarter of a second, as awake people would be. */
function playLive(people: number, seed: number, shown?: (o: E.Outcome) => void): TestTable {
  const t = table(people, seed);
  let last = "";
  for (let i = 0; i < 5000 && !t.over; i++) {
    if (state(t).phase === "result" && t.step !== last) shown?.(state(t).result!);
    last = t.step;
    if (state(t).phase !== "climb") {
      if (t.answer() === 0) t.pass();
      continue;
    }
    t.now += 250;
    for (const p of t.people) {
      if (state(t).phase !== "climb") break;
      const move = rules.bot(see(t, p.id), p.id, t.rng, t.info());
      if (move) t.move(p.id, move, { quiet: true });
    }
    if (state(t).phase === "climb" && t.now >= t.table.clock!.at) t.pass();
  }
  expect(t.over).toBe(true);
  return t;
}

const bell = (r: Rng) => (r() + r() + r() + r() - 2) * 1.73;

/** What each kind of person does, given when they believe the answer comes. `out` is who left before them, and when. */
const PEOPLE: Record<string, (when: (part: number) => number, sure: boolean, out: number[], rng: Rng) => number> = {
  careful: (w, sure) => w(sure ? 0.82 : 0.65),
  honest: (w, sure) => w(sure ? 0.93 : 0.85),
  greedy: (w, sure) => w(sure ? 0.98 : 1.05),
  half: (w) => w(0.5),
  timer: (w, sure) => (sure ? w(0.9) : 12),
  random: (_w, _s, _o, rng) => 3 + rng() * 17,
  copycat: (w, _s, out, rng) => (out.length > 1 ? Math.max(...out) + 0.4 + rng() * 0.7 : w(1.1)),
};

/** One game on paper, by the real deck, the real curve and the real scoring. */
function paper(names: string[], rng: Rng): number[] {
  const deck = drawDeck(rng, {}).map(question);
  const climbs = E.planClimbs(rng);
  const all = names.map((_, i) => `${i}`);
  const score = names.map(() => 0);
  deck.forEach((q, i) => {
    const bang = climbs[i];
    const scale = E.scaleOf(q.a, bang);
    const believe = names.map(() => {
      const sure = rng() < (q.level === 1 ? 0.88 : 0.12);
      const blur = E.DARK.includes(i + 1) ? 0.2 : sure ? 0 : q.level === 3 ? 0.55 : 0.33;
      return { sure, x: q.a * Math.exp(bell(rng) * blur) };
    });
    const when = (k: number) => (part: number) => E.timeOf(scale, Math.max(1, believe[k].x * part)) + 0.2 + rng() * 0.3;
    const stops: Record<string, number> = {};
    const plan = names.map((name, k) => (name === "copycat" ? 99 : PEOPLE[name](when(k), believe[k].sure, [], rng)));
    const known = plan.slice().sort((a, b) => a - b);
    names.forEach((name, k) => {
      const at = name === "copycat" ? PEOPLE.copycat(when(k), believe[k].sure, known.filter((t) => t < bang).slice(0, 2), rng) : plan[k];
      if (at < bang) stops[all[k]] = at;
    });
    // The last one humming notices, and most people then stay for a second or three. Unless they know better.
    const solo = E.soloOf(all, stops);
    if (solo && !believe[Number(solo.id)].sure && !["careful", "half", "random"].includes(names[Number(solo.id)])) {
      const until = Math.max(solo.until ?? 0, solo.since + 1.2 + rng() * 2);
      if (until < bang) stops[solo.id] = until;
      else delete stops[solo.id];
    }
    const o = E.outcome({ truth: q.a, scale, bangAt: bang, times: E.timesOf(i + 1), ids: all, on: all, stops, guesses: {} });
    all.forEach((id, k) => (score[k] += o.gained[id]));
  });
  return score;
}

describe("balance", () => {
  it("lets every kind of person win sometimes, and none of them always", () => {
    const rng = seededRng(2024);
    const names = Object.keys(PEOPLE);
    const won: Record<string, number> = {};
    const played: Record<string, number> = {};
    for (let g = 0; g < 1500; g++) {
      const four = Array.from({ length: 4 }, () => names[Math.floor(rng() * names.length)]);
      const score = paper(four, rng);
      const top = Math.max(...score);
      const ties = score.filter((s) => s === top).length;
      four.forEach((name, i) => {
        played[name] = (played[name] ?? 0) + 1;
        if (score[i] === top) won[name] = (won[name] ?? 0) + 1 / ties;
      });
    }
    for (const name of names) {
      const rate = won[name] / played[name];
      expect(rate, name).toBeGreaterThan(name === "random" ? 0.03 : 0.08);
      expect(rate, name).toBeLessThan(0.55);
    }
    // Knowing things has to help.
    expect(won.honest / played.honest).toBeGreaterThan(won.random / played.random);
    // Fifteen hundred games on paper: one second on a quiet machine, five on a busy one.
  }, 30_000);

  it("doesn't pay to be first out, or to sit there until everybody else has gone", () => {
    const rng = seededRng(7);
    for (const [name, at] of [
      ["quitter", () => 2.2],
      ["mule", () => 99],
    ] as const) {
      PEOPLE[name] = at;
      let won = 0;
      for (let g = 0; g < 400; g++) {
        const score = paper(["honest", "careful", "honest", name], rng);
        if (score[3] === Math.max(...score)) won++;
      }
      delete PEOPLE[name];
      expect(won / 400, name).toBeLessThan(0.2);
    }
  });

  it("takes about four minutes, goes bang in many of the seven questions, and leaves somebody alone in some", () => {
    let bangs = 0;
    let alone = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const start = table(4, seed).now;
      const done = playLive(4, seed, (o) => {
        if (o.rows.some((r) => r.bang)) bangs++;
        if (o.rows.some((r) => r.alone)) alone++;
      });
      expect(done.now - start).toBeGreaterThan(150_000);
      expect(done.now - start).toBeLessThan(330_000);
    }
    expect(bangs / 6).toBeGreaterThan(2);
    expect(bangs / 6).toBeLessThan(6.5);
    expect(alone / 6).toBeGreaterThan(1);
  });
});

describe("on phones alone", () => {
  const phones = (people = 4, seed = 1) => new TestTable(meta, rules, { people, seed, pocket: true });
  const outcome = (bangs: number, safe: number, solo = false): E.Outcome => ({
    truth: 100,
    gained: {},
    rows: [
      ...Array.from({ length: safe }, (_, i) => ({ id: `s${i}`, n: 40 + i, bang: false, reach: 4, alone: 0, solo: solo && i === safe - 1 ? 9 : 0, best: i === safe - 1, guess: null, right: i === 0 && bangs > 0, points: 4 })),
      ...Array.from({ length: bangs }, (_, i) => ({ id: `b${i}`, n: null, bang: true, reach: 0, alone: 0, solo: 0, best: false, guess: null, right: false, points: 0 })),
    ],
  }) as unknown as E.Outcome;
  const shows = [outcome(0, 0), outcome(0, 3), outcome(0, 3, true), outcome(1, 3), outcome(3, 1), outcome(8, 0)];

  it("plays the same show, a breath later and with more time to read", () => {
    for (const o of shows) {
      for (const note of [true, false]) {
        const tv = E.showTimes(o, note);
        const phone = E.showTimes(o, note, true);
        const lead = phone.truth - tv.truth;
        expect(lead).toBeGreaterThan(0.5);
        for (const key of ["laugh", "line", "solo", "best", "guess"] as const) expect(phone[key] - tv[key]).toBeCloseTo(lead, 6);
        phone.rows.forEach((at, i) => expect(at - tv.rows[i]).toBeCloseTo(lead, 6));
        phone.pops.forEach((at, i) => expect(at - tv.pops[i]).toBeCloseTo(lead, 6));
        // The line is read before the note takes its place, and the note before the curtain falls.
        if (note) expect(phone.note - phone.line).toBeGreaterThan(tv.note - tv.line);
        expect(phone.end - phone.note).toBeGreaterThan(tv.end - tv.note);
        expect(phone.end).toBeLessThan(16);
      }
    }
  });

  it("leaves the numbers of the TV as they were", () => {
    expect(E.showTimes(outcome(0, 0), true)).toMatchObject({ truth: 0.15, note: 1.6, end: 5 });
    const [tv, phone] = [table(3), phones(3)];
    for (const t of [tv, phone]) expect(state(t).phase).toBe("check");
    // No speakers to try out, so the first try is shorter than the sound check.
    expect([tv, phone].map((t) => t.table.clock!.total)).toEqual([30_000, 24_000]);
    const totals = [tv, phone].map((t) => {
      const c = toClimb(t);
      for (const id of ids(t)) c.go(id, 3);
      while (state(t).phase !== "result") t.pass();
      return t.table.clock!.total;
    });
    const { result } = state(tv);
    expect(totals[0]).toBeCloseTo(E.showTimes(result!, !!question(state(tv).deck[0]).note).end * 1000, 0);
    expect(totals[1]).toBeCloseTo(E.showTimes(state(phone).result!, !!question(state(phone).deck[0]).note, true).end * 1000, 0);
  });

  it("lists the moments of the longer show", () => {
    const o = shows[3];
    const view = { phase: "result", result: { ...o, note: "x" }, climb: null } as unknown as View;
    const at = (pocket: boolean) => momentsOf(view, { pocket, clock: null } as unknown as TableView);
    expect(at(true).map((m) => m[0])).toEqual(at(false).map((m) => m[0]));
    const show = E.showTimes(o, true, true);
    expect(at(true).find((m) => m[0] === "pop:0")![1]).toBe(show.pops[0]);
    expect(at(true).at(-1)).toEqual(["note", show.note]);
  });

  it("keeps the winner's bow up before the hub says who won", () => {
    for (const [t, after] of [[table(2), 1.2], [phones(2), 6]] as const) {
      while (!t.over) t.pass();
      expect(state(t).phase).toBe("over");
      expect(t.table.results!.after).toBe(after);
    }
  });

  it("stops waiting for a phone that lies on the bar wide awake", () => {
    const sitOut = (t: TestTable) => {
      const rest = ids(t).slice(1);
      for (let n = 1; n <= 2; n++) {
        const c = toClimb(t, rest);
        for (const id of rest) c.go(id, 3);
        toQuestion(t, n + 1);
      }
      for (const id of rest) t.move(id, { type: "hold" });
      return state(t).go;
    };
    expect(sitOut(phones(3))).toBe(true);
    // On the TV everybody sees whose thumb is missing.
    expect(sitOut(table(3))).toBe(false);
  });

  it("waits for them again as soon as they are back", () => {
    const t = phones(3);
    const [away, ...rest] = ids(t);
    for (let n = 1; n <= 2; n++) {
      const c = toClimb(t, rest);
      for (const id of rest) c.go(id, 3);
      toQuestion(t, n + 1);
    }
    const c = toClimb(t);
    for (const id of ids(t)) c.go(id, 3);
    toQuestion(t, 4);
    for (const id of rest) t.move(id, { type: "hold" });
    expect(state(t).go).toBe(false);
    t.move(away, { type: "hold" });
    expect(state(t).go).toBe(true);
  });

  it("takes a silent phone for as good as any other", () => {
    // What useThumb({ alone: true }) tells news(): every phone can be seen.
    const mine = { holding: true, bang: false, number: null, guess: null, heard: null };
    const phone: Phone = { me: "p1", thumb: "down", t: 1, liftedAt: null, sound: true, helped: false, hidden: false };
    expect(news({ phase: "climb", mine, deaf: [] }, phone)).toBeNull();
    expect(news({ phase: "climb", mine, deaf: [] }, { ...phone, sound: false })).toEqual({ type: "heard", ok: false });
  });

  const heights = [430, 470, 484, 508, 539, 540, 576, 600, 680, 760];
  const modes: Mode[] = ["check", "hold", "watch", "show"];
  const leans = Array.from({ length: 8 }, (_, i) => THINGS[voiceOf(i, 1).voice].seat.x);
  const inside = (p: Plan, note: string) => {
    for (const s of p.spots) {
      expect(s.at, note).toBeGreaterThan(20);
      expect(s.at, note).toBeLessThan(POCKET_WIDE - 20);
      expect(s.y, note).toBeLessThanOrEqual(p.floor);
    }
  };

  it("finds everybody a place between the number and the pit", () => {
    for (const h of heights) {
      for (const mode of modes) {
        for (let n = 1; n <= 8; n++) {
          const p = planOf(h, mode, n, leans.slice(0, n));
          const note = `${mode}, ${n} people, ${h} high`;
          inside(p, note);
          // Whoever sits on my left is on my left, and nobody stands in somebody else's place.
          for (let i = 1; i < n; i++) expect(p.spots[i].at - p.spots[i - 1].at, note).toBeGreaterThan(26);
          // Heads don't go up behind the counter.
          for (const s of p.spots) expect(s.y - 232 * s.k, note).toBeGreaterThanOrEqual((mode === "check" ? p.head.y + p.head.h : p.board + 80) - 1);
          expect(p.pit + 90, note).toBeLessThanOrEqual(h);
          // Two lines of names from five people on.
          expect(new Set(p.spots.map((s) => s.name)).size, note).toBe(n > 4 ? 2 : 1);
        }
      }
    }
  });

  it("draws nobody too small to have a face", () => {
    // A head is about 90 units of a station wide. 484 is what the smallest phone has left.
    for (const mode of modes) for (let n = 1; n <= 8; n++) expect(planOf(484, mode, n).spots[0].k * 90, `${mode} ${n}`).toBeGreaterThanOrEqual(30);
    for (const mode of modes) for (let n = 1; n <= 8; n++) expect(planOf(576, mode, n).spots[0].k * 90, `${mode} ${n}`).toBeGreaterThanOrEqual(40);
  });

  it("has a button as large as a thumb, below the people", () => {
    for (const h of heights) {
      const p = planOf(h, "hold", 8);
      expect(h - p.pit).toBeGreaterThanOrEqual(144);
      expect(184 * p.dome).toBeGreaterThan(140);
    }
  });

  it("goes up close to whoever is alone, and stays in the picture", () => {
    for (const h of heights) {
      for (let n = 2; n <= 8; n++) {
        const p = planOf(h, "watch", n, leans.slice(0, n));
        for (const s of p.spots) {
          const near = closer(s, p);
          expect(near.k).toBeGreaterThanOrEqual(s.k);
          expect(near.y).toBe(p.floor);
          expect(near.x - 60 * near.k).toBeGreaterThan(0);
          expect(near.x + 60 * near.k).toBeLessThan(POCKET_WIDE);
        }
      }
    }
  });

  it("never hangs the card of the last one on their eyes", () => {
    for (const h of heights) {
      for (let n = 3; n <= 8; n++) {
        const p = planOf(h, "show", n, leans.slice(0, n));
        p.spots.forEach((s, i) => {
          for (const near of [false, true]) {
            const spot = near ? closer(s, p) : s;
            for (let who = 0; who < 32; who++) {
              for (const value of [1, 15]) {
                const { seat } = THINGS[voiceOf(i, 1).voice];
                const face = faceAt(who, seat);
                const card = cardAt(spot, face, crownAt(who, seat).y, value, near);
                const note = `${who} at ${i} of ${n}, ${h} high, k ${spot.k.toFixed(2)}`;
                const wide = 0.875 * card.size;
                expect(card.x - wide, note).toBeGreaterThanOrEqual(0);
                expect(card.x + wide, note).toBeLessThanOrEqual(POCKET_WIDE);
                const aside = Math.abs(card.x - (spot.x + face.x * spot.k)) - wide - 32 * face.s * spot.k;
                const under = card.y - 0.7 * card.size - (spot.y + (face.y + 18 * face.s) * spot.k);
                const above = spot.y + (face.y - 25 * face.s) * spot.k - (card.y + 0.7 * card.size);
                expect(Math.max(aside, under, above), note).toBeGreaterThan(0);
                expect(card.y - 0.75 * card.size, note).toBeGreaterThan(p.board + 75);
              }
            }
          }
        });
      }
    }
  });

  it("puts whoever hummed best in the middle of the last picture", () => {
    for (const h of [400, 440, 500, 600]) {
      for (let n = 2; n <= 8; n++) {
        const all = people(n);
        const points = Object.fromEntries(all.map((id, i) => [id, (i * 7) % 11 || 40]));
        const { plan, spots, winners } = bowOf(h, all, points, leans.slice(0, n));
        expect(winners).toEqual(["p0"]);
        expect(Object.keys(spots)).toHaveLength(n);
        inside({ ...plan, spots: Object.values(spots) }, `${n} people, ${h} high`);
        for (const id of all.slice(1)) expect(spots[id].k).toBeLessThan(spots.p0.k);
        expect(new Set(all.map((id) => `${spots[id].at.toFixed(1)}:${spots[id].y.toFixed(1)}`)).size).toBe(n);
      }
    }
    expect(bowOf(500, people(3), { p0: 0, p1: 0, p2: 0 }).winners).toEqual([]);
    expect(bowOf(500, people(3), { p0: 9, p1: 9, p2: 2 }).winners).toEqual(["p0", "p1"]);
    expect(bowOf(500, people(4), { p0: 9, p1: 9, p2: 9, p3: 2 }).winners).toHaveLength(3);
  });

  it("has room for every question and every note, on the smallest phone too", () => {
    for (const h of [484, 576]) {
      const { head } = planOf(h, "hold", 8);
      for (const q of ALL) {
        const size = titleSize(ems(q.q), head.h);
        expect(linesOf(ems(q.q), size, TITLE_WIDE) * size * 1.1, q.q).toBeLessThanOrEqual(head.h + 1);
        if (!q.note) continue;
        const pit = pitSizes(ems(q.note), null, h - planOf(h, "show", 8).pit - 6);
        expect(linesOf(ems(q.note), pit.ask, PIT_WIDE) * pit.ask * 1.1, q.note).toBeLessThanOrEqual(pit.room + 1);
      }
    }
    for (const voice of Object.values(VOICE_NAMES)) expect(linesOf(ems(`You are ${voice}.`), titleSize(ems(`You are ${voice}.`), 66), TITLE_WIDE)).toBeLessThanOrEqual(2);
  });

  const at = { phase: "ready", n: 2, dark: false, times: 1 as const, go: false, again: false, from: 0 };
  const thumb = { view: at, holding: false, tried: false, loose: false, early: false, tapped: false, missing: [] as string[], solo: null };
  it("says one thing at a time above the button", () => {
    expect(byTheButton({ ...thumb, view: { ...at, phase: "check" } }, 0).ask).toBe("Hold to hum");
    expect(byTheButton({ ...thumb, view: { ...at, phase: "check" }, tried: true, missing: ["Bo"] }, 0).ask).toBe("Waiting for Bo.");
    expect(byTheButton(thumb, 0)).toEqual({ ask: "Hold to hum", more: undefined });
    expect(byTheButton({ ...thumb, tapped: true }, 0).ask).toBe("Hold, don't tap");
    expect(byTheButton({ ...thumb, view: { ...at, times: 3, n: 7 } }, 0).more).toBe("Last one. It counts triple.");
    expect(byTheButton({ ...thumb, holding: true, missing: ["Bo"] }, 2).ask).toBe("Waiting for Bo's thumb.");
    expect(byTheButton({ ...thumb, holding: true, view: { ...at, go: true } }, 2).ask).toBe("Here it comes.");
    expect(byTheButton({ ...thumb, holding: true, view: { ...at, phase: "climb" } }, 9).ask).toBe("");
    expect(byTheButton({ ...thumb, holding: true, solo: 6, view: { ...at, phase: "climb" } }, 9).ask).toBe("Only you now: +6");
    const pit = planOf(484, "hold", 8);
    for (const view of [{ ...at, n: 1 }, { ...at, dark: true }, { ...at, times: 3 as const, n: 7 }, { ...at, phase: "check" }]) {
      for (const holding of [true, false]) {
        const { ask, more } = byTheButton({ ...thumb, view, holding }, 0);
        const size = pitSizes(ems(ask), more ? ems(more) : null, 484 - pit.pit - DOME_HIGH * pit.dome);
        expect(linesOf(ems(ask), size.ask, PIT_WIDE) * size.ask * 1.1, ask).toBeLessThanOrEqual(size.room + 1);
      }
    }
  });

  it("sends eyes to whoever is still humming", () => {
    const side = { others: ["Bo", "Cy"], number: "61", dark: false, played: true, guess: null, coast: false };
    expect(fromTheSide(side)).toEqual({ ask: "Who blows a fuse?", more: "You let go at 61. Tap somebody." });
    expect(fromTheSide({ ...side, others: ["Bo"] })).toEqual({ ask: "Look at Bo.", more: "You let go at 61." });
    expect(fromTheSide({ ...side, guess: "Cy" }).ask).toBe("Cy it is.");
    expect(fromTheSide({ ...side, played: false }).more).toContain("Too late to start humming.");
    expect(fromTheSide({ ...side, dark: true, number: null }).more).toContain("You let go in the dark.");
    expect(lookAt(["Bo"], false)).toBe("Look at Bo.");
    expect(lookAt(["Bo", "Cy"], false)).toBe("Look at Bo and Cy.");
    expect(lookAt([], true)).toBe("Everybody is looking at you.");
    expect(lookAt(["Bo"], true)).toBe("Everybody is looking at you and Bo.");
  });

  it("tells everybody where their own points came from", () => {
    const row = { n: 61, reach: 6, solo: 9, best: true, right: true };
    expect(breakdown(row, "100", "61", 2, 2)).toBe("+6 for 61 of 100, +9 alone, +2 highest, +2 right call");
    expect(breakdown({ ...row, n: null, solo: 0, best: false }, "100", "0", 2, 2)).toBe("+2 right call");
  });

  it("doesn't claim that anybody has heard a thing", () => {
    const o = outcome(1, 2);
    const lines = [0, 1, 2].map((n) => verdict(o, n, () => "Bo", false));
    expect(lines.join(" ")).not.toContain("heard");
    expect(verdict(o, 2, () => "Bo")).toBe("We all heard Bo.");
    // My own name is You, and every line has to go with that.
    expect(verdict(o, 2, () => "You", false)).toBe("You never let go.");
  });

  it("never mentions a TV", () => {
    const howto = (typeof meta.pocket === "object" && meta.pocket.howto) || [];
    expect([meta.tagline, ...howto].join(" ")).not.toMatch(/\bTV\b/);
    expect(howto.length).toBe(5);
    for (const line of howto) expect(line.length).toBeLessThanOrEqual(90);
  });
});
