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
  LEAST,
  outTimes,
  rulingTimes,
  slideTo,
  tipping,
  TIP_TIMES,
  tipsAt,
  worth,
  type Coaster,
  type How,
  type Reason,
} from "@/games/pineapple/engine";
import meta from "@/games/pineapple/meta";
import rules, { type State, type View } from "@/games/pineapple/rules";
import {
  fallLine,
  heldLine,
  holdLine,
  hushLine,
  judgeLine,
  restLine,
  rulingLine,
  sealLine,
  storyLines,
  stubborn,
  stubbornLine,
  thinkingLine,
  tipLine,
  tipRule,
  underLine,
  type Held,
  type Tale,
} from "@/games/pineapple/told";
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
/** Two are left, 0 and 1, and it is last call. `at` is who is where, and how many cards were up when that coaster got there. */
const lastCall = (people: number, at: Record<string, [card: number, stood: number]>, n = 1) => {
  const t = table(people);
  put(t, Object.fromEntries(Object.keys(at).map((id, i) => [id, i % 6])));
  to(t, "vote");
  const s = state(t);
  s.n = n;
  s.up = [0, 1, 2];
  s.coasters = Object.fromEntries(Object.entries(at).map(([id, [card, stood]]) => [id, { card, pays: worth(stood), since: s.cards.length - stood }]));
  s.paths = {};
  vote(t, Object.fromEntries(Array.from({ length: people }, (_, i) => [`p${i + 1}`, 2])));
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
    expect(mine(t, "p1").coaster).toEqual({ card: 4, pays: 6, since: 0 });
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

  it("tips a card over when too many of us are under it, and their coasters slide on", () => {
    expect([2, 3, 4, 5, 6, 7, 8].map(tipsAt)).toEqual([2, 3, 3, 4, 4, 5, 5]);
    const t = table(4);
    put(t, { p1: 2, p2: 2, p3: 2, p4: 5 });
    to(t, "tip");
    expect(view(t).tip).toEqual({ card: 2, coasters: 3, here: 4 });
    to(t, "vote");
    expect(view(t)).toMatchObject({ up: [0, 1, 3, 4, 5], moved: true });
    for (const id of ["p1", "p2", "p3"]) {
      expect(mine(t, id)).toMatchObject({ coaster: { pays: 5, since: 1 }, lost: 2 });
      expect(view(t).up).toContain(mine(t, id).coaster!.card);
    }
    expect(mine(t, "p4")).toMatchObject({ coaster: { card: 5, pays: 6, since: 0 }, lost: null });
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
    expect(view(t).out).toMatchObject({ how: "most", out: [5], counts: [1, 0, 0, 0, 1, 2], under: 0, here: 4 });
    to(t, "vote");
    expect(view(t)).toMatchObject({ up: [0, 1, 2, 3, 4], round: 2, moved: false, old: [1, 0, 0, 0, 1, 0] });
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

  it("asks everybody for a vote and nothing else, and slides the coaster of whoever has lost theirs under another card, for less", () => {
    const t = four();
    expect(t.move("p1", { type: "put", card: 4 }, { quiet: true })).toMatchObject({ ok: false, message: "Not now. Vote one out." });
    vote(t, { p1: 1, p2: 0, p3: 0, p4: 0 });
    to(t, "out");
    expect(view(t).out!.under).toBe(1);
    to(t, "vote");
    expect(view(t).moved).toBe(true);
    expect(mine(t, "p1")).toMatchObject({ coaster: { pays: 5, since: 1 }, lost: 0 });
    expect(view(t).up).toContain(mine(t, "p1").coaster!.card);
    expect(mine(t, "p2").coaster).toEqual({ card: 1, pays: 6, since: 0 });
    // The first tap is a vote, for whoever has lost something as well.
    vote(t, { p1: 4 });
    expect(mine(t, "p1").vote).toBe(4);
  });

  it("never slides so many under one card that it would have to tip over again", () => {
    for (let seed = 1; seed < 40; seed++) expect(slideTo([1, 1, 3, 3, 4], [1, 3, 4, 5], 4, seededRng(seed))).not.toBe(1);
    for (let seed = 1; seed < 40; seed++) expect([4, 5]).toContain(slideTo([1, 1, 3, 3], [1, 3, 4, 5], 4, seededRng(seed)));
    // With two of us: never the other one's.
    for (let seed = 1; seed < 40; seed++) expect(slideTo([2], [1, 2, 6], 2, seededRng(seed))).not.toBe(2);
    // Under the last two it can be, so nobody knows it isn't.
    expect(new Set(Array.from({ length: 40 }, (_, seed) => slideTo([2], [2, 6], 2, seededRng(seed + 1))))).toEqual(new Set([2, 6]));
  });

  it("stops voting when two are left, and lets everybody crowd under one", () => {
    const t = lastCall(4, { p1: [0, 6], p2: [0, 6], p3: [0, 5], p4: [1, 6] });
    expect(view(t)).toMatchObject({ phase: "call", up: [0, 1] });
    expect(t.move("p1", { type: "vote", card: 1 }, { quiet: true }).ok).toBe(false);
    for (const id of ["p1", "p2", "p3", "p4"]) put(t, { [id]: 0 });
    to(t, "ruling");
    expect(view(t).ruling!.lift).toHaveLength(4);
  });

  it("lets you stay at last call for what you had, or go over for four", () => {
    const t = lastCall(4, { p1: [0, 6], p2: [0, 6], p3: [0, 5], p4: [1, 6] });
    expect(mine(t, "p1").stay).toBe(6);
    put(t, { p1: 1 });
    expect(mine(t, "p1").coaster).toEqual({ card: 1, pays: LEAST, since: 6 });
    put(t, { p1: 0 });
    expect(mine(t, "p1").coaster).toEqual({ card: 0, pays: 6, since: 0 });
    put(t, { p4: 0 });
    to(t, "ruling");
    expect(view(t).ruling).toMatchObject({ winner: 0, why: "more", gained: { p1: 6, p2: 6, p3: 5, p4: 4 } });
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

  it("counts somebody who slid there as earlier than somebody who has just gone over", () => {
    const t = lastCall(4, { p1: [0, 3], p2: [0, 6], p3: [1, 5], p4: [1, 6] });
    put(t, { p1: 0, p2: 1, p3: 1, p4: 0 });
    to(t, "ruling");
    expect(view(t).ruling).toMatchObject({ winner: 1, why: "first", first: ["p3"], gained: { p1: 0, p2: 4, p3: 5, p4: 0 } });
  });

  it("flips a coin only when nothing is between them, or nobody is under either", () => {
    const seen = new Set<string>();
    for (let seed = 1; seed < 30; seed++) {
      const level = decide({ a: { card: 2, pays: 6, since: 0 }, b: { card: 5, pays: 6, since: 0 } }, [2, 5], ["a", "b"], 1, seededRng(seed));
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
    expect(view(t).ruling!.paths.p1).toEqual([{ card: 0, pays: 6, since: 0 }, { card: 1, pays: 4, since: 6 }]);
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

  it("counts last call among the answers a phone can miss", () => {
    const t = lastCall(4, { p1: [0, 6], p2: [0, 6], p3: [1, 6], p4: [1, 6] });
    put(t, { p1: 0, p2: 0, p3: 1 });
    to(t, "pick");
    expect(view(t).away).toEqual([]);
    put(t, { p1: 0, p2: 1, p3: 2 });
    to(t, "vote");
    expect(view(t).away).toEqual(["p4"]);
  });

  it("doesn't send away one of two who was busy arguing for one round", () => {
    const t = table(2);
    put(t, { p1: 0, p2: 1 });
    to(t, "vote");
    vote(t, { p1: 5 });
    to(t, "out");
    to(t, "vote");
    expect(view(t)).toMatchObject({ round: 2, away: [] });
  });

  it("waits when one of two is away, because nobody rules alone, and goes on with a tap", () => {
    const t = table(2);
    put(t, { p1: 0, p2: 1 });
    to(t, "vote");
    vote(t, { p1: 5 });
    to(t, "out");
    to(t, "vote");
    vote(t, { p1: 6 });
    to(t, "hold");
    expect(view(t)).toMatchObject({ away: ["p2"], asks: "vote" });
    expect(rules.waiting(state(t))).toEqual(["p2"]);
    t.move("p2", { type: "back" });
    expect(view(t)).toMatchObject({ phase: "vote", away: [] });
    expect(mine(t, "p2").coaster).toEqual({ card: 1, pays: 8, since: 0 });
  });

  it("gives whoever has no coaster one with their next vote, and nothing for doing nothing", () => {
    const t = four();
    vote(t, { p1: 1, p2: 0, p3: 5 });
    vote(t, { p2: 3, p3: 3 });
    to(t, "out");
    // Dee was away when hers went.
    expect(view(t).out).toMatchObject({ out: [3], under: 1 });
    to(t, "vote");
    expect(mine(t, "p4")).toMatchObject({ coaster: null, lost: 3 });
    vote(t, { p1: 5, p2: 5, p3: 5, p4: 5 });
    to(t, "out");
    to(t, "vote");
    expect(mine(t, "p4")).toMatchObject({ coaster: { pays: 4, since: 2 }, lost: null });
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
    vote(t, { p1: 5, p2: 5, p3: 5, p4: 5, p5: 5 });
    to(t, "out");
    to(t, "vote");
    expect(mine(t, "p5").coaster).toMatchObject({ pays: 5, since: 1 });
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
    expect(outside(a)).toBe(outside(b));
    expect(outside(a, "p3")).toBe(outside(b, "p3"));
    expect(mine(a, "p1").lost).toBe(0);
    expect(mine(b, "p2").lost).toBe(0);
  });

  it("calls whoever doesn't vote away just the same, whether a coaster of theirs has gone or not", () => {
    const away = [0, 1].map((goes) => {
      const t = four();
      vote(t, { p1: 5, p2: goes, p3: goes, p4: goes });
      to(t, "out");
      to(t, "vote");
      for (const step of [0, 1]) {
        const [x, y] = view(t).up.slice(-2);
        vote(t, { p2: x, p3: step ? y : x, p4: x });
        to(t, "out");
        to(t, "vote");
      }
      return view(t, "p3").away;
    });
    expect(away).toEqual([["p1"], ["p1"]]);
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
    expect(mine(t, "p1")).toEqual({ coaster: { card: 0, pays: 6, since: 0 }, vote: 5, stay: null, said: false, lost: null });
    expect(mine(t, "p2").vote).toBe(null);
  });
});

describe("the show", () => {
  it("lands the vote that does it last", () => {
    expect(landing([1, 0, 3, 2], [2])).toEqual([0, 3, 2, 3, 2, 2]);
    expect(landing([2, 0, 2, 1], [0, 2])).toEqual([3, 0, 2, 0, 2]);
    expect(landing([0, 0], [1])).toEqual([]);
  });

  it("doesn't tell by the order what the towel will take", () => {
    for (let seed = 1; seed < 20; seed++) {
      const t = new TestTable(meta, rules, { people: 4, seed, pocket: true });
      put(t, { p1: 0, p2: 1, p3: 2, p4: 3 });
      to(t, "vote");
      vote(t, { p1: 5, p2: 4, p3: 3, p4: 2 });
      to(t, "out");
      expect(view(t).out).toMatchObject({ how: "towel", order: [2, 3, 4, 5] });
    }
  });

  it("brings the coasters out in turns, the left card first whoever wins", () => {
    const c = (card: number): Coaster => ({ card, pays: 6, since: 0 });
    const of = (at: Record<string, number>) => decide(Object.fromEntries(Object.entries(at).map(([id, card]) => [id, c(card)])), [1, 4], Object.keys(at), 1, seededRng(1)).lift.map((x) => x.id);
    expect(of({ a: 1, b: 1, c: 1, d: 4 })).toEqual(["a", "d", "b", "c"]);
    expect(of({ a: 1, b: 4, c: 4, d: 4 })).toEqual(["a", "b", "c", "d"]);
  });

  it("goes in order, leaves time to read, and is never long", () => {
    const rising = (xs: (number | null)[]) => xs.filter((x) => x !== null).every((x, i, all) => i === 0 || x >= all[i - 1]! + 0.2);
    for (const how of ["most", "pair", "towel", "nobody"] as How[])
      for (let votes = how === "nobody" ? 0 : 1; votes <= (how === "nobody" ? 0 : 8); votes++)
        for (const under of [0, 1, 8]) {
          const o = outTimes(votes, how, under);
          expect(rising([...o.votes, o.hush, o.fall, o.under, o.slide, o.end])).toBe(true);
          expect(o.slide === null).toBe(under === 0);
          expect(o.end).toBeLessThan(9);
          expect((o.slide ?? o.end) - o.under).toBeGreaterThan(1.5);
        }
    for (const why of ["more", "first", "coin", "empty"] as Reason[])
      for (let n = 0; n <= 8; n++) {
        const r = rulingTimes({ why, lift: Array.from({ length: n }, (_, i) => ({ id: `p${i}`, card: 0 })) });
        expect(rising([...r.lift, r.hush, r.judge, r.fall, r.official, r.points, r.end])).toBe(true);
        expect(r.end).toBeLessThan(15.5);
        // Every face can be looked at, and the last one is waited for.
        r.lift.slice(1).forEach((at, i) => expect(at - r.lift[i]).toBeGreaterThan(0.7));
        if (n > 1) expect(r.lift[n - 1] - r.lift[n - 2]).toBeGreaterThan(1.1);
      }
    expect(rising([TIP_TIMES.rock, TIP_TIMES.tip, TIP_TIMES.slide, TIP_TIMES.end])).toBe(true);
  });
});

describe("what is said", () => {
  const name = (id: string) => ({ a: "Ana", b: "Bo", c: "Cy", d: "Dee", me: "you" })[id] ?? id;

  it("says how many are too many", () => {
    expect([2, 3, 4, 8].map(tipRule)).toEqual([
      "If you both pick it, it tips over.",
      "If all three pick it, it tips over.",
      "If three of you pick it, it tips over.",
      "If five of you pick it, it tips over.",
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
      return judgeLine(decide(Object.fromEntries(ids.map((id) => [id, { card: at[id][0], pays: worth(at[id][1]), since: 6 - at[id][1] }])), [0, 1], ids, 1, seededRng(1)), here, name);
    };
    expect(of({ a: [0, 6], b: [0, 6], c: [1, 6] }, 3)).toBe("Two to one.");
    expect(of({ a: [0, 6], b: [0, 6] }, 4)).toBe("Two to nothing.");
    expect(of({ a: [0, 6], b: [0, 6] }, 2)).toBe("Both of you. No contest.");
    expect(of({ a: [0, 6], b: [0, 6], c: [0, 0] }, 3)).toBe("Everybody. No contest.");
    expect(of({ me: [0, 6], b: [1, 5] }, 2)).toBe("One each. You got there first.");
    expect(of({ a: [0, 6], b: [0, 6], c: [1, 5], d: [1, 4] }, 4)).toBe("Two each. Ana and Bo got there first.");
    expect(of({ a: [0, 6], b: [1, 6] }, 2)).toBe("One each. A coin decides.");
    expect(of({}, 3)).toBe("Nobody is under either one. A coin decides.");
  });

  it("says the same under the coaster on every phone, and the truth under my thumb", () => {
    expect(restLine("pick", false, false)).toBe("Your coaster. Nobody sees where it goes.");
    expect(restLine("pick", false, true)).toBe("Coaster's down. Hold to look.");
    expect(restLine("vote", false, true)).toBe("Your coaster. Hold to look.");
    expect(restLine("vote", true, false)).toBe("Is yours still there? Hold to look.");
    expect(restLine("call", true, false)).toBe("Where's yours? Hold to look.");
    const cards = ["Olives", "Ham", "Corn", "Basil", "Onions", "Jeopardy!"];
    const held = (asks: Held["asks"], mine: Partial<Held["mine"]>, times = 1) => heldLine({ asks, cards, times, mine: { coaster: null, vote: null, stay: null, lost: null, ...mine } });
    const on = (card: number, pays: number, since: number): Coaster => ({ card, pays, since });
    expect(held("pick", {})).toBe("Tap one, and your coaster goes under it.");
    expect(held("pick", { coaster: on(0, 6, 0) })).toBe("Under Olives, for 6.");
    expect(held("vote", { coaster: on(0, 6, 0), vote: 5 }, 2)).toBe("Under Olives, for 12. You voted against Jeopardy!");
    expect(held("vote", { coaster: on(1, 4, 2), lost: 0 })).toBe("Olives went. You slid under Ham, for 4.");
    expect(held("vote", { coaster: on(1, 4, 2), lost: 0, vote: 2 })).toBe("Olives went. You slid under Ham, for 4. You voted against Corn.");
    expect(held("vote", {})).toBe("No coaster yet. Vote, and you get one.");
    expect(held("vote", { vote: 2 })).toBe("No coaster yet. You get one after this round. You voted against Corn.");
    expect(held("vote", { lost: 0 })).toBe("Olives went. Vote, and you get a new one.");
    expect(held("vote", { lost: 0, vote: 2 })).toBe("Olives went. You get a new one after this round. You voted against Corn.");
    expect(held("call", {}, 2)).toBe("No coaster yet. Tap one, for 8.");
    expect(held("call", { coaster: on(1, 5, 1), stay: 5, lost: 0 })).toBe("Under Ham. Stay for 5, or go over for 4.");
    expect(held("call", { coaster: on(1, 4, 3), stay: 4 }, 2)).toBe("Under Ham. 8 here, 8 over there.");
    expect(held("call", { coaster: on(0, 4, 6), stay: 5 })).toBe("You went over to Olives, for 4. Going back pays 5.");
    expect(held("call", { coaster: on(0, 4, 6) })).toBe("Under Olives, for 4.");
  });

  it("knows how many of us there were, also when somebody walks out during the show", () => {
    const t = table(4);
    put(t, { p1: 2, p2: 2, p3: 2, p4: 5 });
    to(t, "tip");
    t.leave("p4");
    const tip = view(t).tip!;
    expect(tipLine("Olives", tip.coasters, tip.here)).toBe("Three coasters under Olives. It tips over.");
    const u = lastCall(3, { p1: [0, 6], p2: [0, 6], p3: [1, 6] });
    to(u, "ruling");
    u.leave("p3");
    expect(judgeLine(view(u).ruling!, view(u).ruling!.here, name)).toBe("Two to one.");
  });

  it("tells the best two things about a topic, and only true ones", () => {
    const cards = ["Pineapple", "Olives", "Ham", "Basil", "Onions", "Corn"];
    const at = (...xs: [card: number, stood: number][]): Coaster[] => xs.map(([card, stood]) => ({ card, pays: worth(stood), since: 6 - stood }));
    const tale = (t: Partial<Tale>): string[] => {
      const paths = t.paths ?? {};
      const gained = Object.fromEntries(Object.keys(paths).map((id) => [id, paths[id]?.at(-1)?.card === 0 ? paths[id].at(-1)!.pays : 0]));
      return storyLines({ cards, winner: 0, paths, walked: [], against: 0, tipped: null, gained, here: Object.keys(paths).length, ...t }, name);
    };
    expect(tale({ paths: { a: at([0, 6]), b: at([1, 6]), c: at([2, 6], [0, 4]) } })).toEqual(["Only Ana believed in Pineapple from the start."]);
    expect(tale({ paths: { me: at([0, 6]), b: at([1, 6]) } })).toEqual(["Only you believed in Pineapple from the start."]);
    // Came in when one had gone already: that isn't the start.
    expect(tale({ paths: { a: at([0, 5]), b: at([1, 6]) } })).toEqual(["Nobody started with Pineapple. It won anyway."]);
    expect(tale({ paths: { a: at([0, 6]), b: at([0, 6]), c: at([1, 6]) } })).toEqual([]);
    expect(tale({ paths: { a: at([0, 6], [1, 0]), b: at([0, 6]), c: at([0, 6]) }, walked: ["a"] })).toEqual(["Ana left Pineapple at last call. Bad timing."]);
    expect(tale({ paths: { a: at([1, 6]), b: at([1, 6]), c: at([1, 6]) } })).toEqual(["Nobody gets a point for that.", "Nobody started with Pineapple. It won anyway."]);
    expect(tale({ paths: { a: at([1, 6], [2, 5], [3, 4], [0, 2]), b: at([0, 6]), c: at([0, 6]) } })).toEqual(["Ana got around. Four places, one coaster."]);
    expect(tale({ paths: { a: at([0, 6]), b: at([0, 6]), c: at([1, 6]), d: at([1, 6]) }, against: 5, tipped: 2 })).toEqual(["Pineapple took five votes and stayed.", "Ham had too many friends."]);
    // Somebody who has left had it too, or alone.
    expect(tale({ paths: { a: at([0, 6]), b: at([1, 6]), d: at([0, 6]) }, gained: { a: 6, b: 0 }, here: 2 })).toEqual([]);
    expect(tale({ paths: { a: at([1, 6], [0, 4]), b: at([1, 6]), d: at([0, 6]) }, gained: { a: 4, b: 0 }, here: 2 })).toEqual([]);
    expect(tale({ here: 2 })).toEqual([]);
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
        // It is played on phones alone, and the shared tests read every view for this word.
        expect(text, text).not.toMatch(/\bTV\b/);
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
 * "sensible" stays off the favorite, goes for what the others may be under, and
 * thinks at last call. "stays" does all that and never goes over. "fan" puts a
 * coaster down and never votes. "asleep" does that and nothing else.
 */
type Habit = "sensible" | "popular" | "honest" | "whatever" | "stays" | "goes" | "fan" | "asleep";
interface Told {
  topics: number;
  tips: number;
  stubborn: number;
  coins: number;
  /** Last calls at which somebody was under each of the two. */
  fights: number;
  /** Coasters at last call, and how many of them went over. */
  left: number;
  over: number;
  /** Games in which somebody led alone before the last topic, and how often that person won. */
  led: number;
  held: number;
}
const nothing = (): Told => ({ topics: 0, tips: 0, stubborn: 0, coins: 0, fights: 0, left: 0, over: 0, led: 0, held: 0 });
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
  const old = all.map(() => 0);
  const rounds = all.map(() => 0);
  let up = all;
  const at: (Coaster | null)[] = ids.map((_, p) => {
    const favorite = best(all, (c) => hunch[p][c]);
    const card =
      habits[p] === "whatever" ? pickOne(all, r)
      : habits[p] === "popular" ? favorite
      : ["honest", "fan", "asleep"].includes(habits[p]) ? best(all, (c) => taste[p][c])
      : best(all, (c) => 0.6 * taste[p][c] + 0.45 * hunch[p][c] - (c === favorite ? 0.8 : 0));
    return { card, pays: worth(cards), since: 0 };
  });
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
  const lying = () => at.flatMap((c) => (c ? [c.card] : []));
  const go = (out: readonly number[], did: (p: number) => boolean) => {
    at.forEach((c, p) => c && out.includes(c.card) && (at[p] = null));
    up = up.filter((c) => !out.includes(c));
    at.forEach((c, p) => c === null && did(p) && (at[p] = { card: slideTo(lying(), up, n, r), pays: worth(up.length), since: cards - up.length }));
  };
  const votes = (p: number) => !["asleep", "fan"].includes(habits[p]);

  told.topics++;
  const tip = tipping(lying(), up, n);
  if (tip !== null) {
    told.tips++;
    go([tip], () => true);
  }
  let remarked = false;
  while (up.length > LAST_CALL) {
    const f = fate(
      ids.flatMap((_, p) => {
        if (!votes(p)) return [];
        const free = up.filter((c) => c !== at[p]?.card);
        if (habits[p] === "whatever") return [pickOne(free, r)];
        if (habits[p] === "honest") return [best(free, (c) => -taste[p][c] + 0.4 * bell(r))];
        const others = company(p);
        return [best(free, (c) => others[c] * 0.9 + (n > 2 ? 0.2 * old[c] : 0) - 0.05 * hunch[p][c] + 0.35 * bell(r))];
      }),
      up,
      cards,
      r,
    );
    for (const c of up) {
      if (f.out.includes(c)) continue;
      old[c] += f.counts[c];
      if (f.counts[c]) rounds[c]++;
    }
    go(f.out, votes);
    remarked ||= stubborn(old, rounds, up, n) !== null;
  }
  if (remarked) told.stubborn++;
  if (up.every((c) => lying().includes(c))) told.fights++;
  // Everybody decides at the same time, from where they were before.
  const before = [...at];
  before.forEach((c, p) => {
    if (!c) return;
    told.left++;
    const other = up.find((x) => x !== c.card)!;
    // How many have slid everybody has seen, but not who, and they can be anywhere.
    const slid = before.filter((x, q) => q !== p && x && x.since > 0).length / (n - 1);
    const others = company(p).map((x) => (1 - slid) * x + (slid * (n - 1)) / 2);
    const wins = (card: number, not: number) => 1 / (1 + Math.exp((-1.6 * (others[card] + 1 - others[not])) / Math.sqrt(n - 1)));
    const goes =
      habits[p] === "goes" ? true
      : habits[p] === "whatever" ? r() < 0.5
      : habits[p] === "sensible" || habits[p] === "popular" ? LEAST * wins(other, c.card) > c.pays * wins(c.card, other) + 0.3 * bell(r)
      : false;
    if (!goes) return;
    told.over++;
    at[p] = { card: other, pays: LEAST, since: cards };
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
    const habits = ["sensible", "stays", "goes", "whatever", "fan", "asleep"] as const;
    const shares: Record<string, number[]> = { popular: [], ...Object.fromEntries(habits.map((h) => [h, []])) };
    const held: number[] = [];
    for (const people of [2, 3, 4, 6, 8]) {
      const told = nothing();
      // What happens how often is counted at tables where everybody plays.
      for (const habit of habits) shares[habit].push(fairShares(habit, usual, people, 150, habit === "sensible" || habit === "whatever" ? told : nothing()));
      const often = (n: number) => n / told.topics;
      held.push(told.held / told.led);
      // When half of us go for the obvious card, it is no better than anything else.
      shares.popular.push(fairShares("popular", ["popular", "sensible"], people, 150, nothing()));

      // Something tips over in every fifth topic, with three of us less often, because it takes all three.
      expect(often(told.tips), `tips with ${people}`).toBeGreaterThan(people === 3 ? 0.03 : 0.1);
      expect(often(told.tips), `tips with ${people}`).toBeLessThan(0.35);
      // "Still here": from four people on about once in a game, and not every time.
      if (people >= 4) expect(often(told.stubborn), `stubborn with ${people}`).toBeGreaterThan(0.18);
      expect(often(told.stubborn), `stubborn with ${people}`).toBeLessThan(0.75);
      expect(often(told.coins), `coins with ${people}`).toBeLessThan(0.25);
      // The last two are fought over: somebody is under each of them.
      expect(often(told.fights), `fights with ${people}`).toBeGreaterThan(0.6);
      // Some go over at last call, and most stay.
      expect(told.over / told.left, `over with ${people}`).toBeGreaterThan(0.15);
      expect(told.over / told.left, `over with ${people}`).toBeLessThan(0.45);
    }
    const mean = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
    expect(mean(shares.sensible)).toBeGreaterThan(1.15);
    // Neither always staying nor always going over is better than thinking.
    expect(mean(shares.stays)).toBeLessThan(mean(shares.sensible) + 0.05);
    expect(mean(shares.goes)).toBeLessThan(0.5);
    expect(mean(shares.popular)).toBeLessThan(1.25);
    expect(mean(shares.whatever)).toBeLessThan(0.8);
    // Putting a coaster down and never voting gets nobody anywhere.
    expect(mean(shares.fan)).toBeLessThan(0.4);
    expect(mean(shares.asleep)).toBeLessThan(0.4);
    // Whoever leads alone before the last topic wins more often than not, and not nearly always.
    expect(held[0]).toBeLessThan(0.93);
    expect(mean(held.slice(2))).toBeGreaterThan(0.35);
    expect(mean(held.slice(2))).toBeLessThan(0.7);
  });
});
