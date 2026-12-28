import { describe, expect, it, vi } from "vitest";
import { without, type Card } from "@/cards/cards";
import { follow, winning } from "@/cards/tricks";
import { pickOne, seededRng, type Rng } from "@/game/rng";
import { bowersOf, fullName, height, packFor, sorted, suitWith, trickRules } from "@/games/buck-euchre/cards";
import { mostHands, usualStart } from "@/games/buck-euchre/engine";
import meta from "@/games/buck-euchre/meta";
import rules, { type Move, type State, type View } from "@/games/buck-euchre/rules";
import { scored, scoreLine, type HandRecord } from "@/games/buck-euchre/scoring";
import { fullOptions } from "@/games/registry";
import { isRefusal, type Options, type PlayerId, type Table } from "@/hub/contract";
import { TestTable } from "../hub/harness";

// Whole matches take a while on a busy machine.
vi.setConfig({ testTimeout: 60_000 });

const PEOPLE = ["p1", "p2", "p3", "p4"];

/** A table of people without computer players and without a TV. p1 deals the first hand. */
function table(opts: { people?: number; options?: Options; seed?: number; gameNo?: number } = {}): TestTable {
  return new TestTable(meta, rules, { people: 4, bots: 0, pocket: true, ...opts });
}

const stateOf = (t: TestTable) => t.table.state as State;
const viewOf = (t: TestTable, me: PlayerId | null = null) => t.view(me).view as View;
const mineOf = (t: TestTable, me: PlayerId) => viewOf(t, me).mine!;
const waitingFor = (t: TestTable) => rules.waiting(stateOf(t));
const lines = (t: TestTable) => stateOf(t).news.map((x) => x.text);
const lastLine = (t: TestTable) => lines(t).at(-1);

/** Whether these are all the cards of the pack, each of them once. */
const isWhole = (cards: readonly Card[], whole: ReadonlySet<Card>): boolean => cards.length === whole.size && new Set(cards).size === whole.size && cards.every((c) => whole.has(c));

/** Everything in play, wherever it is. */
function everyCard(s: State): Card[] {
  const upcard = s.buried ? [s.buried] : [s.upcard];
  return [...upcard, ...s.stock, ...Object.values(s.hands).flat(), ...s.trick.map((p) => p.card), ...s.tricks.flatMap((x) => x.plays.map((p) => p.card))];
}

/**
 * A hand laid out on purpose, for as many people as there are hands, about to
 * decide. The last of them deals, so p1 is the first who could lead, unless it
 * says otherwise. What isn't mentioned is in the stock.
 */
function position(o: { hands: Card[][]; upcard: Card } & Partial<Omit<State, "hands" | "upcard">>, options: Options = {}): TestTable {
  const { hands, ...rest } = o;
  const people = hands.length;
  const t = table({ people, options });
  const ids = stateOf(t).order;
  const used = [o.upcard, ...hands.flat(), ...(o.buried ? [o.buried] : [])];
  t.table.state = {
    ...stateOf(t),
    phase: "choose",
    dealer: ids.at(-1)!,
    turn: "p1",
    stock: without(packFor(people), used),
    hands: Object.fromEntries(ids.map((id, i) => [id, hands[i]])),
    ...rest,
  } satisfies State;
  t.table.clock = null;
  return t;
}

/** Everybody says in (true) or out (false), p1 first, and it is turned over and looked at. */
function say(t: TestTable, ...stays: boolean[]): TestTable {
  stays.forEach((stay, i) => t.move(`p${i + 1}`, { type: "stay", in: stay }));
  if (viewOf(t).phase === "reveal") t.pass();
  return t;
}

/** Plays these cards, whoever's turn it is. Finished tricks are swept up. */
function lay(t: TestTable, ...cards: Card[]): TestTable {
  for (const card of cards) {
    if (viewOf(t).phase === "trick") t.pass();
    t.move(stateOf(t).turn, { type: "play", card });
  }
  return t;
}

/** Lets the pacing run until somebody has to do something, or this phase has come. */
function settle(t: TestTable, phase?: State["phase"]): TestTable {
  while (!t.over && stateOf(t).phase !== phase && !waitingFor(t).length) t.pass();
  return t;
}

function refusal(t: TestTable, me: PlayerId, move: unknown): string {
  const before = JSON.stringify(t.table.state);
  const res = t.move(me, move, { quiet: true });
  expect(JSON.stringify(t.table.state)).toBe(before);
  return res.ok ? "it was allowed" : res.message;
}

/** Hearts are trumps, p4 deals, and everybody has something of everything. */
const FOUR = {
  upcard: "TH",
  hands: [
    ["JH", "AS", "9C", "TC", "9D"],
    ["JD", "KS", "QC", "AD", "TD"],
    ["AH", "QS", "KC", "KD", "QD"],
    ["9H", "TS", "AC", "9S", "JS"],
  ],
};

/** A finished hand for the score sheet. */
function record(taken: number[], stayed: boolean[] = taken.map(() => true)): HandRecord {
  const ids = taken.map((_, i) => `p${i + 1}`);
  return scored({ trumps: "H", dealer: ids.at(-1)!, dirty: false, in: ids.filter((_, i) => stayed[i]), taken: Object.fromEntries(ids.map((id, i) => [id, taken[i]])) });
}

