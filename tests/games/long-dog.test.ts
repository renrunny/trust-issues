import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { seededRng, type Rng } from "@/game/rng";
import { anybody, careless, dreamer, good, thumbs, type Person } from "@/games/long-dog/bot";
import { asleepShot, homeShot, homeShow, lyingShot, newsOf, nextOf, restSpoken, satShot, satShow, walkShot, type After, type Shot, type Walk } from "@/games/long-dog/direct";
import * as E from "@/games/long-dog/engine";
import meta from "@/games/long-dog/meta";
import { Things, type Near } from "@/games/long-dog/parts";
import rules, { type Move, type State, type View } from "@/games/long-dog/rules";
import { Cell } from "@/games/long-dog/scene";
import { across, actOf, NEWS_AFTER, stopped } from "@/games/long-dog/stage";
import * as told from "@/games/long-dog/told";
import type { Results } from "@/hub/contract";
import { ems } from "@/hub/kit/text";
import { TestTable } from "../hub/harness";

const IDS = ["p1", "p2", "p3", "p4", "p5", "p6", "p7", "p8"];
const SIZES = [2, 3, 4, 5, 6, 7, 8];
const AWAKE = { awake: true };

/* ------------------------------------------------------------------ */
/* A plan by hand, a row at a table, and thumbs that behave            */
/* ------------------------------------------------------------------ */

/** Three pairs of legs, one second and 60 hundredths apart. The puddle, the awning, and the cat. */
const things = (list: [number, E.Kind, E.What][]): E.Thing[] => list.map(([at, kind, what]) => ({ at, kind, what }));
const plan = (over: Partial<E.Plan> = {}): E.Plan => {
  const p = { stretch: 2, n: 3, dir: "right" as const, step: 1.6, dark: false, things: things([[4, "low", "puddle"], [6, "high", "awning"], [10, "cat", "cat"]]), sausages: [], end: 0, ...over };
  return { ...p, end: E.doneAt(p, p.n - 1) };
};
const tap = (down: number): E.Press => ({ down, up: down + 0.1 });
const hold = (down: number, up: number): E.Press => ({ down, up });
const fates = (p: E.Plan, place: number, presses: E.Press[], look: E.Look = AWAKE, now = 99) => E.judge(p, place, presses, now, look).fates.map((f) => f.fate).join(" ");

const table = (people: number, seed = 5, options = {}) => new TestTable(meta, rules, { people, seed, pocket: true, options });
const state = (t: TestTable) => t.table.state as State;
const view = (t: TestTable, me: string | null = "p1") => t.view(me).view as View;
const elapsed = (t: TestTable) => t.info().clock!.elapsed;
const ready = (t: TestTable, ids = t.people.filter((p) => !p.gone).map((p) => p.id)) => ids.forEach((id) => t.move(id, { type: "ready" }));
const name = (t: TestTable) => (id: string) => t.people.find((p) => p.id === id)!.name;
/** Everybody is ready and he sets off. */
const walk = (t: TestTable, ids?: string[]) => {
  ready(t, ids);
  while (state(t).phase !== "walk") t.pass();
};
/** Goes to second `at` of the walk. */
const until = (t: TestTable, at: number) => void (t.now += Math.max(0, at - elapsed(t)) * 1000);
/** Thumbs that make no mistake, except where they are told to: things and sausages by their place in the plan. */
const perfect = (p: E.Plan, place: number, miss: number[] = [], hop: number[] = []): E.Press[] => {
  const all = p.things.flatMap((thing, k) => {
    const at = E.momentOf(p, thing, place);
    const paid = E.paidFor(p, k, place);
    if (!E.meets(p, thing, place) || miss.includes(k) || (paid !== null && !hop.includes(paid))) return [];
    return [thing.kind === "high" ? hold(at - 0.55, at + 0.1) : tap(at)];
  });
  return all;
};
type Told = Extract<Move, { type: "legs" }>;
/** What a phone would send at that second, all of it. */
const legsNews = (p: E.Plan, place: number, presses: E.Press[], now = p.end, look: E.Look = AWAKE): Told => ({ type: "legs", ...E.newsFrom(p, place, presses, now, look, null)! });

describe("what a thumb does", () => {
  it("clears something on the ground with a tap that lands close enough, early or late", () => {
    const at = (d: number) => fates(plan(), 0, [tap(4 + d), hold(5.4, 6.1), tap(10)]);
    expect(at(0)).toBe("over over over");
    expect(at(-E.WINDOW + 0.01)).toBe("over over over");
    expect(at(E.WINDOW - 0.01)).toBe("over over over");
    expect(at(-E.WINDOW - 0.02)).toBe("trip over over");
    expect(at(E.WINDOW + 0.02)).toBe("trip over over");
  });

  it("clears something overhead with a thumb that is down before it comes and still there when it does", () => {
    const at = (down: number, up: number) => fates(plan(), 0, [tap(4), hold(down, up), tap(10)]);
    expect(at(6 - E.FLOP - 0.01, 6.01)).toBe("over over over");
    // He hangs in the air for a moment before he drops.
    expect(at(6 - E.FLOP + 0.05, 7)).toBe("over trip over");
    // Let go too soon.
    expect(at(5.2, 5.95)).toBe("over trip over");
    // A tap is no hold, and a thumb that lies there clears nothing on the ground.
    expect(at(6, 6.1)).toBe("over trip over");
    expect(fates(plan(), 0, [hold(3, 5)])).toBe("trip trip trip");
  });

  it("does both with one thumb: down for the puddle, and stay down for the awning", () => {
    expect(fates(plan(), 0, [hold(4.05, 6.1), tap(10)])).toBe("over over over");
  });

  it("never has one press that would do for either kind, whatever it turns out to be", () => {
    expect(E.FLOP).toBeGreaterThan(E.WINDOW);
  });

  it("brings everything under the next legs one step later, and the same tap one step later clears it", () => {
    const p = plan();
    expect(E.momentOf(p, p.things[0], 2)).toBeCloseTo(4 + 2 * 1.6);
    const later = [tap(4), hold(5.5, 6.2), tap(10)].map((x) => ({ down: x.down + 3.2, up: x.up! + 3.2 }));
    expect(fates(p, 2, later)).toBe("over over over");
  });

  it("ties his paws in a knot after a tap for nothing, until the next thing has gone by", () => {
    // Half a second early. The second tap would have been perfect.
    expect(fates(plan(), 0, [tap(3.5), tap(4), hold(5.4, 6.1), tap(10)])).toBe("trip over over");
    // Long enough ago, and nobody remembers.
    expect(fates(plan(), 0, [tap(4 - E.KNOT - 0.05), tap(4), hold(5.4, 6.1), tap(10)])).toBe("over over over");
  });

  it("gets nobody anywhere to drum on the glass or to lie there", () => {
    const p = E.planStretch(1, 4, "left", seededRng(3));
    const count = (presses: E.Press[]) => E.judge(p, 1, presses, p.end, AWAKE).fates.filter((f) => f.fate === "trip").length / E.judge(p, 1, presses, p.end, AWAKE).fates.length;
    const drum = Array.from({ length: 200 }, (_, i) => ({ down: E.GO + i * 0.16, up: E.GO + i * 0.16 + 0.07 }));
    expect(count(drum)).toBeGreaterThan(0.75);
    expect(count([hold(1, 40)])).toBeGreaterThan(0.6);
  });

  it("lets legs fall asleep that nobody has touched for four things in a row, and wakes them with the first touch", () => {
    const row = things([4, 5, 6, 7, 8, 9, 10, 11].map((at) => [at, "low", at % 2 ? "puddle" : "hose"]));
    const p = plan({ things: [...row, ...things([[14, "cat", "cat"]])] });
    expect(fates(p, 0, [])).toBe("trip trip trip trip asleep asleep asleep asleep asleep");
    // A thumb in between, however bad, and the count starts again.
    expect(fates(p, 0, [tap(6.4)])).toBe("trip trip trip trip trip trip trip trip asleep");
    // The touch that wakes them is free, and from then on it counts again.
    expect(fates(p, 0, [tap(9.6), tap(11)])).toBe("trip trip trip trip asleep asleep asleep over trip");
    expect(E.judge(p, 0, [tap(9.6)], 9.7, AWAKE).asleep).toBe(false);
    // Whoever wasn't there at the start was asleep all along.
    expect(fates(p, 0, [tap(11)], { awake: false })).toBe("asleep asleep asleep asleep asleep asleep asleep over trip");
  });

  it("charges nothing for what came while the game was paused, or before a phone was reloaded", () => {
    expect(fates(plan(), 0, [hold(5.4, 6.1), tap(10)], { awake: true, free: [[3.5, 4.5]] })).toBe("free over over");
    // A phone that has been reloaded says nothing about what it hasn't seen.
    expect(fates(plan(), 0, [tap(10)], { awake: true, since: 7 })).toBe("over");
  });

  it("only says what is settled", () => {
    expect(fates(plan(), 0, [], AWAKE, 4 + E.WINDOW - 0.01)).toBe("");
    expect(fates(plan(), 0, [], AWAKE, 4 + E.WINDOW + 0.01)).toBe("trip");
  });
});

