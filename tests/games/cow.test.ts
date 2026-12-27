/** Who Brought the Cow?: scoring, the awkward moments, the words, the content, and whether it is a fair fight. */

import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ems } from "@/hub/kit/text";
import { pocketMeta } from "@/hub/facts";
import { carryOnAt } from "@/hub/table";
import { pickOne, seededRng, shuffle, type Rng } from "@/game/rng";
import type { PlayerId, Seat, Table } from "@/hub/contract";
import { CROSSINGS, FULL, GENEROSITY, LAST_TIMES, LUGGAGE_CROSSING, luggageLimit, MOST_LUGGAGE, POCKET, pocketTimes, roundest, SALVAGE, showTimes, thingsLimit, trip, WOBBLE, type Carrier } from "@/games/cow/engine";
import * as lines from "@/games/cow/lines";
import meta from "@/games/cow/meta";
import { BIG, OCCUPIED, pile, PILES, PLAIN, STRING } from "@/games/cow/piles";
import { mostOf, question, QUESTIONS, sureAbove } from "@/games/cow/questions";
import * as reel from "@/games/cow/reel";
import rules, { type State, type View } from "@/games/cow/rules";
import { direct, homes, lifts, linesOf, nameType, noteType, PAN, RIGHT, wetCows } from "@/games/cow/stage";
import { kin, PASSENGERS, thing, THINGS } from "@/games/cow/things";
import { TestTable, type AnyRules } from "../hub/harness";

const carrier = (id: string, what: string): Carrier => ({ id, what, weight: thing(what).pounds });

const table = (people: number, opts: { seed?: number; luggage?: boolean; pocket?: boolean } = {}) =>
  new TestTable(meta, rules as AnyRules, { people, bots: 0, seed: opts.seed ?? 1, options: { luggage: opts.luggage ?? true }, pocket: opts.pocket });
const state = (t: TestTable) => t.table.state as State;
const view = (t: TestTable, me: PlayerId | null = null) => t.view(me).view as View;
/** Lets the clock run until the phase (and, if given, the crossing) comes up. */
const until = (t: TestTable, phase: State["phase"], crossing?: number) => {
  for (let i = 0; i < 200 && (state(t).phase !== phase || (crossing !== undefined && state(t).crossing !== crossing)); i++) if (!t.pass()) break;
  expect(state(t).phase).toBe(phase);
  if (crossing !== undefined) expect(state(t).crossing).toBe(crossing);
};
/** From the lightest (0) to the heaviest (4) thing in the pile. */
const nth = (t: TestTable, n: number) => pile(state(t).plan[state(t).crossing - 1]).things[n];
const left = (t: TestTable) => (t.table.clock!.at - t.now) / 1000;
const NAMES: Record<string, string> = { p1: "Mom", p2: "Dad", p3: "Ella", p4: "Grandma" };
const who = (id: string) => NAMES[id] ?? id;

describe("the bridge", () => {
  it("pays everybody the share of the limit their thing took up", () => {
    const t = trip([carrier("dad", "grand-piano"), carrier("gran", "goose"), carrier("ella", "soda-machine")], 2200);
    expect(t.walk.map((w) => w.id)).toEqual(["gran", "ella", "dad"]);
    expect(t.walk.map((w) => w.load)).toEqual([11, 711, 1701]);
    expect(t).toMatchObject({ over: null, snapped: false, blamed: [], saved: null, tied: [], points: { gran: 1, ella: 32, dad: 45 } });
  });

  it("holds exactly at the limit and snaps a pound above it", () => {
    const two = [carrier("a", "grand-piano"), carrier("b", "grand-piano")];
    expect(trip(two, 1980).snapped).toBe(false);
    expect(trip(two, 1979).snapped).toBe(true);
  });

  it("saves only the lightest when it snaps, and blames whoever has the heaviest", () => {
    const t = trip([carrier("gran", "goose"), carrier("ella", "soda-machine"), carrier("mom", "soda-machine"), carrier("dad", "grand-piano")], 2200);
    expect(t).toMatchObject({ over: 3, snapped: true, blamed: ["dad"], saved: "gran", tied: [], points: { gran: SALVAGE, ella: 0, mom: 0, dad: 0 } });
    // Also when it was too much before the last one: nobody knows that until everybody is on.
    expect(trip([carrier("gran", "goose"), carrier("ella", "soda-machine"), carrier("dad", "cow"), carrier("mom", "cow")], 600)).toMatchObject({ over: 1, blamed: ["dad", "mom"] });
  });

  it("saves nobody when two people have the lightest thing", () => {
    const t = trip([carrier("gran", "goose"), carrier("mom", "goose"), carrier("dad", "grand-piano")], 1000);
    expect(t).toMatchObject({ snapped: true, saved: null, tied: ["gran", "mom"], points: { gran: 0, mom: 0, dad: 0 } });
  });

  it("weighs whatever was on it already, but never saves it", () => {
    const t = trip([carrier("gran", "cow"), carrier("dad", "cow")], 3500, 1000);
    expect(t.walk.map((w) => w.load)).toEqual([2500, 4000]);
    expect(t).toMatchObject({ snapped: true, saved: null });
    expect(trip([carrier("gran", "cat"), carrier("dad", "cow")], 2500, 1000)).toMatchObject({ over: 1, saved: "gran" });
  });

  it("counts three times on the last crossing, for everybody", () => {
    expect(trip([carrier("a", "grand-piano")], 2200, 0, LAST_TIMES).points.a).toBe(45 * LAST_TIMES);
    expect(trip([carrier("a", "goose"), carrier("b", "cow")], 1500, 0, LAST_TIMES).points).toEqual({ a: SALVAGE * LAST_TIMES, b: 0 });
  });

  it("is worth at least a point to turn up, even with a balloon dog", () => {
    expect(trip([carrier("a", "balloon-dog")], 50_000).points.a).toBe(1);
  });

  it("stays empty without a fuss", () => {
    expect(trip([], 100)).toMatchObject({ walk: [], snapped: false, blamed: [], points: {} });
  });
});

describe("the show", () => {
  it("has ten people on within 14 seconds, is over in 22, and never runs backwards", () => {
    for (let people = 0; people <= 10; people++)
      for (const passenger of [false, true])
        for (const snapped of [false, true])
          for (const luggage of [false, true])
            for (let behind = 0; behind <= (luggage ? Math.max(0, people - 1) : 5); behind++) {
              if (luggage && passenger) continue;
              const t = showTimes({ people, passenger, snapped: snapped && people > 1, left: behind, luggage });
              const all = [t.already ?? 0, ...t.on, t.climb, t.verdict, t.blame ?? t.verdict, t.pay, ...t.left, t.fact ?? t.pay, t.end];
              if (people) expect(all.slice(0, -2)).toEqual([...all.slice(0, -2)].sort((a, b) => a - b));
              expect(t.end).toBeGreaterThanOrEqual(Math.max(...all));
              expect(t.on.length).toBe(people);
              if (people) expect(t.on[people - 1]).toBeLessThanOrEqual(14);
              if (t.hush !== null) expect(t.hush).toBeGreaterThan(t.on[people - 2]);
              expect(t.end).toBeLessThanOrEqual(22);
            }
  });

  it("holds its breath before the last one, whatever happens next", () => {
    for (const snapped of [false, true]) {
      const { on } = showTimes({ people: 4, passenger: false, snapped, left: 1, luggage: false });
      expect(on[3] - on[2]).toBeGreaterThan(on[2] - on[1] + 1);
    }
  });

  it("leaves time to read why", () => {
    for (const behind of [0, 1, 4]) {
      const t = showTimes({ people: 4, passenger: true, snapped: true, left: behind, luggage: false });
      expect(t.end - t.fact!).toBeGreaterThanOrEqual(3.3);
    }
  });

  it("is over in about five minutes even if nobody hurries", () => {
    for (const people of [4, 10]) {
      const t = table(people);
      const from = t.now;
      for (const p of t.people) if (p.id !== "p1") t.asleep.add(p.id);
      while (!t.over) t.pass();
      expect((t.now - from) / 1000).toBeLessThan(330);
    }
  });
});

