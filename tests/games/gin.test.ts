import { describe, expect, it, vi } from "vitest";
import { pack, shuffled, without, type Card } from "@/cards/cards";
import { pickOne, seededRng, type Rng } from "@/game/rng";
import { HAND_WIDE, layHand, layShown, NUMBER_WIDE, SHOWN_WIDE, widthOf } from "@/games/gin/layout";
import { answer, arrange, deadwoodAfterThrow, deadwoodOf, pointsOf, type Group } from "@/games/gin/melds";
import meta from "@/games/gin/meta";
import rules, { type Move, type State, type View } from "@/games/gin/rules";
import { answerSeconds, OFF_EVERY, verdictAt } from "@/games/gin/timing";
import { added, fitting, groupOf } from "@/games/rummy/melds";
import { isRefusal, type Options, type PlayerId, type Table } from "@/hub/contract";
import { TestTable } from "../hub/harness";

// Whole matches take a while on a busy machine.
vi.setConfig({ testTimeout: 60_000 });

/** Two people without a computer player. p1 deals the first hand, so p2 starts. */
function table(opts: { options?: Options; seed?: number; gameNo?: number } = {}): TestTable {
  return new TestTable(meta, rules, { people: 2, bots: 0, pocket: true, ...opts });
}

const stateOf = (t: TestTable) => t.table.state as State;
const viewOf = (t: TestTable, me: PlayerId | null = null) => t.view(me).view as View;
const mineOf = (t: TestTable, me: PlayerId) => viewOf(t, me).mine!;
const waitingFor = (t: TestTable) => rules.waiting(stateOf(t));
const lastLine = (t: TestTable) => stateOf(t).news.at(-1)!.text;
const seconds = (t: TestTable) => t.table.clock!.total / 1000;
const cards = (text: string) => text.split(" ");
const everyCard = (s: State): Card[] => [...s.stock, ...s.pile, ...Object.values(s.hands).flat()];

/** Two threes of a kind and a run, with 5 loose. */
const GOOD = cards("7S 7H 7D KS KH KC 2C 3C 4C 5D");
/** The same without anything loose, but for the king. */
const POOR = cards("AS 3H 5S 8D 9D TD JD QC 6H 9S");

/** A hand laid out on purpose: p1 is about to take a card. p2 deals. The stock is given from the top down, and the rest goes under it. */
function position(o: { p1: Card[]; p2: Card[]; pile: Card[]; stock?: Card[]; keep?: number } & Partial<Omit<State, "pile" | "stock">>, options: Options = {}): TestTable {
  const t = table({ options });
  const { p1, p2, pile, stock = [], keep, ...rest } = o;
  const others = without(pack(), [...p1, ...p2, ...pile, ...stock]);
  const under = keep === undefined ? others : others.slice(0, keep - stock.length);
  t.table.state = {
    ...stateOf(t),
    phase: "draw",
    dealer: "p2",
    turn: "p1",
    hands: { p1, p2 },
    pile: keep === undefined ? pile : [...others.slice(keep - stock.length), ...pile],
    stock: [...under, ...[...stock].reverse()],
    seen: { p1: [], p2: [] },
    last: { type: "deal" },
    ...rest,
  } satisfies State;
  t.table.clock = null;
  return t;
}

const take = (t: TestTable, from: "stock" | "pile") => t.move(stateOf(t).turn, { type: "draw", from });
const throwIt = (t: TestTable, card: Card, knock = false) => t.move(stateOf(t).turn, { type: "throw", card, knock });

function refusal(t: TestTable, me: PlayerId, move: unknown): string {
  const before = JSON.stringify(t.table.state);
  const res = t.move(me, move, { quiet: true });
  expect(JSON.stringify(t.table.state)).toBe(before);
  return res.ok ? "it was allowed" : res.message;
}

/* ------------------------------------------------------------------ */

