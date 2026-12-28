/** Ten Thousand, rule by rule (docs/TABLES.md), and then a few hundred whole games. */

import { describe, expect, it, vi } from "vitest";
import { chooseMove } from "@/games/ten-thousand/bot";
import meta from "@/games/ten-thousand/meta";
import { chanceByRolling, chanceOfBust, chanceToGet, percent, worthOfRolling } from "@/games/ten-thousand/odds";
import rules, { type Choice, type Move, type State, type View } from "@/games/ten-thousand/rules";
import { groupsOf, labelOf, sumOf, waysToKeep } from "@/games/ten-thousand/scoring";
import { choiceFor, CRIB, tapped } from "@/games/ten-thousand/screens";
import type { Options, PlayerId } from "@/hub/contract";
import { TestTable, type AnyRules } from "../hub/harness";

vi.setConfig({ testTimeout: 40_000 });

const stateOf = (t: TestTable) => t.table.state as State;
const see = (t: TestTable, me: PlayerId | null = null) => t.view(me).view as View;
const lines = (t: TestTable) => stateOf(t).news.map((n) => n.text);
/** "115236" to the numbers on six dice. */
const faces = (text: string) => [...text].map(Number);

const ROLL: Move = { type: "roll" };
const BANK: Move = { type: "bank" };
const PLAY_ON: Move = { type: "leftovers" };
const keep = (dice: number[], then?: "roll" | "bank"): Move => ({ type: "keep", dice, ...(then ? { then } : {}) });

function sit(people = 3, opts: { seed?: number; options?: Options; gameNo?: number; pocket?: boolean } = {}): TestTable {
  return new TestTable(meta, rules as AnyRules, { people, bots: 0, ...opts });
}

/** The next dice to be thrown show these numbers, in this order. */
function rig(t: TestTable, dice: string): void {
  const next = faces(dice);
  t.rng = () => (next.shift()! - 0.5) / 6;
}

/** The player on turn makes a move that rolls, the dice show these numbers, and everybody has seen it. */
function throws(t: TestTable, dice: string, move: Move = ROLL): TestTable {
  rig(t, dice);
  t.move(stateOf(t).turn, move);
  expect(see(t).phase).toBe("rolling");
  t.pass();
  return t;
}

/** One whole turn that banks: six dice show `dice`, these are kept, and the points go to the bank. */
function banks(t: TestTable, dice: string, places: number[]): TestTable {
  throws(t, dice).move(stateOf(t).turn, keep(places, "bank"));
  t.pass();
  return t;
}

/** What the player is told when a move is turned away. */
function refused(t: TestTable, me: PlayerId, move: unknown): string {
  const res = t.move(me, move, { quiet: true });
  return res.ok ? "it was allowed" : res.message;
}

const scoreOf = (dice: string) => {
  const values = faces(dice);
  const groups = groupsOf(values, values.map((_, i) => i));
  return groups && sumOf(groups);
};

/* ------------------------------------------------------------------ */

describe("what dice are worth", () => {
  it.each([
    // Ones and fives count by themselves.
    ["1", 100], ["5", 50], ["11", 200], ["55", 100], ["115", 250],
    // Three of a kind: a hundred times the number, and a thousand for ones.
    ["111", 1000], ["222", 200], ["333", 300], ["444", 400], ["555", 500], ["666", 600],
    // Each further one doubles it.
    ["2222", 400], ["22222", 800], ["222222", 1600], ["1111", 2000], ["11111", 4000], ["111111", 8000], ["5555", 1000], ["666666", 4800],
    // All six at once.
    ["123456", 1500], ["614253", 1500], ["223344", 1500], ["115566", 1500],
    // Four of a kind and a pair are three pairs, unless they are worth more as they are.
    ["444422", 1500], ["111155", 2100],
    // Two times three of a kind are just that.
    ["222333", 500], ["111555", 1500], ["444666", 1000],
    ["44415", 550], ["222215", 550],
  ] as [string, number][])("%s is worth %i", (dice, points) => {
    expect(scoreOf(dice)).toBe(points);
  });

  it("takes four ones and a pair of fours as three pairs, because the fours are worth nothing otherwise", () => {
    expect(scoreOf("441111")).toBe(1500);
    // Leaving the fours alone pays more: four ones are 2,000.
    expect(waysToKeep(faces("441111"), [0, 1, 2, 3, 4, 5])[0]).toMatchObject({ dice: [2, 3, 4, 5], points: 2000 });
  });

  it.each(["2", "3", "4", "6", "22", "66", "12", "1114", "2233", "44416", "123455", "22334", "12345"])("%s doesn't score as a whole", (dice) => {
    expect(scoreOf(dice)).toBeNull();
  });

  it("says it in words, dearest first", () => {
    const say = (dice: string) => labelOf(groupsOf(faces(dice), faces(dice).map((_, i) => i))!);
    expect(say("1")).toBe("a one");
    expect(say("514441")).toBe("three fours, two ones and a five");
    expect(say("6666")).toBe("four sixes");
    expect(say("123456")).toBe("a straight");
    expect(say("226655")).toBe("three pairs");
    expect(say("262666")).toBe("four sixes and a pair");
  });
});

/* ------------------------------------------------------------------ */

