/**
 * Sad Croissant: the deal, the points, the awkward moments, the collection,
 * and a room of made-up people who describe blobs at each other to see
 * whether any way of playing beats the others.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { pickOne, seededRng, shuffle } from "@/game/rng";
import { drawing, facing, OUTLINE, recipe, related, seedOf, TWISTS, twistOf, twistsFor } from "@/games/sad-croissant/blobs";
import { COLLECTION, museumName, NAME_MAX, SEEDS } from "@/games/sad-croissant/content";
import {
  callerOf,
  CHANGE,
  FINAL_CALL,
  FINAL_MATCH,
  FIRST,
  finalDeals,
  finder,
  FOUND_SECONDS,
  HAND,
  HELD_SECONDS,
  judge,
  LAST_SECONDS,
  LAST_SPARE,
  MATCH,
  museumSays,
  NEARLY,
  numbered,
  oddOne,
  PART,
  pattern,
  points,
  revealTimes,
  roundDeal,
  schedule,
  stems,
  STUCK_SECONDS,
  tallyTimes,
  twins,
  type Deal,
  type Named,
  type Tap,
} from "@/games/sad-croissant/engine";
import meta from "@/games/sad-croissant/meta";
import { applause, FRESH_SECONDS, HAMMER_SECONDS, hammered, looked, newsreel, rested, RESTING_SECONDS } from "@/games/sad-croissant/news";
import rules, { FINAL_DEAL_SECONDS, FINAL_DEALS, FINAL_SECONDS, NAME_SECONDS, ROUNDS, SETTLE_SECONDS, WAKE_SECONDS, type FinalDone, type State, type View } from "@/games/sad-croissant/rules";
import { answerAt, apart, around, audience, bow, CLOSE_UP, drop, FIGURE, floor, FRAME, heldDrop, hoist, LATE, LEDGE, line, row, shelf, SMALL, W, type Place } from "@/games/sad-croissant/stage";
import { account, byWhom, dealLine, finalLine, huntLine, onPhones, phoneLines, shouted, turnLine, unlike, verdictLine } from "@/games/sad-croissant/told";
import { isRefusal, type Seat, type Table } from "@/hub/contract";
import { CONNECTED_MS, returnTable } from "@/hub/table";
import { TestTable } from "../hub/harness";

const ids = (n: number) => Array.from({ length: n }, (_, i) => `p${i + 1}`);
const everywhere = (d: Deal, who = Object.keys(d.hands)) => [...new Set(Object.values(d.hands).flat())].filter((b) => who.every((id) => d.hands[id].includes(b)));
const tap = (blob: string, at: number, changes = 0): Tap => ({ blob, at, left: Math.floor(30 - at), changes });
const cast: Named[] = [
  { blob: "2", name: "Sad Croissant", by: "p1", turn: "p1", round: 1 },
  { blob: "11", name: "Kettle Dad", by: "p2", turn: "p2", round: 2 },
  { blob: "28+mirror", name: "Him Again", by: null, turn: null, round: 3 },
  { blob: "64", name: "Mountain Party", by: null, turn: "p3", round: 4 },
];

describe("the deal", () => {
  it.each([2, 3, 4, 5, 6, 7, 8, 9, 10])("puts exactly one blob on all of %i phones", (n) => {
    const slots = pattern(n);
    expect(slots.filter((on) => on.length === n)).toHaveLength(1);
    for (let i = 0; i < n; i++) expect(slots.filter((on) => on.includes(i))).toHaveLength(HAND);
    for (const on of slots) expect(new Set(on).size).toBe(on.length);
    // At the best size: one everywhere, four that miss one person each, and two of your own.
    if (n === 4) expect(slots.map((on) => on.length).sort()).toEqual([1, 1, 1, 1, 1, 1, 1, 1, 3, 3, 3, 3, 4]);
    // From three phones on, somebody always says "me too" about something that isn't it.
    if (n > 2) expect(slots.filter((on) => on.length > 1).length).toBe(n + 1);
  });

  it("keeps to that in every round and in the final, with sleepers or without", () => {
    for (let seed = 1; seed <= 60; seed++) {
      const rng = seededRng(seed);
      const n = 2 + (seed % 9);
      const live = ids(n);
      const spare = seed % 3 === 0 ? ["q1", "q2"] : [];
      const deck = [...SEEDS];
      const deals = [
        ...Array.from({ length: ROUNDS }, (_, i) => roundDeal({ round: i + 1, kind: schedule(ROUNDS, rng)[i], cast: cast.slice(0, i), live, spare, deck, rng })),
        ...finalDeals({ n: FINAL_DEALS, cast, met: SEEDS.slice(100, 140).map(String), live, spare, rng }),
      ];
      for (const d of deals) {
        expect(everywhere(d)).toEqual([d.shared]);
        // Sleepers don't matter to the puzzle, and fit into it when they wake up.
        expect(everywhere(d, live)).toEqual([d.shared]);
        for (const hand of Object.values(d.hands)) expect(new Set(hand).size).toBe(HAND);
      }
    }
  });

  it("sets exactly one trap in round 1: a pair with the same body, never on the same phone", () => {
    for (let n = 3; n <= 6; n++) {
      for (let seed = 1; seed <= 40; seed++) {
        const rng = seededRng(seed * 10 + n);
        const deck = shuffle(SEEDS, rng);
        const d = roundDeal({ round: 1, kind: "stranger", cast: [], live: ids(n), spare: [], deck, rng });
        const all = [...new Set(Object.values(d.hands).flat())];
        const body = (b: string) => recipe(seedOf(b)).body;
        const doubled = all.filter((b) => all.some((o) => o !== b && body(o) === body(b)));
        expect(doubled).toHaveLength(2);
        // It is never the answer, and nobody is shown both of them.
        expect(doubled).not.toContain(d.shared);
        if (n < 6) for (const hand of Object.values(d.hands)) expect(hand.filter((b) => doubled.includes(b)).length, `${n} people`).toBeLessThan(2);
        if (n === 4) {
          expect(all).toHaveLength(13);
          // Three have the one, and the fourth has the other.
          expect(doubled.map((b) => Object.values(d.hands).filter((h) => h.includes(b)).length).sort()).toEqual([1, 3]);
        }
      }
    }
  });

  it("finds the trap near the front of the deck, so that a room gets fresh ones", () => {
    for (let seed = 1; seed <= 100; seed++) {
      const deck = shuffle(SEEDS, seededRng(seed));
      const order = [...deck];
      const pair = twins(deck)!.map(Number);
      expect(recipe(pair[0]).body).toBe(recipe(pair[1]).body);
      expect(Math.max(...pair.map((s) => order.indexOf(s)))).toBeLessThan(50);
      expect([...deck].sort()).toEqual([...order].sort());
    }
    expect(twins([0, 1, 2])).toBe(null);
  });

  it("doesn't let the creature you have twice give the answer away", () => {
    let [pairs, inPair, doubled, right] = [0, 0, 0, 0];
    for (let seed = 1; seed <= 250; seed++) {
      const rng = seededRng(seed);
      const deck = shuffle(SEEDS.filter((x) => !cast.some((c) => seedOf(c.blob) === x)), rng);
      const kinds = schedule(ROUNDS, rng);
      for (let round = 2; round <= ROUNDS; round++) {
        const d = roundDeal({ round, kind: kinds[round - 1], cast: cast.slice(0, round - 1), live: ids(4), spare: [], deck, rng });
        for (const hand of Object.values(d.hands)) {
          const twice = hand.filter((b) => hand.some((o) => o !== b && related(o, b)));
          if (twice.length) pairs++;
          if (twice.includes(d.shared)) inPair++;
        }
      }
      for (const d of finalDeals({ n: 4, cast, met: SEEDS.slice(100, 140).map(String), live: ids(4), spare: [], rng })) {
        for (const hand of Object.values(d.hands)) {
          const named = hand.filter((b) => cast.some((c) => c.blob === b));
          // With a single name on the phone there would be nothing to ask.
          expect(named.length).toBeGreaterThan(1);
          const twice = named.filter((b) => hand.some((o) => o !== b && related(o, b)));
          if (twice.length === 1) doubled++;
          if (twice.length === 1 && twice[0] === d.shared) right++;
        }
      }
    }
    expect(inPair / pairs).toBeLessThan(0.6);
    expect(right / doubled).toBeLessThan(0.5);
  });

  it("brings names back with a lookalike, and never lets a name be a sure thing", () => {
    let named = 0;
    let rounds = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const rng = seededRng(seed);
      const kinds = schedule(ROUNDS, rng);
      expect(kinds[0]).toBe("stranger");
      expect(kinds).toHaveLength(ROUNDS);
      for (const kind of ["named", "lookalike", "stranger"] as const) expect(kinds.slice(1)).toContain(kind);
      // One drawing with and without a hat is a joke. Three of them on the wall is a mistake.
      expect(kinds.filter((k) => k === "lookalike")).toHaveLength(1);
      for (let round = 2; round <= ROUNDS; round++) {
        const known = cast.slice(0, round - 1);
        const d = roundDeal({ round, kind: kinds[round - 1], cast: known, live: ids(4), spare: [], deck: SEEDS.filter((x) => !cast.some((c) => seedOf(c.blob) === x)), rng });
        const all = [...new Set(Object.values(d.hands).flat())];
        const back = known.filter((c) => all.includes(c.blob));
        expect(back.length).toBe(round === 2 ? 1 : 2);
        for (const c of back) expect(all.some((b) => b !== c.blob && related(b, c.blob))).toBe(true);
        rounds++;
        if (known.some((c) => c.blob === d.shared)) named++;
      }
    }
    expect(named / rounds).toBeGreaterThan(0.2);
    expect(named / rounds).toBeLessThan(0.4);
  });

  it("fills the final with tonight's names, and the answer always has one", () => {
    const deals = finalDeals({ n: FINAL_DEALS, cast, met: SEEDS.slice(100, 140).map(String), live: ids(4), spare: [], rng: seededRng(5) });
    const names = cast.map((c) => c.blob);
    deals.forEach((d, i) => {
      expect(names).toContain(d.shared);
      if (i) expect(d.shared).not.toBe(deals[i - 1].shared);
      expect(Object.values(d.hands).flat().some((b) => b !== d.shared && related(b, d.shared))).toBe(true);
    });
    expect(new Set(deals.map((d) => d.shared)).size).toBe(names.length);
  });
});

describe("points", () => {
  const d: Deal = {
    shared: "1",
    hands: { p1: ["1", "2", "3", "4", "5", "6"], p2: ["1", "2", "3", "7", "8", "9"], p3: ["1", "2", "4", "7", "10", "11"], p4: ["1", "3", "4", "7", "12", "13"] },
  };
  const all = ids(4);

  it("pays everybody for a match, and the first one more", () => {
    const picks = { p1: tap("1", 12.4), p2: tap("1", 10.2), p3: tap("1", 20), p4: tap("1", 14, 1) };
    const v = judge(d, picks, all);
    expect(v).toEqual({ answer: "1", all: true, right: ["p2", "p1", "p4", "p3"], but: null });
    expect(points(v, picks, all, finder(v.right, [], false))).toEqual({ p1: MATCH + 17, p2: MATCH + 19 + FIRST, p3: MATCH + 10, p4: MATCH + 16 - CHANGE });
  });

  it("pays all but one more than half a room, and less than half nothing", () => {
    const three = { p1: tap("1", 9), p2: tap("1", 10), p3: tap("1", 20), p4: tap("12", 3) };
    expect(judge(d, three, all).but).toBe("p4");
    expect(points(judge(d, three, all), three, all, null)).toEqual({ p1: NEARLY, p2: NEARLY, p3: NEARLY, p4: 0 });
    const two = { p1: tap("1", 9), p2: tap("1", 10, 2), p3: tap("2", 20) };
    expect(points(judge(d, two, all), two, all, null)).toEqual({ p1: PART, p2: PART - 2 * CHANGE, p3: 0, p4: 0 });
    const one = { p1: tap("1", 9), p2: tap("2", 10), p3: tap("2", 20), p4: tap("3", 3) };
    expect(points(judge(d, one, all), one, all, null)).toEqual({ p1: 0, p2: 0, p3: 0, p4: 0 });
  });

  it("asks after the one person who has something else, right or wrong", () => {
    const three = { p1: tap("1", 9), p2: tap("1", 10), p3: tap("1", 20) };
    expect(oddOne({ ...three, p4: tap("12", 3) }, all)).toBe("p4");
    expect(oddOne(three, all)).toBe("p4");
    // Three slippers and the one real boot.
    expect(oddOne({ p1: tap("1", 9), p2: tap("7", 10), p3: tap("7", 20), p4: tap("7", 3) }, all)).toBe("p1");
    expect(oddOne({ ...three, p4: tap("1", 3) }, all)).toBe(null);
    expect(oddOne({ p1: tap("1", 9), p2: tap("1", 10), p3: tap("2", 20), p4: tap("3", 3) }, all)).toBe(null);
    expect(oddOne({ p1: tap("1", 9) }, all)).toBe(null);
    expect(oddOne({ p1: tap("1", 9), p2: tap("2", 9) }, ["p1", "p2"])).toBe(null);
  });

  it("pays nothing for agreeing on something that isn't on every phone", () => {
    const picks = { p1: tap("2", 9), p2: tap("2", 10), p3: tap("2", 20), p4: tap("3", 3) };
    const v = judge(d, picks, all);
    expect(v).toEqual({ answer: "1", all: false, right: [], but: null });
    expect(Object.values(points(v, picks, all, null))).toEqual([0, 0, 0, 0]);
  });

  it("forgets a dead phone: whatever the others all have is right", () => {
    const picks = { p1: tap("2", 9), p2: tap("2", 10), p3: tap("2", 20) };
    expect(judge(d, picks, ["p1", "p2", "p3"])).toEqual({ answer: "2", all: true, right: ["p1", "p2", "p3"], but: null });
    // Not dead, only slow: then it has to be on theirs as well, and it isn't.
    expect(judge(d, picks, ["p1", "p2", "p3"], all)).toEqual({ answer: "1", all: false, right: [], but: null });
  });

  it("never pays one person for agreeing with themselves", () => {
    const picks = { p1: tap("1", 9) };
    const v = judge(d, picks, ["p1"]);
    expect(v.all).toBe(false);
    expect(points(v, picks, ["p1"], null)).toEqual({ p1: 0 });
  });

  it("gives the naming to the quickest of those who have had the fewest turns", () => {
    expect(finder(["p1", "p4", "p2"], [], false)).toBe("p1");
    expect(finder(["p1", "p4", "p2"], cast, false)).toBe("p4");
    expect(finder(["p1", "p2", "p3"], cast, false)).toBe("p1");
    // Nothing to name: simply the first.
    expect(finder(["p1", "p4", "p2"], cast, true)).toBe("p1");
    // Leaving it to the museum was a turn too.
    expect(finder(["p3", "p4"], cast, false)).toBe("p4");
    expect(finder([], cast, false)).toBe(null);
  });

  it("lets the last in line call in the final", () => {
    expect(callerOf(ids(3), { p1: 300, p2: 120, p3: 200 }, null)).toBe("p2");
    expect(callerOf(["p1", "p3"], { p1: 300, p2: 120, p3: 200 }, null)).toBe("p3");
    expect(callerOf(ids(3), { p1: 100, p2: 100, p3: 100 }, "p1")).toBe("p2");
    expect(callerOf(ids(3), { p1: 100, p2: 100, p3: 100 }, "p3")).toBe("p1");
    expect(callerOf([], {}, null)).toBe(null);
  });
});

/* ------------------------------------------------------------------ */
/* Whole rounds at a real table                                        */
/* ------------------------------------------------------------------ */