describe("the sausage", () => {
  /** Lands on the last phone at 5 and is on each for 0.8 seconds. */
  const p = plan({ sausages: [{ at: 5, price: [1] }], things: things([[4.6, "low", "puddle"], [20, "cat", "cat"]]) });
  const legs = ["p1", "p2", "p3"];
  const heard = (more: Record<string, Partial<E.Legs>>) => Object.fromEntries(legs.map((id) => [id, { until: 99, trips: [], drops: [], touched: true, ...more[id] }]));

  it("slides from the tail to the mouth, phone after phone", () => {
    expect([2, 1, 0].map((place) => E.slideAt(p, p.sausages[0], place))).toEqual([5, 5.8, 6.6]);
    expect(E.mouthAt(p, p.sausages[0])).toBeCloseTo(7.4);
    expect(E.slidTo(p, p.sausages[0], 5)).toBe(3);
    expect(E.slidTo(p, p.sausages[0], 7.4)).toBeCloseTo(0);
  });

  it("falls off where somebody hops while it is on their phone, whatever they hopped for", () => {
    const drops = (place: number, down: number) => E.judge(p, place, [tap(down)], 99, AWAKE).drops;
    // The puddle is under the middle legs at 6.2, right when the sausage is on their phone.
    expect(E.paidFor(p, 0, 1)).toBe(0);
    expect(drops(1, 6.2)).toEqual([0]);
    expect(drops(2, 5.4)).toEqual([0]);
    expect(drops(2, 5.9)).toEqual([]);
    expect(drops(0, 6.2)).toEqual([]);
    // Somebody who was already lying flat hasn't moved.
    expect(E.judge(p, 1, [hold(5, 7)], 99, AWAKE).drops).toEqual([]);
  });

  it("is worth three treats in his mouth, and tripping for it costs one", () => {
    const t = E.tally(p, legs, heard({ p2: { trips: [0] } }), 10, 99);
    expect(t.events.map((e) => e.type)).toEqual(["trip", "eat"]);
    expect(t.bag).toBe(10 - E.TRIP + E.SAUSAGE);
  });

  it("is lost to the first who hops, and nobody after them ever had it", () => {
    const t = E.tally(p, legs, heard({ p1: { drops: [0] }, p2: { drops: [0] } }), 10, 99);
    expect(t.events).toEqual([{ type: "drop", at: 5.8, who: "p2", sausage: 0 }]);
    expect(t.bag).toBe(10);
  });

  it("isn't eaten before it has got there", () => {
    expect(E.tally(p, legs, heard({}), 10, 7.3).events).toEqual([]);
    expect(E.tally(p, legs, heard({}), 10, 7.5).bag).toBe(13);
  });
});

describe("the bag", () => {
  const p = plan({ stretch: 3 });
  const legs = ["p1", "p2", "p3"];
  const heard = (more: Record<string, number[]>) => Object.fromEntries(legs.map((id) => [id, { until: 99, trips: more[id] ?? [], drops: [], touched: true }]));

  it("loses a treat for every trip, and more for the cat", () => {
    expect(E.tally(p, legs, heard({ p1: [0], p3: [0, 1] }), 20, 99).bag).toBe(17);
    expect(E.tally(p, legs, heard({ p3: [2] }), 20, 99).bag).toBe(20 - E.CAT);
  });

  it("pays for the cat only once: when she is awake, she is gone", () => {
    const t = E.tally(p, legs, heard({ p2: [2], p3: [2] }), 20, 99);
    expect(t.bag).toBe(20 - E.CAT);
    expect(t.events).toHaveLength(1);
    expect(t.events[0]).toMatchObject({ who: "p2", at: 11.6 });
  });

  it("goes by when things happened and not by when we heard of them", () => {
    const t = E.tally(p, legs, heard({ p1: [1], p2: [0], p3: [0] }), 2, 99);
    // The puddle under the second legs at 5.6, the awning over the first at 6, the puddle under the third at 7.2.
    expect(t.empty).toEqual({ at: 6, who: "p1", k: 1 });
    expect(t.events).toHaveLength(2);
    expect(t.bag).toBe(0);
  });

  it("never gets empty before the yard", () => {
    for (const stretch of [1, 2]) {
      const t = E.tally(plan({ stretch }), legs, heard({ p1: [0, 1, 2], p2: [0, 1], p3: [0, 1] }), 3, 99);
      expect(t.empty).toBeNull();
      expect(t.bag).toBe(1);
    }
  });

  it("gets back between two stretches what the last one has cost, and one more for everybody else", () => {
    const of = (trips: Record<string, number[]>, fees = 0) => E.costOf(p, legs, E.tally(p, legs, heard(trips), 50, 99).events, fees);
    expect(of({})).toBe(0);
    expect(of({ p1: [0], p3: [0, 1] })).toBe(3);
    expect(of({ p2: [2] })).toBe(E.CAT);
    expect(E.refillFor(3, 3)).toBe(5);
    expect(E.refillFor(3, 90)).toBe(Math.ceil(1.5 * E.bagFor(3)));
    // A pair of legs that isn't there is forgiven by half, and only one of them.
    expect([of({ p1: [0] }, 4), of({ p1: [0] }, 8), of({}, 1)]).toEqual([3, 3, 1]);
    const row = plan({ stretch: 2, things: things([...[4, 5, 6, 7, 8].map((at) => [at, "low", "puddle"] as [number, E.Kind, E.What]), [14, "cat", "cat"]]) });
    const idle = E.tally(row, legs, heard({ p1: [0, 1, 2, 3], p2: [0, 1, 2, 3], p3: [1, 2, 4] }), 50, 99);
    expect(E.costOf(row, legs, idle.events, 0)).toBe(3 + 2);
  });

  it("counts the last feet to his door, and never says none", () => {
    expect(E.feetLeft({ end: 30 }, E.GO)).toBe(E.FEET);
    expect(E.feetLeft({ end: 32.5 }, 17.5)).toBe(E.FEET / 2);
    expect(E.feetLeft({ end: 30 }, 30)).toBe(1);
  });
});

describe("what is in his way", () => {
  const all = [1, ...SIZES].flatMap((n) => [1, 2, 3].flatMap((stretch) => Array.from({ length: 40 }, (_, seed) => E.planStretch(stretch, n, "left", seededRng(seed * 97 + n * 7 + stretch)))));
  const mine = (p: E.Plan, place: number) => p.things.map((t, k) => ({ ...t, k, moment: E.momentOf(p, t, place) })).filter((t) => E.meets(p, t, place));

  it("can be seen on everybody's own phone for at least 1.2 seconds", () => {
    for (const step of E.STEPS) expect(step * E.LEGS_AT).toBeGreaterThanOrEqual(1.2 - 1e-9);
  });

  it("never comes so close together that one thumb could mean two things, and never right at the start", () => {
    for (const p of all)
      for (let place = 0; place < p.n; place++) {
        const list = mine(p, place);
        expect(list[0].moment - E.GO).toBeGreaterThanOrEqual(0.79);
        for (let i = 1; i < list.length; i++) {
          const gap = list[i].moment - list[i - 1].moment;
          expect(gap).toBeGreaterThan(2 * E.WINDOW + 0.05);
          if (list[i].kind === "high" || list[i - 1].kind === "high") expect(gap).toBeGreaterThan(0.79);
        }
      }
  });

  it("gives everybody something to do, and is over in half a minute, with two and with eight", () => {
    for (const p of all) {
      expect(p.end).toBeGreaterThan(24);
      expect(p.end).toBeLessThan(34);
      for (let place = 0; place < p.n; place++) {
        const list = mine(p, place);
        expect(list.length, `${p.n} people, stretch ${p.stretch}, place ${place}`).toBeGreaterThanOrEqual(7);
        // Whoever has had the cat watches her go on, and has done enough.
        for (let i = 1; i < list.length; i++) expect(list[i].moment - list[i - 1].moment).toBeLessThan(8);
        expect(p.end - list[list.length - 1].moment).toBeLessThan(13);
      }
    }
  });

  it("ends with the cat, who comes alone", () => {
    for (const p of all) {
      expect(p.things.filter((t) => t.kind === "cat")).toHaveLength(1);
      const [before, cat] = p.things.slice(-2);
      expect(cat.kind).toBe("cat");
      expect(cat.at - before.at).toBeGreaterThan(1.9);
      expect(E.momentOf(p, cat, p.n - 1)).toBeCloseTo(p.end - E.WINDOW, 2);
    }
  });

  it("starts with a hop for everybody, and says on everything new what to do about it", () => {
    for (const p of all.filter((x) => x.stretch === 1))
      for (let place = 0; place < p.n; place++) {
        const kinds = mine(p, place).map((t) => t.kind);
        expect(kinds[0]).toBe("low");
        const lessons = E.lessons(p, place);
        for (const kind of ["low", "high", "cat"] as const) {
          const first = mine(p, place).find((t) => t.kind === kind)!;
          expect(lessons[first.k]).toBe(kind === "high" ? "hold" : "tap");
        }
      }
    // In the street only what a sausage costs, and in the yard nothing: a tag would give away what the eyes are.
    for (const p of all.filter((x) => x.stretch === 2)) for (let place = 0; place < p.n; place++) expect(Object.entries(E.lessons(p, place)).map(([k, what]) => [E.paidFor(p, Number(k), place) !== null, what])).toEqual(p.sausages.filter((x) => x.price.includes(place)).map(() => [true, "trip"]));
    for (const p of all.filter((x) => x.stretch === 3)) for (let place = 0; place < p.n; place++) expect(E.lessons(p, place)).toEqual({});
  });

  it("puts something in the way of a sausage only where somebody is meant to choose", () => {
    let priced = 0;
    for (const p of all) {
      expect(p.sausages.length > 0).toBe(p.stretch > 1);
      p.sausages.forEach((s, i) => {
        expect(s.at - E.SNIFF).toBeGreaterThanOrEqual(0);
        expect(E.mouthAt(p, s)).toBeLessThan(p.things[p.things.length - 1].at);
        const there = Array.from({ length: p.n }, (_, place) => place).filter((place) => mine(p, place).some((t) => E.paidFor(p, t.k, place) === i || (t.moment > E.slideAt(p, s, place) - 0.15 && t.moment < E.slideAt(p, s, place) + E.slideOf(p.step) + 0.15)));
        expect(there.slice().sort()).toEqual(s.price.slice().sort());
        priced += s.price.length;
        expect(s.price.length).toBeGreaterThan(0);
      });
    }
    expect(priced).toBeGreaterThan(200);
  });

  it("goes one way for a whole game and the other way in the next, so that whoever was last is first", () => {
    expect(E.legsFrom(["a", "b", "c"], E.dirOf(1))).toEqual(["a", "b", "c"]);
    expect(E.legsFrom(["a", "b", "c"], E.dirOf(2))).toEqual(["c", "b", "a"]);
    const t = new TestTable(meta, rules, { people: 3, gameNo: 2, pocket: true });
    expect(view(t)).toMatchObject({ dir: "right", legs: ["p3", "p2", "p1"] });
    walk(t);
    expect(view(t)).toMatchObject({ dir: "right", legs: ["p3", "p2", "p1"], plan: { dir: "right" } });
  });

  it("leaves my right edge when it comes in at your left edge", () => {
    const p = all.find((x) => x.n === 4)!;
    const thing = p.things[5];
    for (const t of [5, 9, 14]) expect(E.away(p, thing, 2, t) - E.away(p, thing, 1, t)).toBeCloseTo(1);
    // He stands still at first, and everything with him.
    expect(E.away(p, thing, 1, 0)).toBe(E.away(p, thing, 1, E.GO));
  });
});

