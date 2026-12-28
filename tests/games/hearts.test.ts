/** Hearts: the rules in docs/TABLES.md, one by one, and then a few hundred games. */

import { describe, expect, it } from "vitest";
import { cardName, pack, rankValue, suitOf, without, type Card } from "@/cards/cards";
import { seededRng, shuffle } from "@/game/rng";
import { directionOf, matchOver, packFor, passFrom, passTo, playable, scoreHand, whyNot, type Spot } from "@/games/hearts/engine";
import meta from "@/games/hearts/meta";
import rules, { type Move, type State, type View } from "@/games/hearts/rules";
import type { Options, PlayerId } from "@/hub/contract";
import { TestTable } from "../hub/harness";

const cards = (text: string): Card[] => text.split(" ").filter(Boolean);
const table = (people = 4, options: Options = {}, seed = 1) => new TestTable(meta, rules, { people, bots: 0, seed, options });
const stateOf = (t: TestTable) => t.table.state as State;
const viewOf = (t: TestTable, me: PlayerId | null) => t.view(me).view as View;
const refusal = (t: TestTable, me: PlayerId, move: Move) => {
  const res = t.move(me, move, { quiet: true });
  return res.ok ? null : res.message;
};
const allCards = (s: State) => [...Object.values(s.hands).flat(), ...s.trick.map((p) => p.card), ...Object.values(s.taken).flat()];

/** A table in the middle of a hand, with these cards and nothing else. Ana is to play unless `change` says otherwise. */
function spot(hands: string[], change: Partial<State> = {}, options: Options = {}): TestTable {
  const t = table(hands.length, options);
  Object.assign(stateOf(t), {
    phase: "play",
    moment: 100,
    turn: "p1",
    trick: [],
    trickNo: 5,
    broken: false,
    hands: Object.fromEntries(hands.map((h, i) => [`p${i + 1}`, cards(h)])),
    ...change,
  } satisfies Partial<State>);
  // A finished trick is about to be swept up; a turn has no clock.
  t.table.clock = change.phase === "trick" ? { at: t.now + 2200, total: 2200 } : null;
  return t;
}

/** What everybody has won so far, a pile for each player. */
const taken = (...piles: string[]) => Object.fromEntries(piles.map((p, i) => [`p${i + 1}`, cards(p)]));

/** One trick from the end of a hand: Bo takes the queen and the ace of hearts, 14 points. The others have 4, 2 and 6. */
const lastTrick = (change: Partial<State>, options: Options = {}) =>
  spot(["", "", "", ""], {
    phase: "trick",
    trickNo: 13,
    trick: [{ seat: "p1", card: "KS" }, { seat: "p2", card: "AS" }, { seat: "p3", card: "QS" }, { seat: "p4", card: "AH" }],
    taken: taken("2H 3H 4H 5H", "", "6H 7H", "8H 9H TH JH QH KH"),
    ...change,
  }, options);

const lay = (t: TestTable, me: PlayerId, card: Card) => t.move(me, { type: "play", card });

/** Lets time pass until this moment is over. The hub also looks in now and then to see whether a phone has gone to sleep. */
function runOut(t: TestTable): void {
  const { step } = t;
  for (let i = 0; i < 20 && t.step === step; i++) t.pass();
  expect(t.step).not.toBe(step);
}

/** Lets everybody choose their three cards and look at the new ones, up to the opening lead. */
function toOpening(t: TestTable): TestTable {
  if (stateOf(t).phase === "pass") t.answer();
  expect(stateOf(t).phase).toBe("passed");
  t.pass();
  return t;
}

/* ------------------------------------------------------------------ */

describe("the deal", () => {
  it.each([
    [3, 17, "2D"],
    [4, 13, ""],
    [5, 10, "2D 2C"],
    [6, 8, "2D 2C 3D 3C"],
    [7, 7, "2D 2C 3D"],
    [8, 6, "2D 2C 3D 3C"],
  ])("gives %i players %i cards each and leaves out %s", (people, each, out) => {
    const s = stateOf(table(people));
    expect(Object.values(s.hands).map((h) => h.length)).toEqual(Array(people).fill(each));
    expect(allCards(s).sort()).toEqual(without(pack(), cards(out)).sort());
  });

  it("passes left, right, across and not at all with four, and leaves out across with any other number", () => {
    const five = (n: number) => [1, 2, 3, 4, 5].map((hand) => directionOf(hand, n));
    expect(five(4)).toEqual(["left", "right", "across", "keep", "left"]);
    for (const n of [3, 5, 6, 7, 8]) expect(five(n)).toEqual(["left", "right", "keep", "left", "right"]);
  });

  it("knows its left from its right", () => {
    const order = ["p1", "p2", "p3", "p4"];
    expect(passTo({ order, direction: "left" }, "p4")).toBe("p1");
    expect(passTo({ order, direction: "right" }, "p1")).toBe("p4");
    expect(passTo({ order, direction: "across" }, "p2")).toBe("p4");
    expect(passTo({ order, direction: "keep" }, "p2")).toBeNull();
    expect(passFrom({ order, direction: "left" }, "p1")).toBe("p4");
    expect(passFrom({ order, direction: "keep" }, "p1")).toBeNull();
  });
});

