import { describe, expect, it } from "vitest";
import { pickOne, seededRng, type Rng } from "@/game/rng";
import { TOPICS, topic } from "@/games/pineapple/content";
import { drawCards, drawDeck } from "@/games/pineapple/deck";
import {
  cardsFor,
  decide,
  fate,
  HOLD_SECONDS,
  landing,
  LAST_CALL,
  LAST_TIMES,
  outTimes,
  rulingTimes,
  tipping,
  TIP_TIMES,
  tipsAt,
  type Coaster,
  type How,
  type Reason,
} from "@/games/pineapple/engine";
import meta from "@/games/pineapple/meta";
import rules, { type State, type View } from "@/games/pineapple/rules";
import { fallLine, holdLine, hushLine, judgeLine, rulingLine, sealLine, storyLines, stubborn, stubbornLine, thinkingLine, tipLine, tipRule, underLine, type Tale } from "@/games/pineapple/told";
import { TestTable } from "../hub/harness";

type Answers = Record<string, number>;
const table = (people: number, options = {}) => new TestTable(meta, rules, { people, seed: 5, pocket: true, options });
const state = (t: TestTable) => t.table.state as State;
const view = (t: TestTable, me: string | null = null) => t.view(me).view as View;
const mine = (t: TestTable, me: string) => view(t, me).mine!;
const put = (t: TestTable, at: Answers) => Object.entries(at).forEach(([id, card]) => t.move(id, { type: "put", card }));
const vote = (t: TestTable, at: Answers) => Object.entries(at).forEach(([id, card]) => t.move(id, { type: "vote", card }));
/** Runs the clocks until this phase is on. */
const to = (t: TestTable, phase: State["phase"]) => {
  for (let i = 0; state(t).phase !== phase; i++) if (i > 60 || !t.pass()) throw new Error(`no ${phase}, stuck at ${t.step}`);
};
/** Four people, one card each, and the first vote is open. */
const four = () => {
  const t = table(4);
  put(t, { p1: 0, p2: 1, p3: 2, p4: 3 });
  to(t, "vote");
  return t;
};
/** Two are left, 0 and 1, and it is last call. `at` is who is where, and since how many cards were up. */
const lastCall = (people: number, at: Record<string, [card: number, pays: number]>, n = 1) => {
  const t = table(people);
  put(t, Object.fromEntries(Object.keys(at).map((id, i) => [id, i % 6])));
  to(t, "vote");
  const s = state(t);
  s.n = n;
  s.up = [0, 1, 2];
  s.coasters = Object.fromEntries(Object.entries(at).map(([id, [card, pays]]) => [id, { card, pays }]));
  s.paths = {};
  vote(t, Object.fromEntries(s.missed ? Array.from({ length: people }, (_, i) => [`p${i + 1}`, 2]) : []));
  to(t, "call");
  return t;
};

