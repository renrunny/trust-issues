import { describe, expect, it } from "vitest";
import { cardName, lowValue, pack, shuffled, type Card } from "@/cards/cards";
import { pickOne, seededRng, type Rng } from "@/game/rng";
import { bot } from "@/games/rummy/bot";
import { bestPlan, fitting, groupName, groupOf, groupsIn, pointsOf, wholeGroups, whyNoGroup, type TableGroup } from "@/games/rummy/melds";
import meta from "@/games/rummy/meta";
import rules, { type Meld, type Move, type State, type View } from "@/games/rummy/rules";
import { view } from "@/games/rummy/view";
import type { Options } from "@/hub/contract";
import { metaFor } from "@/hub/facts";
import { TestTable } from "../hub/harness";

/** "7S 7H" to ["7S", "7H"] */
const c = (text: string): Card[] => text.split(" ").filter(Boolean);
const sorted = (cards: readonly Card[]) => [...cards].sort();
const stateOf = (t: TestTable) => t.table.state as State;
const viewOf = (t: TestTable, me: string | null) => t.view(me).view as View;
const newsOf = (t: TestTable) => stateOf(t).news.map((n) => n.text);
const meld = (id: string, owner: string, cards: string): Meld => ({ id, owner, ...groupOf(c(cards))! });
const onTable = (id: string, cards: string): TableGroup => ({ id, ...groupOf(c(cards))! });

/** A table of people with a position laid out by hand. p1 is about to draw unless the position says otherwise. */
function at(position: Partial<State>, opts: { people?: number; options?: Options } = {}): TestTable {
  const t = new TestTable(meta, rules, { people: opts.people ?? 3, bots: 0, options: opts.options });
  t.skip();
  Object.assign(stateOf(t), { turn: "p1", stock: c("2C 3C 4C 6C 8C"), pile: c("JD KD"), ...position });
  return t;
}

/** Lets time pass until something happens by itself. */
function wait(t: TestTable): void {
  const { step } = t;
  while (t.step === step && t.pass());
}

/** Sends a move that has to be turned away, and says how. */
function refused(t: TestTable, me: string, move: Move): string {
  const before = JSON.stringify(t.table.state);
  const res = t.move(me, move, { quiet: true });
  expect(res.ok, `${JSON.stringify(move)} should be turned away`).toBe(false);
  expect(JSON.stringify(t.table.state)).toBe(before);
  return res.ok ? "" : res.message;
}

describe("sets and runs", () => {
  it("knows a set and a run when it sees one, in any order", () => {
    expect(groupOf(c("7D 7S 7H"))).toEqual({ kind: "set", cards: c("7S 7H 7D") });
    expect(groupOf(c("KD KS KH KC"))?.kind).toBe("set");
    expect(groupOf(c("7H 5H 6H"))).toEqual({ kind: "run", cards: c("5H 6H 7H") });
    expect(groupOf(c("9S TS JS QS KS"))?.kind).toBe("run");
  });

  it("counts the ace as one and nothing else", () => {
    expect(groupOf(c("3C AC 2C"))).toEqual({ kind: "run", cards: c("AC 2C 3C") });
    expect(groupOf(c("QC KC AC"))).toBeNull();
    expect(groupOf(c("KC AC 2C"))).toBeNull();
    expect(whyNoGroup(c("QC KC AC"))).toContain("ace");
  });

  it("turns anything else away, and says why", () => {
    for (const no of ["", "7S 7H", "5H 6H", "5H 6H 8H", "5H 6H 7D", "7S 7H 8S", "7S 7S 7H"]) expect(groupOf(c(no)), no).toBeNull();
    expect(whyNoGroup(c("5H 6H"))).toContain("at least three");
    expect(whyNoGroup(c("5H 6H 8H"))).toBe("Those hearts aren't in a row.");
    expect(whyNoGroup(c("5H 6H 7D"))).toContain("same rank");
  });

  it("knows what still fits on the table", () => {
    expect(fitting(groupOf(c("7S 7H 7D"))!)).toEqual(["7C"]);
    expect(fitting(groupOf(c("7S 7H 7D 7C"))!)).toEqual([]);
    expect(fitting(groupOf(c("5H 6H 7H"))!)).toEqual(["4H", "8H"]);
    expect(fitting(groupOf(c("AH 2H 3H"))!)).toEqual(["4H"]);
    expect(fitting(groupOf(c("TS JS QS"))!)).toEqual(["9S", "KS"]);
    expect(fitting(groupOf(c("JS QS KS"))!)).toEqual(["TS"]);
  });

  it("calls them by name", () => {
    expect(groupName(groupOf(c("6S 6H 6D"))!)).toBe("three sixes");
    expect(groupName(groupOf(c("KS KH KD KC"))!)).toBe("four kings");
    expect(groupName(groupOf(c("AS 2S 3S"))!)).toBe("spades from ace to three");
  });

  it("counts courts ten and the ace one", () => {
    expect(pointsOf(c("KS QH JD TC"))).toBe(40);
    expect(pointsOf(c("AS 2H 9D"))).toBe(12);
  });
});

