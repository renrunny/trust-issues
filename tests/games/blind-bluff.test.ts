import { describe, expect, it, vi } from "vitest";
import { pack, rankValue, type Card } from "@/cards/cards";
import { pickOne, seededRng, shuffle } from "@/game/rng";
import { beliefs } from "@/games/blind-bluff/bot";
import { CHIPS, LOAN, potOf } from "@/games/blind-bluff/engine";
import meta from "@/games/blind-bluff/meta";
import { shareOut } from "@/games/blind-bluff/pot";
import rules, { type Kind, type Move, type State, type View } from "@/games/blind-bluff/rules";
import type { Options, PlayerId } from "@/hub/contract";
import { TestTable } from "../hub/harness";

// Whole matches take a while on a busy machine.
vi.setConfig({ testTimeout: 60_000 });

/** A table of people without computer players. p1 deals the first hand. */
const table = (people = 4, options: Options = {}, seed = 1, gameNo = 1) => new TestTable(meta, rules, { people, bots: 0, seed, options, gameNo, pocket: true });

const stateOf = (t: TestTable) => t.table.state as State;
const viewOf = (t: TestTable, me: PlayerId | null = null) => t.view(me).view as View;
const mineOf = (t: TestTable, me: PlayerId) => viewOf(t, me).mine!;
const lines = (t: TestTable) => stateOf(t).news.map((x) => x.text);
const kinds = (t: TestTable, me: PlayerId) => mineOf(t, me).choices?.map((c) => c.kind) ?? null;

function refusal(t: TestTable, me: PlayerId, type: Kind): string {
  const before = JSON.stringify(t.table.state);
  const res = t.move(me, { type }, { quiet: true });
  expect(JSON.stringify(t.table.state)).toBe(before);
  return res.ok ? "it was allowed" : res.message;
}

const byId = <T>(ids: PlayerId[], values: T[]) => Object.fromEntries(ids.map((id, i) => [id, values[i]]));

/**
 * A hand laid out on purpose, about to be bet on: everybody's card, and what
 * they have in front of them once the ante is in the pot. "" is somebody who is
 * out. The last player deals, so p1 speaks first.
 */
function spot(cards: string, o: { chips?: number[]; options?: Options; change?: Partial<State> } = {}): TestTable {
  const held = cards.split(" ").map((c) => (c === "-" ? "" : c));
  const t = table(held.length, o.options);
  const ids = stateOf(t).order;
  const playing = ids.filter((_, i) => held[i]);
  const chips = byId(ids, o.chips ?? held.map((c) => (c ? CHIPS - 1 : 0)));
  t.table.state = {
    ...stateOf(t),
    dealer: playing.at(-1)!,
    cards: Object.fromEntries(playing.map((id) => [id, held[ids.indexOf(id)]])),
    bets: Object.fromEntries(playing.map((id) => [id, 1])),
    chips,
    lent: Object.fromEntries(ids.map((id) => [id, playing.includes(id) ? 0 : LOAN])),
    left: playing,
    turn: playing[0],
    ...o.change,
  } satisfies State;
  t.pass();
  return t;
}

/** Everybody says this, whoever's turn it is. */
function say(t: TestTable, words: string): TestTable {
  for (const type of words.split(" ")) t.move(stateOf(t).turn, { type });
  return t;
}

/** All chips there are, wherever they lie. */
const allChips = (s: State): number => Object.values(s.chips).reduce((a, b) => a + b, 0) + potOf(s);
const chipsOf = (t: TestTable) => Object.values(stateOf(t).chips);