describe("the rules in words", () => {
  it("puts six cards on the bar, and eight when there are only two of us", () => {
    expect([2, 3, 4, 8].map((n) => view(table(n)).cards.length)).toEqual([8, 6, 6, 6]);
  });

  it("lets everybody put a coaster under one card, and change their mind until time is up", () => {
    const t = table(3);
    put(t, { p1: 0 });
    put(t, { p1: 4 });
    expect(mine(t, "p1").coaster).toEqual({ card: 4, pays: 6 });
    expect(view(t).in).toEqual(["p1"]);
  });

  it("goes on two seconds after everybody has answered", () => {
    const t = table(3);
    put(t, { p1: 0, p2: 1 });
    expect(view(t).go).toBe(false);
    put(t, { p3: 2 });
    expect(view(t).go).toBe(true);
    const at = t.now;
    to(t, "vote");
    expect(t.now - at).toBeLessThan(3500);
  });

  it("tips a card over when too many of us are under it, and they have to move", () => {
    expect([2, 3, 4, 5, 6, 7, 8].map(tipsAt)).toEqual([2, 3, 3, 4, 4, 5, 5]);
    const t = table(4);
    put(t, { p1: 2, p2: 2, p3: 2, p4: 5 });
    to(t, "tip");
    expect(view(t).tip).toEqual({ card: 2, coasters: 3 });
    to(t, "vote");
    expect(view(t).up).toEqual([0, 1, 3, 4, 5]);
    expect(mine(t, "p1")).toMatchObject({ coaster: null, free: true, lost: 2 });
    expect(mine(t, "p4")).toMatchObject({ coaster: { card: 5, pays: 6 }, free: false, lost: null });
  });

  it("leaves a card standing with exactly half of us under it", () => {
    const t = table(4);
    put(t, { p1: 2, p2: 2, p3: 4, p4: 4 });
    to(t, "vote");
    expect(view(t).up).toHaveLength(6);
  });

  it("throws out what has the most votes", () => {
    const t = four();
    vote(t, { p1: 5, p2: 5, p3: 4, p4: 0 });
    to(t, "out");
    expect(view(t).out).toMatchObject({ how: "most", out: [5], counts: [1, 0, 0, 0, 1, 2], under: 0, tip: null });
    to(t, "vote");
    expect(view(t)).toMatchObject({ up: [0, 1, 2, 3, 4], round: 2, worth: 5, old: [1, 0, 0, 0, 1, 0] });
  });

  it("throws out both when two are tied", () => {
    const t = four();
    vote(t, { p1: 5, p2: 5, p3: 4, p4: 4 });
    to(t, "out");
    expect(view(t).out).toMatchObject({ how: "pair", out: [4, 5] });
  });

  it("lets the towel take two when more than two are tied", () => {
    const t = four();
    vote(t, { p1: 5, p2: 4, p3: 3, p4: 2 });
    to(t, "out");
    const out = view(t).out!;
    expect(out).toMatchObject({ how: "towel", tied: [2, 3, 4, 5] });
    expect(out.out).toHaveLength(2);
  });

  it("never lets a tie take the last two", () => {
    for (let seed = 1; seed < 30; seed++) {
      const f = fate([0, 1], [0, 1, 4], 6, seededRng(seed));
      expect(f).toMatchObject({ how: "towel", tied: [0, 1] });
      expect(f.out).toHaveLength(1);
      expect([0, 1]).toContain(f.out[0]);
    }
  });

  it("lets the towel take one when nobody votes", () => {
    const f = fate([], [1, 2, 4], 6, seededRng(3));
    expect(f).toMatchObject({ how: "nobody", tied: [], counts: [0, 0, 0, 0, 0, 0] });
    expect(f.out).toHaveLength(1);
  });

  it("lets you put your coaster under another card only when yours is gone, for less", () => {
    const t = four();
    expect(t.move("p1", { type: "put", card: 4 }, { quiet: true })).toMatchObject({ ok: false, message: "Yours is still standing. The coaster stays." });
    vote(t, { p1: 1, p2: 0, p3: 0, p4: 0 });
    to(t, "out");
    expect(view(t).out!.under).toBe(1);
    to(t, "vote");
    expect(mine(t, "p1")).toMatchObject({ coaster: null, free: true, lost: 0 });
    put(t, { p1: 4 });
    put(t, { p1: 5 });
    expect(mine(t, "p1").coaster).toEqual({ card: 5, pays: 5 });
    expect(mine(t, "p2").coaster).toEqual({ card: 1, pays: 6 });
  });

  it("tips a card over as well when people have moved there after a vote", () => {
    const t = four();
    vote(t, { p1: 1, p2: 0, p3: 0, p4: 0 });
    to(t, "out");
    to(t, "vote");
    state(t).coasters.p2 = { card: 3, pays: 6 };
    put(t, { p1: 3 });
    vote(t, { p1: 5, p2: 5, p3: 5, p4: 5 });
    to(t, "out");
    expect(view(t).out).toMatchObject({ out: [5], under: 0, tip: { card: 3, coasters: 3 } });
    expect(view(t).out!.times.tip).toBeGreaterThan(view(t).out!.times.under);
    to(t, "vote");
    expect(view(t).up).toEqual([1, 2, 4]);
    expect(["p1", "p2", "p4"].map((id) => mine(t, id).coaster)).toEqual([null, null, null]);
  });

  it("stops voting when two are left, and nothing tips over any more", () => {
    const t = lastCall(4, { p1: [0, 6], p2: [0, 6], p3: [0, 5], p4: [1, 6] });
    expect(view(t)).toMatchObject({ phase: "call", up: [0, 1], worth: 2 });
    expect(t.move("p1", { type: "vote", card: 1 }, { quiet: true }).ok).toBe(false);
    expect(tipping([0, 0, 0], [0, 1], 3)).toBe(null);
  });

  it("lets you stay at last call for what you had, or go over for two", () => {
    const t = lastCall(4, { p1: [0, 6], p2: [0, 6], p3: [0, 5], p4: [1, 6] });
    expect(mine(t, "p1").stay).toBe(6);
    put(t, { p1: 1 });
    expect(mine(t, "p1").coaster).toEqual({ card: 1, pays: 2 });
    put(t, { p1: 0 });
    expect(mine(t, "p1").coaster).toEqual({ card: 0, pays: 6 });
    put(t, { p4: 0 });
    to(t, "ruling");
    expect(view(t).ruling).toMatchObject({ winner: 0, why: "more", gained: { p1: 6, p2: 6, p3: 5, p4: 2 } });
  });

  it("counts silence at last call as staying", () => {
    const t = lastCall(3, { p1: [0, 6], p2: [0, 4], p3: [1, 6] });
    to(t, "ruling");
    expect(view(t).ruling).toMatchObject({ winner: 0, gained: { p1: 6, p2: 4, p3: 0 }, walked: [] });
  });

  it("gives a tie at last call to whoever was there first", () => {
    const t = lastCall(2, { p1: [0, 4], p2: [1, 8] });
    to(t, "ruling");
    expect(view(t).ruling).toMatchObject({ winner: 1, why: "first", first: ["p2"], gained: { p1: 0, p2: 8 } });
  });

  it("flips a coin only when nothing is between them, or nobody is under either", () => {
    const seen = new Set<string>();
    for (let seed = 1; seed < 30; seed++) {
      const level = decide({ a: { card: 2, pays: 6 }, b: { card: 5, pays: 6 } }, [2, 5], ["a", "b"], 1, seededRng(seed));
      const empty = decide({}, [2, 5], ["a", "b"], 1, seededRng(seed));
      expect([level.why, empty.why, empty.lift]).toEqual(["coin", "empty", []]);
      expect(Object.values(empty.gained)).toEqual([0, 0]);
      seen.add(`${level.winner}`);
    }
    expect([...seen].sort()).toEqual(["2", "5"]);
  });

  it("remembers who left the winner at last call", () => {
    const t = lastCall(4, { p1: [0, 6], p2: [0, 6], p3: [0, 5], p4: [1, 4] });
    put(t, { p1: 1 });
    to(t, "ruling");
    expect(view(t).ruling).toMatchObject({ winner: 0, walked: ["p1"], gained: { p1: 0 } });
    expect(view(t).ruling!.paths.p1).toEqual([{ card: 0, pays: 6 }, { card: 1, pays: 2 }]);
  });

  it("pays double for the last ruling", () => {
    const t = lastCall(3, { p1: [0, 6], p2: [0, 4], p3: [1, 6] }, 3);
    expect(view(t).times).toBe(LAST_TIMES);
    to(t, "ruling");
    expect(view(t).ruling!.gained).toEqual({ p1: 12, p2: 8, p3: 0 });
  });

  it("hangs every ruling on the wall, and the last one is the certificate", () => {
    const t = table(3).play();
    const v = view(t);
    expect(v.phase).toBe("over");
    expect(v.wall).toHaveLength(3);
    expect(v.wall[2]).toEqual({ title: v.title, winner: v.cards[v.ruling!.winner], against: v.ruling!.against });
  });

  it("pays at the end of the show, not before it", () => {
    const t = lastCall(3, { p1: [0, 6], p2: [0, 4], p3: [1, 6] });
    to(t, "ruling");
    expect(view(t).scores).toEqual({ p1: 0, p2: 0, p3: 0 });
    to(t, "table");
    expect(view(t).scores).toEqual({ p1: 6, p2: 4, p3: 0 });
  });
});

