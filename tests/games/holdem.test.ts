import { describe, expect, it } from "vitest";
import { cardName, pack, RANKS, rankValue, shuffled, suitOf, without, type Card } from "@/cards/cards";
import { pickOne, randInt, seededRng, shuffle, type Rng } from "@/game/rng";
import { blindsAt, contenders, handsPerLevel, potsOf, split, type State } from "@/games/holdem/betting";
import { betterShare, chooseMove, strengthOf } from "@/games/holdem/bot";
import { bestHand, decider, KINDS, LADDER, rate } from "@/games/holdem/hands";
import meta from "@/games/holdem/meta";
import { chancesOf } from "@/games/holdem/odds";
import rules, { type Move, type View } from "@/games/holdem/rules";
import type { Options, PlayerId } from "@/hub/contract";
import { pocketMeta } from "@/hub/facts";
import { TestTable } from "../hub/harness";

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

/** A table of people without computer players. p1 deals the first hand, so p2 and p3 put in the blinds. */
function table(opts: { people?: number; options?: Options; seed?: number; gameNo?: number } = {}): TestTable {
  return new TestTable(meta, rules, { people: 4, bots: 0, ...opts });
}

const stateOf = (t: TestTable) => t.table.state as State;
const viewOf = (t: TestTable, me: PlayerId | null = null) => t.view(me).view as View;
const lines = (t: TestTable) => stateOf(t).news.map((x) => x.text);
const mine = (t: TestTable) => viewOf(t, stateOf(t).turn).mine!.choices!;

/** "AS KD" */
const cards = (text: string): Card[] => (text ? text.split(" ") : []);

interface Setup {
  /** Two cards for each player, in seat order: "AS AD". */
  hands: string[];
  /** The five cards that will come out, in that order. */
  board?: string;
  /** Before the blinds. 1,000 each if left out. */
  chips?: number[];
  loans?: number[];
  handNo?: number;
  options?: Options;
  /** p1 if left out. */
  dealer?: PlayerId;
}

/**
 * A hand laid out on purpose. The hub deals it like any other, blinds and all,
 * and then the cards are exchanged for the ones we want.
 */
function hand(o: Setup): TestTable {
  const people = o.hands.length;
  const t = table({ people, options: o.options });
  const s = stateOf(t);
  const before = { p1: `p${people}`, p2: "p1", p3: "p2", p4: "p3" }[o.dealer ?? "p1"]!;
  const per = (list: number[] | undefined, other: number) => Object.fromEntries(s.order.map((id, i) => [id, list?.[i] ?? other]));
  t.table.state = { ...s, phase: "won", handNo: (o.handNo ?? 2) - 1, dealer: before, chips: per(o.chips, 1000), loans: per(o.loans, 0) } satisfies State;
  t.skip();
  const dealt = stateOf(t);
  const holes = o.hands.map(cards);
  const board = cards(o.board ?? "2C 7D 9H JC 3S");
  const rest = without(pack(), [...holes.flat(), ...board]);
  t.table.state = { ...dealt, cards: Object.fromEntries(dealt.order.map((id, i) => [id, holes[i]])), deck: [...rest, ...board.reverse()] };
  t.pass();
  return t;
}

/** Plays these moves, whoever's turn it is: "call", "fold", "check", or a number to bet or raise to. Waits for the next cards in between. */
function act(t: TestTable, ...moves: ("call" | "fold" | "check" | number)[]): TestTable {
  for (const move of moves) {
    while (viewOf(t).phase === "close") t.pass();
    expect(viewOf(t).phase).toBe("bet");
    t.move(stateOf(t).turn, typeof move === "number" ? { type: "raise", to: move } : { type: move });
  }
  return t;
}

/** Lets time pass until this phase. */
function until(t: TestTable, phase: State["phase"]): TestTable {
  for (let i = 0; i < 30 && viewOf(t).phase !== phase; i++) t.pass();
  expect(viewOf(t).phase).toBe(phase);
  return t;
}

function refusal(t: TestTable, me: PlayerId, move: unknown): string {
  const before = JSON.stringify(t.table.state);
  const res = t.move(me, move, { quiet: true });
  expect(JSON.stringify(t.table.state)).toBe(before);
  return res.ok ? "it was allowed" : res.message;
}

const chipsOf = (t: TestTable) => Object.values(stateOf(t).chips);

/* ------------------------------------------------------------------ */
/* A second opinion on poker hands, slow and simple                    */
/* ------------------------------------------------------------------ */

/** Five cards, as a list that compares from left to right. */
function judge(five: readonly Card[]): number[] {
  const values = five.map(rankValue).sort((a, b) => b - a);
  const groups = [...new Set(values)].map((v) => ({ v, n: values.filter((x) => x === v).length })).sort((a, b) => b.n - a.n || b.v - a.v);
  const shape = groups.map((g) => g.n).join("");
  const ranks = groups.map((g) => g.v);
  const flush = five.every((c) => suitOf(c) === suitOf(five[0]));
  const wheel = values.join() === "14,5,4,3,2";
  const straight = shape === "11111" && (wheel || values[0] - values[4] === 4);
  const top = wheel ? [5] : [values[0]];
  if (straight && flush) return [8, ...top];
  if (shape === "41") return [7, ...ranks];
  if (shape === "32") return [6, ...ranks];
  if (flush) return [5, ...ranks];
  if (straight) return [4, ...top];
  if (shape === "311") return [3, ...ranks];
  if (shape === "221") return [2, ...ranks];
  if (shape === "2111") return [1, ...ranks];
  return [0, ...ranks];
}

function compare(a: readonly number[], b: readonly number[]): number {
  for (let i = 0; i < Math.max(a.length, b.length); i++) if ((a[i] ?? 0) !== (b[i] ?? 0)) return Math.sign((a[i] ?? 0) - (b[i] ?? 0));
  return 0;
}

/** Tries all 21 ways to leave two of the seven cards out. */
function bruteForce(seven: readonly Card[]): number[] {
  let best: number[] = [-1];
  for (let i = 0; i < seven.length; i++) {
    for (let j = i + 1; j < seven.length; j++) {
      const five = judge(seven.filter((_, k) => k !== i && k !== j));
      if (compare(five, best) > 0) best = five;
    }
  }
  return best;
}

/* ------------------------------------------------------------------ */

