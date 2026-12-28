/** Yacht, rule by rule as written in docs/TABLES.md, and then a few hundred whole games. */

import { describe, expect, it, vi } from "vitest";
import { bestBox, bestKeep, decide } from "@/games/yacht/bot";
import { BOXES, counting, entryWords, points, type Box, type Card } from "@/games/yacht/boxes";
import meta from "@/games/yacht/meta";
import rules, { type Mine, type Row, type Shown, type State, type View } from "@/games/yacht/rules";
import type { Options, PlayerId } from "@/hub/contract";
import { pocketMeta } from "@/hub/facts";
import { TestTable } from "../hub/harness";

// Whole games need longer than the usual five seconds on a busy computer.
vi.setConfig({ testTimeout: 30_000 });

/* ------------------------------------------------------------------ */
/* Setting up a position                                               */
/* ------------------------------------------------------------------ */

/** Only these people: the hub itself would give somebody on their own a computer to beat. */
const table = (people: number, options: Options = {}, seed = 1) => new TestTable(meta, rules, { people, bots: 0, options, seed });
const state = (t: TestTable) => t.table.state as State;
const see = (t: TestTable, me: PlayerId | null = null) => t.view(me).view as View;
const mine = (t: TestTable, me: PlayerId) => see(t, me).mine as Mine;
const row = (t: TestTable, me: PlayerId, box: Box) => mine(t, me).rows.find((r) => r.box === box) as Row;
const seat = (t: TestTable, id: PlayerId) => see(t).seats.find((s) => s.id === id)!;
const shown = (t: TestTable, id: PlayerId) => see(t).shown!.find((s) => s.id === id) as Shown;
const lines = (t: TestTable) => state(t).news.map((line) => line.text);
/** What the seats show at the top of every phone and under every name. */
const running = (t: TestTable, id: PlayerId) => t.view(null).seats.find((s) => s.id === id)!.score;

/** Puts these dice in front of somebody, as if they had just rolled them. */
function give(t: TestTable, id: PlayerId, dice: number[], rolls = 1): void {
  Object.assign(state(t).turns[id], { dice: [...dice], kept: dice.map(() => false), rolls });
}

const roll = (t: TestTable, me: PlayerId, keep: number[] = []) => t.move(me, { type: "roll", roll: state(t).turns[me].rolls + 1, keep });
const score = (t: TestTable, me: PlayerId, box: Box) => t.move(me, { type: "score", roll: state(t).turns[me].rolls, box });

/** Everybody writes these dice in this box, and the round is over. */
function playRound(t: TestTable, turns: Record<PlayerId, [Box, number[]]>): void {
  for (const [id, [box, dice]] of Object.entries(turns)) {
    give(t, id, dice);
    score(t, id, box);
  }
  expect(state(t).phase).toBe("show");
}

/** What the database does to an object: it files the keys by length and then by letter. */
function filed(x: unknown): unknown {
  if (Array.isArray(x)) return x.map(filed);
  if (typeof x !== "object" || x === null) return x;
  const keys = Object.keys(x).sort((a, b) => a.length - b.length || (a < b ? -1 : 1));
  return Object.fromEntries(keys.map((key) => [key, filed(x[key as keyof typeof x])]));
}

/** What the player is told when a move is turned away. */
function refusal(t: TestTable, me: PlayerId, move: unknown): string {
  const before = JSON.stringify(t.table.state);
  const res = t.move(me, move, { quiet: true });
  expect(res.ok).toBe(false);
  expect(JSON.stringify(t.table.state)).toBe(before);
  return res.ok ? "" : res.message;
}

/* ------------------------------------------------------------------ */

describe("the twelve boxes", () => {
  it.each<[Box, number[], number]>([
    ["ones", [1, 1, 3, 1, 6], 3],
    ["ones", [2, 3, 4, 5, 6], 0],
    ["twos", [2, 2, 4, 5, 6], 4],
    ["threes", [3, 1, 3, 3, 3], 12],
    ["fours", [4, 1, 2, 4, 6], 8],
    ["fives", [5, 5, 5, 5, 5], 25],
    ["sixes", [6, 6, 6, 1, 2], 18],
    ["fullHouse", [2, 3, 2, 3, 3], 13],
    ["fullHouse", [6, 6, 5, 5, 5], 27],
    ["fullHouse", [6, 6, 5, 5, 1], 0],
    ["fullHouse", [6, 6, 6, 6, 1], 0],
    // Five the same is not three of one and two of another.
    ["fullHouse", [4, 4, 4, 4, 4], 0],
    ["fourOfAKind", [5, 5, 1, 5, 5], 20],
    ["fourOfAKind", [5, 5, 5, 1, 1], 0],
    // Only four of the five count.
    ["fourOfAKind", [3, 3, 3, 3, 3], 12],
    ["littleStraight", [5, 3, 1, 2, 4], 30],
    ["littleStraight", [2, 3, 4, 5, 6], 0],
    ["littleStraight", [1, 2, 3, 4, 4], 0],
    ["bigStraight", [6, 2, 5, 3, 4], 30],
    ["bigStraight", [1, 2, 3, 4, 5], 0],
    ["choice", [6, 5, 5, 4, 3], 23],
    ["yacht", [4, 4, 4, 4, 4], 50],
    ["yacht", [4, 4, 4, 4, 1], 0],
  ])("%s with %j is worth %i", (box, dice, worth) => {
    expect(points(box, dice)).toBe(worth);
  });

  it("knows which dice count", () => {
    expect(counting("threes", [3, 1, 3, 2, 6])).toEqual([true, false, true, false, false]);
    expect(counting("fourOfAKind", [2, 6, 6, 6, 6])).toEqual([false, true, true, true, true]);
    expect(counting("fourOfAKind", [6, 6, 6, 6, 6])).toEqual([true, true, true, true, false]);
    expect(counting("choice", [1, 1, 2, 5, 6])).toEqual([true, true, true, true, true]);
    expect(counting("bigStraight", [1, 2, 3, 4, 5])).toEqual([false, false, false, false, false]);
  });

  it("pays 297 for a perfect card", () => {
    // 5 to 30 in the numbers, then 28, 24, 30, 30, 30 and 50. More would mean that a yacht passes for a full house.
    const all = Array.from({ length: 6 ** 5 }, (_, n) => [0, 1, 2, 3, 4].map((i) => 1 + (Math.floor(n / 6 ** i) % 6)));
    expect(BOXES.map((box) => Math.max(...all.map((dice) => points(box, dice))))).toEqual([5, 10, 15, 20, 25, 30, 28, 24, 30, 30, 30, 50]);
  });

  it("says it in words", () => {
    expect(entryWords("fullHouse", 27)).toBe("27 for a full house");
    expect(entryWords("fourOfAKind", 20)).toBe("20 for four of a kind");
    expect(entryWords("yacht", 0)).toBe("a zero in yacht");
  });
});