describe("late and early", () => {
  it("still counts a vote that arrives just after time is up", () => {
    const t = four();
    vote(t, { p1: 5, p2: 5 });
    const step = t.step;
    to(t, "lock");
    expect(t.step).toBe(step);
    t.move("p3", { type: "vote", card: 4 }, { step });
    t.move("p4", { type: "vote", card: 4 }, { step });
    to(t, "out");
    expect(view(t).out!.counts).toEqual([0, 0, 0, 0, 2, 2]);
  });

  it("turns away what comes too late, comes too early, or is meant for something gone", () => {
    const t = table(4);
    expect(t.move("p1", { type: "vote", card: 1 }, { quiet: true })).toMatchObject({ ok: false, message: "Nobody is voting right now." });
    expect(t.move("p1", { type: "put", card: 7 }, { quiet: true })).toMatchObject({ ok: false, message: "That one is gone." });
    put(t, { p1: 0, p2: 1, p3: 2, p4: 3 });
    to(t, "vote");
    const step = t.step;
    vote(t, { p1: 5, p2: 5, p3: 5, p4: 5 });
    to(t, "out");
    expect(t.move("p1", { type: "vote", card: 1 }, { quiet: true })).toMatchObject({ ok: false });
    to(t, "vote");
    expect(t.move("p1", { type: "vote", card: 1 }, { step, quiet: true }).ok).toBe(false);
    expect(t.move("p1", { type: "vote", card: 5 }, { quiet: true })).toMatchObject({ ok: false, message: "That one is gone." });
    expect(state(t).votes).toEqual({});
  });

  it("keeps the last answer of whoever taps twice", () => {
    const t = four();
    vote(t, { p1: 5 });
    vote(t, { p1: 4, p2: 4, p3: 4, p4: 4 });
    to(t, "out");
    expect(view(t).out).toMatchObject({ out: [4], counts: [0, 0, 0, 0, 4, 0] });
  });
});

