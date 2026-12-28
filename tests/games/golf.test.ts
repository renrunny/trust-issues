import { describe, expect, it, vi } from "vitest";
import { pack, type Card } from "@/cards/cards";
import { pickOne, randInt, seededRng, shuffle } from "@/game/rng";
import { aCard, isPair, pairsOf, pointsOf, several, totalOf, type Grid } from "@/games/golf/count";
import { FIRST, MOST_ROUNDS, packsFor, scoreLine, usualHoles } from "@/games/golf/engine";
import meta from "@/games/golf/meta";
import rules, { type Move, type State, type View } from "@/games/golf/rules";
import type { Options, PlayerId } from "@/hub/contract";
import { TestTable } from "../hub/harness";

// Whole matches take a while on a busy machine.
vi.setConfig({ testTimeout: 60_000 });

/** A table of people without computer players. p1 deals the first hole. */
const table = (people = 2, options: Options = {}, seed = 1, gameNo = 1) => new TestTable(meta, rules, { people, bots: 0, seed, options, gameNo, pocket: true });

const stateOf = (t: TestTable) => t.table.state as State;
const viewOf = (t: TestTable, me: PlayerId | null = null) => t.view(me).view as View;
const mineOf = (t: TestTable, me: PlayerId) => viewOf(t, me).mine!;
const lines = (t: TestTable) => stateOf(t).news.map((x) => x.text);
const cards = (text: string): Card[] => text.split(" ").filter(Boolean);

function refusal(t: TestTable, me: PlayerId, move: unknown): string {
  const before = JSON.stringify(t.table.state);
  const res = t.move(me, move, { quiet: true });
  expect(JSON.stringify(t.table.state)).toBe(before);
  return res.ok ? "it was allowed" : res.message;
}

/**
 * A hole laid out on purpose. Everybody's six cards, upper row first; those in
 * brackets lie face down. p1 is about to take a card, unless it says otherwise.
 * `next` comes off the stock first.
 */
function spot(grids: string[], o: { top?: Card; next?: string; options?: Options; change?: Partial<State> } = {}): TestTable {
  const t = table(grids.length, o.options);
  const ids = stateOf(t).order;
  const read = grids.map((g) => cards(g).map((c) => ({ card: c.replace(/[()]/g, ""), up: !c.startsWith("(") })));
  const top = o.top ?? "7D";
  const next = cards(o.next ?? "");
  const used = [...read.flat().map((x) => x.card), top, ...next];
  expect(new Set(used).size, "a card is there twice").toBe(used.length);
  const rest = pack({ packs: packsFor(ids.length) }).filter((c) => !used.includes(c));
  t.table.state = {
    ...stateOf(t),
    phase: "draw",
    dealer: ids.at(-1)!,
    turn: "p1",
    grids: Object.fromEntries(ids.map((id, i) => [id, read[i].map((x) => x.card)])),
    up: Object.fromEntries(ids.map((id, i) => [id, read[i].map((x) => x.up)])),
    pile: [top],
    stock: [...rest, ...next.reverse()],
    ...o.change,
  } satisfies State;
  t.table.clock = null;
  return t;
}

const take = (t: TestTable, me: PlayerId, from: "stock" | "pile") => t.move(me, { type: "draw", from });
const put = (t: TestTable, me: PlayerId, at: number) => t.move(me, { type: "put", at });
const turn = (t: TestTable, me: PlayerId, at: number) => t.move(me, { type: "turn", at });

/** Everything in play, wherever it is. */
const allCards = (s: State): Card[] => [...s.stock, ...s.pile, ...Object.values(s.grids).flat(), ...(s.drawn ? [s.drawn.card] : [])];

describe("counting", () => {
  it("gives every card its points", () => {
    const points = Object.fromEntries("A 2 3 4 5 6 7 8 9 T J Q K".split(" ").map((r) => [r, pointsOf(`${r}H`)]));
    expect(points).toEqual({ A: 1, 2: -2, 3: 3, 4: 4, 5: 5, 6: 6, 7: 7, 8: 8, 9: 9, T: 10, J: 10, Q: 10, K: 0 });
  });

  it.each([
    // Six different cards, simply added up.
    ["AS 3H 5D 7C 9S KD", 25, []],
    // Queens above each other count nothing.
    ["QS 3H 5D QC 9S KD", 17, [0]],
    // Queens beside each other are twenty points.
    ["QS QH 5D 3C 9S KD", 37, []],
    // Neither do they cancel across the corner.
    ["QS 3H 5D 9C QD KD", 37, []],
    // Two pairs, and three.
    ["QS 9H 5D QC 9S KD", 5, [0, 1]],
    ["QS 9H 5D QC 9S 5C", 0, [0, 1, 2]],
    // A pair of twos counts nothing either, so it is worth less than two twos side by side.
    ["2S 3H 5D 2C 4S KD", 12, [0]],
    ["2S 2H KS KH KD KC", -4, [2]],
    ["2S 2H KS KD AH KC", -3, [2]],
    // Four of the same in two columns are two pairs.
    ["8S 8H 5D 8C 8D KD", 5, [0, 1]],
  ])("%s is %i", (text, total, pairs) => {
    expect(totalOf(cards(text))).toBe(total);
    expect(pairsOf(cards(text))).toEqual(pairs);
  });

  it("doesn't count what lies face down", () => {
    const grid: Grid = ["QS", null, "5D", null, null, "5H"];
    expect(totalOf(grid)).toBe(10);
    expect(isPair(grid, 0)).toBe(false);
    expect(totalOf([null, null, null, null, null, null])).toBe(0);
  });

  it("knows how to say it", () => {
    expect([aCard("AS"), aCard("8D"), aCard("KH"), aCard("TD")]).toEqual(["an ace", "an eight", "a king", "a ten"]);
    expect([several("6"), several("Q")]).toEqual(["sixes", "queens"]);
  });
});