describe("arranging a hand", () => {
  const sorted = (hand: string) => {
    const { melds, loose, deadwood } = arrange(cards(hand));
    return [melds.map((g) => g.cards.join(" ")).sort(), loose.join(" "), deadwood];
  };

  it("finds sets and runs, and counts what is loose", () => {
    expect(sorted("7S 7H 7D KS KH KC 2C 3C 4C 5D")).toEqual([["2C 3C 4C", "7S 7H 7D", "KS KH KC"], "5D", 5]);
    expect(sorted("AS 3H 5S 8D 9D TD JD QC 6H 9S")).toEqual([["8D 9D TD JD"], "AS 3H 5S 6H 9S QC", 34]);
    expect(sorted("AS 2S 3S 4S 5S 6S 7S 8S 9S TS")[2]).toBe(0);
    // An ace is a one, and goes with nothing at the top.
    expect(sorted("QS KS AS 2H 4D 6C 8H TH 3C 5H")).toEqual([[], "AS 2H 3C 4D 5H 6C 8H TH QS KS", 59]);
  });

  it("tries every way when a card could go in two", () => {
    // The seven of hearts is worth more in the run of four than with the other sevens, and without the eight it is the other way round.
    expect(sorted("5H 6H 7H 8H 7S 7D KC QD 2S 4C")).toEqual([["5H 6H 7H 8H"], "2S 4C 7S 7D QD KC", 40]);
    expect(sorted("5H 6H 7H 7S 7D KC QD 2S 4C 9H")).toEqual([["7S 7H 7D"], "2S 4C 5H 6H 9H QD KC", 46]);
    expect(sorted("8H 9H TH JH JS JD 2C 2D 4S 6C")).toEqual([["8H 9H TH", "JS JH JD"], "2C 2D 4S 6C", 14]);
    // Four sevens: one of them is wanted elsewhere.
    expect(sorted("7S 7H 7D 7C 8C 9C 2H 2S 2D KD")).toEqual([["2S 2H 2D", "7C 8C 9C", "7S 7H 7D"], "KD", 10]);
  });

  it("agrees with trying all groups the slow way, over thousands of hands", () => {
    const rng = seededRng(4);
    for (let i = 0; i < 2500; i++) {
      // From half a pack, so that there is something to find.
      const hand = shuffled(pack().filter((c) => "A23456".includes(c[0]) || i % 2), rng).slice(0, 10);
      const found = arrange(hand);
      expect([...found.melds.flatMap((g) => g.cards), ...found.loose].sort()).toEqual([...hand].sort());
      for (const g of found.melds) expect(groupOf(g.cards)).toEqual({ kind: g.kind, cards: g.cards });
      expect(found.deadwood).toBe(pointsOf(found.loose));
      expect(deadwoodOf(hand)).toBe(found.deadwood);
      if (i % 10 === 0) expect(found.deadwood, hand.join(" ")).toBe(slowly(hand));
      const eleven = [...hand, pack().find((c) => !hand.includes(c))!];
      expect(deadwoodAfterThrow(eleven)).toBe(Math.min(...eleven.map((c) => deadwoodOf(without(eleven, [c])))));
    }
  });
});

/** A second opinion: takes cards out in threes, fours and fives, and tries everything that is left. */
function slowly(hand: Card[]): number {
  let least = pointsOf(hand);
  for (let mask = 0; mask < 1 << hand.length; mask++) {
    const picked = hand.filter((_, i) => mask & (1 << i));
    if (picked.length < 3 || picked.length > 5 || !groupOf(picked)) continue;
    least = Math.min(least, slowly(without(hand, picked)));
  }
  return least;
}

/** A second opinion on laying off: tries every card on everything it fits, in every order, and arranges what is left. */
function leastAfter(hand: Card[], knocked: readonly Group[]): number {
  let least = deadwoodOf(hand);
  knocked.forEach((g, i) => {
    for (const c of fitting(g)) if (hand.includes(c)) least = Math.min(least, leastAfter(without(hand, [c]), knocked.map((x, j) => (i === j ? added(x, c) : x))));
  });
  return least;
}