describe("the odds", () => {
  /** Every roll of `n` dice there is, one by one. */
  function everyRoll(n: number): number[][] {
    return Array.from({ length: 6 ** n }, (_, i) => Array.from({ length: n }, (_, k) => 1 + (Math.floor(i / 6 ** k) % 6)));
  }

  it("gives the exact chance of a bust for every number of dice", () => {
    for (let n = 1; n <= 6; n++) {
      const rolls = everyRoll(n);
      const useless = rolls.filter((roll) => {
        const same = [1, 2, 3, 4, 5, 6].map((face) => roll.filter((v) => v === face).length);
        const threePairs = n === 6 && same.every((k) => k % 2 === 0);
        return !same[0] && !same[4] && same.every((k) => k < 3) && !threePairs;
      });
      expect(chanceOfBust(n)).toBeCloseTo(useless.length / rolls.length, 10);
    }
    expect([1, 2, 3, 4, 5, 6].map((n) => percent(chanceOfBust(n)))).toEqual([67, 44, 28, 16, 8, 2]);
  });

  it("knows the chance of getting a number of points", () => {
    expect(chanceToGet(0, 1)).toBe(1);
    // A one or a five.
    expect(chanceToGet(50, 1)).toBeCloseTo(2 / 6, 10);
    // A one, or a five and then anything at all with six dice.
    expect(chanceToGet(100, 1)).toBeCloseTo(1 / 6 + (1 / 6) * (1 - chanceOfBust(6)), 10);
    expect(chanceToGet(1000, 6)).toBeGreaterThan(chanceToGet(2000, 6));
  });

  it("knows that having enough points is not the same as keeping them", () => {
    // Somebody who can still stop is there already. Somebody who has to roll one die first is not.
    expect(chanceToGet(-100, 1)).toBe(1);
    expect(chanceByRolling(-100, 1)).toBeCloseTo(2 / 6, 10);
    expect(chanceByRolling(1000, 6)).toBe(chanceToGet(1000, 6));
  });

  it("knows what a roll is worth: nothing on average with one die and a fortune, a lot with six", () => {
    expect(worthOfRolling(1000, 1)).toBeLessThan(1000);
    expect(worthOfRolling(1000, 6)).toBeGreaterThan(1000);
    expect(worthOfRolling(0, 6)).toBeGreaterThan(500);
    expect(worthOfRolling(0, 6)).toBeLessThan(700);
  });

  it("never says 0 or 100 percent about something that isn't certain", () => {
    expect([0, 0.0001, 0.5, 0.9999, 1].map(percent)).toEqual([0, 1, 50, 99, 100]);
  });
});

/* ------------------------------------------------------------------ */