describe("the meld finder", () => {
  it("finds exactly what trying every combination finds", () => {
    const rng = seededRng(7);
    let found = 0;
    for (let i = 0; i < 150; i++) {
      // Few ranks, so that there is something to find.
      const some = pack().filter((x) => lowValue(x) <= 5);
      const hand = shuffled(some, rng).slice(0, 9);
      const all: string[] = [];
      for (let bits = 0; bits < 2 ** hand.length; bits++) {
        const group = groupOf(hand.filter((_, k) => bits & (1 << k)));
        if (group) all.push(group.cards.join(" "));
      }
      expect(groupsIn(hand).map((g) => g.cards.join(" ")).sort()).toEqual(all.sort());
      found += all.length;
    }
    expect(found).toBeGreaterThan(300);
  });

  it("offers whole groups rather than every part of them", () => {
    const whole = wholeGroups(groupsIn(c("5H 6H 7H 8H 2S 2D 2C KS"))).map((g) => g.cards.join(" "));
    expect(whole).toEqual(["5H 6H 7H 8H", "2S 2C 2D"]);
  });

  it("splits cards between a set and a run in the way that leaves least", () => {
    const plan = bestPlan(c("5H 6H 7H 8H 8S 8D"), []);
    expect(plan.groups.map((g) => g.cards.join(" ")).sort()).toEqual(["5H 6H 7H", "8S 8H 8D"]);
    expect(plan.left).toEqual([]);
    expect(plan.cost).toBe(0);
  });

  it("adds cards one after the other when one makes room for the next", () => {
    const plan = bestPlan(c("9H 8H TH 2C"), [onTable("m1", "5H 6H 7H")]);
    // Three in a row could be laid down as a run just as well: all that matters is that they go.
    expect(plan.left).toEqual(["2C"]);
    const chain = bestPlan(c("9H 8H 2C"), [onTable("m1", "5H 6H 7H")]);
    expect(chain.adds).toEqual([
      { card: "8H", meld: "m1" },
      { card: "9H", meld: "m1" },
    ]);
  });

  it("prefers a run to a set, so that the next card fits as well", () => {
    const plan = bestPlan(c("7H 6H KS"), [onTable("m1", "7S 7D 7C"), onTable("m2", "8H 9H TH")]);
    expect(plan.adds.map((a) => a.card)).toEqual(["7H", "6H"]);
    expect(plan.cost).toBe(0);
  });

  it("knows that a card just taken can't be the one that is thrown", () => {
    expect(bestPlan(c("7S 7H 7D KC"), [], "KC").cost).toBe(10);
    expect(bestPlan(c("7S 7H 7D KC"), [], null).cost).toBe(0);
  });
});

describe("the deal", () => {
  it.each([
    [2, 10],
    [3, 7],
    [4, 7],
    [5, 6],
    [6, 6],
  ])("with %i players everybody gets %i", (people, each) => {
    const s = stateOf(new TestTable(meta, rules, { people, bots: 0 }));
    for (const id of s.order) expect(s.hands[id]).toHaveLength(each);
    expect(s.pile).toHaveLength(1);
    expect(s.stock).toHaveLength(52 - people * each - 1);
  });

  it("starts to the left of the dealer, and the deal moves on", () => {
    const t = new TestTable(meta, rules, { people: 3, bots: 0, gameNo: 2 });
    expect(stateOf(t)).toMatchObject({ phase: "deal", dealer: "p2", turn: "p3" });
    expect(rules.waiting(stateOf(t))).toEqual([]);
    t.pass();
    expect(stateOf(t).phase).toBe("draw");
    expect(rules.waiting(stateOf(t))).toEqual(["p3"]);
    Object.assign(stateOf(t), { phase: "count", summary: { how: "out", winners: ["p1"], double: false, rows: [], last: false } });
    t.skip();
    expect(stateOf(t)).toMatchObject({ phase: "deal", hand: 2, dealer: "p3", turn: "p1" });
  });
});

