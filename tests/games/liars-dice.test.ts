/** Liar's Dice, rule by rule as written in docs/TABLES.md, and then a few hundred whole games. */

import { describe, expect, it } from "vitest";
import meta from "@/games/liars-dice/meta";
import { liftSeconds } from "@/games/liars-dice/pace";
import rules, { type Mine, type Move, type State, type View } from "@/games/liars-dice/rules";
import { pickOne, type Rng } from "@/game/rng";
import type { Options, PlayerId } from "@/hub/contract";
import { TestTable } from "../hub/harness";

/* ------------------------------------------------------------------ */
/* Setting up a position                                               */
/* ------------------------------------------------------------------ */

/** Puts these dice under the cups of p1, p2, p3 and so on, and gives p1 the turn. No dice means they are out, first seat out first. */
function table(cups: number[][], options: Options = {}, bots = 0, pocket = false): TestTable {
  const t = new TestTable(meta, rules, { people: cups.length - bots, bots, options, pocket });
  const s = state(t);
  t.table.seats.forEach(({ id }, i) => {
    s.dice[id] = [...cups[i]];
    s.left[id] = cups[i].length;
    if (!cups[i].length) s.outs.push(id);
  });
  s.turn = t.table.seats[0].id;
  return t;
}

const state = (t: TestTable) => t.table.state as State;
const see = (t: TestTable, me: PlayerId | null = null) => t.view(me).view as View;
const mine = (t: TestTable, me: PlayerId) => see(t, me).mine as Mine;
const lines = (t: TestTable) => state(t).news.map((line) => line.text);
const statusOf = (t: TestTable, id: PlayerId) => see(t).seats.find((seat) => seat.id === id)!.status;
const diceOf = (t: TestTable, id: PlayerId) => see(t).seats.find((seat) => seat.id === id)!.dice;

const bid = (t: TestTable, me: PlayerId, count: number, face: number) => t.move(me, { type: "bid", count, face });
/** What the player is told when a move is turned away. */
function refusal(t: TestTable, me: PlayerId, move: unknown): string {
  const before = JSON.stringify(t.table.state);
  const res = t.move(me, move, { quiet: true });
  expect(res.ok).toBe(false);
  expect(JSON.stringify(t.table.state)).toBe(before);
  return res.ok ? "" : res.message;
}

/** Bids, calls and lifts the cups. */
function callAndLift(t: TestTable, bidder: PlayerId, count: number, face: number, caller: PlayerId, kind: "liar" | "spot" = "liar"): void {
  bid(t, bidder, count, face);
  if (state(t).phase === "bid") t.move(caller, { type: kind });
  t.pass();
  expect(state(t).phase).toBe("lifted");
}

/** The next roll, but with these dice. */
function nextRound(t: TestTable, cups: number[][]): void {
  t.pass();
  expect(state(t).phase).toBe("bid");
  t.table.seats.forEach(({ id }, i) => {
    expect(cups[i].length, `${id} should have ${state(t).left[id]} dice`).toBe(state(t).left[id]);
    state(t).dice[id] = [...cups[i]];
  });
}

/* ------------------------------------------------------------------ */

describe("the start", () => {
  it("gives everybody three dice, or five", () => {
    for (const dice of [3, 5]) {
      const t = new TestTable(meta, rules, { people: 4, options: { dice } });
      expect(see(t)).toMatchObject({ phase: "bid", round: 1, diceEach: dice, inPlay: 4 * dice, bid: null, call: null, lift: null, winner: null });
      for (const p of t.people) {
        expect(mine(t, p.id).dice).toHaveLength(dice);
        expect(mine(t, p.id).dice).toEqual([...mine(t, p.id).dice].sort());
      }
    }
  });

  it("starts with a different seat every game", () => {
    const starters = [1, 2, 3, 4, 5].map((gameNo) => see(new TestTable(meta, rules, { people: 4, gameNo })).turn);
    expect(starters).toEqual(["p1", "p2", "p3", "p4", "p1"]);
  });

  it("has no clock unless the host wants one", () => {
    expect(new TestTable(meta, rules, { people: 4 }).table.clock).toBeNull();
    const t = new TestTable(meta, rules, { people: 4, options: { clock: 25 } });
    expect(t.table.clock?.total).toBe(25_000);
    t.now += 9000;
    bid(t, "p1", 1, 2);
    expect(t.table.clock?.at).toBe(t.now + 25_000);
  });
});