describe("passing", () => {
  const firstThree = (t: TestTable, id: PlayerId) => stateOf(t).hands[id].slice(0, 3);

  it("asks everybody at once, and moves nothing until the last one is in", () => {
    const t = table();
    const { step } = t;
    const before = structuredClone(stateOf(t).hands);
    for (const [i, id] of ["p3", "p1", "p4"].entries()) {
      t.move(id, { type: "pass", cards: firstThree(t, id) });
      expect(t.step).toBe(step);
      expect(rules.waiting(stateOf(t))).toHaveLength(3 - i);
      expect(stateOf(t).hands).toEqual(before);
    }
    t.move("p2", { type: "pass", cards: firstThree(t, "p2") });
    expect(t.step).not.toBe(step);
    const s = stateOf(t);
    expect(s.phase).toBe("passed");
    for (const [from, to] of [["p1", "p2"], ["p2", "p3"], ["p3", "p4"], ["p4", "p1"]]) {
      const gone = before[from].slice(0, 3);
      expect(s.got[to]).toEqual(gone);
      expect(s.hands[to]).toEqual(expect.arrayContaining(gone));
      expect(s.hands[from]).toHaveLength(13);
      for (const c of gone) expect(s.hands[from]).not.toContain(c);
    }
  });

  it("lets people change their mind until then, and doesn't tell anybody", () => {
    const t = table();
    const hand = stateOf(t).hands.p1;
    t.move("p1", { type: "pass", cards: hand.slice(0, 3) });
    const others = () => [null, "p2", "p3", "p4"].map((id) => viewOf(t, id));
    const seen = others();
    t.move("p1", { type: "pass", cards: hand.slice(5, 8) });
    expect(others()).toEqual(seen);
    expect(viewOf(t, "p1").mine).toMatchObject({ ready: true, gave: hand.slice(5, 8), hand });
    for (const id of ["p2", "p3", "p4"]) t.move(id, { type: "pass", cards: firstThree(t, id) });
    expect(viewOf(t, "p2").mine!.got).toEqual(hand.slice(5, 8));
  });

  it("shows new cards to their owner only, and says who they are from", () => {
    const t = table();
    t.answer();
    for (const [me, from] of [["p1", "p4"], ["p2", "p1"], ["p3", "p2"], ["p4", "p3"]]) {
      const { mine } = viewOf(t, me);
      expect(mine!.passFrom).toBe(from);
      expect(mine!.got).toEqual(stateOf(t).gave[from]);
      expect(mine!.ask).toBe(`{${from}} gave you these three.`);
    }
    expect(viewOf(t, null).mine).toBeNull();
  });

  it("takes three cards from your own hand and nothing else", () => {
    const t = table();
    const [a, b, c, d] = stateOf(t).hands.p1;
    const theirs = stateOf(t).hands.p2[0];
    expect(refusal(t, "p1", { type: "pass", cards: [a, b] })).toMatch(/exactly three/);
    expect(refusal(t, "p1", { type: "pass", cards: [a, b, c, d] })).toMatch(/exactly three/);
    expect(refusal(t, "p1", { type: "pass", cards: [a, a, b] })).toMatch(/your own hand/);
    expect(refusal(t, "p1", { type: "pass", cards: [a, b, theirs] })).toMatch(/your own hand/);
    expect(refusal(t, "p1", { type: "play", card: a })).toMatch(/pass/);
  });

  it("skips the passing in the fourth hand with four players and the third with five", () => {
    for (const [people, hand] of [[4, 4], [5, 3]]) {
      const t = table(people);
      Object.assign(stateOf(t), { phase: "score", hand: hand - 1 });
      t.skip();
      expect(stateOf(t)).toMatchObject({ phase: "passed", hand, direction: "keep" });
      expect(viewOf(t, "p1").mine).toMatchObject({ passTo: null, passFrom: null, got: [] });
      t.pass();
      expect(stateOf(t).phase).toBe("forced");
    }
  });
});

describe("the first trick", () => {
  it.each([[3, "2C"], [4, "2C"], [5, "3C"], [6, "4C"]])("with %i players starts by itself with the %s", (people, low) => {
    const t = toOpening(table(people));
    const s = stateOf(t);
    expect(s.phase).toBe("forced");
    expect(s.hands[s.turn!]).toContain(low);
    expect(rules.waiting(s)).toEqual([]);
    expect(viewOf(t, null).status).toBe(`{${s.turn}} has the ${cardName(low)} and has to start with it.`);
    t.pass();
    expect(stateOf(t).trick).toEqual([{ seat: s.turn, card: low }]);
  });

  const club: Spot = { trick: [{ seat: "p1", card: "2C" }], trickNo: 1, broken: false };

  it("takes no hearts and no queen of spades", () => {
    const hand = cards("QS 3S AH 9D");
    expect(playable(hand, club)).toEqual(cards("3S 9D"));
    expect(whyNot("QS", hand, club)).toMatch(/second trick/);
    expect(whyNot("AH", hand, club)).toBe("No hearts on the first trick. Throw something else.");
  });

  it("unless there is nothing else in the hand", () => {
    expect(playable(cards("QS AH 2H"), club)).toEqual(cards("QS AH 2H"));
    expect(playable(cards("AH 2H"), club)).toEqual(cards("AH 2H"));
  });

  it("doesn't ask for something harmless from a hand that has nothing of the kind", () => {
    const first: Partial<State> = { trickNo: 1, turn: "p2", trick: [{ seat: "p1", card: "2C" }] };
    const ask = (hand: string) => viewOf(spot(["3S", hand, "KC", "4C"], first), "p2").mine!.ask;
    expect(ask("QS AH 9D")).toBe("You have no clubs. Throw something harmless.");
    expect(ask("QS AH 2H")).toBe("You have no clubs. Throw what you like.");
  });

  it("tells the one who starts it why their card goes by itself", () => {
    const t = toOpening(table());
    const { turn } = stateOf(t);
    expect(viewOf(t, turn).mine!.ask).toBe("You have the two of clubs, so it starts the first trick by itself.");
    t.pass();
    expect(viewOf(t, null).news.at(-1)!.text).toBe(`{${turn}} has to start with the two of clubs.`);
  });

  it("has nothing against the jack of diamonds", () => {
    expect(playable(cards("JD AH"), club)).toEqual(["JD"]);
  });

  it("is still about following suit first", () => {
    expect(playable(cards("AC QS 2H"), club)).toEqual(["AC"]);
    expect(whyNot("QS", cards("AC QS 2H"), club)).toBe("You have to follow clubs.");
  });
});