describe("sharing a pot", () => {
  const share = (bets: number[], values: (number | null)[], lying = 0) => {
    const ids = bets.map((_, i) => `p${i + 1}`);
    return shareOut(byId(ids, bets), Object.fromEntries(ids.flatMap((id, i) => (values[i] === null ? [] : [[id, values[i]!]]))), lying);
  };

  it("gives it to the highest card of those still in", () => {
    expect(share([3, 3, 3], [5, 12, 9])).toEqual({ won: { p2: 9 }, left: 0, back: null });
    // Folding leaves the chips there.
    expect(share([3, 1, 3], [5, null, 9])).toEqual({ won: { p3: 7 }, left: 0, back: null });
    expect(share([3, 3, 3], [5, 12, 9], 4)).toEqual({ won: { p2: 13 }, left: 0, back: null });
  });

  it("shares it between equal cards, and leaves what is odd", () => {
    expect(share([3, 3, 3], [12, 12, 9])).toEqual({ won: { p1: 4, p2: 4 }, left: 1, back: null });
    expect(share([3, 3, 3], [12, 12, 12])).toEqual({ won: { p1: 3, p2: 3, p3: 3 }, left: 0, back: null });
    expect(share([3, 3, 3, 3], [12, 12, 12, 4], 1)).toEqual({ won: { p1: 4, p2: 4, p3: 4 }, left: 1, back: null });
  });

  it("gives everything to whoever is left alone, their own bet included", () => {
    expect(share([5, 1, 1], [3, null, null])).toEqual({ won: { p1: 7 }, left: 0, back: null });
    expect(share([5, 5, 1], [null, 3, null], 2)).toEqual({ won: { p2: 13 }, left: 0, back: null });
  });

  it("gives back what nobody could match", () => {
    expect(share([7, 4], [3, 9])).toEqual({ won: { p2: 8 }, left: 0, back: { who: "p1", chips: 3 } });
  });

  it("lets nobody win more than they could match", () => {
    // p1 had only 2: they win 2 from everybody, and p3 the rest from p2.
    expect(share([2, 7, 7], [14, 5, 9])).toEqual({ won: { p1: 6, p3: 10 }, left: 0, back: null });
    // Whatever lay there already belongs to the first of them.
    expect(share([2, 7, 7], [14, 5, 9], 3)).toEqual({ won: { p1: 9, p3: 10 }, left: 0, back: null });
    // Three heights, and somebody who folded in between.
    expect(share([1, 4, 9, 9, 6], [14, 13, 5, 9, null])).toEqual({ won: { p1: 5, p2: 12, p4: 12 }, left: 0, back: null });
    // Better than those with less: it all goes to one.
    expect(share([2, 7, 7], [5, 14, 9])).toEqual({ won: { p2: 16 }, left: 0, back: null });
  });
});

describe("the deal", () => {
  it.each([2, 3, 4, 5, 6, 7, 8])("gives %i players one card each, for one chip", (people) => {
    const t = table(people);
    const s = stateOf(t);
    expect(Object.keys(s.cards)).toHaveLength(people);
    expect(new Set(Object.values(s.cards)).size).toBe(people);
    expect(viewOf(t)).toMatchObject({ phase: "deal", handNo: 1, hands: 10, pot: people, lying: 0, price: 1, turn: null, summary: null });
    expect(chipsOf(t)).toEqual(Array(people).fill(29));
    expect(refusal(t, "p2", "check")).toMatch(/Look at the others/);
    t.pass();
    // Left of the dealer speaks first.
    expect(viewOf(t)).toMatchObject({ phase: "bet", turn: "p2", raises: 0, maxRaises: 3 });
  });

  it("stays longer the first time, when every phone has something to say about itself", () => {
    const t = table(3);
    expect(t.table.clock!.total).toBe(6000);
    t.pass();
    say(t, "check check check");
    t.pass();
    t.pass();
    expect(viewOf(t)).toMatchObject({ phase: "deal", handNo: 2 });
    expect(t.table.clock!.total).toBe(3500);
  });

  it("shows everybody all cards but their own", () => {
    const t = table(4);
    const { cards } = stateOf(t);
    for (const me of stateOf(t).order) {
      const v = viewOf(t, me);
      for (const id of stateOf(t).order) expect(v.players[id].card).toBe(id === me ? null : cards[id]);
      expect(v.mine!.card).toBeNull();
    }
    // What every phone is sent beside its own view has none at all.
    expect(Object.values(viewOf(t).players).map((p) => p.card)).toEqual([null, null, null, null]);
    expect(viewOf(t).mine).toBeUndefined();
    expect((t.view("p1").tv as View).players.p1.card).toBeNull();
  });

  it("says what you have to beat", () => {
    const t = spot("4S TH 8D TC");
    expect(mineOf(t, "p1")).toMatchObject({ toBeat: { rank: "T", who: ["p2", "p4"] }, need: "J", hint: "You need a jack or better." });
    // Jacks, queens, kings and aces: 16 of the 49 cards they can't see.
    expect(mineOf(t, "p1").chance).toBeCloseTo(16 / 49);
    expect(mineOf(t, "p2")).toMatchObject({ toBeat: { rank: "T", who: ["p4"] }, need: "J" });
    expect(mineOf(spot("4S 7H"), "p1").hint).toBe("You need an eight or better.");
    expect(mineOf(spot("4S KH"), "p1")).toMatchObject({ need: "A", hint: "Only an ace wins." });
    expect(mineOf(spot("4S AH"), "p1")).toMatchObject({ need: null, chance: 0, hint: "There is an ace. The best you can do is share." });
    // Those who have folded don't have to be beaten, but their cards can't be mine either.
    const folded = say(spot("4S TH AD 8C"), "bet call fold");
    expect(mineOf(folded, "p1")).toMatchObject({ toBeat: { rank: "T", who: ["p2"] }, need: "J" });
    expect(mineOf(folded, "p1").chance).toBeCloseTo(15 / 49);
  });
});