describe("what a hand is worth", () => {
  const says = (text: string) => bestHand(cards(text)).name;

  it("names every kind of hand in plain words", () => {
    expect(says("AS KS QS JS TS 2D 3C")).toBe("a royal flush");
    expect(says("9H 8H 7H 6H 5H AS AD")).toBe("a straight flush, five to nine");
    expect(says("9S 9H 9D 9C KS KD 2C")).toBe("four nines");
    expect(says("KS KD KC 4H 4S 9D 2C")).toBe("a full house, three kings and two fours");
    expect(says("AH 9H 7H 4H 2H KS KD")).toBe("a flush, ace high");
    expect(says("9S 8D 7C 6H 5S KD KC")).toBe("a straight, five to nine");
    expect(says("6S 6D 6C AH 9S 4D 2C")).toBe("three sixes");
    expect(says("KS KD 4C 4H 9S 7D 2C")).toBe("two pairs, kings and fours");
    expect(says("KS KD AC 9H 7S 5D 2C")).toBe("a pair of kings");
    expect(says("AS QD TC 8H 6S 4D 2C")).toBe("ace high");
  });

  it("shows which five cards count, most important first", () => {
    const five = (text: string) => bestHand(cards(text)).five.join(" ");
    expect(five("KS 4C KD 4H AS 7D 2C")).toBe("KS KD 4C 4H AS");
    expect(five("2S 9D KC 9H 9S KD QC")).toBe("9D 9H 9S KC KD");
    expect(five("7S 7H AC KD 9C 4D 2C")).toBe("7S 7H AC KD 9C");
    expect(five("5S 4D 3C 2H AS KD KC")).toBe("5S 4D 3C 2H AS");
    expect(five("QH 9H 7H 4H 2H 3H AS")).toBe("QH 9H 7H 4H 3H");
    // Two sixes would do equally well. The player's own comes first, so that they see their card count.
    expect(five("6D 2C 6S 7S 8D 9C TH")).toBe("TH 9C 8D 7S 6D");
  });

  it("knows the odd ones", () => {
    // An ace is low in ace to five, and that is the lowest straight.
    expect(says("AS 2D 3C 4H 5S 9D KC")).toBe("a straight, ace to five");
    expect(rate(cards("AS 2D 3C 4H 5S 9D KC"))).toBeLessThan(rate(cards("2S 3D 4C 5H 6S 9D KC")));
    expect(says("AD 2D 3D 4D 5D KS KC")).toBe("a straight flush, ace to five");
    // It doesn't go round the corner.
    expect(says("QS KD AC 2H 3S 8D 7C")).toBe("ace high");
    // Two threes of a kind make a full house, three pairs only count two.
    expect(says("8S 8D 8C 5H 5S 5D 2C")).toBe("a full house, three eights and two fives");
    expect(says("8S 8D 5H 5S 3D 3C AC")).toBe("two pairs, eights and fives");
    expect(bestHand(cards("8S 8D 5H 5S 3D 3C 2C")).five).toEqual(cards("8S 8D 5H 5S 3D"));
    // A flush and a straight that aren't the same cards don't make a straight flush.
    expect(says("9H 8H 7H 6H 5S 2H KD")).toBe("a flush, nine high");
    // The straight flush counts, also if there is a higher card of the suit.
    expect(says("KH 9H 8H 7H 6H 5H AD")).toBe("a straight flush, five to nine");
  });

  it("works with the two cards of the first round", () => {
    expect(bestHand(cards("KS KD"))).toEqual({ kind: "pair", name: "a pair of kings", five: cards("KS KD") });
    expect(says("AS 7D")).toBe("ace high");
  });

  it("lets the next card decide, and never the suit", () => {
    expect(rate(cards("KS KD AC 9H 7S"))).toBeGreaterThan(rate(cards("KH KC QC 9S 7D")));
    expect(rate(cards("KS KD AC 9H 7S"))).toBe(rate(cards("KH KC AD 9S 7D")));
    expect(decider(cards("KS KD AC 9H 7S"), cards("KH KC QC 9S 7D"))).toBe("ace over queen");
    expect(decider(cards("KS KD AC 9H 7S"), cards("KH KC AD 9S 7D"))).toBeNull();
    expect(decider(cards("KS KD AC 9H 7S"), cards("QH QC AD 9S 7D"))).toBeNull();
  });

  it("has a ladder for beginners in the right order", () => {
    expect(LADDER.map((rung) => rung.kind)).toEqual([...KINDS].reverse());
    for (const rung of LADDER) {
      expect(bestHand(rung.example).kind).toBe(rung.kind);
      expect(bestHand(rung.example).five).toEqual(rung.example);
    }
    const rates = LADDER.map((rung) => rate(rung.example));
    expect(rates).toEqual([...rates].sort((a, b) => b - a));
  });

  it("agrees with trying out every five of the seven cards", () => {
    const rng = seededRng(52);
    const kinds = new Set<number>();
    // A short pack gives many more of the rare hands than a full one.
    const packs = [pack(), pack({ ranks: RANKS.slice(6) }), pack({ ranks: ["2", "3", "4", "5", "6", "A"] })];
    let last = { rate: 0, brute: [0] };
    for (let i = 0; i < 6000; i++) {
      const seven = shuffled(packs[i % 3], rng).slice(0, 7);
      const now = { rate: rate(seven), brute: bruteForce(seven) };
      expect(Math.sign(now.rate - last.rate), `${seven}`).toBe(compare(now.brute, last.brute));
      // The five cards that are shown are worth as much as all seven.
      if (i % 5 === 0) expect(compare(judge(bestHand(seven).five), now.brute), `${seven}`).toBe(0);
      kinds.add(now.brute[0]);
      last = now;
    }
    expect(kinds.size).toBe(9);
  });

  it("finds as many of each kind as there are, in every hand of five from three suits", () => {
    // 13 ranks and 39 cards. There is no four of a kind, and the rest can be counted by hand.
    const counted: Record<string, number> = {};
    const three = pack().filter((c) => suitOf(c) !== "D");
    const n = three.length;
    for (let a = 0; a < n; a++)
      for (let b = a + 1; b < n; b++)
        for (let c = b + 1; c < n; c++)
          for (let d = c + 1; d < n; d++)
            for (let e = d + 1; e < n; e++) {
              const kind = KINDS[Math.floor(rate([three[a], three[b], three[c], three[d], three[e]]) / 15 ** 5)];
              counted[kind] = (counted[kind] ?? 0) + 1;
            }
    expect(counted).toEqual({
      "straight-flush": 3 * 10,
      house: 13 * 12 * 3,
      flush: 3 * 1287 - 30,
      straight: 10 * 3 ** 5 - 30,
      three: 13 * 66 * 9,
      pairs: 78 * 9 * 11 * 3,
      pair: 13 * 3 * 220 * 27,
      high: (1287 - 10) * (3 ** 5 - 3),
    });
  });
});

describe("the blinds", () => {
  it("are put in by the two players after the dealer, and the next one speaks first", () => {
    const t = table();
    expect(viewOf(t)).toMatchObject({ phase: "deal", handNo: 1, hands: 10, dealer: "p1", smallBlind: "p2", bigBlind: "p3", blinds: { small: 10, big: 20 }, pot: 30, high: 20 });
    expect(t.table.clock!.total).toBe(2000);
    expect(lines(t)).toEqual(["{p2} and {p3} put in the blinds, 10 and 20."]);
    expect(viewOf(t).players.p2).toMatchObject({ chips: 990, bet: 10, cards: 2, did: { what: "small", text: "Small blind" } });
    expect(viewOf(t).players.p3).toMatchObject({ chips: 980, bet: 20, did: { what: "big", text: "Big blind" } });
    t.pass();
    expect(viewOf(t)).toMatchObject({ phase: "bet", turn: "p4", prompt: "{p4} needs 20 to stay in." });
    expect(viewOf(t, "p4").prompt).toBe("20 to stay in. There is 30 in the pot.");
  });

  it("are different with two players: the dealer has the small one, speaks first before the flop and last after it", () => {
    const t = hand({ hands: ["AS AD", "KS KD"] });
    expect(viewOf(t)).toMatchObject({ dealer: "p1", smallBlind: "p1", bigBlind: "p2", turn: "p1" });
    act(t, "call");
    expect(viewOf(t).turn).toBe("p2");
    act(t, "check");
    until(t, "bet");
    expect(viewOf(t)).toMatchObject({ street: "flop", turn: "p2" });
    act(t, "check");
    expect(viewOf(t).turn).toBe("p1");
  });

  it("let the big blind raise when everybody has only called", () => {
    const t = act(hand({ hands: ["AS AD", "KS KD", "QS QD"] }), "call", "call");
    expect(viewOf(t)).toMatchObject({ phase: "bet", turn: "p3" });
    expect(mine(t)).toMatchObject({ check: true, call: 0, fold: false, raise: { word: "raise", min: 40, max: 1000 } });
    act(t, 60);
    expect(viewOf(t).turn).toBe("p1");
  });

  it("go up every three hands in a match of ten, and at a pace that suits the others", () => {
    const small = (hands: number) => Array.from({ length: hands || 25 }, (_, i) => blindsAt(hands, i + 1).small);
    expect(small(10)).toEqual([10, 10, 10, 20, 20, 20, 50, 50, 50, 100]);
    expect(small(6)).toEqual([10, 10, 20, 20, 50, 50]);
    expect(small(20)).toEqual([10, 10, 10, 10, 10, 20, 20, 20, 20, 20, 50, 50, 50, 50, 50, 100, 100, 100, 100, 100]);
    expect(small(0).slice(18)).toEqual([1000, 1000, 1000, 2000, 2000, 2000, 5000]);
    expect(handsPerLevel(0)).toBe(3);
    for (let handNo = 1; handNo < 60; handNo++) expect(blindsAt(0, handNo).big).toBe(blindsAt(0, handNo).small * 2);
  });

  it("are announced, before and when they go up", () => {
    expect(viewOf(table()).nextBlinds).toEqual({ small: 20, big: 40, handNo: 4 });
    const t = hand({ hands: ["AS AD", "KS KD", "QS QD"], handNo: 4 });
    expect(lines(t).at(-1)).toBe("The blinds go up. {p2} and {p3} put in 20 and 40.");
    const last = hand({ hands: ["AS AD", "KS KD", "QS QD"], handNo: 10 });
    expect(viewOf(last)).toMatchObject({ last: true, nextBlinds: null });
    expect(lines(last).at(-1)).toBe("Last hand. The blinds go up. {p2} and {p3} put in 100 and 200.");
    expect(viewOf(hand({ hands: ["AS AD", "KS KD"], handNo: 8 })).nextBlinds).toEqual({ small: 100, big: 200, handNo: 10 });
    expect(viewOf(hand({ hands: ["AS AD", "KS KD"], handNo: 28, options: { hands: 0 } })).nextBlinds).toBeNull();
  });

  it("take what is there from somebody who can't pay all of it, and still cost the others the full price", () => {
    const t = hand({ hands: ["AS AD", "KS KD", "QS QD", "JS JD"], chips: [1000, 1000, 10, 1000] });
    expect(viewOf(t).players.p3).toMatchObject({ chips: 0, bet: 10, status: "allin", did: { what: "big", text: "All in" } });
    // The line says what they really put in.
    expect(lines(t).at(-1)).toBe("{p2} and {p3} put in the blinds, 10 and 10. That is everything {p3} had left.");
    expect(mine(t)).toMatchObject({ call: 20, raise: { min: 40 } });
  });

  it("move round with the deal, and skip whoever is out", () => {
    const t = table({ options: { hands: 6 }, seed: 4 });
    t.table.state = { ...stateOf(t), out: { p2: 1 }, chips: { p1: 1000, p2: 0, p3: 1000, p4: 1000 }, phase: "won" };
    t.skip();
    expect(viewOf(t)).toMatchObject({ dealer: "p3", smallBlind: "p4", bigBlind: "p1" });
    expect(viewOf(t).players.p2).toMatchObject({ status: "out", cards: 0 });
    expect(viewOf(t, "p2").mine).toEqual({ cards: [], best: null, price: null, choices: null });
    expect(refusal(t, "p2", { type: "check" })).toMatch(/out of credit/);
  });

  it("start with somebody else in the next game of the evening", () => {
    expect(viewOf(table({ gameNo: 2 })).dealer).toBe("p2");
    expect(viewOf(table({ gameNo: 5 })).dealer).toBe("p1");
  });
});