describe("bidding", () => {
  const fresh = (options?: Options) => table([[2, 3, 4], [2, 3, 4], [2, 3, 4], [2, 3, 4]], options);

  it("goes round the table, past people without dice", () => {
    const t = table([[2, 3], [], [4], [5]]);
    bid(t, "p1", 1, 3);
    expect(see(t).turn).toBe("p3");
    expect(rules.waiting(state(t))).toEqual(["p3"]);
    bid(t, "p3", 1, 4);
    bid(t, "p4", 1, 5);
    expect(see(t).turn).toBe("p1");
    expect(see(t).bids.map((b) => b.who)).toEqual(["p1", "p3", "p4"]);
    expect(see(t).bid).toEqual({ who: "p4", count: 1, face: 5 });
    expect(see(t).seats[2].lastBid).toEqual({ who: "p3", count: 1, face: 4 });
  });

  it("takes more dice of any number, or as many dice of a higher one", () => {
    for (const [count, face, ok] of [
      [3, 5, true],
      [3, 6, true],
      [4, 2, true],
      [4, 4, true],
      [12, 2, true],
      [3, 4, false],
      [3, 3, false],
      [2, 6, false],
      [13, 5, false],
    ] as const) {
      const t = fresh();
      bid(t, "p1", 3, 4);
      const res = t.move("p2", { type: "bid", count, face }, { quiet: true });
      expect(res.ok, `${count} times ${face}`).toBe(ok);
    }
  });

  it("says why a bid is too low, or impossible", () => {
    const t = fresh();
    bid(t, "p1", 3, 4);
    expect(refusal(t, "p2", { type: "bid", count: 3, face: 4 })).toBe("That isn't higher than 3 fours. You need more than 3 dice, or 3 dice of a number higher than four.");
    expect(refusal(t, "p2", { type: "bid", count: 13, face: 4 })).toBe("There are only 12 dice under all the cups.");
    bid(t, "p2", 3, 6);
    expect(refusal(t, "p3", { type: "bid", count: 3, face: 2 })).toBe("That isn't higher than 3 sixes. You need more than 3 dice.");
    bid(t, "p3", 12, 5);
    expect(refusal(t, "p4", { type: "bid", count: 12, face: 2 })).toBe("That isn't higher than 12 fives. You need 12 dice of a number higher than five.");
  });

  it("allows bids on ones only when they aren't wild", () => {
    expect(refusal(fresh(), "p1", { type: "bid", count: 2, face: 1 })).toContain("Ones are wild");
    const t = fresh({ wild: false });
    bid(t, "p1", 2, 1);
    expect(see(t).bid).toEqual({ who: "p1", count: 2, face: 1 });
    // Ones are then simply the lowest number.
    bid(t, "p2", 2, 2);
    expect(refusal(t, "p3", { type: "bid", count: 2, face: 1 })).toContain("more than 2 dice");
  });

  it("is only for the player whose turn it is", () => {
    const t = fresh();
    expect(refusal(t, "p2", { type: "bid", count: 5, face: 5 })).toBe("It isn't your turn yet.");
    expect(refusal(t, "p2", { type: "liar" })).toBe("It isn't your turn yet.");
    expect(refusal(t, "p1", { type: "liar" })).toContain("There is no bid yet");
    expect(refusal(t, "p1", { type: "spot" })).toContain("There is no bid yet");
  });

  it("waits for no phone and takes no bids while the cups go up", () => {
    const t = fresh();
    bid(t, "p1", 3, 4);
    t.move("p2", { type: "liar" });
    for (const phase of ["called", "lifted"]) {
      expect(state(t).phase).toBe(phase);
      expect(rules.waiting(state(t))).toEqual([]);
      expect(see(t).turn).toBeNull();
      expect(refusal(t, "p2", { type: "bid", count: 5, face: 5 })).toContain("the cups are going up");
      t.pass();
    }
    expect(state(t).phase).toBe("bid");
  });
});

describe("calling liar", () => {
  it("costs the bidder a die when there are fewer", () => {
    // Fours: one with p1, one with p3, and the one of p2 counts too. That is 3.
    const t = table([[2, 4, 6], [1, 5, 5], [3, 4, 6], [2, 2, 3]]);
    callAndLift(t, "p1", 4, 4, "p2");
    expect(see(t).lift).toMatchObject({ count: 3, bidWasTrue: false, exact: false, loses: "p1", gains: null, knockedOut: null, starts: "p1" });
    expect([1, 2, 3, 4].map((n) => diceOf(t, `p${n}`))).toEqual([2, 3, 3, 3]);
    expect(lines(t).at(-1)).toBe("There are 3 fours, ones included. One short, so {p1} loses a die.");
  });

  it("costs the caller a die when there are exactly as many, or more", () => {
    for (const count of [2, 3]) {
      const t = table([[2, 4, 6], [1, 5, 5], [3, 4, 6], [2, 2, 3]]);
      callAndLift(t, "p1", count, 4, "p2");
      expect(see(t).lift).toMatchObject({ count: 3, bidWasTrue: true, exact: count === 3, loses: "p2", starts: "p2" });
      expect(diceOf(t, "p2")).toBe(2);
      t.pass();
      expect(see(t)).toMatchObject({ phase: "bid", round: 2, turn: "p2", inPlay: 11, bid: null, bids: [], call: null, lift: null });
      expect(mine(t, "p2").dice).toHaveLength(2);
    }
  });

  it("doesn't count ones when they aren't wild", () => {
    const t = table([[2, 4, 6], [1, 5, 5], [3, 4, 6], [2, 2, 3]], { wild: false });
    callAndLift(t, "p1", 3, 4, "p2");
    expect(see(t).lift).toMatchObject({ count: 2, bidWasTrue: false, loses: "p1" });
    expect(lines(t).at(-1)).toBe("There are 2 fours. One short, so {p1} loses a die.");
  });

  it("shows every die and marks the ones that count", () => {
    const t = table([[2, 4], [1, 5], [], [4, 4]]);
    callAndLift(t, "p1", 1, 4, "p2");
    expect(see(t).lift!.cups).toEqual([
      { id: "p1", dice: [{ face: 2, counts: false }, { face: 4, counts: true }], count: 1 },
      { id: "p2", dice: [{ face: 1, counts: true }, { face: 5, counts: false }], count: 1 },
      { id: "p4", dice: [{ face: 4, counts: true }, { face: 4, counts: true }], count: 2 },
    ]);
    expect(see(t).lift!.count).toBe(4);
  });

  it("holds its breath first: two seconds with the cups down, then long enough to count every die", () => {
    const t = table([[2, 4], [1, 5]]);
    bid(t, "p1", 1, 4);
    t.move("p2", { type: "liar" });
    expect(see(t)).toMatchObject({ phase: "called", call: { who: "p2", kind: "liar", forced: false }, bid: { who: "p1", count: 1, face: 4 }, lift: null });
    expect(t.table.clock?.total).toBe(2000);
    expect(diceOf(t, "p2")).toBe(2);
    t.pass();
    expect(state(t).phase).toBe("lifted");
    // Two fours, one after the other, and then the verdict.
    expect(t.table.clock?.total).toBe(7000);

    // With more to count and somebody going out it takes longer.
    const busy = table([[4, 4, 4], [1], [4, 4, 5], [2, 3]]);
    callAndLift(busy, "p1", 3, 4, "p2");
    expect(see(busy).lift).toMatchObject({ count: 6, knockedOut: "p2" });
    expect(busy.table.clock?.total).toBe(11_000);
  });

  it("says how close it was", () => {
    // Four fours with the wild one. p2 calls whatever p1 has bid.
    for (const [count, line] of [
      [2, "There are 4 fours, ones included. The bid was true with 2 to spare, so {p2} loses a die."],
      [3, "There are 4 fours, ones included. The bid was true, so {p2} loses a die."],
      [4, "There are exactly 4 fours, ones included. The bid was true, so {p2} loses a die."],
      [5, "There are 4 fours, ones included. One short, so {p1} loses a die."],
      [6, "There are 4 fours, ones included. It was a lie, so {p1} loses a die."],
      [7, "There are 4 fours, ones included. Not even close, so {p1} loses a die."],
    ] as const) {
      const t = table([[4, 4, 6], [1, 5, 5], [3, 4, 6]]);
      callAndLift(t, "p1", count, 4, "p2");
      expect(see(t).lift!.line).toBe(line);
      expect(lines(t).at(-1)).toBe(line);
    }
  });

  it("doesn't claim there is a four when only wild ones count", () => {
    const one = table([[2, 2], [1, 5]]);
    callAndLift(one, "p1", 1, 4, "p2");
    expect(see(one).lift).toMatchObject({ count: 1, bidWasTrue: true });
    expect(see(one).lift!.line).toBe("There is not a single four, but a wild one counts. The bid was true, so {p2} loses a die.");
    const two = table([[1, 2], [1, 5]]);
    callAndLift(two, "p1", 4, 4, "p2");
    expect(see(two).lift!.line).toBe("There is not a single four, but 2 wild ones count. It was a lie, so {p1} loses a die.");
  });

  it("happens by itself when nobody could bid higher", () => {
    const t = table([[6], [6]]);
    bid(t, "p1", 2, 6);
    expect(mine(t, "p2").note).toBe("Nobody can bid higher, so the table called for you. Look up at the TV.");
    expect(mine(t, "p1").note).toBe("{p2} calls you a liar. Look up at the TV.");
    expect(see(t)).toMatchObject({ phase: "called", call: { who: "p2", kind: "liar", forced: true } });
    expect(lines(t).at(-1)).toBe("Nobody can bid higher than that, so {p2} has to call {p1} a liar.");
    t.pass();
    expect(see(t).lift).toMatchObject({ count: 2, loses: "p2", knockedOut: "p2" });
  });

  it("is left to the player when there is something else to say", () => {
    const spot = table([[6], [6]], { spot: true });
    bid(spot, "p1", 2, 6);
    expect(mine(spot, "p2")).toMatchObject({ myTurn: true, raise: null, canCall: true, canSpot: true });
    expect(refusal(spot, "p2", { type: "bid", count: 2, face: 3 })).toBe("Nobody can bid higher than that. It's time to call.");

    // A ghost needs a moment to guess.
    const haunted = table([[6], [6], [6], []]);
    bid(haunted, "p1", 3, 6);
    expect(state(haunted).phase).toBe("bid");
    haunted.move("p4", { type: "guess", says: "true" });
    haunted.move("p2", { type: "liar" });
  });
});