describe("a turn", () => {
  it("starts with six dice in the cup, and a different player every game", () => {
    const t = sit(3, { gameNo: 2 });
    expect(see(t)).toMatchObject({ phase: "ready", turn: "p2", next: "p3", target: 5000, stake: 0, roll: { dice: 6, bust: 2 }, offer: null, lastRound: null });
    expect(see(t).dice).toHaveLength(6);
    expect(see(t).dice.every((d) => d.value === null && !d.aside)).toBe(true);
    expect(rules.waiting(stateOf(t))).toEqual(["p2"]);
    expect(see(t, "p2").mine).toMatchObject({ myTurn: true, canRoll: true, canBank: false, canPlayOn: false, tip: ROLL, note: "Your turn. Roll the dice." });
    expect(see(t, "p1").mine).toMatchObject({ myTurn: false, canRoll: false, choices: [], best: null, tip: null, note: "{p2} is about to roll." });
    expect(see(t).mine).toBeUndefined();
  });

  it("lets the dice tumble for a moment, without giving away how it will end", () => {
    const after = (dice: string) => {
      const t = sit();
      rig(t, dice);
      t.move("p1", ROLL);
      expect(t.table.clock!.total).toBe(1200);
      expect(rules.waiting(stateOf(t))).toEqual([]);
      const view = see(t, "p1");
      expect(view.dice.map((d) => d.value)).toEqual(faces(dice));
      return { ...view, dice: view.dice.map((d) => ({ ...d, value: 0 })) };
    };
    expect(after("223466")).toEqual(after("111111"));
  });

  it("shows what scores, what has to be picked together, and why the rest doesn't count", () => {
    const { dice, scoring, roll } = see(throws(sit(), "144264"));
    expect(roll).toBeNull();
    expect(scoring).toEqual([{ dice: [1, 2, 5], points: 400, label: "three fours" }, { dice: [0], points: 100, label: "a one" }]);
    expect(dice.map((d) => d.scores)).toEqual([true, true, true, false, false, true]);
    expect(dice.map((d) => d.with)).toEqual([[0], [1, 2, 5], [1, 2, 5], [], [], [1, 2, 5]]);
    expect(dice[3].why).toBe("A single two scores nothing. It takes three.");
    expect(dice[0].why).toBeNull();
    expect(see(throws(sit(), "133466")).dice.map((d) => d.why)).toEqual([
      null,
      "Two threes score nothing. It takes three.",
      "Two threes score nothing. It takes three.",
      "A single four scores nothing. It takes three.",
      "Two sixes score nothing. It takes three.",
      "Two sixes score nothing. It takes three.",
    ]);
  });

  it("offers a straight and three pairs as a whole", () => {
    for (const dice of ["123456", "223355"]) {
      const view = see(throws(sit(), dice), "p1");
      expect(view.dice.every((d) => d.with.length === 6)).toBe(true);
      expect(view.mine!.choices[0]).toMatchObject({ points: 1500, left: 6 });
      expect(view.mine!.best).toEqual(view.mine!.choices[0]);
    }
    // Four ones pay more without the fours, but the fours can still be had, as three pairs.
    const both = see(throws(sit(), "441111"), "p1");
    expect(both.scoring).toEqual([{ dice: [2, 3, 4, 5], points: 2000, label: "four ones" }]);
    expect(both.dice.map((d) => d.with.length)).toEqual([6, 6, 1, 1, 1, 1]);
    expect(both.dice.every((d) => d.scores && d.why === null)).toBe(true);
    // Three ones can be taken one by one.
    expect(see(throws(sit(), "111234")).dice.map((d) => d.with)).toEqual([[0], [1], [2], [], [], []]);
  });

  it("lists every legal selection with everything a button has to say", () => {
    const { choices } = see(throws(sit(), "152343"), "p1").mine!;
    expect(choices).toEqual<Choice[]>([
      { dice: [0, 1], points: 150, label: "a one and a five", stake: 150, total: 150, means: "safe", left: 4, bust: 16 },
      { dice: [0], points: 100, label: "a one", stake: 100, total: 100, means: "safe", left: 5, bust: 8 },
      { dice: [1], points: 50, label: "a five", stake: 50, total: 50, means: "safe", left: 5, bust: 8 },
    ]);
  });

  it("only takes dice that score, and says why not", () => {
    const t = throws(sit(), "144415");
    expect(refused(t, "p1", keep([]))).toBe("Pick at least one die that scores.");
    expect(refused(t, "p1", keep([0, 0]))).toBe("You can only pick each die once.");
    expect(refused(t, "p1", keep([0, 1, 2]))).toBe("Fours only score when you take three or more. Take them all, or leave them.");
    expect(refused(t, "p1", keep([0, 6]))).toContain("didn't make sense");
    expect(refused(t, "p1", ROLL)).toBe("Set aside at least one die that scores first.");
    expect(refused(t, "p1", BANK)).toBe("Set aside at least one die that scores, and then you can bank.");
    expect(refused(t, "p2", keep([0]))).toBe("It's not your turn yet.");
    const other = throws(sit(), "124466");
    expect(refused(other, "p1", keep([0, 1]))).toBe("A single two scores nothing. It takes three.");
    expect(refused(other, "p1", keep([0, 2]))).toBe("Two fours score nothing. It takes three.");
    expect(refused(other, "p1", keep([2, 3]))).toBe("Two fours score nothing. It takes three.");
  });

  it("doesn't call a two worthless when all six dice make something with it", () => {
    const straight = throws(sit(), "123456");
    expect(refused(straight, "p1", keep([0, 1]))).toBe("Twos only count here as part of a straight. Take all six dice for that.");
    const pairs = throws(sit(), "224466");
    expect(refused(pairs, "p1", keep([0, 1]))).toBe("Twos only count here as part of three pairs. Take all six dice for that.");
    const both = throws(sit(), "444422");
    expect(refused(both, "p1", keep([4, 5]))).toContain("part of four fours and a pair");
    // Four fours count on their own, so two of them are simply too few.
    expect(refused(both, "p1", keep([0, 1]))).toBe("Fours only score when you take three or more. Take them all, or leave them.");
    // Later in a turn there are no six dice left to make anything with.
    throws(both, "24", keep([0, 1, 2, 3], "roll"));
    expect(see(both).phase).toBe("bust");
  });

  it("turns the same press away when it comes twice", () => {
    const t = throws(sit(), "144264");
    const step = t.step;
    t.move("p1", keep([0], "bank"), { step });
    const again = t.move("p1", keep([0], "bank"), { step, quiet: true });
    expect(again.ok).toBe(false);
    expect(see(t).players.p1.score).toBe(100);
  });

  it("sets dice aside, and then asks: roll or bank", () => {
    const t = throws(sit(), "144264");
    t.move("p1", keep([5, 1, 2]));
    expect(see(t, "p1")).toMatchObject({
      phase: "decide",
      stake: 400,
      ifBanked: { total: 400, means: "safe" },
      roll: { dice: 3, bust: 28 },
      groups: [{ dice: [1, 2, 5], points: 400, label: "three fours" }],
      status: "{p1} has 400 at stake. Roll three dice, or bank?",
      mine: { canRoll: true, canBank: true, choices: [], best: null, note: "Bank 400, or roll the other three?" },
    });
    expect(lines(t).at(-1)).toBe("{p1} keeps three fours. 400 at stake.");
    expect(refused(t, "p1", keep([0]))).toBe("You have done that already. Roll on, or bank your points.");
    expect(refused(t, "p1", PLAY_ON)).toBe("There is nothing left over to play on with.");

    throws(t, "235");
    expect(lines(t).at(-1)).toBe("{p1} rolls the other three. 400 at stake.");
    // The dice that were set aside have not moved.
    expect(see(t).dice.map((d) => d.value)).toEqual([2, 4, 4, 3, 5, 4]);
    expect(refused(t, "p1", keep([1]))).toBe("That one is already set aside. Pick from the dice you just rolled.");
    t.move("p1", keep([4]));
    t.move("p1", BANK);
    expect(see(t)).toMatchObject({ phase: "banked", outcome: { who: "p1", kind: "bank", points: 450, total: 450 }, offer: null, roll: null });
    expect(t.view(null).seats.map((seat) => seat.score)).toEqual([450, 0, 0]);
    expect(see(t).players.p1).toMatchObject({ score: 450, place: 1, pad: [450], busts: 0, best: 450, lost: 0, last: null });
    expect(t.table.clock!.total).toBe(2000);
    expect(refused(t, "p1", ROLL)).toBe("Your turn is over. Look up at the TV.");
    t.pass();
    expect(see(t)).toMatchObject({ phase: "ready", turn: "p2", stake: 0, groups: [], outcome: null });
    expect(see(t).dice.every((d) => d.value === null)).toBe(true);
  });

  it("does both with one press", () => {
    const t = throws(sit(), "144264");
    throws(t, "13", keep([0, 1, 2, 5], "roll"));
    expect(lines(t).at(-1)).toBe("{p1} keeps three fours and a one and rolls the other two. 500 at stake.");
  });

  it("counts groups from different rolls apart: a fourth four later on is worth nothing", () => {
    const t = throws(sit(), "444236");
    throws(t, "452", keep([0, 1, 2], "roll"));
    expect(see(t).scoring).toEqual([{ dice: [4], points: 50, label: "a five" }]);
  });

  it("loses the points of the turn when nothing scores, and only those", () => {
    const t = banks(sit(2), "144264", [0, 1, 2, 5]);
    banks(t, "123344", [0]);
    expect(see(t).players.p1.score).toBe(500);
    throws(t, "111234");
    throws(t, "236", keep([0, 1, 2], "roll"));
    expect(see(t)).toMatchObject({ phase: "bust", turn: "p1", next: "p2", stake: 1000, ifBanked: null, roll: { dice: 3, bust: 28 }, outcome: { who: "p1", kind: "bust", points: 1000, total: 500 } });
    expect(see(t).players.p1).toMatchObject({ score: 500, pad: [500, 0], busts: 1, lost: 1000 });
    expect(see(t, "p1").mine!.note).toBe("Bust. You lose 1,000.");
    expect(lines(t).at(-1)).toBe("Bust. {p1} loses 1,000 points. A moment of silence, please.");
    expect(t.table.clock!.total).toBe(3000);
    expect(rules.waiting(stateOf(t))).toEqual([]);
    t.pass();
    expect(see(t)).toMatchObject({ phase: "ready", turn: "p2", stake: 0 });
  });

  it("can be over with the very first roll", () => {
    const t = throws(sit(), "223466");
    expect(see(t)).toMatchObject({ phase: "bust", stake: 0, outcome: { kind: "bust", points: 0, total: 0 } });
    expect(lines(t).at(-1)).toBe("Not one die scores. {p1} is done before they started.");
  });

  it("rolls all six again once every die has scored", () => {
    const t = throws(sit(), "111555");
    t.move("p1", keep([0, 1, 2, 3, 4, 5]));
    expect(see(t, "p1")).toMatchObject({ phase: "decide", stake: 1500, laps: 0, roll: { dice: 6, bust: 2 }, mine: { note: "Bank 1,500, or roll all six again?" } });
    throws(t, "123344");
    expect(see(t)).toMatchObject({ phase: "pick", stake: 1500, laps: 1, groups: [] });
    expect(see(t).dice.map((d) => d.value)).toEqual([1, 2, 3, 3, 4, 4]);
    t.move("p1", keep([0], "bank"));
    expect(see(t).players.p1.score).toBe(1600);
  });

  it("does that over several rolls as well, and lets somebody stop there", () => {
    const t = throws(sit(), "111234");
    throws(t, "155", keep([0, 1, 2], "roll"));
    expect(see(t, "p1").mine!.choices[0]).toMatchObject({ dice: [3, 4, 5], stake: 1200, left: 6, bust: 2 });
    t.move("p1", keep([3, 4, 5], "bank"));
    expect(see(t).players.p1.score).toBe(1200);
  });

  it("only moves when it can", () => {
    const t = sit();
    expect(refused(t, "p1", BANK)).toBe("There is nothing to bank yet. Roll the dice first.");
    expect(refused(t, "p1", keep([0]))).toBe("Roll the dice first.");
    expect(refused(t, "p1", PLAY_ON)).toBe("There is nothing left over to play on with.");
    expect(refused(t, "p2", ROLL)).toBe("It's not your turn yet.");
    t.move("p1", ROLL);
    expect(refused(t, "p1", ROLL)).toBe("Wait until the dice have stopped.");
  });
});