describe("a round", () => {
  it("starts for everybody at once, with a clock that always runs", () => {
    const t = table(4);
    expect(see(t)).toMatchObject({ phase: "roll", round: 1, rounds: 12, rolling: ["p1", "p2", "p3", "p4"], shown: null });
    expect(rules.waiting(state(t))).toEqual(["p1", "p2", "p3", "p4"]);
    expect(t.table.clock!.total).toBe(75_000);
    expect(mine(t, "p1")).toMatchObject({ dice: [], rolls: 0, rollsLeft: 3, nextRoll: 1, done: false, total: 0 });
  });

  it("throws the dice that aren't kept, and leaves the others where they are", () => {
    for (let seed = 1; seed <= 20; seed++) {
      const t = table(2, {}, seed);
      roll(t, "p1");
      const first = mine(t, "p1").dice;
      expect(first).toHaveLength(5);
      for (const die of first) expect([1, 2, 3, 4, 5, 6]).toContain(die);
      expect(mine(t, "p1").kept).toEqual([false, false, false, false, false]);
      roll(t, "p1", [1, 4]);
      expect(mine(t, "p1").dice[1]).toBe(first[1]);
      expect(mine(t, "p1").dice[4]).toBe(first[4]);
      expect(mine(t, "p1")).toMatchObject({ kept: [false, true, false, false, true], rolls: 2, rollsLeft: 1, nextRoll: 3 });
    }
  });

  it("rolls fair dice", () => {
    const seen = [0, 0, 0, 0, 0, 0, 0];
    for (let seed = 1; seed <= 400; seed++) {
      const t = table(1, {}, seed);
      roll(t, "p1");
      for (const die of mine(t, "p1").dice) seen[die]++;
    }
    for (let face = 1; face <= 6; face++) expect(Math.abs(seen[face] - 2000 / 6)).toBeLessThan(75);
  });

  it("allows three rolls", () => {
    const t = table(2);
    for (let i = 0; i < 3; i++) roll(t, "p1");
    expect(mine(t, "p1")).toMatchObject({ rolls: 3, rollsLeft: 0, nextRoll: null, whyNoRoll: "That was your last roll. Now fill a box." });
    expect(refusal(t, "p1", { type: "roll", roll: 3, keep: [] })).toBe("That was your last roll. Now fill a box.");
  });

  it("lets a box be filled after any roll", () => {
    for (const rolls of [1, 2, 3]) {
      const t = table(2);
      for (let i = 0; i < rolls; i++) roll(t, "p1");
      const sum = mine(t, "p1").dice.reduce((a, b) => a + b, 0);
      score(t, "p1", "choice");
      expect(row(t, "p1", "choice")).toMatchObject({ filled: sum, fresh: true });
    }
  });

  it("does not throw the dice twice for a double tap", () => {
    const t = table(2);
    const step = t.step;
    const tap = { type: "roll", roll: 1, keep: [] };
    t.move("p1", tap);
    expect(t.step).toBe(step);
    expect(refusal(t, "p1", tap)).toContain("Have another look");
    t.move("p1", { type: "roll", roll: 2, keep: [0] });
    expect(refusal(t, "p1", { type: "roll", roll: 2, keep: [0] })).toContain("Have another look");
    expect(mine(t, "p1").rolls).toBe(2);
  });

  it("does not write down dice that have changed since the player looked", () => {
    const t = table(2);
    roll(t, "p1");
    roll(t, "p1");
    expect(refusal(t, "p1", { type: "score", roll: 1, box: "choice" })).toBe("Your dice have changed. Have another look, then pick a box.");
  });

  it("turns away what makes no sense, and says what to do", () => {
    const t = table(2);
    expect(refusal(t, "p1", { type: "score", roll: 0, box: "ones" })).toBe("Roll the dice first.");
    expect(refusal(t, "p1", { type: "roll", roll: 1, keep: [0] })).toBe("Roll all five dice first. Then you can keep some.");
    roll(t, "p1");
    expect(refusal(t, "p1", { type: "roll", roll: 2, keep: [0, 1, 2, 3, 4] })).toBe("You are keeping all five. Let one go to roll again, or fill a box.");
    // Outside the five dice, the three rolls and the twelve boxes there is nothing.
    for (const nonsense of [{ type: "roll", roll: 2, keep: [5] }, { type: "roll", roll: 4, keep: [] }, { type: "roll", keep: [] }, { type: "score", roll: 1, box: "bonus" }, { type: "score", box: "ones" }]) refusal(t, "p1", nonsense);
    // The same die twice is one die.
    t.move("p1", { type: "roll", roll: 2, keep: [2, 2, 2, 2, 2] });
    expect(mine(t, "p1").kept).toEqual([false, false, true, false, false]);
  });

  it("fills one box a round, and each box once", () => {
    const t = table(2);
    give(t, "p1", [1, 1, 2, 3, 4]);
    score(t, "p1", "ones");
    expect(refusal(t, "p1", { type: "score", roll: 1, box: "twos" })).toBe("You have filled your box. Now wait for the others.");
    expect(refusal(t, "p1", { type: "roll", roll: 2, keep: [] })).toBe("You have filled your box. Now wait for the others.");
    give(t, "p2", [1, 1, 2, 3, 4]);
    score(t, "p2", "twos");
    expect(refusal(t, "p1", { type: "roll", roll: 1, keep: [] })).toBe("This round is over. Look up at the TV.");
    t.pass();
    give(t, "p1", [1, 1, 1, 3, 4]);
    expect(refusal(t, "p1", { type: "score", roll: 1, box: "ones" })).toBe("You have used ones already. Pick an empty box.");
    score(t, "p1", "threes");
    expect(state(t).cards.p1).toEqual({ ones: 2, threes: 3 });
  });

  it("fills the very last box by itself after the last roll, and says so", () => {
    const t = table(2);
    for (const id of ["p1", "p2"]) state(t).cards[id] = Object.fromEntries(BOXES.filter((box) => box !== "ones" && (id === "p1" || box !== "twos")).map((box) => [box, 0]));
    state(t).round = 12;
    roll(t, "p1");
    roll(t, "p1");
    // Until the last roll there is a choice: stop here, or go on.
    expect(mine(t, "p1")).toMatchObject({ done: false, nextRoll: 3 });
    roll(t, "p1");
    const ones = mine(t, "p1").dice.filter((die) => die === 1).length;
    expect(mine(t, "p1")).toMatchObject({ done: true, rolls: 3, total: ones, note: `You had one box left, so it filled itself: ${entryWords("ones", ones)}.` });
    expect(lines(t).at(-1)).toBe("{p1} is done. Only {p2} is still rolling.");
    // With two boxes left it is still for the player to say.
    for (let i = 0; i < 3; i++) roll(t, "p2");
    expect(mine(t, "p2")).toMatchObject({ done: false, note: "That was your last roll. Fill a box." });
  });

  it("is over when everybody has filled a box, and is shown for five seconds with four people", () => {
    const t = table(4);
    const step = t.step;
    for (const id of ["p3", "p1", "p4"]) {
      give(t, id, [1, 2, 3, 4, 6]);
      score(t, id, "choice");
      expect(t.step).toBe(step);
    }
    expect(see(t)).toMatchObject({ phase: "roll", rolling: ["p2"] });
    give(t, "p2", [1, 2, 3, 4, 6]);
    score(t, "p2", "choice");
    expect(see(t)).toMatchObject({ phase: "show", rolling: [] });
    expect(t.step).not.toBe(step);
    expect(rules.waiting(state(t))).toEqual([]);
    expect(t.table.clock!.total).toBe(5000);
    t.pass();
    expect(see(t)).toMatchObject({ phase: "roll", round: 2, shown: null });
    expect(t.table.clock!.total).toBe(75_000);
    for (const p of t.people) expect(mine(t, p.id)).toMatchObject({ dice: [], kept: [], rolls: 0, done: false });
  });
});