describe("running out of dice", () => {
  it("lets the next player with dice start", () => {
    const t = table([[2], [3], [], [5, 5], [6]]);
    callAndLift(t, "p1", 1, 5, "p2");
    expect(see(t).lift).toMatchObject({ loses: "p2", knockedOut: "p2", starts: "p4" });
    t.pass();
    expect(see(t).turn).toBe("p4");
  });

  it("ends the game when one player is left, who wins; the others are placed by how long they lasted", () => {
    const t = table([[], [2], [3, 3], []]);
    state(t).outs = ["p4", "p1"];
    state(t).turn = "p2";
    callAndLift(t, "p2", 2, 2, "p3");
    expect(see(t)).toMatchObject({ phase: "lifted", winner: "p3", lift: { knockedOut: "p2", starts: null } });
    expect(t.over).toBe(false);
    t.pass();
    expect(see(t)).toMatchObject({ phase: "over", winner: "p3" });
    expect(t.table.results).toEqual({
      places: [
        { id: "p3", place: 1 },
        { id: "p2", place: 2 },
        { id: "p1", place: 3 },
        { id: "p4", place: 4 },
      ],
      headline: "Cy wins with 2 dice left",
    });
    expect(lines(t).at(-1)).toBe("{p3} is the last one with dice, and wins.");
  });
});