describe("a game", () => {
  it("waits for everybody to tap their legs, and then sets off", () => {
    const t = table(3);
    expect(view(t)).toMatchObject({ phase: "lay", stretch: 1, bag: E.bagFor(3), legs: ["p1", "p2", "p3"], dir: "left" });
    ready(t, ["p1", "p2"]);
    expect(rules.waiting(state(t))).toEqual(["p3"]);
    expect(view(t).going).toBe(false);
    ready(t, ["p3"]);
    expect(view(t).going).toBe(true);
    t.pass();
    expect(view(t)).toMatchObject({ phase: "walk", mine: { place: 0 }, sleepers: [], fee: 0 });
    expect(view(t).plan!.n).toBe(3);
    expect(rules.waiting(state(t))).toEqual([]);
  });

  it("gets him home if nobody trips, with everything that was in the bag", () => {
    const t = table(4);
    for (let stretch = 1; stretch <= 3; stretch++) {
      walk(t);
      const p = view(t).plan!;
      expect(p.stretch).toBe(stretch);
      until(t, p.end + 0.3);
      for (const id of view(t).legs) t.move(id, legsNews(p, view(t).legs.indexOf(id), perfect(p, view(t).legs.indexOf(id), [], [0, 1])));
    }
    expect(view(t).phase).toBe("end");
    expect(view(t).end).toMatchObject({ how: "home", treats: E.bagFor(4), feet: 0 });
    t.pass();
    expect(t.table.results).toMatchObject({ together: "won", headline: `Home, with ${E.bagFor(4)} treats left. No sausage, and he knows it.` });
    expect(t.table.results!.places.map((x) => x.place)).toEqual([1, 1, 1, 1]);
  });

  it("lets him sit down where he is when the bag is empty, but only in the yard, and everybody loses", () => {
    const t = table(2);
    // Both keep trying, and neither lifts a paw in time.
    const clumsy = (p: E.Plan, place: number) => p.things.filter((x) => E.meets(p, x, place)).map((x) => tap(E.momentOf(p, x, place) + 0.4));
    for (const stretch of [1, 2]) {
      walk(t);
      const p = view(t).plan!;
      until(t, p.end + 0.2);
      IDS.slice(0, 2).forEach((id, i) => t.move(id, legsNews(p, i, clumsy(p, i))));
      expect(view(t)).toMatchObject({ phase: "rest", stretch: stretch + 1, tale: { left: 1 } });
    }
    walk(t);
    const p = view(t).plan!;
    for (let at = 5; state(t).phase === "walk"; at++) {
      until(t, at);
      IDS.slice(0, 2).forEach((id, i) => t.move(id, legsNews(p, i, clumsy(p, i), at), { quiet: true }));
    }
    const { end, bag } = view(t);
    expect(end).toMatchObject({ how: "sat", treats: 0, skipped: false });
    expect(bag).toBe(0);
    expect(end!.feet).toBeGreaterThan(0);
    expect(end!.feet).toBeLessThan(E.FEET);
    expect(end!.last).not.toBeNull();
    t.pass();
    expect(t.table.results!.together).toBe("lost");
    expect(t.table.results!.headline).toBe(`He sat down ${end!.feet} feet from his own door.`);
  });

  it("shows a trip to everybody as soon as the news is there", () => {
    const t = table(3);
    walk(t);
    const p = view(t).plan!;
    const k = p.things.findIndex((x) => E.meets(p, x, 1));
    const at = E.settledAt(E.momentOf(p, p.things[k], 1));
    until(t, at + 0.05);
    const news = E.newsFrom(p, 1, [], elapsed(t), AWAKE, null)!;
    expect(news.trips).toEqual([k]);
    t.now += 500;
    t.move("p2", { type: "legs", ...news });
    for (const id of [null, "p1", "p3"]) expect(view(t, id)).toMatchObject({ bag: E.bagFor(3) - 1, events: [{ type: "trip", who: "p2", k }] });
  });

  it("only makes a phone send when something is wrong, now and then, and at its end", () => {
    const p = plan({ things: things([[4, "low", "puddle"], [13, "low", "hose"], [20, "cat", "cat"]]) });
    const good = [tap(4), tap(13), tap(20)];
    expect(E.newsFrom(p, 0, good, 4.5, AWAKE, null)).toBeNull();
    expect(E.newsFrom(p, 0, [], 4.5, AWAKE, null)).toMatchObject({ trips: [0] });
    const first = E.newsFrom(p, 0, good, 6, AWAKE, null)!;
    expect(first).toMatchObject({ trips: [], touched: true });
    expect(E.newsFrom(p, 0, good, 8, AWAKE, first)).toBeNull();
    const last = E.newsFrom(p, 0, good, 20.3, AWAKE, { ...first, until: 18 })!;
    expect(last.until).toBe(20.3);
    expect(E.newsFrom(p, 0, good, 29, AWAKE, last)).toBeNull();
  });

  it("doesn't mind news that comes twice, late or in the wrong order", () => {
    const t = table(2);
    walk(t);
    const p = view(t).plan!;
    const mine = p.things.map((_, k) => k).filter((k) => E.meets(p, p.things[k], 0));
    const say = (at: number) => legsNews(p, 0, perfect(p, 0, [mine[0], mine[2]]), at);
    const [early, later] = [say(E.momentOf(p, p.things[mine[1]], 0)), say(E.momentOf(p, p.things[mine[3]], 0))];
    until(t, later.until + 1);
    t.move("p1", later);
    t.move("p1", early);
    t.move("p1", early);
    expect(state(t).done.p1).toMatchObject({ until: later.until, trips: [mine[0], mine[2]] });
    expect(view(t).bag).toBe(E.bagFor(2) - 2);
  });

  it("believes nobody who has tripped over something that is still to come, or that was never under their legs", () => {
    const t = table(3);
    walk(t);
    const p = view(t).plan!;
    until(t, 6);
    t.move("p1", { type: "legs", until: 90, trips: p.things.map((_, k) => k), drops: [0, 7], touched: true });
    const { until: heard, trips } = state(t).done.p1;
    expect(heard).toBeLessThan(6.3);
    expect(trips.every((k) => E.meets(p, p.things[k], 0) && E.momentOf(p, p.things[k], 0) < 6.3)).toBe(true);
  });

  it("holds its breath for late news, and then everybody learns the same thing at the same moment", () => {
    const t = table(3);
    walk(t);
    const p = view(t).plan!;
    until(t, p.end + 0.2);
    t.move("p1", legsNews(p, 0, perfect(p, 0)));
    t.move("p2", legsNews(p, 1, perfect(p, 1)));
    t.pass();
    expect(view(t).phase).toBe("lock");
    expect(t.step).toBe("walk:1");
    expect(rules.waiting(state(t))).toEqual(["p3"]);
    // The last pair of legs woke the cat. It counts, although he has long arrived.
    t.move("p3", legsNews(p, 2, perfect(p, 2, [p.things.length - 1])));
    expect(view(t)).toMatchObject({ phase: "rest", stretch: 2, tale: { woke: "p3", left: E.bagFor(3) - E.CAT } });
  });

  it("goes on without a phone that went into a pocket: its legs dozed off, for the same price", () => {
    const t = table(3);
    walk(t);
    const p = view(t).plan!;
    t.asleep.add("p3");
    until(t, p.end + 0.2);
    t.move("p1", legsNews(p, 0, perfect(p, 0)));
    t.move("p2", legsNews(p, 1, perfect(p, 1)));
    // Its phone is dark, so nobody holds their breath either.
    expect(view(t).phase).toBe("rest");
    expect(view(t).bag).toBe(E.bagFor(3) - E.SLEEPER);
    expect(told.restLines(view(t).tale!, name(t))).toContain("Cy's legs dozed off on the way. That took 4 treats.");
  });

  it("lets him sit down one foot from his door if dozing legs take the last treats", () => {
    const t = table(2);
    state(t).stretch = 3;
    state(t).bag = 4;
    walk(t);
    const p = view(t).plan!;
    expect(p.stretch).toBe(3);
    t.asleep.add("p2");
    until(t, p.end + 0.2);
    // The head makes no mistake, except that it hops off every sausage.
    t.move("p1", { ...legsNews(p, 0, perfect(p, 0, [], [0, 1])), drops: p.sausages.map((_, i) => i) });
    while (view(t).phase !== "end") t.pass();
    const { end, tale } = view(t);
    expect(tale).toMatchObject({ dozed: ["p2"], dozedFee: 4, trips: [] });
    expect(end).toMatchObject({ how: "sat", feet: 1, last: null, skipped: false });
    expect(told.satLine(end!)).toBe("Too many of his legs had dozed off.");
    t.pass();
    expect(t.table.results!.headline).toBe("He sat down 1 foot from his own door.");
  });

  it("doesn't charge anybody for one message that got lost at the end", () => {
    const t = table(3);
    walk(t);
    const p = view(t).plan!;
    until(t, p.end - 2);
    t.move("p3", legsNews(p, 2, perfect(p, 2), p.end - 2));
    t.asleep.add("p3");
    until(t, p.end + 0.2);
    t.move("p1", legsNews(p, 0, perfect(p, 0)));
    t.move("p2", legsNews(p, 1, perfect(p, 1)));
    // It was there a moment ago, so it gets the short lock.
    while (view(t).phase !== "rest") t.pass();
    expect(view(t)).toMatchObject({ bag: E.bagFor(3), tale: { dozed: [] } });
  });

  it("tells one line after the other while he rests, and sets off only when all of them have been there", () => {
    const t = table(2);
    walk(t);
    const p = view(t).plan!;
    until(t, p.end + 0.2);
    IDS.slice(0, 2).forEach((id, i) => t.move(id, legsNews(p, i, perfect(p, i))));
    const lines = told.restLines(view(t).tale!, name(t));
    expect(lines).toEqual(["The cat slept through all of that.", "Not one trip. He didn't notice a thing."]);
    const since = t.now;
    ready(t);
    t.pass();
    expect(view(t).phase).toBe("walk");
    expect((t.now - since) / 1000).toBeGreaterThanOrEqual(E.restReady(lines.length));
  });

  it("lets the legs of somebody who isn't there sleepwalk, for a price, but never for the last treat", () => {
    const t = table(4);
    t.asleep.add("p2");
    t.now += 60_000;
    ready(t, ["p1", "p3", "p4"]);
    expect(view(t).going).toBe(true);
    t.pass();
    expect(view(t)).toMatchObject({ phase: "walk", sleepers: ["p2"], fee: E.SLEEPER, bag: E.bagFor(4) - E.SLEEPER });
    const broke = table(4);
    state(broke).bag = 2;
    ready(broke, ["p1"]);
    while (state(broke).phase !== "walk") broke.pass();
    expect(view(broke)).toMatchObject({ bag: 1, fee: 1 });
  });

  it("wakes the legs of somebody who comes back in the middle of the street", () => {
    const t = table(3);
    walk(t, ["p1", "p2"]);
    const p = view(t).plan!;
    expect(view(t).sleepers).toEqual(["p3"]);
    // Nothing for half the way, and then they play like everybody else.
    const back = perfect(p, 2).filter((x) => x.down > 15);
    const w = E.judge(p, 2, back, p.end, { awake: false });
    expect(w.fates.some((f) => f.fate === "asleep")).toBe(true);
    expect(w.fates.some((f) => f.fate === "over")).toBe(true);
    expect(w.fates.some((f) => f.fate === "trip")).toBe(false);
  });

  it("stops waiting for somebody who has twice not been there, until they touch their phone again", () => {
    const t = table(3);
    for (let i = 0; i < 2; i++) {
      walk(t, ["p1", "p2"]);
      const { plan: p, legs } = view(t);
      until(t, p!.end + 0.2);
      for (const id of ["p1", "p2"]) t.move(id, legsNews(p!, legs.indexOf(id), perfect(p!, legs.indexOf(id), [], [0, 1])));
      while (state(t).phase !== "rest") t.pass();
      expect(rules.waiting(state(t)).includes("p3")).toBe(i === 0);
    }
    ready(t, ["p1", "p2"]);
    expect(view(t).going).toBe(true);
    t.move("p3", { type: "ready" });
    expect(state(t).missed.p3).toBe(0);
  });

  it("fills the bag up again between two stretches, and never takes anything out", () => {
    const t = table(4);
    walk(t);
    const p = view(t).plan!;
    until(t, p.end + 0.2);
    // The cat, and a trip each for two of them: 13 treats become 6.
    const miss = (place: number) => (place < 2 ? [p.things.findIndex((x) => E.meets(p, x, place))] : place === 3 ? [p.things.length - 1] : []);
    IDS.slice(0, 4).forEach((id, i) => t.move(id, legsNews(p, i, perfect(p, i, miss(i)))));
    expect(view(t).tale).toMatchObject({ before: 13, left: 6, after: 10 });
    expect(view(t).bag).toBe(10);
    expect(told.refillLine(view(t).tale!)).toBe("The bartender felt bad for him and put 4 treats in the bag.");
    expect(told.refillLine({ stretch: 2, left: 10, after: 10 })).toBeNull();
  });

  it("puts twice as much in the bag of a patient dog", () => {
    expect(view(table(4, 1, { patient: true })).bag).toBe(2 * E.bagFor(4));
  });

  it("means \"go\" when somebody presses Skip while he lies there, and nobody who is there pays for it", () => {
    const t = table(3);
    t.asleep.add("p3");
    t.pass();
    t.now += 30_000;
    t.move("p1", { type: "ready" });
    t.now += 2000;
    t.skip();
    expect(view(t)).toMatchObject({ phase: "walk", sleepers: ["p3"], fee: E.SLEEPER });
  });

  it("charges nothing for what he hasn't met when somebody presses Skip in the middle of the street", () => {
    const t = table(2);
    state(t).stretch = 2;
    walk(t);
    const p = view(t).plan!;
    until(t, 9);
    IDS.slice(0, 2).forEach((id, i) => t.move(id, legsNews(p, i, perfect(p, i, [], [0, 1]).filter((x) => x.down < 9), 9)));
    t.skip();
    expect(view(t)).toMatchObject({ phase: "rest", stretch: 3, bag: E.bagFor(2), tale: { trips: [], dozed: [] } });
  });

  it("doesn't take anybody home who skips the yard, and says nothing about dozing legs", () => {
    const t = table(2);
    for (let i = 0; i < 12 && !t.over; i++) {
      t.now += 3000;
      t.skip();
    }
    expect(t.table.results).toMatchObject({ together: "lost", headline: expect.stringMatching(/^He sat down \d+ feet from his own door\.$/) });
    expect(told.satLine(state(t).end!)).toBe("That's far enough for tonight.");
  });

  it("never lets him sit down with a sausage in his stomach that would have kept him going", () => {
    let tried = 0;
    for (let seed = 1; seed <= 30; seed++) {
      const t = table(3, seed);
      state(t).stretch = 3;
      state(t).bag = 1;
      walk(t);
      const p = view(t).plan!;
      const mouth = E.mouthAt(p, p.sausages[0]);
      // Whoever trips right after he has swallowed it.
      const place = [2, 1, 0].find((i) => p.things.some((x) => E.momentOf(p, x, i) > mouth && E.momentOf(p, x, i) < mouth + 0.5));
      if (place === undefined) continue;
      tried++;
      const k = p.things.findIndex((x) => E.momentOf(p, x, place) > mouth && E.momentOf(p, x, place) < mouth + 0.5);
      until(t, E.settledAt(E.momentOf(p, p.things[k], place)) + 0.05);
      t.move(view(t).legs[place], { type: "legs", until: elapsed(t), trips: [k], drops: [], touched: true });
      expect(view(t)).toMatchObject({ phase: "walk", bag: 1 + E.SAUSAGE - 1 });
      // Somebody hopped it off, and we only hear of it now: then he does.
      t.move(view(t).legs[2], { type: "legs", until: elapsed(t), trips: [], drops: [0], touched: true });
      expect(view(t)).toMatchObject({ phase: "end", end: { how: "sat" } });
    }
    expect(tried).toBeGreaterThan(5);
  });

  it("dozes off if nobody ever touches him, and that is nobody's win", () => {
    const t = table(2);
    for (let i = 0; i < 50 && !t.over; i++) t.pass();
    expect(t.table.results).toMatchObject({ together: "lost", headline: "Everybody dozed off, and so did he." });
    // Also if they only tapped once and then went for a walk themselves.
    const u = table(2);
    walk(u);
    for (let i = 0; i < 50 && !u.over; i++) u.pass();
    expect(state(u).end!.how).toBe("asleep");
  });
});