describe("playing a trick", () => {
  it("makes everybody follow suit, and says so", () => {
    const t = spot(["9D 2S", "4D QD 7C AH", "3S 5S", "8C 9C"]);
    lay(t, "p1", "9D");
    const { mine } = viewOf(t, "p2");
    expect(mine!.playable).toEqual(cards("4D QD"));
    expect(mine!.blocked).toEqual({ "7C": "You have to follow diamonds.", AH: "You have to follow diamonds." });
    expect(mine!.ask).toBe("Your turn. Follow diamonds.");
    expect(refusal(t, "p2", { type: "play", card: "7C" })).toBe("You have to follow diamonds.");
    lay(t, "p2", "4D");
    expect(viewOf(t, "p3").mine).toMatchObject({ playable: cards("3S 5S"), ask: "You have no diamonds. Throw what you like." });
  });

  it("keeps out cards you don't have, and people whose turn it isn't", () => {
    const t = spot(["9D 2S", "4D QD", "3S 5S", "8C 9C"]);
    expect(refusal(t, "p2", { type: "play", card: "4D" })).toBe("It's not your turn yet. Ana is next.");
    expect(refusal(t, "p1", { type: "play", card: "4D" })).toBe("That card isn't in your hand.");
    expect(refusal(t, "p1", { type: "pass", cards: cards("9D 2S 3C") })).toMatch(/passing is done/);
  });

  it("goes to the highest card of the suit led, whatever else is thrown on it", () => {
    const t = spot(["9D 2S", "TD 3S", "AC KS", "AH 9C"]);
    for (const [me, c] of [["p1", "9D"], ["p2", "TD"], ["p3", "AC"], ["p4", "AH"]]) lay(t, me, c);
    expect(viewOf(t, null)).toMatchObject({ phase: "trick", winning: "p2", worth: 1, status: "{p2} takes the trick and one point." });
    expect(viewOf(t, "p1").mine!.ask).toBe("{p2} takes the trick and one point.");
    expect(viewOf(t, "p2").mine!.ask).toBe("You take the trick and one point.");
  });

  it("says when a card is only thrown away, however high it is", () => {
    const told = (jack: boolean) => {
      const t = spot(["9C 2S", "AS 3C", "JD KS", "AH 8C"], { jack });
      for (const [me, c] of [["p1", "9C"], ["p2", "3C"], ["p3", "JD"]]) lay(t, me, c);
      return viewOf(t, null).news.slice(-3).map((n) => n.text);
    };
    expect(told(false)).toEqual(["{p1} leads the nine of clubs.", "{p2} plays the three of clubs.", "{p3} throws away the jack of diamonds."]);
    // With ten points on it, it is a present.
    expect(told(true).at(-1)).toBe("{p3} throws in the jack of diamonds.");
  });

  it("leaves the trick on the table for a moment before the winner leads the next", () => {
    const t = spot(["9D 2S 5C", "TD 3S 2H", "AD KS 4C", "4D 9C 7H"]);
    for (const [me, c] of [["p1", "9D"], ["p2", "TD"], ["p3", "AD"], ["p4", "4D"]]) lay(t, me, c);
    expect(rules.waiting(stateOf(t))).toEqual([]);
    expect(refusal(t, "p3", { type: "play", card: "KS" })).toMatch(/picked up/);
    expect(stateOf(t).taken.p3).toEqual([]);
    const from = t.now;
    t.pass();
    expect(t.now - from).toBe(2200);
    expect(stateOf(t)).toMatchObject({ phase: "play", turn: "p3", trick: [], trickNo: 6 });
    expect(stateOf(t).taken.p3.sort()).toEqual(cards("9D TD AD 4D").sort());
    expect(viewOf(t, null).last).toMatchObject({ winner: "p3", points: 0 });
  });

  it("plays the last trick by itself, because everybody can see it coming", () => {
    const t = spot(["9D", "TD", "2H", "QS"], { phase: "trick", trickNo: 12, trick: [{ seat: "p1", card: "AC" }] });
    t.pass();
    expect(viewOf(t, null).news.at(-1)!.text).toBe("One card each, so the last trick plays itself.");
    for (let i = 0; i < 4; i++) {
      expect(stateOf(t).phase).toBe("forced");
      expect(rules.waiting(stateOf(t))).toEqual([]);
      t.pass();
    }
    expect(viewOf(t, null)).toMatchObject({ phase: "trick", winning: "p2", worth: 14 });
  });

  it("keeps it between a player and their phone when only one card fits", () => {
    const t = spot(["9D 2S", "4D 7C AH", "3S 5S", "8C 9C"]);
    lay(t, "p1", "9D");
    expect(stateOf(t).phase).toBe("play");
    expect(viewOf(t, "p2").mine!.only).toBe("4D");
    // Another hand with a choice of diamonds must look the same from everywhere else.
    const seen = [null, "p1", "p3", "p4"].map((id) => viewOf(t, id));
    stateOf(t).hands.p2 = cards("4D 7D AD");
    expect([null, "p1", "p3", "p4"].map((id) => viewOf(t, id))).toEqual(seen);
  });
});

describe("leading hearts", () => {
  it("isn't allowed until one has been thrown on another suit", () => {
    const t = spot(["AH 2S 5C", "TD 3S 2H", "3H KS 4C", "4D 9C 7H"]);
    expect(viewOf(t, "p1").mine).toMatchObject({ playable: cards("2S 5C"), ask: "Your lead. Hearts have to wait." });
    expect(refusal(t, "p1", { type: "play", card: "AH" })).toBe("You can't lead a heart until somebody has thrown one away.");
    lay(t, "p1", "5C");
    expect(viewOf(t, null).broken).toBe(false);
    lay(t, "p2", "2H");
    expect(viewOf(t, null).broken).toBe(true);
    expect(viewOf(t, null).news.at(-1)!.text).toBe("{p2} throws in the two of hearts. Hearts are open now.");
    lay(t, "p3", "4C");
    lay(t, "p4", "9C");
    t.pass();
    expect(viewOf(t, "p4").mine).toMatchObject({ playable: cards("4D 7H"), ask: "Your lead. Play anything." });
  });

  it("is allowed with nothing else in the hand, which doesn't open them for the others", () => {
    const t = spot(["4H 5H", "TD 6H", "KS 9H", "4D 7H"]);
    expect(viewOf(t, "p1").mine).toMatchObject({ playable: cards("4H 5H"), ask: "Your lead. Play anything." });
    for (const [me, c] of [["p1", "4H"], ["p2", "6H"], ["p3", "9H"], ["p4", "7H"]]) lay(t, me, c);
    expect(stateOf(t).broken).toBe(false);
  });

  it("isn't mentioned to somebody without any", () => {
    expect(viewOf(spot(["4S 5C", "TD 6H", "KS 9H", "4D 7H"]), "p1").mine!.ask).toBe("Your lead. Play anything.");
  });

  it("doesn't come early because of the queen of spades", () => {
    const t = spot(["5C 6C 4D", "QS 3S 2H", "3H KS 4C", "4S 9C 7H"]);
    lay(t, "p1", "5C");
    lay(t, "p2", "QS");
    expect(stateOf(t).broken).toBe(false);
  });
});