describe("a crossing", () => {
  it("still takes a tap that was on its way when the clock ran out", () => {
    const t = table(3);
    const step = t.step;
    t.move("p1", { type: "take", what: nth(t, 0) });
    until(t, "lock");
    expect(t.step).toBe(step);
    t.move("p2", { type: "take", what: nth(t, 1) }, { step });
    t.move("p1", { type: "take", what: nth(t, 2) }, { step });
    until(t, "show");
    expect(state(t).picks).toEqual({ p1: nth(t, 2), p2: nth(t, 1) });
    expect(t.move("p3", { type: "take", what: nth(t, 0) }, { step, quiet: true }).ok).toBe(false);
    expect(t.move("p3", { type: "take", what: nth(t, 0) }, { quiet: true }).ok).toBe(false);
  });

  it("lets nobody's quick thumb cut off the argument", () => {
    const t = table(3);
    t.now += 3000;
    for (const id of ["p1", "p2", "p3"]) t.move(id, { type: "take", what: nth(t, 1) });
    expect(left(t)).toBeCloseTo(12, 1);
    expect(view(t).talked).toBeCloseTo(3, 1);
    // Changing it doesn't start those seconds again.
    t.now += 1000;
    t.move("p1", { type: "take", what: nth(t, 4) });
    expect(left(t)).toBeCloseTo(11, 1);
    until(t, "pick", 2);
    for (const id of ["p1", "p2", "p3"]) t.move(id, { type: "take", what: nth(t, 1) });
    expect(left(t)).toBeCloseTo(12, 1);
  });

  it("gives everybody a few seconds to change their mind when the last one was slow", () => {
    const t = table(2);
    t.move("p1", { type: "take", what: nth(t, 1) });
    t.now += 20_000;
    t.move("p2", { type: "take", what: nth(t, 1) });
    expect(left(t)).toBeCloseTo(4, 1);
  });

  it("never gives anybody more time by being complete", () => {
    const t = table(2);
    t.move("p1", { type: "take", what: nth(t, 1) });
    t.now = t.table.clock!.at - 1500;
    t.move("p2", { type: "take", what: nth(t, 1) });
    expect(left(t)).toBe(1.5);
    expect(view(t).talked).toBe(0);
  });

  it("only takes what is in the pile", () => {
    const t = table(2);
    const other = THINGS.find((x) => !state(t).pile.includes(x.id))!;
    for (const what of [other.id, "g-cow", "p2", "", "__proto__"]) expect(t.move("p1", { type: "take", what }, { quiet: true }).ok, what).toBe(false);
    expect(t.move("p1", { type: "pack", n: 3 }, { quiet: true }).ok).toBe(false);
  });

  it("goes on when the last one everybody waited for goes home", () => {
    const t = table(3);
    t.now += 16_000;
    t.move("p1", { type: "take", what: nth(t, 1) });
    t.move("p2", { type: "take", what: nth(t, 1) });
    t.leave("p3");
    expect(rules.waiting(state(t))).toEqual([]);
    expect(left(t)).toBeLessThanOrEqual(4);
    until(t, "show");
    expect(Object.keys(state(t).trip!.points)).toEqual(["p1", "p2"]);
    until(t, "pick", 2);
    expect(rules.waiting(state(t))).toEqual(["p1", "p2"]);
    // The next sign is painted for two.
    expect(state(t).limit).toBeLessThan(thing(nth(t, 4)).pounds * 1.8);
    t.play();
  });

  it("lets somebody cross who picked and then left", () => {
    const t = table(3);
    t.move("p3", { type: "take", what: nth(t, 0) });
    t.leave("p3");
    until(t, "show");
    expect(state(t).trip!.walk.map((w) => w.id)).toEqual(["p3"]);
    t.play();
  });

  it("gives a silent phone exactly nothing, and the show goes on", () => {
    const t = table(4);
    while (!t.over) {
      const s = state(t);
      if (s.phase === "pick" && !s.picks.p1) t.move("p1", { type: "take", what: s.pile[0] });
      else t.pass();
    }
    expect(state(t).scores).toMatchObject({ p2: 0, p3: 0, p4: 0 });
    expect(state(t).scores.p1).toBeGreaterThan(0);
    expect(t.table.results!.places[0]).toMatchObject({ id: "p1", place: 1 });
  });

  it("pays when the show is over and not before", () => {
    const t = table(2);
    for (const id of ["p1", "p2"]) t.move(id, { type: "take", what: nth(t, 1) });
    until(t, "show");
    const won = state(t).trip!.points;
    expect(state(t).scores).toEqual({ p1: 0, p2: 0 });
    until(t, "pick", 2);
    expect(state(t).scores).toEqual(won);
  });

  it("shows what was left behind, and explains the thing people argued about", () => {
    const t = table(4);
    t.move("p1", { type: "take", what: "goose" });
    t.move("p2", { type: "take", what: "bathtub" });
    until(t, "show");
    const { show } = view(t);
    expect(show!.left).toEqual(["soda-machine", "grand-piano", "cow"]);
    expect(show!.times.left.length).toBe(3);
    // Nobody carried the cow. She is what everybody wants to know about.
    expect(show!.fact).toMatchObject({ name: "a cow", weight: 1500 });
  });
});

describe("the evening", () => {
  it("puts somebody on the bridge on crossings 3 and 5 only, and is heaviest at the end", () => {
    for (let seed = 1; seed <= 60; seed++) {
      const { plan } = state(table(4, { seed }));
      expect(plan.map((id) => !!pile(id).passenger)).toEqual([false, false, true, false, true, false]);
      expect(BIG.map((l) => l.id)).toContain(plan[5]);
      // Nothing twice in one evening, and that goes for carrying a polar bear after meeting one.
      const things = plan.flatMap((id) => [...pile(id).things, pile(id).passenger ?? id]).map(kin);
      expect(new Set(things).size, `${plan}`).toBe(things.length);
    }
  });

  it("opens the first game ever with the goose, the bathtub, the soda machine, the piano and the cow", () => {
    for (let seed = 1; seed <= 5; seed++) expect(new Set(state(table(4, { seed })).pile)).toEqual(new Set(["goose", "bathtub", "soda-machine", "grand-piano", "cow"]));
  });

  const seats: Seat[] = ["p1", "p2", "p3", "p4"].map((id, i) => ({ id, name: id, avatar: i, bot: false, connected: true, gone: false }));
  /** One family's evenings, with everything they have seen before. */
  const evenings = (games: number, seed: number) => {
    const seen: Record<string, number> = {};
    const met: string[] = [];
    const plans: string[][] = [];
    for (let game = 1; game <= games; game++) {
      const base = { rng: seededRng(seed * 100 + game), seats, options: { luggage: true }, gameNo: game, now: game * 1000, seen: { ...seen }, clock: null, timer: () => {} };
      const t: Table = { ...base, markSeen: (ids) => ids.forEach((id) => { seen[id] = game; met.push(id); }) };
      let s = rules.start(t);
      plans.push(s.plan);
      while (!rules.results(s, seats)) {
        if (s.phase === "pack") s.bags = { p1: 1, p2: 5, p3: 9, p4: 20 };
        s = rules.timeout(s, t);
      }
    }
    return { met, plans };
  };

  it("has exactly one cow in every game, and not always in the same place", () => {
    const at = [0, 0, 0, 0, 0, 0];
    for (let seed = 1; seed <= 12; seed++)
      for (const plan of evenings(10, seed).plans) {
        const cows = plan.map((id) => [...pile(id).things, pile(id).passenger ?? ""].map(kin).includes("cow"));
        expect(cows.filter(Boolean).length, `${plan}`).toBe(1);
        at[cows.indexOf(true)]++;
      }
    expect(at[0]).toBeGreaterThan(at[2] + at[4]);
    expect(at[2] + at[4]).toBeGreaterThan(10);
    expect(at[3], "crossing 4 is for luggage").toBe(0);
  });

  it("doesn't show a family the same pile or question twice in eight evenings", () => {
    for (let seed = 1; seed <= 40; seed++) {
      const { met } = evenings(8, seed);
      for (const set of [[...PLAIN], [...STRING], [...BIG], [...OCCUPIED], [...QUESTIONS]]) {
        const ids = met.filter((m) => set.some((x) => x.id === m));
        expect(ids.length).toBeGreaterThanOrEqual(8);
        expect(new Set(ids).size, `${ids}`).toBe(ids.length);
      }
    }
  });

  it("has all four kinds of bridge in the first four crossings", () => {
    for (let seed = 1; seed <= 20; seed++) {
      const { generosity } = state(table(4, { seed }));
      expect(generosity.length).toBe(CROSSINGS);
      const kinds = generosity.map((g) => GENEROSITY.findIndex((x) => Math.abs(g / x - 1) <= WOBBLE + 1e-9));
      expect([...kinds.slice(0, 4)].sort()).toEqual([0, 1, 2, 3]);
      expect(kinds[4]).not.toBe(kinds[5]);
    }
  });
});

describe("the gossip", () => {
  /** Plays crossing after crossing, p1 to p4 always the same rank. */
  const habits = (ranks: number[], seed = 1) => {
    const t = table(4, { seed, luggage: false });
    const said: Record<number, View["gossip"]> = {};
    while (!t.over) {
      const s = state(t);
      if (s.phase === "pick" && !Object.keys(s.picks).length) {
        said[s.crossing] = view(t).gossip;
        expect(view(t, "p1").gossip).toBeUndefined();
        ranks.forEach((r, i) => t.move(`p${i + 1}`, { type: "take", what: nth(t, r) }));
      }
      t.pass();
    }
    return said;
  };

  it("tells on whoever keeps doing the same thing, on crossings 3, 5 and 6", () => {
    const said = habits([1, 4, 2, 2]);
    expect(Object.keys(said).filter((k) => said[Number(k)])).toEqual(["3", "5", "6"]);
    expect(said[3]).toEqual({ who: "p2", habit: "heaviest", times: 2 });
    expect(said[5]).toMatchObject({ times: 4 });
  });

  it("doesn't tell the same thing twice", () => {
    const said = Object.values(habits([0, 4, 2, 2])).filter((g) => g !== undefined);
    const words = said.map((g) => lines.gossip({ gossip: g } as View, who));
    expect(new Set(words).size).toBe(words.length);
  });

  it("only speaks of people who did it alone", () => {
    expect(Object.values(habits([4, 4, 0, 0])).filter(Boolean)).toEqual([]);
  });
});