describe("ghosts", () => {
  /** p4 is a ghost with one right guess. One four and one wild one: 2 fours. */
  const haunted = (options?: Options) => {
    const t = table([[4, 5], [1, 2], [3, 3], []], options);
    state(t).right.p4 = 1;
    return t;
  };

  it("are the players without dice", () => {
    const t = table([[2], [3], [4], [5]]);
    callAndLift(t, "p1", 1, 2, "p2");
    expect(statusOf(t, "p2")).toBe("ghost");
    expect(mine(t, "p2").ghost).toEqual({ right: 0, needed: 2, says: null, canGuess: false });
    expect(see(t)).toMatchObject({ guessesNeeded: 2, seats: [{}, { guessedRight: 0 }, {}, {}] });
    expect(lines(t).at(-1)).toBe("{p2} is out of dice, and is now a ghost.");
  });

  it("guess about the bid on the table, and may change their mind until the call", () => {
    const t = haunted();
    expect(refusal(t, "p4", { type: "guess", says: "lie" })).toContain("There is no bid yet");
    bid(t, "p1", 2, 4);
    t.move("p4", { type: "guess", says: "lie" });
    expect(mine(t, "p4").ghost).toEqual({ right: 1, needed: 2, says: "lie", canGuess: true });
    t.move("p4", { type: "guess", says: "true" });
    expect(mine(t, "p4").ghost!.says).toBe("true");
    t.move("p2", { type: "liar" });
    expect(refusal(t, "p4", { type: "guess", says: "lie" })).toContain("the cups are going up");
    expect(mine(t, "p4").ghost).toMatchObject({ says: "true", canGuess: false });
  });

  it("have to guess again when the bid goes up", () => {
    const t = haunted();
    bid(t, "p1", 1, 4);
    t.move("p4", { type: "guess", says: "true" });
    bid(t, "p2", 2, 4);
    expect(mine(t, "p4").ghost!.says).toBeNull();
    t.move("p3", { type: "liar" });
    t.pass();
    expect(see(t).lift!.guesses).toEqual([]);
    expect(state(t).right.p4).toBe(1);
  });

  it("come back with one die after two right guesses", () => {
    const t = haunted();
    bid(t, "p1", 2, 4);
    t.move("p4", { type: "guess", says: "true" });
    t.move("p2", { type: "liar" });
    t.pass();
    expect(see(t).lift).toMatchObject({ loses: "p2", ghosts: [{ id: "p4", right: 1 }], guesses: [{ id: "p4", says: "true", right: true }], back: ["p4"] });
    expect(lines(t).slice(-2)).toEqual(["{p4} guessed right, 2 of 2.", "{p4} floats back into the game with one die."]);
    expect([statusOf(t, "p4"), diceOf(t, "p4")]).toEqual(["in", 1]);
    expect(state(t).outs).toEqual([]);
    t.pass();
    expect(mine(t, "p4").dice).toHaveLength(1);
    expect(see(t).inPlay).toBe(6);
  });

  it("need two right guesses when five or fewer started, and three with six or more", () => {
    for (const [players, needed] of [
      [4, 2],
      [5, 2],
      [6, 3],
      [8, 3],
    ] as const) {
      // The last one has no dice. Everybody else holds a six, so one six is always true.
      const t = table(Array.from({ length: players }, (_, i) => (i === players - 1 ? [] : [6, 6])));
      const ghost = `p${players}`;
      expect(see(t).guessesNeeded).toBe(needed);
      for (let right = 1; right <= needed; right++) {
        expect(statusOf(t, ghost)).toBe("ghost");
        bid(t, "p1", 1, 6);
        t.move(ghost, { type: "guess", says: "true" });
        t.move("p2", { type: "liar" });
        t.pass();
        expect(lines(t)).toContain(`{${ghost}} guessed right, ${right} of ${needed}.`);
        if (right === needed) break;
        // The same dice again, with the turn back at the start and nobody knocked out.
        state(t).left.p2 = 2;
        t.pass();
        t.table.seats.slice(0, -1).forEach(({ id }) => (state(t).dice[id] = [6, 6]));
        state(t).turn = "p1";
      }
      expect(see(t).lift!.back).toEqual([ghost]);
      expect(diceOf(t, ghost)).toBe(1);
    }
  });

  it("collect their right guesses round by round, but may come too late", () => {
    const t = table([[2], [3, 3], [4, 4], [5, 5]]);
    const guess = (says: "true" | "lie") => t.move("p1", { type: "guess", says });

    callAndLift(t, "p1", 3, 6, "p2");
    expect(see(t).lift).toMatchObject({ count: 0, knockedOut: "p1", starts: "p2" });
    expect(lines(t).at(-2)).toBe("There is not a single six. Not even close, so {p1} loses a die.");

    nextRound(t, [[], [3, 3], [4, 4], [5, 5]]);
    bid(t, "p2", 2, 3);
    guess("true");
    t.move("p3", { type: "liar" });
    t.pass();
    expect(state(t).right.p1).toBe(1);

    nextRound(t, [[], [3, 3], [4], [5, 5]]);
    bid(t, "p3", 2, 4);
    guess("lie");
    // Wrong this time, because there are exactly two. That costs nothing.
    bid(t, "p4", 2, 5);
    guess("lie");
    t.move("p2", { type: "liar" });
    t.pass();
    expect(state(t).right.p1).toBe(1);
    expect(see(t).seats[0].guessedRight).toBe(1);

    nextRound(t, [[], [1], [4], [5, 5]]);
    bid(t, "p2", 4, 5);
    guess("lie");
    t.move("p3", { type: "liar" });
    t.pass();
    // p2 goes out in the same round. p3 and p4 are still there, but that makes only two.
    expect(see(t).lift).toMatchObject({ count: 3, knockedOut: "p2", back: [] });
    expect(state(t).right.p1).toBe(2);
    expect(statusOf(t, "p1")).toBe("out");
  });

  it("are right about a lie as well, and don't lose anything by being wrong", () => {
    const right = haunted();
    bid(right, "p1", 3, 4);
    right.move("p4", { type: "guess", says: "lie" });
    right.move("p2", { type: "liar" });
    right.pass();
    expect(see(right).lift).toMatchObject({ bidWasTrue: false, back: ["p4"] });

    const wrong = haunted();
    bid(wrong, "p1", 3, 4);
    wrong.move("p4", { type: "guess", says: "true" });
    wrong.move("p2", { type: "liar" });
    wrong.pass();
    expect(see(wrong).lift).toMatchObject({ guesses: [{ id: "p4", says: "true", right: false }], back: [] });
    expect(see(wrong).seats[3]).toMatchObject({ status: "ghost", guessedRight: 1 });
    expect(mine(wrong, "p4").note).toBe("You guessed wrong. That makes 1 of 2.");
  });

  it("get nothing for not guessing", () => {
    const t = haunted();
    callAndLift(t, "p1", 2, 4, "p2");
    expect(see(t).lift).toMatchObject({ guesses: [], back: [] });
    expect(state(t).right.p4).toBe(1);
  });

  it("come back only once", () => {
    const t = haunted();
    state(t).returned = ["p4"];
    bid(t, "p1", 2, 4);
    expect(statusOf(t, "p4")).toBe("out");
    expect(mine(t, "p4").ghost).toBeNull();
    expect(refusal(t, "p4", { type: "guess", says: "true" })).toContain("back once already");
  });

  it("don't come back when only two are left, not even with the last right guess in that very round", () => {
    const t = table([[4, 5], [2], [3, 3], []]);
    state(t).right.p4 = 1;
    bid(t, "p1", 1, 4);
    t.move("p4", { type: "guess", says: "true" });
    t.move("p2", { type: "liar" });
    t.pass();
    expect(see(t).lift).toMatchObject({ knockedOut: "p2", guesses: [{ id: "p4", says: "true", right: true }], back: [] });
    expect(lines(t).slice(-2)).toEqual(["{p2} is out of dice. Only two are left, so nobody comes back now.", "{p4} guessed right, but too late to come back."]);
    expect(mine(t, "p4").note).toBe("You guessed right, but only two are left now, so nobody comes back.");
    expect([statusOf(t, "p2"), statusOf(t, "p4")]).toEqual(["out", "out"]);
    t.pass();
    bid(t, "p3", 1, 2);
    expect(refusal(t, "p4", { type: "guess", says: "true" })).toContain("Only two players are left");
  });

  it("are placed by the last time they were knocked out", () => {
    // p5 went out first, came back, and goes out again after p4.
    const t = table([[4, 5], [2, 2], [3, 3], [], [3]]);
    state(t).returned = ["p5"];
    state(t).turn = "p5";
    callAndLift(t, "p5", 5, 5, "p1");
    expect(state(t).outs).toEqual(["p4", "p5"]);
    expect(lines(t).at(-1)).toBe("{p5} is out of dice, this time for good.");
  });

  it("can be switched off", () => {
    const t = haunted({ ghosts: false });
    bid(t, "p1", 2, 4);
    expect(statusOf(t, "p4")).toBe("out");
    expect(refusal(t, "p4", { type: "guess", says: "true" })).toContain("no dice left");
  });

  it("can't bid, and players with dice can't guess", () => {
    const t = haunted();
    bid(t, "p1", 2, 4);
    expect(refusal(t, "p4", { type: "bid", count: 5, face: 5 })).toContain("You are a ghost now");
    expect(refusal(t, "p2", { type: "guess", says: "true" })).toContain("You still have dice");
  });

  it("guess in secret: until the cups are up nobody can tell, and nobody is held up", () => {
    const watchers: (PlayerId | null)[] = [null, "p1", "p2", "p3", "p5"];
    const after = (says: "true" | "lie" | null) => {
      const t = table([[4, 5], [1, 2], [3, 3], [], []], { clock: 25 });
      bid(t, "p1", 2, 4);
      const { step, table: before } = t;
      if (says) t.move("p4", { type: "guess", says });
      expect(t.step).toBe(step);
      expect(t.table.clock).toEqual(before.clock);
      expect(t.table.stepAt).toBe(before.stepAt);
      expect(rules.waiting(state(t))).toEqual(["p2"]);
      const seen = [watchers.map((id) => see(t, id))];
      t.move("p2", { type: "liar" });
      seen.push(watchers.map((id) => see(t, id)));
      return seen;
    };
    expect(after("true")).toEqual(after(null));
    expect(after("lie")).toEqual(after(null));
  });

  it("guess for themselves when they are computers, but not for people who left", () => {
    const t = table([[4, 5], [1, 2], [3, 3], [], []], {}, 1);
    expect(t.table.seats[4].id).toBe("b1");
    t.leave("p4");
    bid(t, "p1", 1, 4);
    expect(see(t, "p4")).toBeNull();
    t.move("p2", { type: "liar" });
    t.pass();
    expect(see(t).lift!.guesses.map((g) => g.id)).toEqual(["b1"]);
  });
});

