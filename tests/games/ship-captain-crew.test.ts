/** Ship, Captain, Crew: the rules one by one, and then a few thousand rounds in which every coin is counted. */

import { describe, expect, it, vi } from "vitest";
import { pickOne } from "@/game/rng";
import { decide } from "@/games/ship-captain-crew/bot";
import { boarding, cargoOf, missing, type Role, type Throw } from "@/games/ship-captain-crew/dice";
import meta from "@/games/ship-captain-crew/meta";
import { anybody, bestKeep, onceMore, potChance } from "@/games/ship-captain-crew/odds";
import rules, { type Move, type State, type View } from "@/games/ship-captain-crew/rules";
import type { Options, PlayerId } from "@/hub/contract";
import { TestTable } from "../hub/harness";

vi.setConfig({ testTimeout: 60_000 });

const NOBODY: null[] = [null, null, null, null, null];
/** People only, on phones alone. */
const table = (people = 4, options: Options = {}, seed = 1) => new TestTable(meta, rules, { people, bots: 0, options, seed, pocket: true });
const stateOf = (t: TestTable) => t.table.state as State;
const viewOf = (t: TestTable, me: PlayerId | null = null) => t.view(me).view as View;
const mineOf = (t: TestTable, me: PlayerId) => viewOf(t, me).mine!;
const lastLine = (t: TestTable) => stateOf(t).news.at(-1)!.text;
const waitingFor = (t: TestTable) => rules.waiting(stateOf(t));
const faces = (t: TestTable, me: PlayerId) => mineOf(t, me).dice.map((d) => d.face);
const rolesOf = (t: TestTable, me: PlayerId) => mineOf(t, me).dice.map((d) => d.role);

/** `me` rolls, and these faces come up on the dice that are rolled, from left to right. */
function throwDice(t: TestTable, me: PlayerId, ups: number[], keep: number[] = []): void {
  const rng = t.rng;
  const next = [...ups];
  t.rng = () => (next.shift()! - 0.5) / 6;
  t.move(me, { type: "roll", roll: stateOf(t).turns[me].throws.length + 1, keep });
  expect(next, "all of these dice were rolled").toEqual([]);
  t.rng = rng;
}
const stop = (t: TestTable, me: PlayerId) => t.move(me, { type: "stop", roll: stateOf(t).turns[me].throws.length });

/** `me` finishes the round with this cargo at the first roll, or without a ship if it is null. */
function finish(t: TestTable, me: PlayerId, cargo: number | null): void {
  if (cargo === null) for (let i = 0; i < 3; i++) throwDice(t, me, [1, 1, 2, 2, 3]);
  else {
    const high = Math.min(6, cargo - 1);
    throwDice(t, me, [6, 5, 4, high, cargo - high]);
    if (cargo < 12) stop(t, me);
  }
}
/** Everybody is done, and after a moment all the ships are there. */
function ships(t: TestTable): void {
  expect(stateOf(t).phase).toBe("done");
  t.pass();
  expect(stateOf(t).phase).toBe("show");
}
/** Everybody who rolls finishes with this, in seat order, and the ships are shown. */
function round(t: TestTable, ...cargo: (number | null)[]): void {
  stateOf(t).playing.forEach((id, i) => finish(t, id, cargo[i]));
  ships(t);
}

function refusal(t: TestTable, me: PlayerId, move: unknown): string {
  const before = JSON.stringify(t.table.state);
  const res = t.move(me, move, { quiet: true });
  expect(res.ok).toBe(false);
  expect(JSON.stringify(t.table.state)).toBe(before);
  return res.ok ? "" : res.message;
}

/* ------------------------------------------------------------------ */