describe("people come and go", () => {
  it("stops waiting for a phone after two misses in a row, and waits again after one tap", () => {
    const t = four();
    vote(t, { p1: 5, p2: 5, p3: 5 });
    to(t, "out");
    to(t, "vote");
    expect(view(t).away).toEqual([]);
    vote(t, { p1: 4, p2: 4, p3: 4 });
    to(t, "out");
    to(t, "vote");
    expect(view(t).away).toEqual(["p4"]);
    vote(t, { p1: 3, p2: 0, p3: 1 });
    expect(view(t).go).toBe(true);
    vote(t, { p4: 0 });
    expect(view(t).away).toEqual([]);
  });

  it("doesn't call anybody away who only got around to the coaster", () => {
    const t = table(2);
    put(t, { p1: 0, p2: 1 });
    to(t, "vote");
    vote(t, { p1: 5, p2: 0 });
    to(t, "out");
    to(t, "vote");
    put(t, { p1: 3 });
    vote(t, { p2: 7 });
    to(t, "out");
    expect(view(t).away).toEqual([]);
  });

  it("waits when one of two is away, because nobody rules alone, and goes on with a tap", () => {
    const t = table(2);
    put(t, { p1: 0, p2: 1 });
    to(t, "vote");
    vote(t, { p1: 5 });
    to(t, "hold");
    expect(view(t)).toMatchObject({ away: ["p2"], asks: "vote" });
    expect(rules.waiting(state(t))).toEqual(["p2"]);
    t.move("p2", { type: "back" });
    expect(view(t)).toMatchObject({ phase: "vote", away: [] });
    expect(mine(t, "p2").coaster).toEqual({ card: 1, pays: 8 });
  });

  it("closes the bar when nobody comes back", () => {
    const t = table(2);
    const at = t.now;
    while (!t.over) t.pass();
    expect(view(t)).toMatchObject({ phase: "over", wall: [], ruling: null });
    expect((t.now - at) / 1000).toBeGreaterThan(HOLD_SECONDS);
    expect(t.table.results!.places.map((x) => x.place)).toEqual([1, 1]);
  });

  it("takes the coaster and the vote of whoever leaves along, and doesn't wait for them", () => {
    const t = four();
    vote(t, { p1: 5, p2: 5, p4: 0 });
    t.leave("p4");
    expect(view(t).go).toBe(false);
    vote(t, { p3: 4 });
    expect(view(t).go).toBe(true);
    to(t, "out");
    expect(view(t).out!.counts).toEqual([0, 0, 0, 0, 1, 2]);
    expect(state(t).coasters.p4).toBeUndefined();
  });

  it("ends when only one of us is left", () => {
    const t = four();
    for (const id of ["p2", "p3", "p4"]) t.leave(id);
    expect(t.over).toBe(true);
  });

  it("lets somebody who comes late sit down level with whoever is last, and join in at once", () => {
    const t = four();
    state(t).scores = { p1: 9, p2: 4, p3: 12, p4: 6 };
    t.arrive("p5");
    expect(view(t).scores.p5).toBe(4);
    expect(view(t).thinking).toContain("p5");
    put(t, { p5: 5 });
    expect(mine(t, "p5").coaster).toEqual({ card: 5, pays: 6 });
  });
});

describe("secrets", () => {
  /** Everything that anybody but these people could notice. */
  const outside = (t: TestTable, me: string | null = null) => JSON.stringify([view(t, me), t.step, rules.waiting(state(t)), rules.scores!(state(t)), t.table.clock]);

  it("looks the same from outside wherever the coasters are", () => {
    const [a, b] = [table(4), table(4)];
    put(a, { p1: 0, p2: 1, p3: 2, p4: 3 });
    put(b, { p1: 5, p2: 5, p3: 2, p4: 4 });
    expect(outside(a)).toBe(outside(b));
    to(a, "vote");
    to(b, "vote");
    expect(outside(a)).toBe(outside(b));
    expect(outside(a, "p3")).toBe(outside(b, "p3"));
  });

  it("tells how many coasters were under a card, never whose, and never who voted", () => {
    const [a, b] = [table(4), table(4)];
    put(a, { p1: 0, p2: 1, p3: 2, p4: 3 });
    put(b, { p1: 1, p2: 0, p3: 2, p4: 3 });
    for (const t of [a, b]) to(t, "vote");
    vote(a, { p1: 1, p2: 0, p3: 0, p4: 5 });
    vote(b, { p1: 0, p2: 5, p3: 0, p4: 1 });
    for (const t of [a, b]) {
      to(t, "out");
      expect(view(t).out!.under).toBe(1);
    }
    expect(outside(a)).toBe(outside(b));
    expect(outside(a, "p3")).toBe(outside(b, "p3"));
    for (const t of [a, b]) to(t, "vote");
    // Somebody looks for another card now. Nothing shows that, not even when they have found it.
    put(a, { p1: 4 });
    expect(outside(a)).toBe(outside(b));
    expect(outside(a, "p3")).toBe(outside(b, "p3"));
  });

  it("doesn't tell who has gone over at last call", () => {
    const at: Record<string, [number, number]> = { p1: [0, 6], p2: [0, 6], p3: [1, 5], p4: [1, 6] };
    const [a, b] = [lastCall(4, at), lastCall(4, at)];
    put(a, { p1: 0 });
    put(b, { p1: 1 });
    expect(outside(a)).toBe(outside(b));
  });

  it("shows my own secrets to me alone", () => {
    const t = four();
    vote(t, { p1: 5 });
    expect(view(t).mine).toBeUndefined();
    expect(mine(t, "p1")).toEqual({ coaster: { card: 0, pays: 6 }, free: false, vote: 5, stay: null, said: false, lost: null });
    expect(mine(t, "p2").vote).toBe(null);
  });
});