describe("a computer player with ghosts watching", () => {
  /** p1 and p2 are people, b1 to b3 are computers. p2 is out. */
  const haunted = (options?: Options) => table([[4, 5], [], [1, 2], [3, 3], [2, 5]], options, 3);

  it("holds back for four seconds, so that a person can guess", () => {
    const t = haunted({ clock: 25 });
    const asked = t.now;
    bid(t, "p1", 1, 4);
    expect(see(t).turn).toBe("b1");
    expect(rules.waiting(state(t))).toEqual([]);
    expect(t.table.clock?.total).toBe(4000);
    t.now += 3000;
    const { step } = t;
    t.move("p2", { type: "guess", says: "true" });
    t.pass();
    // Still the same bid, so the guess stands. Now the computer may play, and does so at once.
    expect(t.now).toBe(asked + 4000);
    expect(t.step).toBe(step);
    expect(mine(t, "p2").ghost!.says).toBe("true");
    expect(rules.waiting(state(t))).toEqual(["b1"]);
    expect(t.table.clock?.total).toBe(25_000);
    t.pass();
    expect(t.step).not.toBe(step);
    expect(t.now).toBeLessThan(asked + 5000);
  });

  it("holds back just as long whether or not somebody has guessed", () => {
    const after = (says: "true" | "lie" | null) => {
      const t = haunted();
      bid(t, "p1", 1, 4);
      if (says) t.move("p2", { type: "guess", says });
      return [t.table.clock, see(t), see(t, "p1")];
    };
    expect(after("true")).toEqual(after(null));
    expect(after("lie")).toEqual(after(null));
  });

  it("doesn't dawdle when no person is waiting to guess", () => {
    const clockAfterBid = (t: TestTable) => {
      bid(t, "p1", 1, 4);
      expect(rules.waiting(state(t))).toEqual([see(t).turn]);
      return t.table.clock;
    };
    expect(clockAfterBid(haunted({ ghosts: false }))).toBeNull();
    // Gone home, or asleep.
    const left = haunted();
    left.leave("p2");
    expect(clockAfterBid(left)).toBeNull();
    const asleep = haunted();
    asleep.asleep.add("p2");
    asleep.now += 60_000;
    expect(clockAfterBid(asleep)).toBeNull();
    // Only a computer is a ghost.
    expect(clockAfterBid(table([[4, 5], [1, 2], [3, 3], []], {}, 2))).toBeNull();
    // A person is next, who takes long enough anyway.
    expect(clockAfterBid(table([[4, 5], [1, 2], [], [3, 3]], {}, 1))).toBeNull();
  });

  it("can be hurried along with Skip", () => {
    const t = haunted();
    bid(t, "p1", 1, 4);
    t.skip();
    expect(rules.waiting(state(t))).toEqual(["b1"]);
    expect(see(t).bids).toHaveLength(1);
  });
});