describe("the points", () => {
  const HEARTS = "2H 3H 4H 5H 6H 7H 8H 9H TH JH QH KH AH";

  it("are one for a heart and thirteen for the queen of spades", () => {
    // Ana: 4 hearts. Bo: the queen and 2 hearts, 15. Cy: nothing that counts. Dee: the other 7.
    const s = scoreHand(taken("2H 3H 4H 5H AS", "QS 6H 7H 2C", "JD AD KS", "8H 9H TH JH QH KH AH"), false);
    expect(s).toEqual({ points: { p1: 4, p2: 15, p3: 0, p4: 7 }, moon: null });
  });

  it("are better few than many, for the house records too", () => {
    expect(meta.scoring).toBe("low");
  });

  it("go to everybody else when one player takes all 26", () => {
    expect(scoreHand(taken("AC", `${HEARTS} QS 2C`, "", "JD"), false)).toEqual({ points: { p1: 26, p2: 0, p3: 26, p4: 26 }, moon: "p2" });
  });

  it("stay where they are when a single heart is missing", () => {
    expect(scoreHand(taken("2H", `${HEARTS.slice(3)} QS`, "", ""), false)).toEqual({ points: { p1: 1, p2: 25, p3: 0, p4: 0 }, moon: null });
    expect(scoreHand(taken("QS", HEARTS, "", ""), false)).toEqual({ points: { p1: 13, p2: 13, p3: 0, p4: 0 }, moon: null });
  });

  it("lose ten for the jack of diamonds if that was agreed on", () => {
    const piles = taken("2H 3H 4H JD", "QS 5H 6H 7H 8H", "", "9H TH JH QH KH AH");
    expect(scoreHand(piles, true).points).toEqual({ p1: -7, p2: 17, p3: 0, p4: 6 });
    expect(scoreHand(piles, false).points).toEqual({ p1: 3, p2: 17, p3: 0, p4: 6 });
  });

  it("count the jack on top of a moon, for whoever has it", () => {
    expect(scoreHand(taken("", `${HEARTS} QS JD`, "", ""), true).points).toEqual({ p1: 26, p2: -10, p3: 26, p4: 26 });
    expect(scoreHand(taken("JD", `${HEARTS} QS`, "", ""), true)).toEqual({ points: { p1: 16, p2: 0, p3: 26, p4: 26 }, moon: "p2" });
  });

  it("are added up on the TV after the hand", () => {
    const t = lastTrick({ scores: { p1: 10, p2: 20, p3: 9, p4: 6 } });
    t.pass();
    const { phase, summary, seats, history } = viewOf(t, null);
    expect(phase).toBe("score");
    // 10 + 4, 20 + 14, 9 + 2 and 6 + 6.
    expect(summary).toEqual({
      hand: 1,
      rows: [
        { id: "p3", hearts: 2, queen: false, jack: false, points: 2, total: 11, place: 1 },
        { id: "p4", hearts: 6, queen: false, jack: false, points: 6, total: 12, place: 2 },
        { id: "p1", hearts: 4, queen: false, jack: false, points: 4, total: 14, place: 3 },
        { id: "p2", hearts: 1, queen: true, jack: false, points: 14, total: 34, place: 4 },
      ],
      moon: null,
      skipped: 0,
      last: false,
      next: "right",
    });
    expect(seats.map((s) => s.total)).toEqual([14, 34, 11, 12]);
    expect(history).toEqual([{ points: { p1: 4, p2: 14, p3: 2, p4: 6 }, moon: null }]);
    const from = t.now;
    t.pass();
    expect(t.now - from).toBe(9000);
    expect(stateOf(t)).toMatchObject({ phase: "pass", hand: 2, direction: "right", scores: { p1: 14, p2: 34, p3: 11, p4: 12 } });
  });

  it("end the match in the hand in which somebody reaches the limit", () => {
    // Bo gets to exactly 50; Cy has the fewest.
    const t = lastTrick({ scores: { p1: 10, p2: 36, p3: 9, p4: 40 } }, { limit: 50 });
    t.pass();
    expect(viewOf(t, null).summary).toMatchObject({ last: true, next: null });
    expect(viewOf(t, null).news.at(-1)!.text).toBe("{p2} has reached 50 points, so that was the last hand.");
    expect(t.over).toBe(false);
    t.pass();
    expect(t.table.results).toEqual({
      places: [{ id: "p3", score: 11, place: 1 }, { id: "p1", score: 14, place: 2 }, { id: "p4", score: 46, place: 3 }, { id: "p2", score: 50, place: 4 }],
      headline: "Cy wins with 11 points",
    });
    expect(viewOf(t, null).status).toBe("{p3} wins with 11 points.");

    const short = lastTrick({ scores: { p1: 10, p2: 35, p3: 9, p4: 40 } }, { limit: 50 });
    short.pass();
    expect(viewOf(short, null).news.at(-1)!.text).toBe("Hand 1 is over.");
    short.pass();
    expect(short.over).toBe(false);
  });

  it("are the running score under every name, without the hand that is still going on", () => {
    const t = lastTrick({ scores: { p1: 10, p2: 20, p3: 9, p4: 6 } });
    const points = () => t.view(null).seats.map((s) => s.score);
    expect(points()).toEqual([10, 20, 9, 6]);
    t.pass();
    expect(points()).toEqual([14, 34, 11, 12]);
  });

  it("say both names when the queen and the jack go in one trick", () => {
    const both = [{ seat: "p1", card: "9D" }, { seat: "p2", card: "KD" }, { seat: "p3", card: "QS" }, { seat: "p4", card: "JD" }];
    const status = (jack: boolean) => viewOf(lastTrick({ jack, trick: both }), null).status;
    expect(status(true)).toBe("{p2} gets the queen of spades and the jack of diamonds: 3 points.");
    expect(status(false)).toBe("{p2} gets the queen of spades: 13 points.");
  });

  it("can end in a tie", () => {
    const t = lastTrick({ hand: 4, scores: { p1: 5, p2: 36, p3: 7, p4: 40 } });
    t.pass();
    t.pass();
    expect(t.table.results).toMatchObject({ headline: "Ana and Cy share the win with 9 points" });
    expect(t.table.results!.places.map((p) => p.place)).toEqual([1, 1, 3, 4]);
  });

  it("can leave somebody below zero with the jack, which is said in words", () => {
    const t = lastTrick({ hand: 4, jack: true, taken: taken("2H 3H 4H 5H", "", "6H 7H JD", "8H 9H TH JH QH KH"), scores: { p1: 5, p2: 36, p3: 1, p4: 40 } });
    t.pass();
    expect(viewOf(t, "p3").mine!.ask).toBe("8 points off for you.");
    t.pass();
    expect(t.table.results).toMatchObject({ headline: "Cy wins with minus 7 points" });
  });

});