describe("answering a knock", () => {
  const groups = (...all: string[]) => all.map((x) => groupOf(cards(x))!) as Group[];

  it("lays loose cards off on sets and on both ends of runs, one after the other", () => {
    const { melds, offs, loose, deadwood } = answer(cards("KD 5H 4H 9H TH 2S 2D 2C 4D QS"), groups("KS KH KC", "6H 7H 8H"));
    expect(melds.map((g) => g.cards.join(" "))).toEqual(["2S 2C 2D"]);
    expect(offs.filter((x) => x.on === 1).map((x) => x.card).sort()).toEqual(["4H", "5H", "9H", "TH"]);
    expect(offs.filter((x) => x.on === 0).map((x) => x.card)).toEqual(["KD"]);
    // Each one fits at the moment it is laid.
    expect(offs.findIndex((x) => x.card === "5H")).toBeLessThan(offs.findIndex((x) => x.card === "4H"));
    expect(loose).toEqual(["4D", "QS"]);
    expect(deadwood).toBe(14);
  });

  it("arranges its own cards anew if more can be laid off that way", () => {
    const hand = cards("5H 6H 7H 8H 7S 7D KC QD 2S 9C");
    expect(arrange(hand).melds.map((g) => g.cards.join(" "))).toEqual(["5H 6H 7H 8H"]);
    // Five and six go on the other one's run, so the seven is free for its own set.
    const { melds, offs, loose, deadwood } = answer(hand, groups("2H 3H 4H"));
    expect(offs.map((x) => x.card)).toEqual(["5H", "6H"]);
    expect(melds.map((g) => g.cards.join(" "))).toEqual(["7S 7H 7D"]);
    expect(loose).toEqual(["2S", "8H", "9C", "QD", "KC"]);
    expect(deadwood).toBe(39);
  });

  it("puts a card on the run and not on the set, if that lets the next one follow", () => {
    const { offs, deadwood } = answer(cards("7C 8C KS KH QD QH 2S 4D 6H 9D"), groups("7S 7H 7D", "4C 5C 6C"));
    expect(offs).toEqual([{ card: "7C", on: 1 }, { card: "8C", on: 1 }]);
    expect(deadwood).toBe(61);
  });

  it("keeps a set together when laying one of its cards off would leave the others loose", () => {
    const { melds, offs, deadwood } = answer(cards("5H 5S 5D KS KH QD 2S 4D 9C 8C"), groups("2H 3H 4H"));
    expect(melds.map((g) => g.cards.join(" "))).toEqual(["5S 5H 5D"]);
    expect([offs, deadwood]).toEqual([[], 53]);
  });

  it("can't be done better, over hundreds of knocks", () => {
    const rng = seededRng(9);
    let laid = 0;
    for (let i = 0; laid < 400; i++) {
      // From half a pack, so that there is something to lay off.
      const all = shuffled(pack().filter((c) => "A234567".includes(c[0])), rng);
      const knocked = arrange(all.slice(0, 10)).melds;
      if (!knocked.length) continue;
      const hand = all.slice(10, 20);
      const best = answer(hand, knocked);
      if (best.offs.length) laid++;
      expect(best.deadwood, `${hand.join(" ")} on ${knocked.map((g) => g.cards.join(" ")).join(", ")}`).toBe(leastAfter(hand, knocked));
      expect(best.deadwood).toBe(pointsOf(best.loose));
      expect([...best.melds.flatMap((g) => g.cards), ...best.loose, ...best.offs.map((x) => x.card)].sort()).toEqual([...hand].sort());
    }
  });

  it("lays nothing off on gin", () => {
    expect(answer(cards("7C 5H 9H TH 2S 2D 2C 4D KD QS"), []).offs).toEqual([]);
  });
});

describe("the first card", () => {
  it("deals ten cards each and offers the turned-up one to the player who doesn't deal", () => {
    const t = table({ seed: 2 });
    const s = stateOf(t);
    expect(Object.values(s.hands).map((h) => h.length)).toEqual([10, 10]);
    expect(viewOf(t)).toMatchObject({ phase: "deal", dealer: "p1", turn: null, stock: 31, drawsLeft: 29, target: 50, knockAt: 10, pile: s.pile });
    expect(refusal(t, "p2", { type: "pass" })).toBe("One moment, the cards are still going round.");
    t.pass();
    expect(viewOf(t)).toMatchObject({ phase: "offer", turn: "p2" });
    expect(mineOf(t, "p2")).toMatchObject({ canTake: true, canPass: true, canDraw: false, throws: [], best: null });
    expect(mineOf(t, "p1")).toMatchObject({ canTake: false, canPass: false, top: null });
    expect(refusal(t, "p1", { type: "pass" })).toBe("It isn't your turn yet.");
    expect(refusal(t, "p2", { type: "draw", from: "stock" })).toBe("First say if you want the turned-up card.");
  });

  it("goes to the dealer if the other one passes, and may be taken by either", () => {
    const t = table({ seed: 2 });
    t.pass();
    t.move("p2", { type: "pass" });
    expect(viewOf(t)).toMatchObject({ phase: "offer", turn: "p1", players: { p2: { passed: true }, p1: { passed: false } } });
    const [card] = stateOf(t).pile;
    t.move("p1", { type: "draw", from: "pile" });
    expect(viewOf(t)).toMatchObject({ phase: "throw", turn: "p1", top: null, pile: [], players: { p1: { cards: 11, holds: [card] } }, last: { type: "draw", who: "p1", from: "pile", card } });
    throwIt(t, stateOf(t).hands.p1.find((c) => c !== card)!);
    // From here on it goes back and forth.
    expect(viewOf(t)).toMatchObject({ phase: "draw", turn: "p2" });
    expect(mineOf(t, "p2")).toMatchObject({ canTake: true, canDraw: true, canPass: false });
    expect(refusal(t, "p2", { type: "pass" })).toBe("You can only pass on the very first card. Take one now.");
  });

  it("gives a card from the stock by itself when nobody wants it", () => {
    const t = table({ seed: 2 });
    t.pass();
    const [card] = stateOf(t).pile;
    const next = stateOf(t).stock.at(-1)!;
    t.move("p2", { type: "pass" });
    t.move("p1", { type: "pass" });
    expect(viewOf(t)).toMatchObject({ phase: "draw", turn: "p2", forced: true, prompt: "{p2} gets a new card." });
    expect(lastLine(t)).toMatch(/^Nobody wants the .+, so \{p2\} gets a new card\.$/);
    expect(waitingFor(t)).toEqual([]);
    expect(refusal(t, "p2", { type: "draw", from: "pile" })).toBe("Nobody wanted the first card, so one from the stock comes by itself.");
    expect(seconds(t)).toBe(1.8);
    t.pass();
    expect(viewOf(t)).toMatchObject({ phase: "throw", turn: "p2", top: card, forced: false });
    expect(mineOf(t, "p2")).toMatchObject({ drawn: next, stuck: null });
    // What it was is nobody else's business.
    expect(viewOf(t).last).toEqual({ type: "draw", who: "p2", from: "stock" });
  });
});