/* ------------------------------------------------------------------ */

describe("the last round", () => {
  /** p1 to roll, with these scores. */
  function near(scores: Record<PlayerId, number>, options: Options = {}): TestTable {
    const t = sit(Object.keys(scores).length, { options });
    Object.assign(stateOf(t).scores, scores);
    return t;
  }

  it("starts when somebody reaches the target, not before", () => {
    const t = near({ p1: 4800, p2: 0, p3: 3000 });
    expect(see(throws(t, "123344"), "p1").mine!.choices).toMatchObject([{ points: 100, means: "safe" }]);
    banks(near({ p1: 4800, p2: 0, p3: 0 }), "123344", [0]);
    const exact = near({ p1: 4900, p2: 0, p3: 0 });
    expect(see(throws(exact, "123344"), "p1").mine!.choices).toMatchObject([{ points: 100, total: 5000, means: "target" }]);
    exact.move("p1", keep([0], "bank"));
    expect(see(exact)).toMatchObject({ phase: "banked", next: "p2", lastRound: { by: "p1", toGo: ["p2", "p3"], lead: 5000, leaders: ["p1"] } });
    expect(lines(exact).slice(-2)).toEqual(["{p1} keeps a one, banks 100 and has 5,000.", "{p1} has reached 5,000. Everybody else gets one last turn."]);
    // With two players there is no everybody else.
    const two = near({ p1: 4900, p2: 0 });
    throws(two, "123344").move("p1", keep([0], "bank"));
    expect(lines(two).at(-1)).toBe("{p1} has reached 5,000. Now {p2} has to beat that.");
    expect(exact.table.clock!.total).toBe(4000);
  });

  it("gives everybody else exactly one turn, and the highest score wins, whoever got there first", () => {
    const t = near({ p1: 0, p2: 4900, p3: 4500 });
    throws(t, "223466").pass();
    banks(t, "123344", [0]);
    expect(see(t, "p3")).toMatchObject({ phase: "ready", turn: "p3", next: "p1", chase: { level: 500, needs: 550, chance: percent(chanceToGet(550, 6)) }, mine: { note: "Your last turn. You need more than 500." } });
    expect(lines(t).at(-1)).toBe("One last turn for {p3}, who needs more than 500.");
    expect(see(t).players).toMatchObject({ p1: { last: "waiting" }, p2: { last: "first" }, p3: { last: "waiting" } });
    throws(t, "566612");
    const { choices } = see(t, "p3").mine!;
    expect(choices[0]).toMatchObject({ label: "three sixes, a one and a five", total: 5250, means: "lead" });
    expect(choices.map((c) => c.means)).toContain("short");
    expect(see(t).chase!.chance).toBe(100);
    t.move("p3", keep(choices[0].dice, "bank"));
    expect(lines(t).at(-1)).toBe("{p3} keeps three sixes, a one and a five, banks 750 and takes the lead with 5,250.");
    t.pass();
    expect(see(t)).toMatchObject({ turn: "p1", next: null, chase: { level: 5250, needs: 5300 }, lastRound: { toGo: ["p1"], lead: 5250, leaders: ["p3"] } });
    expect(see(t).players.p3.last).toBe("done");
    banks(t, "123344", [0]);
    expect(t.over).toBe(true);
    expect(see(t)).toMatchObject({ phase: "over", next: null, chase: null, summary: { line: "{p3} wins with 5,250.", bestTurn: { who: "p3", points: 750 }, mostLost: null } });
    expect(t.table.results).toMatchObject({ headline: "Cy wins with 5,250", places: [{ id: "p3", place: 1, score: 5250 }, { id: "p2", place: 2, score: 5000 }, { id: "p1", place: 3, score: 100 }] });
  });

  it("can end level", () => {
    const t = banks(near({ p1: 4900, p2: 4900 }), "123344", [0]);
    expect(see(throws(t, "123344"), "p2").mine!.choices[0].means).toBe("level");
    t.move("p2", keep([0], "bank"));
    expect(lines(t).at(-1)).toBe("{p2} keeps a one, banks 100 and draws level at 5,000.");
    t.pass();
    expect(t.table.results).toMatchObject({ headline: "Ana and Bo share the win with 5,000", places: [{ place: 1 }, { place: 1 }] });
    expect(see(t).summary!.line).toBe("{p1} and {p2} share the win with 5,000.");
  });

  it("doesn't change what a later player has to do when somebody busts", () => {
    const t = banks(near({ p1: 4900, p2: 4000, p3: 4000 }), "123344", [0]);
    throws(t, "223466").pass();
    expect(see(t)).toMatchObject({ turn: "p3", next: null, chase: { level: 1000, needs: 1050, either: null }, lastRound: { toGo: ["p3"] } });
    throws(t, "223466").pass();
    expect(t.table.results!.places.map((p) => p.place)).toEqual([1, 2, 2]);
  });

  it("plays to whatever the host chose", () => {
    for (const target of [3000, 10000]) {
      const t = banks(near({ p1: target - 100, p2: 0 }, { target }), "123344", [0]);
      expect(see(t).lastRound).toMatchObject({ by: "p1", lead: target });
    }
  });

  it("is over at once for somebody who plays alone", () => {
    const t = banks(near({ p1: 4900 }), "123344", [0]);
    expect(t.table.results).toMatchObject({ headline: "Ana wins with 5,000" });
  });
});