describe("the clock", () => {
  it("is not wound up again by a move", () => {
    const t = table(2);
    const { at } = t.table.clock!;
    t.now += 30_000;
    roll(t, "p1");
    score(t, "p1", "choice");
    expect(t.table.clock!.at).toBe(at);
  });

  it("fills the best box with the dice people have, and leaves the others alone", () => {
    const t = table(3);
    give(t, "p1", [6, 6, 6, 6, 2], 2);
    give(t, "p2", [1, 2, 3, 4, 5], 1);
    give(t, "p3", [5, 5, 5, 2, 1], 3);
    score(t, "p3", "fives");
    t.skip();
    expect(shown(t, "p1")).toMatchObject({ box: "fourOfAKind", points: 24, rolls: 2, late: true });
    expect(shown(t, "p2")).toMatchObject({ box: "littleStraight", points: 30, rolls: 1, late: true });
    expect(shown(t, "p3")).toMatchObject({ box: "fives", points: 15, rolls: 3, late: false });
    // The host pressed Skip, so nobody says that time was up.
    expect(lines(t)).toContain("Pencils down. A box is filled in for {p1} and {p2}.");
    expect(mine(t, "p1").note).toBe("The round ended before you chose, so this was written down for you: 24 for four of a kind.");
  });

  it("gives somebody who never rolled one roll, and no more", () => {
    const t = table(2);
    roll(t, "p1");
    score(t, "p1", "choice");
    t.asleep.add("p1");
    t.skip();
    expect(shown(t, "p2")).toMatchObject({ rolls: 1, late: true });
    expect(state(t).turns.p2.dice).toHaveLength(5);
    expect(Object.keys(state(t).cards.p2)).toHaveLength(1);
  });

  it("goes by itself after 75 seconds", () => {
    const t = table(2);
    const start = t.now;
    // Both phones keep checking in, or a stand-in would have played for them by now.
    while (t.now - start < 70_000) {
      t.now += 5000;
      t.ctx();
      expect(state(t).phase).toBe("roll");
    }
    t.pass();
    expect(t.now - start).toBe(75_000);
    expect(lines(t)).toContain("Pencils down. A box is filled in for {p1} and {p2}.");
  });

  it("does not pay: dozing brings in less than playing", () => {
    let dozing = 0;
    let playing = 0;
    for (let seed = 1; seed <= 25; seed++) {
      const t = table(2, {}, seed);
      while (!t.over) {
        if (state(t).phase === "roll") {
          while (rules.waiting(state(t)).includes("p1")) t.move("p1", decide(see(t, "p1")));
        }
        t.skip();
      }
      playing += running(t, "p1")!;
      dozing += running(t, "p2")!;
    }
    expect(playing / 25).toBeGreaterThan(140);
    expect(dozing / 25).toBeLessThan(playing / 25 - 25);
  });
});