describe("a turn", () => {
  it("is taking a card and throwing one", () => {
    const t = position({ p1: GOOD, p2: POOR, pile: ["9H", "QS"], stock: ["8C"] });
    expect(viewOf(t, "p1").prompt).toBe("Your turn. Take a card.");
    expect(refusal(t, "p1", { type: "throw", card: "5D" })).toBe("Take a card first. Then you throw one away.");
    expect(refusal(t, "p2", { type: "draw", from: "stock" })).toBe("It isn't your turn yet.");
    take(t, "stock");
    expect(refusal(t, "p1", { type: "draw", from: "stock" })).toBe("You have already taken a card. Throw one away now.");
    expect(refusal(t, "p1", { type: "throw", card: "AS" })).toBe("You don't have that card. Pick one from your hand.");
    throwIt(t, "8C");
    expect(lastLine(t)).toBe("{p1} throws the eight of clubs.");
    expect(viewOf(t)).toMatchObject({ phase: "draw", turn: "p2", top: "8C", pile: ["9H", "QS", "8C"], last: { type: "throw", who: "p1", card: "8C" } });
  });

  it("doesn't let a card go straight back that was taken from the discards", () => {
    const t = position({ p1: GOOD, p2: POOR, pile: ["9H", "QS"] });
    take(t, "pile");
    expect(mineOf(t, "p1")).toMatchObject({ stuck: "QS", whyStuck: "Not the card you just took.", drawn: "QS" });
    expect(mineOf(t, "p1").throws.map((x) => x.card)).not.toContain("QS");
    expect(refusal(t, "p1", { type: "throw", card: "QS" })).toBe("Not the card you just took.");
    expect(viewOf(t).players.p1.holds).toEqual(["QS"]);
    throwIt(t, "5D");
    take(t, "stock");
    throwIt(t, "AS");
    // The next time round it may go.
    take(t, "stock");
    throwIt(t, "QS");
    expect(viewOf(t).players.p1.holds).toEqual([]);
  });

  it("says what the turned-up card would do", () => {
    const t = position({ p1: GOOD, p2: POOR, pile: ["9H", "5C"] });
    expect(mineOf(t, "p1").top).toEqual({ card: "5C", left: 0, meld: "clubs from two to five", text: "Makes clubs from two to five." });
    const no = position({ p1: GOOD, p2: POOR, pile: ["9H", "QS"] });
    expect(mineOf(no, "p1").top).toMatchObject({ card: "QS", left: 10, meld: null, text: "Doesn't fit anything yet." });
  });

  it("arranges the hand by itself, and says what every throw would leave", () => {
    const t = position({ p1: GOOD, p2: POOR, pile: ["9H", "QS"], stock: ["8C"] });
    expect(mineOf(t, "p1")).toMatchObject({ deadwood: 5, loose: ["5D"], canKnock: false, whyNoKnock: null });
    take(t, "stock");
    const mine = mineOf(t, "p1");
    expect(mine.melds.map((m) => m.name).sort()).toEqual(["clubs from two to four", "three kings", "three sevens"]);
    expect(mine.hand).toHaveLength(11);
    expect(mine.hand.slice(-2)).toEqual(["5D", "8C"]);
    expect(mine).toMatchObject({ best: "8C", deadwood: 5, drawn: "8C", canKnock: true });
    const by = Object.fromEntries(mine.throws.map((x) => [x.card, x]));
    expect(by["8C"]).toEqual({ card: "8C", left: 5, knock: true, label: "Knock with 5" });
    expect(by["5D"]).toEqual({ card: "5D", left: 8, knock: true, label: "Knock with 8" });
    expect(by["KS"]).toEqual({ card: "KS", left: 33, knock: false, label: null });
    expect(viewOf(t, "p1").prompt).toBe("Throw a card, and knock if you like.");
    // Nobody else hears that a knock is possible.
    expect(viewOf(t, "p2").prompt).toBe("{p1} is choosing what to throw.");
  });

  it("ends without points when two cards are left, and the same dealer deals again", () => {
    const t = position({ p1: POOR, p2: GOOD, pile: ["9H", "QS"], stock: ["8C"], keep: 3 });
    expect(viewOf(t)).toMatchObject({ stock: 3, drawsLeft: 1 });
    take(t, "stock");
    throwIt(t, "8C");
    expect(viewOf(t)).toMatchObject({ phase: "void", turn: null, stock: 2, prompt: "{p2} deals again.", ending: null });
    expect(waitingFor(t)).toEqual([]);
    expect(refusal(t, "p2", { type: "draw", from: "stock" })).toBe("Wait for the next hand.");
    t.pass();
    expect(viewOf(t)).toMatchObject({ phase: "deal", handNo: 2, dealer: "p2", sheet: [] });
    expect(stateOf(t).scores).toEqual({ p1: 0, p2: 0 });
  });

  it("can still be won with the very last card", () => {
    const t = position({ p1: GOOD, p2: POOR, pile: ["9H", "QS"], stock: ["8C"], keep: 3 });
    take(t, "stock");
    throwIt(t, "8C", true);
    expect(viewOf(t).phase).toBe("knock");
  });
});