describe("a turn", () => {
  const hands = { p1: c("7S 7H 7D 2S KH 9C 4D"), p2: c("8H 3S 5D QC"), p3: c("TD 6S 5C") };

  it("begins with one card, from the stock or the discards", () => {
    const t = at({ hands });
    expect(refused(t, "p1", { type: "discard", card: "2S" })).toBe("Draw a card first.");
    expect(refused(t, "p1", { type: "meld", cards: c("7S 7H 7D") })).toBe("Draw a card first.");
    expect(refused(t, "p2", { type: "draw", from: "stock" })).toContain("turn");
    t.move("p1", { type: "draw", from: "stock" });
    expect(stateOf(t).hands.p1).toContain("8C");
    expect(stateOf(t).stock).toEqual(c("2C 3C 4C 6C"));
    expect(refused(t, "p1", { type: "draw", from: "pile" })).toContain("already");
    t.move("p1", { type: "discard", card: "KH" });
    expect(stateOf(t)).toMatchObject({ phase: "draw", turn: "p2", pile: c("JD KD KH") });
    t.move("p2", { type: "draw", from: "pile" });
    expect(stateOf(t).hands.p2).toContain("KH");
    expect(newsOf(t).at(-1)).toBe("{p2} takes the king of hearts.");
  });

  it("lets you lay down as much as you like, then throw one", () => {
    const t = at({ hands: { ...hands, p1: c("7S 7H 7D 2S 3S 4S KH 9C") } });
    t.move("p1", { type: "draw", from: "stock" });
    t.move("p1", { type: "meld", cards: c("7D 7S 7H") });
    t.move("p1", { type: "meld", cards: c("4S 2S 3S") });
    expect(stateOf(t).melds).toEqual([meld("m1.1", "p1", "7S 7H 7D"), meld("m1.2", "p1", "2S 3S 4S")]);
    expect(newsOf(t).slice(-2)).toEqual(["{p1} lays down three sevens.", "{p1} lays down spades from two to four."]);
    t.move("p1", { type: "discard", card: "KH" });
    expect(sorted(stateOf(t).hands.p1)).toEqual(c("8C 9C"));
    expect(stateOf(t).turn).toBe("p2");
  });

  it("lets anybody add to anything on the table, without having laid anything themselves", () => {
    const t = at({ hands: { ...hands, p1: c("8H 9H 7C 2D KS") }, melds: [meld("m1.1", "p2", "5H 6H 7H"), meld("m1.2", "p3", "7S 7D 7C")] });
    t.move("p1", { type: "draw", from: "stock" });
    expect(refused(t, "p1", { type: "add", card: "9H", meld: "m1.1" })).toBe("Only the four or the eight of hearts fits there.");
    t.move("p1", { type: "add", card: "8H", meld: "m1.1" });
    t.move("p1", { type: "add", card: "9H", meld: "m1.1" });
    expect(stateOf(t).melds[0]).toEqual(meld("m1.1", "p2", "5H 6H 7H 8H 9H"));
    expect(newsOf(t).at(-1)).toBe("{p1} adds the nine of hearts to {p2}'s run.");
    expect(refused(t, "p1", { type: "add", card: "2D", meld: "m1.2" })).toBe("Only the seven of hearts fits there.");
    expect(refused(t, "p1", { type: "add", card: "2D", meld: "m9.9" })).toContain("on the table");
  });

  it("says when nothing more fits", () => {
    const t = at({ hands, melds: [meld("m1.1", "p2", "6S 6H 6D 6C")] });
    t.move("p1", { type: "draw", from: "stock" });
    expect(refused(t, "p1", { type: "add", card: "2S", meld: "m1.1" })).toContain("complete");
  });

  it("doesn't let a card from the discards go straight back", () => {
    const t = at({ hands });
    t.move("p1", { type: "draw", from: "pile" });
    expect(refused(t, "p1", { type: "discard", card: "KD" })).toContain("just took that card");
    t.move("p1", { type: "discard", card: "KH" });
    // Next time round it is a card like any other.
    for (const p of ["p2", "p3"]) {
      t.move(p, { type: "draw", from: "stock" });
      t.move(p, { type: "discard", card: stateOf(t).drawn!.card });
    }
    t.move("p1", { type: "draw", from: "stock" });
    t.move("p1", { type: "discard", card: "KD" });
    expect(stateOf(t).pile.at(-1)).toBe("KD");
  });

  it("lets a card off the stock go straight away again", () => {
    const t = at({ hands });
    t.move("p1", { type: "draw", from: "stock" });
    t.move("p1", { type: "discard", card: "8C" });
    expect(stateOf(t).pile.at(-1)).toBe("8C");
  });

  it("ends without a discard when all that is left is the card that can't go back", () => {
    const t = at({ hands: { ...hands, p1: c("7S 7H 7D") } });
    t.move("p1", { type: "draw", from: "pile" });
    t.move("p1", { type: "meld", cards: c("7S 7H 7D") });
    expect(stateOf(t)).toMatchObject({ phase: "draw", turn: "p2", pile: ["JD"] });
    expect(stateOf(t).hands.p1).toEqual(["KD"]);
    expect(newsOf(t).at(-1)).toContain("keeps the king of diamonds");
  });

  it("goes on if that card still fits on the table", () => {
    const t = at({ hands: { ...hands, p1: c("7S 7H 7D") }, melds: [meld("m1.1", "p2", "TD JD QD")] });
    t.move("p1", { type: "draw", from: "pile" });
    t.move("p1", { type: "meld", cards: c("7S 7H 7D") });
    expect(viewOf(t, "p1").mine).toMatchObject({ doing: "lay", discards: [], canGoOut: true, adds: [{ card: "KD", meld: "m1.1" }] });
    t.move("p1", { type: "add", card: "KD", meld: "m1.1" });
    expect(stateOf(t)).toMatchObject({ phase: "stop", turn: "p1" });
  });

  it("turns away cards you don't have, cards named twice and groups that aren't", () => {
    const t = at({ hands });
    t.move("p1", { type: "draw", from: "stock" });
    expect(refused(t, "p1", { type: "discard", card: "8H" })).toContain("your own hand");
    expect(refused(t, "p1", { type: "discard", card: "zz" })).toContain("your own hand");
    expect(refused(t, "p1", { type: "meld", cards: c("7S 7S 7H") })).toContain("your own hand");
    expect(refused(t, "p1", { type: "meld", cards: [] })).toContain("at least three");
    expect(refused(t, "p1", { type: "meld", cards: c("7S 7H 2S") })).toContain("same rank");
  });

  it("has nothing to take when the discards are empty", () => {
    const t = at({ hands, pile: [] });
    expect(refused(t, "p1", { type: "draw", from: "pile" })).toBe("There is nothing to take there. Draw from the stock.");
  });

  it("mentions somebody who gets down to one card, but not again every turn after that", () => {
    const t = at({ hands: { ...hands, p1: c("2S KH") }, stock: c("3C 9C 3H 4H 7S"), melds: [meld("m1.1", "p2", "4S 5S 6S")] });
    t.move("p1", { type: "draw", from: "stock" });
    t.move("p1", { type: "add", card: "7S", meld: "m1.1" });
    t.move("p1", { type: "discard", card: "KH" });
    expect(newsOf(t).at(-1)).toBe("{p1} throws the king of hearts and has one card left.");
    for (const p of ["p2", "p3"]) {
      t.move(p, { type: "draw", from: "stock" });
      t.move(p, { type: "discard", card: stateOf(t).drawn!.card });
    }
    t.move("p1", { type: "draw", from: "stock" });
    t.move("p1", { type: "discard", card: "9C" });
    expect(newsOf(t).at(-1)).toBe("{p1} throws the nine of clubs.");
  });

  it("tells somebody who picks two groups at once to take them one by one", () => {
    const t = at({ hands: { ...hands, p1: c("7S 7H 7D 2S 3S 4S KH") } });
    t.move("p1", { type: "draw", from: "stock" });
    expect(refused(t, "p1", { type: "meld", cards: c("7S 7H 7D 2S 3S 4S") })).toContain("one at a time");
    expect(refused(t, "p1", { type: "meld", cards: c("7S 7H 7D 2S 3S KH") })).toContain("same rank");
  });
});