describe("betting", () => {
  it("goes round once if everybody checks", () => {
    const t = spot("4S TH 8D 9C");
    expect(kinds(t, "p1")).toEqual(["check", "bet"]);
    expect(kinds(t, "p2")).toBeNull();
    expect(viewOf(t, "p2").prompt).toBe("It is {p1}'s turn. You are next.");
    expect(viewOf(t, "p1").prompt).toBe("Check, or bet 2.");
    say(t, "check check check");
    expect(viewOf(t)).toMatchObject({ phase: "bet", turn: "p4", left: ["p4"], pot: 4 });
    say(t, "check");
    expect(viewOf(t)).toMatchObject({ phase: "look", turn: null, left: [], pot: 4 });
    expect(lines(t).slice(-2)).toEqual(["{p4} checks.", "Now look at your own card."]);
  });

  it("makes everybody else answer a bet, also those who have checked", () => {
    const t = say(spot("4S TH 8D 9C"), "check bet");
    expect(viewOf(t)).toMatchObject({ turn: "p3", left: ["p3", "p4", "p1"], pot: 6, price: 3 });
    expect(viewOf(t, "p3").prompt).toBe("2 chips to stay in.");
    expect(mineOf(t, "p3").choices).toEqual([
      { kind: "fold", cost: 0, allIn: false, label: "Fold" },
      { kind: "call", cost: 2, allIn: false, label: "Call 2" },
      { kind: "raise", cost: 4, allIn: false, label: "Raise: 4" },
    ]);
    say(t, "call fold");
    expect(viewOf(t)).toMatchObject({ turn: "p1", pot: 8 });
    say(t, "call");
    // p2 bet, so it ends before them.
    expect(viewOf(t)).toMatchObject({ phase: "look", pot: 10 });
    expect(chipsOf(t)).toEqual([27, 27, 27, 29]);
    expect(Object.values(viewOf(t).players).map((p) => p.says)).toEqual(["Call", "Bet 2", "Call", "Fold"]);
  });

  it("allows three raises and no more", () => {
    const t = say(spot("4S TH 8D"), "bet raise raise");
    expect(viewOf(t)).toMatchObject({ raises: 2, price: 7, turn: "p1", pot: 3 + 2 + 4 + 6 });
    expect(mineOf(t, "p1").owes).toBe(4);
    say(t, "raise");
    expect(viewOf(t)).toMatchObject({ raises: 3, price: 9, turn: "p2" });
    expect(kinds(t, "p2")).toEqual(["fold", "call"]);
    expect(refusal(t, "p2", "raise")).toMatch(/last raise/);
    say(t, "call call");
    expect(viewOf(t)).toMatchObject({ phase: "look", pot: 27 });
    expect(chipsOf(t)).toEqual([21, 21, 21]);
  });

  it("is over at once if only one is left", () => {
    const t = say(spot("4S TH 8D"), "bet fold fold");
    expect(viewOf(t).phase).toBe("look");
    expect(lines(t).at(-1)).toBe("Only {p1} is still in. Look at your own card.");
  });

  it("turns away what can't be said, and says why", () => {
    const t = spot("4S TH 8D 9C");
    expect(refusal(t, "p2", "check")).toBe("It isn't your turn yet.");
    expect(refusal(t, "p1", "fold")).toBe("Nobody has bet, so checking is free.");
    expect(refusal(t, "p1", "call")).toBe("Nobody has bet, so checking is free.");
    expect(refusal(t, "p1", "raise")).toBe("Nobody has bet yet. You can bet 2.");
    say(t, "bet");
    expect(refusal(t, "p2", "check")).toBe("Somebody has bet. It costs 2 to stay in.");
    expect(refusal(t, "p2", "bet")).toBe("Somebody has bet already. You can raise.");
    say(t, "fold");
    expect(refusal(t, "p2", "call")).toBe("You have folded. Wait for the next hand.");
    say(t, "call call");
    expect(refusal(t, "p1", "check")).toBe("The betting is over. Wait for the next hand.");
  });
});