describe("the deal", () => {
  it.each([2, 3, 4, 5, 6, 7, 8])("gives six cards each to %i players, all face down, and opens one", (people) => {
    const t = table(people);
    const s = stateOf(t);
    expect(Object.values(s.grids).map((g) => g.length)).toEqual(Array(people).fill(6));
    expect(s.pile).toHaveLength(1);
    expect(allCards(s).sort()).toEqual(pack({ packs: people > 4 ? 2 : 1 }).sort());
    const v = viewOf(t, "p1");
    expect(v.players.p1).toMatchObject({ grid: Array(6).fill(null), counts: Array(6).fill(null), open: 0, down: 6, pairs: [] });
    expect(v).toMatchObject({ phase: "deal", dealer: "p1", turn: null, hole: 1, holes: usualHoles(people), prompt: "You are dealing." });
    expect(refusal(t, "p1", { type: "flip", at: [0, 1] })).toMatch(/still going round/);
  });

  it("lets everybody turn up two at the same time, and shows nothing until all have picked", () => {
    const t = table(3);
    t.pass();
    expect(t.table.clock).toBeNull();
    expect(rules.waiting(stateOf(t))).toEqual(["p1", "p2", "p3"]);
    expect(viewOf(t, "p2").prompt).toBe("Turn up two of your cards.");
    t.move("p2", { type: "flip", at: [5, 0] });
    expect(rules.waiting(stateOf(t))).toEqual(["p1", "p3"]);
    expect(viewOf(t, "p1").answered).toEqual(["p2"]);
    // Not even their owner sees them yet, but may think again.
    expect(viewOf(t, "p2")).toMatchObject({ prompt: "You can change them until everybody is ready.", mine: { picked: [0, 5] }, players: { p2: { down: 6 } } });
    t.move("p2", { type: "flip", at: [1, 2] });
    expect(mineOf(t, "p2").picked).toEqual([1, 2]);
    expect(viewOf(t, "p1").mine!.picked).toEqual([]);
    t.move("p1", { type: "flip", at: [0, 3] });
    expect(viewOf(t).prompt).toBe("Only {p3} is still picking.");
    t.move("p3", { type: "flip", at: [3, 4] });
    const s = stateOf(t);
    const v = viewOf(t);
    expect(v.phase).toBe("open");
    expect(v.last.kind).toBe("open");
    expect(v.players.p2.grid).toEqual([null, s.grids.p2[1], s.grids.p2[2], null, null, null]);
    expect(v.players.p1.grid.map((c) => c !== null)).toEqual([true, false, false, true, false, false]);
    expect(t.table.clock!.total).toBe(2500);
    t.pass();
    // Left of the dealer starts.
    expect(viewOf(t)).toMatchObject({ phase: "draw", turn: "p2", next: "p3", round: 1 });
  });

  it("wants two different places", () => {
    const t = table(2);
    t.pass();
    expect(refusal(t, "p1", { type: "flip", at: [2, 2] })).toBe("Pick two different cards.");
    expect(refusal(t, "p1", { type: "flip", at: [2] })).not.toBe("it was allowed");
    expect(refusal(t, "p1", { type: "flip", at: [2, 6] })).not.toBe("it was allowed");
    expect(refusal(t, "p1", { type: "draw", from: "stock" })).toBe("First everybody turns up two cards.");
  });

  it("has a word for a lucky or an unlucky start", () => {
    const start = (a: string, b: string, at: number[][] = [[0, 3], [0, 3]]) => {
      const t = spot([a, b], { change: { phase: "flip", picks: {}, up: { p1: Array(6).fill(false), p2: Array(6).fill(false) } } });
      t.move("p1", { type: "flip", at: at[0] });
      t.move("p2", { type: "flip", at: at[1] });
      return lines(t).at(-1);
    };
    expect(start("4S 5S 6S 4H 5H 6H", "AS 2S 3S KH JH TH")).toBe("{p1} turns up a pair. {p1} starts.");
    expect(start("QS 5S 6S JD 5H 6H", "AS 2S 3S KH JH TH")).toBe("{p1} turns up 20 points. {p1} starts.");
    expect(start("4S 5S 6S 7H 5H 6H", "AS 2S 3S KH JH TH")).toBe("Everybody turns up two. {p1} starts.");
  });
});