describe("people coming and going", () => {
  it("lets whoever leaves take their legs with them at the next stop, and nothing else", () => {
    const t = table(3);
    walk(t);
    const p = view(t).plan!;
    until(t, 8);
    t.leave("p2");
    expect(view(t).legs).toEqual(["p1", "p2", "p3"]);
    until(t, p.end + 0.2);
    t.move("p1", legsNews(p, 0, perfect(p, 0)));
    t.move("p3", legsNews(p, 2, perfect(p, 2)));
    expect(view(t)).toMatchObject({ phase: "rest", bag: E.bagFor(3), legs: ["p1", "p3"] });
    walk(t);
    expect(view(t).plan!.n).toBe(2);
  });

  it("doesn't wait for the last news of somebody who has just left", () => {
    const t = table(2);
    walk(t);
    const p = view(t).plan!;
    until(t, p.end + 0.2);
    t.move("p1", legsNews(p, 0, perfect(p, 0)));
    expect(view(t).phase).toBe("walk");
    t.leave("p2");
    expect(view(t).phase).toBe("rest");
  });

  it("goes on with one pair of legs", () => {
    const t = table(2);
    t.leave("p2");
    t.play();
    expect(t.over).toBe(true);
  });

  it("gives whoever comes late their legs at the next stop, and they bring treats", () => {
    const t = table(2);
    walk(t);
    t.arrive("p9");
    expect(view(t, "p9").mine).toMatchObject({ place: null, heard: null });
    expect(t.move("p9", { type: "legs", until: 3, trips: [], drops: [], touched: true }, { quiet: true })).toMatchObject({ ok: false, message: "You get your legs at the next stop." });
    const p = view(t).plan!;
    until(t, p.end + 0.2);
    IDS.slice(0, 2).forEach((id, i) => t.move(id, legsNews(p, i, perfect(p, i))));
    // At the right end of the bar, so they have the tail.
    expect(view(t, "p9").mine!.place).toBe(2);
    const { bag } = view(t);
    walk(t);
    expect(view(t).plan!.n).toBe(3);
    expect(view(t).bag).toBe(bag + 2);
  });

  it("waits for somebody who sits down in the very moment in which he gets up", () => {
    const t = table(2);
    ready(t);
    expect(view(t).going).toBe(true);
    t.arrive("p9");
    expect(view(t).going).toBe(false);
    expect(rules.waiting(state(t))).toEqual(["p9"]);
    t.move("p9", { type: "ready" });
    t.pass();
    expect(view(t)).toMatchObject({ phase: "walk", sleepers: [], fee: 0 });
  });

  it("goes on after a pause where it was", () => {
    const t = table(2);
    walk(t);
    until(t, 7);
    t.pause(120_000);
    expect(elapsed(t)).toBeCloseTo(7, 1);
  });
});

