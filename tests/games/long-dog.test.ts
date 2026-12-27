import { describe, expect, it } from "vitest";
import { seededRng, type Rng } from "@/game/rng";
import { anybody, careless, dreamer, good, thumbs, type Person } from "@/games/long-dog/bot";
import * as E from "@/games/long-dog/engine";
import meta from "@/games/long-dog/meta";
import rules, { type Move, type State, type View } from "@/games/long-dog/rules";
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
    const p = E.planStretch(1, 4, seededRng(3));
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

  it("is worth two treats in his mouth, and standing still for it costs one", () => {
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
    expect(E.tally(p, legs, heard({}), 10, 7.5).bag).toBe(12);
  });
});

describe("the bag", () => {
  const p = plan({ stretch: 3 });
  const legs = ["p1", "p2", "p3"];
  const heard = (more: Record<string, number[]>) => Object.fromEntries(legs.map((id) => [id, { until: 99, trips: more[id] ?? [], drops: [], touched: true }]));

  it("loses a treat for every trip, and more for the cat", () => {
    expect(E.tally(p, legs, heard({ p1: [0], p3: [0, 1] }), 20, 99).bag).toBe(17);
    expect(E.tally(p, legs, heard({ p3: [2] }), 20, 99).bag).toBe(20 - E.CATS[2]);
    expect([...E.CATS]).toEqual([...E.CATS].sort((a, b) => a - b));
  });

  it("pays for the cat only once: when she is awake, she is gone", () => {
    const t = E.tally(p, legs, heard({ p2: [2], p3: [2] }), 20, 99);
    expect(t.bag).toBe(20 - E.CATS[2]);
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

  it("never gets empty in the first stretch", () => {
    const first = plan({ stretch: 1 });
    const t = E.tally(first, legs, heard({ p1: [0, 1, 2], p2: [0, 1], p3: [0, 1] }), 3, 99);
    expect(t.empty).toBeNull();
    expect(t.bag).toBe(1);
  });

  it("counts the way in yards, all three hundred of them", () => {
    expect(E.yardsAt({ stretch: 1, end: 30 }, E.GO)).toBe(0);
    expect(E.yardsAt({ stretch: 3, end: 30 }, 30)).toBe(E.YARDS);
    expect(E.yardsAt({ stretch: 2, end: 30 }, 30)).toBe(200);
  });
});

describe("what is in his way", () => {
  const all = [1, ...SIZES].flatMap((n) => [1, 2, 3].flatMap((stretch) => Array.from({ length: 40 }, (_, seed) => E.planStretch(stretch, n, seededRng(seed * 97 + n * 7 + stretch)))));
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
      expect(E.catAt(p, p.end - E.WINDOW)).toBeCloseTo(p.n - 1, 2);
    }
  });

  it("starts with a hop for everybody, and shows everybody both kinds before the first cat", () => {
    for (const p of all.filter((x) => x.stretch === 1))
      for (let place = 0; place < p.n; place++) {
        const kinds = mine(p, place).map((t) => t.kind);
        expect(kinds[0]).toBe("low");
        const lessons = Object.values(E.lessons(p, place));
        expect(lessons).toContain("tap");
        expect(lessons).toContain("hold");
      }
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

  it("turns the dog round for the second stretch, so that whoever was last is first", () => {
    expect(E.legsFrom(["a", "b", "c"], E.dirOf(1))).toEqual(["a", "b", "c"]);
    expect(E.legsFrom(["a", "b", "c"], E.dirOf(2))).toEqual(["c", "b", "a"]);
    expect(E.legsFrom(["a", "b", "c"], E.dirOf(3))).toEqual(["a", "b", "c"]);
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
    expect(view(t).end).toMatchObject({ how: "home", trips: 0, cats: 0, treats: E.bagFor(4), yards: E.YARDS });
    t.pass();
    expect(t.table.results).toMatchObject({ together: "won", headline: `Home, with ${E.bagFor(4)} treats left. No sausage, and he knows it.` });
    expect(t.table.results!.places.map((x) => x.place)).toEqual([1, 1, 1, 1]);
  });

  it("lets him sit down where he is when the bag is empty, and everybody loses", () => {
    const t = table(2);
    walk(t);
    until(t, view(t).plan!.end);
    IDS.slice(0, 2).forEach((id, i) => t.move(id, legsNews(view(t).plan!, i, perfect(view(t).plan!, i))));
    walk(t);
    const p = view(t).plan!;
    // The second stretch goes the other way: p2 has the head now. Neither lifts a paw in time, but both keep trying.
    expect(view(t).legs).toEqual(["p2", "p1"]);
    const clumsy = (place: number) => p.things.filter((x) => E.meets(p, x, place)).map((x) => tap(E.momentOf(p, x, place) + 0.4));
    until(t, 20);
    t.move("p1", legsNews(p, 1, clumsy(1), 20));
    if (state(t).phase === "walk") t.move("p2", legsNews(p, 0, clumsy(0), 20));
    const { end, bag } = view(t);
    expect(end).toMatchObject({ how: "sat", treats: 0 });
    expect(bag).toBe(0);
    expect(end!.yards).toBeGreaterThan(100);
    expect(end!.yards).toBeLessThan(200);
    expect(end!.last).not.toBeNull();
    t.pass();
    expect(t.table.results!.together).toBe("lost");
    expect(t.table.results!.headline).toBe(`He sat down ${300 - end!.yards} yards from home.`);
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
    expect(view(t)).toMatchObject({ phase: "rest", stretch: 2, tale: { woke: "p3", left: E.bagFor(3) - E.CATS[0] } });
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

  it("lets him sit down one yard from his door if dozing legs take the last treats", () => {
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
    expect(end).toMatchObject({ how: "sat", yards: E.YARDS, last: null });
    expect(told.satLine(end!)).toBe("Too many of his legs had dozed off.");
    t.pass();
    expect(t.table.results!.headline).toBe("He sat down 1 yard from home.");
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

  it("fills the bag up again to half between two stretches, and never takes anything out", () => {
    const t = table(4);
    walk(t);
    const p = view(t).plan!;
    until(t, p.end + 0.2);
    state(t).bag = 5;
    IDS.slice(0, 4).forEach((id, i) => t.move(id, legsNews(p, i, perfect(p, i))));
    expect(view(t).tale).toMatchObject({ before: 5, left: 5, after: E.refillFor(4) });
    expect(view(t).bag).toBe(E.refillFor(4));
    expect(told.refillLine(view(t).tale!)).toBe(`The bartender felt bad for him and put ${E.refillFor(4) - 5} treats in the bag.`);
  });

  it("puts twice as much in the bag of a patient dog", () => {
    expect(view(table(4, 1, { patient: true })).bag).toBe(2 * E.bagFor(4));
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
    expect(view(t)).toMatchObject({ phase: "rest", bag: E.bagFor(3), legs: ["p3", "p1"] });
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
    expect(view(t, "p9").mine!.place).toBe(0);
    const { bag } = view(t);
    walk(t);
    expect(view(t).plan!.n).toBe(3);
    expect(view(t).bag).toBeGreaterThan(bag);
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
          if (/^(All|Both)/.test(trips)) expect(who.size).toBe(1);
          if (/not one of them/.test(trips)) expect(tale.legs.filter((id) => !who.has(id) && id !== tale.woke).map(n)).toEqual([trips.match(/was (\w+)'s/)![1]]);
          if (/^Not one/.test(trips)) expect([who.size, tale.woke]).toEqual([0, null]);
          // The cat has her own sentence, and the other trips come on top of it.
          if (tale.woke) expect(trips).toMatch(/more trip|other trips|^It was the only trip/);
          expect(trips).toMatch(tale.trips.length > 2 ? new RegExp(`\\b${tale.trips.length}\\b`) : tale.trips.length === 0 ? /only trip|^Not one/ : /^(One|Both|2)/);
          const sausage = told.sausageLine(tale, n);
          expect(sausage === null).toBe(tale.sausages.length === 0);
          if (sausage && /he could have/.test(sausage)) expect(tale.sausages.some((x) => x.by === null && x.paid.length > 0)).toBe(true);
          if (sausage && /hopped/.test(sausage)) expect(tale.sausages.some((x) => x.by !== null)).toBe(true);
          for (const line of told.restLines(tale, n)) seen.add(line.replace(/\d+/g, "#"));
        }
        const { headline } = t.table.results as Results;
        expect(headline.startsWith("Home")).toBe(s.end!.how === "home");
        expect(`${headline} ${told.satLine(s.end!)}`).not.toMatch(/\b1 (treats|yards|sausages)|undefined|null|NaN/);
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
    expect(told.placeLine(row, "p9", n)).toBe("Watch. You get your legs at the next stop.");
    expect([[], ["p2"], ["p2", "p3"], row].map((who) => told.stillLine(who, n))).toEqual([null, "Bo isn't ready yet.", "Bo and Cy aren't ready yet.", "Three of us aren't ready yet."]);
    expect(told.sausageCall(["p1"], "p1", n)).toBe("A sausage, worth 2. It costs you a trip.");
    expect(told.sausageCall(["p2", "p1"], "p1", n)).toBe("A sausage, worth 2. It costs you and Bo a trip each.");
    expect(told.sausageCall(["p2", "p1"], null, n)).toBe("A sausage, worth 2. It costs Bo and Ana a trip each.");
    expect(told.sausageCall(row, "p1", n)).toBe("A sausage, worth 2. It costs you and two others a trip each.");
    expect(told.sausageCall(row, "p4", n)).toBe("A sausage, worth 2. It costs three people a trip each.");
    expect([1, 2, 3].map(told.catCall)).toEqual(["The cat. Waking her costs 2.", "The cat. Waking her costs 3.", "The cat. Waking her costs 5."]);
    expect([told.lookLine("p2", n), told.lookLine(null, n)]).toEqual(["Look at Bo.", "She's still asleep."]);
  });

  it("have room for the longest names on three lines of a phone", () => {
    const long = ["Grandma Jo", "Christopher", "Aunt Theresa", "Grandpa Bill"];
    const n = (id: string) => long[Number(id)];
    const tale = { stretch: 2, legs: ["0", "1", "2", "3"], sleepers: [], dozed: ["0", "1"], dozedFee: 8, fee: 0, before: 9, woke: "2", trips: [0, 1, 3, 3, 1].map((who) => ({ who: String(who), what: "newspaper" as const })), sausages: [{ by: "3", paid: ["1", "2"] }], left: 3, after: 11 };
    // 343 points at 20 points a letter are 17 ems a line.
    for (const line of [...told.restLines(tale, n), told.sleepLine(["1", "2"], 8, n)!, told.layLine(["1", "0", "2"], "0", n), told.placeLine(["2", "0"], "0", n), told.sausageCall(["1", "2"], "0", n), told.stillLine(["1", "2"], n)!, ...told.PLACES.map((x) => x.rule)]) expect(ems(line), line).toBeLessThan(17 * 3);
  });
});

describe("balance", () => {
  /** One game without the hub, which is a lot faster. */
  function play(row: Person[], rng: Rng): { won: boolean; eaten: number } {
    let bag = E.bagFor(row.length);
    let eaten = 0;
    for (let stretch = 1; stretch <= E.STRETCHES; stretch++) {
      const p = E.planStretch(stretch, row.length, rng);
      const legs = E.legsFrom(IDS.slice(0, row.length), p.dir);
      if (stretch > 1) bag = Math.max(bag, E.refillFor(row.length));
      const people = legs.map((id) => row[IDS.indexOf(id)]);
      bag = Math.max(1, bag - E.SLEEPER * people.filter((x) => x.habit === "nothing").length);
      const done = Object.fromEntries(people.map((who, i) => [legs[i], { ...E.newsFrom(p, i, thumbs(p, i, who, bag, rng), p.end, { awake: who.habit !== "nothing" }, null)! }]));
      const t = E.tally(p, legs, done, bag, p.end);
      eaten += t.events.filter((e) => e.type === "eat").length;
      bag = t.bag;
      if (t.empty) return { won: false, eaten };
    }
    return { won: true, eaten };
  }
  const rate = (people: number, make: (rng: Rng, i: number) => Person, games = 120) => {
    const rng = seededRng(people * 11);
    const all = Array.from({ length: games }, () => play(Array.from({ length: people }, (_, i) => make(rng, i)), rng));
    return { won: all.filter((x) => x.won).length / games, eaten: all.reduce((n, x) => n + x.eaten, 0) / games };
  };
  const habit = (h: Partial<Person>) => (rng: Rng) => ({ ...anybody(rng), ...h });

  it("lets a normal row win more often than not, a good one nearly always and a careless one seldom, with two and with eight", () => {
    for (const people of [2, 4, 8]) {
      // Every other row has somebody in it who is looking at the waiter.
      const normal = rate(people, (rng, i) => (i === 0 && rng() < 0.5 ? dreamer(rng) : anybody(rng)), 240).won;
      expect(normal, `${people} people`).toBeGreaterThan(0.5);
      expect(normal, `${people} people`).toBeLessThan(0.78);
      expect(rate(people, good).won).toBeGreaterThan(0.93);
      expect(rate(people, careless).won).toBeLessThan(0.15);
    }
  });

  it("doesn't pay for drumming, for tapping in time, for lying flat or for tapping at everything", () => {
    for (const h of ["mash", "beat", "flat", "hop-only"] as const) for (const people of [2, 6]) expect(rate(people, habit({ habit: h }), 40).won, `${h} with ${people}`).toBeLessThan(0.25);
  });

  it("costs a row more to have somebody who doesn't play than somebody who tries, whether they said ready or not", () => {
    for (const people of [2, 8])
      for (const h of ["nothing", "idle"] as const) {
        const [one, none] = [rate(people, (rng, i) => (i ? anybody(rng) : habit({ habit: h })(rng)), 200).won, rate(people, anybody, 200).won];
        expect(one, `${h} with ${people}`).toBeLessThan(none);
        expect(one, `${h} with ${people}`).toBeGreaterThan(0.35);
      }
    // One plays and everybody else has only said ready.
    expect(rate(4, (rng, i) => (i ? habit({ habit: "idle" })(rng) : anybody(rng)), 100).won).toBeLessThan(0.2);
  });

  it("makes the sausage a matter of taste: with it or without it, he gets home about as often", () => {
    for (const people of [2, 4, 8]) {
      const [stand, hop] = [rate(people, habit({ stands: 1 }), 240), rate(people, habit({ stands: 0 }), 240)];
      expect(Math.abs(stand.won - hop.won), `${people} people`).toBeLessThan(0.17);
      expect(stand.eaten).toBeGreaterThan(hop.eaten + 0.8);
    }
  });
});