describe("few chips", () => {
  it("lets somebody call with what they have, and doesn't ask them again", () => {
    const t = spot("4S TH 8D", { chips: [29, 1, 29] });
    say(t, "bet");
    expect(mineOf(t, "p2").choices).toEqual([
      { kind: "fold", cost: 0, allIn: false, label: "Fold" },
      { kind: "call", cost: 1, allIn: true, label: "Call with my last 1" },
    ]);
    expect(viewOf(t, "p2").prompt).toBe("One chip to stay in.");
    expect(refusal(t, "p2", "raise")).toMatch(/enough chips/);
    say(t, "call raise");
    expect(lines(t)).toContain("{p2} calls with everything they have: one chip.");
    expect(viewOf(t).players.p2).toMatchObject({ allIn: true, chips: 0, says: "All in" });
    expect(viewOf(t)).toMatchObject({ turn: "p1", left: ["p1"] });
    say(t, "call");
    t.pass();
    // Two each from the pot with p2's ten, and the rest between the others: an eight beats a four.
    expect(stateOf(t).outcome).toMatchObject({ won: { p2: 6, p3: 6 }, pot: 12 });
    expect(lines(t).at(-1)).toMatch(/^\{p[23]\} wins 6 with .*, \{p[23]\} gets 6 with/);
    expect(chipsOf(t)).toEqual([25, 6, 31]);
  });

  it("gives back what nobody could match, and says so", () => {
    const t = say(spot("TS 9H 3D", { chips: [2, 29, 29] }), "bet raise fold call".replace(" call", ""));
    // p1 has nothing left to answer the raise with.
    expect(viewOf(t)).toMatchObject({ phase: "look", pot: 1 + 3 + 5 });
    t.pass();
    expect(stateOf(t).outcome).toMatchObject({ won: { p1: 7 }, pot: 7, back: { who: "p2", chips: 2 }, change: { p1: 4, p2: -3, p3: -1 } });
    expect(viewOf(t).summary!.back).toEqual({ who: "p2", chips: 2 });
    expect(lines(t).slice(-2)).toEqual(["{p2} gets 2 chips back, because nobody could match them.", "{p1} wins 7 chips with a ten."]);
    expect(chipsOf(t)).toEqual([7, 27, 29]);
  });

  it("lets somebody without a chip after the ante win only the antes", () => {
    const t = say(spot("AS 9H TD 3C", { chips: [0, 29, 29, 29] }), "bet call call");
    t.pass();
    // One from each of the four for the ace, and the bets for the ten.
    expect(stateOf(t).outcome).toMatchObject({ won: { p1: 4, p3: 6 }, sorry: {} });
    expect(lines(t).at(-1)).toBe("{p3} wins 6 with a ten, {p1} gets 4 with an ace.");
  });

  it("asks nothing for folding the best card from somebody who has nothing left, and lends them ten", () => {
    // p1 bets their last two and is raised out of nothing: they stay in. p2 folds an ace with their last chip in the pot already.
    const t = spot("9S AH KD", { chips: [29, 1, 29] });
    say(t, "bet fold call");
    t.pass();
    expect(stateOf(t).outcome!.sorry).toEqual({ p2: 1 });
    t.pass();
    expect(viewOf(t).players.p2).toMatchObject({ chips: 9, lent: 10 });
  });

  it("checks by itself with a single chip", () => {
    const t = spot("4S TH 8D", { chips: [1, 29, 29] });
    expect(rules.waiting(stateOf(t))).toEqual([]);
    expect(refusal(t, "p1", "check")).toMatch(/happens by itself/);
    expect(viewOf(t, "p1")).toMatchObject({ forced: true, prompt: "With one chip you can only check.", mine: { choices: null } });
    t.pass();
    expect(viewOf(t)).toMatchObject({ turn: "p2", actions: [{ who: "p1", kind: "check" }] });
    expect(lines(t).at(-1)).toBe("{p1} has one chip left, and can only check.");
  });

  it("asks nobody who has nothing to bet with, or nobody to bet against", () => {
    // p1 and p3 have put their last chip in for the ante. There is nobody p2 could bet against.
    const t = spot("4S TH 8D", { chips: [0, 29, 0] });
    expect(viewOf(t)).toMatchObject({ phase: "look", actions: [] });
    const two = spot("4S TH 8D", { chips: [0, 29, 29] });
    expect(viewOf(two)).toMatchObject({ phase: "bet", turn: "p2", left: ["p2", "p3"] });
  });

  it("doesn't let anybody raise somebody who can't answer", () => {
    const t = say(spot("4S TH", { chips: [2, 29] }), "bet");
    expect(lines(t).at(-1)).toBe("{p1} bets 2, and that is everything.");
    expect(kinds(t, "p2")).toEqual(["fold", "call"]);
    expect(refusal(t, "p2", "raise")).toBe("Nobody else has chips left to answer a raise.");
  });

  it("brings ten more from the house, once", () => {
    const t = spot("4S TH 8D", { chips: [2, 29, 29] });
    say(t, "bet call fold");
    t.pass();
    expect(chipsOf(t)).toEqual([0, 34, 29]);
    expect(viewOf(t).players.p1).toMatchObject({ out: false, lent: 0, score: 0 });
    t.pass();
    expect(lines(t).at(-1)).toBe("The house lends {p1} 10 chips.");
    expect(viewOf(t).players.p1).toMatchObject({ playing: true, chips: 9, lent: 10, score: -1 });
    expect(allChips(stateOf(t))).toBe(2 + 29 + 29 + 3 + 10);
  });

  it("sends somebody to watch after that, and they see all the cards", () => {
    const t = spot("4S TH 8D", { chips: [2, 29, 29], change: { lent: { p1: 10, p2: 0, p3: 0 } } });
    expect(viewOf(t).players.p1.out).toBe(false);
    say(t, "bet call fold");
    // All in, but not out yet.
    expect(viewOf(t).players.p1).toMatchObject({ out: false, allIn: true });
    t.pass();
    expect(viewOf(t).players.p1).toMatchObject({ out: true, score: -10, place: 3 });
    t.pass();
    const s = stateOf(t);
    expect(Object.keys(s.cards)).toEqual(["p2", "p3"]);
    const v = viewOf(t, "p1");
    expect(v.mine).toBeUndefined();
    expect(v.prompt).toBe("You are out of chips, so you see everything.");
    expect(v.players).toMatchObject({ p1: { playing: false, card: null, out: true }, p2: { card: s.cards.p2 }, p3: { card: s.cards.p3 } });
    t.pass();
    expect(refusal(t, "p1", "check")).toMatch(/out of chips/);
    // p1 would have dealt next.
    expect(viewOf(t).dealer).toBe("p2");
  });

  it("ends the match early if only one player has anything left", () => {
    const t = spot("4S TH", { chips: [2, 29], change: { lent: { p1: 10, p2: 0 }, lying: 3 } });
    say(t, "bet call");
    t.pass();
    expect(stateOf(t).outcome).toMatchObject({ won: { p2: 9 }, last: true });
    expect(viewOf(t).summary!.next).toBeNull();
    expect(t.over).toBe(false);
    t.pass();
    expect(t.table.results).toEqual({ places: [{ id: "p2", place: 1, score: 36 }, { id: "p1", place: 2, score: -10 }], headline: "Bo wins with 36 chips" });
  });
});