describe("the length of a match", () => {
  const texts = (t: TestTable) => viewOf(t, null).news.map((n) => n.text);

  it("is four hands unless the host wants something else", () => {
    const length = meta.options!.find((o) => o.key === "limit");
    expect(length).toMatchObject({ default: "four", choices: [{ value: "four", label: "Four hands" }, { value: 50 }, { value: 100 }, { value: 1 }] });
    expect(viewOf(table(), null)).toMatchObject({ hand: 1, hands: 4, limit: null });
  });

  it.each([["four", 4, null], [50, null, 50], [100, null, 100], [1, 1, null]])("with the choice %s says so on every screen", (limit, hands, points) => {
    const t = table(4, { limit });
    for (const me of [null, "p1", "p4"]) expect(viewOf(t, me)).toMatchObject({ hand: 1, hands, limit: points });
  });

  it("goes on for four hands, however many points somebody has", () => {
    const t = lastTrick({ hand: 3, scores: { p1: 30, p2: 48, p3: 11, p4: 99 } });
    t.pass();
    expect(viewOf(t, null)).toMatchObject({ status: "The points for hand 3 of 4.", summary: { hand: 3, last: false, next: "keep" } });
    expect(texts(t).at(-1)).toBe("Hand 3 of 4 is over.");
    t.pass();
    expect(t.over).toBe(false);
    expect(viewOf(t, null)).toMatchObject({ phase: "passed", hand: 4, hands: 4, direction: "keep" });
    expect(texts(t).slice(-2)).toEqual(["This is the last hand. Fewest points at the end of it wins.", "No passing this hand. What you have is what you play."]);
  });

  it("is over after the fourth, and the fewest points wins", () => {
    // 20 + 4, 3 + 14, 16 + 2 and 25 + 6: Bo stays just ahead of Cy, queen and all.
    const t = lastTrick({ hand: 4, scores: { p1: 20, p2: 3, p3: 16, p4: 25 } });
    t.pass();
    expect(viewOf(t, null)).toMatchObject({ phase: "score", hand: 4, hands: 4, status: "The points for hand 4 of 4.", summary: { last: true, next: null } });
    expect(texts(t).at(-1)).toBe("Hand 4 of 4 is over.");
    expect(t.over).toBe(false);
    t.pass();
    expect(t.table.results).toEqual({
      places: [{ id: "p2", score: 17, place: 1 }, { id: "p3", score: 18, place: 2 }, { id: "p1", score: 24, place: 3 }, { id: "p4", score: 31, place: 4 }],
      headline: "Bo wins with 17 points",
    });
    expect(viewOf(t, null)).toMatchObject({ phase: "over", summary: { last: true, next: null } });
  });

  it("can be turned around by a moon in the last hand, which costs everybody else 26", () => {
    // Dee is last with 40, takes every point, and wins it: 15 + 26, 20 + 26 and 16 + 26 are all more.
    const t = lastTrick({
      hand: 4,
      scores: { p1: 15, p2: 20, p3: 16, p4: 40 },
      trick: [{ seat: "p1", card: "3C" }, { seat: "p2", card: "4C" }, { seat: "p3", card: "AH" }, { seat: "p4", card: "9C" }],
      taken: taken("", "", "", "QS 2H 3H 4H 5H 6H 7H 8H 9H TH JH QH KH"),
    });
    t.pass();
    expect(viewOf(t, null)).toMatchObject({ status: "{p4} shot the moon. 26 points for everybody else.", summary: { moon: "p4", last: true, next: null } });
    expect(texts(t).slice(-2)).toEqual(["Hand 4 of 4 is over.", "{p4} shoots the moon! 26 points for everybody else."]);
    t.pass();
    expect(t.table.results!.headline).toBe("Dee wins with 40 points");
    expect(stateOf(t).scores).toEqual({ p1: 41, p2: 46, p3: 42, p4: 40 });
  });

  it.each([
    [3, ["left", "right", "keep", "left"]],
    [4, ["left", "right", "across", "keep"]],
    [5, ["left", "right", "keep", "left"]],
    [6, ["left", "right", "keep", "left"]],
  ])("has one hand without passing with %i players", (people, expected) => {
    const t = table(people);
    const seen: string[] = [];
    while (!t.over) {
      const { phase, hand, hands, direction } = viewOf(t, null);
      expect(hands).toBe(4);
      if (phase === "passed") seen[hand - 1] = direction;
      t.skip();
    }
    expect(seen).toEqual(expected);
    expect(viewOf(t, null).history).toHaveLength(4);
  });

  it("can be a single hand, which isn't numbered or called the last", () => {
    const t = table(4, { limit: 1 });
    expect(texts(t)).toEqual(["New cards. Three of them go to the left."]);
    const end = lastTrick({}, { limit: 1 });
    end.pass();
    expect(viewOf(end, null)).toMatchObject({ status: "The points for the hand.", summary: { last: true, next: null } });
    expect(texts(end).at(-1)).toBe("The hand is over.");
    end.pass();
    expect(end.table.results!.headline).toBe("Cy wins with 2 points");
  });

  it("can hang on the points, for as many hands as it takes", () => {
    const at = (scores: Record<PlayerId, number>, limit: number, hand = 4) => matchOver({ hand, lastHand: null, limit, scores });
    expect(at({ p1: 49, p2: 3 }, 50)).toBe(false);
    expect(at({ p1: 50, p2: 3 }, 50, 2)).toBe(true);
    expect(at({ p1: 99, p2: 3 }, 100, 9)).toBe(false);
    expect(at({ p1: 100, p2: 3 }, 100, 9)).toBe(true);
    const t = lastTrick({ hand: 4, scores: { p1: 10, p2: 20, p3: 9, p4: 6 } }, { limit: 50 });
    t.pass();
    expect(viewOf(t, null)).toMatchObject({ status: "The points for hand 4.", summary: { last: false, next: "left" } });
    t.pass();
    expect(viewOf(t, null)).toMatchObject({ phase: "pass", hand: 5, hands: null, limit: 50 });
    expect(texts(t).at(-1)).toBe("New cards. Three of them go to the left.");
  });
});