/* ------------------------------------------------------------------ */

describe("leftovers", () => {
  /** p1 has banked 400 with three dice left, and p2 has to choose. */
  const left = (scores: Record<PlayerId, number> = {}) => {
    const t = sit(3, { options: { leftovers: true } });
    Object.assign(stateOf(t).scores, scores);
    return banks(t, "144264", [1, 2, 5]);
  };

  it("offers the next player the dice and the points of the last one", () => {
    const t = left();
    expect(see(t, "p2")).toMatchObject({
      phase: "ready",
      turn: "p2",
      stake: 0,
      offer: { from: "p1", points: 400, dice: 3, bust: 28 },
      roll: { dice: 6, bust: 2 },
      status: "{p2} can play on with three dice and 400 points, or roll six fresh dice.",
      mine: { canRoll: true, canPlayOn: true, canBank: false, note: "Play on with three dice and 400 points, or roll six fresh dice?" },
    });
    expect(see(t).dice.map((d) => d.aside)).toEqual([false, true, true, false, false, true]);
    // p1 keeps the points, whatever happens now.
    expect(see(t).players.p1.score).toBe(400);
  });

  it("plays on for those points as well", () => {
    const t = left();
    throws(t, "123", PLAY_ON);
    expect(lines(t).at(-1)).toBe("{p2} plays on with three dice and the 400 points of {p1}.");
    expect(see(t)).toMatchObject({ phase: "pick", stake: 400, took: { from: "p1", points: 400, dice: 3 }, offer: null });
    expect(see(t).dice.map((d) => d.value)).toEqual([1, 4, 4, 2, 3, 4]);
    t.move("p2", keep([0], "bank"));
    expect(see(t).players).toMatchObject({ p1: { score: 400 }, p2: { score: 500 } });
    // And so it goes round: two dice left now, for 500.
    t.pass();
    expect(see(t)).toMatchObject({ turn: "p3", offer: { from: "p2", points: 500, dice: 2, bust: 44 }, took: null });
  });

  it("loses them if nothing scores, and then there is nothing to offer", () => {
    const t = left();
    throws(t, "236", PLAY_ON);
    expect(see(t)).toMatchObject({ phase: "bust", outcome: { points: 400, total: 0 } });
    expect(lines(t).at(-1)).toBe("Bust. The 400 points of {p1} were a trap for {p2}.");
    expect(see(t).players).toMatchObject({ p1: { score: 400 }, p2: { score: 0 } });
    t.pass();
    expect(see(t)).toMatchObject({ turn: "p3", offer: null });
  });

  it("can be turned down for six fresh dice", () => {
    const t = left();
    throws(t, "123344");
    expect(lines(t).at(-1)).toBe("{p2} rolls six fresh dice.");
    expect(see(t)).toMatchObject({ phase: "pick", stake: 0, offer: null, took: null, groups: [] });
    expect(see(t, "p2").mine!.choices[0].total).toBe(100);
  });

  it("offers all six dice after a turn that used all six", () => {
    const t = banks(sit(2, { options: { leftovers: true } }), "123456", [0, 1, 2, 3, 4, 5]);
    expect(see(t, "p2")).toMatchObject({
      phase: "ready",
      offer: { from: "p1", points: 1500, dice: 6, bust: 2 },
      mine: { canPlayOn: true, tip: PLAY_ON, note: "Play on with all six dice and 1,500 points, or roll six fresh dice?" },
    });
    throws(t, "123344", PLAY_ON);
    expect(lines(t).at(-1)).toBe("{p2} plays on with all six dice and the 1,500 points of {p1}.");
    // It is the first roll of a new turn, with nothing set aside.
    expect(see(t)).toMatchObject({ phase: "pick", stake: 1500, laps: 0, groups: [], took: { points: 1500 } });
    t.move("p2", keep([0], "bank"));
    expect(see(t).players).toMatchObject({ p1: { score: 1500 }, p2: { score: 1600 } });
    t.pass();
    expect(see(t).offer).toMatchObject({ from: "p2", points: 1600, dice: 5 });
  });

  it("doesn't promise the win to somebody who still has to roll for it", () => {
    // p2 needs more than 300. There are 600 points on the table, but only one die to take them with.
    const t = sit(3, { options: { leftovers: true } });
    const s = stateOf(t);
    Object.assign(s.scores, { p1: 5000, p2: 4700 });
    Object.assign(s, { turn: "p2", lastRound: { by: "p1", toGo: ["p2", "p3"] }, offer: { from: "p1", points: 600, dice: 1 } });
    s.dice = faces("111114").map((value, i) => ({ value, aside: i < 5 }));
    const view = see(t, "p2");
    const fresh = percent(chanceToGet(350, 6));
    expect(view.chase).toEqual({ level: 300, needs: 350, chance: fresh, either: { fresh, leftovers: 33 } });
    expect(view.status).toBe("Last turn: {p2} can play on with one die and 600 points, or roll six fresh dice.");
    expect(view.mine).toMatchObject({ tip: ROLL, note: "You need more than 300. Play on with one die and 600 points, or roll six fresh dice?" });
    rig(t, "2");
    t.move("p2", PLAY_ON);
    expect(see(t)).toMatchObject({ phase: "rolling", chase: { chance: 33, either: null } });
  });

  it("works in the last round, but not after it", () => {
    const t = left({ p1: 4700 });
    expect(see(t)).toMatchObject({ turn: "p2", offer: { points: 400 }, lastRound: { by: "p1" }, chase: { needs: 5150 } });
    throws(t, "123", PLAY_ON).move("p2", keep([0], "bank"));
    t.pass();
    throws(t, "123344").move("p3", keep([0], "bank"));
    expect(see(t)).toMatchObject({ phase: "banked", offer: null, next: null });
  });

  it("is off unless the host switched it on", () => {
    expect(see(banks(sit(), "144264", [1, 2, 5]))).toMatchObject({ offer: null, turn: "p2" });
  });
});