describe("coming aboard", () => {
  const S = "ship";
  const C = "captain";
  const W = "crew";
  it.each<[number[], (Role | null)[], (Role | null)[]]>([
    [[1, 2, 3, 1, 2], NOBODY, NOBODY],
    // All three in one roll is fine, wherever they lie.
    [[4, 3, 6, 5, 1], NOBODY, [W, null, S, C, null]],
    // A captain without a ship is nobody, however many there are.
    [[5, 4, 5, 4, 3], NOBODY, NOBODY],
    [[6, 4, 4, 1, 1], NOBODY, [S, null, null, null, null]],
    [[6, 5, 5, 6, 1], NOBODY, [S, C, null, null, null]],
    // The second time round the ship is there already, and only the first of each counts.
    [[6, 6, 5, 5, 4], [S, null, null, null, null], [S, null, C, null, W]],
    [[6, 5, 4, 4, 4], [S, C, null, null, null], [S, C, W, null, null]],
    [[6, 5, 4, 6, 6], [S, C, W, null, null], [S, C, W, null, null]],
  ])("%j", (dice, before, after) => {
    expect(boarding(dice, before)).toEqual(after);
  });

  it("only counts the cargo with all three", () => {
    const lying = (...dice: number[]): Throw => ({ dice, kept: dice.map(() => false), roles: boarding(dice, NOBODY) });
    expect(cargoOf(undefined)).toBeNull();
    expect(cargoOf(lying(6, 5, 3, 6, 6))).toBeNull();
    expect(cargoOf(lying(6, 5, 4, 6, 6))).toBe(12);
    expect(cargoOf(lying(1, 5, 4, 6, 1))).toBe(2);
    expect(missing(lying(6, 4, 4, 1, 1).roles)).toBe("captain");
  });
});