describe("spot on", () => {
  const cups = [[4, 4], [1, 2], [3, 3]];

  it("is off unless the host allows it", () => {
    const t = table(cups);
    bid(t, "p1", 3, 4);
    expect(mine(t, "p2").canSpot).toBe(false);
    expect(refusal(t, "p2", { type: "spot" })).toContain("switched off");
  });

  it("wins a die back when the bid is exactly right", () => {
    const t = table(cups, { spot: true });
    callAndLift(t, "p1", 3, 4, "p2", "spot");
    expect(see(t).lift).toMatchObject({ exact: true, loses: null, gains: "p2", starts: "p2" });
    expect([1, 2, 3].map((n) => diceOf(t, `p${n}`))).toEqual([2, 3, 2]);
    expect(lines(t).at(-1)).toBe("There are exactly 3 fours, ones included. {p2} was spot on and gets a die back.");
    t.pass();
    expect(mine(t, "p2").dice).toHaveLength(3);
  });

  it("never gives more dice than everybody started with", () => {
    const t = table([[4, 4], [1, 2, 6], [3, 3]], { spot: true });
    callAndLift(t, "p1", 3, 4, "p2", "spot");
    expect(see(t).lift).toMatchObject({ exact: true, loses: null, gains: null });
    expect(diceOf(t, "p2")).toBe(3);
  });

  it("costs a die when there are fewer or more", () => {
    for (const count of [2, 4]) {
      const t = table(cups, { spot: true });
      callAndLift(t, "p1", count, 4, "p2", "spot");
      expect(see(t).lift).toMatchObject({ exact: false, loses: "p2", gains: null });
      expect([diceOf(t, "p1"), diceOf(t, "p2")]).toEqual([2, 1]);
    }
  });

  it("asks ghosts the usual question: were there at least that many", () => {
    const t = table([[4, 4], [1, 2], [3, 3], []], { spot: true });
    bid(t, "p1", 2, 4);
    t.move("p4", { type: "guess", says: "true" });
    t.move("p2", { type: "spot" });
    t.pass();
    expect(see(t).lift).toMatchObject({ exact: false, bidWasTrue: true, guesses: [{ id: "p4", says: "true", right: true }] });
  });
});

describe("what a phone is told", () => {
  it("says what you hold and how many dice are hidden", () => {
    const t = table([[1, 4, 4], [2, 3, 5], [4, 5, 6], [2, 2]]);
    expect(mine(t, "p1").help).toBe("8 dice are hidden.");
    bid(t, "p1", 2, 4);
    expect(mine(t, "p1")).toMatchObject({ holding: 3, hidden: 8, help: "You hold 3 fours, ones included. 8 dice are hidden." });
    expect(mine(t, "p1").holds).toEqual({ 1: 1, 2: 1, 3: 1, 4: 3, 5: 1, 6: 1 });
    expect(mine(t, "p2")).toMatchObject({ holding: 0, help: "You hold no fours. 8 dice are hidden." });
    expect(mine(t, "p3").help).toBe("You hold one four. 8 dice are hidden.");
    expect(mine(t, "p4").help).toBe("You hold no fours. 9 dice are hidden.");
  });

  it("calls a wild one a one", () => {
    const t = table([[1, 3], [1, 1, 3], [4], []]);
    bid(t, "p1", 1, 4);
    expect(mine(t, "p1")).toMatchObject({ holding: 1, help: "Your one counts as a four. 4 dice are hidden." });
    expect(mine(t, "p2")).toMatchObject({ holding: 2, help: "Your 2 ones count as fours. 3 dice are hidden." });
    // A ghost has nothing to go on but the number of dice.
    expect(mine(t, "p4").help).toBe("6 dice are hidden.");
    const tame = table([[1, 3], [1, 1, 3]], { wild: false });
    bid(tame, "p1", 1, 1);
    expect(mine(tame, "p2").help).toBe("You hold 2 ones. 2 dice are hidden.");
    expect(mine(tame, "p1").help).toBe("You hold a one. 3 dice are hidden.");
  });

  it("says how it went, and why", () => {
    const cups = [[4, 4, 6], [1, 5, 5], [3, 4, 6]];
    const notes = (t: TestTable) => t.people.map((p) => mine(t, p.id).note);
    const lie = table(cups);
    callAndLift(lie, "p1", 5, 4, "p2");
    expect(notes(lie)).toEqual(["You were caught. You lose a die and have 2 dice left.", "You were right. {p1} loses a die.", "{p1} loses a die."]);
    const exact = table(cups);
    callAndLift(exact, "p1", 4, 4, "p2");
    expect(notes(exact)).toEqual(["Your bid was true. {p2} loses a die.", "The bid was true, to the die. You lose a die and have 2 dice left.", "{p2} loses a die."]);
    const notSpot = table(cups, { spot: true });
    callAndLift(notSpot, "p1", 3, 4, "p2", "spot");
    expect(notes(notSpot)).toEqual(["{p2} loses a die.", "Not spot on. You lose a die and have 2 dice left.", "{p2} loses a die."]);
    const spot = table(cups, { spot: true });
    callAndLift(spot, "p1", 4, 4, "p2", "spot");
    expect(notes(spot)).toEqual(["{p2} was spot on.", "Spot on, and you still have all your dice.", "{p2} was spot on."]);
    const last = table([[3], [3]]);
    callAndLift(last, "p1", 1, 3, "p2");
    expect(notes(last)).toEqual(["You are the last one with dice.", "You are out of dice."]);
  });

  it("lists exactly the bids that are legal, and why the others are not", () => {
    for (const wild of [true, false]) {
      for (const [count, face] of [[1, 2], [3, 4], [2, 6], [7, 5], [8, 3], [8, 5]]) {
        const t = table([[1, 4, 4], [2, 3], [4, 5, 6]], { wild, spot: true });
        bid(t, "p1", count, face);
        const raise = mine(t, "p2").raise!;
        expect(raise.max).toBe(8);
        for (const option of raise.faces) {
          expect(option.from === null).toBe(option.why !== null);
          for (let n = 1; n <= 9; n++) {
            const copy = structuredClone(t.table);
            const legal = t.move("p2", { type: "bid", count: n, face: option.face }, { quiet: true }).ok;
            t.table = copy;
            expect(legal, `${n} times ${option.face} over ${count} times ${face}`).toBe(option.from !== null && n >= option.from && n <= raise.max);
          }
        }
        t.move("p2", { type: "bid", ...raise.suggest });
      }
    }
  });

  it("starts the pickers on something close to your own dice", () => {
    const t = table([[1, 4, 4], [2, 3], [4, 5, 6]]);
    expect(mine(t, "p1").raise!.suggest).toEqual({ count: 3, face: 4 });
    expect(mine(t, "p1").raise!.rule).toBe("Any number of dice.");
    bid(t, "p1", 3, 4);
    expect(mine(t, "p2").raise!.rule).toBe("More than 3 dice, or 3 dice of a number higher than four.");
  });

  it("offers bids and calls only on your own turn", () => {
    const t = table([[1, 4], [2, 3], [4, 5]]);
    bid(t, "p1", 1, 4);
    expect(mine(t, "p2")).toMatchObject({ myTurn: true, canCall: true, note: "{p1} says one four. Bid higher, or call it a lie." });
    expect(mine(t, "p2").raise).not.toBeNull();
    expect(mine(t, "p3")).toMatchObject({ myTurn: false, canCall: false, raise: null, note: "{p2} is thinking. You are next." });
    expect(mine(t, "p1").note).toBe("{p2} is thinking.");
  });
});