describe("whole evenings", () => {
  /** Plays the way phones do: every phone calls newsFrom() four times a second, and what it sends takes a while. */
  function live(people: number, seed: number, make: (rng: Rng) => Person) {
    const t = table(people, seed);
    const rng = seededRng(seed);
    const row = Object.fromEntries(t.people.map((p) => [p.id, make(rng)]));
    let sent = 0;
    let walked = 0;
    while (!t.over) {
      if (state(t).phase !== "walk") {
        if (t.answer() === 0) t.pass();
        continue;
      }
      const { plan: p, legs, stretch } = view(t);
      const presses = Object.fromEntries(legs.map((id, i) => [id, thumbs(p!, i, row[id], view(t).bag, rng)]));
      const told: Record<string, E.Legs | null> = {};
      const post: { at: number; id: string; it: E.Legs }[] = [];
      const start = t.now;
      while (!t.over && state(t).phase !== "rest" && state(t).phase !== "end" && state(t).stretch === stretch) {
        t.now += 250;
        const now = (t.now - start) / 1000;
        for (const [i, id] of legs.entries()) {
          if (post.some((x) => x.id === id)) continue;
          const it = E.newsFrom(p!, i, presses[id], Math.min(now, p!.end + 2), AWAKE, told[id] ?? null);
          if (it) post.push({ at: t.now + 300 + rng() * 900, id, it });
        }
        for (const x of post.filter((x) => x.at <= t.now)) {
          post.splice(post.indexOf(x), 1);
          sent++;
          if (t.move(x.id, { type: "legs", ...x.it }, { quiet: true, step: `walk:${stretch}` }).ok) told[x.id] = x.it;
        }
        if (t.table.clock && t.now >= t.table.clock.at) t.pass();
      }
      walked += (t.now - start) / 1000;
      // Everything a phone has judged is what the table knows.
      if (state(t).phase === "rest") legs.forEach((id, i) => expect(state(t).done[id].trips).toEqual(E.judge(p!, i, presses[id], 99, AWAKE).fates.filter((f) => f.fate === "trip").map((f) => f.k)));
    }
    return { t, perSecond: sent / walked };
  }

  it.each([2, 4, 8])("work over a slow network with %i, without flooding it", (people) => {
    for (let seed = 1; seed <= 6; seed++) {
      const { t, perSecond } = live(people, seed, anybody);
      expect(t.over).toBe(true);
      expect(perSecond).toBeLessThan(4.5);
      expect(state(t).end!.how).not.toBe("asleep");
    }
  });

  it("tell nothing but the truth", () => {
    const seen = new Set<string>();
    for (const people of [2, 3, 5, 8])
      for (let seed = 1; seed <= 60; seed++) {
        const t = new TestTable(meta, rules, { people, seed, gameNo: seed, pocket: true }).play();
        const s = state(t);
        for (const tale of s.tales) {
          const n = name(t);
          const cat = told.catLine(tale, n);
          expect(cat.includes("woke the cat")).toBe(tale.woke !== null);
          if (tale.woke) expect(cat).toContain(n(tale.woke));
          const trips = told.tripLine(tale, n);
          const who = new Set(tale.trips.map((x) => x.who));
          if (/everybody/.test(trips)) expect(tale.legs.every((id) => who.has(id) || id === tale.woke)).toBe(true);
          if (/of them \w+'s/.test(trips) && !/not one/.test(trips)) expect(who.size).toBe(1);
          if (/not one of them/.test(trips)) expect(tale.legs.filter((id) => !who.has(id) && id !== tale.woke).map(n)).toEqual([trips.match(/was (\w+)'s/)![1]]);
          if (/^Not one/.test(trips)) expect([who.size, tale.woke]).toEqual([0, null]);
          // The cat has her own sentence, and the other trips come on top of it.
          if (tale.woke) expect(trips).toMatch(/more trip|^Nobody else|^It was the only trip/);
          expect(trips).toMatch(tale.trips.length === 0 ? /only trip|^Not one|^Nobody/ : tale.trips.length === 1 ? /^One/ : new RegExp(`^${tale.trips.length} `));
          // Whoever tripped for a sausage hasn't done anything wrong.
          expect(/by accident/.test(trips)).toBe(tale.sausages.some((x) => x.paid.length > 0));
          const sausage = told.sausageLine(tale, n);
          expect(sausage === null).toBe(tale.sausages.length === 0);
          if (sausage && /even chew/.test(sausage)) expect(tale.sausages.some((x) => x.by === null && x.paid.length > 0)).toBe(true);
          if (sausage && /hopped/.test(sausage)) expect(tale.sausages.some((x) => x.by !== null)).toBe(true);
          for (const line of told.restLines(tale, n)) seen.add(line.replace(/\d+/g, "#"));
        }
        const { headline } = t.table.results as Results;
        expect(headline.startsWith("Home")).toBe(s.end!.how === "home");
        expect(`${headline} ${told.satLine(s.end!)}`).not.toMatch(/\b1 (treats|feet|sausages)|\b0 |undefined|null|NaN/);
      }
    expect(seen.size).toBeGreaterThan(60);
  });

  it("say where to lay a phone, whom to copy and whom to look at, with one, with two and with eight", () => {
    const n = (id: string) => ({ p1: "Ana", p2: "Bo", p3: "Cy", p4: "Dee" })[id] ?? id;
    const row = ["p1", "p2", "p3"];
    expect(row.map((id) => told.layLine(row, id, n))).toEqual(["Far left, beside Bo.", "Between Ana and Cy.", "Far right, beside Bo."]);
    expect(told.layLine(["p1"], "p1", n)).toBe("The whole dog is yours.");
    expect(E.legsFrom(row, "right").map((id) => told.placeLine(E.legsFrom(row, "right"), id, n))).toEqual(["You're the head. You see everything first.", "Do what Cy's legs do, one step later.", "You're the tail. Do what Bo's legs do, one step later."]);
    expect(told.placeLine(["p1"], "p1", n)).toBe("All of these legs are yours.");
    expect([[], ["p2"], ["p2", "p3"], row].map((who) => told.stillLine(who, n))).toEqual([null, "Bo isn't ready yet.", "Bo and Cy aren't ready yet.", "Three of us aren't ready yet."]);
    expect(told.sausageCall(["p1"], "p1", n)).toBe("A sausage, if you trip for it.");
    expect(told.sausageCall(["p2"], "p1", n)).toBe("A sausage, if Bo trips for it.");
    expect(told.sausageCall(["p2", "p1"], "p1", n)).toBe("A sausage, if you and Bo trip for it.");
    expect(told.sausageCall(["p2", "p1"], null, n)).toBe("A sausage, if Bo and Ana trip for it.");
    expect(told.sausageCall(row, "p1", n)).toBe("A sausage, if you and two others trip for it.");
    expect(told.sausageCall(row, "p4", n)).toBe("A sausage, if three people trip for it.");
    expect(told.sausageCall([], "p4", n)).toBe("A sausage. Nobody tap.");
    expect(row.map((id) => told.ruleLine(3, row, id, n))).toEqual([
      "The lights are out, and only you can see what's coming. Tell the others.",
      "The lights are out. Only Ana can see what's coming. Do what Ana's legs do.",
      "The lights are out. Only Ana can see what's coming. Do what Bo's legs do.",
    ]);
    expect(told.ruleLine(3, ["p1", "p2"], "p1", n)).toBe("The lights are out, and only you can see what's coming. Tell Bo.");
    expect(told.ruleLine(3, ["p1"], "p1", n)).toBe("The lights are out, and only you can see what's coming.");
    expect([told.lookLine("p2", n), told.lookLine(null, n)]).toEqual(["Look at Bo.", "She's still asleep."]);
  });

  describe("on the way, one line at a time", () => {
    const n = (id: string) => ({ p1: "Ana", p2: "Bo", p3: "Cy" })[id]!;
    const walking = (stretch: number, seed = 4, more = {}) => ({ plan: E.planStretch(stretch, 3, "left", seededRng(seed)), legs: ["p1", "p2", "p3"], sleepers: [] as string[], fee: 0, events: [] as E.Event[], gone: [] as string[], ...more });
    const line = (v: ReturnType<typeof walking>, me: string, t: number, news: E.Event | null = null) => told.walkLine(v, me, t, news, n);

    it("says whose legs to copy, and who is asleep", () => {
      expect(line(walking(1), "p2", 1)).toBe("Do what Ana's legs do, one step later.");
      const v = walking(1, 4, { sleepers: ["p3"], fee: 4 });
      expect([line(v, "p2", 1), line(v, "p2", 2)]).toEqual(["Do what Ana's legs do, one step later.", "Cy's legs are sleepwalking. That took 4 treats."]);
      // Somebody who has come in the middle of it. After the yard there is no next stop.
      expect([line(v, "p9", 12), line(walking(3), "p9", 12)]).toEqual(["Watch. You get your legs at the next stop.", "Watch. He's nearly home."]);
    });

    it("explains a hold before the first thing overhead, and never again", () => {
      for (let seed = 1; seed <= 30; seed++) {
        const v = walking(1, seed);
        v.legs.forEach((me, place) => {
          const high = E.momentOf(v.plan, v.plan.things.find((x) => x.kind === "high" && E.meets(v.plan, x, place))!, place);
          expect(line(v, me, Math.max(E.GO, high - 1.3))).toBe(told.HOLD_LINE);
          expect(line(v, me, high + 0.1)).not.toBe(told.HOLD_LINE);
        });
        expect(line(walking(2, seed), "p1", 6)).not.toBe(told.HOLD_LINE);
      }
    });

    it("calls a sausage until it is eaten or gone, and names nobody who is asleep", () => {
      const v = walking(2);
      const [s] = v.plan.sausages;
      const call = told.sausageCall(s.price.map((p) => v.legs[p]), "p1", n);
      for (const t of [s.at - 1, s.at + 0.1, E.mouthAt(v.plan, s) - 0.1]) expect(line(v, "p1", Math.max(E.GO, t))).toBe(call);
      const drop: E.Event = { type: "drop", at: s.at + 0.2, who: "p3", sausage: 0 };
      expect(line({ ...v, events: [drop] }, "p1", s.at + 0.5, drop)).toBe("Cy hopped. No sausage.");
      expect(line({ ...v, sleepers: v.legs }, "p1", s.at + 0.1)).toBe("A sausage. Nobody tap.");
    });

    it("sends everybody's eyes along with the cat, and claims nothing that nobody can know yet", () => {
      for (const stretch of [1, 2, 3]) {
        const v = walking(stretch);
        const cat = v.plan.things.length - 1;
        const at = (place: number) => E.momentOf(v.plan, v.plan.things[cat], place);
        expect(line(v, "p1", at(0) - 0.5)).toBe(told.catCall(stretch));
        expect(line(v, "p3", at(2) - 0.5)).toBe(told.catCall(stretch));
        expect([line(v, "p1", at(0) + 0.3), line(v, "p1", at(1) + 0.3), line(v, "p2", at(1) + 0.3)]).toEqual(["Look at Bo.", "Look at Cy.", "Look at Cy."]);
        // Cy has made it, and knows. The news isn't there yet.
        expect([line(v, "p1", v.plan.end + 0.2), line(v, "p3", v.plan.end + 0.2)]).toEqual(["Look at Cy.", "She's still asleep."]);
        const woke: E.Event = { type: "trip", at: at(1), who: "p2", k: cat, cost: E.CAT };
        expect(["p1", "p2", "p3"].map((me) => line({ ...v, events: [woke] }, me, at(1) + 0.4))).toEqual(["Bo woke the cat.", "You woke the cat.", "Bo woke the cat."]);
      }
    });

    it("sends nobody's eyes to legs whose owner has left", () => {
      const v = walking(3);
      const at = (place: number) => E.momentOf(v.plan, v.plan.things[v.plan.things.length - 1], place);
      expect(line({ ...v, gone: ["p2"] }, "p1", at(0) + 0.4)).toBe("Look at Cy.");
      // She has passed the last one who could do anything about it, and that is that.
      for (const me of ["p1", "p2"]) expect(line({ ...v, gone: ["p3"] }, me, at(1) + 1.3)).toBe("She's still asleep.");
      for (const t of [at(1) + 0.4, at(2), v.plan.end]) expect(line({ ...v, gone: ["p3"] }, "p1", t)).not.toBe("Look at Cy.");
    });

    it("tells what has happened to somebody else only when there is nothing to do", () => {
      const v = walking(2);
      const trip: E.Event = { type: "trip", at: 1, who: "p2", k: 0, cost: 1 };
      expect(line(v, "p1", v.plan.sausages[0].at, trip)).toMatch(/^A sausage/);
      const quiet = Array.from({ length: 250 }, (_, i) => E.GO + i / 10).find((t) => t < E.lightAt(v.plan, 0) && line(v, "p1", t) === null)!;
      expect(line(v, "p1", quiet, trip)).toBe(told.tripNews("Bo", v.plan.things[0].what));
      expect(line(v, "p1", quiet, { type: "eat", at: 1, sausage: 0, gain: 3 })).toBe("He got the sausage.");
    });
  });

  it("have room for the longest names on three lines of a phone", () => {
    const long = ["Grandma Jo", "Christopher", "Aunt Theresa", "Grandpa Bill"];
    const n = (id: string) => long[Number(id)];
    const tale = { stretch: 2, legs: ["0", "1", "2", "3"], sleepers: [], dozed: ["0", "1"], dozedFee: 8, fee: 0, before: 9, woke: "2", trips: [0, 1, 3, 3, 1].map((who) => ({ who: String(who), what: "newspaper" as const })), sausages: [{ by: "3", paid: ["1", "2"] }], left: 3, after: 11 };
    // 343 points at 20 points a letter are 17 ems a line.
    for (const line of [...told.restLines(tale, n), told.sleepLine(["1", "2"], 8, n)!, told.layLine(["1", "0", "2"], "0", n), told.placeLine(["2", "0"], "0", n), told.sausageCall(["1", "2"], "0", n), told.stillLine(["1", "2"], n)!, ...[1, 2, 3].flatMap((x) => [told.ruleLine(x, ["1", "2", "0"], "0", n), told.catCall(x)]), told.HOLD_LINE, told.HOME_LINE, ...Object.values(told.PADS)]) expect(ems(line), line).toBeLessThan(17 * 3);
  });
});

/* ------------------------------------------------------------------ */
/* What is on the glass: the parts of it that are arithmetic            */
/* ------------------------------------------------------------------ */

describe("one dog on all the phones", () => {
  /** What the phone at `place` draws at second `t`, with these thumbs on it and these trips anywhere. */
  const walking = (p: E.Plan, place: number, t: number, presses: E.Press[], trips: [place: number, k: number][] = [], over: Partial<Walk> = {}): Shot => {
    const legs = IDS.slice(0, p.n);
    const events = trips.map(([who, k]): E.Event => ({ type: "trip", who: legs[who], k, at: E.momentOf(p, p.things[k], who), cost: 1 }));
    const it = E.judge(p, place, presses, t, AWAKE);
    const mine = trips.find(([who]) => who === place);
    const hit = mine ? { k: mine[1], at: E.settledAt(E.momentOf(p, p.things[mine[1]], place)) } : null;
    return walkShot({ plan: p, place, presses, it, next: nextOf(p, place, presses, t, it), hit, news: newsOf(p, legs, events, (e) => e.at + NEWS_AFTER), asleep: false, slept: true, calm: false, sees: true, air: 34, last: p.n - 1, ...over }, t);
  };
  /** The largest step in his back between two phones that lie side by side. */
  const step = (shots: Shot[]): number => Math.max(...shots.slice(1).map((shot, i) => Math.abs(shot.back(shot.from) - shots[i].back(shots[i].from + 1))));
  const row = (n: number, one: (place: number) => Shot): Shot[] => [...Array(n).keys()].map(one);

  it("has the same height on both sides of every gap, at every second, whatever anybody's thumb does", () => {
    for (const n of SIZES) {
      const p = plan({ n, end: 0 });
      const presses = [...Array(n).keys()].map((place) => [perfect(p, place), [hold(3, 5.5), tap(6.1), hold(7, 20)], []][place % 3]);
      for (let t = 0; t < p.end + 1; t += 0.037) expect(step(row(n, (place) => walking(p, place, t, presses[place], [[1, 0], [n - 1, 2]]))), `${n} phones at ${t}`).toBeLessThan(1e-9);
    }
  });

  it("has it while he lies there and gets up, and at every end", () => {
    for (const n of SIZES)
      for (let t = 0; t < 8.5; t += 0.053) {
        const at = { n, calm: false, t };
        const scenes: Record<string, (place: number) => Shot> = {
          rest: (place) => lyingShot({ ...at, place, going: null, arrives: true, late: false, tapped: place % 2 ? Math.max(0, t - 2) : null, asks: true }),
          late: (place) => lyingShot({ ...at, place, going: null, arrives: true, late: true, tapped: null, asks: false }),
          going: (place) => lyingShot({ ...at, place, going: 2, arrives: false, late: false, tapped: place % 2 ? t : null, asks: true }),
          home: (place) => homeShot({ ...at, place, late: false }),
          sat: (place) => satShot({ ...at, place, late: false }),
          satLate: (place) => satShot({ ...at, place, late: true }),
          asleep: (place) => asleepShot({ ...at, place, late: false }, true),
        };
        for (const [scene, one] of Object.entries(scenes)) expect(step(row(n, one)), `${scene}, ${n} phones at ${t}`).toBeLessThan(1e-9);
      }
  });

  it("has one head and one tail, and everybody sits on their own phone", () => {
    for (const n of SIZES) {
      const p = plan({ n, end: 0 });
      const shots = row(n, (place) => walking(p, place, 5, []));
      expect(shots.map((s) => s.head !== null)).toEqual(shots.map((_, i) => i === 0));
      expect(shots.map((s) => s.tail !== null)).toEqual(shots.map((_, i) => i === n - 1));
      shots.forEach((s, place) => expect(Object.keys(s.riders)).toEqual([String(place)]));
    }
  });

  it("goes in at his door with everybody on him, and whoever is between two phones does the same on both", () => {
    let shared = 0;
    for (const n of SIZES)
      for (let t = 0; t < 5; t += 0.053) {
        const shots = row(n, (place) => homeShot({ n, place, calm: false, t, late: n % 2 === 0 }));
        shots.slice(1).forEach((shot, i) => {
          for (const [q, rider] of Object.entries(shot.riders)) {
            const left = shots[i].riders[Number(q)];
            if (left) expect({ ...rider, n, t }).toEqual({ ...left, n, t });
            if (left) shared++;
          }
        });
      }
    expect(shared).toBeGreaterThan(50);
  });

  it("moves in one wave that runs from the head to the tail", () => {
    // Away from anything that happens, his highest point goes back along him.
    const p = plan({ n: 4, end: 0 });
    const highest = (t: number) => {
      const shots = row(4, (place) => walking(p, place, t, []));
      const all = [...Array(60).keys()].map((i) => 0.5 + i / 60);
      return all.reduce((a, b) => (shots[Math.floor(b)].back(b) > shots[Math.floor(a)].back(a) ? b : a));
    };
    const [a, b] = [highest(3.6), highest(3.65)];
    expect(b).toBeGreaterThan(a);
  });
});

describe("when she has come to the last of them", () => {
  /** The whole row at second `t` of the walk. The last pair of legs has woken her or hasn't, and the next scene has begun just after that. */
  const row = (n: number, t: number, woke: boolean, mood: After["mood"], until: number): Shot[] => {
    const p = plan({ n, end: 0 });
    const cat = p.things.length - 1;
    const legs = IDS.slice(0, n);
    const events: E.Event[] = woke ? [{ type: "trip", who: legs[n - 1], k: cat, at: E.momentOf(p, p.things[cat], n - 1), cost: E.CAT }] : [];
    const at = p.end + 0.1;
    return legs.map((_, place) => {
      const presses = perfect(p, place, woke && place === n - 1 ? [cat] : []);
      const it = E.judge(p, place, presses, t, AWAKE);
      return walkShot({ plan: p, place, presses, it, next: nextOf(p, place, presses, t, it), hit: woke && place === n - 1 ? { k: cat, at: p.end } : null, news: newsOf(p, legs, events, (e) => e.at + NEWS_AFTER), asleep: false, slept: true, calm: false, sees: true, air: 34, last: n - 1, after: { at, until: at + until, mood, late: woke } }, t);
    });
  };
  const riders = (shots: Shot[]) => shots.map((s, place) => s.riders[place]!);

  it("lets nobody know before anybody else, and then everybody at once", () => {
    for (const mood of ["fright", "sat"] as const)
      for (const n of [2, 3, 4, 8]) {
        const p = plan({ n, end: 0 });
        const scream = E.momentOf(p, p.things[p.things.length - 1], n - 1) + NEWS_AFTER;
        const until = mood === "sat" ? satShow(true).sit : homeShow(true).in;
        const before = row(n, scream - 0.02, true, mood, until);
        for (const r of riders(before)) expect([r.look, r.hands]).not.toEqual(["shock", "up"]);
        expect(before.map((s) => s.hair?.(s.from + 0.5) ?? 0).every((k) => k === 0)).toBe(true);
        for (const r of riders(row(n, scream + 0.03, true, mood, until))) expect([r.look, r.hands]).toEqual(["shock", "up"]);
        // His hair, from the tail to the head, on every phone.
        for (const s of row(n, scream + 0.4, true, mood, until)) for (const x of [0.05, 0.5, 0.95]) expect(s.hair!(s.from + x), `${n} phones`).toBeGreaterThan(0.6);
        // And then they look at who it was. For his last treats nobody points a finger.
        const after = riders(row(n, scream + 1.3, true, mood, until));
        for (const r of after.slice(0, -1)) expect([r.look, r.hands]).toEqual(["really-behind", mood === "sat" ? "hold" : "point-behind"]);
        expect(after[n - 1].look).toBe("sorry");
      }
  });

  it("lets everybody breathe out in the same picture if she is still asleep", () => {
    for (const n of [2, 4, 8]) {
      const p = plan({ n, end: 0 });
      const [cheer, until] = [p.end + 0.1 + homeShow(false).cheer, homeShow(false).in];
      for (const r of riders(row(n, cheer - 0.02, false, "glad", until))) expect(r.look).not.toBe("cheer");
      for (const r of riders(row(n, cheer + 0.02, false, "glad", until))) expect([r.look, r.hands]).toEqual(["cheer", "up"]);
    }
  });

  it("stays one dog all the while, and hands him over to the next scene as he is", () => {
    const step = (shots: Shot[]): number => Math.max(...shots.slice(1).map((shot, i) => Math.abs(shot.back(shot.from) - shots[i].back(shots[i].from + 1))));
    for (const mood of ["glad", "fright", "sat"] as const)
      for (const n of [2, 5, 8]) {
        const p = plan({ n, end: 0 });
        const late = mood !== "glad";
        const until = mood === "sat" ? satShow(true).sit : homeShow(late).in;
        for (let s = 0; s <= until; s += 0.043) expect(step(row(n, p.end + 0.1 + s, late, mood, until)), `${mood}, ${n} phones at ${s}`).toBeLessThan(1e-9);
        const last = row(n, p.end + 0.1 + until, late, mood, until);
        const first = [...Array(n).keys()].map((place) => (mood === "sat" ? satShot : homeShot)({ n, place, calm: false, t: until, late }));
        first.forEach((s, place) => {
          for (const x of [0.1, 0.5, 0.9]) expect(Math.abs(s.back(place + x) - last[place].back(place + x)), `${mood}, ${n} phones`).toBeLessThan(2);
          expect(Math.abs((s.head?.face ?? 1) - (last[place].head?.face ?? 1))).toBeLessThan(0.05);
        });
      }
  });

  it("has time for all of it before the headline, whoever it was", () => {
    // From when it is known, at the latest, to where it has to be over.
    for (const late of [true, false]) {
      const [home, sat] = [homeShow(late), satShow(late)];
      expect([home.in < home.gone, home.gone < home.windows, home.windows < home.line, home.line < home.end - 2]).toEqual([true, true, true, true]);
      expect([sat.sit < sat.down, sat.down < sat.sigh, sat.sigh < sat.line, sat.line < sat.end - 1.5]).toEqual([true, true, true, true]);
    }
    // She has left the glass before he takes a step.
    expect(homeShow(true).in).toBeGreaterThan(NEWS_AFTER - E.WINDOW + 1.3);
    // The rest has the same lines in less time, and asks for thumbs at the same second.
    for (const lines of [2, 3, 5]) {
      const [on, late] = [restSpoken(lines), restSpoken(lines, true)];
      expect(late).toHaveLength(on.length);
      expect(late[lines]).toBeCloseTo(on[lines], 9);
      for (let i = 1; i <= lines; i++) expect(late[i] - late[i - 1]).toBeGreaterThan(1);
    }
  });
});

describe("what comes, on the page", () => {
  const cells = (near: Near) => ({ near: new Cell<Near>(near), cat: new Cell<"asleep" | "awake" | "none">("asleep") });
  const hold = () => () => undefined;
  const page = (p: E.Plan, near: Near, layer: "low" | "high" = "low") => renderToStaticMarkup(createElement(Things, { plan: p, place: 0, cells: cells(near), hold, layer }));

  it("takes no notice of what lay around in the stretch before, which had more in it", () => {
    const [before, now] = [plan({ things: things([...Array(22).keys()].map((i) => [i, "low", "puddle"])) }), plan()];
    expect(page(before, { plan: before, all: [{ k: 21, plain: true, open: true }] })).toContain("<svg");
    expect(page(now, { plan: before, all: [{ k: 21, plain: true, open: true }] })).toBe("");
  });

  it("says what to do about a thing only for as long as there is something to do", () => {
    const p = E.planStretch(1, 3, "left", seededRng(4));
    const k = p.things.findIndex((x) => E.meets(p, x, 0));
    expect(page(p, { plan: p, all: [{ k, plain: true, open: true }] })).toContain("Tap");
    expect(page(p, { plan: p, all: [{ k, plain: true, open: false }] })).not.toContain("Tap");
  });
});

describe("a thumb and the glass", () => {
  it("shows half a hop in the very picture in which it comes down, and all of it two pictures later", () => {
    expect(actOf([{ down: 4, up: null }], 3.999)).toEqual({ hop: 0, flat: 0 });
    expect(actOf([{ down: 4, up: null }], 4).hop).toBeCloseTo(0.5, 9);
    expect(actOf([{ down: 4, up: null }], 4 + 2 / 60).hop).toBe(1);
  });

  it("is in the air for as long as a tap counts, and flat from the moment at which that counts", () => {
    for (const s of [0.05, 0.15, 0.25, E.HANG]) expect(actOf([tap(4)], 4 + s).hop, `${s}`).toBe(1);
    expect(actOf([tap(4)], 4.6)).toEqual({ hop: 0, flat: 0 });
    expect(actOf([hold(4, 6)], 4 + E.FLOP).flat).toBe(1);
    expect(actOf([hold(4, 6)], 5.9)).toEqual({ hop: 0, flat: 1 });
    expect(actOf([hold(4, 6)], 6.3).flat).toBe(0);
  });

  it("doesn't come down on something that it has cleared", () => {
    expect(actOf([tap(4)], 4.45, 4.45).hop).toBe(1);
    expect(actOf([tap(4)], 4.45).hop).toBeLessThan(1);
  });

  it("has everything exactly at his legs at the second that counts, on every phone", () => {
    for (const n of SIZES) {
      const p = plan({ n, end: 0 });
      for (const thing of p.things)
        for (let place = 0; place < n; place++) {
          const at = E.momentOf(p, thing, place);
          expect(across(p, thing, place, at)).toBeCloseTo(E.LEGS_AT, 9);
          // It leaves one phone where it comes onto the next.
          if (place) expect(across(p, thing, place, at - 1) + 1).toBeCloseTo(across(p, thing, place - 1, at - 1), 9);
        }
    }
  });

  it("stops at his paws for as long as a late thumb helps, and passes at once under a hop", () => {
    const p = plan();
    const x = (t: number, cleared: number | null) => stopped(p, p.things[0], 0, t, cleared);
    // Nobody has done anything: it waits there, and never goes back.
    const waits = [4.05, 4.1, 4.2].map((t) => x(t, null));
    expect(new Set(waits).size).toBe(1);
    expect(Math.abs(waits[0] - E.LEGS_AT)).toBeLessThan(0.05);
    // In time: it never stops. Late: it catches up from there.
    expect(x(4.2, 3.9)).toBe(across(p, p.things[0], 0, 4.2));
    expect(x(4.15, 4.15)).toBe(waits[0]);
    expect(x(4.4, 4.15)).toBeCloseTo(across(p, p.things[0], 0, 4.4), 9);
    for (const cleared of [null, 3.8, 4.1, 4.24]) {
      let last = -1;
      for (let t = 2.6; t < 5.4; t += 0.01) {
        expect(x(t, cleared), `${cleared} at ${t}`).toBeGreaterThanOrEqual(last);
        last = x(t, cleared);
      }
    }
  });
});

describe("balance", () => {
  type Habit = (stretch: number, i: number) => Person["habit"];
  /** One game without the hub, which is a lot faster. `habit`: what somebody does in a stretch instead of playing. */
  function play(row: Person[], rng: Rng, habit: Habit = () => undefined): { won: boolean; eaten: number; left: number } {
    const legs = IDS.slice(0, row.length);
    let bag = E.bagFor(row.length);
    let eaten = 0;
    for (let stretch = 1; stretch <= E.STRETCHES; stretch++) {
      const p = E.planStretch(stretch, row.length, "left", rng);
      const people = row.map((who, i) => ({ ...who, habit: habit(stretch, i) ?? who.habit }));
      const before = bag;
      bag = Math.max(1, bag - E.SLEEPER * people.filter((x) => x.habit === "nothing").length);
      const fees = before - bag;
      const done = Object.fromEntries(people.map((who, i) => [legs[i], { ...E.newsFrom(p, i, thumbs(p, i, who, bag, rng), p.end, { awake: who.habit !== "nothing" }, null)! }]));
      const t = E.tally(p, legs, done, bag, p.end);
      eaten += t.events.filter((e) => e.type === "eat").length;
      bag = t.bag;
      if (t.empty) return { won: false, eaten, left: 0 };
      if (stretch < E.STRETCHES) bag = Math.max(bag, E.refillFor(row.length, E.costOf(p, legs, t.events, fees)));
    }
    return { won: true, eaten, left: bag };
  }
  const rate = (people: number, make: (rng: Rng, i: number) => Person, games = 160, habit?: Habit) => {
    const rng = seededRng(people * 11);
    const all = Array.from({ length: games }, () => play(Array.from({ length: people }, (_, i) => make(rng, i)), rng, habit));
    const won = all.filter((x) => x.won);
    return { won: won.length / games, eaten: all.reduce((n, x) => n + x.eaten, 0) / games, close: won.filter((x) => x.left <= 6).length / Math.max(1, won.length) };
  };
  /** Every other row has somebody in it who is looking at the waiter. */
  const normal = (rng: Rng, i: number) => (i === 0 && rng() < 0.5 ? dreamer(rng) : anybody(rng));
  /** Has never played a game on a phone. */
  const novice = (rng: Rng): Person => ({ ...anybody(rng), scatter: 0.08 + 0.05 * rng(), dreamy: 0.06 + 0.05 * rng(), stands: 0.5, looks: rng() < 0.6 });

  it("lets an ordinary row come home about six times in ten, narrowly, and a good one nearly always", () => {
    for (const people of [2, 4, 8]) {
      const { won, close } = rate(people, normal, 300);
      expect(won, `${people} people`).toBeGreaterThan(0.54);
      expect(won, `${people} people`).toBeLessThan(0.76);
      expect(close, `${people} people`).toBeGreaterThan(0.45);
      expect(rate(people, good).won).toBeGreaterThan(0.89);
    }
  });

  it("is no cliff: a row that has never played gets home about every second time, with two and with eight, and a careless one seldom", () => {
    for (const people of [2, 4, 8]) {
      expect(rate(people, novice, 300).won, `${people} people`).toBeGreaterThan(0.4);
      expect(rate(people, novice, 300).won, `${people} people`).toBeLessThan(0.65);
      expect(rate(people, careless, 300).won, `${people} people`).toBeLessThan(0.42);
    }
  });

  it("doesn't pay for drumming, for tapping in time, for lying flat or for tapping at everything", () => {
    for (const people of [2, 6]) {
      for (const h of ["mash", "beat", "flat"] as const) expect(rate(people, normal, 40, () => h).won, `${h} with ${people}`).toBeLessThan(0.15);
      expect(rate(people, normal, 200, () => "hop-only").won).toBeLessThan(rate(people, normal, 200).won - 0.12);
    }
  });

  it("is a joke and no disaster if one pair of legs is asleep, and never better than somebody who tries", () => {
    for (const people of [2, 4, 8]) {
      const all = rate(people, normal, 300).won;
      for (const h of ["nothing", "idle"] as const) {
        const one = rate(people, normal, 300, (_, i) => (i === 1 ? h : undefined)).won;
        expect(one, `${h} with ${people}`).toBeLessThan(all);
        expect(one, `${h} with ${people}`).toBeGreaterThan(0.33);
      }
    }
    // Nobody but one plays, or nobody does before it counts.
    expect(rate(4, normal, 100, (_, i) => (i ? "nothing" : undefined)).won).toBeLessThan(0.4);
    for (const people of [3, 8]) expect(rate(people, normal, 100, (stretch) => (stretch < 3 ? "idle" : undefined)).won).toBeLessThan(0.45);
  });

  it("makes a sausage worth shouting about: a row that agrees who trips does better than one that always hops", () => {
    const always = (stands: number) => (rng: Rng, i: number) => ({ ...normal(rng, i), stands });
    for (const people of [2, 4, 8]) {
      const [stand, hop] = [rate(people, always(1), 300), rate(people, always(0), 300)];
      expect(stand.won, `${people} people`).toBeGreaterThan(hop.won);
      expect(stand.eaten).toBeGreaterThan(hop.eaten + 0.8);
    }
  });
});