describe("a turn", () => {
  const SPOT = ["QS (3H) 5D (KH) (9S) (6D)", "4S 8H (2C) (JD) (7S) (TH)"];

  it("swaps a card from the stock for one that is open", () => {
    const t = spot(SPOT, { next: "AH" });
    take(t, "p1", "stock");
    // Everybody sees that there is a card, and only its owner sees which.
    expect(viewOf(t, "p2").drawn).toEqual({ who: "p1", from: "stock", card: null });
    expect(viewOf(t).drawn).toEqual({ who: "p1", from: "stock", card: null });
    expect(viewOf(t, "p1").drawn).toEqual({ who: "p1", from: "stock", card: "AH" });
    expect(viewOf(t, "p2").mine!.drawn).toBeNull();
    expect(viewOf(t, "p1").prompt).toBe("Swap it for one of yours, or throw it away.");
    expect(viewOf(t, "p2").prompt).toBe("{p1} has taken a card. You are next.");
    put(t, "p1", 0);
    const v = viewOf(t);
    expect(v.players.p1).toMatchObject({ grid: ["AH", null, "5D", null, null, null], counts: [1, null, 5, null, null, null], open: 6, down: 4 });
    expect(v).toMatchObject({ top: "QS", discards: 2, turn: "p2", drawn: null });
    expect(v.last).toMatchObject({ kind: "put", who: "p1", at: 0, card: "AH", out: "QS", blind: false, pair: false });
    expect(lines(t).at(-1)).toBe("{p1} swaps a queen for an ace.");
  });

  it("swaps the open card for one that lies face down, and everybody groans", () => {
    const t = spot(SPOT, { top: "AH" });
    take(t, "p1", "pile");
    expect(viewOf(t, "p2").drawn).toEqual({ who: "p1", from: "pile", card: "AH" });
    expect(viewOf(t).top).toBeNull();
    expect(lines(t).at(-1)).toBe("{p1} takes the ace.");
    put(t, "p1", 3);
    expect(viewOf(t)).toMatchObject({ top: "KH", discards: 1, last: { out: "KH", blind: true } });
    expect(lines(t).at(-1)).toBe("{p1} puts down an ace. Ouch: out comes a king.");
  });

  it("throws the card from the stock away and turns one up", () => {
    const t = spot(SPOT, { next: "JH" });
    take(t, "p1", "stock");
    turn(t, "p1", 5);
    const v = viewOf(t);
    expect(v.players.p1).toMatchObject({ grid: ["QS", null, "5D", null, null, "6D"], open: 21, down: 3 });
    expect(v).toMatchObject({ top: "JH", turn: "p2", last: { kind: "turn", at: 5, card: "6D", out: "JH" } });
    expect(lines(t).at(-1)).toBe("{p1} throws away a jack and turns up a six.");
  });

  it("makes pairs, whichever way", () => {
    const laid = spot(SPOT, { top: "QH" });
    take(laid, "p1", "pile");
    put(laid, "p1", 3);
    expect(viewOf(laid).players.p1).toMatchObject({ open: 5, pairs: [0], counts: [0, null, 5, 0, null, null] });
    expect(viewOf(laid).last.pair).toBe(true);
    expect(lines(laid).at(-1)).toBe("{p1} makes a pair of queens. Ouch: out comes a king.");
    const turned = spot(["QS (3H) 5D (QH) (9S) (6D)", SPOT[1]], { next: "JH" });
    take(turned, "p1", "stock");
    turn(turned, "p1", 3);
    expect(viewOf(turned).last.pair).toBe(true);
    expect(lines(turned).at(-1)).toBe("{p1} throws away a jack and turns up a queen. That makes a pair!");
    const swapped = spot(["QS (3H) 5D 9H (9S) (6D)", SPOT[1]], { top: "QH" });
    take(swapped, "p1", "pile");
    put(swapped, "p1", 3);
    expect(lines(swapped).at(-1)).toBe("{p1} makes a pair of queens, and a nine goes.");
  });

  it("doesn't cheer for a pair of twos, because apart they were worth more", () => {
    const TWOS = ["2S (3H) 5D (2H) (9S) (6D)", SPOT[1].replace("2C", "TD")];
    const turned = spot(TWOS, { next: "JH" });
    take(turned, "p1", "stock");
    turn(turned, "p1", 3);
    // Minus 2 and 5 were 3, and now it is 5.
    expect(viewOf(turned).players.p1).toMatchObject({ open: 5, pairs: [0] });
    expect(stateOf(turned).news.at(-1)).toMatchObject({ text: "{p1} throws away a jack and turns up a two. A pair of twos, so both count nothing now.", sound: "card" });
    const laid = spot(TWOS, { top: "2D" });
    take(laid, "p1", "pile");
    expect(mineOf(laid, "p1").places!.map((x) => x.change)).toEqual([0, -2, -7, 2, -2, -2]);
    put(laid, "p1", 3);
    expect(lines(laid).at(-1)).toBe("{p1} makes a pair of twos, so both count nothing now. Out comes a two.".replace("Out", "Ouch: out"));
    // Breaking them up again takes two off.
    const apart = spot(["2S (3H) 5D 2H (9S) (6D)", TWOS[1]], { top: "KD" });
    expect(mineOf(apart, "p1").pile!.places[3]).toMatchObject({ total: 3, change: -2, breaks: true });
  });

  it("turns away what isn't allowed, and says why", () => {
    const t = spot(SPOT, { top: "AH", next: "JH" });
    expect(refusal(t, "p2", { type: "draw", from: "stock" })).toBe("It isn't your turn yet.");
    expect(refusal(t, "p1", { type: "put", at: 0 })).toBe("Take a card first.");
    expect(refusal(t, "p1", { type: "turn", at: 1 })).toBe("Take a card first.");
    expect(refusal(t, "p1", { type: "flip", at: [1, 3] })).toMatch(/up already/);
    take(t, "p1", "pile");
    expect(refusal(t, "p1", { type: "draw", from: "stock" })).toMatch(/in your hand already/);
    expect(refusal(t, "p1", { type: "turn", at: 1 })).toBe("You took it from the discards, so it has to go down.");
    expect(mineOf(t, "p1")).toMatchObject({ turns: null, why: "You took it from the discards, so it has to go down." });
    put(t, "p1", 0);
    take(t, "p2", "stock");
    expect(refusal(t, "p2", { type: "turn", at: 0 })).toMatch(/open already/);
    expect(refusal(t, "p2", { type: "put", at: 6 })).not.toBe("it was allowed");
  });

  it("works out what every place would come to", () => {
    // 10 and 5 open now.
    const t = spot(SPOT, { top: "QH" });
    const { pile, places, canDraw } = mineOf(t, "p1");
    expect(canDraw).toBe(true);
    expect(places).toBeNull();
    expect(pile).toMatchObject({ card: "QH", points: 10 });
    expect(pile!.places).toEqual([
      { at: 0, out: "QS", total: 15, change: 0, pair: false, breaks: false, ends: false },
      { at: 1, out: null, total: 25, change: 10, pair: false, breaks: false, ends: false },
      { at: 2, out: "5D", total: 20, change: 5, pair: false, breaks: false, ends: false },
      { at: 3, out: null, total: 5, change: -10, pair: true, breaks: false, ends: false },
      { at: 4, out: null, total: 25, change: 10, pair: false, breaks: false, ends: false },
      { at: 5, out: null, total: 25, change: 10, pair: false, breaks: false, ends: false },
    ]);
    take(t, "p1", "pile");
    expect(mineOf(t, "p1")).toMatchObject({ canDraw: false, pile: null, drawn: { card: "QH", points: 10, from: "pile" } });
    expect(mineOf(t, "p1").places).toEqual(pile!.places);
    expect(mineOf(t, "p2")).toMatchObject({ canDraw: false, pile: null, drawn: null, places: null, turns: null });
  });

  it("warns before a pair is broken up, and before a move that ends the hole", () => {
    const t = spot(["QS 3H 5D QH (9S) 6D", SPOT[1]], { next: "8D" });
    take(t, "p1", "stock");
    const mine = mineOf(t, "p1");
    expect(mine.places!.map((p) => [p.total, p.breaks, p.ends])).toEqual([[32, true, false], [19, false, false], [17, false, false], [32, true, false], [22, false, true], [16, false, false]]);
    expect(mine.turns).toEqual([{ at: 4, ends: true }]);
  });

  it("shuffles the discards when the stock runs out", () => {
    const t = spot(SPOT, { change: { stock: ["AH"], pile: ["2S", "3S", "4H", "7D"] } });
    take(t, "p1", "stock");
    turn(t, "p1", 1);
    const s = stateOf(t);
    expect(s.pile).toEqual(["AH"]);
    expect(s.stock.sort()).toEqual(cards("2S 3S 4H 7D").sort());
    expect(lines(t).at(-1)).toMatch(/shuffled/);
  });
});