describe("when somebody is late", () => {
  it("plays for them, but never says spot on", () => {
    for (let seed = 1; seed <= 60; seed++) {
      const t = new TestTable(meta, rules, { people: 3, bots: 0, seed, options: { spot: true, clock: 25 } });
      for (let i = 0; i < 400 && !t.over; i++) {
        const { phase, turn } = state(t);
        t.skip();
        if (phase === "bid") expect(lines(t)).toContain(`The table plays for {${turn}}.`);
        expect(state(t).call?.kind).not.toBe("spot");
      }
      expect(t.over).toBe(true);
    }
  });
});

/* ------------------------------------------------------------------ */
/* Whole games                                                         */
/* ------------------------------------------------------------------ */

/** expect() is slow when it is called a few hundred thousand times. */
function must(ok: boolean, what: string, t: TestTable): void {
  if (!ok) throw new Error(`${what} at ${t.step}: ${JSON.stringify(t.table.state)}`);
}

/** Everything has to add up after every single move. */
function checkDice(t: TestTable): void {
  const s = state(t);
  const ids = t.table.seats.map((seat) => seat.id);
  const start = Number(t.table.options.dice);
  const total = Object.values(s.left).reduce((a, b) => a + b, 0);
  for (const id of ids) {
    must(s.left[id] >= 0 && s.left[id] <= start, `${id} has an impossible number of dice`, t);
    must(s.dice[id].every((die) => die >= 1 && die <= 6), `${id} has a strange die`, t);
    must(s.outs.filter((x) => x === id).length === (s.left[id] === 0 ? 1 : 0), `${id} is both in and out`, t);
  }
  const rolled = Object.values(s.dice).flat().length;
  if (!s.lift) {
    must(ids.every((id) => s.dice[id].length === s.left[id]), "somebody rolled too many dice or too few", t);
  } else {
    const { loses, gains, back, cups, count } = s.lift;
    const shown = cups.flatMap((cup) => cup.dice);
    must(total === rolled - (loses ? 1 : 0) + (gains ? 1 : 0) + back.length, "the dice don't add up", t);
    must(shown.length === rolled, "not every die is shown", t);
    must(shown.filter((die) => die.counts).length === count, "the count is wrong", t);
  }
}

/** With all cups down, nobody's screen may change when other people's dice or guesses do. */
function checkSecrets(t: TestTable): void {
  const real = state(t);
  if (real.phase !== "bid" && real.phase !== "called") return;
  const seats = t.view(null).seats;
  const look = (s: State, me: PlayerId | null) => rules.view(s, me, { now: t.now, seats, options: t.table.options, gameNo: 1, clock: null }) as View;
  // Computer players have no screen, but the hub shows them the same view.
  for (const me of [null, ...seats.map((seat) => seat.id)]) {
    const before = look(real, me);
    if (before.lift || (before.mine?.dice ?? []).join() !== (me ? real.dice[me] : []).join()) throw new Error(`${me} doesn't see their own dice, or sees too much`);
    const other = structuredClone(real);
    for (const { id } of seats) {
      if (id === me) continue;
      other.dice[id] = other.dice[id].map((die) => (die % 6) + 1);
      if (other.left[id] === 0) other.guesses[id] = other.guesses[id] === "true" ? "lie" : "true";
    }
    if (JSON.stringify(look(other, me)) !== JSON.stringify(before)) throw new Error(`${me} can see somebody else's dice or guess`);
  }
}