describe("the show", () => {
  it("lands the vote that does it last", () => {
    expect(landing([1, 0, 3, 2], [2])).toEqual([0, 3, 2, 3, 2, 2]);
    expect(landing([2, 0, 2, 1], [0, 2])).toEqual([3, 0, 2, 0, 2]);
    expect(landing([0, 0], [1])).toEqual([]);
  });

  it("brings the coasters out in turns, the losing side first", () => {
    const c = (card: number): Coaster => ({ card, pays: 6 });
    const d = decide({ a: c(1), b: c(1), c: c(1), d: c(4) }, [1, 4], ["a", "b", "c", "d"], 1, seededRng(1));
    expect(d.lift).toEqual([{ id: "d", card: 4 }, { id: "a", card: 1 }, { id: "b", card: 1 }, { id: "c", card: 1 }]);
  });

  it("goes in order, leaves time to read, and is never long", () => {
    const rising = (xs: (number | null)[]) => xs.filter((x) => x !== null).every((x, i, all) => i === 0 || x >= all[i - 1]! + 0.2);
    for (const how of ["most", "pair", "towel", "nobody"] as How[])
      for (let votes = how === "nobody" ? 0 : 1; votes <= (how === "nobody" ? 0 : 8); votes++)
        for (const tips of [false, true]) {
          const o = outTimes(votes, how, tips);
          expect(rising([...o.votes, o.hush, o.fall, o.under, o.rock, o.tip, o.end])).toBe(true);
          expect(o.end).toBeLessThan(11);
          expect(o.end - (o.tip ?? o.under)).toBeGreaterThan(1.99);
        }
    for (const why of ["more", "first", "coin", "empty"] as Reason[])
      for (let n = 0; n <= 8; n++) {
        const r = rulingTimes({ why, lift: Array.from({ length: n }, (_, i) => ({ id: `p${i}`, card: 0 })) });
        expect(rising([...r.lift, r.hush, r.judge, r.fall, r.official, r.points, r.end])).toBe(true);
        expect(r.end).toBeLessThan(14);
      }
    expect(rising([TIP_TIMES.rock, TIP_TIMES.tip, TIP_TIMES.end])).toBe(true);
  });
});