describe("knocking", () => {
  it("needs ten or less, and says how much there is", () => {
    const t = position({ p1: POOR, p2: GOOD, pile: ["9H", "QS"], stock: ["8C"] });
    take(t, "stock");
    expect(mineOf(t, "p1")).toMatchObject({ canKnock: false, whyNoKnock: "You need 10 or less to knock. You are down to 32." });
    expect(refusal(t, "p1", { type: "throw", card: "QC", knock: true })).toBe("You need 10 or less to knock. Without that card you have 32.");
  });

  it("pays the difference, after the other one has laid off", () => {
    const t = position({ p1: GOOD, p2: cards("7C 5C 8D 9D TD JD QC 6H 9S AS"), pile: ["9H", "QS"], stock: ["8C"] });
    take(t, "stock");
    throwIt(t, "8C", true);
    expect(lastLine(t)).toBe("{p1} knocks with 5.");
    let v = viewOf(t);
    expect(v).toMatchObject({ phase: "knock", turn: null, prompt: "{p1} knocks with 5.", summary: null, last: { type: "knock", who: "p1", card: "8C" } });
    expect(v.ending).toMatchObject({ knocker: "p1", gin: false, shown: { id: "p1", loose: ["5D"], deadwood: 5 }, other: null, offs: [], result: null });
    expect(viewOf(t, "p1").prompt).toBe("You knock with 5.");
    // The other hand is still a secret, though not for long.
    expect(JSON.stringify(v)).not.toContain("9S");
    expect(stateOf(t).scores).toEqual({ p1: 0, p2: 0 });
    t.pass();
    v = viewOf(t);
    // The seven goes on the sevens and the five on the clubs. Loose are ace, six, nine and queen.
    expect(v.phase).toBe("answer");
    // Every card that goes over takes its time.
    expect(seconds(t)).toBeCloseTo(answerSeconds(2));
    expect(answerSeconds(2) - answerSeconds(0)).toBeCloseTo(2 * OFF_EVERY);
    expect(v.ending!.offs.map((x) => [x.card, v.ending!.shown.melds[x.on].name]).sort()).toEqual([["5C", "clubs from two to four"], ["7C", "three sevens"]]);
    expect(v.ending!.other).toMatchObject({ id: "p2", loose: ["AS", "6H", "9S", "QC"], deadwood: 26 });
    expect(v.ending!.result).toEqual({ winner: "p1", undercut: false, difference: 21, bonus: 0, points: 21, line: "{p1} gets the difference, 21." });
    expect(lastLine(t)).toBe("{p2} lays off 2 cards and is left with 26.");
    expect(v.players.p1.score).toBe(0);
    t.pass();
    v = viewOf(t);
    expect(v).toMatchObject({ phase: "score", players: { p1: { score: 21, toGo: 29, place: 1 }, p2: { score: 0, place: 2 } }, sheet: [{ winner: "p1", points: 21, how: "knock" }] });
    expect(v.summary).toEqual({
      rows: [
        { id: "p1", deadwood: 5, points: 21, total: 21, toGo: 29, place: 1 },
        { id: "p2", deadwood: 26, points: 0, total: 0, toGo: 50, place: 2 },
      ],
      nextDealer: "p1",
    });
    expect(v.prompt).toBe("{p1} gets 21.");
    // Time to read it. The hub doubles this, and adds a button.
    expect(seconds(t)).toBe(16);
    t.pass();
    expect(viewOf(t)).toMatchObject({ phase: "deal", handNo: 2, dealer: "p1", ending: null, summary: null });
  });

  it("goes wrong if the other one has less: an undercut, with ten on top", () => {
    const t = position({ p1: GOOD, p2: cards("8D 9D TD JD 2S 2H 2D 3S AS AH"), pile: ["9H", "QS"], stock: ["8C"] });
    take(t, "stock");
    throwIt(t, "5D", true);
    expect(viewOf(t).prompt).toBe("{p1} knocks with 8.");
    t.pass();
    expect(viewOf(t).ending!.result).toEqual({ winner: "p2", undercut: true, difference: 3, bonus: 10, points: 13, line: "{p2} undercuts {p1} and gets 13." });
    expect(viewOf(t, "p2").prompt).toBe("You are left with 5, against 8. Undercut!");
    expect(lastLine(t)).toBe("{p2} is left with 5. That beats the knock!");
    t.pass();
    expect(stateOf(t).scores).toEqual({ p1: 0, p2: 13 });
  });

  it("is undercut by equal hands too", () => {
    const t = position({ p1: GOOD, p2: cards("8D 9D TD JD 2S 2H 2D 3S AS AH"), pile: ["9H", "QS"], stock: ["8C"] });
    take(t, "stock");
    throwIt(t, "8C", true);
    t.pass();
    expect(viewOf(t).ending!.result).toMatchObject({ winner: "p2", undercut: true, difference: 0, points: 10 });
  });

  it("is gin with nothing loose: 25 on top, and nothing can be laid off", () => {
    const t = position({ p1: GOOD, p2: cards("7C 6C 8D 9D TD JD QC 6H 9S AS"), pile: ["9H", "5C"] });
    take(t, "pile");
    expect(mineOf(t, "p1").throws.find((x) => x.card === "5D")).toMatchObject({ left: 0, label: "Gin!" });
    expect(mineOf(t, "p1").best).toBe("5D");
    throwIt(t, "5D", true);
    expect(lastLine(t)).toBe("{p1} has gin!");
    t.pass();
    // Seven and six of clubs would have gone on the sevens and the run.
    expect(viewOf(t).ending).toMatchObject({ gin: true, offs: [], other: { deadwood: 39 }, result: { winner: "p1", undercut: false, difference: 39, bonus: 25, points: 64, line: "Gin for {p1}, and 64 points." } });
    t.pass();
    // That is the match, and there is time to see it before the hub takes over.
    expect(viewOf(t)).toMatchObject({ phase: "score", summary: { nextDealer: null }, prompt: "{p1} gets 64 and wins the match." });
    expect(viewOf(t, "p1").prompt).toBe("You get 64 and win the match.");
    expect(stateOf(t).news.slice(-2).map((x) => x.text)).toEqual(["Gin for {p1}, and 64 points.", "{p1} gets to 64 and wins the match."]);
    expect(t.over).toBe(false);
    expect(waitingFor(t)).toEqual([]);
    t.pass();
    expect(t.table.results).toEqual({ headline: "Ana wins, 64 to 0", places: [{ id: "p1", place: 1, score: 64 }, { id: "p2", place: 2, score: 0 }] });
  });

  it("is never forced on anybody, not even with gin", () => {
    const t = position({ p1: GOOD, p2: POOR, pile: ["9H", "5C"] });
    take(t, "pile");
    throwIt(t, "5D");
    expect(viewOf(t)).toMatchObject({ phase: "draw", turn: "p2", ending: null });
  });
});