/* ------------------------------------------------------------------ */

describe("time", () => {
  it("has no clock unless the host wants one", () => {
    expect(sit().table.clock).toBeNull();
    expect(throws(sit(), "123344").table.clock).toBeNull();
    expect(sit(3, { options: { clock: 25 } }).table.clock!.total).toBe(25_000);
  });

  it("plays something sensible for whoever is late, and says so", () => {
    const t = sit(2, { options: { clock: 25 } });
    const wait = () => {
      const step = t.step;
      while (t.step === step) t.pass();
    };
    rig(t, "111234");
    wait();
    expect(lines(t).slice(-2)).toEqual(["The computer steps in for {p1}.", "{p1} rolls."]);
    wait();
    expect(see(t).phase).toBe("pick");
    wait();
    expect(see(t)).toMatchObject({ phase: "banked", outcome: { who: "p1", points: 1000 } });
    // Said once a turn is enough.
    expect(lines(t).filter((line) => line.includes("steps in"))).toHaveLength(1);
    wait();
    // Also for somebody who has set dice aside and then can't decide: 500 with two dice left is plenty.
    throws(t, "144264").move("p2", keep([0, 1, 2, 5]));
    wait();
    expect(see(t)).toMatchObject({ phase: "banked", outcome: { who: "p2", points: 500 } });
  });

  it("doesn't say that the computer steps in for a computer", () => {
    const t = new TestTable(meta, rules as AnyRules, { people: 1, bots: 1, gameNo: 2 });
    expect(see(t).turn).toBe("b1");
    t.skip();
    expect(lines(t).at(-1)).toBe("{b1} rolls.");
    expect(lines(t).join()).not.toContain("steps in");
  });

  it("starts a new step for every moment", () => {
    const t = sit(4, { seed: 9 }).play();
    expect(new Set(t.steps).size).toBe(t.steps.length);
  });

  it("finishes a game in which every phone has gone to sleep", () => {
    const t = sit(2, { seed: 4, options: { target: 3000 } });
    t.asleep.add("p1").add("p2");
    for (let i = 0; i < 2000 && !t.over; i++) t.pass();
    expect(t.over).toBe(true);
  });
});

/* ------------------------------------------------------------------ */