describe("the end of a hole", () => {
  /** p1 has one card to go. */
  const NEARLY = ["KS 3H QD KH (AS) QS", "4S 8H (2C) (JD) (7S) (TH)", "9H 9D (9C) (5S) (6S) (JS)"];

  it("gives everybody else one more turn once somebody has all six open", () => {
    const t = spot(NEARLY, { next: "AD 8C JH", top: "7D" });
    take(t, "p1", "stock");
    put(t, "p1", 4);
    const v = viewOf(t);
    expect(v).toMatchObject({ phase: "last", closer: "p1", left: ["p2", "p3"], turn: null, last: { kind: "last", who: "p1", at: 4 } });
    expect(lines(t).slice(-2)).toEqual(["{p1} puts down an ace. Out comes an ace.", "{p1} has all six open, with 4. One last turn for everybody else."]);
    expect(viewOf(t, "p1").prompt).toBe("You have all six open. One last turn for everybody else.");
    expect(viewOf(t, "p2").prompt).toBe("{p1} has all six open. You get one last turn.");
    expect(Object.values(v.players).map((p) => p.lastTurn)).toEqual([null, "to come", "to come"]);
    expect(Object.values(v.players).map((p) => p.late)).toEqual([[], [], []]);
    expect(refusal(t, "p2", { type: "draw", from: "stock" })).toMatch(/One moment/);
    t.pass();
    expect(viewOf(t, "p2")).toMatchObject({ turn: "p2", next: "p3", prompt: "Your last turn. Take a card.", players: { p2: { lastTurn: "now" } } });
    // p2 turns up a two, and p3 swaps the nine for an eight that doesn't help.
    take(t, "p2", "stock");
    turn(t, "p2", 2);
    expect(viewOf(t).players.p2.lastTurn).toBe("done");
    expect(viewOf(t).next).toBeNull();
    take(t, "p3", "stock");
    put(t, "p3", 2);
    const end = viewOf(t);
    expect(end).toMatchObject({ phase: "reveal", turn: null, left: [], last: { kind: "reveal" }, summary: null });
    expect(end.players.p2).toMatchObject({ grid: cards("4S 8H 2C JD 7S TH"), down: 0, open: 37, late: [3, 4, 5] });
    expect(end.players.p1.late).toEqual([]);
    expect(lines(t).at(-1)).toBe("{p2} had 27 more points lying face down.");
    expect(viewOf(t, "p2").prompt).toBe("You have 37.");
    // The points are added when the hole is.
    expect(t.view("p1").seats.map((x) => x.score)).toEqual([0, 0, 0]);
    t.pass();
    // 9H 9D JH / 5S 6S JS: a pair of jacks at the last moment, and 29.
    const done = viewOf(t);
    expect(done.phase).toBe("score");
    expect(done.summary).toMatchObject({ line: "{p1} has the lowest, 4.", next: 2 });
    expect(done.summary!.rows).toEqual([
      { id: "p1", grid: cards("KS 3H QD KH AD QS"), pairs: [0, 2], hidden: [], points: 4, best: true, closer: true, total: 4, place: 1 },
      { id: "p3", grid: cards("9H 9D JH 5S 6S JS"), pairs: [2], hidden: [3, 4, 5], points: 29, best: false, closer: false, total: 29, place: 2 },
      { id: "p2", grid: cards("4S 8H 2C JD 7S TH"), pairs: [], hidden: [3, 4, 5], points: 37, best: false, closer: false, total: 37, place: 3 },
    ]);
    expect(t.view("p1").seats.map((x) => x.score)).toEqual([4, 37, 29]);
  });

  it("says so if the one who ended it isn't the lowest", () => {
    const hole = (closer: PlayerId | null, ...points: number[]) => scoreLine({ grids: {}, closer, points: Object.fromEntries(points.map((n, i) => [`p${i + 1}`, n])) });
    expect(hole("p1", 12, 5, 20)).toBe("{p1} ended it with 12, but {p2} has 5.");
    expect(hole("p1", 12, -2, -2)).toBe("{p1} ended it with 12, but {p2} and {p3} have minus 2.");
    expect(hole("p2", 12, 5, 20)).toBe("{p2} has the lowest, 5.");
    expect(hole("p2", 5, 5, 20)).toBe("{p1} and {p2} share the lowest, 5.");
    expect(hole(null, 5, 5)).toBe("Everybody has the same: 5.");
  });

  it("has one closer, even if others get all six open in their last turn", () => {
    const t = spot(["KS 3H QD KH (AS) QS", "4S 8H 2C JD 7S (TH)", "9H 9D 9C 5S 6S (JS)"], { next: "AD 8C JH" });
    take(t, "p1", "stock");
    turn(t, "p1", 4);
    expect(viewOf(t)).toMatchObject({ phase: "last", closer: "p1" });
    t.pass();
    take(t, "p2", "stock");
    expect(mineOf(t, "p2").turns).toEqual([{ at: 5, ends: false }]);
    put(t, "p2", 5);
    // No second announcement, and nobody gets another turn for it.
    expect(viewOf(t)).toMatchObject({ phase: "draw", turn: "p3", closer: "p1", left: ["p3"], next: null });
    take(t, "p3", "stock");
    turn(t, "p3", 5);
    expect(viewOf(t)).toMatchObject({ phase: "reveal", closer: "p1" });
    expect(lines(t).at(-1)).toBe("Everybody has all six open.");
    t.pass();
    expect(viewOf(t).summary!.rows.map((r) => [r.id, r.points])).toEqual([["p1", 4], ["p2", 35], ["p3", 48]]);
  });

  it("gives everybody their last turn, also if somebody gets there in the very last round", () => {
    const t = spot(NEARLY, { change: { turns: MOST_ROUNDS * 3 - 1 }, next: "AD" });
    expect(viewOf(t).next).toBeNull();
    take(t, "p1", "stock");
    put(t, "p1", 4);
    expect(viewOf(t)).toMatchObject({ phase: "last", closer: "p1", left: ["p2", "p3"] });
  });

  it("pairs the same card from two packs, and looks for ranks and not for suits", () => {
    expect(totalOf(["QS", "3H", "5D", "QS'", "9S", "KD"])).toBe(17);
    expect(pairsOf(["QS", "3H", "5D", "QS'", "3D'", "KD"])).toEqual([0, 1]);
  });

  it("ends anyway if nobody gets there in twelve rounds", () => {
    const t = spot(NEARLY.slice(1), { change: { turns: (MOST_ROUNDS - 1) * 2 - 1, turn: "p2" } });
    /** Swaps an open card again and again, which is allowed, and gets nobody anywhere. */
    const dither = (id: PlayerId) => {
      take(t, id, "pile");
      put(t, id, 0);
    };
    dither("p2");
    expect(lines(t).at(-1)).toMatch(/^Last time round/);
    expect(viewOf(t)).toMatchObject({ round: MOST_ROUNDS, next: "p2" });
    dither("p1");
    expect(viewOf(t).next).toBeNull();
    dither("p2");
    expect(viewOf(t)).toMatchObject({ phase: "reveal", closer: null });
  });

  it("lets the last hole be seen before the match is over", () => {
    const t = spot(["KS 3H QD KH (AS) QS", "4S 8H 2C JD 7S (TH)"], { options: { holes: 1 }, change: { holes: 1 }, next: "AD KC" });
    take(t, "p1", "stock");
    put(t, "p1", 4);
    t.pass();
    take(t, "p2", "stock");
    put(t, "p2", 3);
    expect(lines(t).at(-1)).toBe("{p2} had 10 more points lying face down.");
    t.pass();
    expect(t.over).toBe(false);
    expect(viewOf(t).phase).toBe("score");
    // Eight seconds, twice as long without a TV, and a button to carry on.
    expect(t.table.clock).toMatchObject({ total: 16_000, reading: true });
    t.pass();
    expect(t.table.results).toEqual({ places: [{ id: "p1", score: 4, place: 1 }, { id: "p2", score: 27, place: 2 }], headline: "Ana wins with 4" });
    expect(viewOf(t).summary).not.toBeNull();
  });

  it.each([[2, 4], [4, 4], [5, 3], [6, 3], [7, 2], [8, 2]])("has fewer holes at a big table: %i people play %i", (people, holes) => {
    expect(viewOf(table(people)).holes).toBe(holes);
  });

  it("adds the holes up, and the deal moves on", () => {
    const t = table(3, { holes: 4 }, 5).play();
    const s = stateOf(t);
    expect(s.sheet).toHaveLength(4);
    for (const id of s.order) {
      const total = s.sheet.reduce((sum, h) => sum + totalOf(h.grids[id]), 0);
      expect(t.table.results!.places.find((p) => p.id === id)!.score).toBe(total);
    }
    // p1 dealt the first, so p1 deals the fourth as well.
    expect(s.dealer).toBe("p1");
    const scores = t.table.results!.places.map((p) => p.score!);
    expect(scores).toEqual([...scores].sort((a, b) => a - b));
  });

  it("shares first place, and can be won below zero", () => {
    const t = table(2);
    const end = (...points: number[]) => rules.results({ ...stateOf(t), phase: "over", sheet: [{ grids: {}, closer: null, points: { p1: points[0], p2: points[1] } }] }, t.view(null).seats)!;
    expect(end(4, 4)).toMatchObject({ headline: "Ana and Bo share the win with 4", places: [{ place: 1 }, { place: 1 }] });
    expect(end(4, -3)).toMatchObject({ headline: "Bo wins with minus 3", places: [{ id: "p2", place: 1 }, { id: "p1", place: 2 }] });
  });
});

