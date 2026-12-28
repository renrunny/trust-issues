/** Blackjack: the rules one by one, and then a few thousand rounds in which every card is counted. */

import { describe, expect, it, vi } from "vitest";
import { pack, rankName, rankOf, type Card } from "@/cards/cards";
import { AVATAR_COUNT } from "@/game/constants";
import { pickOne, randInt } from "@/game/rng";
import { byTheBook, decide } from "@/games/blackjack/bot";
import { countOf, countText, dealerDraws, isNatural, outcomeOf, payFor, pipsOf, riskOf } from "@/games/blackjack/hands";
import { freeChips } from "@/games/blackjack/engine";
import meta from "@/games/blackjack/meta";
import rules, { type Act, type Hand, type Move, type State, type View } from "@/games/blackjack/rules";
import type { Options, PlayerId } from "@/hub/contract";
import { TestTable } from "../hub/harness";

vi.setConfig({ testTimeout: 60_000 });

const ACTS = ["hit", "stand", "double", "split"] as const;
const cards = (text: string): Card[] => text.split(" ").filter(Boolean);
/** People only, on phones alone. */
const table = (people = 4, options: Options = {}, seed = 1) => new TestTable(meta, rules, { people, bots: 0, options, seed, pocket: true });
const stateOf = (t: TestTable) => t.table.state as State;
const viewOf = (t: TestTable, me: PlayerId | null = null) => t.view(me).view as View;
const mineOf = (t: TestTable, me: PlayerId) => viewOf(t, me).mine!;
const lines = (t: TestTable) => stateOf(t).news.map((x) => x.text);
const lastLine = (t: TestTable) => lines(t).at(-1);
const waitingFor = (t: TestTable) => rules.waiting(stateOf(t));
const seconds = (t: TestTable) => t.table.clock!.total / 1000;

const bet = (t: TestTable, ...amounts: number[]) => amounts.forEach((amount, i) => t.move(`p${i + 1}`, { type: "bet", amount }));
const act = (t: TestTable, me: PlayerId, ...what: Act[]) => what.forEach((type) => t.move(me, { type, act: stateOf(t).acts[me] }));

/** What somebody is told when a move is turned away, which must not change a thing. */
function refusal(t: TestTable, me: PlayerId, move: unknown): string {
  const before = JSON.stringify(t.table.state);
  const res = t.move(me, move, { quiet: true });
  expect(res.ok).toBe(false);
  expect(JSON.stringify(t.table.state)).toBe(before);
  return res.ok ? "" : res.message;
}

interface Spot {
  /** The dealer's open card, the hidden one, and then what the dealer draws. */
  dealer: string;
  /** What each player would draw, first one first. */
  draw?: string[];
  bets?: number[];
  change?: Partial<State>;
  options?: Options;
}

/** Everybody has these two cards, and it is time to play them. Suits don't matter here, so a card may be there twice. */
function spot(hands: string[], { dealer, draw = [], bets = [], change = {}, options = {} }: Spot): TestTable {
  const t = table(hands.length, options);
  const s = stateOf(t);
  const ids = s.order;
  const stakes = ids.map((_, i) => bets[i] ?? 10);
  const [up, down, ...more] = cards(dealer);
  Object.assign(s, {
    phase: "play",
    beat: 50,
    bets: Object.fromEntries(ids.map((id, i) => [id, stakes[i]])),
    hands: Object.fromEntries(ids.map((id, i): [string, Hand[]] => [id, [{ cards: cards(hands[i]), stake: stakes[i], doubled: false, done: null }]])),
    rows: Object.fromEntries(ids.map((id, i) => [id, [...cards("2S 2H 2D 2C"), ...cards(draw[i] ?? "").reverse()]])),
    shoe: [...cards("2S 2H 2D 2C"), ...more.reverse()],
    dealer: { cards: [up, down], turned: false },
    ...change,
  } satisfies Partial<State>);
  t.table.clock = null;
  return t;
}

/** Lets the dealer go on until everybody is paid. Returns how often the picture changed. */
function untilPaid(t: TestTable): number {
  let n = 0;
  while (stateOf(t).phase !== "pay") {
    expect(waitingFor(t)).toEqual([]);
    t.pass();
    n++;
  }
  return n;
}

const changes = (t: TestTable) => stateOf(t).order.map((id) => stateOf(t).paid![id].change);

/* ------------------------------------------------------------------ */