describe("the showdown", () => {
  it("shows everybody their own card before anybody is paid", () => {
    const t = say(spot("4S TH 8D"), "bet call call");
    const v = viewOf(t, "p1");
    expect(v).toMatchObject({ phase: "look", prompt: "You had a four.", summary: null, mine: { card: "4S", choices: null } });
    expect(Object.values(viewOf(t).players).map((p) => p.card)).toEqual(["4S", "TH", "8D"]);
    expect(viewOf(t).prompt).toBe("Everybody sees their own card.");
    expect(chipsOf(t)).toEqual([27, 27, 27]);
    expect(t.table.clock!.total).toBe(3500);
    t.pass();
    expect(viewOf(t).phase).toBe("score");
    expect(chipsOf(t)).toEqual([27, 36, 27]);
  });

  it("pays the highest card of those still in", () => {
    const t = say(spot("KS TH 8D"), "bet call call");
    t.pass();
    const { summary } = viewOf(t);
    expect(summary).toEqual({
      line: "{p1} wins 9 chips with a king.",
      sorry: null,
      winners: ["p1"],
      alone: false,
      bluff: false,
      pot: 9,
      back: null,
      rows: [
        { id: "p1", card: "KS", folded: false, best: true, won: 9, sorry: 0, change: 6, total: 36, place: 1 },
        { id: "p2", card: "TH", folded: false, best: false, won: 0, sorry: 0, change: -3, total: 27, place: 2 },
        { id: "p3", card: "8D", folded: false, best: false, won: 0, sorry: 0, change: -3, total: 27, place: 2 },
      ],
      next: 2,
    });
    expect(t.table.clock).toMatchObject({ total: 14_000, reading: true });
    expect(viewOf(t)).toMatchObject({ pot: 0, players: { p1: { bet: 0 } } });
  });

  it("shares the pot between equal cards, whatever their suit, and leaves the odd chip for the next one", () => {
    const t = say(spot("KS KH 8D"), "check check check");
    t.pass();
    expect(stateOf(t).outcome).toMatchObject({ won: { p1: 1, p2: 1 }, pot: 3 });
    expect(lines(t).at(-1)).toBe("{p1} and {p2} have a king each and share the pot.");
    expect(viewOf(t)).toMatchObject({ pot: 1, lying: 1 });
    t.pass();
    expect(viewOf(t)).toMatchObject({ phase: "deal", pot: 4, lying: 1 });
    expect(lines(t).at(-1)).toMatch(/One chip is still|one chip is still/);
  });

  it("makes whoever folded the best card pay two more, into the next pot", () => {
    const t = say(spot("9S TH KD"), "bet call fold");
    t.pass();
    expect(stateOf(t).outcome).toMatchObject({ won: { p2: 7 }, sorry: { p3: 2 } });
    expect(lines(t).slice(-2)).toEqual(["{p2} wins 7 chips with a ten.", "{p3} folded a king, the best card of all. 2 more for the next pot."]);
    expect(chipsOf(t)).toEqual([27, 34, 27]);
    expect(viewOf(t).summary).toMatchObject({ sorry: "{p3} folded a king, the best card of all. 2 more for the next pot.", bluff: false });
    expect(viewOf(t).summary!.rows[0]).toMatchObject({ id: "p3", folded: true, best: true, sorry: 2, change: -3 });
    t.pass();
    expect(viewOf(t)).toMatchObject({ pot: 5, lying: 2 });
    expect(lines(t).at(-1)).toMatch(/2 chips are still lying there/);
  });

  it("knows a bluff when it sees one", () => {
    const t = say(spot("2S TH KD"), "bet fold fold");
    t.pass();
    expect(viewOf(t).summary).toMatchObject({ alone: true, bluff: true, line: "Everybody else folded, and {p1} takes 5 chips with a two.", winners: ["p1"] });
    // Their own bet is among those five.
    expect(chipsOf(t)).toEqual([32, 29, 27]);
    const honest = say(spot("AS TH KD"), "bet fold fold");
    honest.pass();
    expect(viewOf(honest).summary).toMatchObject({ alone: true, bluff: false, sorry: null });
  });

  it("makes both pay if two people fold an ace", () => {
    const t = say(spot("9S AH 3D AD"), "bet fold fold fold");
    t.pass();
    expect(stateOf(t).outcome).toMatchObject({ won: { p1: 6 }, sorry: { p2: 2, p4: 2 }, alone: true });
    expect(lines(t).at(-1)).toBe("{p2} and {p4} folded an ace, the best card of all. 4 more for the next pot.");
    expect(viewOf(t)).toMatchObject({ lying: 4, summary: { bluff: true } });
  });

  it("tells whoever has folded what that may cost, and nothing they need", () => {
    const t = say(spot("9S AH 3D AD"), "bet fold");
    expect(mineOf(t, "p2").hint).toBe("You folded. If yours was the best card of all, it costs 2 more.");
  });

  it("lets somebody who checked raise the bet that follows", () => {
    const t = say(spot("9S TH 3D"), "check bet fold raise");
    expect(viewOf(t)).toMatchObject({ turn: "p2", left: ["p2"], price: 5, raises: 1, pot: 3 + 2 + 4 });
    say(t, "call");
    t.pass();
    expect(chipsOf(t)).toEqual([25, 36, 29]);
  });

  it("counts a shared best card as the best too", () => {
    const t = say(spot("KS KH 8D"), "bet fold call");
    t.pass();
    expect(stateOf(t).outcome).toMatchObject({ won: { p1: 7 }, sorry: { p2: 2 } });
  });

  it("takes no more than somebody has", () => {
    const t = say(spot("9S TH KD", { chips: [29, 29, 1] }), "bet call fold");
    t.pass();
    expect(stateOf(t).outcome!.sorry).toEqual({ p3: 1 });
    expect(chipsOf(t)[2]).toBe(0);
  });

  it("has no next pot after the last hand, so the winner gets it all", () => {
    const t = say(spot("9S TH KD", { change: { handNo: 10 } }), "bet call fold");
    t.pass();
    expect(stateOf(t).outcome).toMatchObject({ last: true, sorry: { p3: 2 } });
    expect(chipsOf(t)).toEqual([27, 36, 27]);
    expect(lines(t).at(-1)).toBe("{p3} folded a king, the best card of all. 2 more for the winner.");
    // Shared, with an odd chip: it goes to the first of them from the dealer's left.
    const odd = say(spot("KS KH 8D", { change: { handNo: 10 } }), "check check check");
    odd.pass();
    expect(chipsOf(odd)).toEqual([31, 30, 29]);
    expect(potOf(stateOf(odd))).toBe(0);
  });
});