describe("a round", () => {
  it("begins with a coin from everybody, and asks everybody at once", () => {
    const t = table(4);
    expect(viewOf(t)).toMatchObject({ phase: "roll", round: 1, rounds: 15, last: false, extra: 0, pot: 4, carried: 0, stake: 1, rolling: ["p1", "p2", "p3", "p4"], shown: null, ending: null, prompt: "Everybody is rolling." });
    expect(waitingFor(t)).toEqual(["p1", "p2", "p3", "p4"]);
    expect(lastLine(t)).toBe("Round 1 of 15, with 4 coins in the pot.");
    expect(t.table.clock).toBeNull();
    expect(viewOf(t, "p1").prompt).toBe("Roll all five dice.");
    expect(mineOf(t, "p1")).toEqual({ dice: [], throws: [], nextRoll: 1, rollsLeft: 3, next: { role: "ship", face: 6 }, cargo: null, canStop: false, choices: null, done: false });
  });

  it("sets ship, captain and crew aside by itself and rolls the rest", () => {
    const t = table(2);
    throwDice(t, "p1", [3, 6, 4, 1, 1]);
    expect(rolesOf(t, "p1")).toEqual([null, "ship", null, null, null]);
    expect(viewOf(t, "p1").prompt).toBe("You need a captain: a five. 2 rolls left.");
    expect(mineOf(t, "p1").dice[1]).toEqual({ face: 6, role: "ship", kept: false, fresh: true, cargo: false });
    // Four dice are rolled now, and the six stays where it is.
    throwDice(t, "p1", [5, 2, 4, 5]);
    expect(faces(t, "p1")).toEqual([5, 6, 2, 4, 5]);
    expect(rolesOf(t, "p1")).toEqual(["captain", "ship", null, "crew", null]);
    expect(mineOf(t, "p1").dice).toMatchObject([{ fresh: true, kept: false }, { fresh: false, kept: true }, { cargo: true }, { fresh: true }, { cargo: true }]);
    expect(viewOf(t, "p1")).toMatchObject({ prompt: "All aboard, with a cargo of 7. Keep it?", mine: { cargo: 7, canStop: true, nextRoll: 3, rollsLeft: 1, next: null } });
    expect(mineOf(t, "p1").throws).toHaveLength(2);
  });

  it("lets you roll either cargo die again, or both, or stop", () => {
    const start = () => {
      const t = table(2);
      throwDice(t, "p1", [6, 5, 4, 2, 5]);
      return t;
    };
    const t = start();
    expect(mineOf(t, "p1").choices).toEqual([
      { what: "high", keep: [4], faces: [5], again: [2], better: 4 / 6, worse: 1 / 6 },
      { what: "low", keep: [3], faces: [2], again: [5], better: 1 / 6, worse: 4 / 6 },
      { what: "none", keep: [], faces: [], again: [5, 2], better: 15 / 36, worse: 15 / 36 },
    ]);
    // With a pair it doesn't matter which one stays, so nobody is asked.
    const pair = table(2);
    throwDice(pair, "p1", [3, 5, 4, 3, 6]);
    expect(mineOf(pair, "p1").choices!.map((c) => [c.what, c.keep])).toEqual([["high", [0]], ["none", []]]);
    throwDice(t, "p1", [4], [4]);
    expect(faces(t, "p1")).toEqual([6, 5, 4, 4, 5]);
    expect(mineOf(t, "p1").dice[4].kept).toBe(true);
    const both = start();
    throwDice(both, "p1", [1, 3]);
    expect(faces(both, "p1")).toEqual([6, 5, 4, 1, 3]);
    const done = start();
    stop(done, "p1");
    expect(viewOf(done, "p1")).toMatchObject({ prompt: "Your cargo is 7. Only {p2} is still rolling.", mine: { done: true, nextRoll: null, rollsLeft: 0, choices: null, canStop: false } });
    expect(waitingFor(done)).toEqual(["p2"]);
  });

  it("ends by itself after the third roll, and with twelve", () => {
    const t = table(3);
    for (const dice of [[1, 1, 1, 1, 1], [6, 1, 1, 1, 1], [5, 1, 2, 3]]) throwDice(t, "p1", dice);
    expect(viewOf(t, "p1")).toMatchObject({ prompt: "Ship and captain, but no crew. 2 people are still rolling.", mine: { done: true } });
    throwDice(t, "p2", [6, 6, 6, 5, 4]);
    expect(viewOf(t, "p2")).toMatchObject({ prompt: "Your cargo is 12. Only {p3} is still rolling.", mine: { done: true } });
  });

  it("turns away what isn't possible, and says why", () => {
    const t = table(2);
    expect(refusal(t, "p1", { type: "stop", roll: 0 })).toBe("Roll the dice first.");
    expect(refusal(t, "p1", { type: "roll", roll: 2, keep: [] })).toMatch(/dice have changed/);
    throwDice(t, "p1", [6, 4, 1, 1, 1]);
    expect(refusal(t, "p1", { type: "stop", roll: 1 })).toBe("Without a captain your cargo counts for nothing. Roll again.");
    expect(refusal(t, "p1", { type: "roll", roll: 2, keep: [1] })).toBe("You can't keep anything before you have a captain.");
    // The same tap twice.
    expect(refusal(t, "p1", { type: "roll", roll: 1, keep: [] })).toMatch(/dice have changed/);
    throwDice(t, "p1", [4, 5, 1, 2]);
    expect(refusal(t, "p1", { type: "roll", roll: 3, keep: [0] })).toMatch(/stay by themselves/);
    expect(refusal(t, "p1", { type: "roll", roll: 3, keep: [3, 4] })).toMatch(/keeping both/);
    expect(refusal(t, "p1", { type: "roll", roll: 3, keep: [7] })).toMatch(/didn't make sense/);
    expect(refusal(t, "p1", { type: "stop", roll: 1 })).toMatch(/dice have changed/);
    stop(t, "p1");
    expect(refusal(t, "p1", { type: "roll", roll: 3, keep: [] })).toBe("You are done. Wait for the others.");
    finish(t, "p2", 5);
    expect(refusal(t, "p1", { type: "roll", roll: 1, keep: [] })).toBe("Everybody is done. Now for the ships!");
    t.pass();
    expect(refusal(t, "p1", { type: "roll", roll: 1, keep: [] })).toBe("This round is over. Wait for the next one.");
  });

  it("leaves everybody alone with their last roll for a moment, before all the ships are shown", () => {
    const t = table(3);
    finish(t, "p1", 7);
    finish(t, "p2", null);
    const rolling = t.step;
    finish(t, "p3", 12);
    expect(t.step).not.toBe(rolling);
    expect([waitingFor(t), t.table.clock!.total, t.view("p1").carryOn]).toEqual([[], 2500, null]);
    // The last one sees the twelve, and nobody else does.
    expect(viewOf(t, "p3")).toMatchObject({ phase: "done", prompt: "Your cargo is 12. Everybody is done.", shown: null, ending: null, mine: { cargo: 12, done: true, nextRoll: null } });
    expect(viewOf(t, "p2")).toMatchObject({ prompt: "Not even a ship. Everybody is done.", pot: 3, shown: null, ending: null, rolling: [], players: { p1: { done: true, coins: 0 }, p3: { done: true, coins: 0 } } });
    expect(viewOf(t)).toMatchObject({ prompt: "Everybody is done.", shown: null });
    expect(lastLine(t)).toMatch(/^Round 1/);
    t.pass();
    expect(viewOf(t)).toMatchObject({ phase: "show", ending: { winner: "p3", best: 12 }, players: { p1: { done: false }, p3: { coins: 3 } } });
  });

  it("tells the others no more than that somebody is done", () => {
    const t = table(3);
    const before = [t.step, JSON.stringify([viewOf(t), viewOf(t, "p2")])];
    throwDice(t, "p1", [6, 5, 4, 2, 5]);
    expect([t.step, JSON.stringify([viewOf(t), viewOf(t, "p2")])]).toEqual(before);
    stop(t, "p1");
    expect(t.step).toBe(before[0]);
    expect(viewOf(t, "p2")).toMatchObject({ players: { p1: { done: true, coins: 0 } }, rolling: ["p2", "p3"], shown: null });
    expect(lastLine(t)).toMatch(/^Round 1/);
  });
});

describe("the pot", () => {
  it("goes to the best cargo, and everybody sees every roll", () => {
    const t = table(3);
    finish(t, "p1", 7);
    throwDice(t, "p2", [6, 5, 1, 1, 2]);
    throwDice(t, "p2", [4, 1, 1]);
    throwDice(t, "p2", [4, 5]);
    for (const dice of [[6, 6, 5, 1, 1], [6, 6, 2], [6, 6, 3]]) throwDice(t, "p3", dice);
    ships(t);
    const v = viewOf(t);
    expect(v).toMatchObject({ phase: "show", pot: 3, rolling: [], ending: { winner: "p2", tied: [], best: 9, again: [], line: "{p2} takes 3 coins with a cargo of 9." } });
    expect(v.players).toMatchObject({ p1: { coins: 0 }, p2: { coins: 3, place: 1 } });
    expect(v.shown).toMatchObject([
      { id: "p1", cargo: 7, load: [6, 1], winner: false, near: false, missing: null, line: "7, with a six and a one" },
      { id: "p2", cargo: 9, load: [5, 4], winner: true, near: false, line: "9, with a five and a four" },
      { id: "p3", cargo: null, load: null, winner: false, near: true, missing: "crew", line: "Ship and captain, but no crew" },
    ]);
    expect(v.shown!.map((x) => x.throws.length)).toEqual([1, 3, 3]);
    expect(v.shown![1].throws[1]).toMatchObject([{ face: 6, kept: true, fresh: false }, { kept: true }, { face: 4, role: "crew", fresh: true }, { cargo: true }, { cargo: true }]);
    expect(PROMPTS(t)).toEqual(["Your 7 isn't enough against 9.", "Your 9 is the best cargo. You take 3 coins!", "Ship and captain, but no crew."]);
    // A page to read: nobody is asked anything, and it waits for a tap from everybody.
    expect([waitingFor(t), t.table.clock!.total, t.view("p1").carryOn!.left]).toEqual([[], 14_000, 3]);
    t.pass();
    expect(viewOf(t)).toMatchObject({ phase: "roll", round: 2, pot: 3, carried: 0 });
  });

  const PROMPTS = (t: TestTable) => stateOf(t).order.map((id) => viewOf(t, id).prompt);

  it("stays where it is after a tie, for the next round", () => {
    const t = table(3);
    round(t, 8, 5, 8);
    expect(viewOf(t)).toMatchObject({ pot: 3, ending: { winner: null, tied: ["p1", "p3"], best: 8, again: [] } });
    expect(lastLine(t)).toBe("{p1} and {p3} both have 8. The 3 coins stay in the pot.");
    expect(viewOf(t, "p1").prompt).toBe("8 and 8. The pot stays where it is.");
    t.pass();
    expect(viewOf(t)).toMatchObject({ round: 2, pot: 6, carried: 3 });
    round(t, 8, 8, 8);
    expect(lastLine(t)).toBe("3 players all have 8. The 6 coins stay in the pot.");
    expect(viewOf(t, "p1").prompt).toBe("3 of you have 8. The pot stays where it is.");
    t.pass();
    round(t, 3, 4, 2);
    expect(viewOf(t).players.p2.coins).toBe(9);
  });

  it("stays when nobody has a full crew", () => {
    const t = table(2);
    round(t, null, null);
    expect(viewOf(t)).toMatchObject({ ending: { winner: null, tied: [], best: null }, shown: [{ missing: "ship", line: "Not even a ship", near: false }, {}] });
    expect(lastLine(t)).toBe("Not one full crew. The 2 coins stay in the pot.");
    expect(viewOf(t, "p1").prompt).toBe("Not even a ship. But nobody else has a full crew.");
  });

  it("goes to the smallest cargo if it is the only one", () => {
    const t = table(2);
    round(t, null, 2);
    expect(lastLine(t)).toBe("{p2} takes 2 coins with a cargo of 2.");
  });

  it("knows that one more would have done it", () => {
    const t = table(3);
    round(t, 8, 9, 7);
    expect(viewOf(t).shown!.map((x) => x.near)).toEqual([true, false, false]);
  });
});

describe("the last round", () => {
  /** Two or more players, with one round to go. */
  function last(people = 3, coins: number[] = []): TestTable {
    const t = table(people);
    round(t, ...Array.from({ length: people }, (_, i) => (i ? null : 5)));
    Object.assign(stateOf(t), { round: 14, coins: Object.fromEntries(stateOf(t).order.map((id, i) => [id, coins[i] ?? 0])) });
    t.pass();
    return t;
  }

  it("costs everybody double", () => {
    const t = last(3);
    expect(viewOf(t)).toMatchObject({ round: 15, last: true, pot: 6, stake: 2 });
    expect(lastLine(t)).toBe("The last round, and everybody pays double: 6 coins in the pot.");
  });

  it("ends the match once everybody has seen it", () => {
    const t = last(3, [6, 1, 0]);
    round(t, 5, 9, 3);
    expect(t.over).toBe(false);
    expect(t.table.clock!.total).toBe(14_000);
    t.pass();
    expect(t.table.results).toEqual({ places: [{ id: "p2", score: 7, place: 1 }, { id: "p1", score: 6, place: 2 }, { id: "p3", score: 0, place: 3 }], headline: "Bo wins with 7 coins" });
    expect(viewOf(t)).toMatchObject({ phase: "over", pot: 6, ending: { winner: "p2" } });
  });

  it("rolls again for a tied pot, only with those who tied, for as long as it takes", () => {
    const t = last(3);
    round(t, 9, 4, 9);
    expect(lastLine(t)).toBe("{p1} and {p3} both have 9, so they roll again for the last pot.");
    expect(viewOf(t).ending!.again).toEqual(["p1", "p3"]);
    expect([viewOf(t, "p1").prompt, viewOf(t, "p2").prompt]).toEqual(["9 and 9. You roll again for the last pot.", "Your 4 isn't enough against 9."]);
    t.pass();
    expect(viewOf(t)).toMatchObject({ phase: "roll", round: 15, extra: 1, pot: 6, stake: 0, rolling: ["p1", "p3"], prompt: "{p1} and {p3} roll for the last pot.", players: { p2: { playing: false } } });
    expect(lastLine(t)).toBe("{p1} and {p3} roll again for 6 coins.");
    expect(waitingFor(t)).toEqual(["p1", "p3"]);
    expect(viewOf(t, "p2")).toMatchObject({ prompt: "{p1} and {p3} roll for the last pot. You watch." });
    expect(viewOf(t, "p2").mine).toBeUndefined();
    expect(refusal(t, "p2", { type: "roll", roll: 1, keep: [] })).toBe("This is a roll-off for the last pot, and you are not in it.");
    round(t, null, null);
    expect(lastLine(t)).toBe("Not one full crew, so {p1} and {p3} roll again for the last pot.");
    expect(viewOf(t).shown!.map((x) => x.id)).toEqual(["p1", "p3"]);
    expect([viewOf(t, "p1").prompt, viewOf(t, "p2").prompt]).toEqual(["Nobody has a full crew. You roll again.", "Not one full crew, so {p1} and {p3} roll again for the last pot."]);
    t.pass();
    expect(viewOf(t).extra).toBe(2);
    round(t, null, 4);
    expect(viewOf(t)).toMatchObject({ ending: { winner: "p3" }, players: { p3: { coins: 6 } } });
    t.pass();
    expect(t.over).toBe(true);
    expect(viewOf(t).sheet.slice(1).map((r) => [r.extra, Object.keys(r.cargo).length, r.winner])).toEqual([[false, 3, null], [true, 2, null], [true, 2, "p3"]]);
  });

  it("sends everybody back if nobody had a crew", () => {
    const t = last(2);
    round(t, null, null);
    expect(viewOf(t).ending!.again).toEqual(["p1", "p2"]);
    expect(viewOf(t, "p1").prompt).toBe("Nobody has a full crew. Everybody rolls again.");
  });
});

describe("the clock", () => {
  it("runs only if somebody asked for it, and then the computer rolls on", () => {
    const t = table(3, { clock: 25 });
    expect(t.table.clock!.total).toBe(25_000);
    throwDice(t, "p1", [6, 5, 4, 5, 5]);
    stop(t, "p1");
    throwDice(t, "p2", [6, 5, 4, 6, 4]);
    t.pass();
    ships(t);
    const v = viewOf(t);
    expect(v.phase).toBe("show");
    expect(v.shown!.map((x) => x.late)).toEqual([false, true, true]);
    expect(v.shown![2].throws.length).toBeGreaterThan(0);
  });
});

/* ------------------------------------------------------------------ */

describe("the chances", () => {
  it("add up to one, with a full crew in 54 of 100 rounds", () => {
    expect(anybody().reduce((sum, x) => sum + x, 0)).toBeCloseTo(1, 9);
    expect(1 - anybody()[0]).toBeCloseTo(0.54, 2);
  });

  it("are what happens at the table", () => {
    let crews = 0;
    const rounds = 4000;
    const t = table(1);
    for (let i = 0; i < rounds; i++) {
      Object.assign(stateOf(t), { round: 3, sheet: [] });
      while (stateOf(t).phase === "roll") t.answer();
      ships(t);
      crews += viewOf(t).shown![0].cargo === null ? 0 : 1;
      t.skip();
    }
    expect(crews / rounds).toBeGreaterThan(0.51);
    expect(crews / rounds).toBeLessThan(0.57);
  });

  it("make a bigger cargo worth more, and less so against more people", () => {
    for (const others of [1, 3, 7]) {
      const worth = Array.from({ length: 11 }, (_, i) => potChance(i + 2, others));
      expect([...worth].sort((a, b) => a - b)).toEqual(worth);
    }
    expect(potChance(9, 7)).toBeLessThan(potChance(9, 1));
    expect(onceMore([6], 11)).toEqual({ better: 1 / 6, worse: 4 / 6 });
  });

  it("say when to go on", () => {
    const worth = (cargo: number) => potChance(cargo, 1);
    expect(bestKeep(6, 6, 2, worth).keep).toBe("both");
    expect(bestKeep(6, 1, 2, worth).keep).toBe("high");
    expect(bestKeep(2, 1, 1, worth).keep).toBe("none");
    expect(bestKeep(5, 4, 1, worth).keep).toBe("both");
    expect(bestKeep(5, 4, 0, worth).keep).toBe("both");
  });
});

/** Goes on or stops as it likes. */
function anyMove(view: View, rng: () => number): Move {
  const { choices, nextRoll } = view.mine!;
  if (!choices) return { type: "roll", roll: nextRoll!, keep: [] };
  const what = pickOne([...choices, null], rng);
  return what ? { type: "roll", roll: nextRoll!, keep: what.keep } : { type: "stop", roll: nextRoll! - 1 };
}

describe("a few thousand rounds", () => {
  it("accounts for every coin, and for every die that was set aside", () => {
    let rounds = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const people = 1 + (seed % 8);
      const t = table(people, { rounds: seed % 2 ? 15 : 7 }, seed);
      while (!t.over) {
        const s = stateOf(t);
        const paid = people * (s.round + (s.round === s.rounds ? 1 : 0));
        const there = s.pot + Object.values(s.coins).reduce((sum, x) => sum + x, 0);
        if (there !== paid) throw new Error(`${there} coins instead of ${paid} at ${t.step}, seed ${seed}`);
        for (const { throws } of Object.values(s.turns)) {
          throws.forEach((x, i) => {
            const before = throws[i - 1];
            if (before && x.dice.some((face, k) => (x.kept[k] ? face !== before.dice[k] : before.roles[k] !== null))) throw new Error(`a die moved by itself at ${t.step}`);
          });
        }
        const id = waitingFor(t)[0];
        if (id) t.move(id, anyMove(viewOf(t, id), t.rng));
        else t.pass();
      }
      expect(stateOf(t).pot).toBe(0);
      rounds += stateOf(t).sheet.length;
    }
    expect(rounds).toBeGreaterThan(2000);
  });

  it("never shows anybody what somebody else has rolled", () => {
    for (let seed = 1; seed <= 20; seed++) {
      const t = table(2 + (seed % 7), { rounds: 7 }, seed);
      while (!t.over) {
        const id = waitingFor(t).at(-1);
        if (!id) {
          t.pass();
          continue;
        }
        const others = [null, ...stateOf(t).order.filter((x) => x !== id)];
        const screens = () => others.map((me) => JSON.stringify([viewOf(t, me), t.step, t.view(me).seats.map((s) => s.score)]));
        const before = screens();
        t.move(id, anyMove(viewOf(t, id), t.rng));
        // Whatever it was: as long as they aren't done, nothing has happened.
        if (waitingFor(t).includes(id) && stateOf(t).phase === "roll") expect(screens()).toEqual(before);
      }
    }
  });

  it("doesn't mind in which order the database files things", () => {
    const filed = (x: unknown): unknown => {
      if (Array.isArray(x)) return x.map(filed);
      if (typeof x !== "object" || x === null) return x;
      const keys = Object.keys(x).sort((a, b) => a.length - b.length || (a < b ? -1 : 1));
      return Object.fromEntries(keys.map((key) => [key, filed(x[key as keyof typeof x])]));
    };
    const play = (file: boolean) => {
      const t = new TestTable(meta, rules, { people: 3, bots: 2, seed: 4 });
      while (!t.over) {
        if (file) t.table.state = filed(t.table.state);
        if (t.answer() === 0) t.pass();
      }
      return JSON.stringify([t.table.results!.places.map((p) => [p.id, p.score]).sort(), viewOf(t).players, viewOf(t).shown]);
    };
    expect(play(true)).toBe(play(false));
  });
});