describe("what a hand counts", () => {
  it.each([
    ["KS 7H", 17, false],
    ["AS 6H", 17, true],
    ["AS AH", 12, true],
    ["AS AH 9D", 21, true],
    ["AS AH KD", 12, false],
    ["AS KH", 21, true],
    ["AS 6H KD", 17, false],
    ["JS QH 2D", 22, false],
    ["AS AH AD AC 7S", 21, false],
    ["TS 5H 6D", 21, false],
    ["2S 3H", 5, false],
    ["AS 2H 3D 4C AH", 21, true],
    ["AS 5H TD 5C", 21, false],
  ])("%s is %i", (hand, total, soft) => {
    // Four aces and a seven: 11 and 3 and 7 is 21.
    expect(countOf(cards(hand))).toEqual({ total, soft: hand.startsWith("AS AH AD") ? true : soft });
  });

  it("says both for an ace that can still be both", () => {
    expect(["AS 6H", "AS KH", "AS 6H KD", "AS AH", "KS 7H"].map((x) => countText(cards(x), true))).toEqual(["7 or 17", "21", "17", "2 or 12", "17"]);
    expect(countText(cards("AS 6H"), false)).toBe("17");
    // For its owner until they stop, and for the dealer until there are 17.
    const t = spot(["AS 4H"], { dealer: "AD 3H 7C KH", draw: ["5C"] });
    expect(viewOf(t, "p1")).toMatchObject({ prompt: "The dealer shows an ace. What do you do?", dealer: { text: "1 or 11", total: 11 }, mine: { note: "You have 5 or 15.", hands: [{ text: "5 or 15", total: 15 }] } });
    act(t, "p1", "hit");
    expect(mineOf(t, "p1").note).toBe("You have 10 or 20.");
    act(t, "p1", "stand");
    expect(mineOf(t, "p1").hands[0].text).toBe("20");
    t.pass();
    expect(lastLine(t)).toBe("The dealer turns over a three and has 4 or 14.");
    expect(viewOf(t).prompt).toBe("The dealer has 4 or 14, and has to take a card.");
    t.pass();
    expect(lastLine(t)).toBe("The dealer draws the seven of clubs and has 21.");
  });

  it("knows a blackjack from any other 21", () => {
    expect(isNatural(cards("AS KH"))).toBe(true);
    expect(isNatural(cards("TS AH"))).toBe(true);
    expect(isNatural(cards("7S 7H 7D"))).toBe(false);
    expect(isNatural(cards("KS QH"))).toBe(false);
  });

  it("stops the dealer on every 17, also with an ace that counts 11", () => {
    expect(["KS 6H", "AS 5H", "AS 6H", "KS 7H", "9S 9H"].map((x) => dealerDraws(cards(x)))).toEqual([true, true, false, false, false]);
  });

  it("knows how risky one more card is", () => {
    // Everything but an ace on 20, only tens on 12, and nothing on 11 or with a soft hand.
    expect(["KS QH", "KS 2H", "6S 5H", "AS 6H"].map((x) => riskOf(cards(x)))).toEqual([12 / 13, 4 / 13, 0, 0]);
    expect(riskOf(cards("KS 6H"))).toBeCloseTo(8 / 13);
  });

  it.each([
    ["KS 9H", "KD 8H", "win"],
    ["KS 8H", "KD 8C", "push"],
    ["KS 7H", "KD 8H", "lose"],
    ["KS 5H 9D", "KD 6H 9C", "bust"],
    ["KS 2H", "KD 6H 9C", "win"],
    ["AS KH", "KD 9H", "blackjack"],
    ["AS KH", "7D 7H 7C", "blackjack"],
    ["AS KH", "AD QH", "push"],
    ["7S 7H 7D", "AD QH", "lose"],
    ["7S 7H 7D", "KD 6H 5C", "push"],
  ])("%s against %s is a %s", (mine, dealer, outcome) => {
    expect(outcomeOf(cards(mine), isNatural(cards(mine)), cards(dealer))).toBe(outcome);
  });

  it("doesn't call an ace and a ten from a split pair a blackjack", () => {
    expect(outcomeOf(cards("AS KH"), false, cards("KD 9H"))).toBe("win");
    expect(outcomeOf(cards("AS KH"), false, cards("7D 7H 7C"))).toBe("push");
    expect(outcomeOf(cards("AS KH"), false, cards("AD KC"))).toBe("lose");
  });

  it("pays 3 to 2 for a blackjack, rounded up", () => {
    expect([5, 10, 25, 50, 3, 1].map((n) => payFor("blackjack", n))).toEqual([8, 15, 38, 75, 5, 2]);
    expect(["win", "push", "lose", "bust"].map((x) => payFor(x as "win", 25))).toEqual([25, 0, -25, -25]);
  });
});