describe("the pack", () => {
  it("grows with the table, and is always enough", () => {
    expect([2, 3, 4, 5, 6, 7, 8].map((n) => packFor(n).length)).toEqual([24, 24, 24, 28, 32, 36, 44]);
    for (let n = 2; n <= 8; n++) expect(packFor(n).length).toBeGreaterThanOrEqual(5 * n + 1);
    expect([4, 5, 6, 7, 8].map((n) => viewOf(table({ people: n })).lowest)).toEqual(["9", "8", "7", "6", "4"]);
  });

  it("has the two jacks of the trump colour on top", () => {
    expect(bowersOf("H")).toEqual({ right: "JH", left: "JD" });
    expect(bowersOf("C")).toEqual({ right: "JC", left: "JS" });
    expect(["JH", "JD", "AH", "KH", "4H"].map((c) => height(c, "H"))).toEqual([16, 15, 14, 13, 4]);
    expect([suitWith("JD", "H"), suitWith("JS", "H"), suitWith("JD", "D")]).toEqual(["H", "S", "D"]);
    // The black jacks are only jacks when hearts are trumps.
    expect(height("JS", "H")).toBe(11);
  });

  it("counts the other jack as a trump for following and for winning", () => {
    const hearts = trickRules("H");
    const led = (card: Card) => [{ seat: "p1", card }];
    expect(follow(["JD", "9D", "AS"], led("AD"), hearts)).toEqual(["9D"]);
    expect(follow(["JD", "9D", "AS"], led("9H"), hearts)).toEqual(["JD"]);
    expect(follow(["9H", "9D"], led("JD"), hearts)).toEqual(["9H"]);
    const trick = [{ seat: "p1", card: "AD" }, { seat: "p2", card: "9H" }, { seat: "p3", card: "JD" }, { seat: "p4", card: "AH" }];
    expect(winning(trick, hearts)!.seat).toBe("p3");
    expect(winning([...trick, { seat: "p5", card: "JH" }], hearts)!.seat).toBe("p5");
  });

  it("sorts a hand for holding: trumps first with the two jacks in front", () => {
    expect(sorted(["AS", "9H", "JD", "AD", "JH"], "H")).toEqual(["JH", "JD", "9H", "AS", "AD"]);
    expect([fullName("JH", "H"), fullName("JD", "H"), fullName("AH", "H")]).toEqual(["jack of hearts, the top trump", "jack of diamonds, the second-best trump", "ace of hearts"]);
  });
});

describe("dealing", () => {
  it("gives everybody five cards and turns one up, at every size of table", () => {
    for (let people = 2; people <= 8; people++) {
      const s = stateOf(table({ people, seed: people }));
      expect(Object.values(s.hands).map((h) => h.length)).toEqual(Array(people).fill(5));
      expect(everyCard(s).sort()).toEqual(packFor(people).sort());
    }
  });

  it("starts from 21 down to 7 points, by the number of players or as the host likes", () => {
    expect([2, 3, 4, 5, 6, 7, 8].map(usualStart)).toEqual([21, 15, 10, 10, 7, 7, 7]);
    expect(viewOf(table()).players.p1).toMatchObject({ score: 10, place: 1, in: null, mark: null, soFar: 0, home: false });
    expect(viewOf(table({ people: 2 })).from).toBe(21);
    expect(viewOf(table({ options: { start: 21 } })).from).toBe(21);
    expect(rules.scores!(stateOf(table({ options: { start: 15 } })))).toEqual({ p1: 15, p2: 15, p3: 15, p4: 15 });
  });

  it("lets everybody deal equally often before the match ends by itself", () => {
    for (const from of [7, 10, 15, 21]) for (let n = 2; n <= 8; n++) expect(mostHands(from, n) % n).toBe(0);
    expect([2, 3, 4, 5, 6, 7, 8].map((n) => mostHands(usualStart(n), n))).toEqual([16, 9, 8, 10, 6, 7, 8]);
  });

  it("says so when it is the last hand", () => {
    const last = (upcard: Card) => viewOf(position({ ...FOUR, upcard, hands: FOUR.hands.map((h) => h.map((c) => (c === upcard ? "TH" : c))), phase: "deal", handNo: 8 })).prompt;
    expect(last("TH")).toBe("The last hand. The lowest wins, whatever is left.");
    expect(last("9C")).toBe("The last hand. Dirty clubs, so everybody has to play.");
    expect(viewOf(position({ ...FOUR, phase: "deal", handNo: 7 })).prompt).toBe("{p4} is dealing.");
  });

  it("names trumps, and moves the deal round", () => {
    const t = table({ options: { dirty: false }, seed: 2 });
    expect(lines(t)[0]).toMatch(/^\{p1\} deals and turns up the \w+ of (\w+)\. \w+ are trumps\.$/);
    expect(viewOf(t)).toMatchObject({ phase: "deal", dealer: "p1", lead: ["p2", "p3", "p4", "p1"], leader: null, inCount: null, turn: null });
    expect(refusal(t, "p2", { type: "stay", in: true })).toMatch(/still going round/);
    const dealers: string[] = [];
    while (!t.over) {
      if (stateOf(t).phase === "deal") dealers.push(stateOf(t).dealer);
      if (t.answer() === 0) t.pass();
    }
    expect(dealers.slice(0, 5)).toEqual(["p1", "p2", "p3", "p4", "p1"].slice(0, dealers.length));
    expect(viewOf(table({ gameNo: 3 })).dealer).toBe("p3");
  });
});