describe("the end of a hand", () => {
  const rest = "2H 3H 4H 5H 6H 7H 8H 9H TH JH QH KH";
  const trick = [{ seat: "p1", card: "2C" }, { seat: "p2", card: "AC" }, { seat: "p3", card: "AH" }, { seat: "p4", card: "3C" }];

  it("comes as soon as there is nothing left to catch", () => {
    const t = spot(["4S 5S", "6S 7S", "JD 9S", "2D 3D"], { phase: "trick", trickNo: 11, trick, taken: { p1: cards(`QS ${rest}`), p2: [], p3: [], p4: [] } });
    t.pass();
    expect(stateOf(t).phase).toBe("score");
    expect(viewOf(t, null).summary!.skipped).toBe(2);
    expect(viewOf(t, null).news.map((n) => n.text)).toContain("Every point is taken, so nobody has to play the last 2 tricks.");
    const one = spot(["4S", "6S", "JD", "2D"], { phase: "trick", trickNo: 12, trick, taken: { p1: cards(`QS ${rest}`), p2: [], p3: [], p4: [] } });
    one.pass();
    expect(viewOf(one, null).news.map((n) => n.text)).toContain("Every point is taken, so nobody has to play the last trick.");
  });

  it("waits for the jack of diamonds if it counts", () => {
    const t = spot(["4S 5S", "6S 7S", "JD 9S", "2D 3D"], { phase: "trick", trickNo: 11, trick, jack: true, taken: { p1: cards(`QS ${rest}`), p2: [], p3: [], p4: [] } });
    t.pass();
    expect(stateOf(t)).toMatchObject({ phase: "play", turn: "p2" });
  });

  const nearly = `QS ${rest} AH`.replace("2H ", "");
  const lastHeart = [{ seat: "p1", card: "3C" }, { seat: "p2", card: "9C" }, { seat: "p3", card: "2H" }, { seat: "p4", card: "4C" }];

  it("tells who spoiled a moon in the very last trick, too", () => {
    const t = spot(["", "", "", ""], { phase: "trick", trickNo: 13, trick: lastHeart, taken: { p1: cards(nearly), p2: [], p3: [], p4: [] } });
    t.pass();
    expect(viewOf(t, null).news.slice(-2).map((n) => n.text)).toEqual(["{p2} spoils the moon for {p1}.", "Hand 1 of 4 is over."]);
  });

  it("says on every phone what a moon did to its owner", () => {
    const trick = [{ seat: "p1", card: "TC" }, ...lastHeart.slice(1)];
    const t = spot(["", "", "", ""], { phase: "trick", trickNo: 13, trick, scores: { p1: 9, p2: 30, p3: 3, p4: 24 }, taken: { p1: cards(nearly), p2: [], p3: [], p4: [] } }, { limit: 50 });
    t.pass();
    expect(viewOf(t, "p1").mine!.ask).toBe("You shot the moon. 26 points for everybody else.");
    expect(viewOf(t, "p2").mine!.ask).toBe("{p1} shot the moon. 26 points for you.");
    expect(viewOf(t, null).news.at(-1)!.text).toBe("{p2} and {p4} have reached 50 points, so that was the last hand.");
  });

  it("doesn't forget the jack that came along with a moon", () => {
    const t = spot(["", "", "", ""], { phase: "trick", trickNo: 13, jack: true, trick: [{ seat: "p1", card: "TC" }, ...lastHeart.slice(1)], taken: { p1: cards(`${nearly} JD`), p2: [], p3: [], p4: [] } });
    t.pass();
    expect(viewOf(t, "p1").mine!.ask).toBe("You shot the moon. 26 points for everybody else, and 10 points off for you.");
    expect(stateOf(t).scores).toEqual({ p1: -10, p2: 26, p3: 26, p4: 26 });
  });

  it("warns the table about a moon, and tells who spoiled it", () => {
    const start: Partial<State> = { phase: "trick", trickNo: 8, trick: [{ seat: "p1", card: "KD" }, { seat: "p2", card: "2H" }, { seat: "p3", card: "3H" }, { seat: "p4", card: "4H" }] };
    const t = spot(["AC 4S 5S", "6S 7S 5H", "KC 8S 9S", "2C 3C 6H"], { ...start, taken: { p1: ["QS"], p2: [], p3: [], p4: [] } });
    t.pass();
    expect(viewOf(t, null)).toMatchObject({ chasing: "p1", queenWith: "p1", heartsLeft: 10 });
    expect(viewOf(t, null).news.at(-1)!.text).toContain("{p1} has every point so far");
    for (const [me, c] of [["p1", "4S"], ["p2", "6S"], ["p3", "9S"], ["p4", "6H"]]) lay(t, me, c);
    t.pass();
    expect(viewOf(t, null).chasing).toBeNull();
    expect(viewOf(t, null).news.at(-1)!.text).toBe("{p3} spoils the moon for {p1}.");
  });
});

describe("the clock", () => {
  it("isn't there unless the host asked for one", () => {
    const t = table();
    expect(t.table.clock).toBeNull();
    toOpening(t).pass();
    expect(stateOf(t).phase).toBe("play");
    expect(t.table.clock).toBeNull();
  });

  it("plays a sensible card for whoever is late, and gives more time for passing", () => {
    const t = table(4, { clock: 25 });
    const from = t.now;
    expect(t.table.clock!.total).toBe(50_000);
    t.move("p1", { type: "pass", cards: stateOf(t).hands.p1.slice(0, 3) });
    const chosen = stateOf(t).gave.p1;
    runOut(t);
    expect(t.now - from).toBe(50_000);
    expect(stateOf(t).phase).toBe("passed");
    expect(stateOf(t).gave.p1).toEqual(chosen);
    // Nobody is said to have picked cards that were picked for them.
    expect(viewOf(t, null).news.slice(1).map((n) => n.text)).toEqual(["{p1} has picked three cards.", "{p2}, {p3} and {p4} get a little help.", "Everybody's three cards have gone to the left."]);
    t.pass();
    t.pass();
    expect(t.table.clock!.total).toBe(25_000);
    const { turn } = stateOf(t);
    runOut(t);
    expect(stateOf(t).trick.at(-1)!.seat).toBe(turn);
    expect(viewOf(t, null).news.at(-2)!.text).toBe(`{${turn}} gets a little help.`);
  });

  it("isn't needed for a phone that has gone to sleep", () => {
    const t = new TestTable(meta, rules, { people: 1, seed: 3 });
    t.asleep.add("p1");
    // From here on their phone hasn't been heard of for a while.
    t.now += 16_000;
    for (let i = 0; i < 6000 && !t.over; i++) if (!t.pass()) break;
    expect(t.over).toBe(true);
  });
});

/* ------------------------------------------------------------------ */