describe("betting", () => {
  it("asks everybody at once, with 100 chips each", () => {
    const t = table(3);
    expect(viewOf(t)).toMatchObject({ phase: "bet", round: 1, rounds: 10, last: false, staked: null, lent: [], prompt: "Everybody bets at the same time." });
    expect(waitingFor(t)).toEqual(["p1", "p2", "p3"]);
    expect(t.table.clock).toBeNull();
    expect(viewOf(t, "p1").prompt).toBe("How much do you bet?");
    expect(mineOf(t, "p1").bets).toEqual([5, 10, 25, 50, 100].map((amount) => ({ amount, all: amount === 100 })));
    expect(viewOf(t).players.p2).toMatchObject({ chips: 100, lent: 0, net: 100, place: 1, bet: null, hands: null, done: false });
  });

  it("keeps every bet to its owner until the last one is in, and lets them think again", () => {
    const t = table(3);
    const [step, news] = [t.step, lines(t)];
    bet(t, 50, 5);
    t.move("p1", { type: "bet", amount: 100 });
    expect([t.step, lines(t)]).toEqual([step, news]);
    expect(viewOf(t, "p1")).toMatchObject({ prompt: "Your bet is in. You can change it until everybody has bet.", mine: { bet: 100, free: 0, note: null } });
    for (const me of [null, "p2", "p3"]) {
      expect(viewOf(t, me).players.p1).toMatchObject({ bet: null, done: true, chips: 100 });
      expect(viewOf(t, me).staked).toBeNull();
    }
    expect(t.view("p3").seats.map((s) => s.score)).toEqual([100, 100, 100]);
    t.move("p3", { type: "bet", amount: 10 });
    expect(viewOf(t)).toMatchObject({ phase: "deal", staked: 115, players: { p1: { bet: 100 }, p2: { bet: 5 }, p3: { bet: 10 } } });
    expect(lastLine(t)).toMatch(/^The dealer shows an? \w+\. \{p1\} bets everything\.$/);
    // The hub's points still say what the round began with.
    expect(t.view("p3").seats.map((s) => s.score)).toEqual([100, 100, 100]);
  });

  it("only takes the bets it offers", () => {
    const t = table(2);
    expect(refusal(t, "p1", { type: "bet", amount: 101 })).toBe("You only have 100 chips.");
    expect(refusal(t, "p1", { type: "bet", amount: 7 })).toBe("Bet 5, 10, 25, 50, or everything you have.");
    expect(refusal(t, "p1", { type: "bet", amount: 0 })).toMatch(/didn't make sense/);
    expect(refusal(t, "p1", { type: "hit", act: 0 })).toBe("First everybody bets.");
    bet(t, 5, 5);
    expect(refusal(t, "p1", { type: "bet", amount: 10 })).toBe("The bets are in for this round.");
    expect(refusal(t, "p1", { type: "hit", act: 0 })).toMatch(/still going round/);
  });

  /** p1 has this many chips and loans when the next round begins. */
  function nextRound(chips: number, loans: number): TestTable {
    const t = spot(["KS KH", "KS KH"], { dealer: "KD 9H" });
    act(t, "p1", "stand");
    act(t, "p2", "stand");
    untilPaid(t);
    Object.assign(stateOf(t).chips, { p1: chips });
    stateOf(t).loans.p1 = loans;
    t.pass();
    return t;
  }

  it("offers everything there is to somebody with less than 50", () => {
    const t = nextRound(33, 0);
    expect(mineOf(t, "p1").bets).toEqual([{ amount: 5, all: false }, { amount: 10, all: false }, { amount: 25, all: false }, { amount: 33, all: true }]);
    expect(mineOf(nextRound(50, 0), "p1").bets!.map((b) => b.amount)).toEqual([5, 10, 25, 50]);
  });

  it("puts the last few chips in by itself", () => {
    const t = nextRound(3, 0);
    expect(waitingFor(t)).toEqual(["p2"]);
    expect(viewOf(t, "p1")).toMatchObject({ prompt: "Your last 3 chips go in.", mine: { bets: null, bet: 3 }, lent: [] });
    expect(refusal(t, "p1", { type: "bet", amount: 3 })).toBe("All you have is in already.");
    t.move("p2", { type: "bet", amount: 5 });
    expect(viewOf(t)).toMatchObject({ phase: "deal", staked: 8 });
  });

  it("doesn't wait for anybody when all bets are clear", () => {
    const t = nextRound(3, 0);
    stateOf(t).chips.p2 = 5;
    stateOf(t).phase = "pay";
    stateOf(t).round = 4;
    t.skip();
    expect(waitingFor(t)).toEqual([]);
    expect(seconds(t)).toBe(2.5);
    t.pass();
    expect(viewOf(t)).toMatchObject({ phase: "deal", staked: 8 });
  });

  it("lends 50 to whoever is broke, twice, and says so", () => {
    const t = nextRound(0, 0);
    expect(viewOf(t)).toMatchObject({ lent: ["p1"], players: { p1: { chips: 50, lent: 50, net: 0, honour: false } } });
    expect(lastLine(t)).toBe("Round 2 of 10. The house lends {p1} 50 chips.");
    expect(waitingFor(t)).toEqual(["p1", "p2"]);
    const again = nextRound(0, 1);
    expect(viewOf(again).players.p1).toMatchObject({ chips: 50, lent: 100, net: -50 });
    expect(lastLine(again)).toBe("Round 2 of 10. The house lends {p1} 50 chips, and not again.");
  });

  it("lets somebody without credit play for the honour, with 5 that cost nothing", () => {
    const t = nextRound(0, 2);
    expect(viewOf(t)).toMatchObject({ lent: [], players: { p1: { chips: 0, lent: 100, net: -100, honour: true, done: true } } });
    expect(waitingFor(t)).toEqual(["p2"]);
    expect(viewOf(t, "p1").prompt).toBe("You are playing for the honour: 5 chips from the house.");
    expect(refusal(t, "p1", { type: "bet", amount: 5 })).toBe("The house has bet 5 for you.");

    const free = { chips: { p1: 0, p2: 100 }, loans: { p1: 2, p2: 0 }, honour: ["p1"] };
    const lost = spot(["8S 8H", "KS 9H"], { dealer: "KD 9C", bets: [5, 10], change: free });
    expect(refusal(lost, "p1", { type: "split", act: 0 })).toBe("The house gives you one free bet, and no second one to split.");
    expect(refusal(lost, "p1", { type: "double", act: 0 })).toMatch(/no second one to double/);
    act(lost, "p1", "stand");
    act(lost, "p2", "stand");
    untilPaid(lost);
    expect(changes(lost)).toEqual([0, 0]);
    expect(viewOf(lost, "p1").prompt).toBe("Lost, but it was the house's money.");
    // What is won with it is real, and ends the free ride.
    const won = spot(["KS KH", "KS 9H"], { dealer: "KD 9C", bets: [5, 10], change: free });
    act(won, "p1", "stand");
    act(won, "p2", "stand");
    untilPaid(won);
    expect(viewOf(won).players.p1).toMatchObject({ chips: 5, net: -95, change: 5 });
    won.pass();
    expect(viewOf(won).players.p1).toMatchObject({ honour: false, done: true });
    expect(mineOf(won, "p1").bet).toBe(5);
  });
});

describe("dealing", () => {
  it("gives everybody two cards and the dealer an open one and a closed one", () => {
    const t = table(3);
    bet(t, 10, 10, 10);
    const s = stateOf(t);
    expect(viewOf(t).dealer).toMatchObject({ cards: [s.dealer.cards[0], null], blackjack: false, draws: false });
    expect(viewOf(t).dealer.total).toBe(countOf([s.dealer.cards[0]]).total);
    expect(mineOf(t, "p2").hands).toMatchObject([{ cards: s.hands.p2[0].cards, stake: 10, done: false, outcome: null }]);
    expect(mineOf(t, "p2")).toMatchObject({ active: null, can: null, act: 0 });
    for (const me of [null, "p1", "p3"]) expect(viewOf(t, me).players.p2.hands).toBeNull();
    // A second more for the first few rounds, when there is some advice to read under the cards.
    expect(seconds(t)).toBe(4);
    const later = table(3);
    Object.assign(stateOf(later), { round: 6 });
    bet(later, 10, 10, 10);
    expect(seconds(later)).toBe(3);
    expect(waitingFor(t)).toEqual([]);
    t.pass();
    expect(waitingFor(t)).toEqual(["p1", "p2", "p3"]);
  });

  it("takes one pack for up to four players and two from five", () => {
    for (const [people, size] of [[1, 52], [4, 52], [5, 104], [8, 104]]) {
      const t = table(people);
      bet(t, ...Array.from({ length: people }, () => 5));
      expect(everyCard(stateOf(t))).toHaveLength(size);
    }
  });

  it("has a dealer from the cast who sits at nobody's place, the same all night", () => {
    const seen = new Set<number>();
    for (let seed = 1; seed <= 40; seed++) {
      const t = table(8, { rounds: 5 }, seed);
      const { character } = viewOf(t).dealer;
      // In these tests the characters 0 to 7 sit at the table.
      expect(character).toBeGreaterThanOrEqual(8);
      expect(character).toBeLessThan(AVATAR_COUNT);
      seen.add(character);
      if (seed > 3) continue;
      t.play();
      expect(viewOf(t).dealer.character).toBe(character);
    }
    expect(seen.size).toBeGreaterThan(8);
  });
});

describe("playing", () => {
  it("takes cards from a row of your own, one by one", () => {
    const t = spot(["5S 6H", "KS 7H"], { dealer: "9D 8H", draw: ["2S 3D 9C"] });
    expect(viewOf(t, "p1")).toMatchObject({ prompt: "The dealer shows a nine. What do you do?", mine: { note: "You have 11.", active: 0, risk: 0, act: 0 } });
    act(t, "p1", "hit");
    expect(viewOf(t, "p1")).toMatchObject({ prompt: "The dealer shows a nine. What do you do?", mine: { note: "You have 13.", act: 1, hands: [{ cards: cards("5S 6H 2S"), total: 13, text: "13" }] } });
    act(t, "p1", "hit");
    expect(mineOf(t, "p1").hands[0].total).toBe(16);
    expect(waitingFor(t)).toEqual(["p1", "p2"]);
    act(t, "p1", "stand");
    expect(waitingFor(t)).toEqual(["p2"]);
    expect(viewOf(t, "p1")).toMatchObject({ prompt: "You are done. Only {p2} is still playing.", mine: { note: "You have 16." } });
    expect(refusal(t, "p1", { type: "hit", act: 3 })).toBe("You have played your hand. Wait for the others.");
  });

  it("says no more to the others than who is done", () => {
    const t = spot(["5S 6H", "KS 7H", "2S 2D"], { dealer: "9D 8H", draw: ["KS", "KH"], bets: [10, 10, 10] });
    const before = [t.step, JSON.stringify(viewOf(t))];
    act(t, "p1", "double");
    act(t, "p2", "hit");
    expect(t.step).toBe(before[0]);
    for (const me of [null, "p3"]) {
      const v = viewOf(t, me);
      expect(v.players.p1).toMatchObject({ hands: null, bet: 10, done: true, change: null });
      expect(v.players.p2).toMatchObject({ hands: null, done: true });
      expect(v.staked).toBe(30);
    }
    const now = viewOf(t);
    now.players.p1.done = now.players.p2.done = false;
    expect(JSON.stringify(now)).toBe(before[1]);
  });

  it("doesn't take a second card for a double tap", () => {
    const t = spot(["5S 4H", "KS 7H"], { dealer: "9D 8H", draw: ["2S 3D"] });
    act(t, "p1", "hit");
    expect(refusal(t, "p1", { type: "hit", act: 0 })).toBe("Your hand has changed. Have another look.");
  });

  it("ends a hand by itself above 21, and at 21", () => {
    const t = spot(["KS 6H", "KS 6H", "KS 6H"], { dealer: "9D 8H", draw: ["7S", "5D", "4H"] });
    act(t, "p1", "hit");
    expect(viewOf(t, "p1")).toMatchObject({ prompt: "You are done. 2 people are still playing.", mine: { note: "23 is too many.", active: null, hands: [{ bust: true, done: true, text: "23, too many", outcome: "bust", change: -10 }] } });
    act(t, "p2", "hit");
    expect(viewOf(t, "p2")).toMatchObject({ prompt: "You are done. Only {p3} is still playing.", mine: { note: "You have 21.", active: null, hands: [{ total: 21, blackjack: false, done: true, outcome: null }] } });
    act(t, "p3", "hit");
    expect(waitingFor(t)).toEqual(["p3"]);
  });

  it("leaves a blackjack to its owner to show, and tells nobody", () => {
    const t = spot(["AS KH", "KS 7H"], { dealer: "9D 8H" });
    expect(waitingFor(t)).toEqual(["p1", "p2"]);
    expect(viewOf(t, "p1")).toMatchObject({ mine: { note: "Blackjack!", can: { stand: { can: true }, hit: { can: false }, double: { can: false } } } });
    expect(refusal(t, "p1", { type: "hit", act: 0 })).toBe("You have a blackjack. It doesn't get any better.");
    act(t, "p1", "stand");
    expect(viewOf(t, "p1")).toMatchObject({ prompt: "You are done. Only {p2} is still playing.", mine: { note: "Blackjack! Not a word to anybody." } });
    act(t, "p2", "stand");
    expect(lastLine(t)).toBe("{p1} has a blackjack.");
  });

  it("doubles: twice the bet and one last card", () => {
    const t = spot(["5S 6H", "KS 7H"], { dealer: "9D 8H", draw: ["4S"], bets: [25, 10] });
    act(t, "p1", "double");
    expect(mineOf(t, "p1")).toMatchObject({ active: null, free: 50, hands: [{ stake: 50, doubled: true, total: 15, done: true }] });
    act(t, "p2", "stand");
    expect(viewOf(t).staked).toBe(60);
    untilPaid(t);
    expect(changes(t)).toEqual([-50, 0]);
  });

  it("doesn't double after a card, or without the chips", () => {
    const t = spot(["2S 3H", "KS 7H"], { dealer: "9D 8H", bets: [50, 100], draw: ["2D"] });
    expect(refusal(t, "p2", { type: "double", act: 0 })).toBe("You need 100 more chips to double, and you have none left.");
    act(t, "p1", "hit");
    expect(refusal(t, "p1", { type: "double", act: 1 })).toBe("You can only double before you take a card.");
    expect(mineOf(t, "p1").can).toMatchObject({ hit: { can: true, why: null }, stand: { can: true }, double: { can: false }, split: { can: false } });
  });

  it("splits a pair into two hands, and plays them one after the other", () => {
    const t = spot(["8S 8H", "KS 7H"], { dealer: "6D KH KC", draw: ["3S KD 5C 6C"], bets: [25, 10] });
    act(t, "p1", "split");
    expect(mineOf(t, "p1")).toMatchObject({ active: 0, act: 1, free: 50, hands: [{ cards: cards("8S 3S"), stake: 25, done: false }, { cards: cards("8H KD"), stake: 25, done: false }] });
    expect(viewOf(t, "p1")).toMatchObject({ prompt: "The dealer shows a six. What do you do?", mine: { note: "First hand: you have 11." } });
    expect(refusal(t, "p1", { type: "split", act: 1 })).toBe("You can only split once.");
    // Doubling is fine with either of them.
    act(t, "p1", "double");
    expect(mineOf(t, "p1")).toMatchObject({ active: 1, free: 25, hands: [{ total: 16, stake: 50, doubled: true, done: true }, { done: false }] });
    expect(mineOf(t, "p1").note).toBe("Second hand: you have 18.");
    act(t, "p1", "stand");
    expect(mineOf(t, "p1").note).toBe("Both hands are done.");
    act(t, "p2", "stand");
    expect(viewOf(t).players.p1.hands).toHaveLength(2);
    untilPaid(t);
    // The dealer went over with 26, so both of them are paid.
    expect(stateOf(t).paid!.p1).toEqual({ hands: [{ outcome: "win", change: 50 }, { outcome: "win", change: 25 }], change: 75 });
    expect(viewOf(t).players.p1).toMatchObject({ chips: 175, change: 75 });
  });

  it("splits only pairs of one rank, before anything else, with the chips for it", () => {
    const t = spot(["KS QH", "8S 8H", "8S 8D"], { dealer: "6D KH", bets: [10, 75, 10], draw: ["", "", "2H"] });
    expect(refusal(t, "p1", { type: "split", act: 0 })).toBe("Only a pair can be split, before you take a card.");
    expect(refusal(t, "p2", { type: "split", act: 0 })).toBe("You need 75 more chips to split, and you have 25 left.");
    act(t, "p3", "hit");
    expect(refusal(t, "p3", { type: "split", act: 1 })).toMatch(/Only a pair/);
  });

  it("pays an ace and a ten from split aces like any 21, and stands on it by itself", () => {
    const t = spot(["AS AH", "KS 7H"], { dealer: "6D KH 4S", draw: ["KD QC"] });
    act(t, "p1", "split");
    expect(mineOf(t, "p1")).toMatchObject({ active: null, hands: [{ total: 21, blackjack: false, done: true, text: "21" }, { total: 21, blackjack: false }] });
    act(t, "p2", "stand");
    untilPaid(t);
    expect(changes(t)).toEqual([20, -10]);
  });

  it("gives everybody else and the dealer the same cards, whatever somebody does", () => {
    const after = (...what: Act[]) => {
      const t = table(3, {}, 11);
      bet(t, 10, 10, 10);
      t.pass();
      for (const type of what) if (waitingFor(t).includes("p1")) act(t, "p1", type);
      if (waitingFor(t).includes("p1")) act(t, "p1", "stand");
      const { p2, p3 } = stateOf(t).rows;
      return JSON.stringify([p2, p3, stateOf(t).shoe, stateOf(t).dealer]);
    };
    expect(after("hit")).toBe(after());
    expect(after("double")).toBe(after());
    expect(after("hit", "hit", "hit")).toBe(after());
  });
});

describe("the dealer", () => {
  it("lets all hands be seen first, then turns a card, then draws one card a step", () => {
    const t = spot(["KS 9H", "KS 5H", "9S 9H"], { dealer: "2D 3H 4S AS 6C 9D", draw: ["", "KD"] });
    act(t, "p1", "stand");
    act(t, "p2", "hit");
    act(t, "p3", "stand");
    expect(viewOf(t)).toMatchObject({ phase: "show", prompt: "All hands are open. Now the dealer.", dealer: { cards: ["2D", null], total: 2 } });
    expect(viewOf(t).players.p2.hands).toMatchObject([{ total: 25, bust: true, outcome: "bust" }]);
    expect(viewOf(t).players.p1.hands).toMatchObject([{ total: 19, outcome: null, change: null }]);
    expect(lastLine(t)).toBe("{p2} went over 21. The others wait for the dealer.");
    expect(seconds(t)).toBeCloseTo(3.4);

    const seen: [string, string, boolean][] = [];
    const steps = [t.step];
    t.pass();
    while (viewOf(t).phase === "dealer") {
      const { text, draws } = viewOf(t).dealer;
      seen.push([text, viewOf(t).players.p1.hands![0].outcome!, draws]);
      steps.push(t.step);
      expect(seconds(t)).toBeGreaterThan(2);
      t.pass();
    }
    // As things stand Ana wins against 5, 9 and 16. An ace that would make 20 counts, and stops the dealer.
    expect(seen).toEqual([["5", "win", true], ["9", "win", true], ["20", "lose", false]]);
    expect(new Set(steps).size).toBe(steps.length);
    expect(changes(t)).toEqual([-10, -10, -10]);
    expect(lastLine(t)).toBe("The house takes every single bet.");
  });

  it("stands on a soft 17", () => {
    const t = spot(["KS 7H"], { dealer: "AD 6H 4S" });
    act(t, "p1", "stand");
    untilPaid(t);
    expect(viewOf(t).dealer).toMatchObject({ cards: cards("AD 6H"), text: "17" });
    expect(changes(t)).toEqual([0]);
    expect(viewOf(t, "p1").prompt).toBe("A draw. Your bet comes back.");
  });

  it("goes over 21 with a word for it, and pays everybody who is still in", () => {
    const t = spot(["KS 2H", "KS 3H"], { dealer: "KD 6H 9S" });
    act(t, "p1", "stand");
    act(t, "p2", "stand");
    t.pass();
    expect(viewOf(t)).toMatchObject({ prompt: "The dealer has 16, and has to take a card.", dealer: { draws: true } });
    t.pass();
    expect(lastLine(t)).toBe("The dealer draws the nine of spades: 25, too many!");
    expect(viewOf(t)).toMatchObject({ prompt: "The dealer has 25, too many!", dealer: { bust: true, draws: false } });
    t.pass();
    expect(changes(t)).toEqual([10, 10]);
    expect(lastLine(t)).toBe("Everybody wins, and the dealer is not amused.");
  });

  it("takes no card that nobody is waiting for", () => {
    const bust = spot(["KS 6H"], { dealer: "KD 6D 5S", draw: ["KH"] });
    act(bust, "p1", "hit");
    expect(untilPaid(bust)).toBe(2);
    expect(viewOf(bust).dealer.cards).toEqual(cards("KD 6D"));
    expect(changes(bust)).toEqual([-10]);

    // Only the dealer's first two cards can spoil a blackjack.
    const lucky = spot(["AS KH", "KS 6H"], { dealer: "KD 6D 5S", draw: ["", "KH"], bets: [25, 10] });
    act(lucky, "p1", "stand");
    act(lucky, "p2", "hit");
    expect(untilPaid(lucky)).toBe(2);
    expect(changes(lucky)).toEqual([38, -10]);
    expect(lastLine(lucky)).toBe("{p1} wins 38 chips.");
  });

  it("takes every first bet with a blackjack, but not from another blackjack", () => {
    const t = spot(["AS KH", "5S 6H", "KS 9H"], { dealer: "AD KD", draw: ["", "KH"], bets: [50, 25, 10] });
    act(t, "p1", "stand");
    act(t, "p2", "double");
    act(t, "p3", "stand");
    t.pass();
    expect(lastLine(t)).toBe("The dealer turns over a king. That is a blackjack.");
    expect(viewOf(t).dealer).toMatchObject({ blackjack: true, text: "blackjack", draws: false });
    expect(viewOf(t, "p1").prompt).toBe("Two blackjacks. Your bet comes back.");
    expect(viewOf(t, "p2")).toMatchObject({ prompt: "The dealer has a blackjack. It only takes your first bet.", players: { p2: { hands: [{ stake: 50, outcome: "lose", change: -25 }] } } });
    expect(viewOf(t, "p3").prompt).toBe("The dealer has a blackjack.");
    untilPaid(t);
    // Even 21 with three cards loses to it.
    expect(changes(t)).toEqual([0, -25, -10]);
    expect(lastLine(t)).toBe("Nobody wins. {p1} gets the bet back.");
  });

  it("counts people instead of naming them when there are too many for a line", () => {
    const over = (n: number) => {
      const t = spot(Array.from({ length: 6 }, () => "KS 9H"), { dealer: "TD 8D", draw: Array.from({ length: 6 }, () => "5C") });
      stateOf(t).order.forEach((id, i) => act(t, id, i < n ? "hit" : "stand"));
      return t;
    };
    expect(lastLine(over(2))).toBe("{p1} and {p2} went over 21. The others wait for the dealer.");
    expect(lastLine(over(3))).toBe("{p1}, {p2} and {p3} went over 21.");
    const four = over(4);
    expect(lastLine(four)).toBe("4 players went over 21.");
    untilPaid(four);
    expect(lastLine(four)).toBe("{p5} and {p6} win 10 chips each.");
  });

  it("doesn't forget the second hand of a split when it sums up the table", () => {
    // 24 and 19 against 19: one bet is gone, the other one comes back.
    const lost = spot(["9S 9H", "KS 7H"], { dealer: "8D AD", draw: ["5S KD KC", ""] });
    act(lost, "p1", "split", "hit", "stand");
    act(lost, "p2", "stand");
    expect(stateOf(lost).phase).toBe("show");
    expect(lastLine(lost)).toBe("All hands are open. Now it is up to the dealer.");
    untilPaid(lost);
    expect(changes(lost)).toEqual([-10, -10]);
    expect(lastLine(lost)).toBe("Nobody wins. {p1} gets one bet back.");

    // 20 and 18 against 19: one won, one lost.
    const even = spot(["9S 9H", "KS 7H"], { dealer: "8D AD", draw: ["AS 9D", ""] });
    act(even, "p1", "split", "stand", "stand");
    act(even, "p2", "stand");
    expect(lastLine(even)).toBe("All hands are open, and nobody went over 21.");
    untilPaid(even);
    expect(changes(even)).toEqual([0, -10]);
    expect(lastLine(even)).toBe("Nobody comes out ahead this round.");
  });

  it("gives back what a split or a double put on top, but keeps that quiet until the card is turned", () => {
    const t = spot(["8S 8H", "5S 6H", "2S 2H"], { dealer: "KD AD", draw: ["3S KD KC", "KH", "KS KC 9C QC"], bets: [25, 10, 10] });
    act(t, "p1", "split", "double", "stand");
    act(t, "p2", "hit");
    act(t, "p3", "split", "hit", "hit");
    expect(mineOf(t, "p3").hands.map((h) => [h.text, h.change])).toEqual([["21", null], ["22, too many", -10]]);
    expect(viewOf(t).phase).toBe("show");
    expect(viewOf(t).players.p3.hands![1]).toMatchObject({ outcome: "bust", change: -10 });
    untilPaid(t);
    expect(stateOf(t).paid!.p1.hands).toEqual([{ outcome: "lose", change: -25 }, { outcome: "lose", change: 0 }]);
    expect(stateOf(t).paid!.p3).toMatchObject({ hands: [{ outcome: "lose", change: -10 }, { outcome: "bust", change: 0 }], change: -10 });
    // Everything that isn't lost is back in their hands.
    expect(viewOf(t, "p1")).toMatchObject({ prompt: "You lose 25 chips.", mine: { free: 75 } });

    // A doubled hand over 21 looks the same with a blackjack under there and without one.
    const [quiet, plain] = ["KD AD", "KD 7D"].map((dealer) => {
      const other = spot(["KS 6H", "KS 7H"], { dealer, draw: ["9C"] });
      act(other, "p1", "double");
      return other;
    });
    expect(mineOf(quiet, "p1").hands).toMatchObject([{ outcome: "bust", change: -20 }]);
    expect(JSON.stringify(quiet.view("p1"))).toBe(JSON.stringify(plain.view("p1")));
    act(quiet, "p2", "stand");
    expect(viewOf(quiet).players.p1.hands).toMatchObject([{ outcome: "bust", change: -20 }]);
    untilPaid(quiet);
    expect(changes(quiet)).toEqual([-10, -10]);
  });
});

describe("the match", () => {
  it("ends after the last round, once that has been seen", () => {
    const t = spot(["KS KH", "KS 9H"], { dealer: "KD 9C", bets: [50, 50], change: { round: 10, loans: { p1: 1, p2: 0 } } });
    act(t, "p1", "stand");
    act(t, "p2", "stand");
    expect(viewOf(t).last).toBe(true);
    untilPaid(t);
    // Nine seconds, doubled without a TV, with nobody waiting.
    expect(seconds(t)).toBe(18);
    expect(t.view("p1").carryOn).toEqual({ ids: [], left: 2 });
    expect(viewOf(t)).toMatchObject({ phase: "pay", players: { p1: { chips: 150, lent: 50, net: 100, place: 1 }, p2: { chips: 100, net: 100, place: 1 } } });
    expect(t.over).toBe(false);
    t.pass();
    expect(t.table.results).toEqual({ places: [{ id: "p1", score: 100, place: 1 }, { id: "p2", score: 100, place: 1 }], headline: "Ana and Bo share the win with 100 chips" });
    expect(viewOf(t).phase).toBe("over");
  });

  it("speaks of a single chip as one", () => {
    const t = spot(["KS KH", "KS 9H"], { dealer: "KD 9C", draw: ["", "KD"], bets: [1, 1], change: { chips: { p1: 1, p2: 1 } } });
    expect(refusal(t, "p1", { type: "split", act: 0 })).toBe("You need one more chip to split, and you have none left.");
    act(t, "p1", "stand");
    act(t, "p2", "hit");
    untilPaid(t);
    expect(lastLine(t)).toBe("{p1} wins one chip.");
    expect([viewOf(t, "p1").prompt, viewOf(t, "p2").prompt]).toEqual(["You win one chip.", "You lose one chip."]);
  });

  it("only takes a glance at the other rounds", () => {
    const t = spot(["KS KH"], { dealer: "KD 9C" });
    act(t, "p1", "stand");
    // Somebody alone needn't be shown their own hand for long.
    expect([viewOf(t, "p1").prompt, seconds(t)]).toEqual(["Now the dealer.", 1.5]);
    untilPaid(t);
    expect(seconds(t)).toBe(5);
    expect(viewOf(t).sheet).toEqual([{ p1: 10 }]);
    t.pass();
    expect(viewOf(t)).toMatchObject({ phase: "bet", round: 2, dealer: { cards: [], total: 0, text: "" }, players: { p1: { chips: 110, change: null, bet: null } } });
  });

  it("is a game against the house for somebody alone", () => {
    const end = (chips: number) => {
      const t = spot(["KS KH"], { dealer: "KD KC", change: { round: 10, chips: { p1: chips } } });
      act(t, "p1", "stand");
      untilPaid(t);
      t.pass();
      return t.table.results!;
    };
    expect(end(140)).toMatchObject({ headline: "Ana beats the house and goes home with 140 chips", together: "won" });
    expect(end(100)).toMatchObject({ headline: "Ana breaks even with 100 chips", together: "lost" });
    expect(end(35)).toMatchObject({ headline: "The house wins. Ana is left with 35 chips", together: "lost" });
  });

  it("plays 5, 10 or 20 rounds", () => {
    for (const rounds of [5, 10, 20]) expect(stateOf(table(2, { rounds }).play()).sheet).toHaveLength(rounds);
  });
});

describe("the clock", () => {
  it("runs only if somebody asked for it, for bets and for cards", () => {
    const t = table(2, { clock: 25 });
    expect(seconds(t)).toBe(25);
    t.move("p1", { type: "bet", amount: 50 });
    t.pass();
    // Whoever was late has bet the least there is.
    expect(viewOf(t).players).toMatchObject({ p1: { bet: 50 }, p2: { bet: 5 } });
    t.pass();
    expect([viewOf(t).phase, seconds(t)]).toEqual(["play", 25]);
  });

  it("plays by the book for whoever is late, also with two hands", () => {
    const t = spot(["8S 8H", "KS 2H", "KS 9H", "AS KS"], { dealer: "6D KH KC", draw: ["3S KD 5C 6C"], options: { clock: 60 } });
    act(t, "p3", "hit");
    t.skip();
    const { p1, p2, p4 } = stateOf(t).hands;
    // Eights are split against a six, the eleven is doubled, and nobody takes a card with twelve.
    expect(p1).toMatchObject([{ cards: cards("8S 3S 5C"), done: "double" }, { cards: cards("8H KD"), done: "stand" }]);
    expect(p2).toMatchObject([{ cards: cards("KS 2H"), done: "stand" }]);
    expect(p4).toMatchObject([{ done: "blackjack" }]);
    expect(viewOf(t).phase).toBe("show");
  });
});

/* ------------------------------------------------------------------ */

/** Every card there is, wherever it lies. */
function everyCard(s: State): Card[] {
  return [...Object.values(s.hands).flatMap((hands) => hands.flatMap((hand) => hand.cards)), ...Object.values(s.rows).flat(), ...s.shoe, ...s.dealer.cards];
}

/** Any move that is allowed, for a player who thinks of nothing. */
function anyMove(view: View, rng: () => number): Move {
  const mine = view.mine!;
  if (mine.bets) return { type: "bet", amount: pickOne(mine.bets, rng).amount };
  return { type: pickOne(ACTS.filter((what) => mine.can![what].can), rng), act: mine.act };
}

/** Plays a match in which everybody does anything, and calls `look` before every step. */
function wild(t: TestTable, look: (s: State) => void): TestTable {
  while (!t.over) {
    look(stateOf(t));
    const id = waitingFor(t)[0];
    if (id) t.move(id, anyMove(viewOf(t, id), t.rng));
    else t.pass();
  }
  look(stateOf(t));
  return t;
}

describe("a few thousand rounds", () => {
  it("accounts for every card and every chip after every move", () => {
    const packs = [pack().sort().join(), pack({ packs: 2 }).sort().join()];
    let rounds = 0;
    for (let seed = 1; seed <= 160; seed++) {
      const people = 1 + (seed % 8);
      const t = wild(table(people, { rounds: 10 + 10 * (seed % 2) }, seed), (s) => {
        const wrong = (what: string) => new Error(`${what} at ${rules.step(s)}, seed ${seed}`);
        if (s.dealer.cards.length && everyCard(s).sort().join() !== packs[people > 4 ? 1 : 0]) throw wrong("a card is missing or there twice");
        for (const id of s.order) {
          const won = s.sheet.reduce((sum, round) => sum + round[id], 0);
          if (s.chips[id] !== 100 + 50 * s.loans[id] + won || s.chips[id] < 0 || s.loans[id] > 2) throw wrong(`${id} has the wrong chips`);
          if (s.phase !== "pay" && s.phase !== "over" && freeChips(s, id) < 0) throw wrong(`${id} stakes chips that aren't there`);
          if ((s.hands[id] ?? []).some((hand) => !hand.done) && !s.rows[id].length) throw wrong(`${id} has no card left to draw`);
        }
      });
      rounds += stateOf(t).sheet.length;
    }
    expect(rounds).toBeGreaterThan(2000);
  });

  it("has enough cards for the longest hands there are", () => {
    const pipsIn = (list: readonly Card[]) => list.reduce((sum, card) => sum + pipsOf(card), 0);
    // Two aces are split. The first goes from 20 to 30, and the second is at 20 again: that takes 48.
    const t = spot(["AS AH", "KS 7H"], { dealer: "9D 8H", draw: ["9S 9H 9D AD KD 9C AC"] });
    act(t, "p1", "split", "hit", "hit", "hit", "hit", "hit");
    expect(mineOf(t, "p1").hands.map((h) => h.text)).toEqual(["30, too many", "20"]);
    expect(waitingFor(t)).toEqual(["p1", "p2"]);
    const drawn = pipsIn(mineOf(t, "p1").hands.flatMap((h) => h.cards.slice(1)));
    expect(drawn).toBe(48);
    for (const [people, packs] of [[4, 1], [8, 2]] as const) {
      for (let seed = 1; seed <= 60; seed++) {
        const full = table(people, {}, seed);
        bet(full, ...Array.from({ length: people }, () => 5));
        // So there has to be one more card after that, in every row.
        for (const row of Object.values(stateOf(full).rows)) expect(pipsIn(row)).toBeGreaterThan(drawn);
      }
      // And the packs are big enough: 20 on the table and 48 and a ten in the row for each, and 16 and a ten for the dealer.
      expect(people * (20 + drawn + 10) + 26).toBeLessThanOrEqual(pipsIn(pack({ packs })));
    }
  });

  it("never shows a screen a card it shouldn't see", () => {
    for (let seed = 1; seed <= 24; seed++) {
      const people = 1 + (seed % 8);
      const t = table(people, { rounds: 5 }, seed);
      wild(t, (s) => {
        if (!s.dealer.cards.length) return;
        const closed = s.phase === "deal" || s.phase === "play";
        for (const me of [null, ...s.order]) {
          const screen = JSON.stringify(t.view(me));
          const hidden = [...Object.values(s.rows).flat(), ...s.shoe, ...(s.dealer.turned ? [] : [s.dealer.cards[1]]), ...(closed ? s.order.filter((id) => id !== me).flatMap((id) => s.hands[id].flatMap((h) => h.cards)) : [])];
          for (const card of hidden) if (screen.includes(`"${card}"`)) throw new Error(`${me ?? "everybody"} can see ${card} at ${t.step}`);
        }
        // What stands outside of `mine` says no more than whether somebody is done.
        if (s.phase === "play") for (const id of s.order) if (!/^(You are done\. (Only|\d)|The dealer shows an? \w+\. What do you do\?$)/.test(viewOf(t, id).prompt)) throw new Error(viewOf(t, id).prompt);
        // Until all hands are open the news only speaks of the dealer's first card.
        const said = s.news.slice(s.news.findLastIndex((x) => x.sound === "shuffle")).map((x) => x.text).join(" ");
        if (closed) expect(said).toMatch(new RegExp(`^The dealer shows an? ${rankName(rankOf(s.dealer.cards[0]))}\\.[^.]*\\.?$`));
      });
    }
  });

  it("offers a phone exactly what the rules allow", () => {
    let tried = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const t = table(1 + (seed % 4), { rounds: 10 }, seed);
      wild(t, (s) => {
        for (const id of s.order) {
          const mine = mineOf(t, id);
          for (const type of ACTS) {
            const saved = t.table;
            const res = t.move(id, { type, act: mine.act }, { quiet: true });
            const [can, why] = [mine.can?.[type].can ?? false, mine.can?.[type].why];
            if (res.ok !== can || (!res.ok && why && res.message !== why)) throw new Error(`${id} may ${can ? "" : "not "}${type} at ${t.step}`);
            t.table = saved;
            tried++;
          }
        }
      });
    }
    expect(tried).toBeGreaterThan(3000);
  });

  it("doesn't mind in which order the database files things", () => {
    const filed = (x: unknown): unknown => {
      if (Array.isArray(x)) return x.map(filed);
      if (typeof x !== "object" || x === null) return x;
      const keys = Object.keys(x).sort((a, b) => a.length - b.length || (a < b ? -1 : 1));
      return Object.fromEntries(keys.map((key) => [key, filed(x[key as keyof typeof x])]));
    };
    const play = (file: boolean) => {
      const t = new TestTable(meta, rules, { people: 3, bots: 2, seed: 9, options: { rounds: 5 } });
      while (!t.over) {
        if (file) t.table.state = filed(t.table.state);
        if (t.answer() === 0) t.pass();
      }
      return JSON.stringify([t.table.results, viewOf(t).players, lines(t)]);
    };
    expect(play(true)).toBe(play(false));
  });
});