describe("the match", () => {
  it.each([6, 10, 15])("lasts %i hands, and the deal moves round", (hands) => {
    const t = table(4, { hands }, 3).play();
    const s = stateOf(t);
    expect(s.handNo).toBe(hands);
    expect(s.dealer).toBe(s.order[(hands - 1) % 4]);
    for (const { id, score } of t.table.results!.places) expect(score).toBe(s.chips[id] - s.lent[id]);
  });

  it("lets the last hand be seen before it is over", () => {
    const t = say(spot("9S TH 8D", { change: { handNo: 10 } }), "bet call call");
    t.pass();
    expect(viewOf(t)).toMatchObject({ phase: "score", summary: { next: null } });
    expect(t.over).toBe(false);
    t.pass();
    expect(t.table.results).toMatchObject({ headline: "Bo wins with 36 chips" });
    expect(viewOf(t)).toMatchObject({ phase: "over", summary: { next: null } });
  });

  it("shares first place", () => {
    const t = table(3);
    const end = rules.results({ ...stateOf(t), phase: "over", chips: { p1: 40, p2: 30, p3: 30 }, lent: { p1: 10, p2: 0, p3: 10 } }, t.view(null).seats)!;
    expect(end).toMatchObject({ headline: "Ana and Bo share the win with 30 chips", places: [{ place: 1 }, { place: 1 }, { id: "p3", place: 3, score: 20 }] });
  });
});