/** A table without the hub around it: quick enough for thousands of games. */
function bare(seed: number) {
  const rng = seededRng(seed);
  const seats = ["p1", "p2"].map((id, i) => ({ id, name: id, avatar: i, bot: false, connected: true, gone: false }));
  const at: Table = { now: 0, rng, seats, options: { target: 50, clock: 0 }, gameNo: seed, pocket: true, seen: {}, markSeen() {}, timer() {}, clock: null };
  return { rng, table: at };
}

function randomMove(s: State, rng: Rng, wild: boolean): Move {
  if (s.phase === "offer") return rng() < 0.7 ? { type: "pass" } : { type: "draw", from: "pile" };
  if (s.phase === "draw") return { type: "draw", from: rng() < 0.7 ? "stock" : "pile" };
  const hand = s.hands[s.turn].filter((c) => s.drawn!.from !== "pile" || c !== s.drawn!.card);
  const left = (c: Card) => deadwoodOf(without(s.hands[s.turn], [c]));
  const card = wild ? pickOne(hand, rng) : hand.reduce((best, c) => (left(c) < left(best) ? c : best));
  return { type: "throw", card, knock: rng() < 0.3 && left(card) <= 10 };
}

describe("a whole match", () => {
  it("goes to the points that were chosen", () => {
    for (const target of [25, 50, 100]) {
      const t = table({ options: { target }, seed: target }).play();
      const [first, second] = t.table.results!.places;
      expect(first.score).toBeGreaterThanOrEqual(target);
      expect(second.score).toBeLessThan(target);
    }
  });

  it("counts every card after every move, over two thousand hands", () => {
    const how: Record<string, number> = {};
    let hands = 0;
    for (let seed = 1; hands < 2000; seed++) {
      const { rng, table: at } = bare(seed);
      // Half of them play anything, and hardly ever get to knock. The others throw what is loose.
      const wild = seed % 2 === 0;
      let s = rules.start(at);
      for (let i = 0; i < 700 && !rules.results(s, at.seats); i++) {
        const all = everyCard(s);
        if (all.length !== 52 || new Set(all).size !== 52) throw new Error(`${all.length} cards at ${rules.step(s)}`);
        const [who] = rules.waiting(s);
        if (!who) {
          const end = s.phase === "void" ? "void" : s.phase === "score" ? s.sheet.at(-1)!.how : null;
          if (end) how[end] = (how[end] ?? 0) + 1;
          if (end) hands++;
          for (const id of s.order) expect(s.scores[id]).toBe(s.sheet.filter((x) => x.winner === id).reduce((sum, x) => sum + x.points, 0));
          s = rules.timeout(s, at);
          continue;
        }
        const next = rules.move(s, who, randomMove(s, rng, wild), at);
        if (isRefusal(next)) throw new Error(next.refused);
        s = next;
      }
    }
    expect(Object.keys(how).sort()).toEqual(["gin", "knock", "undercut", "void"]);
  });

  it("shows nobody a card they shouldn't see", () => {
    for (let seed = 1; seed <= 6; seed++) {
      const t = table({ seed });
      for (let i = 0; i < 300 && !t.over; i++) {
        const s = stateOf(t);
        for (const me of [null, "p1", "p2"]) {
          const text = JSON.stringify(viewOf(t, me));
          const down = ["answer", "score", "over"].includes(s.phase) ? s.order : s.phase === "knock" ? [s.ending!.knocker] : [];
          const hidden = [...s.stock, ...s.order.filter((id) => id !== me && !down.includes(id)).flatMap((id) => without(s.hands[id], s.seen[id]))];
          for (const c of hidden) expect(text.includes(`"${c}"`), `${me} can see ${c} in ${s.phase}`).toBe(false);
        }
        if (t.answer() === 0) t.pass();
      }
    }
  });
});

