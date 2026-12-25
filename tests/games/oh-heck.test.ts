import { describe, expect, it, vi } from "vitest";
import { cardName, pack, without, type Card } from "@/cards/cards";
import { fromSeat } from "@/cards/tricks";
import { pickOne, randInt, shuffle } from "@/game/rng";
import { sizesFor } from "@/games/oh-heck/engine";
import meta from "@/games/oh-heck/meta";
import rules, { type HandRecord, type Move, type State, type View } from "@/games/oh-heck/rules";
import { pointsFor, scoreLine } from "@/games/oh-heck/scoring";
import { isRefusal, type Options, type PlayerId } from "@/hub/contract";
import { TestTable } from "../hub/harness";

// Whole matches take a while on a busy machine.
vi.setConfig({ testTimeout: 60_000 });

const PEOPLE = ["p1", "p2", "p3", "p4"];
/** The dealer bids last, and nobody has a grudge. */
const IN_TURN: Options = { bids: "turns", grudge: false };

/** A table of people without computer players. p1 deals the first hand. Unless it says otherwise everybody bids at once, with grudge bets. */
function table(opts: { people?: number; options?: Options; seed?: number; gameNo?: number } = {}): TestTable {
  return new TestTable(meta, rules, { people: 4, bots: 0, ...opts });
}

const stateOf = (t: TestTable) => t.table.state as State;
const viewOf = (t: TestTable, me: PlayerId | null = null) => t.view(me).view as View;
const mineOf = (t: TestTable, me: PlayerId) => viewOf(t, me).mine!;
const waitingFor = (t: TestTable) => rules.waiting(stateOf(t));
/** Whoever has to do something now, or the first of them, if anybody. */
const askedOf = (t: TestTable): PlayerId | undefined => waitingFor(t)[0];
/** What the computer would do in this seat. */
const thinks = (t: TestTable, me: PlayerId) => rules.bot(viewOf(t, me), me, t.rng, t.info()) as Move | null;
const lines = (t: TestTable) => stateOf(t).news.map((x) => x.text);

/** Lets the pacing run until somebody has to do something. */
function settle(t: TestTable): TestTable {
  while (!t.over && !askedOf(t)) t.pass();
  return t;
}

/** Everything in play, wherever it is. */
function everyCard(s: State): Card[] {
  return [s.upcard, ...s.stock, ...Object.values(s.hands).flat(), ...s.trick.map((p) => p.card), ...s.tricks.flatMap((x) => x.plays.map((p) => p.card))];
}

/**
 * A hand laid out on purpose, with four people, about to bid. p4 deals, so p1
 * leads, unless it says otherwise. What isn't mentioned is in the stock.
 */
function position(o: { hands: Card[][]; upcard: Card } & Partial<Omit<State, "hands" | "upcard">>, options: Options = {}): TestTable {
  const t = table({ options });
  const { hands, ...rest } = o;
  const size = hands[0].length + (o.tricks?.length ?? 0);
  const sizes = sizesFor("down");
  const used = [o.upcard, ...hands.flat(), ...(o.trick ?? []).map((p) => p.card), ...(o.tricks ?? []).flatMap((x) => x.plays.map((p) => p.card))];
  t.table.state = {
    ...stateOf(t),
    phase: "bid",
    sizes,
    handNo: sizes.indexOf(size) + 1,
    dealer: "p4",
    turn: "p1",
    stock: without(pack(), used),
    hands: Object.fromEntries(PEOPLE.map((id, i) => [id, hands[i]])),
    taken: Object.fromEntries(PEOPLE.map((id) => [id, 0])),
    ...rest,
  } satisfies State;
  t.table.clock = null;
  return t;
}

/** Says these numbers, beginning after the dealer. After the last one the first card may be led. */
function say(t: TestTable, ...bids: number[]): TestTable {
  for (const n of bids) {
    const { order, dealer } = stateOf(t);
    t.move(fromSeat(order, dealer).slice(1).concat(dealer).find((id) => waitingFor(t).includes(id))!, { type: "bid", n });
  }
  if (["reveal", "ready"].includes(viewOf(t).phase)) t.pass();
  return t;
}

/** Bids at once, for p1 to p4: a number and whom they bet on. The first card may be led after that. */
function bet(t: TestTable, ...answers: [n: number, grudge: PlayerId | null][]): TestTable {
  answers.forEach(([n, grudge], i) => t.move(PEOPLE[i], { type: "bid", n, grudge }));
  if (viewOf(t).phase === "reveal") t.pass();
  return t;
}

/** Plays these cards, whoever's turn it is. */
function lay(t: TestTable, ...cards: Card[]): TestTable {
  for (const card of cards) t.move(stateOf(t).turn, { type: "play", card });
  return t;
}

function refusal(t: TestTable, me: PlayerId, move: unknown): string {
  const before = JSON.stringify(t.table.state);
  const res = t.move(me, move, { quiet: true });
  expect(JSON.stringify(t.table.state)).toBe(before);
  return res.ok ? "it was allowed" : res.message;
}

/** Hands of two cards with hearts as trumps, for trying things out. */
const TWO = { upcard: "9H", hands: [["AS", "3D"], ["KS", "2H"], ["4S", "5H"], ["7C", "8D"]] };

describe("dealing", () => {
  it("follows the option for the number of cards", () => {
    expect(sizesFor("down")).toEqual([7, 6, 5, 4, 3, 2, 1]);
    expect(sizesFor("quick")).toEqual([5, 4, 3, 2, 1]);
    expect(sizesFor("both")).toEqual([1, 2, 3, 4, 5, 6, 7, 6, 5, 4, 3, 2, 1]);
    expect(viewOf(table({ options: { length: "quick" } })).sizes).toEqual([5, 4, 3, 2, 1]);
  });

  it("starts from seven cards with seven players too, with a trump turned up", () => {
    const s = stateOf(table({ people: 7 }));
    expect(Object.values(s.hands).map((h) => h.length)).toEqual([7, 7, 7, 7, 7, 7, 7]);
    expect(s.stock).toHaveLength(2);
    expect(new Set(everyCard(s)).size).toBe(52);
  });

  it("turns up trumps and shows them to everybody", () => {
    const t = table({ seed: 3 });
    const v = viewOf(t);
    expect(v).toMatchObject({ phase: "deal", dealer: "p1", leader: "p2", handNo: 1, size: 7, turn: null, wanted: null, answered: [] });
    expect(v.trumps).toBe(v.upcard[1]);
    expect(lines(t)[0]).toContain(`The ${cardName(v.upcard)} is turned up`);
    expect(t.table.clock!.total).toBe(2000);
    expect([v.prompt, viewOf(t, "p1").prompt]).toEqual(["{p1} is dealing.", "You are dealing."]);
    expect(refusal(t, "p2", { type: "bid", n: 1 })).toMatch(/still going round/);
  });

  it("sorts a hand for holding, trumps first", () => {
    const t = position({ upcard: "9D", hands: [["2S", "AD", "KS", "3D", "4C"], ["5S", "6S", "7S", "8S", "9S"], ["5H", "6H", "7H", "8H", "9H"], ["5C", "6C", "7C", "8C", "9C"]] });
    expect(viewOf(t, "p1").mine!.hand).toEqual(["AD", "3D", "KS", "2S", "4C"]);
  });

  it("moves the deal round, within a match and from one game to the next", () => {
    const t = table();
    const dealers: string[] = [];
    while (!t.over) {
      const s = stateOf(t);
      if (s.phase === "deal") dealers.push(s.dealer);
      if (t.answer() === 0) t.pass();
    }
    expect(dealers).toEqual(["p1", "p2", "p3", "p4", "p1", "p2", "p3"]);
    expect(viewOf(table({ gameNo: 2 })).dealer).toBe("p2");
  });
});