/* ------------------------------------------------------------------ */

/** A card worked out by hand: 60 in the numbers, 13 + 20 + 30 + 30 + 23 + 50 below. */
const BY_HAND: [Box, number[], number][] = [
  ["ones", [1, 1, 1, 2, 3], 3],
  ["twos", [2, 2, 4, 5, 6], 4],
  ["threes", [3, 3, 3, 3, 1], 12],
  ["fours", [4, 4, 1, 2, 6], 8],
  ["fives", [5, 5, 5, 1, 2], 15],
  ["sixes", [6, 6, 6, 2, 1], 18],
  ["fullHouse", [2, 2, 3, 3, 3], 13],
  ["fourOfAKind", [5, 5, 5, 5, 1], 20],
  ["littleStraight", [1, 2, 3, 4, 5], 30],
  ["bigStraight", [2, 3, 4, 5, 6], 30],
  ["choice", [6, 5, 5, 4, 3], 23],
  ["yacht", [4, 4, 4, 4, 4], 50],
];

describe("a whole game", () => {
  it("adds up twelve boxes without a bonus", () => {
    const t = table(2);
    let total = 0;
    // The second player writes down zeros where they can: 1 2 2 5 6 fits nothing below, and 16 in choice.
    const poor: number[] = [1, 2, 2, 5, 6];
    for (const [i, [box, dice, worth]] of BY_HAND.entries()) {
      playRound(t, { p1: [box, dice], p2: [box, poor] });
      total += worth;
      expect(shown(t, "p1")).toMatchObject({ points: worth, total, totalBefore: total - worth });
      expect(t.over).toBe(false);
      t.pass();
      expect(t.over).toBe(i === 11);
    }
    // 1 + 4 + 0 + 0 + 5 + 6 + 0 + 0 + 0 + 0 + 16 + 0
    expect(t.table.results).toEqual({
      places: [{ id: "p1", score: 226, place: 1 }, { id: "p2", score: 32, place: 2 }],
      headline: "Ana wins with 226 points",
    });
    expect(see(t)).toMatchObject({ phase: "over", round: 12 });
    expect(seat(t, "p1")).toMatchObject({ filled: 12, total: 226, place: 1 });
    expect(lines(t).at(-1)).toBe("{p1} wins with 226 points.");
  });

  it("takes six boxes of your own choice in the quick game", () => {
    const t = table(2, { rounds: 6 });
    const [low, high] = [BY_HAND.slice(0, 6), BY_HAND.slice(6)];
    for (let i = 0; i < 6; i++) {
      expect(t.over).toBe(false);
      playRound(t, { p1: [low[i][0], low[i][1]], p2: [high[i][0], high[i][1]] });
      t.pass();
    }
    expect(t.table.results).toMatchObject({ places: [{ id: "p2", score: 166, place: 1 }, { id: "p1", score: 60, place: 2 }] });
    expect(seat(t, "p1")).toMatchObject({ filled: 6, card: { sixes: 18, choice: null, yacht: null } });
  });

  it("shares a place for equal totals", () => {
    const t = table(3, { rounds: 6 });
    for (const [box, dice] of BY_HAND.slice(0, 6)) {
      playRound(t, { p1: [box, dice], p2: [box, dice], p3: ["choice" in state(t).cards.p3 ? box : "choice", [1, 1, 1, 1, 1]] });
      t.pass();
    }
    // p3: 5 in choice, and five ones bring nothing in twos to sixes.
    expect(t.table.results).toEqual({
      places: [{ id: "p1", score: 60, place: 1 }, { id: "p2", score: 60, place: 1 }, { id: "p3", score: 5, place: 3 }],
      headline: "Ana and Bo share the win with 60 points",
    });
    expect(lines(t).at(-1)).toBe("{p1} and {p2} share the win with 60 points.");
  });

  it("can be played alone", () => {
    const t = table(1, { rounds: 6 }).play();
    const total = running(t, "p1");
    expect(t.table.results).toEqual({ places: [{ id: "p1", score: total, place: 1 }], headline: `Ana finishes with ${total} points` });
  });
});