describe("going out", () => {
  // p2 holds 10 + 5 + 1 = 16 and p3 holds 10 + 9 = 19: together 35.
  const others = { p2: c("KS 5D AH"), p3: c("QC 9C") };
  const reckon = (t: TestTable) => {
    expect(stateOf(t).phase).toBe("stop");
    expect(viewOf(t, null).summary).toBeNull();
    t.pass();
    expect(stateOf(t).phase).toBe("count");
    return viewOf(t, null).summary!;
  };

  it("happens on the last discard, and takes what the others hold", () => {
    const t = at({ hands: { ...others, p1: c("7S") }, melds: [meld("m1.1", "p1", "4S 5S 6S")], down: ["p1"] });
    t.move("p1", { type: "draw", from: "stock" });
    t.move("p1", { type: "add", card: "7S", meld: "m1.1" });
    t.move("p1", { type: "discard", card: "8C" });
    expect(newsOf(t).at(-1)).toBe("{p1} throws the eight of clubs and goes out.");
    const summary = reckon(t);
    expect(summary).toMatchObject({ how: "out", winners: ["p1"], double: false, last: false });
    expect(summary.rows).toEqual([
      { id: "p1", cards: [], points: 0, gives: 0, won: 35, score: 35 },
      { id: "p2", cards: c("AH 5D KS"), points: 16, gives: 16, won: 0, score: 0 },
      { id: "p3", cards: c("9C QC"), points: 19, gives: 19, won: 0, score: 0 },
    ]);
  });

  it("happens on the last card laid, with nothing left to throw", () => {
    const t = at({ hands: { ...others, p1: c("6C 7C") }, down: ["p1"] });
    t.move("p1", { type: "draw", from: "stock" });
    t.move("p1", { type: "meld", cards: c("6C 7C 8C") });
    expect(newsOf(t).at(-1)).toBe("{p1} lays down clubs from six to eight and goes out.");
    expect(reckon(t).rows[0].won).toBe(35);
  });

  it("happens on the last card added", () => {
    const t = at({ hands: { ...others, p1: [] }, stock: c("7S"), melds: [meld("m1.1", "p2", "4S 5S 6S")], down: ["p1", "p2"] });
    t.move("p1", { type: "draw", from: "stock" });
    t.move("p1", { type: "add", card: "7S", meld: "m1.1" });
    expect(newsOf(t).at(-1)).toBe("{p1} adds the seven of spades to {p2}'s run and goes out.");
    expect(reckon(t).how).toBe("out");
  });

  it("counts double in one go, however many groups that takes", () => {
    const t = at({ hands: { ...others, p1: c("7S 7H 7D 2S 3S 4S KH") } });
    t.move("p1", { type: "draw", from: "stock" });
    t.move("p1", { type: "meld", cards: c("7S 7H 7D") });
    t.move("p1", { type: "meld", cards: c("2S 3S 4S") });
    // Only the king of hearts and the eight of clubs are left, so this isn't the turn.
    t.move("p1", { type: "discard", card: "KH" });
    expect(stateOf(t).down).toEqual(["p1"]);

    const now = at({ hands: { ...others, p1: c("7S 7H 7D 2S 3S 4S") } });
    now.move("p1", { type: "draw", from: "stock" });
    now.move("p1", { type: "meld", cards: c("7S 7H 7D") });
    now.move("p1", { type: "meld", cards: c("2S 3S 4S") });
    now.move("p1", { type: "discard", card: "8C" });
    const summary = reckon(now);
    expect(summary.double).toBe(true);
    expect(summary.rows[0].won).toBe(70);
    expect(summary.rows.map((x) => x.gives)).toEqual([0, 32, 38]);
    expect(newsOf(now).at(-1)).toBe("All in one go, so it counts double: {p1} takes 70 points.");
  });

  it("doesn't count double after so much as one card added in an earlier turn", () => {
    const t = at({ hands: { p1: c("7S 2D 3D"), p2: others.p2, p3: others.p3 }, stock: c("3S TS TC 4D"), melds: [meld("m1.1", "p2", "4S 5S 6S")], down: ["p2"] });
    t.move("p1", { type: "draw", from: "pile" });
    t.move("p1", { type: "add", card: "7S", meld: "m1.1" });
    t.move("p1", { type: "discard", card: "3D" });
    t.move("p2", { type: "draw", from: "pile" });
    t.move("p2", { type: "discard", card: "KS" });
    t.move("p3", { type: "draw", from: "stock" });
    t.move("p3", { type: "discard", card: "4D" });
    stateOf(t).hands.p1 = c("4S");
    t.move("p1", { type: "draw", from: "stock" });
    stateOf(t).hands.p1 = c("TC");
    t.move("p1", { type: "discard", card: "TC" });
    expect(reckon(t)).toMatchObject({ winners: ["p1"], double: false });
  });
});