describe("secrets", () => {
  it("sends no weight to anybody before people are on the bridge", () => {
    for (let seed = 1; seed <= 6; seed++) {
      const t = table(4, { seed });
      while (!t.over) {
        const s = state(t);
        if (s.phase === "pack") for (const [i, id] of ["p1", "p2", "p3", "p4"].entries()) if (s.bags[id] === undefined) t.move(id, { type: "pack", n: 5 + 4 * i, sure: true });
        if (s.phase === "pick" && !Object.keys(s.picks).length) for (const id of ["p1", "p2", "p3", "p4"]) t.move(id, { type: "take", what: pickOne(view(t, id).pile, t.rng).id });
        if (s.phase !== "show" && s.phase !== "over")
          for (const me of [null, "p1"]) {
            const v = view(t, me);
            expect(v.show).toBeUndefined();
            for (const x of v.pile) expect(Object.keys(x).filter((k) => !["id", "name", "look", "owner"].includes(k))).toEqual([]);
            if (v.passenger) expect(Object.keys(v.passenger).sort()).toEqual(["id", "look", "many", "name"]);
            // How generous the bridge is stays between the bridge and the server.
            expect(JSON.stringify(v)).not.toMatch(/generosity|plan|bags|picks|told/);
            if (me) expect(v.versus).toBeUndefined();
            // Nobody else's number, in any shape.
            if (s.crossing === LUGGAGE_CROSSING) {
              const { limit, scores, question: q, in: _in, talked, crossing, crossings, ...rest } = v;
              expect([limit, scores, q, _in, talked, crossing, crossings].length).toBe(7);
              for (const n of [5, 9, 13, 17]) if (!(me === "p1" && n === 5)) expect(JSON.stringify(rest)).not.toMatch(new RegExp(`:${n}\\b`));
            }
          }
        t.pass();
      }
    }
  });

  it("doesn't line the pile up by weight", () => {
    const sorted = Array.from({ length: 40 }, (_, seed) => state(table(4, { seed: seed + 1 }))).filter((s) => s.pile.every((id, i) => id === pile(s.plan[0]).things[i]));
    expect(sorted.length).toBeLessThan(4);
  });

  it("asks about two things without saying which two they are", () => {
    const asked = new Set<string>();
    for (let seed = 1; seed <= 60; seed++) {
      const t = table(4, { seed });
      const v = view(t).versus!;
      const at = v.map((id) => pile(state(t).plan[0]).things.indexOf(id));
      expect(Math.min(...at)).toBeGreaterThan(0);
      asked.add(at.join());
    }
    expect(asked.size).toBe(6);
  });

  it("keeps the content out of the phone's bundle", () => {
    const secret = /import\s+(type\s+)?[^;]*?from\s+"\.\/(things|piles|questions|bot|rules)"/g;
    // Every file of the game that isn't the rules' own business ends up on somebody's phone.
    const own = ["things.ts", "piles.ts", "questions.ts", "bot.ts", "rules.ts", "meta.ts"];
    const screens = readdirSync("src/games/cow").filter((file) => /\.tsx?$/.test(file) && !own.includes(file));
    expect(screens).toEqual(expect.arrayContaining(["client.tsx", "Tv.tsx", "Phone.tsx", "lines.ts", "engine.ts", "Pocket.tsx", "PocketShow.tsx", "reel.ts"]));
    for (const file of screens) {
      const code = readFileSync(`src/games/cow/${file}`, "utf8");
      for (const m of code.matchAll(secret)) expect(m[1], `${file}: ${m[2]} may only be imported as a type`).toBeTruthy();
    }
  });
});