describe("on phones alone", () => {
  /** Everybody writes a choice of 16, and the round is over. */
  const chooseAll = (t: TestTable) => {
    for (const { id } of t.table.seats) {
      give(t, id, [1, 2, 3, 4, 6]);
      score(t, id, "choice");
    }
  };
  const bar = (people: number, options: Options = {}) => new TestTable(meta, rules, { people, bots: 0, options, pocket: true });

  it("gives a round longer, and lets people read what everybody rolled for as long as they like", () => {
    const t = bar(3);
    expect(t.table.clock!.total).toBe(90_000);
    chooseAll(t);
    expect(see(t).phase).toBe("show");
    expect(t.table.clock).toMatchObject({ total: 14_000, reading: true });
  });

  it("shows the last round, with the totals, before the game is over", () => {
    const t = bar(2, { rounds: 6 });
    state(t).round = 6;
    chooseAll(t);
    expect(see(t)).toMatchObject({ phase: "show", round: 6, rounds: 6 });
    expect(see(t).shown!.map((s) => s.total)).toEqual([16, 16]);
    expect(t.over).toBe(false);
    t.pass();
    expect(t.over).toBe(true);
  });

  it("seats nobody else for somebody on their own, and doesn't keep them waiting", () => {
    expect(pocketMeta(meta)!.players).toMatchObject({ min: 1, max: 8, fillTo: 1 });
    const t = bar(1, { rounds: 6 });
    chooseAll(t);
    expect(t.table.clock!.total).toBe(1500);
    t.pass();
    expect(see(t)).toMatchObject({ phase: "roll", round: 2 });
    // The full card stays up at the end.
    state(t).cards.p1 = {};
    state(t).round = 6;
    chooseAll(t);
    expect(t.table.clock).toMatchObject({ total: 14_000, reading: true });
  });

  it("doesn't send anybody to a TV", () => {
    const t = bar(2);
    chooseAll(t);
    expect(refusal(t, "p1", { type: "roll", roll: 1, keep: [] })).toBe("This round is over. See what the others rolled.");
  });
});