describe("what is said", () => {
  const name = (id: string) => ({ a: "Ana", b: "Bo", c: "Cy", d: "Dee", me: "you" })[id] ?? id;

  it("says how many are too many", () => {
    expect([2, 3, 4, 8].map(tipRule)).toEqual([
      "Both of you under the same one, and it tips over.",
      "All three of you under the same one, and it tips over.",
      "Three coasters under the same one, and it tips over.",
      "Five coasters under the same one, and it tips over.",
    ]);
  });

  it("is right about votes, ties and the towel", () => {
    const of = (votes: number[], up: number[]) => hushLine(fate(votes, up, 6, seededRng(1)));
    expect(of([1, 1, 2], [0, 1, 2, 3])).toBe(null);
    expect(of([1, 2], [0, 1, 2, 3])).toBe("A tie takes two.");
    expect(of([1, 2], [0, 1, 2])).toBe("A tie. The towel takes one.");
    expect(of([0, 1, 2], [0, 1, 2, 3])).toBe("Three of them tied. The towel takes two.");
    expect(of([], [0, 1, 2])).toBe("Nobody voted. The towel takes one.");
  });

  it("is right about what was under it, with nobody, one, two and everybody", () => {
    expect(underLine(0, 1, 4)).toBe("Nobody was under it.");
    expect(underLine(0, 2, 4)).toBe("Nobody was under either.");
    expect(underLine(1, 1, 4)).toBe("One coaster under it. Whose?");
    expect(underLine(1, 1, 2)).toBe("One coaster under it.");
    expect(underLine(2, 2, 5)).toBe("Two coasters under them.");
    expect(underLine(2, 2, 2)).toBe("Every single coaster was under them.");
    expect(tipLine("Olives", 2, 2)).toBe("You were both under Olives. It tips over.");
    expect(tipLine("E.T.", 3, 3)).toBe("Everybody was under E.T. It tips over.");
    expect(tipLine("Olives", 3, 4)).toBe("Three coasters under Olives. It tips over.");
    expect(fallLine(["Olives"])).toBe("That's it for Olives.");
    expect(fallLine(["Olives", "Jeopardy!"])).toBe("That's it for Olives and Jeopardy!");
  });

  it("is right about why this one", () => {
    const of = (at: Record<string, [number, number]>, here: number) => {
      const ids = Object.keys(at);
      return judgeLine(decide(Object.fromEntries(ids.map((id) => [id, { card: at[id][0], pays: at[id][1] }])), [0, 1], ids, 1, seededRng(1)), here, name);
    };
    expect(of({ a: [0, 6], b: [0, 6], c: [1, 6] }, 3)).toBe("Two to one.");
    expect(of({ a: [0, 6], b: [0, 6] }, 4)).toBe("Two to nothing.");
    expect(of({ a: [0, 6], b: [0, 6] }, 2)).toBe("Both of you. No contest.");
    expect(of({ a: [0, 6], b: [0, 6], c: [0, 2] }, 3)).toBe("Everybody. No contest.");
    expect(of({ me: [0, 6], b: [1, 5] }, 2)).toBe("One each. You got there first.");
    expect(of({ a: [0, 6], b: [0, 6], c: [1, 5], d: [1, 4] }, 4)).toBe("Two each. Ana and Bo got there first.");
    expect(of({ a: [0, 6], b: [1, 6] }, 2)).toBe("One each. A coin decides.");
    expect(of({}, 3)).toBe("Nobody is under either one. A coin decides.");
  });

  it("tells the best two things about a topic, and only true ones", () => {
    const cards = ["Pineapple", "Olives", "Ham", "Basil", "Onions", "Corn"];
    const at = (...xs: [number, number][]): Coaster[] => xs.map(([card, pays]) => ({ card, pays }));
    const tale = (t: Partial<Tale>): string[] => {
      const paths = t.paths ?? {};
      const here = t.here ?? Object.keys(paths);
      const gained = Object.fromEntries(here.map((id) => [id, paths[id]?.at(-1)?.card === 0 ? paths[id].at(-1)!.pays : 0]));
      return storyLines({ cards, winner: 0, paths, walked: [], against: 0, tipped: [], gained, here, ...t }, name);
    };
    expect(tale({ paths: { a: at([0, 6]), b: at([1, 6]), c: at([2, 6], [0, 4]) } })).toEqual(["Only Ana believed in Pineapple from the start."]);
    expect(tale({ paths: { me: at([0, 6]), b: at([1, 6]) } })).toEqual(["Only you believed in Pineapple from the start."]);
    // Came in when one had gone already: that isn't the start.
    expect(tale({ paths: { a: at([0, 5]), b: at([1, 6]) } })).toEqual(["Nobody started out under Pineapple."]);
    expect(tale({ paths: { a: at([0, 6]), b: at([0, 6]), c: at([1, 6]) } })).toEqual([]);
    expect(tale({ paths: { a: at([0, 6], [1, 2]), b: at([0, 6]), c: at([0, 6]) }, walked: ["a"] })).toEqual(["Ana left Pineapple at last call. Bad timing."]);
    expect(tale({ paths: { a: at([1, 6]), b: at([1, 6]), c: at([1, 6]) } })).toEqual(["Nobody gets a point for that.", "Nobody started out under Pineapple."]);
    expect(tale({ paths: { a: at([1, 6], [2, 5], [3, 4], [0, 2]), b: at([0, 6]), c: at([0, 6]) } })).toEqual(["Ana went through four coasters."]);
    expect(tale({ paths: { a: at([0, 6]), b: at([0, 6]), c: at([1, 6]), d: at([1, 6]) }, against: 5, tipped: [2] })).toEqual(["Pineapple took five votes and stayed.", "Ham had too many friends."]);
    expect(tale({ here: ["a", "b"] })).toEqual([]);
  });

  it("knows whom it is waiting for", () => {
    expect(thinkingLine([], name)).toBe(null);
    expect(thinkingLine(["a"], name)).toBe("Ana is still thinking.");
    expect(thinkingLine(["a", "b", "c"], name)).toBe("Ana, Bo and Cy are still thinking.");
    expect(thinkingLine(["a", "b", "c", "d"], name)).toBe(null);
    expect(holdLine(["b"], name)).toBe("Bo is away. Nobody rules alone.");
    expect(holdLine(["a", "b", "c", "d"], name)).toBe("Four of you are away. Nobody rules alone.");
  });

  it("points out what everybody keeps voting against", () => {
    expect(stubborn([3, 2], [1, 2], [0, 1], 4)).toBe(null);
    expect(stubborn([3, 4, 9], [2, 3, 3], [0, 1], 4)).toEqual({ card: 1, votes: 4 });
    expect(stubbornLine("Pineapple", 4)).toBe("Four votes so far against Pineapple. Still here.");
    expect([0, 1, 7].map(sealLine)).toEqual(["Nobody ever voted against it.", "One vote against it. It stayed.", "Seven votes against it. It stayed."]);
  });
});