describe("the stock", () => {
  const hands = { p1: c("2S 3D"), p2: c("KS"), p3: c("9H 4C") };

  it("is made from the discards the first time it runs out, and the top one stays", () => {
    const t = at({ hands, stock: c("QH"), pile: c("5C 6C 7C JD KD") });
    t.move("p1", { type: "draw", from: "stock" });
    t.move("p1", { type: "discard", card: "QH" });
    const s = stateOf(t);
    expect(s).toMatchObject({ phase: "draw", turn: "p2", remade: true, pile: ["QH"] });
    expect(sorted(s.stock)).toEqual(sorted(c("5C 6C 7C JD KD")));
    expect(newsOf(t).at(-1)).toContain("one last stock");
    expect(viewOf(t, null).lastStock).toBe(true);
  });

  it("ends the hand the second time, and the lowest hand takes the difference", () => {
    const t = at({ hands, stock: c("QH"), remade: true });
    t.move("p1", { type: "draw", from: "stock" });
    t.move("p1", { type: "discard", card: "QH" });
    expect(stateOf(t).phase).toBe("stop");
    t.pass();
    // 5 against 10 and 13: five from one and eight from the other. Nobody went out, so it never doubles.
    expect(stateOf(t).summary).toMatchObject({ how: "stock", winners: ["p1"], double: false });
    expect(stateOf(t).summary!.rows.map((x) => x.gives)).toEqual([0, 5, 8]);
    expect(stateOf(t).scores).toEqual({ p1: 13, p2: 0, p3: 0 });
    expect(newsOf(t).at(-1)).toBe("{p1} has the lowest hand and takes the difference, 13 points.");
  });

  it("splits the difference between equal hands, and forgets a point that can't be split", () => {
    const t = at({ hands: { p1: c("2S 3D"), p2: c("5S"), p3: c("9H 5C") }, stock: c("QH"), remade: true });
    t.move("p1", { type: "draw", from: "stock" });
    t.move("p1", { type: "discard", card: "QH" });
    t.pass();
    expect(stateOf(t).summary!.winners).toEqual(["p1", "p2"]);
    expect(stateOf(t).scores).toEqual({ p1: 4, p2: 4, p3: 0 });
    expect(newsOf(t).at(-1)).toBe("{p1} and {p2} have the lowest hands and take 4 points each.");
    expect(viewOf(t, null).prompt).toBe("The lowest hands share the points");
  });

  it("has a line for hands that are all the same, however many there are", () => {
    const t = at({ hands: { p1: c("2S 3D"), p2: c("5S"), p3: c("5C") }, stock: c("QH"), remade: true });
    t.move("p1", { type: "draw", from: "stock" });
    t.move("p1", { type: "discard", card: "QH" });
    t.pass();
    expect(stateOf(t).scores).toEqual({ p1: 0, p2: 0, p3: 0 });
    expect(newsOf(t).at(-1)).toBe("{p1}, {p2} and {p3} have the lowest hands but there is nothing to share out.");
  });

  it("ends the hand at once if there is nothing to make a new one from", () => {
    const t = at({ hands, stock: c("QH"), pile: [] });
    t.move("p1", { type: "draw", from: "stock" });
    t.move("p1", { type: "discard", card: "QH" });
    expect(stateOf(t)).toMatchObject({ phase: "stop", remade: false });
  });

  it("still lets somebody go out with the very last card", () => {
    const t = at({ hands: { ...hands, p1: c("QS QD") }, stock: c("QH"), remade: true });
    t.move("p1", { type: "draw", from: "stock" });
    t.move("p1", { type: "meld", cards: c("QS QD QH") });
    t.pass();
    expect(stateOf(t).summary).toMatchObject({ how: "out", winners: ["p1"], double: true });
  });
});

describe("the match", () => {
  const nearlyOut = { hands: { p1: c("2S"), p2: c("KS QS"), p3: c("9H") }, melds: [meld("m1.1", "p2", "3S 4S 5S")], down: ["p1", "p2"] };
  const goOut = (t: TestTable) => {
    t.move("p1", { type: "draw", from: "stock" });
    t.move("p1", { type: "add", card: "2S", meld: "m1.1" });
    t.move("p1", { type: "discard", card: "8C" });
    t.pass();
  };

  it("goes on until somebody has 100, and the last reckoning is still shown", () => {
    const t = at({ ...nearlyOut, scores: { p1: 70, p2: 90, p3: 0 } });
    goOut(t);
    expect(stateOf(t).scores.p1).toBe(99);
    expect(stateOf(t).summary!.last).toBe(false);
    t.pass();
    expect(stateOf(t)).toMatchObject({ phase: "deal", hand: 2, melds: [], down: [], remade: false, summary: null });

    const last = at({ ...nearlyOut, scores: { p1: 71, p2: 90, p3: 0 } });
    goOut(last);
    expect(stateOf(last).summary!.last).toBe(true);
    expect(last.over).toBe(false);
    last.pass();
    expect(last.over).toBe(true);
    expect(last.table.results).toEqual({
      headline: "Ana wins with 100 points",
      places: [
        { id: "p1", score: 100, place: 1 },
        { id: "p2", score: 90, place: 2 },
        { id: "p3", score: 0, place: 3 },
      ],
    });
  });

  it("can be to 200, or a single hand", () => {
    const long = at({ ...nearlyOut, scores: { p1: 100, p2: 90, p3: 0 } }, { options: { target: 200 } });
    goOut(long);
    expect(stateOf(long).summary!.last).toBe(false);
    expect(viewOf(long, null).target).toBe(200);
    const short = at(nearlyOut, { options: { target: 1 } });
    expect(viewOf(short, null).target).toBeNull();
    goOut(short);
    expect(stateOf(short).summary!.last).toBe(true);
  });
});

describe("the clock", () => {
  const hands = { p1: c("7S 7H 7D 2S KH 9C 4D"), p2: c("8H 3S 5D QC"), p3: c("TD 6S 5C") };

  it("isn't there unless the host wants one", () => {
    expect(at({ hands }).view("p1").clock).toBeNull();
    const t = at({ hands }, { options: { clock: 25 } });
    expect(t.view("p1").clock?.total).toBe(25_000);
    t.now += 20_000;
    t.move("p1", { type: "draw", from: "stock" });
    expect(t.view("p1").clock!.deadline - t.now).toBe(25_000);
  });

  it("plays the whole of a late turn, whichever half it runs out in", () => {
    for (const drawn of [false, true]) {
      const t = at({ hands }, { options: { clock: 25 } });
      if (drawn) t.move("p1", { type: "draw", from: "stock" });
      wait(t);
      expect(stateOf(t)).toMatchObject({ phase: "draw", turn: "p2" });
      expect(stateOf(t).melds).toEqual([meld("m1.1", "p1", "7S 7H 7D")]);
      expect(stateOf(t).hands.p1).toHaveLength(4);
      expect(t.view("p2").clock).not.toBeNull();
    }
  });

  it("does the same when the host presses Skip", () => {
    const t = at({ hands });
    t.skip();
    expect(stateOf(t).turn).toBe("p2");
  });

  it("turns the page when the host presses Skip between turns", () => {
    const t = at({ hands: { ...hands, p1: c("7S 7H 7D") } });
    const phases = [stateOf(t).phase];
    while (stateOf(t).hand === 1) {
      t.skip();
      phases.push(stateOf(t).phase);
    }
    t.skip();
    phases.push(stateOf(t).phase);
    expect(phases).toEqual(["draw", "stop", "count", "deal", "draw"]);
  });
});