describe("the computer player", () => {
  const botMove = (t: TestTable, me: PlayerId) => {
    const wire = t.view(me);
    return rules.bot(wire.view as View, me, seededRng(4), { now: t.now, seats: wire.seats, options: t.table.options, gameNo: 1, clock: null });
  };
  const passes = (hand: string, options: Options = {}) => {
    const t = table(4, options);
    Object.assign(stateOf(t).hands, { p1: cards(hand) });
    return (botMove(t, "p1") as { cards: Card[] }).cards.sort();
  };

  it("passes the big spades when there is nothing to hide them behind", () => {
    expect(passes("AS QS 3S 9H 4H 2H TC 8C 6C 5C 9D 7D 3D")).toEqual(expect.arrayContaining(["AS", "QS"]));
  });

  it("keeps them behind four small ones, and passes high hearts instead", () => {
    const gone = passes("QS 9S 7S 5S 3S AH KH QH 6C 5C 9D 7D 3D");
    expect(gone).toEqual(cards("AH KH QH").sort());
  });

  it("doesn't give away a jack that is worth ten points", () => {
    expect(passes("JD AD KD 3S 2S 4H 3H 2H 5C 4C 3C 6D 5D", { jack: true })).not.toEqual(expect.arrayContaining(["JD"]));
  });

  const plays = (t: TestTable, me: PlayerId) => (botMove(t, me) as { card: Card }).card;

  it("throws the queen on somebody else's trick the moment it can", () => {
    const t = spot(["9D 2S", "QS KH 7C", "3S 5S", "8C 9C"], { broken: true });
    lay(t, "p1", "9D");
    expect(plays(t, "p2")).toBe("QS");
  });

  it("slips the queen under a king", () => {
    const t = spot(["KS 2S", "QS 4S 7C", "3S 5S", "8C 9C"]);
    lay(t, "p1", "KS");
    expect(plays(t, "p2")).toBe("QS");
  });

  it("stays just under what is on the table", () => {
    const t = spot(["9H 2S", "TH 8H 3H", "3S 5S", "8C 9C"], { broken: true });
    lay(t, "p1", "9H");
    expect(plays(t, "p2")).toBe("8H");
  });

  it("doesn't put the king of spades out while the queen is about", () => {
    const t = spot(["4S 2C", "KS 7S 5S", "3S 6S", "8C 9C"]);
    lay(t, "p1", "4S");
    expect(plays(t, "p2")).toBe("7S");
  });

  it("takes a cheap trick to spoil somebody's moon, and doesn't feed them hearts", () => {
    const shooting: Partial<State> = { broken: true, turn: "p2", taken: { p1: cards("QS 2H 3H 4H"), p2: [], p3: [], p4: [] } };
    const last = spot(["2S", "KH 9H", "3S", "8C"], { ...shooting, trick: [{ seat: "p3", card: "5H" }, { seat: "p4", card: "6H" }, { seat: "p1", card: "TH" }] });
    expect(plays(last, "p2")).toBe("KH");
    const empty = spot(["2S", "KH 9D", "3S", "8C"], { ...shooting, trick: [{ seat: "p1", card: "AC" }] });
    expect(plays(empty, "p2")).toBe("9D");
    // With nobody on the way to the moon it is the other way round.
    for (const t of [last, empty]) stateOf(t).taken.p3 = ["5S", "6D", "7C", "AH"];
    expect(plays(last, "p2")).toBe("9H");
    expect(plays(empty, "p2")).toBe("KH");
  });

  it("gives up its lowest heart if it has to feed a moon, and keeps the one that can stop it", () => {
    const t = spot(["2S 3S", "KH 4H", "3S 5S", "8C 9C"], { broken: true, turn: "p2", trick: [{ seat: "p1", card: "AC" }], taken: { p1: cards("QS 2H 3H 5H"), p2: [], p3: [], p4: [] } });
    expect(plays(t, "p2")).toBe("4H");
  });

  it("does far better than somebody who plays any card that fits", () => {
    const rng = seededRng(7);
    const total = { clever: 0, careless: 0 };
    for (let seed = 1; seed <= 40; seed++) {
      const t = table(4, { limit: 1 }, seed);
      const clever = `p${1 + (seed % 4)}`;
      while (!t.over) {
        const me = rules.waiting(stateOf(t))[0];
        if (!me) {
          t.pass();
          continue;
        }
        const { phase, mine } = viewOf(t, me);
        if (me === clever) t.move(me, botMove(t, me));
        else if (phase === "pass") t.move(me, { type: "pass", cards: shuffle(mine!.hand, rng).slice(0, 3) });
        else lay(t, me, shuffle(mine!.playable, rng)[0]);
      }
      for (const [id, points] of Object.entries(stateOf(t).scores)) total[id === clever ? "clever" : "careless"] += points;
    }
    // Three careless players share what the clever one leaves them.
    expect(total.clever).toBeLessThan(total.careless / 3 / 2);
  });

  it("answers in no time", () => {
    const t = toOpening(table());
    t.pass();
    const { turn } = stateOf(t);
    botMove(t, turn!);
    const from = performance.now();
    for (let i = 0; i < 100; i++) botMove(t, turn!);
    expect((performance.now() - from) / 100).toBeLessThan(5);
  });
});

/* ------------------------------------------------------------------ */

/** Lines from before the last deal may name cards that are hidden again now. */
function currentNews(view: View): string[] {
  const texts = view.news.map((n) => n.text);
  return texts.slice(texts.findLastIndex((x) => /^(New cards|No passing|Hand \d)/.test(x)) + 1);
}

/** Looks for any card that `me` has no business knowing, in the whole of what they are sent. */
function checkSecrets(t: TestTable): void {
  const s = stateOf(t);
  for (const me of [null, ...s.order]) {
    const view = viewOf(t, me);
    const hidden = s.order.filter((id) => id !== me).flatMap((id) => s.hands[id]);
    const { mine, ...open } = view;
    const text = JSON.stringify(open);
    for (const c of hidden) if (text.includes(`"${c}"`)) throw new Error(`${me ?? "the TV"} can see ${c} at ${t.step}`);
    const opening = s.phase === "forced" && s.trickNo === 1;
    const lines = [...currentNews(view), ...(opening ? [] : [view.status, mine?.ask ?? ""])].join(" ");
    for (const c of hidden) if (lines.includes(cardName(c))) throw new Error(`the news gives away ${c} at ${t.step}: ${lines}`);
    if (!me) {
      if (mine) throw new Error("the TV has a hand");
      continue;
    }
    // The three cards I gave away are the only ones in another hand that I know of.
    const known = [...s.hands[me], ...(s.gave[me] ?? []), ...(s.got[me] ?? [])];
    for (const c of JSON.stringify(mine).match(/"[2-9TJQKA][SHCD]"/g) ?? []) if (!known.includes(c.slice(1, 3))) throw new Error(`${me} is sent ${c} at ${t.step}`);
    if (JSON.stringify(mine!.hand) !== JSON.stringify(s.hands[me])) throw new Error(`${me} doesn't have their own hand`);
  }
}

/** Shuffles all the cards `me` can't see among the people who hold them. */
function dealUnseenAgain(s: State, me: PlayerId | null, seed: number): State {
  const next = structuredClone(s);
  const others = s.order.filter((id) => id !== me);
  let pool = shuffle(others.flatMap((id) => s.hands[id]), seededRng(seed));
  for (const id of others) {
    next.hands[id] = pool.slice(0, s.hands[id].length);
    pool = pool.slice(s.hands[id].length);
    if (s.phase === "pass" && s.gave[id]) next.gave[id] = next.hands[id].slice(0, 3);
  }
  return next;
}