describe("in or out", () => {
  it("asks everybody at once, and keeps every answer to its owner until the last one is in", () => {
    const t = position(FOUR);
    expect(waitingFor(t)).toEqual(PEOPLE);
    expect(viewOf(t, "p1")).toMatchObject({ prompt: "In or out?", mine: { canChoose: true, choice: null } });
    expect(viewOf(t, "p4").prompt).toBe("In or out? If everybody drops out, you take the 3 off.");
    const step = t.step;
    const before = lines(t);
    t.move("p3", { type: "stay", in: true });
    t.move("p1", { type: "stay", in: false });
    t.move("p2", { type: "stay", in: true });
    expect([t.step, lines(t), waitingFor(t)]).toEqual([step, before, ["p4"]]);
    for (const me of [null, ...PEOPLE]) {
      const v = viewOf(t, me);
      expect(v).toMatchObject({ phase: "choose", answered: ["p1", "p2", "p3"], inCount: null, leader: null });
      expect(PEOPLE.map((id) => v.players[id].in)).toEqual([null, null, null, null]);
    }
    expect(viewOf(t, "p1")).toMatchObject({ prompt: "You're out. You can change it until everybody is ready.", mine: { choice: false } });
    expect(viewOf(t).prompt).toBe("Only {p4} is still thinking.");
    // Thinking again is fine for as long as somebody else is thinking.
    t.move("p1", { type: "stay", in: true });
    t.move("p4", { type: "stay", in: false });
    expect(viewOf(t)).toMatchObject({ phase: "reveal", inCount: 3, leader: "p1", answered: [] });
    expect(PEOPLE.map((id) => viewOf(t).players[id].in)).toEqual([true, true, true, false]);
    expect(viewOf(t).players.p4.cards).toBe(0);
    expect(lastLine(t)).toBe("{p1}, {p2} and {p3} are in.");
    expect(t.table.clock!.total).toBe(3600);
    expect(refusal(t, "p4", { type: "stay", in: true })).toBe("Everybody has decided for this hand.");
  });

  it("counts them in one line, and only promises trouble where there will be some", () => {
    const line = (people: number, out = 0) => {
      const deck = packFor(people);
      const t = position({ upcard: deck[0], hands: Array.from({ length: people }, (_, i) => deck.slice(1 + 5 * i, 6 + 5 * i)) }, { dirty: false });
      say(t, ...Array.from({ length: people }, (_, i) => i >= out));
      return lines(t).find((x) => /\bin\b/.test(x));
    };
    expect([line(2), line(4), line(5)]).toEqual(["You're both in.", "All 4 are in.", "All 5 are in."]);
    // Six people can't all get one of five tricks.
    expect(line(6)).toBe("All 6 are in, for five tricks. Somebody will be sorry.");
    expect([line(4, 1), line(5, 1)]).toEqual(["{p2}, {p3} and {p4} are in.", "4 are in, 1 is out."]);
  });

  it("lets the first of those who are in lead, from the dealer's left", () => {
    const t = say(position({ ...FOUR, dealer: "p2" }), true, false, false, true);
    expect(viewOf(t)).toMatchObject({ phase: "play", turn: "p4", leader: "p4" });
    // The dealer leads only if nobody else is left before them, which can't be with two in.
    const dealer = say(position({ ...FOUR, dealer: "p1" }), true, false, true, false);
    expect(viewOf(dealer)).toMatchObject({ phase: "swap", turn: "p1", leader: "p3" });
  });

  it("gives three off to whoever is the only one in, and deals again", () => {
    const t = say(position(FOUR), false, true, false, false);
    expect(viewOf(t)).toMatchObject({ phase: "alone", alone: { who: "p2", hadTo: false, change: -3 }, inCount: 1, summary: null, left: 0 });
    expect(lastLine(t)).toBe("Only {p2} stays in, and takes 3 off.");
    expect(viewOf(t).players.p2).toMatchObject({ score: 7, soFar: -3, place: 1, mark: null });
    expect(waitingFor(t)).toEqual([]);
    expect(t.table.clock!.total).toBe(4000);
    t.pass();
    expect(viewOf(t)).toMatchObject({ phase: "deal", handNo: 2, dealer: "p1" });
    expect(rules.scores!(stateOf(t))).toEqual({ p1: 10, p2: 7, p3: 10, p4: 10 });
  });

  it("makes the dealer stay in when nobody else does", () => {
    const t = say(position(FOUR), false, false, false, false);
    expect(viewOf(t)).toMatchObject({ phase: "alone", alone: { who: "p4", hadTo: true, change: -3 } });
    expect(viewOf(t, "p4").prompt).toBe("Nobody else is in. 3 off for you.");
    expect(lastLine(t)).toBe("Nobody dares, so the dealer has to: {p4} takes 3 off.");
  });

  it("lets the dealer win like that, and does the same whoever drops out between two people", () => {
    const home = say(position({ ...FOUR, from: 3 }), false, false, false, false);
    settle(home, "over");
    expect(home.table.results!.headline).toBe("Dee wins with nothing left");
    const two = [["JH", "AS", "9C", "TC", "9D"], ["JD", "KS", "QC", "AD", "TD"]];
    // p2 deals. If p1 doesn't dare, the three are p2's, whatever p2 has said.
    for (const said of [true, false]) expect(viewOf(say(position({ upcard: "TH", hands: two }), false, said)).alone).toEqual({ who: "p2", hadTo: !said, change: -3 });
    expect(viewOf(say(position({ upcard: "TH", hands: two }), true, false)).alone).toEqual({ who: "p1", hadTo: false, change: -3 });
  });

  it("shows the scores before the match ends with somebody alone", () => {
    const t = say(position({ ...FOUR, from: 3 }), true, false, false, false);
    t.pass();
    expect(viewOf(t)).toMatchObject({ phase: "score", summary: { last: true, line: "{p1} was the only one in, and takes 3 off." } });
    expect(t.over).toBe(false);
    t.pass();
    expect(t.table.results).toMatchObject({ headline: "Ana wins with nothing left" });
  });

  it("lets nobody drop out when a club is turned up", () => {
    const clubs = { ...FOUR, upcard: "9C", hands: [["JH", "AS", "TH", "TC", "9D"], ...FOUR.hands.slice(1)], phase: "deal" as const };
    const t = position(clubs);
    t.table.clock = { at: t.now + 100, total: 100 };
    expect(viewOf(t)).toMatchObject({ dirty: true, prompt: "Dirty clubs. Everybody has to play." });
    expect(refusal(t, "p1", { type: "stay", in: false })).toBe("Clubs are trumps, so nobody may drop out.");
    t.pass();
    expect(viewOf(t)).toMatchObject({ phase: "swap", inCount: 4, turn: "p4", leader: "p1" });
    // Without the house rule a club is a suit like any other.
    const clean = position(clubs, { dirty: false });
    clean.table.clock = { at: clean.now + 100, total: 100 };
    clean.pass();
    expect(viewOf(clean)).toMatchObject({ phase: "choose", dirty: false });
  });

  it("says so when it deals a club", () => {
    for (let seed = 1; seed < 40; seed++) {
      const t = table({ seed });
      const { upcard, trumps, dirty } = viewOf(t);
      expect(dirty).toBe(upcard[1] === "C");
      expect(trumps).toBe(upcard[1]);
      if (dirty) expect([lastLine(t), t.table.clock!.total]).toEqual([expect.stringMatching(/Dirty clubs! All are in\.$/), 3500]);
    }
  });
});