describe("the computer player", () => {
  const thinks = (hand: string, dealer: string, change: Partial<State> = {}) => decide(viewOf(spot([hand], { dealer: `${dealer} 5H`, change }), "p1"));

  it.each<[string, string, Act]>([
    ["KS 6H", "KD", "hit"],
    ["KS 6H", "6D", "stand"],
    ["KS 2H", "2D", "hit"],
    ["KS 2H", "4D", "stand"],
    ["KS 7H", "AD", "stand"],
    ["6S 5H", "6D", "double"],
    ["6S 5H", "KD", "double"],
    ["6S 5H", "AD", "hit"],
    ["6S 4H", "KD", "hit"],
    ["5S 5H", "9D", "double"],
    ["5S 4H", "2D", "hit"],
    ["5S 4H", "3D", "double"],
    ["AS 7H", "9D", "hit"],
    ["AS 7H", "7D", "stand"],
    ["AS 7H", "6D", "double"],
    ["AS 6H", "KD", "hit"],
    ["AS 8H", "6D", "stand"],
    ["8S 8H", "6D", "split"],
    ["8S 8H", "KD", "split"],
    ["AS AH", "9D", "split"],
    ["AS AH", "AD", "split"],
    ["2S 2H", "8D", "hit"],
    ["KS KH", "6D", "stand"],
    ["9S 9H", "7D", "stand"],
    ["9S 9H", "8D", "split"],
    ["AS KH", "AD", "stand"],
  ])("with %s against %s it says %s", (hand, dealer, what) => {
    expect(thinks(hand, dealer)).toBe(what);
  });

  describe("betting", () => {
    /** What somebody bets with these chips each, a hundred times over. */
    const bets = (computer: boolean, chips: number[], change: Partial<State> = {}) => {
      const t = table(chips.length);
      Object.assign(stateOf(t), { chips: Object.fromEntries(chips.map((n, i) => [`p${i + 1}`, n])), ...change });
      const { seats, ...info } = t.info();
      const around = { ...info, seats: seats.map((s) => ({ ...s, bot: computer })) };
      return Array.from({ length: 100 }, () => (rules.bot(viewOf(t, "p1"), "p1", t.rng, around) as { amount: number }).amount);
    };
    const mean = (list: number[]) => list.reduce((sum, x) => sum + x, 0) / list.length;

    it("is bolder at a big table and when it is behind, and sits on its chips when it is ahead", () => {
      const level = (people: number) => mean(bets(true, Array.from({ length: people }, () => 100)));
      expect(level(2)).toBeGreaterThan(20);
      expect(level(8)).toBeGreaterThan(level(2) + 10);
      expect(mean(bets(true, [100, 180]))).toBeGreaterThan(level(2) + 10);
      expect(mean(bets(true, [100, 40]))).toBeLessThan(15);
    });

    it("bets what it takes in the last round", () => {
      const last = { round: 10 };
      // Twenty behind: 25 gets it past. In front it leaves the other one no gift.
      expect(new Set(bets(true, [100, 120], last))).toEqual(new Set([25]));
      expect(new Set(bets(true, [60, 200], last))).toEqual(new Set([60]));
      expect(new Set(bets(true, [100, 90], last))).toEqual(new Set([10]));
    });

    it("is careful with the chips of somebody whose phone is asleep", () => {
      expect(new Set(bets(false, [100, 300]))).toEqual(new Set([10]));
      expect(new Set(bets(false, [100, 300], { round: 10 }))).toEqual(new Set([10]));
    });
  });

  it("finds something else when it can't pay for a double or a split", () => {
    const broke = { chips: { p1: 10 } };
    expect(thinks("6S 5H", "6D", broke)).toBe("hit");
    expect(thinks("8S 8H", "6D", broke)).toBe("stand");
    expect(byTheBook.hits(cards("8S 8H"), 7)).toBe(true);
  });

  it("beats somebody who does anything", () => {
    let won = 0;
    const games = 300;
    for (let seed = 1; seed <= games; seed++) {
      const t = table(2, {}, seed);
      while (!t.over) {
        const id = waitingFor(t)[randInt(t.rng, waitingFor(t).length)];
        if (!id) t.pass();
        else t.move(id, id === "p1" ? (rules.bot(viewOf(t, id), id, t.rng, t.info()) as Move) : anyMove(viewOf(t, id), t.rng));
      }
      const [first, second] = t.table.results!.places;
      won += first.place === second.place ? 0.5 : first.id === "p1" ? 1 : 0;
    }
    // About 88 in 100.
    expect(won / games).toBeGreaterThan(0.78);
  });
});