describe("the computer player", () => {
  it("rolls until all are aboard, and then minds its cargo", () => {
    const t = table(4);
    const thinks = () => rules.bot(viewOf(t, "p1"), "p1", t.rng, t.info());
    expect(thinks()).toEqual({ type: "roll", roll: 1, keep: [] });
    throwDice(t, "p1", [6, 5, 2, 2, 2]);
    expect(thinks()).toEqual({ type: "roll", roll: 2, keep: [] });
    throwDice(t, "p1", [4, 1, 6]);
    expect(decide(viewOf(t, "p1"))).toBe("high");
    expect(thinks()).toEqual({ type: "roll", roll: 3, keep: [4] });
    throwDice(t, "p2", [6, 5, 4, 6, 5]);
    expect(rules.bot(viewOf(t, "p2"), "p2", t.rng, t.info())).toEqual({ type: "stop", roll: 1 });
  });

  it("beats somebody who stops when they feel like it", () => {
    let won = 0;
    const games = 700;
    for (let seed = 1; seed <= games; seed++) {
      const t = table(2, { rounds: 7 }, seed);
      while (!t.over) {
        const id = waitingFor(t)[0];
        if (!id) t.pass();
        else t.move(id, id === "p1" ? (rules.bot(viewOf(t, id), id, t.rng, t.info()) as Move) : anyMove(viewOf(t, id), t.rng));
      }
      const { places } = t.table.results!;
      won += places[1].place === 1 ? 0.5 : places[0].id === "p1" ? 1 : 0;
    }
    // Mostly luck, but not only: about 60 in 100.
    expect(won / games).toBeGreaterThan(0.54);
  });
});