describe("the turned-up card", () => {
  it("is the dealer's to take, for a card nobody else gets to know", () => {
    const t = say(position(FOUR), true, true, false, true);
    expect(waitingFor(t)).toEqual(["p4"]);
    expect(viewOf(t, "p1")).toMatchObject({ phase: "swap", turn: "p4", prompt: "{p4} may take the ten of hearts.", mine: { swap: null } });
    expect(viewOf(t, "p4").prompt).toBe("Do you want the ten of hearts, for one of your cards?");
    expect(mineOf(t, "p4").swap).toHaveLength(5);
    expect(refusal(t, "p1", { type: "swap", card: "9D" })).toBe("Only the dealer may take the turned-up card.");
    expect(refusal(t, "p4", { type: "swap", card: "AH" })).toBe("You don't have that card. Pick one from your hand.");
    expect(refusal(t, "p1", { type: "play", card: "JH" })).toMatch(/^The dealer goes first/);
    t.move("p4", { type: "swap", card: "9S" });
    expect(viewOf(t)).toMatchObject({ phase: "swapped", picked: true, prompt: "{p1} leads the first trick." });
    expect(lastLine(t)).toBe("{p4} takes the ten of hearts and puts another card away.");
    expect(mineOf(t, "p4")).toMatchObject({ hand: ["TH", "9H", "JS", "TS", "AC"], buried: "9S" });
    for (const me of [null, "p1", "p2", "p3"]) expect(JSON.stringify(viewOf(t, me))).not.toContain("9S");
    t.pass();
    expect(viewOf(t)).toMatchObject({ phase: "play", turn: "p1" });
    expect(everyCard(stateOf(t)).sort()).toEqual(packFor(4).sort());
  });

  it("may be left where it is", () => {
    const t = say(position(FOUR), true, false, false, true);
    t.move("p4", { type: "swap", card: null });
    expect(viewOf(t)).toMatchObject({ picked: false });
    expect(lastLine(t)).toBe("{p4} leaves the ten of hearts where it is.");
    expect(mineOf(t, "p4").hand).toHaveLength(5);
  });

  it("stays there when the dealer is out", () => {
    const t = say(position(FOUR), true, true, false, false);
    expect(viewOf(t)).toMatchObject({ phase: "play", turn: "p1", picked: false });
    expect(refusal(t, "p4", { type: "swap", card: null })).toBe("It's too late for that in this hand.");
  });
});