describe("what the screens are told", () => {
  const hands = { p1: c("8D 5H AS 6H 7H 8H 8S KC"), p2: c("8C 3S 5D QC"), p3: c("TD 6S 5C") };

  it("gives the TV the table and nobody's cards", () => {
    const t = at({ hands, melds: [meld("m1.1", "p2", "JS JD JC")], down: ["p2"], pile: c("2D 9H"), stock: c("4C 3C") });
    const tv = viewOf(t, null);
    expect(tv.mine).toBeUndefined();
    expect(tv).toMatchObject({ phase: "draw", turn: "p1", next: "p2", stock: 2, lastStock: false, pile: { top: "9H", count: 2 }, prompt: "It's {p1}'s turn to draw a card" });
    expect(tv.seats).toEqual([
      { id: "p1", cards: 8, score: 0, down: false },
      { id: "p2", cards: 4, score: 0, down: true },
      { id: "p3", cards: 3, score: 0, down: false },
    ]);
    expect(tv.melds).toEqual([{ ...meld("m1.1", "p2", "JS JD JC"), name: "three jacks", fits: ["JH"] }]);
  });

  it("sorts a hand by suit from the ace up, and by rank", () => {
    const { mine } = viewOf(at({ hands }), "p1");
    expect(mine!.hand).toEqual(c("AS 8S 5H 6H 7H 8H KC 8D"));
    expect(mine!.byRank).toEqual(c("AS 5H 6H 7H 8S 8H 8D KC"));
    expect(mine!.points).toBe(1 + 5 + 6 + 7 + 8 + 8 + 8 + 10);
  });

  it("offers what can be laid down, the best way first", () => {
    const { melds } = viewOf(at({ hands }), "p1").mine!;
    const buttons = melds.filter((m) => m.button).map((m) => m.cards.join(" "));
    // The best split comes first, then the long run that would spoil the set.
    expect(sorted(buttons.slice(0, 2))).toEqual(["5H 6H 7H", "8S 8H 8D"]);
    expect(buttons.slice(2)).toEqual(["5H 6H 7H 8H"]);
    // Everything else that would be allowed is there too, so that a pick of cards can be checked against it.
    expect(sorted(melds.map((m) => m.cards.join(" ")))).toEqual(sorted(groupsIn(hands.p1).map((g) => g.cards.join(" "))));
  });

  it("offers what can be added, and where, with a button unless the card is wanted at home", () => {
    const t = at({ hands, melds: [meld("m1.1", "p2", "9H TH JH"), meld("m1.2", "p1", "2S 3S 4S")] });
    expect(viewOf(t, "p1").mine!.adds).toEqual([
      { card: "AS", meld: "m1.2", name: "ace of spades on your run", button: true },
      // Allowed, but the eight is worth more with the other two.
      { card: "8H", meld: "m1.1", name: "eight of hearts on {p2}'s run", button: false },
    ]);
  });

  it("offers the best place first when a card goes on two things", () => {
    const t = at({ hands: { ...hands, p1: c("6H 7H KC") }, melds: [meld("m1.1", "p2", "7S 7D 7C"), meld("m1.2", "p3", "8H 9H TH")] });
    // On the run the seven makes room for the six.
    expect(viewOf(t, "p1").mine!.adds.map((a) => a.meld)).toEqual(["m1.2", "m1.1"]);
  });

  it("only asks for what can be done", () => {
    const t = at({ hands: { ...hands, p1: c("2S 9D KC") }, pile: [], stock: c("4C 5C QC JH") });
    expect(viewOf(t, "p1").mine!.prompt).toBe("Draw a card from the stock.");
    expect(viewOf(t, null).prompt).toBe("It's {p1}'s turn to draw a card");
    t.move("p1", { type: "draw", from: "stock" });
    expect(viewOf(t, "p1").mine!.prompt).toBe("Throw one card away.");
    // The table isn't told that there is nothing to lay down.
    expect(viewOf(t, null).prompt).toBe("{p1} may lay cards down, then throws one away");
    t.move("p1", { type: "discard", card: "KC" });
    expect(viewOf(t, "p2").mine!.prompt).toBe("Draw a card: from the stock, or the top discard.");
  });

  it("tells everybody how the hand ended for them", () => {
    const t = at({ hands: { ...hands, p1: c("7S 7H") }, stock: c("4C 7D") });
    t.move("p1", { type: "draw", from: "stock" });
    t.move("p1", { type: "meld", cards: c("7S 7H 7D") });
    expect(viewOf(t, null).prompt).toBe("{p1} goes out");
    expect(viewOf(t, "p1").mine!.prompt).toBe("You went out.");
    expect(viewOf(t, "p2").mine!.prompt).toBe("The hand is over.");
    t.pass();
    expect(viewOf(t, "p1").mine!.prompt).toBe("You take 94 points.");
  });

  it("shows the running points under each name", () => {
    const t = at({ hands, scores: { p1: 12, p2: 0, p3: 40 } });
    expect(t.view(null).seats.map((x) => x.score)).toEqual([12, 0, 40]);
  });

  it("says when the top discard is of use, to whoever may take it and nobody else", () => {
    const t = at({ hands: { ...hands, p1: c("5H 6H 7H 8H 2S KC") }, pile: c("9H") });
    expect(viewOf(t, "p1").mine!.pileHelps).toBe("The nine of hearts gives you hearts from five to nine.");
    expect(viewOf(t, "p2").mine!.pileHelps).toBeNull();
    expect(viewOf(at({ hands, pile: c("2D") }), "p1").mine!.pileHelps).toBeNull();
    // With three eights as well, the nine would only end up loose: the run is better off stopping at the seven.
    expect(viewOf(at({ hands, pile: c("9H") }), "p1").mine!.pileHelps).toBeNull();
    const fits = at({ hands: { ...hands, p1: c("KS 2D 3H") }, pile: c("9H"), melds: [meld("m1.1", "p1", "6H 7H 8H")] });
    expect(viewOf(fits, "p1").mine!.pileHelps).toBe("The nine of hearts fits on your run.");
  });

  it("marks the card that can't be thrown and says why", () => {
    const t = at({ hands });
    expect(viewOf(t, "p1").mine).toMatchObject({ doing: "draw", discards: [], locked: null, lockedWhy: null });
    t.move("p1", { type: "draw", from: "pile" });
    const mine = viewOf(t, "p1").mine!;
    expect(mine).toMatchObject({ doing: "lay", drawn: "KD", locked: "KD" });
    expect(mine.lockedWhy).toContain("straight back");
    expect(sorted(mine.discards)).toEqual(sorted(hands.p1));
    // Once it lies on the table there is nothing left to warn about.
    const used = at({ hands, pile: c("5D 7D"), stock: c("2C") });
    stateOf(used).hands.p1 = c("7S 7H 2D 9C");
    used.move("p1", { type: "draw", from: "pile" });
    used.move("p1", { type: "meld", cards: c("7S 7H 7D") });
    expect(viewOf(used, "p1").mine).toMatchObject({ locked: null, lockedWhy: null, discards: c("9C 2D") });
    expect(viewOf(t, "p2").mine).toMatchObject({ doing: "wait", discards: [], prompt: "{p1} is playing. You're next." });
    expect(viewOf(t, "p3").mine!.prompt).toBe("{p1} is playing.");
  });

  it("says when a hand can go out, and whether that counts double", () => {
    const ready = { ...hands, p1: c("5H 6H 7H 8H 8S 8D") };
    const t = at({ hands: ready });
    expect(viewOf(t, "p1").mine!.canGoOut).toBe(false);
    t.move("p1", { type: "draw", from: "stock" });
    expect(viewOf(t, "p1").mine).toMatchObject({ canGoOut: true, double: true, prompt: "You can go out now, and it counts double." });
    t.move("p1", { type: "meld", cards: c("5H 6H 7H 8H") });
    expect(viewOf(t, "p1").mine).toMatchObject({ canGoOut: true, double: true });
    const before = at({ hands: ready, down: ["p1"] });
    before.move("p1", { type: "draw", from: "stock" });
    expect(viewOf(before, "p1").mine).toMatchObject({ canGoOut: true, double: false, prompt: "You can go out now." });
  });

  it("shows a drawn card to its owner only", () => {
    const t = at({ hands });
    t.move("p1", { type: "draw", from: "stock" });
    expect(viewOf(t, "p1").mine!.drawn).toBe("8C");
    for (const other of [null, "p2", "p3"]) {
      const v = viewOf(t, other);
      expect(v.last).toEqual({ type: "draw", who: "p1", from: "stock" });
      expect(v.news.at(-1)!.text).toBe("{p1} draws a card.");
    }
  });
});