describe("the clock", () => {
  it("only runs if the host wants one, and never bets for whoever is late", () => {
    const free = spot("4S TH 8D 9C");
    expect(free.table.clock).toBeNull();
    for (let seed = 1; seed <= 20; seed++) {
      const t = table(4, { clock: 25 }, seed);
      t.pass();
      expect(t.table.clock!.total).toBe(25_000);
      for (let i = 0; i < 60 && !t.over; i++) t.pass();
      expect(stateOf(t).actions.every((a) => a.kind === "check")).toBe(true);
    }
  });

  it("answers a bet for them, but doesn't raise", () => {
    // Everybody else has next to nothing, so it would be a fine moment.
    const t = say(spot("KS 2H 3D"), "bet");
    t.skip();
    expect(stateOf(t).actions.at(-1)).toMatchObject({ who: "p2" });
    expect(["call", "fold"]).toContain(stateOf(t).actions.at(-1)!.kind);
    expect(lines(t)).toContain("The table decides for {p2}.");
  });

  it("gives every moment a label of its own", () => {
    const t = table(4, {}, 9).play();
    expect(new Set(t.steps).size).toBe(t.steps.length);
  });
});

describe("the computer", () => {
  const ask = (t: TestTable, me: PlayerId, rng = () => 0.5) => rules.bot(viewOf(t, me), me, rng, t.info()) as Move | null;

  it("bets when there is nothing to be afraid of, and folds before an ace", () => {
    expect(ask(spot("9S 2H 3D 4C"), "p1")).toEqual({ type: "bet" });
    expect(ask(spot("9S AH 5D 4C"), "p1")).toEqual({ type: "check" });
    expect(ask(say(spot("9S 8H AD AC"), "check check bet"), "p4", () => 0)).not.toEqual({ type: "raise" });
    expect(ask(say(spot("4S 8H AD 3C"), "bet"), "p2")).toEqual({ type: "fold" });
    // Two aces, and one of them has just bet. There is no scaring that one off.
    expect(ask(say(spot("AS 8H AD 3C"), "bet"), "p2")).toEqual({ type: "fold" });
  });

  it("reads the others: they can see what it can't", () => {
    const mean = (t: TestTable, me: PlayerId) => beliefs(viewOf(t, me), me).reduce((sum, x) => sum + x.value * x.chance, 0);
    // p2 can see a four and a five and the card of p4, and folds. That was not the four.
    const fold = mean(say(spot("4S 9H 5D 7C"), "bet fold call"), "p4");
    const raise = mean(say(spot("4S 9H 5D 7C"), "bet raise call"), "p4");
    const nothing = mean(spot("4S 9H 5D 7C"), "p4");
    expect(fold).toBeGreaterThan(nothing + 0.5);
    expect(raise).toBeLessThan(nothing - 0.5);
    // The chances add up, and a card that lies there four times isn't mine.
    const chances = beliefs(viewOf(spot("4S 9H 9D 9C 9S"), "p1"), "p1");
    expect(chances.reduce((sum, x) => sum + x.chance, 0)).toBeCloseTo(1);
    expect(chances.find((x) => x.value === 9)!.chance).toBe(0);
  });

  it("has nothing to say when it isn't its turn", () => {
    expect(ask(spot("4S TH 8D"), "p2")).toBeNull();
  });

  it("beats people who press just anything", () => {
    let won = 0;
    let gain = 0;
    const n = 80;
    for (let seed = 1; seed <= n; seed++) {
      const t = table(4, {}, seed, seed);
      while (!t.over) {
        const [id] = rules.waiting(stateOf(t));
        if (!id) t.pass();
        else t.move(id, id === "p1" ? ask(t, id, t.rng) : { type: pickOne(kinds(t, id)!, t.rng) });
      }
      const mine = t.table.results!.places.find((p) => p.id === "p1")!;
      if (mine.place === 1) won++;
      gain += (mine.score! - CHIPS) / n;
    }
    // One in four would be luck.
    expect(won / n).toBeGreaterThan(0.38);
    expect(gain).toBeGreaterThan(6);
  });
});

/* ------------------------------------------------------------------ */