describe("playing", () => {
  const playing = () => say(position(FOUR), true, true, true, false);

  it("makes everybody follow suit, the other jack included", () => {
    const t = playing();
    expect(mineOf(t, "p1")).toMatchObject({ legal: ["JH", "AS", "TC", "9C", "9D"], why: null });
    expect(viewOf(t, "p1").prompt).toBe("You lead. Play any card.");
    lay(t, "9D");
    expect(viewOf(t, "p2")).toMatchObject({ led: "D", prompt: "Follow diamonds.", mine: { legal: ["AD", "TD"], why: "You have to follow diamonds." } });
    expect(refusal(t, "p2", { type: "play", card: "JD" })).toBe("You have to follow diamonds. That jack is a trump.");
    expect(refusal(t, "p2", { type: "play", card: "KS" })).toBe("You have to follow diamonds.");
    expect(refusal(t, "p3", { type: "play", card: "KD" })).toBe("It isn't your turn to play yet.");
    expect(refusal(t, "p4", { type: "play", card: "AC" })).toBe("You're out of this hand. You're back in the next one.");
    expect(refusal(t, "p2", { type: "play", card: "AC" })).toMatch(/don't have that card/);
  });

  it("asks for trumps when the other jack is led, and says why", () => {
    const t = say(position({ ...FOUR, dealer: "p1" }), false, true, true, true);
    lay(t, "JD");
    expect(viewOf(t, "p3")).toMatchObject({ led: "H", prompt: "Follow hearts.", mine: { legal: ["AH"], why: "The jack of diamonds is a trump, so you have to follow hearts." } });
    expect(lastLine(t)).toBe("{p2} leads the jack of diamonds, the second-best trump.");
  });

  it("lets somebody with nothing but the other jack do as they like when its own suit is led", () => {
    const t = say(position({ ...FOUR, hands: [FOUR.hands[0], ["JD", "KS", "QC", "AC", "QS"], ["AH", "TD", "KC", "KD", "QD"], ["9H", "TS", "JC", "9S", "JS"]] }), true, true, true, false);
    lay(t, "9D");
    // The jack of diamonds is no diamond today.
    expect(viewOf(t, "p2")).toMatchObject({ prompt: "You have no diamonds, so play any card.", mine: { why: null } });
    expect(mineOf(t, "p2").legal).toHaveLength(5);
    lay(t, "JD");
    expect(lastLine(t)).toBe("{p2} trumps it with the jack of diamonds, the second-best trump.");
    lay(t, "KD");
    expect(viewOf(t)).toMatchObject({ phase: "trick", winner: "p2" });
  });

  it("goes by the book for a whole hand", () => {
    const t = say(position(FOUR), true, true, true, true);
    t.move("p4", { type: "swap", card: "9S" });
    t.pass();
    const won = () => (viewOf(t).phase === "trick" ? viewOf(t).winner : null);
    // The jack of spades is a plain spade, so p4 has to follow with one of two.
    lay(t, "AS", "KS", "QS");
    expect(mineOf(t, "p4").legal).toEqual(["JS", "TS"]);
    lay(t, "TS");
    expect(won()).toBe("p1");
    lay(t, "9C", "QC", "KC", "AC");
    expect(won()).toBe("p4");
    // Nobody has a spade left. The second-best trump is enough, and p3 keeps the ace of trumps.
    lay(t, "JS", "9D", "JD", "QD");
    expect(won()).toBe("p2");
    // An ace, trumped with the ten, and trumped again with the best card there is.
    lay(t, "AD", "KD", "TH", "JH");
    expect(won()).toBe("p1");
    expect(lines(t).at(-2)).toBe("{p1} trumps it with the jack of hearts, the top trump.");
    settle(t, "score");
    // The last four cards play themselves: ten of clubs, ten of diamonds, ace of hearts, nine of hearts.
    expect(stateOf(t).tricks.at(-1)).toEqual({ plays: [{ seat: "p1", card: "TC" }, { seat: "p2", card: "TD" }, { seat: "p3", card: "AH" }, { seat: "p4", card: "9H" }], winner: "p3" });
    expect(rules.scores!(stateOf(t))).toEqual({ p1: 8, p2: 9, p3: 9, p4: 9 });
  });

  it("goes round only among those who are in, and the winner leads", () => {
    const t = say(position(FOUR), true, false, true, false);
    lay(t, "9D");
    expect(viewOf(t).turn).toBe("p3");
    lay(t, "KD");
    expect(viewOf(t)).toMatchObject({ phase: "trick", winner: "p3", left: 4, prompt: "{p3} takes the trick." });
    expect(viewOf(t).players.p3).toMatchObject({ taken: 1, mark: "safe", soFar: -1, cards: 4 });
    expect(viewOf(t).players.p1).toMatchObject({ taken: 0, mark: "empty", soFar: 5 });
    expect(viewOf(t).players.p2).toMatchObject({ in: false, mark: null, soFar: 0, cards: 0 });
    expect(lastLine(t)).toBe("{p3} takes the trick, and is safe.");
    expect(refusal(t, "p3", { type: "play", card: "AH" })).toBe("Wait for the next trick.");
    t.pass();
    expect(viewOf(t)).toMatchObject({ phase: "play", turn: "p3", trick: [], led: null });
  });

  it("knows which trumps nobody can beat", () => {
    const t = playing();
    expect([mineOf(t, "p1").sure, mineOf(t, "p2").sure, mineOf(t, "p3").sure]).toEqual([1, 0, 0]);
    expect(mineOf(t, "p2").trumps).toEqual(["JD"]);
    lay(t, "JH", "JD", "AH");
    // Both jacks and the ace are gone, but the king is still about somewhere.
    expect(PEOPLE.map((id) => mineOf(t, id).sure)).toEqual([0, 0, 0, 0]);
  });

  it("counts the turned-up jack in only for as long as it may come into play", () => {
    const jack = { upcard: "JH", hands: [["JD", "AS", "9C", "TC", "9D"], ["TH", "KS", "QC", "AD", "TD"], ...FOUR.hands.slice(2)] };
    // The dealer is out, so the best jack stays on the table, and the other one is the best card in play.
    const out = say(position(jack), true, true, false, false);
    expect([mineOf(out, "p1").sure, viewOf(out).picked]).toEqual([1, false]);
    const t = say(position(jack), true, true, false, true);
    expect(mineOf(t, "p1").sure).toBe(0);
    const left = structuredClone(t.table);
    t.move("p4", { type: "swap", card: "9S" });
    expect([mineOf(t, "p1").sure, mineOf(t, "p4").sure]).toEqual([0, 1]);
    t.table = left;
    t.move("p4", { type: "swap", card: null });
    expect([mineOf(t, "p1").sure, mineOf(t, "p4").sure]).toEqual([1, 0]);
  });

  it("plays the last cards by itself, and only those", () => {
    const t = playing();
    lay(t, "JH", "JD", "AH", "AS", "KS", "QS", "TC", "QC", "KC", "KD", "9D", "AD");
    expect(lastLine(t)).toBe("{p2} takes the trick, and is safe.");
    t.pass();
    expect(viewOf(t)).toMatchObject({ phase: "play", forced: true, turn: "p2", prompt: "{p2} has one card left." });
    expect(viewOf(t, "p2").prompt).toBe("Your last card plays itself.");
    expect(waitingFor(t)).toEqual([]);
    expect(t.table.clock!.total).toBe(1200);
    t.pass();
    expect(t.table.clock!.total).toBe(800);
    settle(t, "score");
    // p2 has only the ten of diamonds left, and the queen of p3 takes it.
    expect(viewOf(t).summary).toMatchObject({ line: "Everybody who stayed in took a trick. Nobody is bucked.", last: false });
    expect(stateOf(t).sheet.at(-1)!.change).toEqual({ p1: -2, p2: -1, p3: -2, p4: 0 });
  });

  it("counts down with every trick, and puts the five on when there are no more to be had", () => {
    const t = settle(say(position(FOUR), true, true, false, true));
    t.table.state = { ...stateOf(t), taken: { p1: 3, p2: 0, p3: 0, p4: 1 } } satisfies State;
    const now = () => Object.values(viewOf(t).players).map((p) => p.now);
    expect(now()).toEqual([7, 10, 10, 9]);
    expect(rules.scores!(stateOf(t))).toEqual({ p1: 7, p2: 10, p3: 10, p4: 9 });
    // The finished hands stay as they are until this one is written down.
    expect(viewOf(t).players.p1.score).toBe(10);
    t.table.state = { ...stateOf(t), taken: { p1: 4, p2: 0, p3: 0, p4: 1 } } satisfies State;
    expect(now()).toEqual([6, 15, 10, 9]);
  });

  it("gives whoever is thrown off a moment of their own after the last trick", () => {
    for (let seed = 1, seen = 0; seen < 4; seed++) {
      const t = table({ seed });
      while (viewOf(t).phase !== "trick" || viewOf(t).left) if (t.answer() === 0) t.pass();
      const bucked = Object.values(viewOf(t).players).some((p) => p.mark === "bucked");
      expect(t.table.clock!.total).toBe(bucked ? 4800 : 2800);
      if (bucked) seen++;
      const under = Object.fromEntries(Object.entries(viewOf(t).players).map(([id, p]) => [id, p.now]));
      t.pass();
      // What stood under the names is what goes on the score sheet.
      expect(Object.fromEntries(viewOf(t).summary!.rows.map((r) => [r.id, r.total]))).toEqual(under);
    }
  });

  it("leaves the last trick on the table, and then the scores for seven seconds or more", () => {
    const t = settle(say(position(FOUR), true, true, false, false));
    while (viewOf(t).phase !== "trick" || viewOf(t).left) if (t.answer() === 0) t.pass();
    expect(t.table.clock!.total).toBe(2800);
    t.pass();
    expect(viewOf(t).phase).toBe("score");
    expect(waitingFor(t)).toEqual([]);
    // The hub doubles the seven seconds without a TV.
    expect(t.table.clock).toMatchObject({ total: 14_000, reading: true });
  });
});

describe("adding up", () => {
  it("takes one off for a trick, puts five on for none, and leaves those who were out alone", () => {
    expect(record([3, 2, 0, 0], [true, true, true, false]).change).toEqual({ p1: -3, p2: -2, p3: 5, p4: 0 });
    expect(record([5, 0], [true, true]).change).toEqual({ p1: -5, p2: 5 });
    expect(record([0, 0, 0], [false, true, false]).change).toEqual({ p1: 0, p2: -3, p3: 0 });
  });

  it("says it in one line", () => {
    expect(scoreLine(record([3, 2, 0, 0], [true, true, true, false]))).toBe("{p3} is bucked: 5 points on top.");
    expect(scoreLine(record([3, 2, 0, 0]))).toBe("{p3} and {p4} are bucked: 5 points on top for each.");
    expect(scoreLine(record([3, 2, 0, 0, 0]))).toBe("3 people are bucked: 5 points on top for each.");
    expect(scoreLine(record([5, 0, 0]))).toBe("{p1} takes all five tricks, and {p2} and {p3} are bucked.");
    expect(scoreLine(record([3, 2]))).toBe("Everybody who stayed in took a trick. Nobody is bucked.");
    expect(scoreLine({ ...record([3, 2]), dirty: true })).toBe("Everybody took a trick. Nobody is bucked.");
  });

  it("warns whoever has nothing before the last trick, and shows it", () => {
    const t = say(position(FOUR), true, true, true, false);
    // p1 takes three, p3 one, and p2 has nothing with one to go.
    lay(t, "JH", "JD", "AH", "AS", "KS", "QS", "TC", "QC", "KC", "KD", "9D", "TD");
    expect(lastLine(t)).toBe("{p3} takes the trick. One to go, and {p2} has nothing yet.");
    expect(viewOf(t).players.p2.mark).toBe("empty");
    settle(t, "score");
    // p3 leads the queen of diamonds, and p2 has kept the ace.
    expect(stateOf(t).sheet.at(-1)!.taken).toEqual({ p1: 2, p2: 1, p3: 2, p4: 0 });
  });

  it("bucks whoever stayed in for nothing", () => {
    const t = say(position(FOUR), true, true, false, false);
    lay(t, "JH", "JD", "AS", "KS", "TC", "QC", "AD", "9D", "TD");
    settle(t, "score");
    expect(stateOf(t).sheet.at(-1)!.taken).toEqual({ p1: 2, p2: 3, p3: 0, p4: 0 });
    const all = say(position({ upcard: "TH", hands: [["JH", "JD", "AH", "KH", "QH"], ["AS", "AC", "AD", "KS", "KC"], ...FOUR.hands.slice(2).map(() => [] as Card[])] }), true, true, false, false);
    lay(all, "JH", "KC", "JD", "KS", "AH", "AC", "KH", "AS");
    settle(all, "score");
    expect(viewOf(all).summary!.rows).toEqual([
      { id: "p1", in: true, bucked: false, taken: 5, change: -5, total: 5, place: 1, home: false },
      { id: "p3", in: false, bucked: false, taken: 0, change: 0, total: 10, place: 2, home: false },
      { id: "p4", in: false, bucked: false, taken: 0, change: 0, total: 10, place: 2, home: false },
      { id: "p2", in: true, bucked: true, taken: 0, change: 5, total: 15, place: 4, home: false },
    ]);
    expect(viewOf(all).players.p2).toMatchObject({ mark: "bucked", soFar: 5, score: 15 });
  });
});

describe("the end of a match", () => {
  /** The last hand has just been added up, with these points left. */
  function ended(...left: number[]): TestTable {
    const t = position(FOUR);
    const s = stateOf(t);
    const change = Object.fromEntries(PEOPLE.map((id, i) => [id, left[i] - s.from]));
    t.table.state = { ...s, phase: "score", in: [...PEOPLE], sheet: [{ ...record([2, 1, 1, 1]), change }] } satisfies State;
    t.table.clock = { at: t.now + 1000, total: 1000 };
    t.pass();
    return t;
  }

  it("is won by the first to nothing, or below it", () => {
    const t = ended(0, 1, 7, 12);
    expect(t.table.results).toEqual({ places: [1, 2, 3, 4].map((place, i) => ({ id: PEOPLE[i], place, score: [0, 1, 7, 12][i] })), headline: "Ana wins with nothing left" });
    expect(lastLine(t)).toBe("{p1} has no points left. That's the match.");
  });

  it("is won by the lowest if several get there in the same hand", () => {
    expect(ended(0, -2, 7, 12).table.results).toMatchObject({ headline: "Bo wins at 2 below zero", places: [{ id: "p2", place: 1 }, { id: "p1", place: 2 }, {}, {}] });
    expect(ended(-1, -1, 7, 12).table.results!.headline).toBe("Ana and Bo share the win at 1 below zero");
  });

  it("goes on with one point left", () => {
    const t = ended(1, 2, 7, 12);
    expect(t.over).toBe(false);
    expect(viewOf(t)).toMatchObject({ phase: "deal", handNo: 2 });
  });

  it("ends after the last hand anyway, and then the lowest wins", () => {
    const t = settle(position({ ...FOUR, handNo: 8 }));
    expect(viewOf(t)).toMatchObject({ handNo: 8, most: 8 });
    say(t, false, true, false, false);
    t.pass();
    expect(viewOf(t)).toMatchObject({ phase: "score", summary: { last: true } });
    t.pass();
    expect(t.table.results!.headline).toBe("Bo wins with 7 left");
    expect(lastLine(t)).toBe("That was the last hand. {p2} has the fewest points left.");
  });

  it("shows who would be home if it ended now", () => {
    const t = say(position({ ...FOUR, from: 1 }), true, false, true, false);
    expect(viewOf(t).players.p1.home).toBe(false);
    lay(t, "JH", "AH");
    expect(viewOf(t).players.p1.home).toBe(true);
    expect(viewOf(t).players.p3.home).toBe(false);
  });
});

/* ------------------------------------------------------------------ */
/* Whole matches                                                       */
/* ------------------------------------------------------------------ */

type Player = (view: View, me: PlayerId, rng: Rng, table: Table) => Move;
const computer: Player = (view, me, rng, table) => rules.bot(view, me, rng, table)!;
const anything: Player = (view, _, rng) => {
  const { swap, legal } = view.mine!;
  if (view.phase === "choose") return { type: "stay", in: rng() < 0.6 };
  return swap ? { type: "swap", card: pickOne([null, ...swap], rng) } : { type: "play", card: pickOne(legal!, rng) };
};

/** Plays a match without the hub, which is a good deal faster. `players` go round if there are fewer of them than seats. */
function match(people: number, seed: number, players: Player[], look?: (s: State) => void): State {
  const rng = seededRng(seed);
  const seats = Array.from({ length: people }, (_, i) => ({ id: `p${i + 1}`, name: `P${i + 1}`, avatar: i, bot: false, connected: true, gone: false }));
  const t: Table = { now: 0, rng, seats, options: fullOptions(meta, undefined), gameNo: seed, pocket: true, seen: {}, clock: null, markSeen: () => {}, timer: () => {} };
  let s = rules.start(t);
  for (let i = 0; i < 5000 && s.phase !== "over"; i++) {
    look?.(s);
    const [who] = rules.waiting(s);
    const next = who ? rules.move(s, who, players[(Number(who.slice(1)) - 1) % players.length](rules.view(s, who, t), who, rng, t), t) : rules.timeout(s, t);
    if (isRefusal(next)) throw new Error(next.refused);
    s = next;
  }
  expect(s.phase).toBe("over");
  return s;
}

describe("whole matches", () => {
  it("never lose or double a card, over thousands of random hands", () => {
    for (let people = 2; people <= 8; people++) {
      const whole = new Set(packFor(people));
      let hands = 0;
      for (let seed = 1; hands < 1200; seed++) {
        const s = match(people, seed, [anything], (x) => {
          if (!isWhole(everyCard(x), whole)) throw new Error(`cards are missing at ${rules.step(x)}`);
        });
        hands += s.sheet.length;
        for (const hand of s.sheet) {
          const tricks = Object.values(hand.taken).reduce((a, b) => a + b, 0);
          if (tricks !== (hand.in.length === 1 ? 0 : 5)) throw new Error("not five tricks");
          // Five off for the tricks between them, and five on for everybody who is bucked: at least three of eight.
          const bucked = hand.in.filter((id) => !hand.taken[id]).length;
          const sum = Object.values(hand.change).reduce((a, b) => a + b, 0);
          if (sum !== (hand.in.length === 1 ? -3 : 5 * bucked - 5) || bucked < hand.in.length - 5) throw new Error("the points don't add up");
          if (hand.dirty !== (hand.trumps === "C") || (hand.dirty && hand.in.length !== people)) throw new Error("somebody dropped out of dirty clubs");
        }
      }
    }
  });

  it("show nobody a card they shouldn't know", () => {
    for (let people = 2; people <= 8; people += 3) {
      for (let seed = 1; seed <= 4; seed++) {
        const seats = { seats: [] } as unknown as Table;
        match(people, seed, [anything], (s) => {
          const known = new Set([s.upcard, ...[...s.trick, ...s.tricks.flatMap((x) => x.plays)].map((p) => p.card), ...Object.values(rules.view(s, null, seats).bowers)]);
          for (const me of [null, ...s.order]) {
            const own = me ? [...s.hands[me], ...(me === s.dealer && s.buried ? [s.buried] : [])] : [];
            const text = JSON.stringify(rules.view(s, me, seats));
            for (const card of packFor(people)) if (!known.has(card) && !own.includes(card) && text.includes(`"${card}"`)) throw new Error(`${me ?? "everybody"} can see the ${card} at ${rules.step(s)}`);
          }
        });
      }
    }
  });
});

describe("the computer player", () => {
  it("beats somebody who plays at random, clearly", () => {
    for (const [people, games] of [[2, 30], [4, 30], [6, 40]]) {
      let won = 0;
      for (let seed = 1; seed <= games; seed++) {
        const scores = rules.scores!(match(people, seed, [computer, anything]));
        if (Math.min(...Object.values(scores)) === Math.min(...Object.keys(scores).filter((id) => Number(id.slice(1)) % 2).map((id) => scores[id]))) won++;
      }
      expect(won / games, `${people} players`).toBeGreaterThan(0.75);
    }
  });

  it("knows that only the lowest wins the last hand, and takes a chance when it is behind", () => {
    // One small trump and an ace: a hand to drop, but not when somebody is a point ahead and nobody deals again.
    const hands = [["9H", "AS", "QC", "9D", "TD"], ["TH", "TS", "9C", "TC", "JC"], ["JH", "QS", "KC", "KD", "QD"], ["QH", "KS", "AC", "AD", "JS"]];
    const change = { p1: -1, p2: -2, p3: 0, p4: 0 };
    const stays = (handNo: number) => {
      const t = position({ upcard: "KH", hands, handNo, sheet: [{ ...record([1, 2, 1, 1]), change }] });
      return Array.from({ length: 20 }, (_, seed) => rules.bot(viewOf(t, "p1"), "p1", seededRng(seed), t.info()) as { in: boolean }).filter((x) => x.in).length;
    };
    expect(stays(2)).toBeLessThan(4);
    expect(stays(8)).toBeGreaterThan(16);
  });

  it("stays in when it should: seldom bucked, but no coward", () => {
    let stayed = 0;
    let bucked = 0;
    let asked = 0;
    for (let seed = 1; seed <= 30; seed++) {
      for (const hand of match(4, seed, [computer]).sheet) {
        if (hand.dirty || hand.in.length === 1) continue;
        asked += 4;
        stayed += hand.in.length;
        bucked += hand.in.filter((id) => !hand.taken[id]).length;
      }
    }
    expect(stayed / asked).toBeGreaterThan(0.5);
    expect(stayed / asked).toBeLessThan(0.8);
    expect(bucked / stayed).toBeLessThan(0.22);
  });

  it("stays in with the best trumps and drops a hopeless hand, whatever it imagines", () => {
    for (let seed = 1; seed <= 15; seed++) {
      const t = position({ ...FOUR, hands: [["JH", "JD", "AH", "9C", "9D"], ["9S", "TS", "QC", "TC", "TD"], ["9H", "QS", "KC", "KD", "QD"], ["KH", "KS", "AC", "AD", "JS"]] });
      const ask = (id: string) => rules.bot(viewOf(t, id), id, seededRng(seed), t.info());
      expect(ask("p1")).toEqual({ type: "stay", in: true });
      expect(ask("p2")).toEqual({ type: "stay", in: false });
    }
  });

  it("takes a good trump for its worst card, and leaves a card it can't use", () => {
    const t = say(position(FOUR), true, true, false, true);
    const swap = rules.bot(viewOf(t, "p4"), "p4", seededRng(4), t.info()) as { card: Card | null };
    expect(["TS", "9S", "JS"]).toContain(swap.card);
    const best = say(position({ upcard: "9H", hands: [["AS", "KS", "QS", "TS", "9S"], ["AC", "KC", "QC", "TC", "9C"], ["AD", "KD", "QD", "TD", "9D"], ["JH", "JD", "AH", "KH", "QH"]] }), true, false, false, true);
    expect(rules.bot(viewOf(best, "p4"), "p4", seededRng(4), best.info())).toEqual({ type: "swap", card: null });
  });

  it("does nothing when nothing is asked of it", () => {
    const t = position(FOUR);
    t.move("p1", { type: "stay", in: true });
    expect(rules.bot(viewOf(t, "p1"), "p1", t.rng, t.info())).toBeNull();
    const playing = say(position(FOUR), true, true, false, false);
    expect(rules.bot(viewOf(playing, "p2"), "p2", playing.rng, playing.info())).toBeNull();
    expect(rules.bot(viewOf(playing), "p1", playing.rng, playing.info())).toBeNull();
  });
});