describe("the computer", () => {
  const choose = (position: Partial<State>) => {
    const t = at(position);
    const s = stateOf(t);
    return bot(view(s, s.turn), s.turn);
  };
  const p2 = c("8C 3S 5D QC");
  const p3 = c("TD 6S 5C");

  it("takes a discard only when it completes something", () => {
    expect(choose({ hands: { p1: c("5H 6H KS KC"), p2, p3 }, pile: c("7H") })).toEqual({ type: "draw", from: "pile" });
    expect(choose({ hands: { p1: c("5H 6H KS KC"), p2, p3 }, pile: c("9H") })).toEqual({ type: "draw", from: "stock" });
    // It would make a set, but only by breaking up a run that is worth more.
    expect(choose({ hands: { p1: c("7H 8H 9H 7S"), p2, p3 }, pile: c("7D") })).toEqual({ type: "draw", from: "stock" });
  });

  it("lays down, then adds, then throws the dearest card that is no use", () => {
    const melds = [meld("m1.1", "p2", "9S TS JS")];
    const lay = { phase: "lay" as const, drawn: null, melds };
    expect(choose({ ...lay, hands: { p1: c("4H 4S 4D QS KD KC 9D"), p2, p3 } })).toMatchObject({ type: "meld" });
    expect(choose({ ...lay, hands: { p1: c("QS KD KC 9D"), p2, p3 } })).toEqual({ type: "add", card: "QS", meld: "m1.1" });
    // Two kings may still become three, so the lonely nine goes first.
    expect(choose({ ...lay, hands: { p1: c("KD KC 9D 2H"), p2, p3 } })).toEqual({ type: "discard", card: "9D" });
  });

  it("lets go of dear cards once somebody is nearly out", () => {
    const lay = { phase: "lay" as const, drawn: null };
    expect(choose({ ...lay, hands: { p1: c("KD KC 5D 2H"), p2, p3: c("5C") } })).toMatchObject({ type: "discard", card: expect.stringMatching(/^K/) });
  });

  it("has nothing to say when it isn't its turn", () => {
    const t = at({ hands: { p1: c("5H"), p2, p3 } });
    expect(bot(view(stateOf(t), "p2"), "p2")).toBeNull();
    expect(bot(view(stateOf(t), null), "p2")).toBeNull();
  });
});

/* ------------------------------------------------------------------ */
/* Whole games                                                         */
/* ------------------------------------------------------------------ */

const FULL = sorted(pack()).join();

/** Every card is in exactly one place, and everything on the table is what it says it is. */
function checkPack(s: State): void {
  const all = [...s.stock, ...s.pile, ...Object.values(s.hands).flat(), ...s.melds.flatMap((m) => m.cards)];
  if (sorted(all).join() !== FULL) expect(sorted(all).join()).toBe(FULL);
  for (const m of s.melds) if (groupOf(m.cards)?.cards.join() !== m.cards.join()) expect(m).toBe("a set or a run, in order");
}

/** Gives every card that `me` can't see a new place, among the places that `me` can't see. */
function mixHidden(s: State, me: string | null, seed: number): State {
  const out = structuredClone(s);
  const buried = s.pile.slice(0, -1);
  const others = s.order.filter((id) => id !== me);
  const cards = shuffled([...s.stock, ...buried, ...others.flatMap((id) => s.hands[id])], seededRng(seed));
  out.stock = cards.splice(0, s.stock.length);
  out.pile = [...cards.splice(0, buried.length), ...s.pile.slice(-1)];
  for (const id of others) out.hands[id] = cards.splice(0, s.hands[id].length);
  return out;
}