describe("personal luggage", () => {
  const packed = (numbers: (number | null | undefined)[], seed = 1) => {
    const t = table(numbers.length, { seed });
    until(t, "pack", LUGGAGE_CROSSING);
    // A question whose scale goes a long way up, so that these tests can use any number.
    t.table.state = { ...state(t), question: "q-photos" };
    numbers.forEach((n, i) => n !== undefined && t.move(`p${i + 1}`, { type: "pack", n, sure: true }));
    until(t, "pick", LUGGAGE_CROSSING);
    return t;
  };

  it("turns the numbers into suitcases and hangs up a sign that makes sense", () => {
    const t = packed([3, 44, 424, 6636]);
    const v = view(t);
    expect(v.pile.map((x) => x.owner).sort()).toEqual(["p1", "p2", "p3", "p4"]);
    expect(v).toMatchObject({ kind: "luggage", limit: { unit: ["photo", "photos"] } });
    // Dad's fits once, and not twice.
    expect(v.limit!.n).toBeGreaterThanOrEqual(6636 + 3 + 3 + 44);
    expect(v.limit!.n).toBeLessThan(2 * 6636);
    for (const id of ["p2", "p3", "p4"]) t.move(id, { type: "take", what: "p1" });
    t.move("p1", { type: "take", what: "p4" });
    until(t, "show");
    expect(view(t).show).toMatchObject({ weights: { p1: 3, p2: 44, p3: 424, p4: 6636 }, left: ["p2", "p3"], fact: null, trip: { snapped: false } });
  });

  it("lets you carry anybody's suitcase but your own", () => {
    const t = packed([5, 12, 30, 41]);
    expect(view(t, "p1").pile.map((x) => x.id).sort()).toEqual(["p2", "p3", "p4"]);
    expect(view(t, "p1").bag).toBe(5);
    expect(t.move("p1", { type: "take", what: "p1" }, { quiet: true })).toMatchObject({ ok: false, message: "That one is yours. Carry somebody else's." });
    t.move("p1", { type: "take", what: "p2" });
  });

  it("asks twice about a slip of the thumb, and the scale stops somewhere", () => {
    const t = table(3);
    until(t, "pack", LUGGAGE_CROSSING);
    t.table.state = { ...state(t), question: "q-shoes" };
    expect(view(t, "p1").question).toMatchObject({ most: 80, sureAbove: 60, unit: ["pair of shoes", "pairs of shoes"] });
    expect(t.move("p1", { type: "pack", n: 61 }, { quiet: true })).toMatchObject({ ok: false, message: "61 pairs of shoes. Is that right?" });
    expect(t.move("p1", { type: "pack", n: 122 }, { quiet: true })).toMatchObject({ ok: false, message: "80 pairs of shoes. Is that right?" });
    expect(t.move("p1", { type: "pack", n: 60 }).ok).toBe(true);
    t.move("p1", { type: "pack", n: 123_456_789, sure: true });
    t.move("p2", { type: "pack", n: -5 });
    expect(state(t).bags).toEqual({ p1: 80, p2: 0 });
    expect(t.move("p3", { type: "pack", n: 2.5 }, { quiet: true }).ok).toBe(false);
  });

  it("takes a number that was on its way when the suitcases shut", () => {
    const t = table(3);
    until(t, "pack", LUGGAGE_CROSSING);
    const step = t.step;
    until(t, "lock");
    for (const [i, id] of ["p1", "p2", "p3"].entries()) t.move(id, { type: "pack", n: i + 1 }, { step });
    until(t, "pick", LUGGAGE_CROSSING);
    expect(state(t).luggage).toBe(true);
  });

  it("gives whoever packs last the time to take back a slip of the thumb", () => {
    const t = table(3);
    until(t, "pack", LUGGAGE_CROSSING);
    for (const [i, id] of ["p1", "p2", "p3"].entries()) t.move(id, { type: "pack", n: i + 1 });
    // "Change it", two digits, "That's it".
    expect(left(t)).toBeCloseTo(5, 1);
    t.now += 4500;
    t.move("p3", { type: "pack", n: 12, sure: true });
    until(t, "pick", LUGGAGE_CROSSING);
    expect(state(t).bags).toEqual({ p1: 1, p2: 2, p3: 12 });
  });

  it("blames everybody with the heaviest number, whosever suitcase it is in", () => {
    const t = packed([9, 9, 2, 1]);
    for (const [id, what] of [["p1", "p2"], ["p2", "p1"], ["p3", "p1"], ["p4", "p3"]]) t.move(id, { type: "take", what });
    // Mom has Dad's 9, Dad and Ella have Mom's, and all of that is too much.
    t.table.state = { ...state(t), limit: 20 };
    until(t, "show");
    const v = view(t);
    expect([...v.show!.trip.blamed].sort()).toEqual(["p1", "p2", "p3"]);
    expect(lines.blameLine(v, v.show!, who)).toMatch(/^(Mom|Dad|Ella), (Mom|Dad|Ella) and (Mom|Dad|Ella) brought 9 photos each\.$/);
  });

  it("asks who typed more only about two different numbers, and plays fair with equal ones", () => {
    // Small numbers, so that people often type the same.
    const rng = seededRng(12);
    let snaps = 0;
    for (let seed = 1; seed <= 150; seed++) {
      const people = 3 + (seed % 6);
      const t = packed(Array.from({ length: people }, () => Math.floor(rng() * 5)), seed);
      if (!state(t).luggage) continue;
      const { bags, versus } = state(t);
      expect(bags[versus![0]], `seed ${seed}: ${versus}`).not.toBe(bags[versus![1]]);
      for (const p of t.people) t.move(p.id, { type: "take", what: pickOne(view(t, p.id).pile, rng).id });
      until(t, "show");
      const v = view(t);
      const { snapped, blamed, walk } = v.show!.trip;
      const most = Math.max(...walk.map((w) => w.weight));
      expect(blamed, `seed ${seed}`).toEqual(snapped ? walk.filter((w) => w.weight === most).map((w) => w.id) : []);
      if (!snapped) continue;
      snaps++;
      const same = new Set(walk.filter((w) => w.weight === most).map((w) => w.what)).size === 1;
      expect(lines.blameLine(v, v.show!, who)).toMatch(same ? /^.+ brought .+'s suitcase\.$/ : /^.+ brought \d+ photos? each\.$/);
    }
    expect(snaps).toBeGreaterThan(30);
  });

  it("lets people without a suitcase carry anybody's", () => {
    const t = packed([5, 12, 30, null]);
    expect(view(t, "p4").pile.length).toBe(3);
    t.move("p4", { type: "take", what: "p3" });
    expect(t.move("p1", { type: "take", what: "p4" }, { quiet: true }).ok).toBe(false);
  });

  it.each([
    ["nobody types anything", [undefined, undefined, undefined, undefined]],
    ["everybody would rather not say", [null, null, null, null]],
    ["there are only two suitcases", [3, 9, null, undefined]],
    ["they all weigh the same", [7, 7, 7, 7]],
    ["they are all empty", [0, 0, 0, 0]],
  ])("falls back on ordinary things when %s", (_, numbers) => {
    const t = packed(numbers);
    expect(view(t)).toMatchObject({ kind: "plain", noBags: true, question: null, limit: { unit: ["pound", "pounds"] } });
    expect(view(t).pile.length).toBe(5);
    t.play();
  });

  it("doesn't ask two people to pack: they would only have each other's", () => {
    const t = table(2);
    until(t, "pick", LUGGAGE_CROSSING);
    expect(t.steps.some((x) => x.startsWith("pack"))).toBe(false);
    expect(view(t)).toMatchObject({ kind: "plain", noBags: false });
    t.play();
  });

  it("can be switched off", () => {
    const t = table(4, { luggage: false });
    while (!t.over) {
      expect(state(t).phase).not.toBe("pack");
      expect(view(t).noBags).toBe(false);
      t.pass();
    }
  });

  it("finds a limit that some loads respect and some don't", () => {
    const rng = seededRng(4);
    for (let i = 0; i < 400; i++) {
      const people = 3 + (i % 8);
      const [low, high] = pickOne(QUESTIONS, rng).usual;
      const w = Array.from({ length: Math.max(3, people - (i % 3)) }, () => Math.round(low + rng() ** 3 * (high - low)));
      const limit = luggageLimit(w, people, rng);
      const [min, second] = [...w].sort((a, b) => a - b);
      const max = Math.max(...w);
      if (min === max) expect(limit).toBeNull();
      else {
        // Whoever may carry the heaviest can, if everybody else goes light.
        expect(limit, `${w}`).toBeGreaterThanOrEqual(Math.min(max + second + (people - 2) * min, people * max - 1));
        expect(limit, `${w}`).toBeLessThan(people * max);
        expect(Number.isInteger(limit)).toBe(true);
      }
    }
    expect(luggageLimit([3, 9], 4, rng)).toBeNull();
  });

  /** One crossing after another at a table of four. Everybody else types the truth and guesses about the others. */
  const night = (typed: (truth: number, most: number) => number, seed: number) => {
    const rng = seededRng(seed);
    let first = 0;
    let others = 0;
    let n = 0;
    for (let i = 0; i < 2500; i++) {
      const q = pickOne(QUESTIONS, rng);
      const [low, high] = q.usual;
      const truth = Array.from({ length: 4 }, () => Math.round((low + 1) * ((high + 1) / (low + 1)) ** rng()) - 1);
      const w = [typed(truth[0], mostOf(q)), ...truth.slice(1)];
      const limit = luggageLimit(w, 4, rng);
      if (limit === null) continue;
      const picks = w.map((_, me) => {
        const may = [0, 1, 2, 3].filter((k) => k !== me);
        const see = truth.map((x) => Math.sqrt((x + 0.5) * Math.sqrt((low + 1) * (high + 1))) * Math.exp(rng() - 0.5));
        const pays = may.map((k) => {
          let sum = 0;
          for (let t = 0; t < 12; t++) {
            const rest = [0, 1, 2, 3].filter((o) => o !== me).map((o) => see[pickOne([0, 1, 2, 3].filter((x) => x !== o), rng)]);
            sum += rest.reduce((a, b) => a + b, see[k]) <= limit ? (FULL * see[k]) / limit : see[k] < Math.min(...rest) ? SALVAGE : 0;
          }
          return sum;
        });
        return may[pays.indexOf(Math.max(...pays))];
      });
      const { points } = trip(picks.map((k, id) => ({ id: `${id}`, what: `${k}`, weight: w[k] })), limit);
      n++;
      first += points["0"];
      others += (points["1"] + points["2"] + points["3"]) / 3;
    }
    return { first: first / n, others: others / n };
  };

  it("makes a silly number worth next to nothing, and leaves the others a crossing to play", () => {
    const honest = night((x) => x, 6);
    const silly = night((_, most) => most, 6);
    // Out of a hundred or so in a game, and only for somebody who also plays the rest of it well.
    expect(silly.first - honest.first).toBeLessThan(5);
    expect(silly.others).toBeGreaterThan(honest.others * 0.65);
    // A hundred thousand crossings: slow when the machine is busy.
  }, 30_000);

  it("prefers round numbers", () => {
    expect(roundest(9003, 18_003)).toBe(10_000);
    expect(roundest(47, 52)).toBe(50);
    expect(roundest(41, 42)).toBe(41);
    expect(roundest(0, 3)).toBe(0);
  });
});

describe("the words", () => {
  /** A show as the TV gets it: who carries what, on a bridge that holds this much. */
  const shown = (picks: Record<string, string>, limit: number, over: Partial<State> = {}): { v: View; show: NonNullable<View["show"]> } => {
    const t = table(4);
    t.table.state = { ...state(t), limit, ...over };
    for (const [id, what] of Object.entries(picks)) t.move(id, { type: "take", what });
    until(t, "show");
    const v = view(t);
    return { v, show: v.show! };
  };

  it("says who brought the cow", () => {
    const { v, show } = shown({ p1: "soda-machine", p2: "cow", p3: "soda-machine", p4: "goose" }, 2900);
    expect(show.trip.walk.map((_, i) => lines.stepLine(v, show, i, who))).toEqual(["Grandma: a goose, 11 pounds.", "Mom: a soda machine, 700 pounds.", "Ella: another soda machine.", "Dad: a cow, 1,500 pounds."]);
    expect(lines.hushLine(show, who)).toBe("That leaves Dad.");
    expect(lines.verdictLine(v, show)).toBe("Who brought the cow?");
    expect(lines.blameLine(v, show, who)).toBe("Dad brought the cow.");
    expect(lines.payLine(v, show, who)).toBe("Grandma and the goose made it.");
    expect(["p1", "p4"].map((id) => lines.phoneLine(show, id))).toEqual(["You're in the river.", "You got the umbrella."]);
  });

  it("says a weight once, above the fact or in it", () => {
    const title = (id: string) => lines.factTitle({ name: thing(id).name, weight: thing(id).pounds, why: thing(id).why });
    // "Yes, a dairy cow is 1,500 pounds", "Ten pounds is average", but "Twelve times 16 pounds".
    expect(["cow", "cat", "bowling-balls", "cheeseburgers"].map(title)).toEqual(["A cow", "A house cat", "A dozen bowling balls: 192 pounds", "A hundred cheeseburgers: 26 pounds"]);
    expect(lines.factTitle({ name: "a dozen eggs", weight: 1.5, why: "Two ounces an egg." })).toBe("A dozen eggs: 24 ounces");
  });

  it("knows by how little it was too much, and when it was close", () => {
    const four = { p1: "bathtub", p2: "grand-piano", p3: "grand-piano", p4: "goose" }; // 2,311
    const near = shown(four, 2300);
    expect(lines.verdictLine(near.v, near.show)).toBe("Snap. By 11 pounds.");
    expect(lines.blameLine(near.v, near.show, who)).toBe("Dad and Ella brought the concert grand piano.");
    const far = shown(four, 2000);
    expect(lines.verdictLine(far.v, far.show)).toBe("Snap.");
    for (const [limit, line] of [[2350, "It held. Just."], [2900, "It held."], [9000, "It held. It hardly noticed."]] as const) {
      const { v, show } = shown(four, limit);
      expect(lines.verdictLine(v, show)).toBe(line);
      expect(lines.payLine(v, show, who)).toBeNull();
    }
  });

  it("has something true to say when people tie, when everybody has the same, and when nobody goes", () => {
    const geese = shown({ p1: "goose", p2: "cow", p3: "cow", p4: "goose" }, 2100);
    expect(lines.payLine(geese.v, geese.show, who)).toBe("Two geese, one umbrella. Nobody gets the 50.");
    expect(lines.phoneLine(geese.show, "p1")).toBe("You had to share the umbrella.");
    const cows = shown({ p1: "cow", p2: "cow", p3: "cow", p4: "cow" }, 2100);
    expect(lines.verdictLine(cows.v, cows.show)).toBe("Who brought the cow?");
    expect(lines.blameLine(cows.v, cows.show, who)).toBe("All four of you brought the cow.");
    expect(lines.payLine(cows.v, cows.show, who)).toBe("One umbrella, four people. Nobody gets the 50.");
    const nobody = shown({}, 2100);
    expect(lines.verdictLine(nobody.v, nobody.show)).toBe("Nobody went. The bridge is fine.");
    expect(nobody.show).toMatchObject({ fact: null, times: { on: [], left: [] } });
    expect(lines.phoneLine(nobody.show, "p1")).toBe("You walked around the long way.");
    const one = shown({ p2: "cow" }, 2100);
    expect(one.show.times.hush).toBeNull();
    expect(lines.verdictLine(one.v, one.show)).toBe("It held.");
    expect(lines.phoneLine(one.show, "p2")).toBe("You made it across.");
  });

  it("changes the line while people talk", () => {
    const t = table(4);
    const at = (gone: number, rest: number) => lines.talkLine(view(t), who, gone, rest);
    expect(at(0, 30)).toMatch(/^Carry one thing across\. The bridge holds [\d,]+ pounds\.$/);
    expect(at(9, 21)).toMatch(/^Which is heavier, the .+ or the .+\?$/);
    expect(at(27, 3)).toBe("Last chance to change it.");
    until(t, "lock");
    expect(at(0, 1)).toBe("Here they go.");
    until(t, "pick", 2);
    expect(at(0, 24)).toMatch(/^This bridge is mostly string\. It holds [\d,]+ pounds\.$/);
    until(t, "pick", 3);
    expect(at(0, 24)).toMatch(/^(There's already (a|an|the) .+|There are already .+) on the bridge\.$/);
    until(t, "pack", 4);
    expect(at(0, 18)).toBe("Type it on your phone. The TV will show it later.");
    t.move("p1", { type: "pack", n: 1 });
    expect(at(5, 12)).toBe("Don't say it. Point at whoever has the most.");
    for (const [i, id] of ["p2", "p3", "p4"].entries()) t.move(id, { type: "pack", n: 4 + 3 * i });
    until(t, "lock");
    expect(at(0, 1)).toBe("The suitcases are shut.");
    until(t, "pick", 4);
    expect(at(0, 24)).toBe("Carry somebody else's suitcase. It weighs what they typed.");
    expect(at(9, 15)).toMatch(/^Who typed more, (Mom|Dad|Ella|Grandma) or (Mom|Dad|Ella|Grandma)\?$/);
    for (const id of ["p1", "p2"]) t.move(id, { type: "take", what: "p3" });
    until(t, "show");
    const { show } = view(t);
    expect([0, 1].map((i) => lines.stepLine(view(t), show!, i, who))).toEqual([expect.stringMatching(/^Mom has Ella's suitcase: 7 .+\.$/), "Dad has Ella's suitcase, too."]);
    expect(lines.mostLine(view(t), show!, who)).toMatch(/^Grandma typed the most: 10 .+\.$/);
    expect(lines.mostLine(view(t), { ...show!, weights: { p1: 1, p3: 7, p2: 7 } }, who)).toMatch(/^(Ella and Dad|Dad and Ella) typed the most: 7 .+\.$/);
    until(t, "pick", 6);
    expect(at(0, 24)).toBe("The big bridge. Everything counts three times.");
  });

  it("gossips in whole sentences", () => {
    const say = (habit: "heaviest" | "lightest", times: number) => lines.gossip({ gossip: { who: "p2", habit, times } } as View, who);
    expect([say("heaviest", 2), say("heaviest", 3), say("lightest", 3)]).toEqual(["Dad has carried the heaviest thing twice now.", "Dad has carried the heaviest thing three times now.", "Dad keeps ending up with the lightest thing."]);
  });

  it("has a name for everything once it's been brought up", () => {
    expect(["a cow", "an Oscar", "the Liberty Bell", "Big Ben", "nine reindeer"].map(lines.the)).toEqual(["the cow", "the Oscar", "the Liberty Bell", "Big Ben", "nine reindeer"]);
  });

  it("says weights the way people do", () => {
    expect([0.003, 0.3, 1.25, 8.6, 10, 34.5, 1500].map(lines.pounds)).toEqual(["next to nothing", "5 ounces", "20 ounces", "8.6 pounds", "10 pounds", "34.5 pounds", "1,500 pounds"]);
    const key = ["key", "keys"] as const;
    expect([lines.units(1, key), lines.units(0, key), lines.units(6636, key)]).toEqual(["1 key", "0 keys", "6,636 keys"]);
  });
});

describe("the board", () => {
  const heads = { p1: 1, p2: 1, p3: 1, p4: 1 };
  const seats = Object.keys(heads);
  const staged = (weights: number[], limit: number, already = 0) => {
    const t = trip(weights.map((weight, i) => ({ id: seats[i], what: `${i}`, weight })), limit, already);
    const times = showTimes({ people: weights.length, passenger: already > 0, snapped: t.snapped, left: 1, luggage: false });
    return { ...direct({ trip: t, times, weights: {}, left: ["x"], fact: null }, seats, already ? "g-horse" : null, heads, false), times, trip: t };
  };

  it("keeps everybody guessing until the verdict", () => {
    for (const [weights, limit, already] of [[[1, 2, 3, 4], 100, 0], [[10, 20, 30, 45], 100, 0], [[10, 20, 30, 40], 100, 0], [[10, 20, 80, 90], 100, 0], [[60, 60, 60, 60], 100, 0], [[10, 20, 30], 100, 45], [[99], 100, 0], [[5, 90], 100, 10]] as const) {
      const { load, rises, lands, blocks, times, trip: t } = staged([...weights], limit, already);
      const V = times.verdict;
      let last = 0;
      for (let at = 0; at < V; at += 0.02) {
        expect(load(at)).toBeGreaterThanOrEqual(last);
        last = load(at);
        // Whoever breaks it, nobody sees that before the verdict.
        expect(last).toBeLessThanOrEqual(1);
      }
      // One after the other, then nothing moves, then the last one, slowly.
      if (lands.length) expect(load(rises)).toBeCloseTo(load(lands.at(-1)! + 0.01));
      expect(rises - (lands.at(-1) ?? times.climb)).toBeGreaterThanOrEqual(0.34);
      expect(V - rises).toBeGreaterThanOrEqual(0.9);
      expect(blocks).toHaveLength(weights.length + (already ? 1 : 0));
      // Clearly over the line or clearly under it.
      if (t.snapped) expect(load(V + 1)).toBeGreaterThanOrEqual(1.06);
      else expect(load(V + 1)).toBeLessThanOrEqual(0.97);
    }
  });

  it("lets everybody be seen, also in two rows", () => {
    for (let n = 1; n <= 10; n++) {
      const at = homes(n)
        .at.map((p) => p.x)
        .sort((a, b) => a - b);
      for (let i = 1; i < n; i++) expect(at[i] - at[i - 1], `${n} people`).toBeGreaterThan(40);
    }
  });

  it("hangs the tags of a crowd so that no number covers the next one", () => {
    const rng = seededRng(9);
    const dents: number[] = [];
    for (let game = 0; game < 120; game++) {
      const n = 7 + (game % 4);
      const all = Array.from({ length: n }, (_, i) => `p${i + 1}`);
      const passenger = game % 3 === 0;
      const t = trip(all.map((id) => ({ id, what: `${Math.floor(rng() * 5)}`, weight: 1000 + Math.floor(rng() * 40_000) })), 90_000, passenger ? 900 : 0);
      const times = showTimes({ people: n, passenger, snapped: t.snapped, left: 1, luggage: false });
      const { x, thing: crate } = direct({ trip: t, times, weights: {}, left: ["x"], fact: null }, all, passenger ? "g-horse" : null, Object.fromEntries(all.map((id) => [id, 0.9 + 0.2 * rng()])), false);
      const when = [...times.on.slice(2), times.verdict].map((at) => at - 0.05);
      // "38,000" on a tag, as wide as two people.
      const labels = t.walk.map((_, i) => {
        const boards = 20 + 10 * rng();
        return { x: x[i], y: when.map((at) => (at >= (times.on[i + 1] ?? times.climb) ? crate(i, at, 0).y - boards : null)), wide: 110, high: 37 };
      });
      const up = lifts(labels);
      expect(up).toHaveLength(n);
      dents.push(Math.max(...up));
      for (let i = 1; i < n; i++) {
        const [a, b] = [labels[i - 1], labels[i]];
        if (a.x - b.x < 98) a.y.forEach((y, k) => y !== null && b.y[k] !== null && expect(Math.abs(y - up[i - 1] - (b.y[k] - up[i])), `game ${game}, ${n} people, tag ${i}`).toBeGreaterThanOrEqual(37));
        // Seven have room enough. Nothing moves.
        if (n === 7 && !passenger) expect(up[i]).toBe(0);
      }
    }
    expect(Math.max(...dents)).toBeGreaterThan(0);
    // Not so far from the crate that nobody knows whose it is.
    expect(Math.max(...dents)).toBeLessThanOrEqual(80);
  });

  it("puts the one crate that was saved down beside its owner, inside the picture", () => {
    for (let n = 3; n <= 10; n++)
      for (let lucky = 0; lucky < n; lucky++) {
        const all = Array.from({ length: n }, (_, i) => `p${i + 1}`);
        const t = trip(all.map((id, i) => ({ id, what: i === lucky ? "goose" : "cow", weight: i === lucky ? 11 : 1500 })), 1600);
        const times = showTimes({ people: n, passenger: false, snapped: true, left: 3, luggage: false });
        const { person, thing: crate, size, back } = direct({ trip: t, times, weights: {}, left: ["x"], fact: null }, all, null, Object.fromEntries(all.map((id) => [id, 1])), false);
        expect(t.saved).toBe(all[lucky]);
        const it = crate(0, back + 1.5, 0);
        const gap = Math.abs(it.x - person(all[lucky], back + 1.5, 0).x);
        expect(gap).toBeGreaterThan(0.4 * size);
        expect(it.x + PAN).toBeGreaterThan(10);
        // Every one of the others went in with a cow, and comes back with one.
        expect(wetCows(t)).toBe(n - 1);
      }
  });

  it("puts everybody on the grass if it holds, and nobody on anybody's toes", () => {
    for (let n = 1; n <= 10; n++) {
      const all = Array.from({ length: n }, (_, i) => `p${i + 1}`);
      const t = trip(all.map((id, i) => ({ id, what: `${i}`, weight: 1 + i })), 1000);
      const times = showTimes({ people: n, passenger: false, snapped: false, left: 1, luggage: false });
      const { person } = direct({ trip: t, times, weights: {}, left: ["x"], fact: null }, all, null, Object.fromEntries(all.map((id) => [id, 1])), false);
      const at = all.map((id) => person(id, times.pay, 0).x).sort((a, b) => a - b);
      expect(at[0]).toBeGreaterThan(RIGHT + 40);
      expect(at[n - 1]).toBeLessThan(1600);
      for (let i = 2; i < n; i++) expect(at[i] - at[i - 2]).toBeGreaterThan(80);
    }
  });
});

describe("the content", () => {
  it("has enough of everything, each with its own id", () => {
    expect(THINGS.length).toBeGreaterThanOrEqual(130);
    expect(QUESTIONS.length).toBeGreaterThanOrEqual(40);
    expect(PASSENGERS.length).toBeGreaterThanOrEqual(14);
    const ids = [...THINGS, ...PASSENGERS, ...QUESTIONS, ...PILES].map((x) => x.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(THINGS.map((x) => x.name)).size).toBe(THINGS.length);
    expect(new Set(QUESTIONS.map((x) => x.ask)).size).toBe(QUESTIONS.length);
    expect(new Set(PILES.map((x) => [...x.things].sort().join())).size).toBe(PILES.length);
  });

  it("knows what every passenger is made of", () => {
    for (const x of PASSENGERS) if (x.id !== "g-reindeer") expect(THINGS.map((t) => t.id), x.id).toContain(kin(x.id));
    for (const x of PASSENGERS.filter((p) => !p.many && THINGS.some((t) => t.id === kin(p.id) && t.name === p.name))) expect(x.pounds, x.id).toBe(thing(kin(x.id)).pounds);
  });

  it("fits on a button and in one line on the TV", () => {
    for (const x of [...THINGS, ...PASSENGERS]) {
      expect(x.name.length, x.name).toBeLessThanOrEqual(30);
      expect(x.why.length, x.why).toBeLessThanOrEqual(80);
      expect(x.why, x.why).toMatch(/^[A-Z0-9].*\.$/);
      expect(x.pounds, x.id).toBeGreaterThan(0);
    }
    for (const x of QUESTIONS) {
      expect(x.ask.length, x.ask).toBeLessThanOrEqual(64);
      expect(x.ask, x.ask).toMatch(/^How many .*[?.]$/);
      expect(Math.max(...x.unit.map((u) => u.length)), x.id).toBeLessThanOrEqual(22);
      expect(x.usual[1], x.id).toBeGreaterThanOrEqual(x.usual[0] + 6);
      expect(mostOf(x), x.id).toBeGreaterThan(x.usual[1]);
      expect(mostOf(x), x.id).toBeLessThanOrEqual(MOST_LUGGAGE);
      expect(sureAbove(x), x.id).toBeGreaterThan(x.usual[1]);
    }
    expect(question("q-states")).toMatchObject({ most: 50 });
    // A third line under a crate would be cut off by the players' row, and a word may not stick out of the sign.
    for (const x of THINGS) expect(linesOf(x.name, 11.6 / nameType(x.name, 11.6)), x.name).toBeLessThanOrEqual(2);
    for (const u of QUESTIONS.flatMap((x) => x.unit)) expect(noteType(u), u).toBeGreaterThanOrEqual(1.4);
  });

  it("is written in the house style, and nobody is in an elevator any more", () => {
    const words = [...THINGS, ...PASSENGERS]
      .flatMap((x) => [x.name, x.why])
      .concat(QUESTIONS.flatMap((x) => [x.ask, ...x.unit]), meta.howto, meta.tagline, [...readFileSync("src/games/cow/lines.ts", "utf8").matchAll(/["`]([^"`\n]*)["`]/g)].map((m) => m[1]));
    for (const w of words) {
      expect(w, w).not.toMatch(/!(?!==?)|[–—]|\p{Extended_Pictographic}/u);
      expect(w, w).not.toMatch(/elevator|cable|needle|lobby|\brides?\b|doors? open/i);
    }
  });

  it("uses every thing and every passenger", () => {
    const used = new Set(PILES.flatMap((l) => [...l.things, l.passenger]));
    expect([...THINGS, ...PASSENGERS].filter((x) => !used.has(x.id)).map((x) => x.id)).toEqual([]);
  });

  it("builds every pile in the shape that makes a choice", () => {
    for (const l of PILES) {
      const w = l.things.map((id) => thing(id).pounds);
      const part = w.map((x) => x / w[4]);
      expect(part[0], l.id).toBeLessThanOrEqual(0.11);
      expect(part[1], l.id).toBeGreaterThan(0.18);
      expect(part[1], l.id).toBeLessThan(0.35);
      expect(part[2], l.id).toBeGreaterThan(0.38);
      expect(part[2], l.id).toBeLessThan(0.58);
      expect(part[3], l.id).toBeGreaterThan(0.6);
      expect(part[3], l.id).toBeLessThan(0.87);
      if (l.passenger) expect(thing(l.passenger).pounds / w[4], l.id).toBeLessThanOrEqual(1);
      expect(new Set(l.things.map((id) => thing(id).look)).size, `${l.id}: too many crates of one kind`).toBeGreaterThanOrEqual(3);
    }
  });

  it("paints a sign that the heaviest thing fits under, but not with everybody", () => {
    for (const l of PILES)
      for (let people = 2; people <= 10; people++)
        for (const g of [...GENEROSITY, GENEROSITY[0] * (1 - WOBBLE), GENEROSITY[3] * (1 + WOBBLE)]) {
          const [light, , , , top] = l.things.map((id) => thing(id).pounds);
          const already = l.passenger ? thing(l.passenger).pounds : 0;
          const limit = thingsLimit(top, people, already, g);
          expect(limit, l.id).toBeGreaterThan(top + already + (people === 2 ? light : 0));
          expect(limit, l.id).toBeLessThan(people * top + already);
        }
  });

  it("doesn't let the sign give the heaviest thing away", () => {
    const at4 = GENEROSITY.map((g) => thingsLimit(1000, 4, 0, g) / 1000);
    expect(at4).toEqual([1.4, 1.7, 2.1, 2.6]);
  });
});

/* ------------------------------------------------------------------ */
/* Is it a fair fight?                                                 */
/* ------------------------------------------------------------------ */

/** Thousands of evenings take a while on a busy machine. */
const PATIENCE = 40_000;

describe("the balance", () => {
  const fog = (rng: Rng, by = 0.3) => Math.exp(by * Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(2 * Math.PI * rng()));
  interface Mind {
    /** What they think the five weigh, and which of them is lightest, second, ... */
    see: number[];
    order: number[];
    room: number;
    people: number;
    rng: Rng;
    /** How heavy the last crossing's best scorer went, 0 to 4. */
    copy: number;
  }
  const under = (m: Mind, cap: number) => m.order.filter((i) => m.see[i] <= cap).at(-1) ?? m.order[0];
  const STYLES: Record<string, (m: Mind) => number> = {
    careful: (m) => under(m, (0.9 * m.room) / m.people),
    greedy: (m) => under(m, 0.55 * m.room),
    hog: (m) => m.order[4],
    goose: (m) => m.order[0],
    random: (m) => m.order[Math.floor(m.rng() * 5)],
    copycat: (m) => m.order[m.copy],
    /** Proposes a fair plan out loud, and then takes the heaviest thing that would fit if the others stick to it. */
    cheat: (m) => under(m, m.room - (m.people - 1) * m.see[under(m, (0.95 * m.room) / m.people)]),
    clever: (m) => {
      const pays = m.see.map(() => 0);
      for (let k = 0; k < 16; k++) {
        const others = Array.from({ length: m.people - 1 }, () => m.see[Math.floor(m.rng() * 5)]);
        const load = others.reduce((a, b) => a + b, 0);
        m.see.forEach((w, i) => (pays[i] += load + w <= m.room ? (FULL * w) / m.room : w < Math.min(...others) ? SALVAGE : 0));
      }
      return pays.indexOf(Math.max(...pays));
    },
  };
  const evening = (rng: Rng) => {
    const g = [...shuffle(GENEROSITY, rng), ...shuffle(GENEROSITY, rng)];
    return [PLAIN, STRING, OCCUPIED, PLAIN, OCCUPIED, BIG].map((from, i) => ({ pile: pickOne(from, rng), g: g[i] * (1 - WOBBLE + 2 * WOBBLE * rng()), times: i === CROSSINGS - 1 ? LAST_TIMES : 1 }));
  };

  function season(people: number, games: number, seed: number) {
    const rng = seededRng(seed);
    const names = Object.keys(STYLES);
    const wins: Record<string, number> = Object.fromEntries(names.map((s) => [s, 0]));
    const played = { ...wins };
    const best = [0, 0, 0, 0, 0];
    let snaps = 0;
    let crossings = 0;
    let fromLast = 0;
    for (let g = 0; g < games; g++) {
      const cast = Array.from({ length: people }, () => pickOne(names, rng));
      const score = cast.map(() => 0);
      let copy = Math.floor(rng() * 5);
      let last: number[] = [];
      for (const c of evening(rng)) {
        const w = c.pile.things.map((id) => thing(id).pounds);
        const already = c.pile.passenger ? thing(c.pile.passenger).pounds : 0;
        const limit = thingsLimit(w[4], people, already, c.g);
        const picks = cast.map((style) => {
          const see = w.map((x) => x * fog(rng));
          const order = see.map((_, i) => i).sort((a, b) => see[a] - see[b]);
          return STYLES[style]({ see, order, room: Math.max(limit * 0.2, limit - already * fog(rng)), people, rng, copy });
        });
        const pay = (p: readonly number[]) => trip(p.map((i, k) => ({ id: `${k}`, what: `${i}`, weight: w[i] })), limit, already, c.times);
        const t = pay(picks);
        crossings++;
        if (t.snapped) snaps++;
        if (c.times > 1) last = [...score];
        picks.forEach((_, k) => (score[k] += t.points[`${k}`]));
        // With hindsight: what the first of them should have brought.
        const mine = w.map((_, i) => pay([i, ...picks.slice(1)]).points["0"]);
        best[mine.indexOf(Math.max(...mine))]++;
        copy = picks[cast.map((_, k) => t.points[`${k}`]).reduce((a, x, k, all) => (x > all[a] ? k : a), 0)];
      }
      const top = Math.max(...score);
      const first = score.filter((x) => x === top).length;
      cast.forEach((s, k) => {
        played[s]++;
        if (score[k] !== top) return;
        wins[s] += 1 / first;
        if (last[k] === Math.min(...last)) fromLast += 1 / first;
      });
    }
    return { rate: Object.fromEntries(names.map((s) => [s, (wins[s] / played[s]) * people])), snap: snaps / crossings, best: best.map((x) => x / crossings), fromLast: fromLast / games };
  }

  it("lets every way of playing win at a table of four", () => {
    const { rate, snap, best, fromLast } = season(4, 1000, 7);
    // 1 is a fair share of the wins.
    for (const [style, r] of Object.entries(rate)) {
      expect(r, style).toBeGreaterThan(0.6);
      expect(r, style).toBeLessThan(1.5);
    }
    // Three of these eight are reckless. A calmer family snaps it on 40 to 45 crossings out of 100.
    expect(snap).toBeGreaterThan(0.4);
    expect(snap).toBeLessThan(0.62);
    // Each of the five things is the right one often enough.
    for (const b of best) expect(b).toBeGreaterThan(0.1);
    expect(fromLast).toBeGreaterThan(0.05);
  }, PATIENCE);

  it("stays playable at three, six and eight", () => {
    for (const people of [3, 6, 8]) {
      const { rate, snap } = season(people, 250, people);
      for (const [style, r] of Object.entries(rate)) expect(r, `${style} at ${people}`).toBeGreaterThan(0.1);
      expect(Math.max(...Object.values(rate)), `at ${people}`).toBeLessThan(3);
      expect(snap, `at ${people}`).toBeGreaterThan(0.25);
      expect(snap, `at ${people}`).toBeLessThan(0.6);
    }
  }, PATIENCE);

  it("makes it worth knowing what a cow weighs", () => {
    // The same brain with three pairs of eyes, against three ordinary people.
    const CROWD = [0.18, 0.27, 0.25, 0.16, 0.14];
    const best = (w: readonly number[], limit: number, already: number): number => {
      const pays = w.map(() => 0);
      for (let a = 0; a < 5; a++)
        for (let b = 0; b < 5; b++)
          for (let c = 0; c < 5; c++) {
            const p = CROWD[a] * CROWD[b] * CROWD[c];
            const load = already + w[a] + w[b] + w[c];
            w.forEach((x, i) => (pays[i] += p * (load + x <= limit ? (FULL * x) / limit : x < Math.min(w[a], w[b], w[c]) ? SALVAGE : 0)));
          }
      return pays.indexOf(Math.max(...pays));
    };
    const wins = (eyes: (w: readonly number[], limit: number, already: number) => number): number => {
      const rng = seededRng(12);
      let won = 0;
      for (let g = 0; g < 900; g++) {
        const score = [0, 0, 0, 0];
        for (const c of evening(rng)) {
          const w = c.pile.things.map((id) => thing(id).pounds);
          const already = c.pile.passenger ? thing(c.pile.passenger).pounds : 0;
          const limit = thingsLimit(w[4], 4, already, c.g);
          const anyone = () => {
            let x = rng();
            let i = 0;
            while (i < 4 && (x -= CROWD[i]) > 0) i++;
            return i;
          };
          const picks = [eyes(w, limit, already), anyone(), anyone(), anyone()];
          const { points } = trip(picks.map((i, k) => ({ id: `${k}`, what: `${i}`, weight: w[i] })), limit, already, c.times);
          score.forEach((_, k) => (score[k] += points[`${k}`]));
        }
        const top = Math.max(...score);
        if (score[0] === top) won += 1 / score.filter((x) => x === top).length;
      }
      return won / 900;
    };
    const knows = wins(best);
    // Never looks at the pile, and takes the sign for twice the heaviest thing.
    const reader = wins((_, limit, already) => best([0.03, 0.26, 0.47, 0.73, 1].map((x) => (x * (limit - already)) / 1.95), limit, already));
    expect(knows).toBeGreaterThan(0.42);
    expect(reader).toBeLessThan(0.35);
    for (const rank of [0, 1, 2, 3, 4]) expect(wins(() => rank), `always number ${rank + 1}`).toBeLessThan(0.36);
  }, PATIENCE);

  it("has computer players who snap the bridge about as often as people do", () => {
    let snaps = 0;
    let crossings = 0;
    const took = [0, 0, 0, 0, 0];
    for (let seed = 1; seed <= 25; seed++) {
      const t = table(4, { seed });
      while (!t.over) {
        const s = state(t);
        if (s.phase === "show" && s.trip) {
          crossings++;
          if (s.trip.snapped) snaps++;
          if (!s.luggage) for (const w of s.trip.walk) took[pile(s.plan[s.crossing - 1]).things.indexOf(w.what)]++;
          until(t, s.crossing === CROSSINGS ? "over" : s.crossing + 1 === LUGGAGE_CROSSING ? "pack" : "pick");
        } else if (t.answer() === 0) t.pass();
      }
    }
    expect(snaps / crossings).toBeGreaterThan(0.25);
    expect(snaps / crossings).toBeLessThan(0.6);
    for (const n of took) expect(n / took.reduce((a, b) => a + b, 0)).toBeGreaterThan(0.08);
  }, PATIENCE);
});

describe("on phones alone", () => {
  const alone = (people: number, opts: { seed?: number; luggage?: boolean } = {}) => table(people, { ...opts, pocket: true });

  it("is offered to two to eight people, with words that don't speak of a TV", () => {
    const m = pocketMeta(meta)!;
    expect(m.players).toMatchObject({ min: 2, max: 8 });
    const says = [m.howto].flat();
    expect(says.length).toBeLessThanOrEqual(5);
    for (const line of says) expect(line.length, line).toBeLessThanOrEqual(90);
    for (const words of [...says, m.tagline]) expect(words).not.toMatch(/\bTV\b|television|big screen/i);
  });

  it("gives everybody their moment, hurries through more of the same, and never runs backwards", () => {
    for (let people = 1; people <= 8; people++)
      for (const passenger of [false, true])
        for (const snapped of [false, true])
          for (const same of [false, true]) {
            const again = Array.from({ length: people }, (_, i) => same && i > 0);
            const t = pocketTimes({ again, passenger, snapped: snapped && people > 1 && !same, more: passenger });
            const all = [t.already ?? 0, ...t.on, t.climb, t.verdict, t.blame ?? t.verdict, t.pay, t.end];
            expect(all).toEqual([...all].sort((a, b) => a - b));
            expect(t.on.length).toBe(people);
            // Long enough to read a name and a thing, and still over before anybody looks away.
            for (let i = 1; i < people; i++) expect(t.on[i] - t.on[i - 1]).toBeGreaterThanOrEqual(same && i < people - 1 ? 0.9 : 1.3);
            expect(t.end).toBeLessThanOrEqual(30);
            if (people > 1) {
              expect(t.hush!).toBeLessThan(t.on[people - 1]);
              expect(t.on[people - 1] - t.on[people - 2]).toBeGreaterThanOrEqual(POCKET.breath);
            }
            // Everything the camera does after the verdict is over when the points come, and they stay for a while.
            if (t.blame !== null) expect(t.pay).toBeGreaterThan(t.verdict + reel.FALL.last + reel.FALL.splash + 0.7);
            else expect(t.pay).toBeGreaterThan(t.verdict + reel.OVER.down + reel.OVER.set);
            expect(t.end - t.pay).toBeGreaterThanOrEqual(3);
          }
    const [fresh, same] = [false, true].map((x) => pocketTimes({ again: [false, x, x, x, x], passenger: false, snapped: false }));
    expect(same.verdict).toBeLessThan(fresh.verdict);
  });

  it("stops after each crossing until people have seen enough, and only without a TV", () => {
    const t = alone(4);
    for (let crossing = 1; crossing <= CROSSINGS; crossing++) {
      until(t, "tally", crossing);
      expect(t.table.clock).toMatchObject({ reading: true });
      // Now everybody can see what was left behind.
      const v = view(t);
      const taken = new Set(v.show!.trip.walk.map((w) => w.what)).size;
      if (v.kind !== "luggage") expect(v.show!.left.length + taken).toBe(5);
      expect(() => t.move("p1", { type: "take", what: "cow" })).toThrow(/bridge/);
      // Three have seen enough. The fourth is still reading.
      for (const p of t.people.slice(0, 3)) t.table = (carryOnAt(t.table, rules as AnyRules, p.id, t.step, t.ctx()) as { table: typeof t.table }).table;
      expect(state(t).phase).toBe("tally");
      t.table = (carryOnAt(t.table, rules as AnyRules, "p4", t.step, t.ctx()) as { table: typeof t.table }).table;
      expect(state(t).phase).not.toBe("tally");
    }
    expect(t.over).toBe(true);
    expect(t.table.results!.after).toBeGreaterThan(3);

    const tv = table(4);
    while (!tv.over) tv.pass();
    expect(tv.steps.some((x) => x.startsWith("tally"))).toBe(false);
    expect(tv.table.results!.after).toBeUndefined();
    expect(tv.table.state).not.toHaveProperty("pocket");
  });

  it("doesn't take the seconds before the bridge for something to read", () => {
    const t = alone(3);
    for (const p of t.people) t.move(p.id, { type: "take", what: nth(t, 1) });
    expect(state(t).phase).toBe("pick");
    // Everybody has something, and may still change it. Nobody can end that with a button.
    expect(t.table.clock).toMatchObject({ steady: true });
    expect(t.table.clock!.reading).toBeUndefined();
    t.move("p1", { type: "take", what: nth(t, 0) });
    until(t, "show");
    expect(t.table.clock!.reading).toBeUndefined();
    expect(left(t)).toBeCloseTo(state(t).times!.end, 1);
  });

  it("is over in about six minutes when everybody plays, whoever falls asleep over it", () => {
    for (const people of [2, 4, 8]) {
      const t = alone(people);
      const from = t.now;
      t.play();
      expect((t.now - from) / 1000).toBeLessThan(420);
    }
  });

  const HEIGHTS = [484, 525, 616, 700];
  const crowd = (n: number) => Array.from({ length: n }, (_, i) => `p${i + 1}`);
  /** `n` people of `of` go, and it breaks or it doesn't. */
  const film = (n: number, of: number, snapped: boolean, opts: { h?: number; calm?: boolean; passenger?: boolean } = {}) => {
    const things = ["goose", "bathtub", "soda-machine", "soda-machine", "soda-machine", "grand-piano", "grand-piano", "cow"].slice(-n);
    const carriers = crowd(n).map((id, i) => carrier(id, things[i]));
    const sum = carriers.reduce((a, c) => a + c.weight, 0) + (opts.passenger ? 40 : 0);
    const it = trip(carriers, snapped ? Math.round(sum * 0.93) : Math.round(sum * 1.1), opts.passenger ? 40 : 0);
    const times = pocketTimes({ again: it.walk.map((w, i) => it.walk[i - 1]?.what === w.what), passenger: !!opts.passenger, snapped: it.snapped });
    const show = { trip: it, times, left: [], weights: {}, fact: null } as unknown as NonNullable<View["show"]>;
    const seats = crowd(of);
    return { it, times, V: times.verdict, seats, h: opts.h ?? 525, r: reel.direct(show, { kind: "plain", passenger: !!opts.passenger, seats, h: opts.h ?? 525, calm: !!opts.calm, heads: Object.fromEntries(seats.map((id) => [id, 1])) }) };
  };

  it("never lets the number give it away, and hangs the bridge by it", () => {
    for (const snapped of [false, true])
      for (const calm of [false, true])
        for (const passenger of [false, true])
          for (let n = 2; n <= 8; n++) {
            const { r, it, times, V } = film(n, n, snapped, { calm, passenger });
            let before = 0;
            for (let t = times.climb; t < V; t += 0.05) {
              const now = r.count(t);
              expect(now).toBeGreaterThanOrEqual(before - 1e-9);
              expect(now).toBeLessThanOrEqual(it.limit);
              before = now;
            }
            expect(before).toBeGreaterThan(it.limit * 0.85);
            expect(r.count(V + 1)).toBe(it.walk.at(-1)!.load);
            // The red line in the gorge is where it breaks: it gets there, or it stops above it.
            const line = reel.deepest(r.long);
            const sag = r.sag(V - 0.02, 0) / line;
            if (snapped) expect(sag).toBeGreaterThan(0.96);
            else expect(sag).toBeLessThan(0.99);
          }
  });

  it("has everybody in the picture when it matters, on every phone", () => {
    for (const h of HEIGHTS)
      for (const calm of [false, true])
        for (const snapped of [false, true])
          for (let n = 1; n <= 8; n++) {
            if (snapped && n < 2) continue;
            const { r, it, V, times } = film(n, 8, snapped, { h, calm });
            const on = (id: string, t: number) => {
              const c = r.camera(t);
              const p = r.person(id, t, 0);
              expect(c.veil).toBe(0);
              return { x: reel.WIDE / 2 + (p.x - c.x) * c.k, y: c.land + p.y * c.k, half: (r.size * p.scale * c.k) / 2, seen: p.seen };
            };
            // While the number climbs: all of them, under the sign and over the trees.
            for (const { id } of it.walk) {
              const p = on(id, V - 0.3);
              expect(p.seen).toBe(1);
              expect(p.x - p.half * 0.7).toBeGreaterThanOrEqual(0);
              expect(p.x + p.half * 0.7).toBeLessThanOrEqual(reel.WIDE);
              expect(p.y).toBeLessThan(h * 0.93);
            }
            // Whoever steps on stands where the camera looks.
            it.walk.forEach(({ id }, i) => {
              if (n < 2 || i < n - 1) expect(Math.abs(on(id, times.on[i] + 0.05).x - reel.WIDE / 2)).toBeLessThan(90);
            });
            if (snapped) {
              for (const id of it.blamed) {
                const p = on(id, times.blame! + 0.3);
                expect(p.seen).toBe(1);
                expect(p.x).toBeGreaterThan(20);
                expect(p.x).toBeLessThan(reel.WIDE - 20);
              }
              expect(r.below(times.pay)).toBe(0);
            } else {
              for (const id of crowd(8)) {
                const p = on(id, times.pay + 0.2);
                expect(p.seen).toBe(1);
                expect(p.x - p.half).toBeGreaterThanOrEqual(-6);
                expect(p.x + p.half).toBeLessThanOrEqual(reel.WIDE + 6);
                // Their name fits below, and their points above.
                expect(p.y).toBeLessThan(h - 24);
                expect(p.y - p.half * 2.5).toBeGreaterThan(60);
              }
            }
          }
  });

  it("lets nobody who is to blame hide behind the trees, however many they are", () => {
    for (const h of HEIGHTS)
      for (let n = 2; n <= 8; n++) {
        const carriers = crowd(n).map((id, i) => carrier(id, i ? "cow" : "goose"));
        const it = trip(carriers, 11 + (n - 1) * 1500 - 100);
        const times = pocketTimes({ again: it.walk.map((w, i) => it.walk[i - 1]?.what === w.what), passenger: false, snapped: true });
        const show = { trip: it, times, left: [], weights: {}, fact: null } as unknown as NonNullable<View["show"]>;
        const r = reel.direct(show, { kind: "plain", passenger: false, seats: crowd(n), h, calm: false, heads: Object.fromEntries(crowd(n).map((id) => [id, 1])) });
        expect(it.blamed.length).toBe(n - 1);
        const t = times.blame! + 0.3;
        const c = r.camera(t);
        for (const id of it.blamed) {
          const p = r.person(id, t, 0);
          expect(c.land + p.y * c.k).toBeLessThan(reel.woods(c, h) - 48);
          // And what they carry stays below the words.
          expect(c.land + (p.y - r.size * 1.8) * c.k).toBeGreaterThan(62);
        }
      }
  });

  it("makes people as big as the company allows, and nobody stands on anybody's toes", () => {
    for (let n = 1; n <= 8; n++) {
      for (const h of HEIGHTS) {
        // In the river only what is above the water needs room.
        for (const { size, at, high, tall } of [{ ...reel.river(n), high: h, tall: 0.86 }, { ...reel.meadow(n, h), high: 1, tall: 1.1 }]) {
          expect(at.length).toBe(n);
          expect(size).toBeGreaterThanOrEqual(n <= 4 ? 120 : 95);
          for (const [i, a] of at.entries())
            for (const b of at.slice(i + 1)) if (a.back === b.back) expect(Math.abs(a.x - b.x)).toBeGreaterThanOrEqual(size * 0.93);
          const rows = [...new Set(at.map((a) => a.y * high))].sort((a, b) => a - b);
          if (rows.length > 1) expect(rows[1] - rows[0]).toBeGreaterThan(size * tall);
        }
        // The other people on the bank fit between the words and the things.
        const others = reel.bank(n, h);
        for (const p of others.at) expect(p.y - others.size * 1.62).toBeGreaterThan(95);
      }
    }
  });

  it("ends in the same place with and without movement", () => {
    for (const snapped of [false, true]) {
      const [moving, calm] = [false, true].map((c) => film(4, 4, snapped, { calm: c }));
      const t = moving.times.pay + 1;
      for (const id of crowd(4)) {
        const [a, b] = [moving, calm].map(({ r }) => r.person(id, t, 0));
        if (!snapped) expect([b.x, b.scale]).toEqual([a.x, a.scale]);
      }
      expect(calm.r.camera(t)).toEqual(moving.r.camera(t));
      expect(calm.r.water).toEqual(moving.r.water);
      expect(calm.r.count(t)).toBe(moving.r.count(t));
    }
  });

  /** A show as the phones get it. */
  const shown = (picks: Record<string, string>, limit: number, over: Partial<State> = {}): { v: View; show: NonNullable<View["show"]> } => {
    const t = alone(4);
    t.table.state = { ...state(t), limit, ...over };
    for (const [id, what] of Object.entries(picks)) t.move(id, { type: "take", what });
    until(t, "show");
    return { v: view(t), show: view(t).show! };
  };

  it("says what somebody has under their name, and who got the most", () => {
    const { v, show } = shown({ p1: "soda-machine", p2: "cow", p3: "soda-machine", p4: "goose" }, 2930);
    expect(show.trip.snapped).toBe(false);
    expect(show.trip.walk.map((_, i) => lines.thingLine(v, show, i, who))).toEqual(["a goose", "a soda machine", "another soda machine", "a cow"]);
    expect(lines.bestLine(show, who)).toBe(`Dad gets the most, ${show.trip.points.p2}.`);
    const two = shown({ p1: "soda-machine", p3: "soda-machine", p4: "goose" }, 2930).show;
    expect(lines.bestLine(two, who)).toBe(`Mom and Ella get the most, ${two.trip.points.p1} each.`);
    const all = shown({ p1: "goose", p3: "goose" }, 2930).show;
    expect(lines.bestLine(all, who)).toBe(`That's ${all.trip.points.p1} each.`);
    expect(lines.bestLine(shown({ p2: "cow" }, 2930).show, who)).toMatch(/^That's \d+ for Dad\.$/);
  });

  it("asks one question at a time, and never tells whose thing is whose", () => {
    const t = alone(4);
    const title = (late: string[], seconds = 20) => lines.pickTitle(view(t, "p1"), late, seconds, who);
    expect(title(["p2", "p3"])).toBe("What are you carrying?");
    // Whoever has nothing yet is told how it works; whoever has something is given something to argue about.
    expect(lines.pickHint(view(t, "p1"), view(t), who, 20)).toMatch(/^Heavier scores more\. If it snaps, the lightest gets 50\.$/);
    t.move("p1", { type: "take", what: nth(t, 0) });
    expect(title(["p2", "p3"])).toBe("Waiting for Dad and Ella.");
    expect(title(["p2", "p3", "p4"])).toBe("Waiting for three people.");
    expect(title([])).toBe("Everybody has something.");
    expect(title(["p2"], 2)).toBe("Last chance to change it.");
    const said = lines.pickHint(view(t, "p1"), view(t), who, 20);
    expect(said).toBe(lines.pickHint(view(t, "p1"), { ...view(t), in: [] }, who, 20));
    // Every line fits: two lines at the size they are set in, one for the title.
    for (const crossing of [2, 3, 5, 6]) {
      until(t, "pick", crossing);
      const hint = lines.pickHint(view(t, "p1"), view(t), who, 20);
      expect(ems(hint), hint).toBeLessThanOrEqual(48);
    }
  });

  it("sends a phone nothing before the bridge that it wouldn't get beside a TV", () => {
    const [t, tv] = [alone(3), table(3)];
    for (const game of [t, tv]) {
      game.move("p1", { type: "take", what: nth(game, 0) });
      game.move("p2", { type: "take", what: nth(game, 4) });
    }
    for (const me of ["p1", "p2", "p3", null]) {
      expect(view(t, me).show).toBeUndefined();
      expect(view(t, me)).toEqual(view(tv, me));
    }
  });
});