describe("time", () => {
  it("has no clock unless the host wants one", () => {
    const t = table(2, { clock: 25 });
    t.pass();
    expect(t.table.clock!.total).toBe(25_000);
    t.pass();
    // Nobody picked anything, so the table did.
    expect(stateOf(t).picks.p1).toHaveLength(FIRST);
    expect(viewOf(t).phase).toBe("open");
    t.pass();
    expect(t.table.clock!.total).toBe(25_000);
  });

  it("plays a whole turn for whoever is late", () => {
    for (const half of [false, true]) {
      const t = spot(["QS (3H) 5D (KH) (9S) (6D)", "4S 8H (2C) (JD) (7S) (TH)"]);
      if (half) take(t, "p1", "stock");
      t.skip();
      expect(viewOf(t)).toMatchObject({ phase: "draw", turn: "p2" });
      expect(lines(t)).toContain("The table plays for {p1}.");
    }
  });

  it("gives every moment a label of its own", () => {
    const t = table(3, {}, 9).play();
    expect(new Set(t.steps).size).toBe(t.steps.length);
  });
});

describe("the computer", () => {
  const ask = (t: TestTable, me: PlayerId, rng = () => 0.5) => rules.bot(viewOf(t, me), me, rng, t.info());

  it("takes a card that makes a pair, and puts it there", () => {
    const t = spot(["QS (3H) 5D (KH) (9S) (6D)", "4S 8H (2C) (JD) (7S) (TH)"], { top: "QH" });
    expect(ask(t, "p1")).toEqual({ type: "draw", from: "pile" });
    take(t, "p1", "pile");
    expect(ask(t, "p1")).toEqual({ type: "put", at: 3 });
  });

  it("takes a king or a two, and leaves a nine", () => {
    const from = (top: Card) => ask(spot(["QS (3H) 5D (AH) (9S) (6D)", "4S 8H (TC) (JD) (7S) (TH)"], { top }), "p1");
    expect(from("KD")).toEqual({ type: "draw", from: "pile" });
    expect(from("2D")).toEqual({ type: "draw", from: "pile" });
    expect(from("9C")).toEqual({ type: "draw", from: "stock" });
  });

  it("throws a bad card away and turns one up", () => {
    const t = spot(["AS (3H) 4D (AH) (9S) (6D)", "4S 8H (TC) (JD) (7S) (TH)"], { next: "JH" });
    take(t, "p1", "stock");
    expect(ask(t, "p1")).toMatchObject({ type: "turn" });
  });

  it("doesn't end the hole with a bad hand if it can still mend it", () => {
    // The last card could be turned up, but a queen would stay. The five takes the queen's place instead.
    const t = spot(["QS 3H QD 4D (9S) 6D", "KS AH KC AD (7S) (TH)"], { next: "5C" });
    take(t, "p1", "stock");
    expect(ask(t, "p1")).toMatchObject({ type: "put" });
    expect([0, 2]).toContain((ask(t, "p1") as { at: number }).at);
  });

  it("has nothing to say when it isn't its turn", () => {
    const t = spot(["QS (3H) 5D (KH) (9S) (6D)", "4S 8H (2C) (JD) (7S) (TH)"]);
    expect(ask(t, "p2")).toBeNull();
  });

  it("beats people who press just anything, by a long way", () => {
    let won = 0;
    let mine = 0;
    let theirs = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const t = table(4, { holes: 1 }, seed, seed);
      while (!t.over) {
        const [id] = rules.waiting(stateOf(t));
        if (!id) t.pass();
        else if (id === "p1") t.move(id, ask(t, id, t.rng));
        else t.move(id, pickOne(movesFor(viewOf(t, id)), t.rng));
      }
      const { places } = t.table.results!;
      if (places.find((p) => p.id === "p1")!.place === 1) won++;
      for (const p of places) if (p.id === "p1") mine += p.score! / 60;
      else theirs += p.score! / 180;
    }
    // One in four would be luck.
    expect(won).toBeGreaterThan(50);
    expect(mine).toBeLessThan(theirs - 15);
  });
});