describe("whole games", { timeout: 60_000 }, () => {
  it("never loses a card, and every hand ends", () => {
    let hands = 0;
    let stockEnds = 0;
    let longest = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const people = 2 + (seed % 5);
      const t = new TestTable(meta, rules, { people, bots: 0, seed, gameNo: seed, options: { target: seed % 25 ? 1 : 100 } });
      let turns = 0;
      for (let i = 0; i < 6000 && !t.over; i++) {
        const before = stateOf(t);
        if (before.phase === "draw") turns++;
        if (t.answer() === 0) t.pass();
        const s = stateOf(t);
        checkPack(s);
        if (s.phase === "count" && before.phase !== "count") {
          hands++;
          if (s.summary!.how === "stock") stockEnds++;
          longest = Math.max(longest, turns);
          turns = 0;
        }
      }
      expect(t.over).toBe(true);
    }
    expect(hands).toBeGreaterThan(200);
    expect(stockEnds).toBeGreaterThan(5);
    // Two stocks of 31 cards at most, and a few turns that took a discard instead.
    expect(longest).toBeLessThan(90);
  });

  /** Somebody who taps anything at all, as long as the screen lets them. */
  function anything(v: View, rng: Rng): Move {
    const { doing, melds, adds, discards } = v.mine!;
    if (doing === "draw") return { type: "draw", from: v.pile.top && rng() < 0.5 ? "pile" : "stock" };
    const moves: Move[] = [
      ...melds.map((m): Move => ({ type: "meld", cards: shuffled(m.cards, rng) })),
      ...adds.map(({ card, meld: id }): Move => ({ type: "add", card, meld: id })),
      ...discards.map((card): Move => ({ type: "discard", card })),
    ];
    return pickOne(moves, rng);
  }

  /** One hand in which p1 is played by `first` and everybody else taps anything. */
  function handOf(people: number, seed: number, first: (v: View, rng: Rng) => Move): TestTable {
    const rng = seededRng(seed + 1000);
    const t = new TestTable(meta, rules, { people, bots: 0, seed, gameNo: seed, options: { target: 1 } });
    for (let i = 0; i < 6000 && !t.over; i++) {
      const me = rules.waiting(stateOf(t))[0];
      if (me) t.move(me, (me === "p1" ? first : anything)(viewOf(t, me), rng));
      else t.pass();
      checkPack(stateOf(t));
    }
    expect(t.over).toBe(true);
    return t;
  }

  it("accepts everything that a phone offers", () => {
    for (let seed = 1; seed <= 80; seed++) handOf(2 + (seed % 5), seed, anything);
  });

  it("is won by the computer when the others tap anything", () => {
    let won = 0;
    for (let seed = 1; seed <= 40; seed++) if (stateOf(handOf(4, seed, (v) => bot(v, "p1")!)).summary!.winners.includes("p1")) won++;
    // Ten would be luck.
    expect(won).toBeGreaterThan(34);
  });

  it("never lets a screen tell what is in a hidden place", () => {
    for (let seed = 1; seed <= 25; seed++) {
      const people = 2 + (seed % 5);
      const t = new TestTable(meta, rules, { people, bots: 0, seed, gameNo: seed, options: { target: 1 } });
      for (let i = 0; i < 400 && !t.over; i++) {
        const s = stateOf(t);
        // At the reckoning everybody's cards are turned over.
        if (s.phase !== "count" && s.phase !== "over") {
          for (const me of [null, ...s.order]) {
            const v = view(s, me);
            const mixed = view(mixHidden(s, me, seed * 1000 + i), me);
            if (JSON.stringify(mixed) !== JSON.stringify(v)) expect(mixed).toEqual(v);
            // The commentary is kept in the state rather than made up from it, so it is checked by itself.
            if (me !== s.turn && s.last.type === "draw" && s.last.from === "stock") {
              expect(v.last).not.toHaveProperty("card");
              expect(v.news.at(-1)!.text).not.toContain(cardName(s.drawn!.card));
            }
          }
        }
        if (t.answer() === 0) t.pass();
      }
    }
  });

  it("thinks quickly", () => {
    const rng = seededRng(3);
    const s = stateOf(at({}, { people: 2 }));
    const times: number[] = [];
    for (let i = 0; i < 300; i++) {
      Object.assign(s, { phase: "lay", drawn: null, hands: { p1: shuffled(pack(), rng).slice(0, 11), p2: c("KS") } });
      const from = performance.now();
      bot(view(s, "p1"), "p1");
      times.push(performance.now() - from);
    }
    times.sort((a, b) => a - b);
    expect(times[150]).toBeLessThan(20);
  });
});

describe("on phones alone", () => {
  const bar = metaFor(meta, true);

  it("is a game for two, or for one and a computer player", () => {
    expect(bar.players).toMatchObject({ max: 6, fillTo: 2 });
    expect(meta.players.fillTo).toBe(3);
    const t = new TestTable(bar, rules, { people: 1, pocket: true });
    expect(stateOf(t).order).toHaveLength(2);
    expect(Object.values(stateOf(t).hands).map((h) => h.length)).toEqual([10, 10]);
  });

  it("leaves the reckoning up until everybody has read it, after the last hand as well", () => {
    const t = new TestTable(bar, rules, { people: 3, bots: 0, pocket: true, options: { target: 50 } });
    const read = new Map<number, boolean>();
    for (let i = 0; i < 6000 && !t.over; i++) {
      if (stateOf(t).phase === "count") read.set(stateOf(t).hand, !!t.table.clock?.reading);
      if (!t.answer()) t.pass();
    }
    expect(t.over).toBe(true);
    expect(read.size).toBe(stateOf(t).hand);
    expect([...read.values()].every(Boolean)).toBe(true);
  });
});