describe("the topics", () => {
  it("has a hundred and more, each with eight different candidates that fit on a card", () => {
    expect(TOPICS.length).toBeGreaterThanOrEqual(120);
    expect(new Set(TOPICS.map((t) => t.id)).size).toBe(TOPICS.length);
    expect(new Set(TOPICS.map((t) => t.title)).size).toBe(TOPICS.length);
    for (const t of TOPICS) {
      expect(new Set(t.cards.map((c) => c.toLowerCase())).size, t.id).toBe(8);
      expect(t.title.length, t.title).toBeLessThanOrEqual(38);
      for (const c of t.cards) expect(c.length, c).toBeLessThanOrEqual(27);
      for (const text of [t.title, ...t.cards]) {
        expect(text, text).not.toMatch(/[—–\p{Extended_Pictographic}]|^\s|\s$|\s\s/u);
        expect(text, text).toMatch(/^[\p{Lu}\d'"]/u);
      }
      for (const c of t.cards) expect(rulingLine(t.title, c)).toMatch(/[^.!?][.!?]$/);
    }
  });

  it("opens the first evening with the pizza, and the pineapple is on it", () => {
    for (let seed = 1; seed < 20; seed++) {
      expect(drawDeck(seededRng(seed), {}, 3)[0]).toBe("pizza");
      expect(drawCards(topic("pizza"), 6, seededRng(seed))).toContain("Pineapple");
    }
    expect(rulingLine(topic("pizza").title, "Pineapple")).toBe("The best pizza topping is Pineapple.");
  });

  it("takes turns between movies and life, and brings nothing back before all have been on", () => {
    const seen: Record<string, number> = {};
    const all: string[] = [];
    for (let evening = 1; evening <= 20; evening++) {
      const deck = drawDeck(seededRng(evening), seen, 5);
      expect(new Set(deck).size).toBe(5);
      const kinds = deck.map((id) => topic(id).kind);
      for (let i = 1; i < 5; i++) expect(kinds[i]).not.toBe(kinds[i - 1]);
      for (const id of deck) seen[id] = evening;
      all.push(...deck);
    }
    expect(new Set(all).size).toBe(all.length);
  });
});

describe("whole games", () => {
  it("comes to an end with two, with three and with eight, and settles everything", () => {
    for (const people of [2, 3, 8]) {
      const t = table(people, { topics: 5 }).play();
      expect(view(t).wall).toHaveLength(5);
      expect(Object.keys(view(t).scores)).toHaveLength(people);
    }
  });

  it("shares a place between people with the same score", () => {
    const t = lastCall(4, { p1: [0, 6], p2: [0, 6], p3: [1, 6], p4: [0, 5] }, 3);
    to(t, "over");
    expect(t.table.results!.places.map((x) => [x.id, x.place, x.score])).toEqual([["p1", 1, 12], ["p2", 1, 12], ["p4", 3, 10], ["p3", 4, 0]]);
  });
});

/* ------------------------------------------------------------------ */
/* Whether the numbers still work                                      */
/* ------------------------------------------------------------------ */

/**
 * People, roughly: everybody has a taste of their own on top of what is popular
 * anyway, an idea of what the others like that is often wrong, and one habit.
 * "sensible" stays off the favorite and goes for what the others may be under.
 */
type Habit = "sensible" | "popular" | "honest" | "whatever" | "asleep";
interface Told {
  topics: number;
  tips: number;
  stubborn: number;
  coins: number;
  /** Games in which somebody led alone before the last topic, and how often that person won. */
  led: number;
  held: number;
}
const bell = (r: Rng) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
const best = (cards: readonly number[], score: (card: number) => number) => cards.map((c) => [score(c), c]).reduce((a, b) => (b[0] > a[0] ? b : a))[1];

function playTopic(habits: readonly Habit[], times: number, r: Rng, told: Told): number[] {
  const n = habits.length;
  const cards = cardsFor(n);
  const all = Array.from({ length: cards }, (_, i) => i);
  const ids = habits.map((_, p) => `p${p}`);
  const loved = all.map(() => 0.7 * bell(r));
  const taste = ids.map(() => loved.map((x) => x + bell(r)));
  const hunch = ids.map(() => loved.map((x) => x + 0.5 * bell(r)));
  const guess = ids.map((_, p) => taste.map((of, q) => (q === p ? [] : of.map((x) => Math.exp(1.3 * (0.7 * x + 0.9 * bell(r)))))));
  const at: (Coaster | null)[] = ids.map(() => null);
  const old = all.map(() => 0);
  const rounds = all.map(() => 0);
  let up = all;
  /** How many others somebody expects under each card. */
  const company = (p: number): number[] => {
    const sums = all.map(() => 0);
    for (const odds of guess[p]) {
      if (!odds.length) continue;
      let whole = 0;
      for (const c of up) whole += odds[c];
      for (const c of up) sums[c] += odds[c] / whole;
    }
    return sums;
  };
  const down = (p: number) => {
    const favorite = best(up, (c) => hunch[p][c]);
    if (habits[p] === "whatever") at[p] = { card: pickOne(up, r), pays: up.length };
    else if (habits[p] === "popular") at[p] = { card: favorite, pays: up.length };
    else if (habits[p] === "sensible") at[p] = { card: best(up, (c) => 0.6 * taste[p][c] + 0.45 * hunch[p][c] - 0.35 * old[c] - (c === favorite ? 0.8 : 0)), pays: up.length };
    else if (habits[p] === "honest" || up.length === cards) at[p] = { card: best(up, (c) => taste[p][c]), pays: up.length };
  };
  const gone = (card: number) => at.forEach((c, p) => c?.card === card && (at[p] = null));
  const crowd = (left: readonly number[]) => {
    const card = tipping(at.flatMap((c) => (c ? [c.card] : [])), left, n);
    if (card === null) return left;
    told.tips++;
    gone(card);
    return left.filter((c) => c !== card);
  };
  told.topics++;
  ids.forEach((_, p) => down(p));
  up = [...crowd(up)];
  let remarked = false;
  while (up.length > LAST_CALL) {
    ids.forEach((_, p) => at[p] ?? down(p));
    remarked ||= stubborn(old, rounds, up, n) !== null;
    const votes = ids.flatMap((_, p) => {
      const free = up.filter((c) => c !== at[p]?.card);
      if (habits[p] === "asleep") return [];
      if (habits[p] === "whatever") return [pickOne(free, r)];
      if (habits[p] === "honest") return [best(free, (c) => -taste[p][c] + 0.4 * bell(r))];
      const others = company(p);
      return [best(free, (c) => others[c] * 0.9 + (n > 2 ? 0.2 * old[c] : 0) - 0.05 * hunch[p][c] + 0.35 * bell(r))];
    });
    const f = fate(votes, up, cards, r);
    f.out.forEach(gone);
    const left = up.filter((c) => !f.out.includes(c));
    for (const c of left) {
      old[c] += f.counts[c];
      if (f.counts[c]) rounds[c]++;
    }
    up = [...crowd(left)];
  }
  if (remarked || stubborn(old, rounds, up, n)) told.stubborn++;
  ids.forEach((_, p) => {
    if (habits[p] === "asleep") return;
    if (habits[p] === "whatever" || !at[p]) at[p] = { card: pickOne(up, r), pays: up.length };
    else if (habits[p] !== "honest") {
      const [mine, other] = [at[p]!.card, up.find((c) => c !== at[p]!.card)!];
      const others = company(p);
      if (others[other] - others[mine] + 0.4 * bell(r) > 2) at[p] = { card: other, pays: up.length };
    }
  });
  const d = decide(Object.fromEntries(ids.flatMap((id, p) => (at[p] ? [[id, at[p]]] : []))), up, ids, times, r);
  if (d.why === "coin") told.coins++;
  return ids.map((id) => d.gained[id]);
}

/** How many times a fair share of the wins the first person gets with this habit, among people with these. */
function fairShares(habit: Habit, crowd: readonly Habit[], people: number, games: number, told: Told): number {
  const r = seededRng(people * 31 + 7);
  let wins = 0;
  for (let g = 0; g < games; g++) {
    const habits: Habit[] = [habit, ...Array.from({ length: people - 1 }, () => pickOne(crowd, r))];
    const scores = habits.map(() => 0);
    let lead: number[] = [];
    for (let n = 1; n <= 3; n++) {
      if (n === 3) lead = scores.flatMap((x, i) => (x === Math.max(...scores) ? [i] : []));
      playTopic(habits, n === 3 ? LAST_TIMES : 1, r, told).forEach((x, i) => (scores[i] += x));
    }
    const top = Math.max(...scores);
    const first = scores.flatMap((x, i) => (x === top ? [i] : []));
    if (first.includes(0)) wins += 1 / first.length;
    if (lead.length === 1) {
      told.led++;
      if (first.includes(lead[0])) told.held += 1 / first.length;
    }
  }
  return (wins / games) * people;
}

describe("the numbers", () => {
  it("rewards thinking about each other, keeps the obvious card in its place, and stays open to the end", () => {
    const usual: Habit[] = ["sensible", "honest", "sensible", "honest", "whatever"];
    const shares: Record<string, number[]> = { sensible: [], popular: [], whatever: [], asleep: [] };
    const held: number[] = [];
    for (const people of [2, 3, 4, 6, 8]) {
      const told: Told = { topics: 0, tips: 0, stubborn: 0, coins: 0, led: 0, held: 0 };
      for (const habit of ["sensible", "whatever", "asleep"] as const) shares[habit].push(fairShares(habit, usual, people, 100, told));
      const often = { tips: told.tips / told.topics, stubborn: told.stubborn / told.topics, coins: told.coins / told.topics };
      held.push(told.held / told.led);
      // When half of us go for the obvious card, it is no better than anything else.
      shares.popular.push(fairShares("popular", ["popular", "sensible"], people, 100, told));

      // Something tips over in every third topic, with three of us less often, because it takes all three.
      expect(often.tips, `tips with ${people}`).toBeGreaterThan(people === 3 ? 0.05 : 0.2);
      expect(often.tips, `tips with ${people}`).toBeLessThan(0.6);
      // "Still here": from four people on about once in a game, and not every time.
      if (people >= 4) expect(often.stubborn, `stubborn with ${people}`).toBeGreaterThan(0.18);
      expect(often.stubborn, `stubborn with ${people}`).toBeLessThan(0.65);
      expect(often.coins, `coins with ${people}`).toBeLessThan(0.25);
    }
    const mean = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
    expect(mean(shares.sensible)).toBeGreaterThan(1.15);
    expect(mean(shares.popular)).toBeLessThan(1.2);
    expect(mean(shares.whatever)).toBeLessThan(0.4);
    expect(mean(shares.asleep)).toBeLessThan(0.5);
    // Whoever leads alone before the last topic wins more often than not, and not nearly always.
    expect(held[0]).toBeLessThan(0.93);
    expect(mean(held.slice(2))).toBeGreaterThan(0.35);
    expect(mean(held.slice(2))).toBeLessThan(0.68);
  });
});