describe("the clock and the computer", () => {
  it("finishes the turn of somebody who doesn't", () => {
    const t = position({ p1: POOR, p2: GOOD, pile: ["9H", "QS"], stock: ["8C"] }, { clock: 25 });
    stateOf(t).news = [];
    t.now += 5000;
    t.skip();
    expect(viewOf(t)).toMatchObject({ phase: "draw", turn: "p2" });
    expect(stateOf(t).news[0].text).toBe("The table plays for {p1}.");
  });

  it("takes what fits, and leaves what doesn't", () => {
    const thinks = (t: TestTable) => rules.bot(viewOf(t, "p1"), "p1", t.rng, t.info()) as Move;
    expect(thinks(position({ p1: GOOD, p2: POOR, pile: ["9H", "5C"] }))).toEqual({ type: "draw", from: "pile" });
    expect(thinks(position({ p1: GOOD, p2: POOR, pile: ["9H", "QS"] }))).toEqual({ type: "draw", from: "stock" });
    const gin = position({ p1: GOOD, p2: POOR, pile: ["9H", "5C"] });
    take(gin, "pile");
    expect(thinks(gin)).toEqual({ type: "throw", card: "5D", knock: true });
  });

  const throws = (t: TestTable) => {
    const move = rules.bot(viewOf(t, "p1"), "p1", t.rng, t.info()) as Move;
    return move.type === "throw" ? [move.card, move.knock ?? false] : [];
  };

  it("keeps two of a kind together, though something else would leave less", () => {
    const t = position({ p1: cards("AS 2C 2D 4H 5D 7S 8S 9C TH TD"), p2: POOR.map((c) => ({ AS: "KC", "9D": "KH", TD: "KS", "5S": "QS" })[c] ?? c), pile: ["7D", "KD"], stock: ["5C"] });
    take(t, "stock");
    // Without a ten there would be 53 loose, without the nine 54. But the tens may become three.
    expect(mineOf(t, "p1")).toMatchObject({ best: "TH", deadwood: 53 });
    expect(throws(t)).toEqual(["9C", false]);
  });

  it("doesn't throw what the other one is seen to collect", () => {
    const mine = cards("AS 2S 3S 4D 5D 6D QS JC 8H 9C");
    const t = position({ p1: mine, p2: cards("JS JH KS KH 2H 4C 6C 7D 9S TD"), pile: ["KD"], stock: ["8C"], seen: { p1: [], p2: ["JS", "JH"] } });
    take(t, "stock");
    expect(throws(t)).toEqual(["QS", false]);
    // If it is queens they collect, it is the other way round.
    const q = position({ p1: mine, p2: cards("QD QH KS KH 2H 4C 6C 7D 9S TD"), pile: ["KD"], stock: ["8C"], seen: { p1: [], p2: ["QD", "QH"] } });
    take(q, "stock");
    expect(throws(q)).toEqual(["JC", false]);
  });

  it("goes for gin while many cards would do and there is time, and knocks when there isn't", () => {
    const hand = cards("5S 6S 7S 9H 9D 9C 2C 3C 4C AD");
    const go = (keep?: number) => {
      const t = position({ p1: hand, p2: cards("KS KH QD JS TH 8D 6H 3D 2S JD"), pile: ["KD"], stock: ["QC"], ...(keep ? { keep } : {}) });
      take(t, "stock");
      return throws(t);
    };
    // Four and eight of spades, ace and five of clubs, and the last nine.
    expect(go()).toEqual(["QC", false]);
    expect(go(9)).toEqual(["QC", true]);
  });

  it("beats somebody who plays at random", () => {
    const rng = seededRng(8);
    let won = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const t = table({ seed, gameNo: seed });
      while (!t.over) {
        const [who] = waitingFor(t);
        if (!who) t.pass();
        else if (who === "p1") t.move(who, rules.bot(viewOf(t, who), who, t.rng, t.info()));
        else {
          const { throws, canPass } = mineOf(t, who);
          const pick = throws.length ? pickOne(throws, rng) : null;
          t.move(who, pick ? { type: "throw", card: pick.card, knock: pick.knock } : canPass ? { type: "pass" } : { type: "draw", from: pickOne(["stock", "pile"], rng) });
        }
      }
      if (t.table.results!.places.find((p) => p.id === "p1")!.place === 1) won++;
    }
    expect(won).toBeGreaterThanOrEqual(11);
  });
});