describe("on phones alone", () => {
  it("gives people time to look down at their phones, and then to look at the dice", () => {
    const t = table([[2, 4], [1, 5]], {}, 0, true);
    bid(t, "p1", 1, 4);
    t.move("p2", { type: "liar" });
    expect(t.table.clock?.total).toBe(3000);
    t.pass();
    // Seven seconds, which the hub doubles because there is something to read.
    expect(t.table.clock).toMatchObject({ total: 14_000, reading: true });
  });

  it("always offers Carry on under the dice, or its absence would say how many there are", () => {
    for (const cups of [[[2], [3], [5]], [[4, 4, 4], [4, 4, 4], [4, 4, 4]]]) {
      const t = table(cups, {}, 0, true);
      callAndLift(t, "p1", 1, 4, "p2");
      expect(t.table.clock?.reading).toBe(true);
      // Long enough for the count, the verdict, and whoever goes out or comes back.
      expect(t.table.clock!.total).toBeGreaterThanOrEqual(1000 * liftSeconds(see(t).lift!.count, 1));
    }
  });

  it("shows the dice that decide the game before it is over", () => {
    const t = table([[2], [3]], {}, 0, true);
    callAndLift(t, "p1", 1, 4, "p2");
    expect(see(t)).toMatchObject({ phase: "lifted", winner: "p2", lift: { starts: null, knockedOut: "p1" } });
    expect(t.over).toBe(false);
    t.pass();
    expect(t.over).toBe(true);
  });

  it("says how it turned out in two short lines, with the one who loses a die in it", () => {
    const told = (cups: number[][], count: number, face: number, kind: "liar" | "spot" = "liar") => {
      const t = table(cups, { spot: true }, 0, true);
      callAndLift(t, "p1", count, face, "p2", kind);
      return { line: see(t).lift!.line, notes: ["p1", "p2", "p3"].map((id) => mine(t, id).note) };
    };
    const cups = [[4, 4, 5], [1, 2, 6], [4, 2, 3]];
    expect(told(cups, 4, 4)).toEqual({ line: "Exactly 4 fours, so the bid was true. {p2} loses a die.", notes: ["You told the truth.", "You have 2 dice left.", ""] });
    expect(told(cups, 2, 4).line).toBe("4 fours, so the bid was true. {p2} loses a die.");
    expect(told(cups, 5, 4)).toEqual({ line: "4 fours, one short. {p1} loses a die.", notes: ["You have 2 dice left.", "You were right.", ""] });
    expect(told(cups, 6, 4).line).toBe("Only 4 fours. {p1} loses a die.");
    expect(told(cups, 7, 4).line).toBe("Only 4 fours, not even close. {p1} loses a die.");
    expect(told([[2, 2, 2], [2, 2, 2], [2, 2, 2]], 3, 4).line).toBe("Not a single four! {p1} loses a die.");
    // Nobody should have to look for fours that are all ones.
    expect(told([[1, 2], [1, 5], [3, 3]], 2, 4).line).toBe("Exactly 2 wild ones, so the bid was true. {p2} loses a die.");
    expect(told([[2], [4], [2]], 2, 4)).toEqual({ line: "One four, one short. {p1} loses a die.", notes: ["That was your last one.", "You were right.", ""] });
    expect(told(cups, 4, 4, "spot").line).toBe("Exactly 4 fours. {p2} was spot on, with every die still there.");
    expect(told([[4, 4, 5], [1, 2], [4, 2, 3]], 4, 4, "spot")).toEqual({ line: "Exactly 4 fours. {p2} was spot on and gets a die back.", notes: ["", "You have 3 dice now.", ""] });
    expect(told(cups, 3, 4, "spot").line).toBe("4 fours, not 3. {p2} loses a die.");
  });

  it("calls for whoever has no other choice, in fewer words", () => {
    const t = table([[6], [6], [6]], { ghosts: false }, 0, true);
    bid(t, "p1", 3, 6);
    expect(state(t)).toMatchObject({ phase: "called", call: { who: "p2", forced: true } });
    expect(lines(t).at(-1)).toBe("Nobody can go higher, so {p2} calls {p1} a liar.");
  });

  it("tells a ghost how the guess turned out", () => {
    const t = table([[2, 4], [4, 5], [3, 3], []], {}, 0, true);
    bid(t, "p1", 2, 4);
    t.move("p4", { type: "guess", says: "true" });
    t.move("p2", { type: "liar" });
    t.pass();
    expect(mine(t, "p4").note).toBe("You guessed right. That makes 1 of 2.");
  });

  it("doesn't send anybody to a TV", () => {
    const t = table([[6], [6], [2]], {}, 0, true);
    bid(t, "p1", 2, 6);
    t.move("p2", { type: "liar" });
    expect(mine(t, "p1").note).toBe("{p2} calls you a liar. Cups up!");
    expect(mine(t, "p3").note).toBe("{p2} calls {p1} a liar. Cups up!");
  });
});

describe("whole games", () => {
  it("keep every die accounted for and every secret safe", () => {
    let games = 0;
    let returns = 0;
    for (let seed = 1; seed <= 140; seed++) {
      const people = 2 + (seed % 7);
      const options = { dice: seed % 5 === 0 ? 5 : 3, wild: seed % 3 !== 0, ghosts: seed % 4 !== 0, spot: seed % 2 === 0 };
      const t = new TestTable(meta, rules, { people, bots: 0, seed, gameNo: seed, options });
      for (let i = 0; i < 3000 && !t.over; i++) {
        // Ghosts are never waited for, so they are asked separately.
        for (const p of t.people) {
          if (state(t).left[p.id] > 0) continue;
          const guess = mine(t, p.id).ghost?.canGuess ? rules.bot(see(t, p.id), p.id, t.rng, { now: t.now, seats: t.view(null).seats, options: t.table.options, gameNo: 1, clock: null }) : null;
          if (guess) t.move(p.id, guess);
        }
        if (seed % 3 === 1) checkSecrets(t);
        if (t.answer() === 0) t.pass();
        checkDice(t);
        returns += state(t).phase === "lifted" ? state(t).lift!.back.length : 0;
      }
      expect(t.over).toBe(true);
      expect(state(t).returned.length).toBe(new Set(state(t).returned).size);
      expect(t.table.results!.places.map((p) => p.place)).toEqual(t.people.map((_, i) => i + 1));
      games++;
    }
    expect(games).toBe(140);
    expect(returns).toBeGreaterThan(25);
  }, 60_000);

  it("are nearly always won by a computer player who sits down with people who bid at random", () => {
    const anyMove = (view: Mine, rng: Rng): Move => {
      const bids = (view.raise?.faces ?? []).flatMap(({ face, from }) =>
        from === null ? [] : Array.from({ length: view.raise!.max - from + 1 }, (_, i): Move => ({ type: "bid", count: from + i, face })),
      );
      return pickOne(view.canCall ? [...bids, { type: "liar" }] : bids, rng);
    };
    let won = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const t = new TestTable(meta, rules, { people: 4, bots: 0, seed, gameNo: seed });
      while (!t.over) {
        const { phase, turn } = state(t);
        if (phase !== "bid") t.pass();
        else if (turn === "p1") t.answer();
        else t.move(turn, anyMove(mine(t, turn), t.rng));
      }
      if (t.table.results!.places[0].id === "p1") won++;
    }
    // Luck alone would be 15.
    expect(won).toBeGreaterThan(48);
  });

  it("never have a computer player make a silly move", () => {
    for (let seed = 1; seed <= 60; seed++) {
      const t = new TestTable(meta, rules, { people: 4, bots: 0, seed, options: { spot: seed % 2 === 0 } });
      while (!t.over) {
        const s = state(t);
        const before = s.phase === "bid" ? structuredClone(s) : null;
        const holding = before && mine(t, before.turn).holding;
        const max = see(t).inPlay;
        if (t.answer() === 0) t.pass();
        if (!before) continue;
        const table = before.bids.at(-1);
        const now = state(t);
        // It doesn't call what its own dice prove, unless it has to.
        if (now.call?.kind === "liar" && !now.call.forced && table && holding! >= table.count) expect([table.count, table.face]).toEqual([max, 6]);
        // It doesn't bid more than there can be.
        const last = now.bids.at(-1)!;
        if (now.bids.length > before.bids.length) {
          const own = before.dice[before.turn].filter((die) => die === last.face || die === 1).length;
          expect(last.count).toBeLessThanOrEqual(own + max - before.dice[before.turn].length);
        }
      }
    }
  });
});