describe("what everybody sees", () => {
  it("keeps everybody in their seat, whatever the database does to the state", () => {
    // The seats are p1, p2, p3, b1, b2, and the database would put b1 first.
    const t = new TestTable(meta, rules, { people: 3, bots: 2, seed: 6, options: { rounds: 6 } });
    while (!t.over) {
      const seen = [see(t), see(t, "p2")];
      expect(seen[0].seats.map((s) => s.id)).toEqual(["p1", "p2", "p3", "b1", "b2"]);
      t.table.state = filed(t.table.state);
      expect([see(t), see(t, "p2")]).toEqual(seen);
      if (t.answer() === 0) t.pass();
    }
  });

  it("crowns whoever is in front, once there is something to be proud of", () => {
    const t = table(3);
    const leading = () => see(t).seats.map((s) => s.leading);
    expect(leading()).toEqual([false, false, false]);
    playRound(t, { p1: ["ones", [1, 1, 2, 3, 4]], p2: ["ones", [1, 1, 2, 3, 4]], p3: ["yacht", [1, 1, 2, 3, 4]] });
    expect(leading()).toEqual([true, true, false]);
    const alone = table(1);
    playRound(alone, { p1: ["ones", [1, 1, 2, 3, 4]] });
    expect(seat(alone, "p1").leading).toBe(false);
  });

  it("shows the round once it is over: dice, box, points and who moved up", () => {
    const t = table(3);
    playRound(t, { p1: ["choice", [6, 6, 5, 5, 4]], p2: ["ones", [1, 2, 3, 4, 6]], p3: ["yacht", [1, 2, 3, 4, 6]] });
    expect(see(t).shown!.map((s) => [s.id, s.points, s.best, s.placeBefore, s.place])).toEqual([["p1", 26, true, 1, 1], ["p2", 1, false, 1, 2], ["p3", 0, false, 1, 3]]);
    expect(shown(t, "p3")).toMatchObject({ name: "Yacht", line: "A zero in yacht" });
    t.pass();
    playRound(t, { p1: ["sixes", [1, 1, 2, 3, 6]], p2: ["bigStraight", [6, 5, 4, 3, 2]], p3: ["threes", [6, 3, 1, 3, 3]] });
    expect(shown(t, "p2")).toMatchObject({ line: "30 for a big straight", best: true, totalBefore: 1, total: 31, placeBefore: 2, place: 2 });
    expect(shown(t, "p3").dice).toEqual([{ face: 1, counts: false }, { face: 3, counts: true }, { face: 3, counts: true }, { face: 3, counts: true }, { face: 6, counts: false }]);
    expect(see(t).seats.map((s) => [s.total, s.place, s.filled])).toEqual([[32, 1, 2], [31, 2, 2], [9, 3, 2]]);
  });

  it("says who is done, and never what they did", () => {
    const t = table(3);
    give(t, "p2", [6, 6, 6, 6, 6]);
    score(t, "p2", "yacht");
    expect(lines(t).at(-1)).toBe("{p2} is done.");
    expect(seat(t, "p2")).toMatchObject({ done: true, total: 0, filled: 0, card: { yacht: null } });
    expect(running(t, "p2")).toBe(0);
    give(t, "p1", [1, 1, 1, 1, 2]);
    score(t, "p1", "ones");
    expect(lines(t).at(-1)).toBe("{p1} is done. Only {p3} is still rolling.");
    give(t, "p3", [1, 1, 1, 1, 2]);
    score(t, "p3", "ones");
    expect(state(t).news.at(-1)).toMatchObject({ text: "A yacht for {p2}: five sixes, 50 points.", sound: "big", who: "p2" });
    expect(see(t).shown!.map((s) => s.yacht)).toEqual([false, true, false]);
    expect(seat(t, "p2")).toMatchObject({ total: 50, filled: 1, card: { yacht: 50 } });
    expect(running(t, "p2")).toBe(50);
  });

  it("has something to say about a round", () => {
    const t = table(2);
    expect(lines(t)).toEqual(["Round 1 of 12. Roll the dice."]);
    playRound(t, { p1: ["fullHouse", [6, 6, 5, 5, 5]], p2: ["choice", [6, 6, 5, 5, 4]] });
    expect(lines(t).at(-1)).toBe("{p1} tops the round with 27 for a full house.");
    t.pass();
    playRound(t, { p1: ["ones", [1, 1, 2, 3, 4]], p2: ["sixes", [6, 6, 5, 5, 4]] });
    // The TV shows only the newest line, so the lead has to be in it.
    expect(lines(t).at(-1)).toBe("Nobody beats {p2} this round: 12 for sixes. That puts them in the lead.");
    t.pass();
    playRound(t, { p1: ["yacht", [1, 1, 2, 3, 4]], p2: ["yacht", [6, 6, 5, 5, 4]] });
    expect(lines(t).at(-1)).toBe("Nobody gets a single point. The dice look pleased with themselves.");
    expect(see(t).shown!.map((s) => s.best)).toEqual([false, false]);
    t.pass();
    playRound(t, { p1: ["bigStraight", [2, 3, 4, 5, 6]], p2: ["littleStraight", [1, 2, 3, 4, 5]] });
    expect(lines(t).at(-1)).toBe("{p1} and {p2} share the best of the round with 30 each.");
    t.pass();
    playRound(t, { p1: ["yacht" in state(t).cards.p1 ? "choice" : "yacht", [6, 6, 6, 6, 6]], p2: ["twos", [2, 1, 1, 1, 1]] });
    expect(lines(t).at(-1)).toBe("Nobody beats {p1} this round: 30 for choice. That puts them in the lead.");
  });

  it("says who takes the lead when somebody else had the best of the round", () => {
    const t = table(3);
    playRound(t, { p1: ["sixes", [6, 6, 6, 1, 2]], p2: ["fives", [5, 5, 5, 1, 2]], p3: ["yacht", [1, 2, 3, 4, 6]] });
    t.pass();
    playRound(t, { p1: ["ones", [2, 3, 4, 5, 6]], p2: ["fours", [4, 4, 1, 2, 3]], p3: ["choice", [2, 3, 4, 5, 6]] });
    expect(lines(t).at(-1)).toBe("Nobody beats {p3} this round: 20 for choice. {p2} takes the lead.");
    t.pass();
    playRound(t, { p1: ["yacht", [3, 3, 3, 3, 3]], p2: ["yacht", [1, 1, 1, 1, 1]], p3: ["twos", [2, 1, 1, 1, 1]] });
    expect(lines(t).at(-1)).toBe("Yachts for {p1} and {p2}: 50 points each.");
  });

  it("announces the last round, and what there is to play for", () => {
    const beforeTheLast = (people: number, cards: State["cards"]) => {
      const t = table(people, { rounds: 6 });
      state(t).round = 5;
      t.skip();
      state(t).cards = cards;
      t.skip();
      expect(see(t)).toMatchObject({ round: 6, phase: "roll" });
      return lines(t).at(-1);
    };
    expect(beforeTheLast(2, { p1: { sixes: 18 }, p2: { choice: 25 } })).toBe("The last round. {p2} is 7 points ahead.");
    expect(beforeTheLast(2, { p1: { sixes: 24 }, p2: { choice: 25 } })).toBe("The last round. {p2} is one point ahead.");
    expect(beforeTheLast(3, { p1: { sixes: 24 }, p2: { choice: 24 }, p3: {} })).toBe("The last round, and {p1} and {p2} are level at the top.");
    expect(beforeTheLast(1, { p1: { sixes: 24 } })).toBe("The last round. Roll like you mean it.");
  });

  it("counts heads when the names would not fit on the TV", () => {
    const t = table(8);
    t.skip();
    expect(lines(t)).toContain("Pencils down. A box is filled in for 8 players.");
  });
});