const stateOf = (t: TestTable) => t.table.state as State;
const viewOf = (t: TestTable, me: string | null) => t.view(me).view as View;
const table = (people: number, seed = 1) => new TestTable(meta, rules, { people, seed });
/** Passes time until a phase begins. */
function until(t: TestTable, phase: State["phase"]) {
  for (let i = 0; i < 400 && stateOf(t).phase !== phase; i++) if (!t.pass()) break;
  expect(stateOf(t).phase).toBe(phase);
  return t;
}
const pick = (t: TestTable, id: string, blob = stateOf(t).deal.shared) => t.move(id, { type: "pick", n: stateOf(t).deal.hands[id].indexOf(blob) });
const wrong = (t: TestTable, id: string) => pick(t, id, stateOf(t).deal.hands[id].find((b) => b !== stateOf(t).deal.shared));

describe("a round", () => {
  it("goes from a match to a name to a plaque", () => {
    const t = until(table(4), "hunt");
    t.now += 10_200;
    for (const id of ["p3", "p1", "p2", "p4"]) {
      pick(t, id);
      t.now += 100;
    }
    expect(stateOf(t).settling).toBe(true);
    until(t, "reveal");
    const r = viewOf(t, null).reveal!;
    expect(r).toMatchObject({ all: true, finder: "p3", known: null, right: ["p3", "p1", "p2", "p4"] });
    expect(r.points).toEqual({ p1: MATCH + 19, p2: MATCH + 19, p3: MATCH + 19 + FIRST, p4: MATCH + 19 });
    // Nothing is paid before the TV has shown it.
    expect(stateOf(t).scores.p1).toBe(0);
    until(t, "name");
    expect(stateOf(t).scores).toEqual(r.points);
    expect(rules.waiting(stateOf(t))).toEqual(["p3"]);
    expect(viewOf(t, "p1").namer).toBe("p3");
    expect(t.move("p1", { type: "name", text: "Mine" }, { quiet: true }).ok).toBe(false);
    expect(t.move("p1", { type: "museum" }, { quiet: true }).ok).toBe(false);
    expect(t.move("p3", { type: "name", text: " . " }, { quiet: true }).ok).toBe(false);
    expect(t.move("p3", { type: "name", text: "a name that is far too long" }, { quiet: true }).ok).toBe(false);
    t.move("p3", { type: "name", text: "  Sad\n  Croissant " });
    expect(stateOf(t).phase).toBe("plaque");
    expect(stateOf(t).cast).toEqual([{ blob: r.answer, name: "Sad Croissant", by: "p3", turn: "p3", round: 1 }]);
    until(t, "hunt");
    expect(stateOf(t).round).toBe(2);
  });

  it("never puts a name in somebody's mouth: the museum signs for its own", () => {
    const t = until(table(4, 3), "hunt");
    for (const id of ids(4)) pick(t, id);
    until(t, "plaque");
    const s = stateOf(t);
    const said = museumName(seedOf(s.reveal!.answer));
    expect(s.cast).toEqual([{ blob: s.reveal!.answer, name: said, by: null, turn: "p1", round: 1 }]);
    until(t, "hunt");
    until(t, "reveal");
    expect(viewOf(t, null).reveal!.frames.every((f) => f.blob === null)).toBe(true);
    const { answer, known, finder: who } = viewOf(t, null).reveal!;
    expect(who).toBe(null);
    until(t, "deal");
    // Round 2 may have been about the first one again, and then there was nothing to name.
    expect(stateOf(t).cast[1]).toEqual(known ? undefined : { blob: answer, name: expect.any(String), by: null, turn: null, round: 2 });

    // The small button does the same, only sooner.
    const u = until(table(4, 3), "hunt");
    for (const id of ids(4)) pick(u, id);
    until(u, "name");
    u.move("p1", { type: "museum" });
    expect(stateOf(u).cast).toMatchObject([{ name: said, by: null, turn: "p1" }]);
  });

  it("still hangs a name that arrives when time is up", () => {
    const t = until(table(4), "hunt");
    for (const id of ids(4)) pick(t, id);
    until(t, "name");
    const from = t.now;
    const step = t.step;
    t.pass();
    expect(stateOf(t)).toMatchObject({ phase: "name", closing: true });
    expect(viewOf(t, "p1").closing).toBe(true);
    t.now = from + (NAME_SECONDS + 0.3) * 1000;
    t.move("p1", { type: "name", text: "Sad Croiss" }, { step });
    expect(stateOf(t)).toMatchObject({ phase: "plaque", closing: false, cast: [{ name: "Sad Croiss", by: "p1" }] });
  });

  it("numbers a name that is already on the wall instead of refusing it", () => {
    const t = table(4);
    while (stateOf(t).cast.length < 3) {
      const s = stateOf(t);
      if (s.phase === "hunt" && !s.settling) for (const id of ids(4)) pick(t, id);
      if (s.phase === "name") t.move(s.reveal!.finder!, { type: "name", text: s.cast.length ? "boot" : "Boot" });
      else t.pass();
    }
    expect(stateOf(t).cast.map((c) => c.name)).toEqual(["Boot", "boot II", "boot III"]);
    // Everybody names one before anybody names two.
    expect(stateOf(t).cast.map((c) => c.by)).toEqual(["p1", "p2", "p3"]);
  });

  it("lets the next one name it when the namer leaves", () => {
    const t = until(table(4), "hunt");
    for (const id of ["p3", "p1", "p2", "p4"]) {
      pick(t, id);
      t.now += 100;
    }
    until(t, "reveal");
    t.leave("p3");
    until(t, "name");
    expect(viewOf(t, null).namer).toBe("p1");
    t.now += 8000;
    t.leave("p1");
    expect(viewOf(t, null).namer).toBe("p2");
    // With a fresh clock.
    t.now += 8000;
    t.move("p2", { type: "name", text: "Kevin" });
    expect(stateOf(t).cast).toMatchObject([{ name: "Kevin", by: "p2" }]);
  });

  it("lets somebody who had it name it after a miss, without the extra points", () => {
    const t = until(table(4), "hunt");
    wrong(t, "p1");
    t.now += 1000;
    pick(t, "p4");
    t.now += 1000;
    pick(t, "p2");
    until(t, "reveal");
    expect(viewOf(t, null).reveal).toMatchObject({ all: false, finder: "p4", known: null });
    until(t, "name");
    expect(stateOf(t).scores).toEqual({ p1: 0, p2: PART, p3: 0, p4: PART });
    t.move("p4", { type: "name", text: "Not a Boot, Kevin" });
    expect(stateOf(t).cast).toMatchObject([{ name: "Not a Boot, Kevin", by: "p4" }]);
  });

  it("gives the one who is off three seconds to explain, and the others most of their points", () => {
    const t = until(table(4), "hunt");
    for (const id of ["p1", "p3", "p4"]) pick(t, id);
    wrong(t, "p2");
    until(t, "reveal");
    const r = viewOf(t, null).reveal!;
    expect(r).toMatchObject({ all: false, odd: "p2", points: { p1: NEARLY, p2: 0, p3: NEARLY, p4: NEARLY } });
    expect(r.frames.at(-1)!.id).toBe("p2");
    const at = (odd: boolean) => revealTimes({ frames: 4, all: false, odd });
    expect(at(true).verdict - at(true).drops[3]).toBeCloseTo(3.2);
    expect(at(true).verdict - at(false).verdict).toBeCloseTo(2.3);
    expect(t.table.clock!.total).toBeCloseTo(at(true).end * 1000, -1);
  });

  it("hangs whoever disagrees last", () => {
    const t = until(table(4), "hunt");
    wrong(t, "p1");
    pick(t, "p2");
    pick(t, "p4");
    until(t, "reveal");
    const r = viewOf(t, null).reveal!;
    expect(r.frames.map((f) => f.id)).toEqual(["p2", "p4", "p3", "p1"]);
    expect(r.frames.map((f) => f.on > 0)).toEqual([true, true, false, true]);
    expect(r.frames[0].on).toBe(4);
    expect(r.frames[3].on).toBeLessThan(4);
    expect(r.points).toEqual({ p1: 0, p2: PART, p3: 0, p4: PART });
    for (const id of ids(4)) expect(stateOf(t).deal.hands[id][r.where[id]]).toBe(r.answer);
  });

  it("counts a tap that arrives during the lock, and none after it", () => {
    const t = until(table(2), "hunt");
    const step = t.step;
    const n = stateOf(t).deal.hands.p2.indexOf(stateOf(t).deal.shared);
    pick(t, "p1");
    until(t, "lock");
    expect(t.step).toBe(step);
    t.move("p2", { type: "pick", n, at: 29 }, { step });
    until(t, "reveal");
    expect(viewOf(t, null).reveal!.all).toBe(true);
    expect(t.move("p2", { type: "pick", n }, { step, quiet: true })).toMatchObject({ ok: false, code: "stale" });
  });

  it("believes a phone's own watch, but only a little", () => {
    const t = until(table(3), "hunt");
    t.now += 12_000;
    pick(t, "p1");
    t.now += 500;
    const n = stateOf(t).deal.hands.p2.indexOf(stateOf(t).deal.shared);
    t.move("p2", { type: "pick", n, at: 11.6 });
    t.move("p3", { type: "pick", n: stateOf(t).deal.hands.p3.indexOf(stateOf(t).deal.shared), at: 1 });
    expect(stateOf(t).picks.p2.at).toBeCloseTo(11.6);
    expect(stateOf(t).picks.p3.at).toBeCloseTo(10.5);
    // Tapping the same one again changes nothing.
    t.now += 1000;
    pick(t, "p2");
    expect(stateOf(t).picks.p2).toMatchObject({ changes: 0 });
    expect(stateOf(t).picks.p2.at).toBeCloseTo(11.6);
  });

  it("shows each phone its own six and nobody what the answer is", () => {
    const t = until(table(4), "hunt");
    pick(t, "p1");
    const tv = viewOf(t, null);
    const { shared, hands } = stateOf(t).deal;
    expect(tv.hand).toBeUndefined();
    expect(tv.in).toEqual(["p1"]);
    expect(JSON.stringify(tv)).not.toContain(`"${shared}"`);
    expect(viewOf(t, "p2").hand).toEqual(hands.p2);
    for (const v of ids(4).map((id) => viewOf(t, id))) {
      expect(v.reveal).toBeUndefined();
      expect(JSON.stringify(v)).not.toContain("shared");
    }
  });

  it("doesn't wait for somebody who leaves, or whose phone fell asleep", () => {
    const t = until(table(4), "hunt");
    for (const id of ["p1", "p2", "p3"]) pick(t, id);
    expect(stateOf(t).settling).toBe(false);
    t.leave("p4");
    expect(stateOf(t).settling).toBe(true);
    until(t, "reveal");
    expect(viewOf(t, null).reveal).toMatchObject({ all: true });

    const u = until(table(4, 2), "hunt");
    u.asleep.add("p4");
    u.now += 16_000;
    for (const id of ["p1", "p2", "p3"]) pick(u, id);
    expect(stateOf(u).settling).toBe(true);
    until(u, "reveal");
    const r = viewOf(u, null).reveal!;
    expect(r.all).toBe(true);
    expect(r.points.p4).toBeUndefined();
    // Only the people in the frames, so that the TV never lights a square that isn't there.
    expect(Object.keys(r.where).sort()).toEqual(["p1", "p2", "p3"]);
    for (const at of Object.values(r.where)) expect(at).toBeGreaterThanOrEqual(0);
    // Next round the puzzle is made for three, and one tap brings them back.
    until(u, "hunt");
    expect(stateOf(u).quiet).toEqual(["p4"]);
    expect(rules.waiting(stateOf(u))).not.toContain("p4");
    expect(everywhere(stateOf(u).deal, ["p1", "p2", "p3"])).toHaveLength(1);
    u.asleep.delete("p4");
    pick(u, "p4");
    expect(stateOf(u).quiet).toEqual([]);
  });

  it("leaves time to pick up a phone that has gone dark, and doesn't fine the others for it", () => {
    const play = (wakes: boolean, trap = false) => {
      const t = until(table(4, 3), "hunt");
      t.asleep.add("p4");
      t.now += CONNECTED_MS + 1000;
      const three = ["p1", "p2", "p3"];
      const { hands, shared } = stateOf(t).deal;
      const blob = everywhere(stateOf(t).deal, three).find((b) => (b === shared) !== trap)!;
      for (const id of three) t.move(id, { type: "pick", n: hands[id].indexOf(blob) });
      expect(t.table.clock!.total).toBe(WAKE_SECONDS * 1000);
      // Those seconds are for her, so her phone mustn't say that nobody is waiting.
      expect(phoneLines(viewOf(t, "p4"), "p4", { picked: false, stuck: false, hushed: true }, String).note).toMatch(/^There's still time\./);
      t.now += (WAKE_SECONDS - 1) * 1000;
      // "Gran, your phone!" She has it in her hand when time is up, and hasn't found it yet.
      if (wakes) t.asleep.delete("p4");
      return viewOf(until(t, "reveal"), null).reveal!;
    };
    expect(play(true).points).toEqual(play(false).points);
    expect(play(true)).toMatchObject({ all: true, right: ["p1", "p2", "p3"] });
    // Nobody could tell them that it isn't on hers.
    expect(play(true, true)).toMatchObject({ all: true, right: ["p1", "p2", "p3"] });
  });

  it("doesn't end the round after a pause because the first one is back before the others", () => {
    const t = until(table(4, 3), "hunt");
    t.now += 6000;
    // Meanwhile three of them read their messages.
    for (const id of ["p2", "p3", "p4"]) t.asleep.add(id);
    t.pause(60_000);
    t.now += 2000;
    pick(t, "p1");
    // Long enough to find the phone, look at six creatures and say something about them.
    expect(t.table.clock!.at - t.now).toBeGreaterThan(8000);
    t.asleep.clear();
    t.now += 6000;
    for (const id of ["p2", "p3", "p4"]) pick(t, id);
    until(t, "reveal");
    expect(viewOf(t, null).reveal!.right).toHaveLength(4);
  });

  it("waits for somebody who is slow, and gives up on nobody for more than a round", () => {
    const t = table(4, 6);
    const quiet: string[][] = [];
    let counted = 0;
    for (let round = 1; round <= ROUNDS; round++) {
      until(t, "hunt");
      t.now += 8000;
      for (const id of ["p1", "p2", "p3"]) pick(t, id);
      // Gran misses the first one altogether, and then is always four seconds behind everybody.
      if (round > 1) {
        expect(stateOf(t).settling).toBe(false);
        t.now += 4000;
        pick(t, "p4");
      }
      until(t, "reveal");
      if (viewOf(t, null).reveal!.right.includes("p4")) counted++;
      quiet.push(stateOf(t).quiet);
    }
    expect(counted).toBe(4);
    expect(quiet.flat()).toEqual([]);

    // Awake, but not a single tap: two rounds of patience, one without, and another chance.
    const u = table(4, 6);
    const waited: boolean[] = [];
    for (let round = 1; round <= ROUNDS; round++) {
      until(u, "hunt");
      for (const id of ["p1", "p2", "p3"]) pick(u, id);
      waited.push(!stateOf(u).settling);
      until(u, "reveal");
    }
    expect(waited).toEqual([true, true, false, true, false]);
  });

  it("gives everybody four seconds to finish the argument once all are in", () => {
    const t = until(table(4), "hunt");
    for (const id of ids(4)) pick(t, id);
    expect(t.table.clock!.total).toBe(SETTLE_SECONDS * 1000);
    t.now += 3000;
    wrong(t, "p1");
    until(t, "reveal");
    expect(viewOf(t, null).reveal!.odd).toBe("p1");
  });

  it("gives a seat to somebody who walks in", () => {
    const t = until(table(3), "hunt");
    t.arrive("p9");
    expect(viewOf(t, "p9").hand).toHaveLength(HAND);
    for (const id of [...ids(3), "p9"]) pick(t, id);
    until(t, "reveal");
    expect(viewOf(t, null).reveal).toMatchObject({ all: true });
    expect(viewOf(t, null).reveal!.right).toContain("p9");
  });

  it("means it when it tells somebody new that they are in from the next round", () => {
    for (const phase of ["reveal", "name", "plaque"] as const) {
      const t = until(table(3), "hunt");
      for (const id of ids(3)) pick(t, id);
      until(t, phase);
      t.arrive("p9");
      if (phase === "reveal") expect(account(stateOf(t).reveal!, "p9", false).note).toBe("You're in from the next round.");
      until(t, "hunt");
      expect(viewOf(t, "p9").quiet).toEqual([]);
      for (const id of ids(3)) pick(t, id);
      expect(stateOf(t).settling).toBe(false);
      pick(t, "p9");
      expect(stateOf(t).settling).toBe(true);
    }
  });

  it("means it when it tells somebody whose phone was asleep, too", () => {
    for (const phase of ["reveal", "name", "plaque"] as const) {
      const t = until(table(4, 3), "hunt");
      t.asleep.add("p4");
      t.now += CONNECTED_MS + 1000;
      for (const id of ids(3)) pick(t, id);
      until(t, phase);
      t.asleep.delete("p4");
      if (phase === "reveal") expect(account(stateOf(t).reveal!, "p4", false).note).toBe("You're in from the next round.");
      until(t, "hunt");
      expect(viewOf(t, "p4").quiet).toEqual([]);
      for (const id of ids(3)) pick(t, id);
      expect(stateOf(t).settling).toBe(false);
      pick(t, "p4");
      expect(stateOf(t).settling).toBe(true);
    }
  });

  it.each(["hunt", "final"] as const)("deals six to somebody who dropped out and is back, in the %s", (phase) => {
    const t = until(table(4), phase);
    t.leave("p4");
    // Without a seat there is nothing to see.
    expect(viewOf(t, "p4")).toBeNull();
    t.now += 2000;
    t.people.find((p) => p.id === "p4")!.gone = false;
    t.table = returnTable(t.table, rules, "p4", t.ctx()).table;
    const v = viewOf(t, "p4");
    expect(v.hand).toHaveLength(HAND);
    expect(v.hand).toContain(stateOf(t).deal.shared);
    if (phase === "final") for (const hand of v.final!.hands!) expect(hand).toHaveLength(HAND);
    // Nobody has to wait for them, but one tap and they are in.
    expect(stateOf(t).quiet).toContain("p4");
    pick(t, "p4");
    expect(stateOf(t).quiet).not.toContain("p4");
  });

  it("starts with somebody else every round", () => {
    const t = until(table(4), "deal");
    const openers: (string | null)[] = [];
    while (stateOf(t).phase !== "ready") {
      if (stateOf(t).phase === "deal") openers.push(stateOf(t).opener);
      t.pass();
    }
    expect(openers).toEqual(["p1", "p2", "p3", "p4", "p1"]);
  });
});

describe("the final", () => {
  /** Plays the five rounds with everybody right, and stops at the final. */
  function arrive(people: number, seed = 1) {
    const t = table(people, seed);
    while (stateOf(t).phase !== "final") {
      if (stateOf(t).phase === "hunt" && !stateOf(t).settling) for (const id of ids(people)) pick(t, id);
      t.pass();
    }
    return t;
  }

  const final = (t: TestTable) => stateOf(t).final!;

  it("moves on the moment everybody has it, and pays the caller double", () => {
    const t = arrive(4);
    const before = { ...stateOf(t).scores };
    const caller = final(t).caller!;
    expect(before[caller]).toBe(Math.min(...Object.values(before)));
    expect(viewOf(t, "p1").final!.hands).toHaveLength(FINAL_DEALS);
    expect(viewOf(t, null).final!.hands).toBeUndefined();
    t.now += 3000;
    for (const id of ["p1", "p2", "p3"]) pick(t, id);
    expect(viewOf(t, null).final).toMatchObject({ at: 0, clash: false, last: { id: "p4", why: "missing" } });
    t.now += 2000;
    pick(t, "p4");
    expect(viewOf(t, null).final).toMatchObject({ at: 1, clash: false, last: null, done: [{ found: true, caller, without: null }] });
    expect(final(t).spent).toBeCloseTo(5);
    for (const id of ids(4)) expect(stateOf(t).scores[id] - before[id]).toBe(FINAL_MATCH + (id === caller ? FINAL_CALL : 0));
    expect(FINAL_CALL).toBe(FINAL_MATCH);
  });

  it("goes on without the last one after six seconds, whether they have the wrong one or none", () => {
    for (const how of ["wrong", "missing"] as const) {
      const t = arrive(4);
      const before = { ...stateOf(t).scores };
      t.now += 3000;
      if (how === "wrong") wrong(t, "p4");
      const had = stateOf(t).picks.p4?.blob ?? null;
      for (const id of ["p1", "p2", "p3"]) pick(t, id);
      expect(viewOf(t, null).final).toMatchObject({ clash: how === "wrong", last: { id: "p4", why: how } });
      expect(t.table.clock!.total).toBe((LAST_SECONDS + LAST_SPARE) * 1000);
      const { answer, caller } = { answer: stateOf(t).deal.shared, caller: final(t).caller };
      t.pass();
      expect(final(t)).toMatchObject({ at: 1, last: null, done: [{ blob: answer, found: true, without: { id: "p4", blob: had } }] });
      for (const id of ["p1", "p2", "p3"]) expect(stateOf(t).scores[id] - before[id]).toBe(FINAL_MATCH + (id === caller ? FINAL_CALL : 0));
      expect(stateOf(t).scores.p4).toBe(before.p4);
      // And they are waited for again in the next one.
      expect(stateOf(t).quiet).toEqual([]);
    }
  });

  it("starts six new seconds when the last one taps, but the wrong one", () => {
    const t = arrive(4);
    for (const id of ["p1", "p2", "p3"]) pick(t, id);
    t.now += 4000;
    wrong(t, "p4");
    expect(final(t).last).toEqual({ id: "p4", why: "wrong" });
    expect(t.table.clock!.at - t.now).toBe((LAST_SECONDS + LAST_SPARE) * 1000);
    t.now += (STUCK_SECONDS + 0.5) * 1000;
    pick(t, "p4");
    expect(final(t)).toMatchObject({ at: 1, done: [{ without: null }] });
  });

  it.each([3, 4, 5, 6])("never pays %i people for something that the one who is still looking doesn't have", (people) => {
    const t = arrive(people, 7);
    const { hands, shared } = stateOf(t).deal;
    // On every phone but one, and there is one of those for everybody.
    const trap = Object.values(hands).flat().find((b) => b !== shared && Object.values(hands).filter((h) => h.includes(b)).length === people - 1)!;
    const gran = ids(people).find((id) => !hands[id].includes(trap))!;
    const others = ids(people).filter((id) => id !== gran);
    for (const id of others) pick(t, id, trap);
    expect(final(t).last).toEqual({ id: gran, why: "missing" });
    t.pass();
    expect(final(t).done).toEqual([]);
    expect(Object.values(final(t).won).every((n) => n === 0)).toBe(true);
    // Now somebody has the wrong one, and it isn't Gran.
    expect(viewOf(t, null).final).toMatchObject({ at: 0, clash: true, last: null });
    for (const id of [gran, ...others]) pick(t, id);
    expect(final(t).done).toMatchObject([{ blob: shared, found: true, without: null }]);
    expect(final(t).won[gran]).toBeGreaterThan(0);
  });

  it("doesn't throw away what three have found when the host is tired of waiting for the fourth", () => {
    const t = arrive(4);
    t.now += 3000;
    for (const id of ["p1", "p2", "p3"]) pick(t, id);
    t.now += 1000;
    t.skip();
    expect(final(t)).toMatchObject({ at: 1, done: [{ found: true, without: { id: "p4", blob: null } }] });
    expect(final(t).won.p1).toBeGreaterThan(0);
    // If they don't agree, there is nothing to save.
    pick(t, "p1");
    wrong(t, "p2");
    t.now += 1000;
    t.skip();
    expect(final(t).done[1]).toMatchObject({ found: false, without: null });
  });

  it("doesn't say that somebody is wrong when only one phone is awake", () => {
    const t = arrive(4);
    for (const id of ["p2", "p3", "p4"]) t.asleep.add(id);
    t.pause(60_000);
    pick(t, "p1");
    expect(viewOf(t, null).final).toMatchObject({ clash: false, last: null });
  });

  it("counts a tap of the last one that was on its way when their ring ran out", () => {
    const t = arrive(4);
    for (const id of ["p1", "p2", "p3"]) pick(t, id);
    const { step } = t;
    t.now += (LAST_SECONDS + LAST_SPARE - 0.1) * 1000;
    t.move("p4", { type: "pick", n: stateOf(t).deal.hands.p4.indexOf(stateOf(t).deal.shared), at: LAST_SECONDS - 0.1 }, { step });
    expect(final(t).done).toMatchObject([{ found: true, without: null }]);
  });

  it("waits for everybody again after two deals in which nobody tapped anything", () => {
    const t = arrive(4);
    while (final(t).at < 2) t.pass();
    for (const id of ["p1", "p2"]) pick(t, id);
    expect(final(t)).toMatchObject({ at: 2 });
    for (const id of ["p3", "p4"]) pick(t, id);
    expect(final(t).done.at(-1)).toMatchObject({ found: true, without: null });
    expect(final(t).won.p4).toBeGreaterThan(0);
  });

  it("lets the others carry on when they weren't right either", () => {
    const t = arrive(4);
    pick(t, "p1");
    pick(t, "p2");
    wrong(t, "p3");
    expect(final(t).last).toEqual({ id: "p4", why: "missing" });
    t.pass();
    // Now it's down to p3.
    expect(final(t)).toMatchObject({ at: 0, last: { id: "p3", why: "wrong" } });
    pick(t, "p3");
    expect(final(t)).toMatchObject({ at: 1, done: [{ found: true }] });
    expect(final(t).won.p4).toBe(0);
  });

  it("has no last one among two people", () => {
    const t = arrive(2);
    pick(t, "p1");
    expect(final(t).last).toBe(null);
    wrong(t, "p2");
    expect(viewOf(t, null).final).toMatchObject({ clash: true, last: null });
  });

  it("can't be stalled by somebody who is ahead and would like it to stay that way", () => {
    const t = arrive(4);
    const [before, leader] = [{ ...stateOf(t).scores }, "p2"];
    while (stateOf(t).phase === "final" && !stateOf(t).closing) {
      const { at } = final(t);
      t.now += 4000;
      wrong(t, leader);
      for (const id of ["p1", "p3", "p4"]) if (final(t).at === at) pick(t, id);
      t.pass();
    }
    expect(final(t).done.filter((d) => d.found).length).toBeGreaterThanOrEqual(5);
    expect(stateOf(t).scores[leader]).toBe(before[leader]);
    for (const id of ["p1", "p3", "p4"]) expect(stateOf(t).scores[id] - before[id]).toBeGreaterThanOrEqual(150);
  });

  it("makes you live with a tap for three seconds", () => {
    const t = arrive(4);
    expect(viewOf(t, "p1").final!.stuck).toBe(null);
    t.now += 2000;
    wrong(t, "p1");
    expect(viewOf(t, "p1").final!.stuck).toBeCloseTo(2 + STUCK_SECONDS);
    t.now += 1500;
    const n = stateOf(t).deal.hands.p1.indexOf(stateOf(t).deal.shared);
    expect(t.move("p1", { type: "pick", n }, { quiet: true })).toMatchObject({ ok: false, code: "invalid" });
    t.now += 1600;
    pick(t, "p1");
    expect(stateOf(t).picks.p1.blob).toBe(stateOf(t).deal.shared);
    expect(viewOf(t, "p1").final!.stuck).toBeCloseTo(5.1 + STUCK_SECONDS);
    // In the hunt a change costs points instead, and is free to make.
    const u = until(table(4), "hunt");
    wrong(u, "p1");
    pick(u, "p1");
    expect(stateOf(u).picks.p1.changes).toBe(1);
  });

  it("puts a deal back when nobody agrees, and lasts a minute however it goes", () => {
    const t = arrive(4);
    const from = t.now;
    pick(t, "p1");
    t.pass();
    expect(final(t).done).toMatchObject([{ found: false, without: null }]);
    expect((t.now - from) / 1000).toBeCloseTo(FINAL_DEAL_SECONDS, 0);
    until(t, "tally");
    const seconds = (t.now - from) / 1000;
    expect(seconds).toBeGreaterThan(FINAL_SECONDS - 3);
    expect(seconds).toBeLessThan(FINAL_SECONDS + 2);
    expect(final(t).done.every((d) => !d.found)).toBe(true);
    until(t, "over");
    expect(t.over).toBe(true);
    expect(t.table.results!.headline).toMatch(/Nobody shouted anything useful\.$/);
  });

  it("isn't held up by phones that die, and never tells three people who are right that they are wrong", () => {
    const t = arrive(4);
    for (const id of ["p1", "p2"]) pick(t, id);
    t.asleep.add("p3");
    t.asleep.add("p4");
    t.presence = {};
    t.now += 1000;
    expect(viewOf(t, null).final).toMatchObject({ at: 0, clash: false });
    t.pass();
    expect(final(t)).toMatchObject({ at: 1, done: [{ found: true, without: null }] });
    expect(stateOf(t).quiet.sort()).toEqual(["p3", "p4"]);
    for (const id of ["p1", "p2"]) pick(t, id);
    expect(final(t)).toMatchObject({ at: 2 });
  });

  it("counts a find at the bell, also without the last one", () => {
    const t = arrive(4);
    for (let i = 0; i < 3; i++) t.pass();
    t.now += 12_000;
    for (const id of ["p1", "p2"]) pick(t, id);
    while (!stateOf(t).closing) t.pass();
    pick(t, "p3");
    t.pass();
    expect(stateOf(t).phase).toBe("tally");
    expect(final(t).done.at(-1)).toMatchObject({ found: true, without: { id: "p4", blob: null } });
  });

  it("ends on the word of the night", () => {
    const t = arrive(4);
    while (stateOf(t).phase === "final") {
      t.now += 5000;
      const { at } = final(t);
      for (const id of ids(4)) if (stateOf(t).phase === "final" && final(t).at === at) pick(t, id);
    }
    const { done } = final(t);
    until(t, "over");
    const times = stateOf(t).cast.map((c) => done.filter((d) => d.blob === c.blob).length);
    const top = stateOf(t).cast[times.indexOf(Math.max(...times))];
    expect(t.table.results!.headline).toMatch(/^[A-Z][a-z]+( and [A-Z][a-z]+)? (wins|share it) with \d+\. /);
    expect(t.table.results!.headline).toContain(`${top.name} was shouted ${Math.max(...times)} times.`);
  });

  it("ends early when every deal has been found", () => {
    const t = arrive(2);
    for (let i = 0; i < FINAL_DEALS; i++) {
      t.now += 1000;
      for (const id of ids(2)) pick(t, id);
    }
    expect(stateOf(t).phase).toBe("tally");
  });

  it("goes on to the next six when the host presses Skip, and not to the end", () => {
    const t = arrive(4);
    for (let i = 0; i < 2; i++) {
      t.now += 4000;
      pick(t, "p1");
      t.skip();
    }
    expect(viewOf(t, null).final).toMatchObject({ at: 2, done: [{ found: false }, { found: false }] });
    expect(final(t).spent).toBeCloseTo(8);
    // Nobody has missed anything, so nobody is left out of the third.
    expect(rules.waiting(stateOf(t)).sort()).toEqual(ids(4));
    // Skip and nothing else gets to the end, too.
    for (let i = 2; i < FINAL_DEALS; i++) t.skip();
    expect(stateOf(t).phase).toBe("tally");
  });
});

describe("two people and ten people", () => {
  it.each([2, 10])("%i: the whole game, always right, within eight minutes", (people) => {
    const t = table(people, 4);
    const from = t.now;
    while (!t.over) {
      const s = stateOf(t);
      if ((s.phase === "hunt" && !s.settling) || s.phase === "final") {
        t.now += 4000;
        for (const id of ids(people)) if (stateOf(t).phase === s.phase && stateOf(t).final?.at === s.final?.at) pick(t, id);
        if (stateOf(t).phase === "final") continue;
      }
      t.pass();
    }
    expect(stateOf(t).cast.length).toBeGreaterThanOrEqual(3);
    expect(Object.values(stateOf(t).scores).every((n) => n > 500)).toBe(true);
    expect((t.now - from) / 60_000).toBeLessThan(8);
    expect(JSON.stringify(t.table).length).toBeLessThan(40_000);
  });

  it("gives nothing to a phone that does nothing", () => {
    const t = table(4);
    while (!t.over) {
      const s = stateOf(t);
      if (s.phase === "hunt" && !s.settling) for (const id of ["p1", "p2", "p3"]) pick(t, id);
      t.pass();
    }
    expect(stateOf(t).scores.p4).toBe(0);
    expect(stateOf(t).scores.p1).toBeGreaterThan(300);
  });
});

/** People who tap what is shouted, whatever else, or nothing; whose phones go dark; who leave and come back; and a host with a restless finger. */
function restlessNight(seed: number) {
  const rng = seededRng(seed * 31 + 5);
  const chance = (p: number) => rng() < p;
  const t = table(2 + Math.floor(rng() * 7), seed);
  const wild = pickOne([0, 0.04, 0.12], rng);
  const here = () => t.people.filter((p) => !p.gone).map((p) => p.id);
  const awake = () => here().filter((id) => t.now - (t.presence[id] ?? 0) <= CONNECTED_MS);
  const won: Record<string, number> = {};
  let shout = { step: "", blob: "" };
  let before = structuredClone(stateOf(t));
  const look = () => {
    t.ctx();
    const s = stateOf(t);
    const where = `seed ${seed}, ${t.step}`;
    if (!t.over) expect(t.table.clock, where).not.toBeNull();
    for (const id of rules.waiting(s)) expect(here(), where).toContain(id);
    // What counts as a match is on every phone that is awake. In a round that is, unless it went dark and nothing was tapped on it since.
    const matched = (blob: string, hands: Deal["hands"], but: string[] = []) => {
      for (const id of awake()) if (hands[id] && !but.includes(id)) expect(hands[id], `${where}: ${id}`).toContain(blob);
    };
    if (s.phase === "reveal" && before.phase !== "reveal" && s.reveal!.all) matched(s.reveal!.answer, s.deal.hands, before.quiet.filter((id) => !s.picks[id]));
    if (before.phase === "reveal" && s.phase !== "reveal") for (const [id, n] of Object.entries(before.reveal!.points)) won[id] = (won[id] ?? 0) + n;
    const old = before.final?.done.length ?? 0;
    s.final?.done.slice(old).forEach((d, i) => {
      if (!d.found) return;
      matched(d.blob, (before.final ?? s.final!).deals[old + i].hands);
    });
    if (s.phase === "tally" && before.phase === "final") for (const [id, n] of Object.entries(s.final!.won)) won[id] = (won[id] ?? 0) + n;
    before = structuredClone(s);
  };
  for (let i = 0; i < 3000 && !t.over; i++) {
    const s = stateOf(t);
    const away = t.people.filter((p) => p.gone);
    if (chance(wild)) {
      const id = pickOne(here(), rng);
      if (chance(0.25) && here().length > 1) t.leave(id);
      else if (!t.asleep.delete(id)) t.asleep.add(id);
    } else if (chance(wild) && away.length) {
      const back = pickOne(away, rng);
      back.gone = false;
      t.asleep.delete(back.id);
      t.table = returnTable(t.table, rules, back.id, t.ctx()).table;
    } else if (chance(wild / 4) && t.people.length < 10) t.arrive(`p${20 + t.people.length}`);
    else if (chance(wild / 3)) t.skip();
    else if (chance(wild / 6)) t.pause(1000 + rng() * 90_000);
    else if ((s.phase === "hunt" || s.phase === "final") && chance(0.8)) {
      if (shout.step !== t.step) shout = { step: t.step, blob: pickOne(Object.values(s.deal.hands).flat(), rng) };
      const ready = here().filter((id) => !t.asleep.has(id) && s.deal.hands[id]);
      const id = ready.length ? pickOne(ready, rng) : null;
      t.now = Math.min(t.now + rng() * 1500, t.table.clock!.at - 500);
      if (id && (s.deal.hands[id].includes(shout.blob) || chance(0.3))) t.move(id, { type: "pick", n: s.deal.hands[id].includes(shout.blob) ? s.deal.hands[id].indexOf(shout.blob) : s.deal.hands[id].indexOf(s.deal.shared) }, { quiet: true });
      else if (chance(0.3)) t.pass();
    } else t.pass();
    look();
  }
  expect(t.over, `seed ${seed}`).toBe(true);
  for (const [id, n] of Object.entries(stateOf(t).scores)) expect(n, `seed ${seed}, ${id}`).toBe(won[id] ?? 0);
}

describe("evenings on which nobody sits still", () => {
  it("never calls something a match that somebody who is awake doesn't have, never gets stuck, and pays what it says", () => {
    for (let seed = 1; seed <= 30; seed++) restlessNight(seed);
  });
});

/* ------------------------------------------------------------------ */
/* The collection                                                      */
/* ------------------------------------------------------------------ */

describe("the collection", () => {
  it("is large, and every name fits on a plaque and is used once", () => {
    expect(SEEDS.length).toBeGreaterThanOrEqual(250);
    const names = Object.values(COLLECTION);
    expect(new Set(names.map((n) => n.toLowerCase())).size).toBe(names.length);
    for (const name of names) {
      expect(name.length, name).toBeLessThanOrEqual(NAME_MAX);
      expect(name, name).toMatch(/^[A-Z][A-Za-z' ,-]+$/);
    }
  });

  it("uses every body, and none too often", () => {
    const count = new Map<number, number>();
    for (const s of SEEDS) count.set(recipe(s).body, (count.get(recipe(s).body) ?? 0) + 1);
    expect(count.size).toBe(33);
    expect(Math.min(...count.values())).toBeGreaterThanOrEqual(4);
    expect(Math.max(...count.values())).toBeLessThanOrEqual(10);
  });

  it("has no two that are built the same", () => {
    const built = SEEDS.map((s) => JSON.stringify({ ...recipe(s), flip: false }));
    expect(new Set(built).size).toBe(built.length);
  });

  it("can draw every one of them and at least three lookalikes of each", () => {
    for (const s of SEEDS) {
      const twists = twistsFor(s);
      expect(twists.length, museumName(s)).toBeGreaterThanOrEqual(3);
      const drawn = [String(s), ...twists.map((t) => `${s}+${t}`)].map((id) => {
        const d = drawing(id);
        for (const n of [d.box.x, d.box.y, d.box.w, d.box.h]) expect(Number.isFinite(n), id).toBe(true);
        // Nothing may be so wide or so small that it is a crumb on a phone.
        expect(Math.max(d.box.w, d.box.h), id).toBeLessThan(170);
        expect(Math.max(d.box.w, d.box.h), id).toBeGreaterThan(60);
        return JSON.stringify([d.base, d.dark, d.ink, d.hat, d.eye]);
      });
      expect(new Set(drawn).size, museumName(s)).toBe(drawn.length);
    }
  });

  it("starts with the ones this room hasn't seen", () => {
    const fresh = new Set(SEEDS.slice(0, 60));
    const seen = Object.fromEntries(SEEDS.filter((s) => !fresh.has(s)).map((s) => [s, 5]));
    const shown: string[] = [];
    rules.start({ ...light(4, 3).table(), seen, markSeen: (x) => void shown.push(...x) });
    expect(shown).toHaveLength(13);
    expect(shown.filter((s) => fresh.has(Number(s))).length).toBeGreaterThanOrEqual(12);
  });

  it("finds a name for every lookalike that fits and isn't taken", () => {
    for (const twist of TWISTS) {
      const name = museumSays(`2+${twist}`, cast);
      expect(twistOf(`2+${twist}`)).toBe(twist);
      expect(name.length).toBeLessThanOrEqual(NAME_MAX);
      expect(museumSays(`2+${twist}`, [...cast, { blob: "3", name, by: null, turn: null, round: 5 }])).not.toBe(name);
    }
    expect(museumSays("2+hat", cast)).toBe("Croissant in a Hat");
    expect(museumSays("3", cast)).toBe(COLLECTION[3]);
    expect(museumSays("3", [{ blob: "9", name: COLLECTION[3], by: "p1", turn: "p1", round: 1 }])).toBe(`${COLLECTION[3]} II`);
  });

  it("puts the hat on the right part of the family's word", () => {
    const after = (name: string, twist = "hat") => museumSays(`2+${twist}`, [{ blob: "2", name, by: "p1", turn: "p1", round: 1 }]);
    expect(after("Ham on the Move")).toBe("Ham in a Hat");
    expect(after("The Plumber", "asleep")).toBe("Sleepy Plumber");
    expect(after("Not my boot!", "leg")).toBe("Boot Plus Leg");
    expect(after("Elephant, Rolled")).toBe("Elephant in a Hat");
    expect(after("Uncle Bob", "mustache")).toBe("Undercover");
    expect(after("Grandma", "spots")).toBe("Freckled Grandma");
    expect(after("Definitely a Duck", "upside")).toBe("Capsized Duck");
    for (const name of ["?", "The", "A", "Not", "...", "a a a a a a a a a", "Supercalifragilist"]) {
      for (const s of stems(name)) expect(s.length).toBeGreaterThan(0);
      for (const twist of TWISTS) expect(after(name, twist).length).toBeLessThanOrEqual(NAME_MAX);
    }
  });

  it("numbers a second one of the same name", () => {
    expect(numbered("Boot", cast)).toBe("Boot");
    expect(numbered("sad croissant", cast)).toBe("sad croissant II");
    const long: Named[] = [{ blob: "3", name: "Supercalifragilist", by: "p1", turn: "p1", round: 1 }];
    expect(numbered("Supercalifragilist", long)).toBe("Supercalifragil II");
  });

  it("changes one thing about a lookalike, not two: a hat doesn't replace the ears", () => {
    for (const s of SEEDS) if (twistsFor(s).includes("hat")) expect([null, "knob"], museumName(s)).toContain(recipe(s).top);
  });

  it("cuts nobody off at the edge of their picture", () => {
    for (const s of SEEDS) {
      for (const id of [String(s), ...twistsFor(s).map((t) => `${s}+${t}`)]) {
        const { base, over, box } = drawing(id);
        for (const { d, w } of [...base, ...over]) {
          const [x, y] = d.slice(1).split("C")[0].split(" ").map(Number);
          const edge = w / 2 + OUTLINE - 0.2;
          expect(x - edge, id).toBeGreaterThanOrEqual(box.x);
          expect(y - edge, id).toBeGreaterThanOrEqual(box.y);
          expect(x + edge, id).toBeLessThanOrEqual(box.x + box.w);
          expect(y + edge, id).toBeLessThanOrEqual(box.y + box.h);
        }
      }
    }
  });

  it("keeps the shows short", () => {
    for (let frames = 0; frames <= 10; frames++) {
      for (const [all, odd] of [[true, false], [false, false], [false, true]]) {
        const t = revealTimes({ frames, all, odd });
        expect(t.drops).toHaveLength(frames);
        const beats = [...t.drops, t.verdict, t.points, t.end];
        expect(beats).toEqual([...beats].sort((a, b) => a - b));
        expect(t.end).toBeLessThan(13.1);
      }
    }
    expect(tallyTimes(5).end).toBeLessThan(8);
  });
});

/* ------------------------------------------------------------------ */
/* A room full of talkers                                              */
/* ------------------------------------------------------------------ */

/** The rules with a clock and nothing else, for playing a few hundred games in a blink. */
function light(people: number, seed: number) {
  const rng = seededRng(seed);
  const seats: Seat[] = ids(people).map((id, i) => ({ id, name: id, avatar: i, bot: false, connected: true, gone: false }));
  const g = {
    now: 0,
    clock: null as { from: number; total: number } | null,
    s: null as unknown as State,
    rng,
    table: (): Table => ({
      now: g.now * 1000,
      rng,
      seats,
      options: {},
      gameNo: seed,
      seen: {},
      markSeen: () => {},
      timer: (total) => void (g.clock = total === null ? null : { from: g.now, total }),
      clock: g.clock && { elapsed: Math.min(g.clock.total, g.now - g.clock.from), total: g.clock.total, steady: false },
    }),
    /** Lets time run to `t`, with whatever is due on the way. */
    to(t: number) {
      while (g.clock && g.clock.from + g.clock.total <= t && g.s.phase !== "over") {
        g.now = g.clock.from + g.clock.total;
        const now = g.table();
        g.clock = null;
        g.s = rules.timeout(g.s, now);
      }
      g.now = Math.max(g.now, t);
    },
    pick(id: string, blob: string) {
      const n = g.s.deal.hands[id].indexOf(blob);
      const next = rules.move(g.s, id, { type: "pick", n }, g.table());
      if (!isRefusal(next)) g.s = next;
      return !isRefusal(next);
    },
  };
  g.s = rules.start(g.table());
  return g;
}

/** careful: when everybody has said yes. eager: when half have. shy: like careful, but never speaks. blind: taps anything at once, then plays eagerly. */
type Style = "careful" | "eager" | "shy" | "blind" | "mute";

/** One deal, talked through: somebody describes one of theirs, the others say yes or no, some of them wrongly. */
function talk(g: ReturnType<typeof light>, styles: Record<string, Style>) {
  const { rng } = g;
  const step = rules.step(g.s);
  const on = () => rules.step(g.s) === step;
  const { hands } = g.s.deal;
  const all = Object.keys(hands);
  const names = new Set(g.s.cast.map((c) => c.blob));
  const no: Record<string, Set<string>> = Object.fromEntries(all.map((id) => [id, new Set<string>()]));
  const plans: { at: number; id: string; blob: string }[] = [];
  const between = (a: number, b: number) => a + rng() * (b - a);
  const run = (t: number) => {
    plans.sort((a, b) => a.at - b.at);
    while (on() && plans.length && plans[0].at <= t) {
      const p = plans.shift()!;
      g.to(p.at);
      // Stuck with the last one? Then again in a moment.
      if (on() && !no[p.id].has(p.blob) && !g.pick(p.id, p.blob)) {
        plans.push({ ...p, at: p.at + 0.5 });
        plans.sort((a, b) => a.at - b.at);
      }
    }
    if (on()) g.to(t);
  };
  for (const id of all) if (styles[id] === "blind" || styles[id] === "mute") g.pick(id, pickOne(hands[id], rng));
  if (all.every((id) => styles[id] === "mute")) return;
  const speakers = all.filter((id) => styles[id] !== "shy" && styles[id] !== "mute");
  let who = g.s.final?.caller ?? g.s.opener ?? all[0];
  for (let turn = 0; on() && turn < 60; turn++) {
    if (!speakers.includes(who)) who = pickOne(speakers.length ? speakers : all, rng);
    const left = hands[who].filter((b) => !no[who].has(b));
    const blob = pickOne(left.length ? left : hands[who], rng);
    const known = names.has(blob);
    run(g.now + (known ? between(0.7, 1.4) : between(1.8, 3.8)));
    const yes = new Map([[who, blob]]);
    let refused = false;
    for (const id of all.filter((x) => x !== who).sort(() => rng() - 0.5)) {
      if (!on()) return;
      const kin = hands[id].find((b) => b !== blob && related(b, blob));
      const has = hands[id].includes(blob);
      if (has ? rng() < 0.92 : rng() < (kin ? 0.25 : 0.04)) yes.set(id, has ? blob : (kin ?? pickOne(hands[id], rng)));
      else refused = true;
      run(g.now + between(0.1, 0.6));
      for (const [p, b] of yes) {
        if (refused) no[p].add(b);
        else if (yes.size === all.length || ((styles[p] === "eager" || styles[p] === "blind") && yes.size - 1 >= (all.length - 1) / 2 && !g.s.picks[p])) plans.push({ at: g.now + between(0.5, 1.5), id: p, blob: b });
      }
      if (refused) break;
    }
    if (rng() < 0.5) who = pickOne(all, rng);
  }
}

function evening(styles: Style[], seed: number) {
  const g = light(styles.length, seed);
  const of = Object.fromEntries(ids(styles.length).map((id, i) => [id, styles[i]]));
  let before: Record<string, number> = {};
  let matches = 0;
  for (let guard = 0; g.s.phase !== "over" && guard < 400; guard++) {
    const phase = g.s.phase;
    if (phase === "ready") before = { ...g.s.scores };
    if (phase === "hunt" || phase === "final") talk(g, of);
    if (g.s.phase === "reveal" && phase !== "reveal" && g.s.reveal!.all) matches++;
    if (g.s.phase === phase && (phase !== "final" || styles.every((s) => s === "mute"))) g.to(g.clock!.from + g.clock!.total);
  }
  const best = Math.max(...Object.values(g.s.scores));
  const low = Math.min(...Object.values(before));
  const winners = ids(styles.length).filter((id) => g.s.scores[id] === best);
  return { before, winners, last: Object.keys(before).filter((id) => before[id] === low), scores: g.s.scores, matches, finds: g.s.final!.done.filter((d) => d.found).length, minutes: g.now / 60 };
}

function season(line: (i: number) => Style[], games: number) {
  const wins: Record<string, number> = {};
  const seats: Record<string, number> = {};
  const early: Record<string, number> = {};
  let [last, matches, finds, longest] = [0, 0, 0, 0];
  for (let i = 1; i <= games; i++) {
    const styles = line(i);
    const e = evening(styles, i);
    styles.forEach((s, k) => {
      seats[s] = (seats[s] ?? 0) + 1;
      early[s] = (early[s] ?? 0) + e.before[`p${k + 1}`];
      if (e.winners.includes(`p${k + 1}`)) wins[s] = (wins[s] ?? 0) + 1 / e.winners.length;
    });
    if (e.last.some((id) => e.winners.includes(id))) last++;
    matches += e.matches;
    finds += e.finds;
    longest = Math.max(longest, e.minutes);
  }
  /** Share of the games that somebody playing like this won, and their points before the final. */
  return { share: (s: Style) => (wins[s] ?? 0) / seats[s], before: (s: Style) => early[s] / seats[s], last: last / games, matches: matches / games, finds: finds / games, longest };
}

const turned = (list: Style[]) => (i: number) => list.map((_, k) => list[(k + i) % list.length]);

describe("balance, four people talking", () => {
  it("lets every sensible way of playing win, and last place catch up", () => {
    const r = season(turned(["careful", "eager", "shy", "careful"]), 90);
    for (const s of ["careful", "eager", "shy"] as const) {
      expect(r.share(s), s).toBeGreaterThan(0.1);
      expect(r.share(s), s).toBeLessThan(0.5);
    }
    expect(r.last).toBeGreaterThan(0.12);
    expect(r.last).toBeLessThan(0.4);
    expect(r.matches).toBeGreaterThan(2);
    expect(r.matches).toBeLessThan(4.7);
    expect(r.finds).toBeGreaterThan(2);
    expect(r.longest).toBeLessThan(6);
  });

  it("makes a blind tap in the first second cost more than it earns", () => {
    const r = season(turned(["blind", "careful", "careful", "careful"]), 90);
    expect(r.before("blind")).toBeLessThan(r.before("careful"));
  });

  it("gives next to nothing to a room that won't talk", () => {
    expect(season(() => ["mute", "mute", "mute", "mute"], 20).matches).toBeLessThan(0.1);
  });
});

describe("what the screens say", () => {
  const nameOf = (id: string) => ({ p1: "Gran", p2: "Ana", p3: "Dad", p4: "Bo" })[id] ?? id;
  type Verdict = { all: boolean; right: string[]; odd: string | null; known: string | null };
  const verdict = (x: Partial<Verdict>, here = x.right ?? []) => verdictLine({ all: false, right: [], odd: null, known: null, ...x }, here, nameOf);

  it("says one thing at a time while the cloths come off", () => {
    expect(dealLine({ round: 1, opener: "p1" }, false, nameOf)).toBe("One of your six is on everybody's phone. Describe, don't show.");
    expect(dealLine({ round: 1, opener: "p1" }, true, nameOf)).toBe("Gran starts.");
    expect(dealLine({ round: 1, opener: null }, true, nameOf)).toContain("Describe");
    expect(dealLine({ round: 3, opener: "p2" }, false, nameOf)).toBe("Round 3. Ana starts.");
    expect(huntLine({ round: 4, settling: false, in: [] }, ids(4))).toBeNull();
  });

  it("only says everybody when it was everybody", () => {
    const [here, three] = [ids(4), ["p1", "p2", "p3"]];
    expect(huntLine({ round: 1, settling: true, in: here }, here)).toBe("Everybody is in. All sure? Last chance to change.");
    // Bo sits this one out.
    expect(huntLine({ round: 1, settling: true, in: three }, here)).toBe("All sure? Last chance to change.");
    // Or his phone is asleep, and then somebody has to tell him.
    expect(huntLine({ round: 1, settling: true, in: three }, here, ["Bo"])).toBe("Bo's phone is asleep. Last chance to change.");
    expect(huntLine({ round: 1, settling: true, in: ["p1"] }, here, ["Bo", "Cy", "Dee"])).toBe("3 phones are asleep. Last chance to change.");
    expect(huntLine({ round: 1, settling: false, in: three }, here, ["Bo"])).toBe("Tap the one that's on every phone.");
    expect(verdict({ all: true, right: three }, here)).toBe("That's the one.");
    expect(verdict({ all: true, right: three }, three)).toBe("That's the one. All of you.");
  });

  it("has a true sentence for every ending of a round", () => {
    expect(verdict({ all: true, right: ["p1", "p2"] })).toBe("That's the one. Both of you.");
    expect(verdict({ all: true, right: ["p1", "p2", "p3"] })).toBe("That's the one. All of you.");
    expect(verdict({ all: true, right: ["p1", "p2"], known: "Croissant" })).toBe("You've met this one. Croissant.");
    expect(verdict({})).toBe("Nobody had it. It was there the whole time.");
    expect(verdict({ right: ["p1"], odd: "p1" })).toBe("Gran had it. Nobody listened to Gran.");
    expect(verdict({ right: ["p1"] })).toBe("Only Gran had it.");
    expect(verdict({ right: ["p1", "p2", "p3"], odd: "p4" })).toBe("It was this one.");
    expect([onPhones(1), onPhones(2)]).toEqual(["on 1 phone", "on 2 phones"]);
  });

  it("says what is different about a lookalike, whichever of the two was the answer", () => {
    const said = TWISTS.map((t) => [t, unlike(`5+${t}`, "5"), unlike("5", `5+${t}`)]);
    expect(said).toEqual([
      ["hat", "with a hat", "no hat"],
      ["mirror", "mirrored", "mirrored"],
      ["asleep", "asleep", "awake"],
      ["leg", "extra leg", "a leg short"],
      ["upside", "upside down", "right side up"],
      ["mustache", "mustache", "no mustache"],
      ["spots", "with spots", "no spots"],
    ]);
    // With two twists it is about the one on that person's wall. About another creature there is nothing to explain.
    expect(unlike("5+hat", "5+mirror")).toBe("with a hat");
    expect([unlike("5+hat", "5+hat"), unlike("5", "6"), unlike("5+hat", "55")]).toEqual([null, null, null]);
  });

  it("explains why it isn't the quickest one who names it, and only then", () => {
    const had: Named[] = [{ blob: "2", name: "Boot", by: "p3", turn: "p3", round: 1 }];
    const here = ["p1", "p2", "p3"];
    expect(turnLine({ right: ["p3", "p2"] }, "p2", had, here, nameOf)).toBe("Dad was first, but Dad has had a turn.");
    expect(turnLine({ right: ["p2", "p3"] }, "p2", had, here, nameOf)).toBeNull();
    expect(turnLine({ right: ["p3", "p2"] }, "p2", had, ["p1", "p2"], nameOf)).toBeNull();
    expect(turnLine({ right: ["p1", "p2"] }, "p2", had, here, nameOf)).toBeNull();
  });

  it("accounts for every point it gives, whatever happened", () => {
    const rng = seededRng(5);
    for (let game = 0; game < 40; game++) {
      const n = 2 + (game % 6);
      const t = table(n, 900 + game);
      const state = () => t.table.state as State;
      for (let guard = 0; guard < 400 && state().phase !== "ready"; guard++) {
        const s = state();
        if (s.phase === "hunt") {
          for (const id of Object.keys(s.deal.hands)) if (rng() < 0.9) t.move(id, { type: "pick", n: rng() < 0.75 ? s.deal.hands[id].indexOf(s.deal.shared) : Math.floor(rng() * HAND) });
        }
        if (s.phase === "reveal") {
          const r = s.reveal!;
          for (const id of r.frames.map((f) => f.id)) {
            const { note } = account(r, id, !!s.picks[id]);
            const sum = [...note.replace(/ less.*/, " less").matchAll(/(\d+)( less)?/g)].reduce((a, [, x, less]) => a + (less ? -1 : 1) * Number(x), 0);
            if (r.points[id]) expect(sum, note).toBe(r.points[id]);
            else expect(note, note).not.toMatch(/\d+,|for speed/);
          }
        }
        t.pass();
      }
    }
  });

  it("doesn't tell somebody who tapped nothing that they were wrong", () => {
    const r = { frames: ids(3).map((id) => ({ id, blob: id === "p3" ? null : "2", on: 3 })), answer: "2", where: {}, all: false, right: ["p1", "p2"], finder: "p1", odd: "p3", left: {}, points: { p1: NEARLY, p2: NEARLY, p3: 0 }, known: null };
    expect(account(r, "p3", false)).toEqual({ title: "You didn't tap one", note: "It was there the whole time." });
    expect(account(r, "p3", true).title).toBe("It was another one");
  });

  it("names somebody in the final only when the rules do", () => {
    const final = { at: 0, of: 16, seconds: 60, spent: 0, caller: "p1", done: [], won: {}, clash: false, last: null };
    const says = (x: Partial<NonNullable<View["final"]>>, closing = false) => finalLine({ closing, final: { ...final, ...x } }, nameOf);
    expect(says({})).toEqual({ line: "Gran calls. Double for Gran.", bad: false });
    expect(says({ clash: true })?.line).toBe("Somebody has the wrong one.");
    expect(says({ clash: true, last: { id: "p2", why: "wrong" } })).toEqual({ line: "Ana has something else.", bad: true });
    expect(says({ last: { id: "p2", why: "missing" } })?.line).toBe("Waiting for Ana.");
    expect(says({}, true)?.line).toBe("Time.");
    expect(says({ caller: null })).toBeNull();
    const phone = (x: Partial<NonNullable<View["final"]>>, me: string, picked: boolean, closing = false) => phoneLines({ phase: "final", opener: null, quiet: [], closing, final: { ...final, ...x } }, me, { picked, stuck: false, hushed: true }, nameOf).title;
    expect(phone({}, "p1", false)).toBe("Your call. Shout one. Double for you.");
    expect(phone({}, "p2", false)).toBe("Which one is on every phone?");
    expect(phone({}, "p2", true)).toBe("This one. Now help the others.");
    expect(phone({ last: { id: "p2", why: "missing" } }, "p2", false)).toBe("Everybody is waiting for you.");
    expect(phone({ last: { id: "p2", why: "wrong" }, clash: true }, "p2", true)).toBe("It's you. Everybody else has the same one.");
    expect(phone({ last: { id: "p2", why: "wrong" }, clash: true }, "p1", true)).toBe("Help Ana. Say what yours looks like.");
    expect(phone({ clash: true }, "p1", true)).toBe("Somebody is wrong. Is it you?");
    expect(phone({ clash: true }, "p1", true, true)).toBe("Time.");
    // A tap that is still on its way is nobody's mistake yet.
    const tapped = phoneLines({ phase: "final", opener: null, quiet: [], closing: false, final: { ...final, last: { id: "p2", why: "missing" } } }, "p2", { picked: true, stuck: true, hushed: true, sent: true }, nameOf);
    expect(tapped).toMatchObject({ title: "This one. Now help the others.", note: "Stuck with it. Ask somebody." });
    expect(tapped.bad).toBeUndefined();
  });

  it("says who thought of a name", () => {
    expect([byWhom({ by: "p1" }, nameOf), byWhom({ by: null }, nameOf)]).toEqual(["by Gran", "by the museum"]);
  });

  it("counts the shouting", () => {
    const done = (blob: string, times: number, found = true) => Array.from({ length: times }, () => ({ blob, found, caller: null, without: null }));
    expect([0, 1, 2, 5].map((n) => shouted("2", [...done("2", n), ...done("2", 3, false), ...done("11", 1)]))).toEqual([null, "shouted once", "shouted twice", "shouted 5 times"]);
  });
});

describe("what a slow network does to the final", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  const find = (x: Partial<FinalDone> = {}): FinalDone => ({ blob: "2", found: true, caller: "p1", without: null, ...x });
  /** A TV in the final. `hear` is news arriving, `shows` is what is on it at that moment. */
  const tv = (before: FinalDone[]) => {
    const done = [...before];
    let [stage, bells] = [2, 0];
    const reel = newsreel([FOUND_SECONDS, HELD_SECONDS], (n) => (stage = n), () => bells++);
    reel.hear(done.length);
    return {
      hear: (d?: FinalDone) => {
        if (d) done.push(d);
        reel.hear(done.length);
      },
      wait: (seconds: number) => vi.advanceTimersByTime(seconds * 1000),
      shows: () => applause(done.at(-1), stage),
      bells: () => bells,
    };
  };

  it("rings once and shouts the name in full, however late the TV hears of a find", () => {
    const t = tv([]);
    // The server dealt the next six when it was found, and the TV hears of it 0.9 seconds later.
    t.wait(0.9);
    const without = { id: "p2", blob: "2+hat" };
    t.hear(find({ without }));
    expect(t.bells()).toBe(1);
    t.wait(FOUND_SECONDS - 0.01);
    expect(t.shows()).toMatchObject({ found: { blob: "2" }, caught: without });
    t.wait(0.02);
    expect(t.shows()).toMatchObject({ found: null, caught: without });
    // The same news again is no news.
    t.hear();
    t.wait(HELD_SECONDS - FOUND_SECONDS);
    expect(t.shows()).toEqual({ found: null, away: null, caught: null });
    expect(t.bells()).toBe(1);
  });

  it("lets a second find take over from the first", () => {
    const t = tv([]);
    t.hear(find());
    t.wait(0.5);
    t.hear(find({ blob: "11" }));
    t.wait(FOUND_SECONDS - 0.01);
    expect(t.shows().found?.blob).toBe("11");
    t.wait(0.02);
    expect(t.shows().found).toBeNull();
    expect(t.bells()).toBe(2);
  });

  it("doesn't cheer again when the TV is reloaded", () => {
    const t = tv([find(), find({ blob: "11" })]);
    expect(t.bells()).toBe(0);
    expect(t.shows().found).toBeNull();
  });

  it("says that something was put away for a while, and doesn't call it found", () => {
    const t = tv([]);
    t.hear(find({ found: false }));
    expect(t.shows()).toMatchObject({ found: null, away: { blob: "2" } });
    t.wait(HELD_SECONDS + 0.01);
    expect(t.shows().away).toBeNull();
  });

  it("ignores a thumb that was on its way to the last six, however late the new ones come", () => {
    const dealt = 5000;
    const shown = dealt + 700;
    expect(looked(shown, shown + 80)).toBe(false);
    expect(looked(shown, shown + FRESH_SECONDS * 1000 - 1)).toBe(false);
    expect(looked(shown, shown + FRESH_SECONDS * 1000)).toBe(true);
  });

  it("knows somebody who is still hammering on the last six by the place they hit", () => {
    const last = { n: 2, at: 5000 };
    expect(hammered(last, 2, 5000 + 450)).toBe(true);
    expect(hammered(last, 3, 5000 + 450)).toBe(false);
    expect(hammered(last, 2, 5000 + HAMMER_SECONDS * 1000)).toBe(false);
    expect(hammered(null, 2, 5000)).toBe(false);
  });

  it("knows a finger that holds the phone from one that taps", () => {
    expect(rested(5000, 5000 + 900)).toBe(false);
    expect(rested(5000, 5000 + RESTING_SECONDS * 1000 + 1)).toBe(true);
    // A key and a screen reader have no finger.
    expect(rested(undefined, 5000)).toBe(false);
  });
});

describe("where everything hangs", () => {
  const sizes = [2, 3, 4, 5, 6, 7, 8, 9, 10];

  it.each(sizes)("has room for %i people, their pictures and their names", (n) => {
    for (const roomy of [true, false]) {
      for (const places of [row(n, roomy), apart(n, roomy)] as Place[][]) {
        expect(places).toHaveLength(n);
        for (const { frame, who, tag } of places) {
          expect(frame.x - (FRAME * frame.k) / 2).toBeGreaterThanOrEqual(-8);
          expect(frame.x + (FRAME * frame.k) / 2).toBeLessThanOrEqual(W + 8);
          expect(who.x - (FIGURE * who.k) / 2).toBeGreaterThanOrEqual(-12);
          expect(who.x + (FIGURE * who.k) / 2).toBeLessThanOrEqual(W + 12);
          // The top edge of the picture stays below the line of text.
          expect(frame.y - FRAME * frame.k).toBeGreaterThan(24);
          expect(tag.y + 34).toBeLessThanOrEqual(roomy ? LEDGE : LEDGE - (FRAME + 14) * SMALL);
        }
        for (let i = 1; i < n; i++) if (places[i].tag.y === places[i - 1].tag.y) expect(Math.abs(places[i].tag.x - places[i - 1].tag.x)).toBeGreaterThanOrEqual(places[i].tag.w);
      }
      // The line of text ends at 62, and a lamp stands out 30 above its picture: during the hunt it says who has tapped.
      for (const { frame } of row(n, roomy)) expect(frame.y - (FRAME + 30) * frame.k).toBeGreaterThan(62);
      // Nobody stands in front of the answer.
      for (const { frame } of apart(n, roomy)) expect(Math.abs(frame.x - answerAt(roomy).x) - (FRAME * frame.k) / 2).toBeGreaterThan(156 - 4);
    }
    for (const { who, tag } of floor(n)) {
      expect(who.x - (FIGURE * who.k) / 2).toBeGreaterThanOrEqual(-4);
      expect(tag.w).toBeGreaterThan(100);
    }
  });

  it.each(sizes)("leaves nobody out when %i people gather around", (n) => {
    for (const spots of [around(ids(n), "p2"), around(ids(n), null), audience(ids(n))]) {
      expect(Object.keys(spots).sort()).toEqual(ids(n).sort());
      for (const { x, k } of Object.values(spots)) {
        expect(x - (FIGURE * k) / 2).toBeGreaterThanOrEqual(-8);
        expect(x + (FIGURE * k) / 2).toBeLessThanOrEqual(W + 8);
        expect(k).toBeGreaterThan(0.28);
      }
    }
  });

  it("has room for the accused, whoever it is, beside their name", () => {
    const { frame, who } = CLOSE_UP;
    expect(frame.x - (FRAME * frame.k) / 2).toBeGreaterThan(832);
    expect(frame.x + (FRAME * frame.k) / 2).toBeLessThan(W);
    expect(frame.y - FRAME * frame.k).toBeGreaterThan(40);
    expect(who.y).toBeLessThan(LEDGE);
  });

  it("knows which way everything looks", () => {
    for (const s of SEEDS) {
      const eye = (id: string) => {
        const { eye, box } = drawing(id);
        return eye ? Math.sign(eye.x - box.x - box.w / 2) : 0;
      };
      // Upside down and in the mirror it looks the other way, and so does its drawing.
      for (const t of twistsFor(s)) if (t === "mirror" || t === "upside") expect([t, facing(`${s}+${t}`)]).toEqual([t, -facing(String(s))]);
      if (twistsFor(s).includes("mirror") && eye(String(s))) expect(eye(`${s}+mirror`)).toBe(-eye(String(s)));
    }
  });

  it("keeps the collection on the wall and on the ledge", () => {
    for (let n = 1; n <= 5; n++) {
      const cells = line(n);
      expect(cells[0].x - cells[0].w / 2).toBeGreaterThanOrEqual(-0.01);
      expect(shelf(n - 1, n).x + shelf(n - 1, n).w).toBeLessThanOrEqual(W + 0.01);
    }
  });

  it("brings pictures down in time and leaves them hanging still", () => {
    expect(drop(0, 1).up).toBeGreaterThan(400);
    expect(drop(1, 1).up).toBeCloseTo(0, 5);
    expect(Math.abs(drop(4, 1).turn)).toBeLessThan(0.05);
    // The last one shows its feet first, and then it is the last to land.
    expect(heldDrop(2 - 0.1, 2).up).toBeGreaterThan(100);
    expect(heldDrop(2 - 0.1, 2).up).toBeLessThan(160);
    expect(heldDrop(2 + LATE, 2).up).toBeCloseTo(0, 5);
    expect([hoist(0), hoist(1) > 400]).toEqual([0, true]);
    expect(bow(0, 58)).toBe(0);
    expect(bow(0.34, 58)).toBeGreaterThan(50);
    expect(Math.abs(bow(1.6, 58))).toBeLessThan(2);
  });
});