describe("bidding at once", () => {
  it("asks everybody at the same time", () => {
    const t = settle(table());
    expect(waitingFor(t)).toEqual(PEOPLE);
    expect(viewOf(t)).toMatchObject({ phase: "bid", turn: null, forced: false, answered: [], wanted: null, surplus: null, prompt: "Everybody picks a number in secret." });
    for (const id of PEOPLE) {
      expect(viewOf(t, id).prompt).toBe("How many tricks will you win?");
      expect(mineOf(t, id)).toMatchObject({ bids: [0, 1, 2, 3, 4, 5, 6, 7], bid: null, grudge: null, legal: null });
    }
    expect(refusal(t, "p2", { type: "play", card: stateOf(t).hands.p2[0] })).toMatch(/has to bid before/);
  });

  it("keeps every number to its owner until the last one is in, whoever says it first", () => {
    const t = settle(table());
    const step = t.step;
    const news = lines(t);
    for (const [id, n] of [["p4", 3], ["p1", 0], ["p2", 5]] as const) t.move(id, { type: "bid", n });
    expect([t.step, lines(t)]).toEqual([step, news]);
    expect(waitingFor(t)).toEqual(["p3"]);
    for (const me of [null, ...PEOPLE]) {
      const v = viewOf(t, me);
      expect(Object.values(v.players).map((p) => [p.bid, p.needs, p.mark])).toEqual(PEOPLE.map(() => [null, null, null]));
      expect(v).toMatchObject({ phase: "bid", answered: ["p1", "p2", "p4"], wanted: null, surplus: null, forbidden: null });
    }
    expect(viewOf(t).prompt).toBe("Only {p3} is still thinking.");
    expect(viewOf(t, "p4")).toMatchObject({ prompt: "You say 3. You can change it until everybody is ready.", mine: { bid: 3 } });
    expect(viewOf(t, "p1")).toMatchObject({ prompt: "You say none. You can change it until everybody is ready.", mine: { bid: 0 } });
    expect(viewOf(t, "p3")).toMatchObject({ prompt: "How many tricks will you win?", mine: { bid: null } });
  });

  it("turns all of them over together, and leaves them to be looked at", () => {
    const t = settle(table());
    for (const [i, id] of PEOPLE.entries()) t.move(id, { type: "bid", n: i });
    const v = viewOf(t);
    expect(v).toMatchObject({ phase: "reveal", turn: null, answered: [], wanted: 6, surplus: -1, prompt: "{p2} leads the first trick." });
    expect(viewOf(t, "p2").prompt).toBe("You lead the first trick.");
    expect(PEOPLE.map((id) => v.players[id].bid)).toEqual([0, 1, 2, 3]);
    expect(t.table.clock!.total).toBe(3000);
    expect(waitingFor(t)).toEqual([]);
    expect(stateOf(t).news.at(-1)).toMatchObject({ text: "The numbers are out. That makes 6 wanted, with 7 to win.", sound: "reveal" });
    expect(refusal(t, "p1", { type: "bid", n: 1 })).toBe("The bidding is over for this hand.");
    expect(refusal(t, "p2", { type: "play", card: stateOf(t).hands.p2[0] })).toBe("Everybody has just bid. One moment.");
    t.pass();
    expect(viewOf(t)).toMatchObject({ phase: "play", turn: "p2" });
  });

  it("lets you change your mind until the last one has answered", () => {
    const t = settle(table());
    t.move("p1", { type: "bid", n: 2, grudge: "p2" });
    t.move("p1", { type: "bid", n: 4, grudge: "p3" });
    expect(mineOf(t, "p1")).toMatchObject({ bid: 4, grudge: "p3", bids: [0, 1, 2, 3, 4, 5, 6, 7], rivals: ["p2", "p3", "p4"] });
    // A new number without a bet takes the bet back too.
    t.move("p1", { type: "bid", n: 1 });
    expect(mineOf(t, "p1")).toMatchObject({ bid: 1, grudge: null });
    for (const id of ["p2", "p3", "p4"]) t.move(id, { type: "bid", n: 0 });
    expect(viewOf(t).players.p1.bid).toBe(1);
  });

  it("forbids no number, so the bids may add up and everybody may be right", () => {
    const t = position(TWO);
    for (const id of ["p1", "p2", "p3"]) t.move(id, { type: "bid", n: id === "p1" ? 1 : 0 });
    expect(viewOf(t, "p4")).toMatchObject({ forbidden: null, mine: { bids: [0, 1, 2] } });
    t.move("p4", { type: "bid", n: 1 });
    expect(viewOf(t)).toMatchObject({ wanted: 2, surplus: 0, forbidden: null });
    expect(lines(t).at(-1)).toBe("The numbers are out. That makes 2 wanted, with exactly 2 to win.");
    // In a big hand that is worth a word.
    const big = settle(table());
    for (const [i, id] of PEOPLE.entries()) big.move(id, { type: "bid", n: [1, 2, 3, 1][i] });
    expect(lines(big).at(-1)).toBe("The numbers are out. That makes 7 wanted, with exactly 7 to win. Everybody could be right, on paper.");
  });

  it("never plays anybody's number for them because there is one left", () => {
    const t = settle(table({ options: { length: "both" } }));
    say(t, 0, 0, 0);
    expect(viewOf(t)).toMatchObject({ size: 1, forced: false });
    expect(waitingFor(t)).toEqual(["p1"]);
    expect(mineOf(t, "p1").bids).toEqual([0, 1]);
  });

  it("refuses numbers above the number of tricks, also from somebody who has already answered", () => {
    const t = position(TWO);
    t.move("p1", { type: "bid", n: 1 });
    for (const id of ["p1", "p3"]) expect(refusal(t, id, { type: "bid", n: 3 })).toBe("There are only 2 tricks. Say a number from 0 to 2.");
    expect(mineOf(t, "p1").bid).toBe(1);
  });
});