describe("where the cards lie on a phone", () => {
  const room = (spots: { x: number }[]) => Math.max(...spots.map((s) => s.x)) + 1;

  it("fits every hand in two rows, and keeps sets and runs whole", () => {
    const rng = seededRng(8);
    for (let i = 0; i < 600; i++) {
      const hand = shuffled(pack().filter((c) => "A23456".includes(c[0]) || i % 2), rng).slice(0, 10 + (i % 3 ? 1 : 0));
      const { melds, loose } = arrange(hand);
      const { spots, clasps } = layHand(melds.map((g) => g.cards), loose);
      expect(spots.map((s) => s.card).sort()).toEqual([...hand].sort());
      expect(clasps).toHaveLength(melds.length);
      melds.forEach((g, m) => {
        const own = spots.filter((s) => s.meld === m);
        expect(own.map((s) => s.card)).toEqual(g.cards);
        expect(new Set(own.map((s) => s.row)).size).toBe(1);
      });
      for (const row of [0, 1]) {
        const here = spots.filter((s) => s.row === row);
        if (!here.length) continue;
        expect(Math.min(...here.map((s) => s.x))).toBeGreaterThanOrEqual(0);
        expect(room(here)).toBeLessThanOrEqual((row ? HAND_WIDE - NUMBER_WIDE : HAND_WIDE) + 1e-9);
        // Enough of every card to see what it is, and to hit it.
        here.slice(1).forEach((s, n) => expect(s.x - here[n].x, hand.join(" ")).toBeGreaterThan(0.4));
      }
    }
  });

  it("gives loose cards the second row if they fit there", () => {
    const { spots } = layHand([cards("7S 7H 7D"), cards("2C 3C 4C")], cards("5D 8H 9S KS"));
    expect(spots.filter((s) => s.row).map((s) => s.card)).toEqual(cards("5D 8H 9S KS"));
  });

  it("shows a hand in one row, also after five cards have been laid off on it", () => {
    const melds = [cards("7S 7H 7D 7C"), cards("2C 3C 4C 5C 6C 7C 8C"), cards("KS KH KC")];
    const wide = widthOf(melds, ["5D"]);
    const { spots } = layShown(melds, ["5D"], 1, wide);
    expect(room(spots)).toBeLessThanOrEqual(wide);
    spots.slice(1).forEach((s, n) => expect(s.x - spots[n].x).toBeGreaterThan(0.3));
    // Smaller cards only if it can't be helped.
    expect(wide).toBeGreaterThan(SHOWN_WIDE);
    expect(widthOf([cards("7S 7H 7D"), cards("2C 3C 4C"), cards("KS KH KC")], ["5D"])).toBe(SHOWN_WIDE);
  });

  it("says what a knock comes to while there is still time to read it", () => {
    for (let n = 0; n <= 5; n++) expect(answerSeconds(n) - verdictAt(n)).toBeGreaterThan(2);
  });
});