describe("what my phone tells me", () => {
  it("shows what every empty box would bring now, and which dice count", () => {
    const t = table(2);
    state(t).cards.p1 = { sixes: 18 };
    give(t, "p1", [2, 5, 2, 2, 5], 2);
    const now = Object.fromEntries(mine(t, "p1").rows.map((r) => [r.box, r.now]));
    expect(now).toEqual({ ones: 0, twos: 6, threes: 0, fours: 0, fives: 10, sixes: null, fullHouse: 16, fourOfAKind: 0, littleStraight: 0, bigStraight: 0, choice: 16, yacht: 0 });
    expect(mine(t, "p1").rows.filter((r) => r.most).map((r) => r.box)).toEqual(["fullHouse", "choice"]);
    expect(row(t, "p1", "twos").counts).toEqual([true, false, true, true, false]);
    expect(row(t, "p1", "sixes")).toMatchObject({ filled: 18, fresh: false, counts: null, why: "You have used sixes already. Pick an empty box." });
    expect(mine(t, "p1").note).toBe("Keep what you like and roll the rest, or fill a box. You have one roll left.");
  });

  it("says why nothing can be done before the first roll and after the box", () => {
    const t = table(2);
    expect(mine(t, "p1").note).toBe("Roll all five dice.");
    for (const r of mine(t, "p1").rows) expect(r).toMatchObject({ now: null, counts: null, most: false, why: "Roll the dice first." });
    give(t, "p1", [3, 3, 3, 3, 1], 3);
    expect(mine(t, "p1").note).toBe("That was your last roll. Fill a box.");
    score(t, "p1", "threes");
    expect(mine(t, "p1")).toMatchObject({ done: true, nextRoll: null, total: 12, note: "You wrote down 12 for threes.", whyNoRoll: "You have filled your box. Now wait for the others." });
    for (const r of mine(t, "p1").rows) expect(r).toMatchObject({ now: null, why: "You have filled your box. Now wait for the others." });
  });

  it("agrees with the rules about what is allowed", () => {
    for (let seed = 1; seed <= 8; seed++) {
      const t = table(2, { rounds: 6 }, seed);
      while (!t.over) {
        const { rows, nextRoll, whyNoRoll, rolls } = mine(t, "p1");
        const saved = structuredClone(t.table);
        const allowed = (move: unknown) => {
          const { ok } = t.move("p1", move, { quiet: true });
          t.table = structuredClone(saved);
          return ok;
        };
        for (const r of rows) expect(allowed({ type: "score", roll: rolls, box: r.box })).toBe(r.why === null);
        expect(allowed({ type: "roll", roll: Math.min(3, rolls + 1), keep: [] })).toBe(nextRoll !== null);
        expect(whyNoRoll === null).toBe(nextRoll !== null);
        if (t.answer() === 0) t.pass();
      }
    }
  });
});

/* ------------------------------------------------------------------ */

describe("secrets", () => {
  it("keeps everybody's dice, rolls and boxes to themselves while a round is open", () => {
    for (let seed = 1; seed <= 8; seed++) {
      const t = table(4, { rounds: 6 }, seed);
      const screens = (id: PlayerId) => [null, ...t.people.map((p) => p.id).filter((x) => x !== id)].map((x) => JSON.stringify([t.view(x).view, t.view(x).seats]));
      while (!t.over) {
        if (state(t).phase === "roll") {
          for (const { id } of t.people) {
            const saved = structuredClone(t.table);
            const before = screens(id);
            // Everything about this player's round is different now, except whether they are done.
            const turn = state(t).turns[id];
            if (turn.box) {
              delete state(t).cards[id][turn.box];
              turn.box = BOXES.find((box) => box !== turn.box && state(t).cards[id][box] === undefined)!;
              state(t).cards[id][turn.box] = 777;
            }
            Object.assign(turn, { dice: [77, 77, 77, 77, 77], kept: [true, true, true, true, true], rolls: 2 });
            expect(screens(id)).toEqual(before);
            t.table = saved;
          }
        }
        if (t.answer() === 0) t.pass();
      }
    }
  });

  it("gives the TV nobody's dice, and people who watch nothing at all", () => {
    const t = table(3);
    roll(t, "p1");
    expect(see(t)).not.toHaveProperty("mine");
    expect(see(t, "p99")).toBeNull();
    expect(see(t).shown).toBeNull();
  });
});

/* ------------------------------------------------------------------ */