/** Everything a phone offers its owner right now. */
function movesFor(view: View): Move[] {
  const mine = view.mine!;
  if (mine.picked) return [{ type: "flip", at: [0, 1] }, { type: "flip", at: [2, 5] }];
  return [
    ...(mine.canDraw ? [{ type: "draw", from: "stock" } as const] : []),
    ...(mine.pile ? [{ type: "draw", from: "pile" } as const] : []),
    ...(mine.places ?? []).map((p) => ({ type: "put", at: p.at }) as const),
    ...(mine.turns ?? []).map((p) => ({ type: "turn", at: p.at }) as const),
  ];
}

/* ------------------------------------------------------------------ */

describe("whole games", () => {
  /** Plays a game to the end, calling `look` after every single move. With `wild` people press just anything. */
  function run(t: TestTable, look: (t: TestTable) => void, wild = false): TestTable {
    look(t);
    for (let i = 0; i < 6000 && !t.over; i++) {
      const id = rules.waiting(stateOf(t))[0];
      if (id) t.move(id, wild ? pickOne(movesFor(viewOf(t, id)), t.rng) : rules.bot(viewOf(t, id), id, t.rng, t.info()));
      else if (!t.pass()) throw new Error(`stuck at ${t.step}`);
      look(t);
    }
    expect(t.over).toBe(true);
    return t;
  }

  it("never lose or double a card", () => {
    let closed = 0;
    let holes = 0;
    for (let seed = 1; seed <= 1200; seed++) {
      const people = 2 + (seed % 7);
      const whole = pack({ packs: packsFor(people) }).sort().join(" ");
      const t = run(
        table(people, { holes: 1 }, seed, seed),
        (now) => {
          const s = stateOf(now);
          if (allCards(s).sort().join(" ") !== whole) throw new Error(`the pack is wrong at ${now.step}`);
          for (const id of s.order) if (s.grids[id].length !== 6 || s.up[id].length !== 6) throw new Error(`${id} hasn't got six cards at ${now.step}`);
        },
        seed % 4 !== 0,
      );
      holes++;
      if (stateOf(t).sheet[0].closer) closed++;
    }
    expect(closed / holes).toBeGreaterThan(0.95);
  });

  it("give everybody the same number of turns, or one less than whoever ended it", () => {
    for (let seed = 1; seed <= 60; seed++) {
      const turns: Record<PlayerId, number> = {};
      let before = -1;
      const t = run(table(2 + (seed % 5), { holes: 1 }, seed, seed), (now) => {
        const { last } = viewOf(now);
        const s = stateOf(now);
        if (last.n !== before && last.who && (last.kind === "draw" || last.kind === "take")) turns[last.who] = (turns[last.who] ?? 0) + 1;
        before = last.n;
        expect(s.turns).toBeLessThanOrEqual((MOST_ROUNDS + 1) * s.order.length);
      });
      const { closer } = stateOf(t).sheet[0];
      const order = stateOf(t).order;
      const starts = order[(order.indexOf(stateOf(t).dealer) + 1) % order.length];
      // Whoever started has had as many as the closer, and one more if somebody after them ended it.
      expect(turns[starts] - turns[closer!]).toBe(starts === closer ? 0 : 1);
      expect(Math.max(...Object.values(turns)) - Math.min(...Object.values(turns))).toBeLessThanOrEqual(1);
    }
  });

  it("allow exactly what the phones offer, to everybody and at any time", () => {
    const every: Move[] = [
      { type: "draw", from: "stock" },
      { type: "draw", from: "pile" },
      ...[0, 1, 2, 3, 4, 5].flatMap((at) => [{ type: "put", at }, { type: "turn", at }] as const),
    ];
    const key = (moves: Move[]) => moves.map((m) => JSON.stringify(m)).sort();
    for (let seed = 1; seed <= 6; seed++) {
      run(table(2 + (seed % 4), { holes: 1 }, seed), (t) => {
        if (t.over) return;
        for (const id of stateOf(t).order) {
          const offered = key(movesFor(viewOf(t, id)).filter((m) => m.type !== "flip"));
          const allowed = every.filter((move) => {
            const saved = t.table;
            const { ok } = t.move(id, move, { quiet: true });
            t.table = saved;
            return ok;
          });
          expect(key(allowed)).toEqual(offered);
        }
      });
    }
  });

  it("look exactly the same to everybody if the cards they can't see are dealt differently", () => {
    let looked = 0;
    for (let seed = 1; seed <= 25; seed++) {
      let n = 0;
      run(table(2 + (seed % 7), { holes: 1 }, seed), (t) => {
        const s = stateOf(t);
        if (n++ % 4 || s.phase === "score" || s.phase === "over") return;
        for (const me of [null, ...s.order]) {
          const seen = JSON.stringify([viewOf(t, me), t.step, rules.waiting(s), rules.scores!(s)]);
          const saved = t.table.state;
          const other = dealUnseenAgain(s, me, n);
          t.table.state = other;
          expect(JSON.stringify([viewOf(t, me), t.step, rules.waiting(other), rules.scores!(other)])).toBe(seen);
          t.table.state = saved;
          looked++;
        }
      });
    }
    expect(looked).toBeGreaterThan(1000);
  });

  /** Shuffles everything `me` can't see: all cards face down, their own included, the stock, and a card in somebody else's hand. */
  function dealUnseenAgain(s: State, me: PlayerId | null, seed: number): State {
    const next = structuredClone(s);
    const inHand = s.drawn?.from === "stock" && s.turn !== me ? [s.drawn.card] : [];
    const down = s.order.flatMap((id) => s.grids[id].filter((_, i) => !s.up[id][i]));
    const pool = shuffle([...down, ...inHand, ...s.stock, ...s.pile.slice(0, -1)], seededRng(seed));
    for (const id of s.order) next.grids[id] = s.grids[id].map((c, i) => (s.up[id][i] ? c : pool.pop()!));
    if (inHand.length) next.drawn = { from: "stock", card: pool.pop()! };
    next.stock = s.stock.map(() => pool.pop()!);
    next.pile = [...pool, ...s.pile.slice(-1)];
    // Nobody hears what somebody else has picked either.
    if (s.phase === "flip") for (const id of Object.keys(s.picks)) if (id !== me) next.picks[id] = [randInt(seededRng(seed), 3), 3 + randInt(seededRng(seed + 1), 3)];
    return next;
  }
});