describe("whole games", () => {
  /** Plays a game to the end, calling `look` after every single move. */
  function run(t: TestTable, look: (t: TestTable) => void): void {
    look(t);
    for (let i = 0; i < 6000 && !t.over; i++) {
      const id = rules.waiting(stateOf(t))[0];
      if (id) {
        const wire = t.view(id);
        t.move(id, rules.bot(wire.view as View, id, t.rng, { now: t.now, seats: wire.seats, options: t.table.options, gameNo: 1, clock: null }));
      } else if (!t.pass()) throw new Error(`stuck at ${t.step}`);
      look(t);
    }
    expect(t.over).toBe(true);
  }

  const packs = Object.fromEntries([3, 4, 5, 6, 7, 8].map((n) => [n, packFor(n).sort().join(" ")]));
  const account = (t: TestTable) => {
    const s = stateOf(t);
    if (allCards(s).sort().join(" ") !== packs[s.order.length]) throw new Error(`the pack is wrong at ${t.step}`);
  };

  it("never lose or double a card, and share out the right points", () => {
    let moons = 0;
    for (let seed = 1; seed <= 240; seed++) {
      const people = 3 + (seed % 6);
      const jack = seed % 3 === 0;
      const limit = seed % 5 === 0 ? "four" : seed % 13 === 0 ? 50 : 1;
      const t = table(people, { limit, jack }, seed);
      run(t, account);
      const s = stateOf(t);
      for (const { points, moon } of s.history) {
        if (moon) moons++;
        const sum = Object.values(points).reduce((a, b) => a + b, 0);
        expect(sum).toBe((moon ? 26 * (people - 1) : 26) - (jack ? 10 : 0));
      }
      for (const id of s.order) expect(s.scores[id]).toBe(s.history.reduce((n, h) => n + h.points[id], 0));
      const totals = Object.values(s.scores);
      if (limit === 50) expect(Math.max(...totals)).toBeGreaterThanOrEqual(50);
      else expect(s.history).toHaveLength(limit === "four" ? 4 : 1);
      expect(t.table.results!.places[0].score).toBe(Math.min(...totals));
    }
    expect(moons).toBeGreaterThan(0);
  }, 30_000);

  it("never see somebody fail to follow suit, or a trick go to the wrong player", () => {
    for (let seed = 1; seed <= 60; seed++) {
      const t = table(3 + (seed % 6), { limit: 1 }, seed);
      const held: Record<PlayerId, Set<string>> = {};
      run(t, () => {
        const s = stateOf(t);
        if (s.phase === "passed") for (const id of s.order) held[id] = new Set(s.hands[id]);
        if (s.phase !== "trick") return;
        const led = suitOf(s.trick[0].card);
        const best = s.trick.filter((p) => suitOf(p.card) === led).sort((a, b) => rankValue(b.card) - rankValue(a.card))[0];
        expect(viewOf(t, null).winning).toBe(best.seat);
        for (const p of s.trick) {
          held[p.seat].delete(p.card);
          if (suitOf(p.card) !== led) expect([...held[p.seat]].some((c) => suitOf(c) === led)).toBe(false);
        }
      });
    }
  }, 30_000);

  it("never send a card to a screen that shouldn't have it", () => {
    for (let seed = 1; seed <= 30; seed++) {
      const limit = seed % 5 === 0 ? "four" : seed % 11 === 0 ? 50 : 1;
      run(table(3 + (seed % 6), { limit, jack: seed % 3 === 0 }, seed), checkSecrets);
    }
  }, 30_000);

  it("look exactly the same to everybody if the cards they can't see are dealt differently", () => {
    for (let seed = 1; seed <= 24; seed++) {
      let n = 0;
      run(table(3 + (seed % 6), { limit: 1 }, seed), (t) => {
        const s = stateOf(t);
        // Everybody knows who holds the lowest club when it is about to be played.
        if (n++ % 5 || (s.phase === "forced" && s.trickNo === 1)) return;
        for (const me of [null, ...s.order]) {
          const seen = JSON.stringify(viewOf(t, me));
          const saved = t.table.state;
          t.table.state = dealUnseenAgain(s, me, n);
          expect(JSON.stringify(viewOf(t, me))).toBe(seen);
          t.table.state = saved;
        }
      });
    }
  }, 30_000);
});

describe("without a TV", () => {
  const alone = (people: number, options: Options = {}, seed = 1) => new TestTable({ ...meta, players: { ...meta.players, max: 8 } }, rules, { people, bots: 0, seed, options, pocket: true });
  /** Plays to the end and calls `look` at every moment. */
  function run(t: TestTable, look: (s: State) => void): void {
    for (let i = 0; i < 6000 && !t.over; i++) {
      look(stateOf(t));
      if (t.answer() === 0) t.pass();
    }
    expect(t.over).toBe(true);
  }

  it("seats three to eight", () => {
    for (const people of [3, 7, 8]) {
      const t = alone(people, {}, people);
      expect(new Set(Object.values(stateOf(t).hands).map((h) => h.length)).size).toBe(1);
      run(t, () => checkSecrets(t));
    }
  }, 30_000);

  it("starts seven players with the three of clubs, and eight with the four", () => {
    for (const [people, card] of [[7, "3C"], [8, "4C"]] as const) {
      const t = toOpening(alone(people));
      const { turn, hands, phase } = stateOf(t);
      expect(phase).toBe("forced");
      expect(hands[turn!]).toContain(card);
      t.pass();
      expect(stateOf(t).trick).toEqual([{ seat: turn, card }]);
    }
  });

  it("keeps the points up until people have read them, also after the last hand, and hurries nothing else into that", () => {
    const seen: Record<string, Set<string>> = {};
    let last = "";
    for (let seed = 1; seed <= 20; seed++) {
      const t = alone(4, { limit: seed % 4 ? 1 : "four" }, seed);
      run(t, (s) => {
        const { clock } = t.table;
        if (rules.waiting(s).length || !clock) return;
        (seen[s.phase] ??= new Set()).add(clock.reading ? "read" : "watched");
        last = s.phase;
      });
      expect(last).toBe("score");
    }
    expect(Object.fromEntries(Object.entries(seen).map(([k, v]) => [k, [...v]]))).toEqual({ passed: ["watched"], forced: ["watched"], trick: ["watched"], score: ["read"] });
  }, 30_000);

  it("says where the cards go by seats, because left on a phone is not left at the bar", () => {
    const lines: string[] = [];
    const t = alone(4);
    run(t, () => lines.push(...viewOf(t, "p1").news.map((n) => n.text)));
    expect(lines).toContain("Hand 1 of 4. Everybody passes three cards one seat along.");
    expect(lines).toContain("Hand 2 of 4. Everybody passes three cards one seat back.");
    expect(lines).toContain("Hand 4 of 4. No passing this time.");
    expect(lines.filter((x) => /to the (left|right)/.test(x))).toEqual([]);
  });
});