describe("betting", () => {
  const four = () => hand({ hands: ["AS AD", "KS KD", "QS QD", "JS JD"] });

  it("goes round until everybody has answered the highest bet", () => {
    const t = act(four(), "call", 60, "call");
    expect(viewOf(t)).toMatchObject({ turn: "p3", high: 60, pot: 20 + 60 + 60 + 20 });
    act(t, "fold");
    expect(viewOf(t).turn).toBe("p4");
    act(t, "call");
    expect(viewOf(t)).toMatchObject({ phase: "close", turn: null, pot: 200, pots: [] });
    expect(t.table.clock!.total).toBe(1400);
    expect(lines(t).slice(-5)).toEqual(["{p4} calls 20.", "{p1} raises to 60.", "{p2} calls 50.", "{p3} folds.", "{p4} calls 40."]);
    expect(viewOf(t).players.p1.did).toEqual({ what: "raise", text: "Raise to 60" });
    t.pass();
    // The bets are swept into the middle and the first player after the dealer who is still in begins.
    expect(viewOf(t)).toMatchObject({ phase: "bet", street: "flop", turn: "p2", high: 0, pot: 200, pots: [{ amount: 200, who: ["p1", "p2", "p4"] }] });
    expect(viewOf(t).board).toEqual(cards("2C 7D 9H"));
    expect(lines(t).at(-1)).toBe("The flop: two of clubs, seven of diamonds, nine of hearts.");
    expect(viewOf(t).players.p1).toMatchObject({ chips: 940, bet: 0, did: null });
  });

  it("moves on when everybody checks, one card at a time", () => {
    const t = act(four(), "call", "call", "call", "check", "check", "check", "check", "check");
    until(t, "bet");
    expect(viewOf(t)).toMatchObject({ street: "turn", board: cards("2C 7D 9H JC") });
    expect(lines(t).at(-1)).toBe("The turn is the jack of clubs.");
    act(t, "check", "check", "check", "check");
    until(t, "bet");
    expect(viewOf(t)).toMatchObject({ street: "river", board: cards("2C 7D 9H JC 3S") });
    expect(lines(t).at(-1)).toBe("The river is the three of spades.");
    act(t, "check", "check", "check", "check");
    until(t, "showdown");
  });

  it("asks for a raise at least as big as the one before", () => {
    const t = four();
    expect(mine(t).raise).toMatchObject({ word: "raise", min: 40, max: 1000 });
    expect(refusal(t, "p4", { type: "raise", to: 30 })).toBe("Make it at least 40.");
    // To 100 is a raise of 80, so the next is to 180 at least.
    act(t, 100);
    expect(mine(t).raise!.min).toBe(180);
    expect(refusal(t, "p1", { type: "raise", to: 170 })).toBe("Make it at least 180.");
    act(t, 180, 300);
    // From 180 to 300 is 120 more.
    expect(mine(t).raise!.min).toBe(420);
  });

  it("starts each round with the big blind as the smallest bet", () => {
    const t = act(four(), 100, "call", "call", "call");
    until(t, "bet");
    expect(mine(t).raise).toMatchObject({ word: "bet", min: 20, max: 900 });
    act(t, 50);
    expect(lines(t).at(-1)).toBe("{p2} bets 50.");
    expect(viewOf(t).players.p2.did).toEqual({ what: "bet", text: "Bet 50" });
    expect(mine(t).raise).toMatchObject({ word: "raise", min: 100 });
  });

  it("counts in tens, and nobody can bet more than they have", () => {
    const t = four();
    expect(refusal(t, "p4", { type: "raise", to: 45 })).toBe("The smallest chip is 10. Try 50.");
    expect(refusal(t, "p4", { type: "raise", to: 41 })).toBe("The smallest chip is 10. Try 40.");
    expect(refusal(t, "p4", { type: "raise", to: 1010 })).toBe("You have 1,000 at the most.");
    expect(refusal(t, "p4", { type: "raise", to: -50 })).toMatch(/didn't make sense/);
    expect(refusal(t, "p4", { type: "raise", to: 60.5 })).toMatch(/didn't make sense/);
  });

  it("offers handy sizes, all of them allowed", () => {
    // 30 in the pot and 20 to call: the pot is then 50, on top of the 20 to match.
    expect(mine(four()).raise).toEqual({
      word: "raise",
      min: 40,
      max: 1000,
      step: 10,
      picks: [
        { label: "The least", to: 40 },
        { label: "Half the pot", to: 50 },
        { label: "The pot", to: 70 },
        { label: "All in", to: 1000 },
      ],
    });
    const short = hand({ hands: ["AS AD", "KS KD", "QS QD", "JS JD"], chips: [1000, 1000, 1000, 30] });
    expect(mine(short).raise).toMatchObject({ min: 30, max: 30, picks: [{ label: "All in", to: 30 }] });
    expect(refusal(short, "p4", { type: "raise", to: 20 })).toBe("You can only go all in, with 30.");
  });

  it("turns down what makes no sense, and says what to do instead", () => {
    const t = four();
    expect(refusal(t, "p4", { type: "check" })).toBe("You can't check, because staying in costs 20. Call, raise or fold.");
    expect(refusal(t, "p2", { type: "call" })).toBe("It isn't your turn yet.");
    act(t, "fold");
    expect(refusal(t, "p4", { type: "call" })).toBe("You have folded. You are back in with the next hand.");
    act(t, "call", "call");
    expect(refusal(t, "p3", { type: "fold" })).toBe("Checking is free, so there is no need to fold.");
    expect(refusal(t, "p3", { type: "call" })).toBe("There is nothing to pay. Check, or bet.");
    act(t, "check");
    expect(refusal(t, "p3", { type: "check" })).toBe("The betting is over for now. Watch the TV.");
    const deal = table();
    expect(refusal(deal, "p4", { type: "call" })).toBe("Wait for the next hand to be dealt.");
  });

  it("doesn't let you raise again after an all-in that was too small", () => {
    const t = hand({ hands: ["AS AD", "KS KD", "QS QD", "JS JD"], chips: [150, 1000, 1000, 1000] });
    // p4 makes it 100. p1 is all in with 150, which is 50 more and not the 80 of a full raise.
    act(t, 100, 150);
    expect(lines(t).at(-1)).toBe("{p1} goes all in with 150.");
    // p2 hasn't spoken, and may raise by a full raise on top.
    expect(mine(t)).toMatchObject({ call: 140, noRaise: null, raise: { min: 230 } });
    act(t, "call", "fold");
    // p4 has, and is only 50 short.
    expect(viewOf(t).turn).toBe("p4");
    expect(mine(t)).toMatchObject({ call: 50, fold: true, raise: null, noRaise: "That all-in was too small to count as a raise, so you can only call or fold." });
    expect(refusal(t, "p4", { type: "raise", to: 400 })).toMatch(/too small to count/);
    act(t, "call");
    expect(viewOf(t)).toMatchObject({ phase: "close", pot: 150 + 150 + 20 + 150 });
  });

  it("does let you after a full raise, and after small all-ins that add up to one", () => {
    const full = hand({ hands: ["AS AD", "KS KD", "QS QD", "JS JD"], chips: [180, 1000, 1000, 1000] });
    act(full, 100, 180, "fold", "fold");
    // Nobody else has chips left to raise against, though.
    expect(mine(full)).toMatchObject({ call: 80, raise: null, noRaise: "Everybody else is all in, so there is nobody left to raise." });

    const reopened = act(hand({ hands: ["AS AD", "KS KD", "QS QD", "JS JD"], chips: [180, 1000, 1000, 1000] }), 100, 180, "call", "fold");
    expect(mine(reopened).raise).toMatchObject({ min: 260 });

    const twice = act(hand({ hands: ["AS AD", "KS KD", "QS QD", "JS JD"], chips: [150, 190, 1000, 1000] }), 100, 150, 190, "call");
    // p4 bet 100 and faces 190: that is 90 more, and a full raise is 80.
    expect(mine(twice)).toMatchObject({ call: 90, raise: { min: 270 } });
  });

  it("has nothing to ask when all the others are all in for less", () => {
    // p2 has put in 10 and p1 folds. p3 is all in for the 10 it had.
    const t = act(hand({ hands: ["AS AD", "KS KD", "QS QD"], chips: [1000, 1000, 10] }), "fold");
    expect(viewOf(t)).toMatchObject({ phase: "close", pot: 20 });
    t.pass();
    expect(viewOf(t).phase).toBe("runout");
  });

  it("says so when a call takes everything", () => {
    const t = act(hand({ hands: ["AS AD", "KS KD", "QS QD", "JS JD"], chips: [80, 1000, 1000, 1000] }), 100);
    expect(viewOf(t, "p1").prompt).toBe("All of your 80 to stay in, or fold.");
    expect(mine(t)).toMatchObject({ call: 80, callAllIn: true, raise: null, noRaise: "You don't have enough chips to raise. You can still call with everything you have." });
    act(t, "call");
    expect(lines(t).at(-1)).toBe("{p1} calls with everything they have, 80.");
    expect(viewOf(t).players.p1).toMatchObject({ status: "allin", chips: 0, did: { what: "allin", text: "All in" } });
  });

  it("gives back what nobody has matched", () => {
    const t = act(hand({ hands: ["AS AD", "KS KD"], chips: [1000, 300] }), 1000, "call");
    expect(viewOf(t)).toMatchObject({ phase: "close", pot: 600 });
    expect(viewOf(t).players.p1).toMatchObject({ chips: 700, bet: 300, status: "in" });
    expect(lines(t).at(-1)).toBe("Nobody matches the last 700, so {p1} takes it back.");
  });

  it("remembers how often somebody has pushed everything in, or has bet big", () => {
    const t = act(hand({ hands: ["AS AD", "KS KD"], chips: [1000, 300] }), 1000, "call");
    expect([viewOf(t).players.p1.allIns, viewOf(t).players.p2.allIns]).toEqual([1, 0]);
    expect([viewOf(t).players.p1.bigBets, viewOf(t).players.p2.bigBets]).toEqual([1, 0]);
    // The dealer has 990 left. 330 on top is a third of it, and 320 isn't.
    const bigBets = (to: number) => viewOf(act(hand({ hands: ["AS AD", "KS KD"] }), to)).players.p1.bigBets;
    expect([bigBets(330), bigBets(340)]).toEqual([0, 1]);
  });

  it("says truly what somebody can do and what it costs them", () => {
    const t = act(hand({ hands: ["AS AD", "KS KD", "QS QD", "JS JD"], chips: [80, 1000, 1000, 1000] }), 100);
    // The price is 100, but nobody can be asked for more than they have.
    expect(viewOf(t).prompt).toBe("{p1} needs all of their 80 to stay in.");
    // Everybody can see what is coming, not only whoever's turn it is.
    const prices = () => ["p1", "p2", "p3", "p4"].map((id) => viewOf(t, id).mine!.price);
    expect(prices()).toEqual([80, 90, 80, 0]);
    act(t, "fold", "call");
    expect(prices()).toEqual([null, 0, 80, 0]);
    // There is the big blind already, so more than that is a raise and not a bet.
    const blind = act(hand({ hands: ["AS AD", "KS KD", "QS QD"] }), "call", "call");
    expect([viewOf(blind).prompt, viewOf(blind, "p3").prompt]).toEqual(["{p3} can check or raise.", "Check for free, or raise."]);
    act(blind, "check");
    until(blind, "bet");
    expect([viewOf(blind).prompt, viewOf(blind, "p2").prompt]).toEqual(["{p2} can check or bet.", "Check for free, or bet."]);
  });
});

describe("when everybody folds", () => {
  it("gives the pot to the last one in, and nobody sees the cards", () => {
    const t = act(hand({ hands: ["AS AD", "7S 2D", "QS QD", "JS JD"] }), "fold", "fold", 200, "fold");
    const v = viewOf(t);
    expect(v).toMatchObject({ phase: "won", pot: 0, shown: {} });
    // The 180 on top of the big blind comes back. What is left is 20 and 20.
    expect(v.result).toEqual({
      by: "folds",
      pots: [{ name: "the pot", amount: 40, who: ["p2"], won: { p2: 40 }, hand: null, line: "Nobody else wants to see a flop. {p2} takes the pot of 40." }],
      change: { p1: 0, p2: 20, p3: -20, p4: 0 },
      line: "Nobody else wants to see a flop. {p2} takes the pot of 40.",
      note: "{p2} also gets back the 180 that nobody matched.",
      back: 180,
    });
    expect(chipsOf(t)).toEqual([1000, 1020, 980, 1000]);
    expect(t.table.clock!.total).toBe(3500);
    for (const id of [null, "p1", "p3", "p4"]) expect(JSON.stringify(viewOf(t, id))).not.toMatch(/"7S"|"2D"/);
    expect(viewOf(t, "p2").mine!.cards).toEqual(["7S", "2D"]);
  });

  it("finds other words after the flop, and between two players", () => {
    const later = act(hand({ hands: ["AS AD", "KS KD", "QS QD"] }), "call", "call", "check", 60, "fold", "fold");
    expect(viewOf(later).result).toMatchObject({ line: "Everybody else folds, and {p2} takes the pot of 60.", note: "{p2} also gets back the 60 that nobody matched.", back: 60 });
    const two = act(hand({ hands: ["AS AD", "KS KD"] }), 100, "fold");
    expect(lines(two).slice(-2)).toEqual(["{p2} folds.", "{p1} takes the pot of 40 without showing a card."]);
  });

  it("does so without a word from the big blind if nobody wants to play", () => {
    const t = act(hand({ hands: ["AS AD", "KS KD", "QS QD", "JS JD"] }), "fold", "fold", "fold");
    expect(viewOf(t)).toMatchObject({ phase: "won", result: { change: { p2: -10, p3: 10 } } });
  });

  it("lets you see your own cards after folding, and what they would have been", () => {
    const t = act(hand({ hands: ["AS AD", "KS KD", "QS QD", "9S 9D"] }), "fold", "call", "call", "check", "check");
    expect(viewOf(t, "p4").mine).toMatchObject({ cards: ["9S", "9D"], best: { name: "three nines" }, choices: null });
    expect(viewOf(t).players.p4).toMatchObject({ status: "folded", cards: 0 });
  });
});

describe("the showdown", () => {
  /** Everybody calls and then checks to the end, except p4, who folds. */
  const quiet = (hands: string[], board: string) => {
    const t = hand({ hands: [...hands, "3C 2D"], board });
    act(t, "fold", "call", "call", "check", ...Array<"check">(9).fill("check"));
    return until(t, "showdown");
  };

  it("shows the called hands and no others, with their names and the five cards that count", () => {
    const t = quiet(["KH 4D", "QS QD", "AS 8D"], "KC 4S 9H JC 2S");
    const v = viewOf(t);
    expect(Object.keys(v.shown)).toEqual(["p1", "p2", "p3"]);
    expect(v.shown.p1).toEqual({ cards: ["KH", "4D"], name: "two pairs, kings and fours", five: cards("KH KC 4D 4S JC"), best: true, chance: null });
    expect(v.shown.p2).toMatchObject({ name: "a pair of queens", best: false });
    expect(v.shown.p3).toMatchObject({ name: "ace high", five: cards("AS KC JC 9H 8D") });
    expect(v.players.p1.cards).toBe(0);
    expect(v.result).toMatchObject({ by: "showdown", line: "{p1} wins the pot of 60 with two pairs, kings and fours.", note: null, change: { p1: 40, p2: -20, p3: -20, p4: 0 } });
    expect(lines(t).at(-1)).toBe("{p1} wins the pot of 60 with two pairs, kings and fours.");
    expect(t.table.clock!.total).toBe(9000);
    expect(JSON.stringify(v)).not.toMatch(/"3C"|"2D"/);
  });

  it("adds up the scores after the hand, best first", () => {
    const v = viewOf(quiet(["KH 4D", "QS QD", "AS 8D"], "KC 4S 9H JC 2S"));
    expect(v.summary).toEqual([
      { id: "p1", change: 40, hand: "two pairs, kings and fours", chips: 1040, debt: 0, score: 1040, place: 1 },
      { id: "p4", change: 0, hand: null, chips: 1000, debt: 0, score: 1000, place: 2 },
      { id: "p2", change: -20, hand: "a pair of queens", chips: 980, debt: 0, score: 980, place: 3 },
      { id: "p3", change: -20, hand: "ace high", chips: 980, debt: 0, score: 980, place: 3 },
    ]);
    expect(v.biggest).toEqual({ handNo: 2, amount: 60, winners: ["p1"], hand: "two pairs, kings and fours" });
  });

  it("keeps the running points as they were until the showdown has been told", () => {
    const t = quiet(["KH 4D", "QS QD", "AS 8D"], "KC 4S 9H JC 2S");
    expect(rules.scores!(stateOf(t))).toEqual({ p1: 1000, p2: 1000, p3: 1000, p4: 1000 });
    until(t, "deal");
    expect(rules.scores!(stateOf(t))).toMatchObject({ p1: 1040, p2: 980, p3: 980, p4: 1000 });
  });

  it("explains it when two hands sound the same", () => {
    const t = quiet(["KH QD", "KS TD", "7S 5D"], "KC 4S 9H 3D 2S");
    expect(viewOf(t).result).toMatchObject({ line: "{p1} wins the pot of 60 with a pair of kings.", note: "{p1} and {p2} both have a pair of kings, so the next card decides: queen over ten." });
  });

  it("splits the pot between equal hands", () => {
    // The table has a straight, and nobody can beat it.
    const all = quiet(["2H 3D", "2S 4D", "3S 4C"], "TC JS QH KD AS");
    expect(viewOf(all).result).toMatchObject({ line: "{p2}, {p3} and {p1} share the pot of 60 with a straight, ten to ace.", note: null, change: { p1: 0, p2: 0, p3: 0 } });
    const two = quiet(["AH 3D", "AD 4H", "KS 7C"], "AC KD QH JS 9S");
    expect(viewOf(two).result).toMatchObject({ change: { p1: 10, p2: 10, p3: -20 } });
    expect(viewOf(two).shown.p1.best && viewOf(two).shown.p2.best).toBe(true);
  });

  it("gives odd chips to the first winner after the dealer", () => {
    expect(split(100, ["a", "b", "c"])).toEqual({ a: 40, b: 30, c: 30 });
    expect(split(110, ["a", "b", "c"])).toEqual({ a: 40, b: 40, c: 30 });
    // p2 folds the small blind of 10. p1, p3 and p4 have 20 in each, so p1 and p4 share 70 while p3 loses.
    const t = hand({ hands: ["AH 3D", "2D 2H", "KS 7C", "AD 4H"], board: "AC KD QH JS 9S" });
    act(t, "call", "call", "fold", "check", ...Array<"check">(9).fill("check"));
    until(t, "showdown");
    // p4 sits before the dealer, p1, and so comes first when you start on the dealer's left.
    expect(viewOf(t).result!.pots[0].won).toEqual({ p4: 40, p1: 30 });
    expect(viewOf(t).result!.note).toBe("That doesn't split evenly. {p4} is the first winner after the dealer and gets 10 more.");
    expect(chipsOf(t)).toEqual([1010, 990, 980, 1020]);
  });
});

describe("side pots", () => {
  it("split the money by who could match it", () => {
    // 100, 300 and 500 all in, and 500 by somebody who folded later.
    const pots = potsOf({ a: 100, b: 300, c: 500, d: 500 }, ["a", "b", "c"]);
    expect(pots).toEqual([
      { amount: 400, who: ["a", "b", "c"] },
      { amount: 600, who: ["b", "c"] },
      { amount: 400, who: ["c"] },
    ]);
    // Money of somebody who folded early lies in the main pot only.
    expect(potsOf({ a: 100, b: 200, c: 200, d: 60 }, ["a", "b", "c"])).toEqual([
      { amount: 360, who: ["a", "b", "c"] },
      { amount: 200, who: ["b", "c"] },
    ]);
    expect(potsOf({ a: 0, b: 0 }, ["a", "b"])).toEqual([]);
  });

  /** p4 has 100, p1 300, p2 600 and p3 1,000. Everybody goes all in. */
  const allIn = (hands: string[], board: string) => {
    const t = hand({ hands, board, chips: [300, 600, 1000, 100] });
    act(t, 100, 300, 600, "call");
    return until(t, "runout");
  };

  it("go to the best hand among those who are in for them", () => {
    // The smallest stack has the best hand, the next one the second best, and so on.
    const t = allIn(["KS KD", "QS QD", "JS JD", "AS AD"], "2C 7D 9H 3C 5S");
    // Main pot 4 x 100. First side pot 3 x 200. Second side pot 2 x 300.
    expect(viewOf(t).pots).toEqual([
      { amount: 400, who: ["p1", "p2", "p3", "p4"] },
      { amount: 600, who: ["p1", "p2", "p3"] },
      { amount: 600, who: ["p2", "p3"] },
    ]);
    until(t, "showdown");
    expect(viewOf(t).result!.pots.map((pot) => [pot.name, pot.won, pot.hand])).toEqual([
      ["the main pot", { p4: 400 }, "a pair of aces"],
      ["side pot 1", { p1: 600 }, "a pair of kings"],
      ["side pot 2", { p2: 600 }, "a pair of queens"],
    ]);
    expect(chipsOf(t)).toEqual([600, 600, 400, 400]);
    expect(viewOf(t).result!.change).toEqual({ p1: 300, p2: 0, p3: -600, p4: 300 });
    // One line for all of them, so that nobody reads about the main pot only.
    const line = "{p4} wins the main pot of 400 with a pair of aces. {p1} wins side pot 1 of 600 with a pair of kings. {p2} wins side pot 2 of 600 with a pair of queens.";
    expect(viewOf(t).result!.line).toBe(line);
    expect(lines(t).slice(-2)).toEqual(["The river is the five of spades.", line]);
    // Different hands won a part of it, so none of them is the hand that won the most.
    expect(viewOf(t).biggest).toEqual({ handNo: 2, amount: 1600, winners: ["p1", "p2", "p4"], hand: null });
  });

  it("can all go to one player", () => {
    const t = until(allIn(["KS KD", "AS AD", "JS JD", "QS QD"], "2C 7D 9H 3C 5S"), "showdown");
    expect(chipsOf(t)).toEqual([0, 1600, 400, 0]);
    expect(lines(t).slice(-2)).toEqual(["The river is the five of spades.", "{p2} wins all of it, 1,600, with a pair of aces."]);
    expect(viewOf(t).biggest).toMatchObject({ amount: 1600, winners: ["p2"], hand: "a pair of aces" });
    // Two of the three pots, and somebody else has the third.
    const two = until(allIn(["AS AD", "KS KD", "JS JD", "QS QD"], "2C 7D 9H 3C 5S"), "showdown");
    expect(viewOf(two).result!.line).toBe("{p1} wins the main pot of 400 and side pot 1 of 600 with a pair of aces. {p2} wins side pot 2 of 600 with a pair of kings.");
  });

  it("can be shared while the main pot isn't", () => {
    const t = until(allIn(["AS KD", "AD KC", "JS JD", "QS QD"], "2C 7D 9H 3C 5S"), "showdown");
    // Queens win the main pot of 400. Jacks beat ace high twice.
    expect(chipsOf(t)).toEqual([0, 0, 1600, 400]);
    const shared = until(allIn(["AS KD", "AD KC", "8S 6D", "QS QD"], "2C 7D 9H 3C 4S"), "showdown");
    expect(viewOf(shared).result!.pots.map((pot) => pot.won)).toEqual([{ p4: 400 }, { p2: 300, p1: 300 }, { p2: 600 }]);
  });

  it("go to whoever is left in them when the others fold", () => {
    // p1 is all in with 100. p2 and p3 bet on, until p3 gives up.
    const t = hand({ hands: ["AS AD", "QS QD", "KS KD"], chips: [100, 1000, 1000], board: "2C 7D 9H 3C 5S" });
    act(t, 100, "call", "call");
    until(t, "bet");
    act(t, 200, "call");
    until(t, "bet");
    expect(viewOf(t).pots).toEqual([
      { amount: 300, who: ["p1", "p2", "p3"] },
      { amount: 400, who: ["p2", "p3"] },
    ]);
    act(t, 300, "fold");
    // The last 300 come back. p1 and p2 turn their cards up for the main pot.
    expect(viewOf(t)).toMatchObject({ phase: "close", pot: 700 });
    until(t, "showdown");
    expect(viewOf(t).result!.pots.map((pot) => pot.line)).toEqual(["{p1} wins the main pot of 300 with a pair of aces.", "{p2} is the only one left in the side pot of 400 and takes it."]);
    expect(chipsOf(t)).toEqual([300, 700 + 400, 700]);
    expect(Object.keys(viewOf(t).shown)).toEqual(["p1", "p2"]);
  });
});

describe("when nobody can bet any more", () => {
  const allIn = () => act(hand({ hands: ["AS AD", "KS KD", "QS QD"], board: "KC 7D 9H 3C 5S" }), 1000, "call", "fold");

  it("turns the hands up and deals the rest street by street", () => {
    const t = allIn();
    expect(viewOf(t)).toMatchObject({ phase: "close", shown: {} });
    t.pass();
    expect(viewOf(t)).toMatchObject({ phase: "runout", board: [], turn: null, prompt: "No more betting. The cards decide." });
    expect(Object.keys(viewOf(t).shown)).toEqual(["p1", "p2"]);
    expect(viewOf(t).shown.p1).toMatchObject({ cards: ["AS", "AD"], name: "a pair of aces", best: true });
    expect(lines(t).at(-1)).toBe("No more betting. {p1} and {p2} turn their cards up.");
    expect(t.table.clock!.total).toBe(4000);
    const seen: number[] = [];
    while (viewOf(t).phase === "runout") {
      seen.push(viewOf(t).board.length);
      t.pass();
      if (viewOf(t).phase === "runout") expect(t.table.clock!.total).toBe(3200);
    }
    expect(seen).toEqual([0, 3, 4, 5]);
    expect(viewOf(t)).toMatchObject({ phase: "showdown", result: { line: "{p2} wins the pot of 2,020 with three kings." } });
  });

  it("keeps 0 and 100 percent for what is certain", () => {
    // Only the last two eights can save the pair, and both have to come: 1 of 990 ways.
    const slim = chancesOf({ a: cards("8S 8D"), b: cards("AS AD") }, cards("AH KC 2D"), seededRng(1));
    expect(slim).toEqual({ a: 1, b: 99 });
    expect(chancesOf({ a: cards("8S 8D"), b: cards("AS AD") }, cards("AH KC 2D KH"), seededRng(1))).toEqual({ a: 0, b: 100 });
    // And they add up, unless equal hands would have to look different.
    const rng = seededRng(7);
    for (let i = 0; i < 40; i++) {
      const dealt = shuffled(pack(), rng);
      const total = sum(Object.values(chancesOf({ a: dealt.slice(0, 2), b: dealt.slice(2, 4) }, dealt.slice(4, 4 + (i % 2 ? 3 : 0)), rng)));
      expect(total).toBe(100);
    }
  });

  it("has a word for somebody who had as good as lost", () => {
    const t = until(act(hand({ hands: ["AS AD", "KS KD"], board: "2C 7D 9H 3C KH" }), 1000, "call"), "showdown");
    // With the river to come, two kings out of 44 cards could still help.
    expect(viewOf(t).result!.note).toBe("At one point {p2} had a chance of 5%. Nobody told the cards.");
  });

  it("only deals what is missing", () => {
    const t = hand({ hands: ["AS AD", "KS KD"], board: "2C 7D 9H 3C 5S" });
    act(t, "call", "check", "check", "check");
    until(t, "bet");
    act(t, 980, "call");
    expect(viewOf(t).board).toHaveLength(4);
    until(t, "runout");
    expect(viewOf(t).board).toHaveLength(4);
    t.pass();
    expect(viewOf(t).board).toHaveLength(5);
    t.pass();
    expect(viewOf(t).phase).toBe("showdown");
  });

  it("goes straight to the showdown after an all-in on the river", () => {
    const t = act(hand({ hands: ["AS AD", "KS KD"], board: "2C 7D 9H 3C 5S" }), "call", "check", ...Array<"check">(4).fill("check"));
    until(t, "bet");
    act(t, 980, "call");
    t.pass();
    expect(viewOf(t).phase).toBe("showdown");
  });

  it("shows how likely each hand is to win", () => {
    const t = until(allIn(), "runout");
    // Aces against kings, with the two queens that were folded counted as unknown: four to one.
    expect(viewOf(t).shown.p1.chance).toBeGreaterThan(74);
    expect(viewOf(t).shown.p1.chance).toBeLessThan(89);
    t.pass();
    // Three kings against two aces.
    expect(viewOf(t).shown.p2.chance).toBeGreaterThan(88);
    // With one card to come, an ace is the only hope: 2 of 44 cards.
    expect(chancesOf({ a: cards("AS AD"), b: cards("KS KD") }, cards("KC 7D 9H 3C"), seededRng(1))).toEqual({ a: 5, b: 95 });
    // A tie is shared.
    expect(chancesOf({ a: cards("2S 3D"), b: cards("2D 3S") }, cards("AS KS QD JC TH"), seededRng(1))).toEqual({ a: 50, b: 50 });
  });

  it("does all of it by itself when the blinds take everybody's last chips", () => {
    const t = hand({ hands: ["AS AD", "KS KD"], chips: [50, 60], handNo: 10, board: "2C 7D 9H 3C 5S" });
    expect(viewOf(t)).toMatchObject({ phase: "close", pot: 100 });
    until(t, "showdown");
    expect(chipsOf(t)).toEqual([100, 10]);
  });
});

describe("the Loan Shark", () => {
  /** p1 and p2 all in, p1 wins. */
  const bust = (o: Partial<Setup> = {}) => {
    const t = act(hand({ hands: ["AS AD", "KS KD", "QS QD"], board: "2C 7D 9H 3C 5S", ...o }), 1000, "call", "fold");
    return until(t, "showdown");
  };

  it("lends 500 to whoever has nothing left, before the next hand", () => {
    const t = bust();
    expect(viewOf(t).players.p2).toMatchObject({ chips: 0, debt: 0, score: 0, status: "in" });
    t.pass();
    const v = viewOf(t);
    expect(v).toMatchObject({ phase: "shark", shark: { lent: ["p2"], out: [] }, board: [], shown: {}, result: null });
    expect(v.players.p2).toMatchObject({ chips: 500, debt: 500, score: 0 });
    expect(lines(t).at(-1)).toBe("{p2} is out of chips. The Loan Shark is happy to help, with 500.");
    expect(t.table.clock!.total).toBe(4500);
    t.pass();
    expect(viewOf(t)).toMatchObject({ phase: "deal", handNo: 3, shark: null });
    expect(viewOf(t).players.p2.cards).toBe(2);
  });

  it("does it twice, and then they are out", () => {
    const twice = bust({ loans: [0, 1, 0] });
    twice.pass();
    expect(viewOf(twice).players.p2).toMatchObject({ chips: 500, debt: 1000, score: -500 });
    expect(lines(twice).at(-1)).toBe("The Loan Shark lends {p2} another 500, and that is the last of it.");

    const thrice = bust({ loans: [0, 2, 0] });
    thrice.pass();
    expect(viewOf(thrice)).toMatchObject({ phase: "shark", shark: { lent: [], out: ["p2"] } });
    expect(viewOf(thrice).players.p2).toMatchObject({ chips: 0, debt: 1000, score: -1000, status: "out" });
    expect(lines(thrice).at(-1)).toBe("{p2} is out of chips, and the Loan Shark is out of patience.");
    thrice.pass();
    expect(viewOf(thrice)).toMatchObject({ phase: "deal", dealer: "p3", smallBlind: "p3", bigBlind: "p1" });
    expect(viewOf(thrice).players.p2.cards).toBe(0);
  });

  it("isn't needed by somebody who still has a chip", () => {
    const t = bust({ chips: [1000, 1010, 1000] });
    t.pass();
    expect(viewOf(t)).toMatchObject({ phase: "deal", handNo: 3 });
    expect(viewOf(t).players.p2).toMatchObject({ debt: 0 });
    expect(stateOf(t).chips.p2 + stateOf(t).bets.p2).toBe(10);
  });

  it("ends the match when only one player is left with credit", () => {
    const t = act(hand({ hands: ["AS AD", "KS KD"], board: "2C 7D 9H 3C 5S", loans: [0, 2], options: { hands: 0 } }), 1000, "call");
    until(t, "showdown");
    t.pass();
    expect(t.over).toBe(true);
    expect(viewOf(t)).toMatchObject({ phase: "over", hands: null });
    expect(t.table.results!.places).toEqual([
      { id: "p1", place: 1, score: 2000 },
      { id: "p2", place: 2, score: -1000 },
    ]);
    expect(lines(t).slice(-2)).toEqual(["{p2} is out of chips, and the Loan Shark is out of patience.", "{p1} has everything."]);
  });
});

describe("the end", () => {
  it("comes after the last hand, and loans are paid back first", () => {
    const t = act(hand({ hands: ["AS AD", "KS KD", "QS QD"], board: "2C 7D 9H 3C 5S", handNo: 10, chips: [1300, 1000, 1200], loans: [1, 0, 0] }), 1300, "call", "fold");
    until(t, "showdown");
    expect(t.over).toBe(false);
    t.pass();
    expect(t.over).toBe(true);
    // p1 wins 1,000 from p2 and the big blind of 200 from p3: 2,500 less the loan of 500. p2 gets no loan any more.
    expect(t.table.results).toEqual({
      places: [
        { id: "p1", place: 1, score: 2000 },
        { id: "p3", place: 2, score: 1000 },
        { id: "p2", place: 3, score: 0 },
      ],
      headline: "Ana wins with 2,000 chips, after paying back the Loan Shark",
    });
    expect(viewOf(t)).toMatchObject({ phase: "over", summary: [{ id: "p1", change: 1200 }, { id: "p3" }, { id: "p2" }], result: { by: "showdown" } });
    expect(lines(t).at(-1)).toBe("That was the last hand.");
  });

  it("puts whoever lasted longer ahead among those who are out", () => {
    const t = table({ options: { hands: 0 } });
    const s = stateOf(t);
    const over: State = { ...s, phase: "over", out: { p2: 9, p3: 14, p4: 14 }, chips: { p1: 7000, p2: 0, p3: 0, p4: 0 }, loans: { p1: 0, p2: 2, p3: 2, p4: 2 }, bets: {}, paid: {} };
    const places = [["p1", 1], ["p3", 2], ["p4", 2], ["p2", 4]];
    expect(rules.results(over, t.view(null).seats)!.places.map((p) => [p.id, p.place])).toEqual(places);
  });

  it("can be shared", () => {
    const t = table({ people: 2 });
    const over = { ...stateOf(t), phase: "over", chips: { p1: 1000, p2: 1000 }, bets: {}, paid: {} } as State;
    expect(rules.results(over, t.view(null).seats)!.headline).toBe("Ana and Bo share the win with 1,000 chips");
  });

  it("follows the option for the number of hands", () => {
    const length = (hands: number) => stateOf(table({ options: { hands }, seed: 5 }).play()).handNo;
    expect(length(6)).toBe(6);
    expect(length(10)).toBe(10);
    const s = stateOf(table({ options: { hands: 0 }, seed: 5 }).play());
    expect(Object.keys(s.out)).toHaveLength(3);
    expect(Math.max(...Object.values(s.chips))).toBe(4 * 1000 + 6 * 500);
  });
});

describe("without a TV", () => {
  const alone = pocketMeta(meta)!;
  const bar = (seed: number, options: Options = {}) => new TestTable(alone, rules, { people: 3, bots: 0, seed, options, pocket: true });

  it("counts everybody's chips in a step of its own before the game is over", () => {
    for (const options of [{ hands: 6 }, { hands: 0 }]) {
      const t = bar(4, options);
      for (let i = 0; i < 4000 && viewOf(t).phase !== "count"; i++) if (t.answer() === 0) t.pass();
      expect(viewOf(t).phase).toBe("count");
      expect(t.over).toBe(false);
      // Long enough for the hub to let people carry on by themselves.
      expect(t.table.clock).toMatchObject({ total: 16_000, reading: true });
      const last = viewOf(t);
      expect(last.summary!.map((row) => row.score).reduce((a, b) => a + b, 0)).toBe(3000);
      expect(last.news.at(-1)!.text).toMatch(options.hands ? /^That was the last hand\.$/ : /has everything\.$/);
      t.pass();
      expect(t.over).toBe(true);
      expect(t.table.results!.places.map((p) => p.score)).toEqual(last.summary!.map((row) => row.score));
    }
  });

  it("goes straight to the end with a TV, which keeps the final count up", () => {
    const t = table({ people: 3, seed: 4, options: { hands: 6 } }).play();
    expect(t.steps.some((step) => step.startsWith("count"))).toBe(false);
  });

  it("sends nobody to a TV in a refusal", () => {
    const t = bar(2);
    const said = new Set<string>();
    for (let i = 0; i < 300 && !t.over; i++) {
      for (const p of t.people) if (stateOf(t).turn !== p.id || stateOf(t).phase !== "bet") said.add(refusal(t, p.id, { type: "call" }));
      if (t.answer() === 0) t.pass();
    }
    expect(said).toContain("The betting is over for now. Watch the cards.");
    expect([...said].join()).not.toMatch(/\bTV\b/);
  });
});

describe("time", () => {
  it("has no clock unless the host wants one", () => {
    const t = table();
    t.pass();
    expect(t.table.clock).toBeNull();
    const fast = table({ options: { clock: 25 } });
    fast.pass();
    expect(fast.table.clock!.total).toBe(25_000);
  });

  it("checks for whoever is late if that is free, and folds if it isn't", () => {
    const t = hand({ hands: ["AS AD", "KS KD", "QS QD"], options: { clock: 25 } });
    const start = t.now;
    while (viewOf(t).turn === "p1") t.pass();
    expect(t.now - start).toBe(25_000);
    expect(lines(t).at(-1)).toBe("{p1} takes too long and folds.");
    act(t, "call");
    while (viewOf(t).turn === "p3") t.pass();
    expect(lines(t).at(-1)).toBe("{p3} takes too long and checks.");
  });

  it("starts a new step for every turn", () => {
    const t = table({ seed: 9 }).play();
    expect(new Set(t.steps).size).toBe(t.steps.length);
  });

  it("finishes even the longest match if the host does nothing but press Skip", () => {
    // Everybody folds all the time. Only blinds that nobody can pay any more bring it to an end.
    for (const people of [2, 3, 5, 8]) {
      const t = table({ people, seed: people, options: { hands: 0 } });
      for (let i = 0; i < 3000 && !t.over; i++) t.skip();
      expect(t.over, `${people} players, hand ${stateOf(t).handNo}`).toBe(true);
    }
  });

  it("finishes a match in which every phone has gone to sleep", () => {
    const t = table({ seed: 2 });
    for (const p of t.people) t.asleep.add(p.id);
    for (let i = 0; i < 3000 && !t.over; i++) t.pass();
    expect(t.over).toBe(true);
  });
});

describe("the computer player", () => {
  it("knows good cards from bad ones", () => {
    expect(strengthOf(cards("AS AD"))).toBe(85);
    expect(strengthOf(cards("KS AS"))).toBe(67);
    expect(strengthOf(cards("AS KD"))).toBe(65);
    expect(strengthOf(cards("2S 3D"))).toBe(33);
    expect(betterShare(cards("AS AD"))).toBe(0);
    expect(betterShare(cards("KS KD"))).toBeCloseTo(6 / 1326);
    expect(betterShare(cards("2S 3D"))).toBeGreaterThan(0.95);
  });

  /** What it does in this spot, a hundred times over. */
  function habits(t: TestTable, me = stateOf(t).turn): Record<Move["type"], number> {
    const rng = seededRng(3);
    const count = { fold: 0, check: 0, call: 0, raise: 0 };
    const view = viewOf(t, me);
    for (let i = 0; i < 100; i++) count[chooseMove(view, me, rng)!.type]++;
    return count;
  }

  it("raises with aces, and throws rubbish away", () => {
    expect(habits(hand({ hands: ["KS KD", "QS QD", "JS JD", "AS AD"] })).raise).toBeGreaterThan(70);
    expect(habits(hand({ hands: ["KS KD", "QS QD", "JS JD", "7S 2D"] })).fold).toBeGreaterThan(85);
  });

  it("doesn't pay a large bet with nothing, and doesn't fold the best hand", () => {
    const facing = (own: string) => {
      const t = act(hand({ hands: ["QS QD", own], board: "AC AD 9H 3C 5S" }), "call", "check", "check");
      return habits(act(t, 200), "p2");
    };
    const nothing = act(hand({ hands: ["JS 4D", "QS QD"], board: "AC KD 9H 3C 5S" }), "call", "check", 300);
    expect(habits(nothing).fold).toBeGreaterThan(90);
    expect(facing("AS AH").fold).toBe(0);
  });

  it("doesn't throw away its last chips when the pot is worth far more", () => {
    // 40 more for a pot of 770. Anybody would.
    const t = act(hand({ hands: ["AS AD", "QS QD", "4D 3H", "KS KD"], chips: [1000, 1000, 140, 1000], handNo: 8 }), 300, "call", "fold");
    expect(mine(t)).toMatchObject({ call: 40, callAllIn: true });
    expect(habits(t).fold).toBeLessThan(5);
  });

  it("beats somebody who picks any move at random", { timeout: 60_000 }, () => {
    let won = 0;
    for (let seed = 1; seed <= 120; seed++) {
      const t = table({ people: 2, seed, gameNo: seed });
      while (!t.over) {
        const { phase, turn } = stateOf(t);
        if (phase !== "bet") t.skip();
        else t.move(turn, turn === "p1" ? chooseMove(viewOf(t, turn), turn, t.rng)! : anyLegal(viewOf(t, turn), t.rng));
      }
      if (t.table.results!.places[0].id === "p1") won++;
    }
    // Over 600 matches it was 65 percent. Ten hands of poker hold a lot of luck, so this leaves some room.
    expect(won).toBeGreaterThan(64);
  });

  it("gets wise to somebody who pushes everything in every time", () => {
    const facing = (allIns: number) => {
      const t = act(hand({ hands: ["7S 2D", "KS 9D"], handNo: 3 }), 1000);
      t.table.state = { ...stateOf(t), bigBets: { p1: allIns, p2: 0 } };
      return habits(t).call;
    };
    expect(facing(1)).toBeLessThan(30);
    expect(facing(3)).toBeGreaterThan(90);
  });

  it("has nothing to say when it isn't asked, and is quick", () => {
    const t = hand({ hands: ["AS AD", "KS KD", "QS QD"] });
    expect(chooseMove(viewOf(t, "p2"), "p2", seededRng(1))).toBeNull();
    expect(chooseMove(viewOf(t), "p1", seededRng(1))).toBeNull();
    act(t, "call", "call", "check");
    until(t, "bet");
    const view = viewOf(t, "p2");
    const start = performance.now();
    for (let i = 0; i < 100; i++) chooseMove(view, "p2", seededRng(i));
    expect((performance.now() - start) / 100).toBeLessThan(15);
  });
});

/* ------------------------------------------------------------------ */
/* Whole games                                                         */
/* ------------------------------------------------------------------ */

/** Every kind of move that is allowed is as likely as the others, and so is every size. */
function anyLegal(view: View, rng: Rng): Move {
  const { check, fold, raise } = view.mine!.choices!;
  const type = pickOne([check ? "check" : "call", ...(fold ? ["fold"] : []), ...(raise ? ["raise"] : [])] as Move["type"][], rng);
  return type === "raise" ? { type, to: raise!.min + 10 * randInt(rng, (raise!.max - raise!.min) / 10 + 1) } : { type };
}

/** Mostly calls and small raises, now and then something rash: this gives many hands with side pots. */
function anything(view: View, rng: Rng): Move {
  const { check, raise } = view.mine!.choices!;
  const dice = rng();
  if (raise && dice < 0.3) return { type: "raise", to: dice < 0.12 ? pickOne(raise.picks, rng).to : raise.min + 10 * randInt(rng, Math.min(30, (raise.max - raise.min) / 10) + 1) };
  if (check) return { type: "check" };
  return { type: dice < 0.8 ? "call" : "fold" };
}

const sum = (numbers: readonly number[]): number => numbers.reduce((total, n) => total + n, 0);

/** Every card is somewhere, once, and so is every chip. This runs after each move of thousands of hands, so it is kept quick. */
function checkTheTable(s: State): void {
  const all = [...s.deck, ...s.board, ...Object.values(s.cards).flat()];
  const money = [...Object.values(s.chips), ...Object.values(s.paid)];
  const found = [all.length, new Set(all).size, sum(money), money.every((n) => n >= 0 && n % 10 === 0)];
  const wanted = [52, 52, 1000 * s.order.length + 500 * sum(Object.values(s.loans)), true];
  if (found.join() !== wanted.join()) expect(found, `at ${s.phase}:${s.handNo}:${s.beat}`).toEqual(wanted);
}

/** At the end of a hand: nobody wins more than others have put in against them, and the best hand gets its share. */
function checkThePots(before: State, after: State): void {
  const { pots, change } = after.result!;
  expect(sum(Object.values(change))).toBe(0);
  const rated = (id: PlayerId) => rate([...after.cards[id], ...after.board]);
  for (const pot of pots) {
    expect(sum(Object.values(pot.won))).toBe(pot.amount);
    expect(Object.keys(pot.won).every((id) => !after.folded.includes(id))).toBe(true);
    if (after.result!.by === "folds") continue;
    const best = Math.max(...pot.who.map(rated));
    expect(Object.keys(pot.won).sort()).toEqual(pot.who.filter((id) => rated(id) === best).sort());
  }
  for (const id of contenders(after)) {
    const most = sum(Object.values(before.paid).map((n) => Math.min(n, before.paid[id])));
    expect(sum(pots.map((pot) => pot.won[id] ?? 0))).toBeLessThanOrEqual(most);
  }
}

function playThrough(t: TestTable, choose: (view: View, me: PlayerId) => Move, look?: (t: TestTable) => void): void {
  for (let i = 0; i < 5000 && !t.over; i++) {
    const before = stateOf(t);
    if (before.phase === "bet") t.move(before.turn, choose(viewOf(t, before.turn), before.turn));
    else t.pass();
    const after = stateOf(t);
    checkTheTable(after);
    if (after.result && !before.result) checkThePots(before, after);
    look?.(t);
  }
  expect(t.over).toBe(true);
}

describe("whole games", { timeout: 60_000 }, () => {
  it("account for every card and every chip, played by the computer", () => {
    for (let seed = 1; seed <= 60; seed++) {
      const t = table({ people: 2 + (seed % 7), seed, gameNo: seed, options: { hands: 6 } });
      playThrough(t, (view, me) => chooseMove(view, me, t.rng)!);
    }
  });

  it("account for them when people play as wildly as the rules allow", () => {
    let sidePots = 0;
    let shares = 0;
    let sharks = 0;
    for (let seed = 1; seed <= 100; seed++) {
      const t = table({ people: 2 + (seed % 7), seed, gameNo: seed, options: { hands: seed % 8 ? 6 : 0 } });
      playThrough(
        t,
        (view) => anything(view, t.rng),
        () => {
          const { result, phase } = stateOf(t);
          if (phase === "shark") sharks++;
          if (phase !== "showdown") return;
          if (result!.pots.length > 1) sidePots++;
          if (result!.pots.some((pot) => Object.keys(pot.won).length > 1)) shares++;
        },
      );
    }
    // Make sure that the rare things have really happened.
    expect(sidePots).toBeGreaterThan(80);
    expect(shares).toBeGreaterThan(30);
    expect(sharks).toBeGreaterThan(50);
  });
});

describe("secrets", { timeout: 60_000 }, () => {
  const cardsIn = (view: View): string[] => [...JSON.stringify(view).matchAll(/"([2-9TJQKA][SHDC])"/g)].map((m) => m[1]);

  /** The same moment, with every card that `me` can't see dealt differently. */
  function reshuffled(s: State, me: PlayerId | null, rng: Rng): State {
    const hidden = Object.keys(s.cards).filter((id) => id !== me && !s.open.includes(id));
    const unknown = shuffle([...s.deck, ...hidden.flatMap((id) => s.cards[id])], rng);
    const other = structuredClone(s);
    for (const id of hidden) other.cards[id] = unknown.splice(0, 2);
    other.deck = unknown;
    return other;
  }

  it("are kept from everybody, in every moment of a match", () => {
    for (let seed = 1; seed <= 10; seed++) {
      const t = table({ people: 2 + (seed % 5), seed, options: { hands: seed % 5 ? 6 : 0 } });
      let earlier = 0;
      const choose = (view: View, me: PlayerId) => (seed % 2 ? anything(view, t.rng) : chooseMove(view, me, t.rng)!);
      playThrough(t, choose, () => {
        const s = stateOf(t);
        for (const me of [null, ...s.order]) {
          const view = viewOf(t, me);
          const allowed = [...s.board, ...s.open.flatMap((id) => s.cards[id]), ...(me ? (s.cards[me] ?? []) : [])];
          const leaked = cardsIn(view).filter((card) => !allowed.includes(card));
          if (leaked.length) expect(leaked, `${me} at ${t.step}`).toEqual([]);
          // Not only no cards, but nothing that follows from them either.
          const other = rules.view(reshuffled(s, me, t.rng), me, { now: t.now, seats: t.view(null).seats, options: t.table.options, gameNo: 1, clock: null });
          if (JSON.stringify(other) !== JSON.stringify(view)) expect(other, `${me} at ${t.step}`).toEqual(view);
        }
        // The commentary of this hand, without what was said about the last one.
        if (s.phase === "deal") earlier = s.news.at(-1)!.n;
        const said = s.news.filter((x) => x.n > earlier).map((x) => x.text).join(" ");
        const closed = Object.keys(s.cards).filter((id) => !s.open.includes(id)).flatMap((id) => s.cards[id]);
        expect(closed.filter((card) => said.includes(cardName(card)))).toEqual([]);
      });
    }
  });

  it("never include the hand of anybody who folded, or of somebody nobody called", () => {
    for (let seed = 1; seed <= 20; seed++) {
      const t = table({ people: 4, seed, options: { hands: 6 } });
      playThrough(
        t,
        (view) => anything(view, t.rng),
        () => {
          const { shown, phase } = viewOf(t);
          const s = stateOf(t);
          for (const id of Object.keys(shown)) expect(s.folded).not.toContain(id);
          if (phase === "won" || phase === "bet" || phase === "close" || phase === "deal" || phase === "shark") expect(shown).toEqual({});
        },
      );
    }
  });
});