describe("whole games", () => {
  /** Plays a game to the end, calling `look` after every single move. With `wild` people press just anything. */
  function run(t: TestTable, look: (t: TestTable) => void, wild = false): TestTable {
    look(t);
    for (let i = 0; i < 6000 && !t.over; i++) {
      const id = rules.waiting(stateOf(t))[0];
      if (id) t.move(id, wild ? { type: pickOne(kinds(t, id)!, t.rng) } : rules.bot(viewOf(t, id), id, t.rng, t.info()));
      else if (!t.pass()) throw new Error(`stuck at ${t.step}`);
      look(t);
    }
    expect(t.over).toBe(true);
    return t;
  }

  /** Some 5,000 hands. */
  it("never lose or double a chip or a card, and pay the right people", () => {
    let loans = 0;
    let outs = 0;
    let sorry = 0;
    let layers = 0;
    for (let seed = 1; seed <= 500; seed++) {
      const people = 2 + (seed % 7);
      const t = run(
        table(people, { hands: seed % 5 ? 10 : 15 }, seed, seed),
        (now) => {
          const s = stateOf(now);
          const lent = Object.values(s.lent).reduce((a, b) => a + b, 0);
          if (allChips(s) !== CHIPS * people + lent) throw new Error(`there are ${allChips(s)} chips at ${now.step}`);
          if (Object.values(s.chips).some((n) => n < 0)) throw new Error(`somebody has less than nothing at ${now.step}`);
          const cards = Object.values(s.cards);
          if (new Set(cards).size !== cards.length || cards.length < 2 || cards.some((c) => !pack().includes(c))) throw new Error(`the cards are wrong at ${now.step}`);
          if (s.price > 9 || s.raises > 3) throw new Error(`the betting got out of hand at ${now.step}`);
          if (s.phase !== "score") return;
          // The best card of those still in always gets something.
          const { won, change } = s.outcome!;
          const inIt = Object.keys(s.cards).filter((id) => !s.folded.includes(id));
          const most = Math.max(...inIt.map((id) => rankValue(s.cards[id])));
          for (const id of inIt) if (rankValue(s.cards[id]) === most && !won[id]) throw new Error(`${id} got nothing for the best card at ${now.step}`);
          for (const id of Object.keys(won)) if (s.folded.includes(id)) throw new Error(`${id} folded and won at ${now.step}`);
          if (Object.keys(won).length > 1) layers++;
          if (Object.keys(s.outcome!.sorry).length) sorry++;
          const sum = Object.values(change).reduce((a, b) => a + b, 0);
          if (Math.abs(sum) > 40) throw new Error(`the changes don't add up at ${now.step}`);
        },
        seed % 3 !== 0,
      );
      loans += Object.values(stateOf(t).lent).filter(Boolean).length;
      outs += Object.values(viewOf(t).players).filter((p) => p.out).length;
    }
    // Everything has come up often enough.
    expect(loans).toBeGreaterThan(50);
    expect(outs).toBeGreaterThan(10);
    expect(sorry).toBeGreaterThan(200);
    expect(layers).toBeGreaterThan(100);
  });

  it("allow exactly what the phones offer, to everybody and at any time", () => {
    const every: Kind[] = ["check", "bet", "call", "raise", "fold"];
    for (let seed = 1; seed <= 20; seed++) {
      run(
        table(2 + (seed % 5), {}, seed),
        (t) => {
          if (t.over) return;
          for (const id of stateOf(t).order) {
            const allowed = every.filter((type) => {
              const saved = t.table;
              const { ok } = t.move(id, { type }, { quiet: true });
              t.table = saved;
              return ok;
            });
            expect(allowed.sort()).toEqual([...(viewOf(t, id).mine?.choices ?? [])].map((c) => c.kind).sort());
          }
        },
        true,
      );
    }
  });

  /** Everything that reaches one phone: its own view, what a TV would have been sent, and what the hub tells everybody. */
  const phone = (t: TestTable, me: PlayerId) => JSON.stringify([t.view(me), t.step, rules.waiting(stateOf(t)), rules.scores!(stateOf(t))]);

  it("never let anybody find out about their own card before the showdown", () => {
    let looked = 0;
    for (let seed = 1; seed <= 25; seed++) {
      run(
        table(2 + (seed % 7), {}, seed),
        (t) => {
          const s = stateOf(t);
          if (s.phase !== "deal" && s.phase !== "bet") return;
          for (const me of Object.keys(s.cards)) {
            const seen = phone(t, me);
            // Not in any form: not as a card, and not in anything that would be different with another one.
            expect(seen).not.toContain(`"${s.cards[me]}"`);
            const other = pickOne(shuffle(pack(), seededRng(looked)).filter((c) => !Object.values(s.cards).includes(c)), t.rng);
            const saved = t.table.state;
            t.table.state = { ...s, cards: { ...s.cards, [me]: other } };
            expect(phone(t, me)).toBe(seen);
            t.table.state = saved;
            looked++;
          }
        },
        seed % 2 === 0,
      );
    }
    expect(looked).toBeGreaterThan(2000);
  });

  it("have no card at all in what is sent to everybody before the showdown", () => {
    const cardsIn = (x: unknown): Card[] => JSON.stringify(x).match(/"[2-9TJQKA][SHCD]"/g) ?? [];
    for (let seed = 1; seed <= 20; seed++) {
      run(table(2 + (seed % 7), {}, seed), (t) => {
        const { phase } = stateOf(t);
        const open = phase !== "deal" && phase !== "bet";
        expect(cardsIn(viewOf(t)).length > 0).toBe(open);
        // Nor one in words: the news and the prompt say nothing of a rank.
        if (!open) expect(JSON.stringify([viewOf(t).prompt, viewOf(t).news.at(-1)])).not.toMatch(/\b(two|three|four|five|six|seven|eight|nine|ten|jack|queen|king|ace)\b/);
      });
    }
  });
});