describe("what the screens can use", () => {
  it("picks and puts back what belongs together", () => {
    const { dice } = see(throws(sit(), "144264"));
    expect(tapped(dice, [], 0)).toEqual([0]);
    expect(tapped(dice, [0], 2)).toEqual([0, 1, 2, 5]);
    expect(tapped(dice, [0, 1, 2, 5], 5)).toEqual([0]);
    expect(tapped(dice, [0], 0)).toEqual([]);
    expect(tapped(dice, [0], 3)).toEqual([0]);
    // The fours can only stay while the pairs are complete.
    const odd = see(throws(sit(), "441111")).dice;
    expect(tapped(odd, [2], 0)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(tapped(odd, [0, 1, 2, 3, 4, 5], 2)).toEqual([3, 4, 5]);
  });

  it("never lets taps lead to something that isn't allowed", () => {
    for (const roll of ["441111", "123456", "223355", "444422", "555522", "144415", "115566", "111555", "111155", "152343"]) {
      const view = see(throws(sit(), roll), "p1");
      const reached = new Set([""]);
      const todo: number[][] = [[]];
      while (todo.length) {
        const picked = todo.pop()!;
        for (let i = 0; i < 6; i++) {
          const next = tapped(view.dice, picked, i);
          if (reached.has(next.join())) continue;
          reached.add(next.join());
          todo.push(next);
          expect(choiceFor(view, next), `${roll}: ${next}`).toMatchObject({ dice: next });
        }
      }
      expect(choiceFor(view, [])).toBeNull();
    }
  });

  it("has a crib sheet that says what docs/TABLES.md says", () => {
    expect(CRIB.map((line) => line.points)).toEqual([100, 50, 1000, 400, 800, 1500, 1500]);
  });
});

/* ------------------------------------------------------------------ */

describe("the computer player", () => {
  /** What it does with this roll, with `stake` points from before and `scores` on the board. */
  function thinks(dice: string, opts: { stake?: number; scores?: Record<PlayerId, number>; last?: boolean } = {}): Move | null {
    const t = sit(2);
    const s = stateOf(t);
    Object.assign(s.scores, opts.scores);
    if (opts.last) s.lastRound = { by: "p2", toGo: ["p1"] };
    s.stake = opts.stake ?? 0;
    return chooseMove(see(throws(t, dice), "p1"));
  }

  it("banks a good turn with few dice left, and rolls on with many", () => {
    expect(thinks("111234")).toEqual(keep([0, 1, 2], "bank"));
    expect(thinks("123344")).toEqual(keep([0], "roll"));
    // One of these dice is worth less than the chance to roll it again.
    expect(thinks("152334")).toEqual(keep([0], "roll"));
  });

  it("rolls all six again rather than stop", () => {
    expect(thinks("123456")).toEqual(keep([0, 1, 2, 3, 4, 5], "roll"));
  });

  it("goes for the win in the last round, and stops once it is in front", () => {
    const scores = { p1: 4000, p2: 5000 };
    // 500 would be a good turn on any other day. Five dice are more likely to bring 950 than two dice 550.
    expect(chanceToGet(950, 5)).toBeGreaterThan(chanceToGet(550, 2));
    expect(thinks("144264", { scores, last: true })).toEqual(keep([0], "roll"));
    expect(thinks("111134", { scores, last: true })).toEqual(keep([0, 1, 2, 3], "bank"));
    // Level is half a win: three dice are worth the risk, one isn't.
    expect(thinks("111234", { scores, last: true })).toEqual(keep([0, 1, 2], "roll"));
    expect(thinks("114443", { scores: { p1: 4400, p2: 5000 }, last: true })).toEqual(keep([0, 1, 2, 3, 4], "bank"));
  });

  it("takes leftovers that are worth it, and leaves the others", () => {
    const offered = (points: number, dice: number) => {
      const t = sit(2, { options: { leftovers: true } });
      stateOf(t).offer = { from: "p2", points, dice };
      return chooseMove(see(t, "p1"));
    };
    expect(offered(400, 5)).toEqual(PLAY_ON);
    expect(offered(1500, 3)).toEqual(PLAY_ON);
    expect(offered(300, 2)).toEqual(ROLL);
    expect(offered(500, 1)).toEqual(ROLL);
    expect(offered(6000, 4)).toEqual(PLAY_ON);
  });

  it("answers in good time", () => {
    const t = sit(4, { seed: 3 });
    let thinking = 0;
    let moves = 0;
    while (!t.over) {
      const { turn, phase } = see(t);
      if (["ready", "pick", "decide"].includes(phase)) {
        const wire = t.view(turn);
        const start = performance.now();
        rules.bot(wire.view as View, turn, t.rng, t.info());
        thinking += performance.now() - start;
        moves++;
      }
      if (t.answer() === 0) t.pass();
    }
    expect(thinking / moves).toBeLessThan(5);
  });
});

/* ------------------------------------------------------------------ */

describe("the commentary", () => {
  it("says who goes in front, and who only catches up", () => {
    const t = banks(sit(3), "144264", [0, 1, 2, 5]);
    expect(lines(t).at(-1)).toBe("{p1} keeps three fours and a one, banks 500 and takes the lead with 500.");
    banks(t, "555234", [0, 1, 2]);
    expect(lines(t).at(-1)).toBe("{p2} keeps three fives, banks 500 and draws level at 500.");
    banks(t, "123344", [0]);
    expect(lines(t).at(-1)).toBe("{p3} keeps a one, banks 100 and has 100.");
    banks(t, "123344", [0]);
    expect(lines(t).at(-1)).toBe("{p1} keeps a one, banks 100 and takes the lead with 600.");
    throws(t, "223466").pass();
    throws(t, "223466").pass();
    // Nothing new about being in front.
    banks(t, "123344", [0]);
    expect(lines(t).at(-1)).toBe("{p1} keeps a one, banks 100 and has 700.");
  });
});

/* ------------------------------------------------------------------ */

describe("on phones alone", () => {
  const shout = (say: "roll" | "bank"): Move => ({ type: "shout", say });
  const bar = (people = 3, options: Options = {}) => sit(people, { pocket: true, options });
  /** How long the picture that is up now stays, in ms. */
  const up = (t: TestTable) => t.table.clock!.total;

  it("doesn't keep people waiting for long, because a turn comes round slowly", () => {
    const t = bar();
    throws(t, "144264");
    throws(t, "23", keep([0, 1, 2, 5], "roll"));
    expect(see(t)).toMatchObject({ phase: "bust", stake: 500 });
    expect(up(t)).toBe(2400);
    t.pass();
    // This one costs nothing.
    throws(t, "223466");
    expect(see(t)).toMatchObject({ phase: "bust", stake: 0 });
    expect(up(t)).toBe(1800);
    t.pass();
    throws(t, "144264").move("p3", keep([0], "bank"));
    expect(up(t)).toBe(1600);
    t.pass();
    stateOf(t).scores.p1 = 4900;
    throws(t, "144264").move("p1", keep([0], "bank"));
    expect(see(t)).toMatchObject({ phase: "banked", lastRound: { by: "p1" } });
    expect(up(t)).toBe(3500);
  });

  it("shows everybody how it would stand with everything that scores", () => {
    const t = throws(bar(), "144264");
    expect(see(t, "p2").ahead).toEqual({ stake: 500, dice: 2, bust: percent(chanceOfBust(2)) });
    throws(t, "23", keep([0, 1, 2, 5], "roll"));
    expect(see(t).ahead).toBeNull();
  });

  it("lets everybody else shout what they would do, until the dice roll again", () => {
    const t = throws(bar(), "144264");
    const { step } = t;
    t.move("p2", shout("bank"));
    t.move("p3", shout("bank"));
    t.move("p3", shout("roll"));
    expect(see(t, "p1").shouts).toEqual({ p2: "bank", p3: "roll" });
    // It changes nothing else, and no picked dice are lost.
    expect(t.step).toBe(step);
    expect(see(t)).toMatchObject({ phase: "pick", turn: "p1", stake: 0 });
    throws(t, "23", keep([0, 1, 2, 5], "roll"));
    // Whoever said so gets to say so.
    expect(see(t)).toMatchObject({ phase: "bust", shouts: {}, told: ["p2"] });
    t.pass();
    expect(see(t)).toMatchObject({ turn: "p2", shouts: {}, told: [] });
  });

  it("knows when shouting makes no sense", () => {
    const t = bar();
    expect(refused(t, "p2", shout("bank"))).toBe("There is nothing to bank yet.");
    t.move("p2", shout("roll"));
    expect(refused(t, "p1", shout("roll"))).toBe("The dice are yours, so it's all up to you.");
    throws(t, "144264").move("p1", keep([0], "bank"));
    expect(refused(t, "p2", shout("bank"))).toBe("Too late, that turn is over.");
    // With a TV there is no such thing.
    const tv = throws(sit(), "144264");
    expect(refused(tv, "p2", shout("bank"))).toBe("It's not your turn yet.");
    expect(refused(tv, "p1", shout("bank"))).toBe("The dice are yours.");
    expect(see(tv)).toMatchObject({ shouts: {}, told: [] });
  });

  it("leaves the totals out of the commentary, because they are always in sight", () => {
    const t = banks(bar(), "144264", [0]);
    expect(lines(t).at(-1)).toBe("{p1} keeps a one, banks 100 and takes the lead.");
    banks(t, "144264", [0]);
    expect(lines(t).at(-1)).toBe("{p2} keeps a one, banks 100 and draws level.");
    banks(t, "533426", [0]);
    expect(lines(t).at(-1)).toBe("{p3} keeps a five, banks 50.");
  });

  it("doesn't send anybody to a TV", () => {
    const t = throws(bar(), "223466");
    expect(refused(t, "p1", ROLL)).toBe("Your turn is over.");
    expect(refused(throws(sit(), "223466"), "p1", ROLL)).toBe("Your turn is over. Look up at the TV.");
  });

  it("shows the last scores before the game is over, and names the winner once", () => {
    const t = bar(2);
    Object.assign(stateOf(t).scores, { p1: 4900, p2: 4000 });
    banks(t, "123344", [0]);
    throws(t, "223466").pass();
    expect(t.over).toBe(false);
    expect(see(t)).toMatchObject({ phase: "scores", next: null, chase: null, roll: null, summary: { line: "{p1} wins with 5,000." } });
    expect(t.table.clock).toMatchObject({ total: 14_000, reading: true });
    expect(refused(t, "p2", ROLL)).toBe("The game is over.");
    t.pass();
    expect(t.over).toBe(true);
    expect(lines(t).filter((line) => line.includes("wins with"))).toHaveLength(1);
    expect(t.table.results!.headline).toContain("wins with 5,000");
  });
});

/* ------------------------------------------------------------------ */

describe("whole games", () => {
  /** Every die is in exactly one place, and every point comes from somewhere. */
  function check(t: TestTable): void {
    const s = stateOf(t);
    const fail = (what: string) => {
      throw new Error(`${what} at ${t.step}`);
    };
    if (s.dice.length !== 6) fail("there are not six dice");
    const aside = s.groups.flatMap((g) => g.dice);
    const loose = s.dice.flatMap((d, i) => (d.aside ? [] : [i]));
    if ([...aside, ...loose].sort().join() !== "0,1,2,3,4,5") fail("a die is missing or counted twice");
    const inTheCup = s.dice.filter((d) => d.value === null).length;
    if (inTheCup !== 0 && inTheCup !== 6) fail("only some dice are in the cup");
    if (s.dice.some((d) => d.value !== null && ![1, 2, 3, 4, 5, 6].includes(d.value))) fail("a die shows nonsense");
    for (const g of s.groups) if (sumOf(groupsOf(s.dice.map((d) => d.value), g.dice)!) !== g.points) fail("a group is worth something else");
    if (s.phase !== "ready" && s.phase !== "over" && !s.laps && !s.took && s.stake !== sumOf(s.groups)) fail("the stake doesn't add up");
    if (s.order.some((id) => s.scores[id] !== s.pad[id].reduce((a, b) => a + b, 0) || s.scores[id] % 50)) fail("a score doesn't add up");
    const turns = s.order.map((id) => s.pad[id].length);
    if (Math.max(...turns) - Math.min(...turns) > 1) fail("somebody had an extra turn");
  }

  /** The phone's shortcuts are what they say they are. */
  function checkPhone(view: View): void {
    const { choices, best, tip } = view.mine!;
    const known = new Set(choices.map((c) => c.dice.join()));
    const units = [...new Set(view.dice.filter((d) => d.scores).map((d) => d.with.join()))].map((u) => u.split(",").map(Number));
    for (let mask = 1; mask < 2 ** units.length; mask++) {
      const picked = [...new Set(units.filter((_, i) => mask & (1 << i)).flat())].sort();
      if (!known.has(picked.join())) throw new Error(`tapping ${picked} is not a legal choice`);
    }
    if (sumOf(view.scoring) !== choices[0].points) throw new Error("the groups are not the best of the roll");
    if (!best || tip?.type !== "keep" || best.dice.join() !== tip.dice.join()) throw new Error("the tip and the best choice differ");
  }

  it("accounts for every die and every point after every move, and lasts about as long as it says on the box", () => {
    let games = 0;
    let seconds = 0;
    let fours = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const people = 1 + (seed % 8);
      const options = { target: [3000, 5000][seed % 2], leftovers: seed % 3 === 0 };
      const t = sit(people, { seed, gameNo: seed, options });
      // Four people playing to 5,000: what it says on the box.
      const timed = people === 4 && options.target === 5000 && !options.leftovers;
      while (!t.over) {
        check(t);
        const { phase, turn } = stateOf(t);
        if (phase === "pick") checkPhone(see(t, turn));
        if (timed) seconds += t.table.clock ? t.table.clock.total / 1000 : 6.5;
        if (t.answer() === 0) t.pass();
      }
      check(t);
      const s = stateOf(t);
      expect(Math.max(...Object.values(s.scores))).toBeGreaterThanOrEqual(options.target);
      games++;
      if (timed) fours++;
    }
    expect(games).toBe(200);
    expect(fours).toBeGreaterThan(10);
    expect(Math.abs(seconds / fours / 60 - meta.minutes)).toBeLessThan(4);
  });

  it("shows everybody the same table, and nobody what is still to come", () => {
    for (let seed = 1; seed <= 12; seed++) {
      const t = sit(2 + (seed % 4), { seed, options: { target: 3000, leftovers: seed % 2 === 0 } });
      while (!t.over) {
        const tv = see(t);
        expect(tv.mine).toBeUndefined();
        for (const id of stateOf(t).order) {
          const { mine, ...rest } = see(t, id);
          expect(rest).toEqual(tv);
          if (id !== tv.turn) expect(mine).toMatchObject({ myTurn: false, canRoll: false, canBank: false, canPlayOn: false, choices: [], best: null, tip: null });
        }
        if (tv.phase === "rolling") expect(tv.dice.every((d) => !d.scores && d.why === null) && tv.scoring.length === 0).toBe(true);
        if (t.answer() === 0) t.pass();
      }
    }
  });
});