describe("bidding in turn", () => {
  it("goes round in turn, the dealer last, and everybody hears it", () => {
    const t = settle(table({ options: IN_TURN }));
    expect(viewOf(t)).toMatchObject({ phase: "bid", turn: "p2", wanted: 0, answered: [], prompt: "{p2} is bidding." });
    expect(viewOf(t, "p2").prompt).toBe("How many tricks will you win?");
    expect(waitingFor(t)).toEqual(["p2"]);
    expect(refusal(t, "p3", { type: "bid", n: 1 })).toBe("It isn't your turn to bid yet.");
    say(t, 2, 0, 3);
    expect(refusal(t, "p2", { type: "bid", n: 1 })).toBe("You have already said your number.");
    const v = viewOf(t);
    expect(v.turn).toBe("p1");
    expect([v.players.p2.bid, v.players.p3.bid, v.players.p4.bid, v.players.p1.bid]).toEqual([2, 0, 3, null]);
    expect(v.wanted).toBe(5);
    expect(v.surplus).toBeNull();
    expect(lines(t).slice(-3)).toEqual(["{p2} says 2.", "{p3} says none.", "{p4} says 3."]);
  });

  it("refuses numbers above the number of tricks", () => {
    const t = position(TWO, IN_TURN);
    expect(refusal(t, "p1", { type: "bid", n: 3 })).toBe("There are only 2 tricks. Say a number from 0 to 2.");
    expect(refusal(t, "p1", { type: "bid", n: 8 })).toMatch(/didn't make sense/);
    expect(viewOf(t, "p1").mine!.bids).toEqual([0, 1, 2]);
    expect(viewOf(t, "p2").mine!.bids).toBeNull();
  });

  it("doesn't let the dealer make the bids add up, and says which number that is", () => {
    const t = settle(table({ options: IN_TURN }));
    say(t, 2, 1);
    expect(viewOf(t).forbidden).toBeNull();
    say(t, 1);
    // 2 + 1 + 1 = 4 of 7, so 3 would make it add up.
    expect(viewOf(t).forbidden).toEqual({ bid: 3, why: "3 would make the bids add up to exactly 7." });
    expect(viewOf(t, "p1").mine!.bids).toEqual([0, 1, 2, 4, 5, 6, 7]);
    expect(refusal(t, "p1", { type: "bid", n: 3 })).toBe("3 would make the bids add up to exactly 7. Say another number.");
    say(t, 4);
    expect(viewOf(t)).toMatchObject({ phase: "play", turn: "p2", wanted: 8, surplus: 1, forbidden: null });
    expect(lines(t).at(-1)).toBe("{p1} says 4. That makes 8 wanted, with only 7 to win.");
  });

  it("leaves the last bid and the total on the screens before the first card", () => {
    const t = position(TWO, IN_TURN);
    for (const n of [1, 0, 0, 0]) t.move(stateOf(t).turn, { type: "bid", n });
    expect(viewOf(t)).toMatchObject({ phase: "ready", turn: null, forced: false, wanted: 1, surplus: -1, prompt: "{p1} leads the first trick." });
    expect(viewOf(t, "p1")).toMatchObject({ prompt: "You lead the first trick.", mine: { bids: null, legal: null } });
    expect(lines(t).at(-1)).toBe("{p4} says none. That makes 1 wanted, with 2 to win.");
    expect(t.table.clock!.total).toBe(2000);
    expect(t.view(null).seats.some((s) => s.waiting)).toBe(false);
    expect(refusal(t, "p1", { type: "play", card: "AS" })).toBe("Everybody has just bid. One moment.");
    expect(refusal(t, "p4", { type: "bid", n: 1 })).toBe("The bidding is over for this hand.");
    t.pass();
    expect(viewOf(t)).toMatchObject({ phase: "play", turn: "p1" });
  });

  it("has a word for a hand that everybody or nobody wants", () => {
    const seven = settle(table({ options: IN_TURN }));
    say(seven, 5, 5, 5, 5);
    expect(lines(seven).at(-1)).toBe("{p1} says 5. That makes 20 wanted, with only 7 to win. Good luck, everybody.");
    const none = settle(table({ options: IN_TURN }));
    say(none, 0, 0, 0, 0);
    expect(lines(none).at(-1)).toBe("{p1} says none. Nobody wants any of the 7 tricks, but somebody has to take them.");
    const few = settle(table({ options: IN_TURN }));
    say(few, 1, 0, 0, 0);
    expect(lines(few).at(-1)).toBe("{p1} says none. That makes 1 wanted, with 7 to win. Somebody is getting presents they didn't ask for.");
  });

  it("lets the dealer say anything once the others have asked for too much", () => {
    const t = say(position(TWO, IN_TURN), 1, 1, 1);
    expect(viewOf(t).forbidden).toBeNull();
    expect(viewOf(t, "p4").mine!.bids).toEqual([0, 1, 2]);
  });

  it("forbids none when the others already add up", () => {
    const t = say(position(TWO, IN_TURN), 1, 0, 1);
    expect(viewOf(t).forbidden!.bid).toBe(0);
    expect(viewOf(t, "p4").mine!.bids).toEqual([1, 2]);
  });

  it("speaks for a dealer who has one number left, and says so", () => {
    const one = { upcard: "9H", hands: [["AS"], ["KS"], ["2H"], ["7C"]] };
    const t = say(position(one, IN_TURN), 0, 0, 1);
    expect(viewOf(t)).toMatchObject({ turn: "p4", forced: true, prompt: "Only one number is left for {p4}." });
    expect(t.view(null).seats.some((s) => s.waiting)).toBe(false);
    expect(t.table.clock!.total).toBe(1200);
    t.pass();
    expect(viewOf(t).players.p4.bid).toBe(1);
    expect(lines(t).at(-1)).toBe("{p4} isn't allowed to say none, so it's one. That makes 2 wanted, with only 1 to win.");

    const none = say(position(one, IN_TURN), 0, 0, 0);
    none.pass();
    expect(viewOf(none).players.p4.bid).toBe(0);
    expect(lines(none).at(-1)).toBe("{p4} isn't allowed to say one, so it's none. Nobody wants the trick, but somebody has to take it.");

    // Two others want the only trick, so the dealer is free to choose.
    const free = say(position(one, IN_TURN), 1, 1, 0);
    expect(viewOf(free).forced).toBe(false);
    expect(viewOf(free, "p4").mine!.bids).toEqual([0, 1]);
  });

  it("refuses moves that belong to another moment", () => {
    const t = settle(table({ options: IN_TURN }));
    expect(refusal(t, "p2", { type: "play", card: stateOf(t).hands.p2[0] })).toMatch(/has to bid before/);
    say(t, 0, 0, 0, 0);
    expect(refusal(t, "p2", { type: "bid", n: 1 })).toBe("The bidding is over for this hand.");
  });
});

describe("grudge bets", () => {
  it("go along with a number when everybody bids at once", () => {
    const t = position(TWO);
    expect(mineOf(t, "p3")).toMatchObject({ rivals: ["p4", "p1", "p2"], grudge: null });
    t.move("p3", { type: "bid", n: 1, grudge: "p1" });
    expect(viewOf(t, "p3")).toMatchObject({ prompt: "You say 1, and that {p1} will miss. You can change it until everybody is ready.", mine: { bid: 1, grudge: "p1" } });
    expect(refusal(t, "p3", { type: "grudge", on: "p2" })).toBe("Say your number and your bet together.");
  });

  it("can't be on yourself, on a stranger, or on anybody if the host doesn't want them", () => {
    const t = position(TWO);
    expect(refusal(t, "p1", { type: "bid", n: 1, grudge: "p1" })).toBe("You can't bet on yourself. Pick somebody else, or nobody.");
    expect(refusal(t, "p1", { type: "bid", n: 1, grudge: "p9" })).toBe("Pick somebody at this table, or nobody.");
    // Nobody is null, and nothing else.
    expect(refusal(t, "p1", { type: "bid", n: 1, grudge: "" })).toMatch(/didn't make sense/);
    expect(refusal(t, "p1", { type: "grudge", on: "" })).toMatch(/didn't make sense/);
    const off = position(TWO, { grudge: false });
    expect(mineOf(off, "p1").rivals).toBeNull();
    expect(refusal(off, "p1", { type: "bid", n: 1, grudge: "p2" })).toBe("There are no grudge bets in this game.");
    expect(refusal(off, "p1", { type: "grudge", on: "p2" })).toBe("There are no grudge bets in this game.");
    say(off, 1, 0, 0, 0);
    expect(viewOf(off)).toMatchObject({ phase: "play", turn: "p1" });
  });

  it("have a moment of their own when the bids go round", () => {
    const t = position(TWO, { bids: "turns" });
    expect(mineOf(t, "p1").rivals).toBeNull();
    const early = "First everybody says a number. After that you can bet on somebody.";
    expect(refusal(t, "p1", { type: "bid", n: 1, grudge: "p2" })).toBe(early);
    expect(refusal(t, "p1", { type: "grudge", on: "p2" })).toBe(early);
    say(t, 1, 0, 0, 0);
    // Everybody's number is known by now, and everybody decides at the same time.
    expect(viewOf(t)).toMatchObject({ phase: "grudge", turn: null, answered: [], wanted: 1, surplus: -1, prompt: "Who won't get it right? Everybody may bet on somebody, in secret." });
    expect(waitingFor(t)).toEqual(PEOPLE);
    expect(t.table.clock).toBeNull();
    expect(viewOf(t, "p2")).toMatchObject({ prompt: "Who won't get it right? Bet on somebody, or on nobody.", mine: { bids: null, bid: 0, rivals: ["p3", "p4", "p1"], legal: null } });
    expect(refusal(t, "p2", { type: "grudge", on: "p2" })).toMatch(/can't bet on yourself/);
    expect(refusal(t, "p1", { type: "play", card: "AS" })).toBe("First everybody bets on somebody, or on nobody.");

    const step = t.step;
    t.move("p2", { type: "grudge", on: "p1" });
    t.move("p2", { type: "grudge", on: "p3" });
    t.move("p1", { type: "grudge", on: null });
    t.move("p4", { type: "grudge", on: "p1" });
    expect(t.step).toBe(step);
    expect(viewOf(t)).toMatchObject({ phase: "grudge", answered: ["p1", "p2", "p4"], prompt: "Only {p3} is still thinking." });
    expect(viewOf(t, "p2").prompt).toBe("You say {p3} will miss. You can change it until everybody is ready.");
    expect(viewOf(t, "p1").prompt).toBe("You bet on nobody. You can change it until everybody is ready.");
    t.move("p3", { type: "grudge", on: null });
    expect(viewOf(t)).toMatchObject({ phase: "play", turn: "p1", answered: [] });
    expect(stateOf(t).grudges).toEqual({ p1: null, p2: "p3", p3: null, p4: "p1" });
    expect(refusal(t, "p1", { type: "grudge", on: "p4" })).toBe("It's too late to bet on somebody in this hand.");
  });

  it("stay on their owner's phone, and on nobody else's, until the hand is added up", () => {
    const t = bet(position(TWO), [1, "p3"], [0, "p1"], [0, null], [0, "p1"]);
    lay(t, "AS", "KS", "4S", "7C");
    const mine = () => PEOPLE.map((id) => mineOf(t, id).grudge);
    expect(mine()).toEqual(["p3", "p1", null, "p1"]);
    while (viewOf(t).phase !== "score") {
      expect(viewOf(t)).not.toHaveProperty("mine");
      expect(viewOf(t)).toMatchObject({ summary: null, sheet: [] });
      expect(lines(t).join()).not.toMatch(/would miss|grudge/);
      t.pass();
    }
    expect(viewOf(t).sheet[0].grudges).toEqual({ p1: "p3", p2: "p1", p4: "p1" });
    t.pass();
    expect(mine()).toEqual([null, null, null, null]);
  });
});

describe("playing", () => {
  it("makes you follow suit if you can", () => {
    const t = say(position({ ...TWO, hands: [["AS", "3D"], ["KS", "2H"], ["4S", "5H"], ["7C", "8S"]] }), 1, 0, 0, 0);
    expect(viewOf(t, "p1")).toMatchObject({ prompt: "You lead. Play any card.", mine: { why: null } });
    expect(viewOf(t, "p1").mine!.legal).toHaveLength(2);
    lay(t, "AS");
    const v = viewOf(t, "p2");
    expect(v.prompt).toBe("Follow spades.");
    expect(v.mine).toMatchObject({ legal: ["KS"], why: "You have to follow spades." });
    expect(refusal(t, "p2", { type: "play", card: "2H" })).toBe("You have to follow spades.");
    expect(refusal(t, "p2", { type: "play", card: "AC" })).toMatch(/don't have that card/);
    expect(refusal(t, "p3", { type: "play", card: "4S" })).toMatch(/isn't your turn/);
  });

  it("lets you play anything if you can't follow, trumps or not", () => {
    const t = lay(say(position(TWO), 1, 0, 0, 0), "3D");
    const v = viewOf(t, "p2");
    expect(v.prompt).toBe("You have no diamonds, so play any card.");
    expect(v.mine).toMatchObject({ legal: ["2H", "KS"], why: null });
    lay(t, "KS", "5H");
    expect(lines(t).at(-1)).toBe("{p3} trumps it with the five of hearts.");
  });

  it("only says that somebody trumps a trick if it is theirs now", () => {
    const hands = [["AS", "3D"], ["6H", "4D"], ["5H", "5C"], ["KH", "8D"]];
    const t = lay(say(position({ upcard: "9H", hands }), 1, 0, 0, 0), "AS", "6H", "5H", "KH");
    expect(lines(t)).toContain("{p2} trumps it with the six of hearts.");
    expect(lines(t)).toContain("{p3} plays the five of hearts.");
    expect(lines(t)).toContain("{p4} trumps it with the king of hearts.");
  });

  it("says so when a trick was the one that somebody could not do without", () => {
    const t = lay(say(position({ upcard: "9H", hands: [["AS", "3D", "6D"], ["2S", "4D", "7D"], ["3S", "5D", "8D"], ["4S", "2C", "3C"]] }), 0, 3, 0, 1), "AS", "2S", "3S", "4S");
    expect(lines(t).at(-1)).toBe("{p1} takes the trick. That is one too many. {p2} can't get to 3 any more.");
    // It is only said once, and also not when they win the next one.
    t.pass();
    lay(t, "3D", "7D", "5D", "2C");
    expect(viewOf(t)).toMatchObject({ winner: "p2", players: { p2: { needs: 2, mark: "missed" } } });
    expect(lines(t).at(-1)).toBe("{p2} takes the trick.");
  });

  it("lets trumps be led at any time", () => {
    const t = say(position({ upcard: "9H", hands: [["2H", "3D"], ["KS", "QS"], ["4S", "5H"], ["7C", "8D"]] }), 1, 0, 0, 0);
    expect(viewOf(t, "p1").mine!.legal).toEqual(["2H", "3D"]);
    lay(t, "2H");
    expect(viewOf(t, "p2").prompt).toBe("You have no hearts, so play any card.");
  });

  it("gives the trick to the highest card of the suit that was led", () => {
    const t = lay(say(position({ upcard: "9H", hands: [["4S", "3D"], ["KS", "2H"], ["AC", "5C"], ["7S", "8D"]] }), 0, 0, 0, 0), "4S", "KS", "AC", "7S");
    expect(viewOf(t)).toMatchObject({ phase: "trick", winner: "p2", turn: null });
    expect(viewOf(t).players.p2.taken).toBe(1);
  });

  it("gives it to the highest trump if there is one", () => {
    const t = lay(say(position({ upcard: "9H", hands: [["AS", "3D"], ["2H", "4D"], ["5H", "5C"], ["KS", "8D"]] }), 1, 0, 0, 0), "AS", "2H");
    expect(viewOf(t).winner).toBe("p2");
    lay(t, "5H", "KS");
    expect(viewOf(t).winner).toBe("p3");
  });

  it("leaves a finished trick on the table before the winner leads", () => {
    const t = lay(say(position(TWO), 1, 0, 0, 0), "AS", "KS", "4S", "7C");
    expect(viewOf(t)).toMatchObject({ phase: "trick", winner: "p1", prompt: "{p1} takes the trick." });
    expect(viewOf(t, "p1").prompt).toBe("The trick is yours.");
    expect(viewOf(t).trick).toHaveLength(4);
    expect(t.table.clock!.total).toBe(2200);
    expect(t.view(null).seats.some((s) => s.waiting)).toBe(false);
    expect(refusal(t, "p1", { type: "play", card: "3D" })).toBe("Wait for the next trick.");
    expect(lines(t).at(-1)).toBe("{p1} takes the trick and has exactly what they said.");
    t.pass();
    expect(viewOf(t)).toMatchObject({ phase: "play", turn: "p1", trick: [], tricks: [{ winner: "p1" }] });
  });

  it("plays everybody's last card for them", () => {
    const t = lay(say(position(TWO), 1, 0, 0, 0), "AS", "KS", "4S", "7C");
    t.pass();
    for (const card of ["3D", "2H", "5H", "8D"]) {
      expect(viewOf(t).forced).toBe(true);
      expect(t.view(null).seats.some((s) => s.waiting)).toBe(false);
      expect(t.table.clock!.total).toBe(1200);
      t.pass();
      expect(stateOf(t).trick.at(-1)!.card).toBe(card);
    }
    expect(viewOf(t)).toMatchObject({ phase: "trick", winner: "p3" });
    expect(lines(t)).toContain("{p1} leads their last card, the three of diamonds.");
    expect(lines(t)).toContain("{p2} trumps it with the two of hearts.");
    expect(lines(t).at(-1)).toBe("{p3} takes the trick. That is one too many.");
  });

  it("has words of its own for a hand of one card", () => {
    const t = say(position({ upcard: "9H", hands: [["AS"], ["KS"], ["2H"], ["7C"]] }), 1, 1, 0, 0);
    expect(viewOf(t, "p1")).toMatchObject({ forced: true, prompt: "Your only card plays itself.", mine: { hand: ["AS"] } });
    t.pass();
    expect(lines(t).at(-1)).toBe("{p1} turns over the ace of spades.");
  });

  it("doesn't mind if you tap your last card first", () => {
    const t = lay(say(position(TWO), 1, 0, 0, 0), "AS", "KS", "4S", "7C");
    t.pass();
    lay(t, "3D");
    expect(viewOf(t).turn).toBe("p2");
  });

  it("doesn't give away that somebody has a single card to follow with", () => {
    const t = lay(say(position(TWO), 1, 0, 0, 0), "AS");
    expect(viewOf(t, "p2").mine!.legal).toEqual(["KS"]);
    expect(viewOf(t)).toMatchObject({ forced: false, turn: "p2", prompt: "{p2} is next." });
    expect(t.table.clock).toBeNull();
  });

  it("marks who can still make it", () => {
    const t = say(position(TWO), 2, 0, 1, 0);
    const marks = () => Object.values(viewOf(t).players).map((p) => p.mark);
    expect(marks()).toEqual(["open", "exact", "open", "exact"]);
    lay(t, "3D", "2H", "5H", "8D");
    // p3 has the one they wanted. p1 wanted both, and there is only one left.
    expect(viewOf(t).players.p1).toMatchObject({ bid: 2, taken: 0, needs: 2, mark: "missed" });
    expect(viewOf(t).players.p3).toMatchObject({ bid: 1, taken: 1, needs: 0, mark: "exact" });
    // Then p3 leads the four of spades, and p1's ace takes it.
    while (viewOf(t).tricks.length === 0 || viewOf(t).phase !== "trick") t.pass();
    expect(viewOf(t).winner).toBe("p1");
  });
});

describe("scoring", () => {
  it("pays ten and your tricks for being exactly right, and nothing for anything else", () => {
    expect(pointsFor(0, 0)).toBe(10);
    expect(pointsFor(2, 2)).toBe(12);
    expect(pointsFor(7, 7)).toBe(17);
    expect(pointsFor(2, 1)).toBe(0);
    expect(pointsFor(2, 3)).toBe(0);
    expect(pointsFor(0, 1)).toBe(0);
  });

  /** p1 says 1 and takes 1 (11). p2 says 0 and takes 0 (10). p3 says 0 and takes 1. p4 says 0 and takes 0 (10). */
  const played = () => {
    const t = lay(say(position(TWO), 1, 0, 0, 0), "AS", "KS", "4S", "7C");
    while (viewOf(t).phase !== "score") t.pass();
    return t;
  };

  it("adds up a hand worked out by hand", () => {
    const t = played();
    const v = viewOf(t);
    expect(t.table.clock!.total).toBe(7000);
    expect(v.summary).toEqual({
      line: "Everybody got it right except {p3}.",
      rows: [
        { id: "p1", bid: 1, taken: 1, right: true, earned: 11, grudge: null, points: 11, total: 11, place: 1 },
        { id: "p2", bid: 0, taken: 0, right: true, earned: 10, grudge: null, points: 10, total: 10, place: 2 },
        { id: "p4", bid: 0, taken: 0, right: true, earned: 10, grudge: null, points: 10, total: 10, place: 2 },
        { id: "p3", bid: 0, taken: 1, right: false, earned: 0, grudge: null, points: 0, total: 0, place: 4 },
      ],
      next: 1,
    });
    expect(v.sheet).toEqual([
      {
        size: 2,
        trumps: "H",
        dealer: "p4",
        bids: { p1: 1, p2: 0, p3: 0, p4: 0 },
        taken: { p1: 1, p2: 0, p3: 1, p4: 0 },
        grudges: {},
        points: { p1: 11, p2: 10, p3: 0, p4: 10 },
      },
    ]);
    expect(v.players.p1).toMatchObject({ score: 11, place: 1 });
    expect(viewOf(table()).summary).toBeNull();
    expect(refusal(t, "p1", { type: "play", card: "3D" })).toBe("Wait for the next hand.");
  });

  /** The same hand. p1 bets on p3 (+5), p2 on p1 (-5), p3 on p4 (-5) and p4 on nobody. */
  const withGrudges = () => {
    const t = lay(bet(position(TWO), [1, "p3"], [0, "p1"], [0, "p4"], [0, null]), "AS", "KS", "4S", "7C");
    while (viewOf(t).phase !== "score") t.pass();
    return t;
  };

  it("adds up the grudge bets of that hand: five if they missed, five off if they didn't", () => {
    const t = withGrudges();
    const v = viewOf(t);
    expect(v.summary!.rows).toEqual([
      {
        ...{ id: "p1", bid: 1, taken: 1, right: true, earned: 11, points: 16, total: 16, place: 1 },
        grudge: { on: "p3", missed: true, points: 5, line: "{p1} said {p3} would miss, and was right. 5 points." },
      },
      { id: "p4", bid: 0, taken: 0, right: true, earned: 10, grudge: null, points: 10, total: 10, place: 2 },
      {
        ...{ id: "p2", bid: 0, taken: 0, right: true, earned: 10, points: 5, total: 5, place: 3 },
        grudge: { on: "p1", missed: false, points: -5, line: "{p2} said {p1} would miss, and was wrong. 5 points off." },
      },
      {
        ...{ id: "p3", bid: 0, taken: 1, right: false, earned: 0, points: -5, total: -5, place: 4 },
        grudge: { on: "p4", missed: false, points: -5, line: "{p3} said {p4} would miss, and was wrong. 5 points off." },
      },
    ]);
    expect(v.sheet[0]).toMatchObject({ grudges: { p1: "p3", p2: "p1", p3: "p4" }, points: { p1: 16, p2: 5, p3: -5, p4: 10 } });
    // The hub's scores can go below zero too, and the next hand goes on from there.
    expect(t.view("p1").seats.map((x) => x.score)).toEqual([16, 5, -5, 10]);
    expect(lines(t).slice(-2)).toEqual(["3 grudges come out. One of them was right.", "Everybody got it right except {p3}."]);
    t.pass();
    expect(viewOf(t).players.p3).toMatchObject({ score: -5, place: 4 });
  });

  it("says what a single bet came to, and counts them if there are more", () => {
    const told = (...grudges: (PlayerId | null)[]) => {
      const t = lay(bet(position(TWO), [1, grudges[0]], [0, grudges[1]], [0, grudges[2]], [0, grudges[3]]), "AS", "KS", "4S", "7C");
      while (viewOf(t).phase !== "score") t.pass();
      return lines(t).at(-2);
    };
    expect(told(null, "p3", null, null)).toBe("{p2} said {p3} would miss, and was right. 5 points.");
    expect(told("p3", "p3", null, null)).toBe("2 grudges come out. All of them were right.");
    expect(told("p3", "p3", "p1", null)).toBe("3 grudges come out. 2 of them were right.");
    expect(told("p2", null, "p1", null)).toBe("2 grudges come out. Not one of them was right.");
    expect(told(null, null, null, null)).toMatch(/takes the trick/);
  });

  it("has a line for every way a hand can end", () => {
    const line = (...taken: number[]) => {
      const each = (n: (i: number) => number) => Object.fromEntries(PEOPLE.map((id, i) => [id, n(i)]));
      // Everybody said one. The points are not what is on the line: a grudge bet may be in them.
      return scoreLine({ size: 4, trumps: "H", dealer: "p1", bids: each(() => 1), taken: each((i) => taken[i]), grudges: {}, points: each(() => 99) });
    };
    expect(line(2, 2, 0, 0)).toBe("Nobody got it right. Oh heck.");
    expect(line(0, 1, 3, 0)).toBe("Only {p2} got it right, for 11 points.");
    expect(line(1, 1, 2, 0)).toBe("{p1} and {p2} got it right.");
    expect(line(1, 1, 1, 0)).toBe("Everybody got it right except {p4}.");
    expect(line(1, 1, 1, 1)).toBe("Everybody got it right. Not an oh heck in the house.");
  });

  it("gives the hub everybody's running points, for the top of each phone", () => {
    expect(table().view("p1").seats.map((s) => s.score)).toEqual([0, 0, 0, 0]);
    expect(played().view("p1").seats.map((s) => s.score)).toEqual([11, 10, 0, 10]);
  });

  it("deals the next hand after that, one card smaller and one seat on", () => {
    const t = played();
    t.pass();
    expect(viewOf(t)).toMatchObject({ phase: "deal", handNo: 7, size: 1, dealer: "p1", summary: null, tricks: [], wanted: null });
    expect(viewOf(t).players.p1).toMatchObject({ score: 11, cards: 1, bid: null, taken: 0 });
    expect(viewOf(t).sheet).toHaveLength(1);
  });

  it("finishes after the last hand, with the scores of the whole match", () => {
    const t = played();
    settle(t);
    // One card each, and nobody wants the trick. p2 leads, because p1 dealt.
    t.table.state = { ...stateOf(t), upcard: "9H", hands: { p1: ["2C"], p2: ["3C"], p3: ["4C"], p4: ["5C"] } };
    say(t, 0, 0, 0, 0);
    while (!t.over) t.pass();
    // p4 took the trick with the five: nothing for them. The others get 10 each.
    expect(t.table.results).toEqual({
      places: [
        { id: "p1", score: 21, place: 1 },
        { id: "p2", score: 20, place: 2 },
        { id: "p3", score: 10, place: 3 },
        { id: "p4", score: 10, place: 3 },
      ],
      headline: "Ana wins with 21",
    });
    expect(viewOf(t)).toMatchObject({ phase: "over", summary: { next: null } });
    expect(lines(t).at(-1)).toBe("That was the last hand.");
  });

  it("shares first place, and has a word for a match without a right bid", () => {
    const t = table();
    /** `took` is what everybody won after saying none at all. */
    const end = (points: number[], took = [0, 0, 0, 0]) => {
      const each = (numbers: number[]) => Object.fromEntries(PEOPLE.map((id, i) => [id, numbers[i]]));
      const hand: HandRecord = { size: 1, trumps: "H", dealer: "p1", bids: each([0, 0, 0, 0]), taken: each(took), grudges: {}, points: each(points) };
      return rules.results({ ...stateOf(t), phase: "over", sheet: [hand] }, t.view(null).seats)!;
    };
    expect(end([10, 0, 10, 0])).toMatchObject({ headline: "Ana and Cy share the win with 10" });
    expect(end([10, 0, 10, 0]).places.map((p) => p.place)).toEqual([1, 1, 3, 3]);
    expect(end([0, 0, 0, 0], [1, 1, 1, 1]).headline).toBe("Not one right bid in the whole match. Oh heck.");
    // Grudge bets can win a match on their own, and lose everything somebody was right about.
    expect(end([5, 0, 0, 0], [1, 1, 1, 1]).headline).toBe("Ana wins with 5");
    expect(end([0, -5, -10, -5]).headline).toBe("Ana wins with 0");
    expect(end([-10, -5, -10, -15])).toMatchObject({ headline: "Bo wins with minus 5", places: [{ id: "p2", score: -5, place: 1 }, { place: 2 }, { place: 2 }, { place: 4 }] });
  });
});

describe("time", () => {
  it("has no clock unless the host wants one", () => {
    expect(settle(table()).table.clock).toBeNull();
    expect(settle(table({ options: { clock: 25 } })).table.clock!.total).toBe(25_000);
  });

  it("bids and plays something sensible for whoever is late", () => {
    const t = settle(table({ options: { ...IN_TURN, clock: 25 }, seed: 6 }));
    const start = t.now;
    while (viewOf(t).phase === "bid") t.pass();
    expect(t.now - start).toBe(4 * 25_000);
    expect(viewOf(t).phase).toBe("ready");
    expect(viewOf(t).surplus).not.toBe(0);
    t.pass();
    while (!stateOf(t).trick.length) t.pass();
    expect(t.now - start).toBe(5 * 25_000 + 2000);
  });

  it("gives everybody the same time to bid at once, and answers only for those who are late", () => {
    for (let seed = 1; seed <= 10; seed++) {
      const t = settle(table({ options: { clock: 25 }, seed }));
      const start = t.now;
      t.move("p2", { type: "bid", n: 6, grudge: "p4" });
      expect(t.table.clock!.total).toBe(25_000);
      const others = ["p1", "p3", "p4"].map((id) => (thinks(t, id) as { n: number }).n);
      while (viewOf(t).phase === "bid") t.pass();
      expect(t.now - start).toBe(25_000);
      expect(viewOf(t).phase).toBe("reveal");
      expect(["p1", "p3", "p4"].map((id) => viewOf(t).players[id].bid)).toEqual(others);
      expect(stateOf(t)).toMatchObject({ bids: { p2: 6 }, grudges: { p1: null, p2: "p4", p3: null, p4: null } });
    }
  });

  it("bets on nobody for whoever is late when the bids went round", () => {
    const t = say(settle(table({ options: { bids: "turns", clock: 25 } })), 5, 5, 5, 5);
    expect(viewOf(t).phase).toBe("grudge");
    t.move("p1", { type: "grudge", on: "p2" });
    while (viewOf(t).phase === "grudge") t.pass();
    expect(viewOf(t)).toMatchObject({ phase: "play", turn: "p2" });
    expect(stateOf(t).grudges).toEqual({ p1: "p2", p2: null, p3: null, p4: null });
  });

  it("keeps what somebody has said when they leave, and speaks for whoever left before that", () => {
    for (const skip of [true, false]) {
      const t = settle(table());
      t.leave("p3");
      t.move("p1", { type: "bid", n: 3, grudge: "p2" });
      t.leave("p1");
      expect(viewOf(t)).toMatchObject({ phase: "bid", answered: ["p1"] });
      expect(viewOf(t, "p1").mine).toBeUndefined();
      t.move("p2", { type: "bid", n: 5, grudge: "p1" });
      // The host may press Skip in the middle of it. That speaks for everybody who is late.
      if (skip) t.skip();
      else t.move("p4", { type: "bid", n: 0 });
      while (viewOf(t).phase === "bid") t.pass();
      expect(viewOf(t)).toMatchObject({ phase: "reveal", players: { p1: { bid: 3 }, p2: { bid: 5 } } });
      expect(stateOf(t).grudges).toEqual({ p1: "p2", p2: "p1", p3: null, p4: null });
      t.play();
    }
  });

  it("stands in for a phone that has gone to sleep, but holds no grudges for it", () => {
    for (const bids of ["together", "turns"]) {
      let held = 0;
      for (let seed = 1; seed <= 6; seed++) {
        const t = table({ seed, gameNo: seed, options: { bids } });
        t.asleep.add("p1").add("p2");
        t.presence = {};
        t.play();
        for (const hand of stateOf(t).sheet) {
          expect(Object.keys(hand.grudges)).not.toContain("p1");
          expect(Object.keys(hand.grudges)).not.toContain("p2");
          held += Object.keys(hand.grudges).length;
        }
      }
      // The two who are awake do.
      expect(held, bids).toBeGreaterThan(2);
    }
  });

  it("starts a new step for every turn, and one for everybody's answers together", () => {
    for (const [bids, asked] of [["together", "bid"], ["turns", "grudge"]]) {
      const t = table({ seed: 9, options: { bids } }).play();
      expect(new Set(t.steps).size).toBe(t.steps.length);
      expect(t.steps.filter((x) => x.startsWith(`${asked}:`))).toHaveLength(7);
    }
  });

  it("finishes a match in which every phone has gone to sleep", () => {
    const t = new TestTable(meta, rules, { people: 2, bots: 2, seed: 4 });
    t.asleep.add("p1").add("p2");
    for (let i = 0; i < 2000 && !t.over; i++) t.pass();
    expect(t.over).toBe(true);
  });
});

describe("the computer player", () => {
  it("asks for everything with the best hand there is, and nothing with the worst", () => {
    const hands = [["AH", "KH", "QH"], ["2C", "3C", "2D"], ["8S", "7S", "TD"], ["9C", "6D", "JD"]];
    const t = position({ upcard: "9H", hands });
    expect(thinks(t, "p1")).toMatchObject({ type: "bid", n: 3 });
    expect(thinks(t, "p2")).toMatchObject({ type: "bid", n: 0 });
  });

  it("knows that nobody can hold back on a hand of one card", () => {
    // A jack that is led wins one time in three: every trump and every higher spade has to be played on it.
    const t = position({ upcard: "9H", hands: [["JS"], ["KS"], ["2H"], ["7C"]] });
    expect(thinks(t, "p1")).toMatchObject({ type: "bid", n: 0 });
  });

  it("knows who leads, also when everybody bids at once", () => {
    // An ace that is led wins unless somebody has to trump it. An ace that has to wait for its suit is worth less.
    const hands = [["AS", "KS"], ["AC", "KC"], ["3D", "4D"], ["5D", "6D"]];
    const t = position({ upcard: "9H", hands });
    expect(viewOf(t).leader).toBe("p1");
    expect([thinks(t, "p1"), thinks(t, "p2")]).toMatchObject([{ n: 1 }, { n: 0 }]);
    const moved = position({ upcard: "9H", hands, dealer: "p1", turn: "p2" });
    expect([thinks(moved, "p1"), thinks(moved, "p2")]).toMatchObject([{ n: 0 }, { n: 1 }]);
  });

  it("has nothing more to say once it has answered", () => {
    const t = position(TWO);
    t.move("p1", { type: "bid", n: 1 });
    expect(thinks(t, "p1")).toBeNull();
    const later = say(position(TWO, { bids: "turns" }), 1, 0, 0, 0);
    later.move("p1", { type: "grudge", on: null });
    expect(thinks(later, "p1")).toBeNull();
    expect(thinks(later, "p2")).toMatchObject({ type: "grudge" });
  });

  it("bets on a bid that looks a long way off, now and then", () => {
    /** How often p1 bets on somebody after these bids, out of a hundred. */
    const bets = (...bids: number[]) => {
      const t = say(position(TWO, { bids: "turns" }), ...bids);
      return Array.from({ length: 100 }, () => thinks(t, "p1") as { on: PlayerId | null }).filter((x) => x.on).length;
    };
    // It is the sixth of seven hands, so p1 has an eye on the first rival to the left.
    expect(bets(1, 2, 0, 1)).toBeGreaterThan(40);
    expect(bets(1, 2, 0, 1)).toBeLessThan(95);
    // The bids are close, or p2 is the one who wants nothing.
    expect(bets(1, 1, 0, 1)).toBe(0);
    expect(bets(2, 0, 1, 1)).toBe(0);
  });

  it("never gangs up on anybody, and spreads its grudges round the table", () => {
    for (const bids of ["together", "turns"]) {
      const named: Record<PlayerId, number> = { p1: 0, b1: 0, b2: 0, b3: 0 };
      let hands = 0;
      for (let seed = 1; seed <= 25; seed++) {
        const t = new TestTable(meta, rules, { people: 1, bots: 3, seed, gameNo: seed, options: { bids } });
        // The person says any number at all, so they miss more often than the computers.
        while (!t.over) {
          if (!waitingFor(t).includes("p1")) t.pass();
          else if (viewOf(t).phase === "bid") t.move("p1", { type: "bid", n: pickOne(mineOf(t, "p1").bids!, t.rng) });
          else if (viewOf(t).phase === "grudge") t.move("p1", { type: "grudge", on: null });
          else t.answer();
        }
        let before: PlayerId[] = [];
        for (const { grudges } of stateOf(t).sheet) {
          const now = Object.values(grudges);
          expect(new Set(now).size).toBe(now.length);
          expect(now.filter((id) => before.includes(id))).toEqual([]);
          for (const id of now) named[id]++;
          before = now;
          hands++;
        }
      }
      const all = Object.values(named).reduce((a, b) => a + b, 0);
      // Now and then: somewhere between one bet in five hands and one in every hand.
      expect(all / hands, bids).toBeGreaterThan(0.2);
      expect(all / hands, bids).toBeLessThan(1);
      // A third is what the only person would get if three computers just picked anybody.
      expect(named.p1 / all, bids).toBeLessThan(0.45);
      for (const id of ["b1", "b2", "b3"]) expect(named[id] / all, `${bids} ${id}`).toBeGreaterThan(0.1);
    }
  });

  it("wins far more often than somebody who plays any card at all", () => {
    let wins = 0;
    for (let seed = 1; seed <= 24; seed++) {
      const t = table({ seed, gameNo: seed });
      const careful = PEOPLE[seed % 4];
      while (!t.over) {
        const id = askedOf(t);
        if (!id) {
          t.pass();
          continue;
        }
        const v = viewOf(t, id);
        const anything = v.mine!.bids ? { type: "bid", n: pickOne(v.mine!.bids, t.rng) } : { type: "play", card: pickOne(v.mine!.legal ?? [], t.rng) };
        t.move(id, id === careful ? thinks(t, id) : anything);
      }
      if (t.table.results!.places.find((p) => p.id === careful)!.place === 1) wins++;
    }
    expect(wins).toBeGreaterThan(16);
  });

  it("never says the forbidden number, even when it is the one it wants", () => {
    const t = say(position({ upcard: "9H", hands: [["2C", "3C"], ["4C", "5C"], ["6C", "7C"], ["AH", "KH"]] }, IN_TURN), 0, 0, 0);
    expect(viewOf(t).forbidden!.bid).toBe(2);
    expect(thinks(t, "p4")).toMatchObject({ type: "bid", n: 1 });
  });

  it("takes the trick it needs, and ducks the one it doesn't", () => {
    const hands = [["QS", "3D"], ["2S", "4D"], ["5S", "6D"], ["AS", "3S"]];
    const wants = lay(say(position({ upcard: "9H", hands }), 0, 0, 0, 1), "QS", "2S", "5S");
    expect(thinks(wants, "p4")).toEqual({ type: "play", card: "AS" });
    const full = lay(say(position({ upcard: "9H", hands }), 0, 0, 1, 0), "QS", "2S", "5S");
    expect(thinks(full, "p4")).toEqual({ type: "play", card: "3S" });
  });

  it("throws its dangerous card away when it wants no more tricks", () => {
    const t = lay(say(position({ upcard: "9H", hands: [["QS", "3D"], ["AD", "2C"], ["5S", "6D"], ["KS", "3S"]] }), 1, 0, 0, 0), "QS");
    expect(thinks(t, "p2")).toEqual({ type: "play", card: "AD" });
  });

  it("spoils somebody else's number once its own is gone", () => {
    const hands = [["5S", "4D", "6D"], ["AS", "AH", "2C"], ["6S", "KD", "7C"], ["7S", "QD", "8C"]];
    /** p2 wants none, has to take the first trick, and leads to the second. */
    const leads = (...bids: [number, number, number, number]) => {
      const t = bet(position({ upcard: "9H", hands }), ...bids.map((n): [number, null] => [n, null]));
      lay(t, "5S", "AS", "6S", "7S").pass();
      expect(viewOf(t).players.p2.mark).toBe("missed");
      return thinks(t, "p2");
    };
    // The bids add up, so the others now want three tricks of the two that are left.
    expect(leads(1, 0, 1, 1)).toEqual({ type: "play", card: "AH" });
    // They want one of the two, so one of them has to take a trick too many.
    expect(leads(1, 0, 0, 0)).toEqual({ type: "play", card: "2C" });
  });

  it("is right about as often as a decent player, in good time", () => {
    let right = 0;
    let bids = 0;
    let thinking = 0;
    let moves = 0;
    for (let seed = 1; seed <= 24; seed++) {
      const t = table({ seed });
      while (!t.over) {
        const id = askedOf(t);
        if (!id) {
          t.pass();
          continue;
        }
        const view = viewOf(t, id);
        const info = t.info();
        const start = performance.now();
        const move = rules.bot(view, id, t.rng, info);
        thinking += performance.now() - start;
        moves++;
        t.move(id, move);
      }
      for (const hand of stateOf(t).sheet) {
        bids += 4;
        right += PEOPLE.filter((id) => hand.bids[id] === hand.taken[id]).length;
      }
    }
    expect(right / bids).toBeGreaterThan(0.5);
    expect(right / bids).toBeLessThan(0.75);
    expect(thinking / moves).toBeLessThan(5);
  });
});

describe("whole matches", () => {
  /** Every card is in exactly one place, and hands, tricks and bids fit together. */
  function count(s: State): void {
    const cards = everyCard(s);
    if (cards.length !== 52 || new Set(cards).size !== 52) throw new Error(`the pack doesn't add up at ${rules.step(s)}`);
    const size = s.sizes[s.handNo - 1];
    const taken = Object.values(s.taken).reduce((a, b) => a + b, 0);
    if (taken !== s.tricks.length + (s.phase === "trick" ? 1 : 0)) throw new Error("tricks don't add up");
    const bids = Object.values(s.bids);
    if (!s.atOnce && bids.length === s.order.length && bids.reduce((a, b) => a + b, 0) === size) throw new Error("the bids add up");
    for (const [id, on] of Object.entries(s.grudges)) if (on !== null && (!s.betting || on === id || !s.order.includes(on))) throw new Error(`${id} can't bet on ${on}`);
    // Every point, worked out once more from what is on the score sheet.
    const own = (h: HandRecord, id: PlayerId) => (h.bids[id] === h.taken[id] ? 10 + h.taken[id] : 0);
    const side = (h: HandRecord, on?: PlayerId) => (on === undefined ? 0 : h.bids[on] === h.taken[on] ? -5 : 5);
    const totals = rules.scores!(s);
    for (const id of s.order) if (totals[id] !== s.sheet.reduce((sum, h) => sum + own(h, id) + side(h, h.grudges[id]), 0)) throw new Error(`${id}'s points don't add up`);
  }

  /** What `me` may not see: the other hands and the stock. */
  const hiddenFrom = (s: State, me: PlayerId | null) => [...s.stock, ...s.order.filter((id) => id !== me).flatMap((id) => s.hands[id])];

  it("accounts for every card after every move", () => {
    let matches = 0;
    for (const people of [2, 3, 4, 5, 6, 7]) {
      for (const [length, times] of [["quick", 18], ["down", 12], ["both", 6]] as const) {
        for (let seed = 1; seed <= times; seed++) {
          const options = { length, bids: seed % 2 ? "together" : "turns", grudge: seed % 3 > 0 };
          const t = table({ people, seed: seed * 31 + people, gameNo: seed, options });
          while (!t.over) {
            count(stateOf(t));
            if (t.answer() === 0) t.pass();
          }
          count(stateOf(t));
          expect(stateOf(t).sheet.map((h) => h.size)).toEqual(sizesFor(length));
          matches++;
        }
      }
    }
    expect(matches).toBe(216);
  });

  it("never shows a screen a card it shouldn't see", () => {
    for (let seed = 1; seed <= 12; seed++) {
      const t = table({ people: 3 + (seed % 5), seed, options: { bids: seed % 2 ? "together" : "turns" } });
      while (!t.over) {
        const s = stateOf(t);
        for (const me of [null, ...s.order]) {
          const shown = new Set(JSON.stringify(rules.view(s, me, t.info())).match(/(?<=")[2-9TJQKA][SHCD](?=")/g));
          for (const card of hiddenFrom(s, me)) if (shown.has(card)) throw new Error(`${me ?? "the TV"} can see ${card} at ${t.step}`);
        }
        // Everything said since the last deal, about cards that are still hidden.
        const deal = s.news.findLastIndex((x) => x.sound === "shuffle");
        const said = s.news.slice(deal + 1).map((x) => x.text).join(" ");
        for (const card of hiddenFrom(s, null)) if (said.includes(cardName(card))) throw new Error(`the news names ${card}, which nobody has seen`);
        if (t.answer() === 0) t.pass();
      }
    }
  });

  it("offers a phone exactly what the rules allow, whatever anybody tries", () => {
    let tried = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const options = { length: "quick", bids: seed % 2 ? "together" : "turns", grudge: seed % 3 > 0 };
      const t = table({ people: 3 + (seed % 5), seed, options });
      while (!t.over) {
        const s = stateOf(t);
        for (const me of s.order) {
          const { hand, bids, legal, rivals } = mineOf(t, me);
          const allowed = (move: Move) => !isRefusal(rules.move(structuredClone(s), me, move, { ...t.info(), rng: t.rng, seen: {}, markSeen: () => {}, timer: () => {} }));
          expect(hand.filter((card) => allowed({ type: "play", card }))).toEqual(legal ?? []);
          expect([0, 1, 2, 3, 4, 5, 6, 7].filter((n) => allowed({ type: "bid", n }))).toEqual(bids ?? []);
          const bettable = fromSeat(s.order, me).filter((on) => allowed(s.atOnce ? { type: "bid", n: 0, grudge: on } : { type: "grudge", on }));
          expect(bettable).toEqual(rivals ?? []);
          tried++;
        }
        if (t.answer() === 0) t.pass();
      }
    }
    expect(tried).toBeGreaterThan(500);
  });

  it("shows exactly the same when the hidden cards are swapped round", () => {
    for (let seed = 1; seed <= 6; seed++) {
      const t = table({ people: 4, seed });
      while (!t.over) {
        const s = stateOf(t);
        for (const me of [null, ...s.order]) {
          const hidden = shuffle(hiddenFrom(s, me), t.rng);
          const deal = (n: number) => hidden.splice(0, n);
          same(t, me, { ...s, stock: deal(s.stock.length), hands: Object.fromEntries(s.order.map((id) => [id, id === me ? s.hands[id] : deal(s.hands[id].length)])) });
        }
        if (t.answer() === 0) t.pass();
      }
    }
  });

  /** Everything that `me` is sent, or that the hub tells every screen, is the same if the table were in the state `other`. */
  function same(t: TestTable, me: PlayerId | null, other: State): void {
    const s = stateOf(t);
    const info = { now: 0, seats: t.view(me).seats, options: t.table.options, gameNo: 1, clock: null };
    expect(rules.view(other, me, info)).toEqual(rules.view(s, me, info));
    const told = (x: State) => [rules.step(x), rules.waiting(x), rules.scores!(x), rules.results(x, info.seats)];
    expect(told(other)).toEqual(told(s));
  }

  it("shows exactly the same whatever the others have secretly said, and whomever they have bet on", () => {
    let numbers = 0;
    let bets = 0;
    for (let seed = 1; seed <= 8; seed++) {
      const t = table({ people: 3 + (seed % 3), seed, options: { bids: seed % 2 ? "together" : "turns" } });
      while (!t.over) {
        const s = stateOf(t);
        for (const me of [null, ...s.order]) {
          const other = structuredClone(s);
          if (s.atOnce && s.phase === "bid") for (const id of Object.keys(s.bids)) if (id !== me) numbers += Number((other.bids[id] = randInt(t.rng, s.hands[id].length + 1)) !== s.bids[id]);
          if (s.phase !== "score") for (const id of Object.keys(s.grudges)) if (id !== me) bets += Number((other.grudges[id] = pickOne([null, ...s.order.filter((x) => x !== id)], t.rng)) !== s.grudges[id]);
          same(t, me, other);
        }
        // One answer at a time, so that every half-finished round of answers is looked at.
        const id = askedOf(t);
        if (id) t.move(id, thinks(t, id));
        else t.pass();
      }
    }
    // Make sure that something really was different.
    expect(numbers).toBeGreaterThan(200);
    expect(bets).toBeGreaterThan(2000);
  });
});