describe("the computer player", () => {
  const without = (...boxes: Box[]): Card => Object.fromEntries(BOXES.filter((box) => !boxes.includes(box)).map((box) => [box, 0]));

  it("keeps what is promising", () => {
    expect(bestKeep([6, 2, 6, 6, 1], {}, 12)).toEqual([0, 2, 3]);
    // Four in a row with both ends open.
    expect(bestKeep([2, 3, 4, 5, 5], {}, 12)).toHaveLength(4);
    // Two pairs, with only the full house left.
    expect(bestKeep([3, 3, 5, 5, 1], without("fullHouse"), 1)).toEqual([0, 1, 2, 3]);
    expect(bestKeep([4, 4, 1, 2, 6], without("yacht"), 1)).toEqual([0, 1]);
  });

  it("keeps what a person would keep", () => {
    const kept = (dice: number[]) => bestKeep(dice, {}, 12).map((i) => dice[i]);
    // The high pair, without an odd die for company.
    expect(kept([1, 2, 5, 6, 6])).toEqual([6, 6]);
    expect(kept([1, 1, 3, 4, 4])).toEqual([4, 4]);
    expect(kept([1, 4, 4, 5, 6])).toEqual([4, 4]);
    // A good full house stays whole. For a poor one, three fives may still go for more.
    for (const dice of [[5, 5, 6, 6, 6], [4, 4, 4, 6, 6], [4, 4, 5, 5, 5]]) expect(kept(dice)).toEqual(dice);
  });

  it("stops when it can't get better", () => {
    for (const dice of [[1, 2, 3, 4, 5], [2, 3, 4, 5, 6], [6, 6, 6, 6, 6], [6, 6, 5, 5, 5]]) expect(bestKeep(dice, {}, 12)).toEqual([0, 1, 2, 3, 4]);
  });

  it("picks a sensible box", () => {
    expect(bestBox([5, 5, 5, 5, 5], {}, 12)).toBe("yacht");
    expect(bestBox([6, 5, 4, 3, 2], {}, 12)).toBe("bigStraight");
    expect(bestBox([3, 3, 3, 3, 1], {}, 12)).toBe("threes");
    // A hopeless roll goes where it hurts least.
    expect(bestBox([1, 1, 2, 4, 6], {}, 12)).toBe("ones");
    // With one round left there is nothing to save up for.
    expect(bestBox([6, 6, 5, 4, 3], without("ones", "choice", "yacht"), 1)).toBe("choice");
    // Nor in the last round of the quick game, though boxes stay empty: nobody turns down 21 points for 18.
    expect(bestBox([6, 6, 6, 1, 2], without("ones", "twos", "threes", "fours", "fives", "sixes", "choice"), 1)).toBe("choice");
    expect(bestBox([1, 1, 1, 1, 6], without("ones", "twos", "threes", "fours", "fives", "sixes", "fourOfAKind"), 1)).toBe("sixes");
    // In the quick game it does not waste one of six rounds on ones.
    expect(bestBox([1, 1, 1, 5, 6], {}, 6)).not.toBe("ones");
  });

  it("plays about as well as a family that knows the game, and quickly", () => {
    let total = 0;
    let moves = 0;
    let time = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const t = table(1, {}, seed);
      while (!t.over) {
        const view = see(t, "p1");
        const start = performance.now();
        const move = decide(view);
        time += performance.now() - start;
        moves++;
        if (move) t.move("p1", move);
        else t.pass();
      }
      total += running(t, "p1")!;
    }
    expect(total / 60).toBeGreaterThan(140);
    expect(total / 60).toBeLessThan(180);
    expect(time / moves).toBeLessThan(5);
  });

  it("takes a seat against somebody on their own, and as many more as there are", () => {
    expect(new TestTable(meta, rules, { people: 1 }).table.seats.map((s) => s.id)).toEqual(["p1", "b1"]);
    const t = new TestTable(meta, rules, { people: 1, bots: 7, seed: 3, options: { rounds: 6 } }).play();
    for (const { filled } of see(t).seats) expect(filled).toBe(6);
  });
});

/* ------------------------------------------------------------------ */

/** expect() is too slow to be called a million times. */
function must(ok: boolean, what: string, t: TestTable): void {
  if (!ok) throw new Error(`${what} at ${t.step}: ${JSON.stringify(state(t))}`);
}

/** Everything that has to be true after every single move. */
function checkBooks(t: TestTable, before: State | null): void {
  const s = state(t);
  for (const { id } of t.people) {
    const turn = s.turns[id];
    const card = s.cards[id];
    must(turn.dice.length === (turn.rolls === 0 ? 0 : 5), "five dice, or none before the first roll", t);
    must(turn.dice.every((die) => Number.isInteger(die) && die >= 1 && die <= 6), "real dice", t);
    must(turn.rolls <= 3, "three rolls at most", t);
    // One box for each finished round, and this round's box holds what the dice are worth in it.
    must(Object.keys(card).length === s.round - (turn.box ? 0 : 1), "one box a round", t);
    if (turn.box) must(card[turn.box] === points(turn.box, turn.dice), "the right points", t);
    if (!before) continue;
    // What is written down stays written down, and a die that is kept stays where it is.
    must(Object.entries(before.cards[id]).every(([box, n]) => card[box as Box] === n), "nothing rubbed out", t);
    const last = before.turns[id];
    if (before.round !== s.round) must(turn.rolls === 0, "a fresh start", t);
    else if (turn.rolls === last.rolls) must(turn.dice.join() === last.dice.join(), "dice that lie still", t);
    else must(turn.rolls === last.rolls + 1 && turn.kept.every((kept, i) => !kept || turn.dice[i] === last.dice[i]), "one roll, without the kept dice", t);
  }
  for (const { id, total, card, filled } of see(t).seats) {
    must(total === Object.values(card).reduce<number>((sum, n) => sum + (n ?? 0), 0), "a total that adds up", t);
    must(filled === (s.phase === "roll" ? s.round - 1 : s.round), "only finished rounds in the open", t);
    must(rules.scores!(s)[id] === total, "the same total everywhere", t);
  }
}

describe("hundreds of whole games", () => {
  it.each([[12, 50], [6, 170]])("adds up after every move, in %i rounds", (rounds, games) => {
    for (let seed = 1; seed <= games; seed++) {
      const t = table(1 + (seed % 4), { rounds }, seed);
      let before: State | null = null;
      while (!t.over) {
        const waiting = rules.waiting(state(t));
        const id = waiting[seed % (waiting.length || 1)];
        const move = id ? decide(see(t, id)) : null;
        // Now and then somebody lets the clock run out.
        if (!move || (seed % 5 === 0 && t.moves % 17 === 16)) t.skip();
        else t.move(id, move);
        t.moves++;
        checkBooks(t, before);
        before = structuredClone(state(t));
      }
      for (const place of t.table.results!.places) expect(place.score).toBe(seat(t, place.id).total);
      for (const { id } of t.people) expect(Object.keys(state(t).cards[id])).toHaveLength(rounds);
    }
  });
});
