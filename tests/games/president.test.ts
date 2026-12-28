/** President: the rules one by one, the swaps and the scoring by hand, and whole games with every card counted. */

import { describe, expect, it, vi } from "vitest";
import { pack, shuffled, without, type Card } from "@/cards/cards";
import { FIRST_CARD, FORCED_SECONDS, OUT_SECONDS, PASS_ON_SECONDS, PASS_SECONDS, pointsFor, SWEEP_SECONDS, titleFor, type HandRecord } from "@/games/president/engine";
import meta from "@/games/president/meta";
import rules, { type Move, type State, type View } from "@/games/president/rules";
import { groupsOf, ORDER, setName, valueOf, whatBeats } from "@/games/president/sets";
import { pickOne, seededRng, type Rng } from "@/game/rng";
import type { Options, PlayerId } from "@/hub/contract";
import { metaFor } from "@/hub/facts";
import { TestTable, type AnyRules } from "../hub/harness";

// Whole games take a while on a busy machine.
vi.setConfig({ testTimeout: 60_000 });

/* ------------------------------------------------------------------ */
/* Setting up                                                          */
/* ------------------------------------------------------------------ */

const stateOf = (t: TestTable): State => t.table.state as State;
const viewOf = (t: TestTable, me: PlayerId | null): View => t.view(me).view as View;
const mineOf = (t: TestTable, me: PlayerId) => viewOf(t, me).mine!;
const newest = (t: TestTable): string => stateOf(t).news.at(-1)!.text;
const lines = (t: TestTable): string[] => stateOf(t).news.map((x) => x.text);
const waiting = (t: TestTable): PlayerId[] => rules.waiting(stateOf(t));
const cards = (text: string): Card[] => (text ? text.split(" ") : []);

const sit = (people: number, opts: { seed?: number; options?: Options; gameNo?: number } = {}): TestTable =>
  new TestTable(meta, rules as AnyRules, { people, bots: 0, ...opts });

const lay = (text: string): Move => ({ type: "play", cards: cards(text) });
const give = (text: string): Move => ({ type: "give", cards: cards(text) });
const PASS: Move = { type: "pass" };

/** A table with exactly these hands, in the middle of the first hand. It is p1's turn. Every other card is swept away already. */
function position(hands: string[], opts: { pile?: [PlayerId, string][]; change?: Partial<State>; options?: Options } = {}): TestTable {
  const t = sit(hands.length, { options: opts.options });
  const s = stateOf(t);
  s.order.forEach((id, i) => (s.hands[id] = cards(hands[i])));
  s.pile = (opts.pile ?? []).map(([seat, text]) => ({ seat, cards: cards(text) }));
  s.gone = without(pack(), [...Object.values(s.hands).flat(), ...s.pile.flatMap((x) => x.cards)]);
  Object.assign(s, { phase: "play", turn: "p1", ...opts.change });
  t.table.clock = null;
  return t;
}

/** What the score sheet says about a hand that ended in this order. */
function record(ranking: PlayerId[]): HandRecord {
  return { ranking, left: 1, points: Object.fromEntries(ranking.map((id, i) => [id, ranking.length - 1 - i])) };
}

/** The second hand has just been dealt, after a first one that ended like this. The best cards have gone up. */
function swapping(hands: string[], ranking: PlayerId[], options?: Options): TestTable {
  const t = position(hands, { change: { phase: "deal", handNo: 2, sheet: [record(ranking)], dealer: ranking.at(-1)! }, options });
  t.skip();
  return t;
}

/** Sends a move that has to be refused, and returns what the player is told. */
function refused(t: TestTable, me: PlayerId, move: Move): string {
  const before = JSON.stringify(t.table.state);
  const res = t.move(me, move, { quiet: true });
  expect(res.ok, `${JSON.stringify(move)} should be refused`).toBe(false);
  expect(JSON.stringify(t.table.state)).toBe(before);
  return res.ok ? "" : res.message;
}

/** Lets pauses and turns that play themselves go by, until somebody has to decide something. */
function settle(t: TestTable): void {
  while (!t.over && !waiting(t).length) t.pass();
}

/** Lets the clock run out. The hub also looks in every now and then to see who has dozed off, and that changes nothing. */
function runOut(t: TestTable): void {
  const { step } = t;
  while (t.step === step && t.table.clock) t.pass();
}

/** Every card in the game, sorted, wherever it is. */
const allCards = (s: State): string => [...Object.values(s.hands).flat(), ...s.pile.flatMap((x) => x.cards), ...s.gone].sort().join(" ");
const PACK = pack().sort().join(" ");

/* ------------------------------------------------------------------ */
/* The pack                                                            */
/* ------------------------------------------------------------------ */

describe("the ranks", () => {
  it("go from three up to two", () => {
    expect(ORDER.join("")).toBe("3456789TJQKA2");
    expect(valueOf("3H")).toBe(3);
    expect(valueOf("AS")).toBe(14);
    expect(valueOf("2C")).toBe(15);
  });

  it("have plain names", () => {
    expect(setName("8", 1)).toBe("an eight");
    expect(setName("6", 2)).toBe("a pair of sixes");
    expect(setName("K", 4)).toBe("four kings");
    expect(whatBeats(["9H"])).toBe("a ten or higher");
    expect(whatBeats(["9H", "9S"])).toBe("two tens or higher");
    expect(whatBeats(["KH", "KS"])).toBe("two aces or two twos");
    expect(whatBeats(["AH"])).toBe("a two");
  });
});

describe("dealing", () => {
  it.each([
    [3, [18, 17, 17]],
    [4, [13, 13, 13, 13]],
    [5, [11, 11, 10, 10, 10]],
    [6, [9, 9, 9, 9, 8, 8]],
    [7, [8, 8, 8, 7, 7, 7, 7]],
    [8, [7, 7, 7, 7, 6, 6, 6, 6]],
  ])("gives %i players the whole of one pack", (people, sizes) => {
    const s = stateOf(sit(people));
    expect(allCards(s)).toBe(PACK);
    // The first card goes to the dealer's left, and p1 deals the first game of the night.
    const round = [...s.order.slice(1), s.order[0]];
    expect(round.map((id) => s.hands[id].length)).toEqual(sizes);
  });

  it("starts with a different dealer every game", () => {
    expect([1, 2, 3, 4, 5].map((gameNo) => stateOf(sit(4, { gameNo })).dealer)).toEqual(["p1", "p2", "p3", "p4", "p1"]);
  });

  it("lets whoever holds the three of clubs lead the first hand, with any card", () => {
    for (let seed = 1; seed <= 20; seed++) {
      const t = sit(5, { seed });
      const holder = stateOf(t).order.find((id) => stateOf(t).hands[id].includes(FIRST_CARD))!;
      t.pass();
      expect(waiting(t)).toEqual([holder]);
      expect(newest(t)).toBe(`{${holder}} has the three of clubs, and leads.`);
      const other = stateOf(t).hands[holder].find((c) => c !== FIRST_CARD && valueOf(c) < 15)!;
      t.move(holder, lay(other));
      expect(stateOf(t).pile).toEqual([{ seat: holder, cards: [other] }]);
    }
  });

  it("shows a hand from low to high", () => {
    const t = position(["2H 3S KD 3H AS TC", "4S", "4H"]);
    expect(mineOf(t, "p1").hand).toEqual(cards("3S 3H TC KD AS 2H"));
  });
});

/* ------------------------------------------------------------------ */
/* Leading and following                                               */
/* ------------------------------------------------------------------ */

describe("leading", () => {
  const start = () => position(["5H 5S 5D 5C 9H QS", "6H 7H 8H", "6S 7S 8S"]);

  it.each(["9H", "5H 5S", "5H 5S 5C", "5H 5S 5D 5C"])("may be done with %s", (text) => {
    const t = start();
    t.move("p1", lay(text));
    expect(viewOf(t, null).top!.cards).toEqual(cards(text));
    expect(stateOf(t).turn).toBe("p2");
  });

  it("offers every number of every rank, and dims nothing", () => {
    const mine = mineOf(start(), "p1");
    expect(mine.choices.map((c) => [c.rank, c.plays.map((p) => p.count)])).toEqual([
      ["5", [1, 2, 3, 4]],
      ["9", [1]],
      ["Q", [1]],
    ]);
    expect(mine.choices[0].plays.map((p) => p.label)).toEqual(["Play a five", "Play two fives", "Play three fives", "Play four fives"]);
    expect(mine.legal).toEqual(mine.hand);
    expect(mine.blocked).toEqual({});
    expect(mine.mayPass).toBe(false);
  });

  it("is refused with different ranks, with somebody else's cards, and out of turn", () => {
    const t = start();
    expect(refused(t, "p1", lay("5H 9H"))).toBe("Cards you play together have to be the same rank, like two queens.");
    expect(refused(t, "p1", lay("6H"))).toBe("You don't have those cards. Pick from your own hand.");
    expect(refused(t, "p1", lay("5H 5H"))).toBe("You don't have those cards. Pick from your own hand.");
    expect(refused(t, "p2", lay("6H"))).toBe("It isn't your turn yet.");
    expect(refused(t, "p2", PASS)).toBe("It isn't your turn yet.");
    expect(refused(t, "p1", give("5H"))).toBe("There is nothing to swap right now.");
  });

  it("can't be passed up", () => {
    expect(refused(start(), "p1", PASS)).toBe("You lead, so you can't pass. Play anything you like.");
  });
});

describe("following", () => {
  const onPair = () => position(["4H 9H 9S TD JH JS JD KS", "8H 8S 3H", "3S 4S 5S"], { pile: [["p3", "9D 9C"]] });
  const onSingle = () => position(["8H 9H TS 2D", "3H 4S", "3S 5S"], { pile: [["p3", "9D"]] });

  it("takes the same number of a higher rank, whatever the suit", () => {
    for (const text of ["JH JS", "JD JS"]) {
      const t = onPair();
      t.move("p1", lay(text));
      expect(viewOf(t, null).top).toMatchObject({ seat: "p1", cards: cards(text), name: "a pair of jacks", needs: "two queens or higher" });
    }
  });

  it("is refused with the wrong number, the same rank or a lower one", () => {
    const pair = onPair();
    expect(refused(pair, "p1", lay("KS"))).toBe("To beat a pair of nines, play two cards of the same rank.");
    expect(refused(pair, "p1", lay("JH JS JD"))).toBe("To beat a pair of nines, play two cards of the same rank.");
    expect(refused(pair, "p1", lay("9H 9S"))).toBe("The same isn't enough. You need two tens or higher.");
    const single = onSingle();
    expect(refused(single, "p1", lay("8H"))).toBe("Too low. You need a ten or higher.");
    expect(refused(single, "p1", lay("9H"))).toBe("The same isn't enough. You need a ten or higher.");
  });

  it("asks for just one card on a single one", () => {
    const t = position(["TS TH", "3H 4S", "3S 5S"], { pile: [["p3", "9D"]] });
    expect(refused(t, "p1", lay("TS TH"))).toBe("To beat a nine, play just one card.");
  });

  it("tells the phone what fits, and why the rest is dimmed", () => {
    const mine = mineOf(onPair(), "p1");
    expect(mine.legal).toEqual(cards("JS JH JD"));
    expect(mine.choices).toEqual([{ rank: "J", cards: cards("JS JH JD"), plays: [{ count: 2, label: "Play two jacks" }] }]);
    expect(mine.blocked).toEqual({
      "4H": "Too low. You need two tens or higher.",
      "9S": "The same isn't enough. You need two tens or higher.",
      "9H": "The same isn't enough. You need two tens or higher.",
      TD: "You need two of a kind for this pile, and you only have a ten.",
      KS: "You need two of a kind for this pile, and you only have a king.",
    });
    expect(mine.mayPass).toBe(true);
  });

  it("offers nothing to those whose turn it isn't", () => {
    expect(mineOf(onPair(), "p2")).toMatchObject({ legal: null, blocked: {}, choices: [], mayPass: false, auto: null });
  });

  it("accepts exactly the plays that the phone offers", () => {
    for (let seed = 1; seed <= 12; seed++) {
      const t = sit(4, { seed, options: { hands: 2 } });
      for (let i = 0; i < 40 && !t.over; i++) {
        settle(t);
        const [me] = waiting(t);
        if (!me || stateOf(t).phase !== "play") {
          t.answer();
          continue;
        }
        const { hand, choices } = mineOf(t, me);
        const saved = structuredClone(t.table);
        for (const g of groupsOf(hand)) {
          for (let count = 1; count <= g.cards.length; count++) {
            t.table = structuredClone(saved);
            const offered = choices.some((c) => c.rank === g.rank && c.plays.some((p) => p.count === count));
            expect(t.move(me, { type: "play", cards: g.cards.slice(0, count) }, { quiet: true }).ok).toBe(offered);
          }
        }
        t.table = structuredClone(saved);
        t.answer();
      }
    }
  });
});

/* ------------------------------------------------------------------ */
/* Passing and sweeping                                                */
/* ------------------------------------------------------------------ */

describe("passing", () => {
  it("is only for now: whoever passed may come back in", () => {
    const t = position(["5H 9H KH", "6S JS 3S", "7D QD 3D"]);
    t.move("p1", lay("5H"));
    t.move("p2", PASS);
    expect(viewOf(t, null).players.p2.passed).toBe(true);
    t.move("p3", lay("7D"));
    expect(viewOf(t, null).players.p2.passed).toBe(false);
    t.move("p1", lay("9H"));
    t.move("p2", lay("JS"));
    expect(stateOf(t).pile.map((x) => x.seat)).toEqual(["p1", "p3", "p1", "p2"]);
  });

  it("sweeps the pile when it comes back round, and the last to play leads", () => {
    const t = position(["5H 9H KH", "6S JS 3S", "7D QD 3D"]);
    t.move("p1", lay("5H"));
    t.move("p2", lay("JS"));
    t.move("p3", PASS);
    t.move("p1", PASS);
    expect(newest(t)).toBe("Nobody beats that. {p2} leads.");
    expect(viewOf(t, null)).toMatchObject({ phase: "sweep", sweeping: true, turn: null, leads: "p2" });
    expect(viewOf(t, "p2").prompt).toBe("The pile is yours. You lead the next one.");
    expect(waiting(t)).toEqual([]);
    expect(t.table.clock!.total).toBe(SWEEP_SECONDS * 1000);
    t.pass();
    expect(viewOf(t, null)).toMatchObject({ phase: "play", pile: [], top: null, turn: "p2", sweeping: false });
    expect(stateOf(t).gone).toEqual(expect.arrayContaining(["5H", "JS"]));
    expect(stateOf(t).passed).toEqual([]);
  });

  it("happens by itself when nothing beats the pile, and looks like any other pass", () => {
    const t = position(["KH 5H", "3S 4S 6S", "2D 3D 4D", "3C 4C 5C"]);
    t.move("p1", lay("KH"));
    expect(mineOf(t, "p2")).toMatchObject({ auto: "pass", legal: [], choices: [], mayPass: true });
    expect(viewOf(t, "p2").prompt).toBe("Nothing you hold beats a king. You pass.");
    expect(waiting(t)).toEqual([]);
    expect(t.table.clock!.total).toBe(PASS_SECONDS * 1000);
    t.pass();
    const forced = newest(t);
    // p3 holds a two and passes all the same.
    expect(waiting(t)).toEqual(["p3"]);
    t.move("p3", PASS);
    expect(forced).toBe("{p2} passes.");
    expect(newest(t)).toBe("{p3} passes.");
    expect(stateOf(t).passed).toEqual(["p2", "p3"]);
  });

  it("leaves the reason on the phone until somebody plays, because a pass by itself is over in a second", () => {
    const t = position(["KH 5H", "3S 4S 6S", "2D 3D 4D", "2C 4C 5C"]);
    t.move("p1", lay("KH"));
    t.pass();
    expect(viewOf(t, "p2").prompt).toBe("Nothing you hold beats a king, so you passed. {p3} is next.");
    t.move("p3", PASS);
    expect(viewOf(t, "p3").prompt).toBe("You passed. {p4} is next.");
    expect(viewOf(t, null).prompt).toBe("{p4} is next, to beat a king.");
    t.move("p4", lay("2C"));
    expect(viewOf(t, "p2").prompt).toBe("{p4} leads the next pile.");
  });

  it("doesn't tell the others in the view that somebody has no choice", () => {
    const can = position(["KH 5H", "3S 4S AS", "2D 3D 4D"]);
    const cannot = position(["KH 5H", "3S 4S QS", "2D 3D 4D"]);
    for (const t of [can, cannot]) {
      stateOf(t).gone = [];
      t.move("p1", lay("KH"));
    }
    expect(mineOf(can, "p2").auto).toBeNull();
    expect(mineOf(cannot, "p2").auto).toBe("pass");
    for (const me of [null, "p1", "p3"]) expect(viewOf(cannot, me)).toEqual(viewOf(can, me));
  });

  it("goes quickly when a whole table has to", () => {
    const t = position(["AH 5H", "3S 4S", "3D 4D", "3C 4C", "6S 7S", "6D 7D", "6C 7C", "8S 9S"]);
    t.move("p1", lay("AH"));
    const from = t.now;
    while (stateOf(t).phase === "play") t.pass();
    expect(stateOf(t).phase).toBe("sweep");
    expect((t.now - from) / 1000).toBeCloseTo(PASS_SECONDS + 6 * PASS_ON_SECONDS, 1);
    expect(t.now - from).toBeLessThan(5000);
  });
});

describe("twos", () => {
  it("sweep the pile at once, without asking anybody", () => {
    const t = position(["2H 9H KH", "2S JS 3S", "7D QD 3D"], { pile: [["p3", "4C"]] });
    t.move("p1", lay("2H"));
    expect(newest(t)).toBe("{p1} plays a two, and that sweeps the pile.");
    expect(viewOf(t, null)).toMatchObject({ phase: "sweep", leads: "p1" });
    expect(viewOf(t, null).top).toMatchObject({ name: "a two", needs: null });
    t.pass();
    expect(waiting(t)).toEqual(["p1"]);
    expect(stateOf(t).pile).toEqual([]);
  });

  it("only beat a pair as a pair", () => {
    const t = position(["2H 2D 9H", "2S JS 3S", "7D QD 3D"], { pile: [["p3", "AC AD"]] });
    expect(refused(t, "p1", lay("2H"))).toBe("To beat a pair of aces, play two cards of the same rank.");
    t.move("p1", lay("2H 2D"));
    expect(stateOf(t).phase).toBe("sweep");
  });

  it("may be led, and then sweep themselves away", () => {
    const t = position(["2H 9H KH", "2S JS 3S", "7D QD 3D"]);
    t.move("p1", lay("2H"));
    t.pass();
    expect(waiting(t)).toEqual(["p1"]);
  });
});

/* ------------------------------------------------------------------ */
/* Going out                                                           */
/* ------------------------------------------------------------------ */

describe("going out", () => {
  it("earns a title, and a moment to enjoy it", () => {
    const t = position(["9H", "TS JS 3S", "TD QD 3D", "TC 4C 5C"], { pile: [["p4", "8C"]] });
    t.move("p1", lay("9H"));
    expect(lines(t).slice(-2)).toEqual(["{p1} plays the last of their cards: a nine.", "{p1} is out first, and becomes President."]);
    expect(viewOf(t, null)).toMatchObject({ phase: "out", moment: { id: "p1", out: 1, title: "President" }, turn: null, sweeping: false });
    expect(viewOf(t, null).players.p1).toMatchObject({ cards: 0, out: 1, title: "President" });
    expect(viewOf(t, "p1").prompt).toBe("You are out: President.");
    expect(t.table.clock!.total).toBe(OUT_SECONDS * 1000);
    // Nobody can say who leads next, because the nine may still be beaten.
    expect(viewOf(t, null).leads).toBeNull();
    expect(refused(t, "p2", PASS)).toBe("One moment. Somebody has just gone out.");
    t.pass();
    // The cards still have to be beaten.
    expect(waiting(t)).toEqual(["p2"]);
    expect(viewOf(t, "p2").prompt).toBe("Beat a nine, or pass.");
    expect(refused(t, "p1", PASS)).toBe("You are out already. Sit back and watch.");
  });

  it("means being skipped from then on", () => {
    const t = position(["9H 3H 4H", "", "TD QD 3D", "TC KC 5C"], { change: { out: ["p2"] } });
    t.move("p1", lay("9H"));
    expect(waiting(t)).toEqual(["p3"]);
    t.move("p3", lay("TD"));
    t.move("p4", lay("KC"));
    settle(t);
    // p1 and p3 can't beat a king, and nobody asked p2.
    expect(waiting(t)).toEqual(["p4"]);
    expect(lines(t)).not.toContain("{p2} passes.");
  });

  it("hands the lead to the next player still in when nobody beats the last card", () => {
    const t = position(["3H 4H 5H", "KS", "", "6D 7D 8D"], { pile: [["p1", "QH"]], change: { turn: "p2", out: ["p3"] } });
    t.move("p2", lay("KS"));
    while (stateOf(t).phase !== "sweep") t.pass();
    // The pile was never theirs, and the phone doesn't say so.
    expect(viewOf(t, "p4").prompt).toBe("{p2} is out, so you lead the next pile.");
    expect(viewOf(t, "p1").prompt).toBe("{p4} leads the next pile.");
    settle(t);
    expect(lines(t)).toContain("Nobody beats that. {p2} is out, so {p4} leads.");
    expect(waiting(t)).toEqual(["p4"]);
    expect(stateOf(t).pile).toEqual([]);
  });

  it("with a two hands the lead on at once", () => {
    const t = position(["2H", "AS KS 3S", "TD QD 3D"], { pile: [["p3", "9C"]] });
    t.move("p1", lay("2H"));
    expect(viewOf(t, null)).toMatchObject({ phase: "out", sweeping: true, leads: "p2" });
    expect(viewOf(t, null).prompt).toBe("{p1} is out: President. {p2} leads next.");
    expect(viewOf(t, "p1").prompt).toBe("You are out: President. {p2} leads next.");
    expect(viewOf(t, "p2").prompt).toBe("{p1} is out: President. You lead next.");
    t.pass();
    expect(newest(t)).toBe("Twos sweep the pile. {p1} is out, so {p2} leads.");
    expect(viewOf(t, null)).toMatchObject({ phase: "play", turn: "p2", top: null });
    expect(lines(t)).not.toContain("{p2} passes.");
  });

  it("happens by itself when the last card has to be led", () => {
    const t = position(["KH 5H", "3S 4S", "3D 4D"]);
    t.move("p1", lay("KH"));
    settle(t);
    // Both others passed, p1 led the five by itself and was out, and p2 has nothing left to do either: 4 on a 5.
    expect(lines(t)).toContain("{p1} plays the last of their cards: a five.");
    expect(stateOf(t).out).toEqual(["p1"]);
  });

  it("says that the last card plays itself", () => {
    const t = position(["KH 5H", "3S 4S", "3D 4D"]);
    t.move("p1", lay("KH"));
    while (viewOf(t, "p1").mine!.auto !== "lead") t.pass();
    expect(viewOf(t, "p1").prompt).toBe("Your last card plays itself.");
    expect(t.table.clock!.total).toBe(FORCED_SECONDS * 1000);
    expect(waiting(t)).toEqual([]);
  });

  it("ends the hand when only one player has cards left", () => {
    const t = position(["", "KS", "3D 4D 9D"], { pile: [["p3", "QC"]], change: { turn: "p2", out: ["p1"] } });
    t.move("p2", lay("KS"));
    expect(viewOf(t, null)).toMatchObject({ phase: "out", sweeping: true });
    t.pass();
    const s = stateOf(t);
    expect(s.phase).toBe("score");
    expect(newest(t)).toBe("{p3} is left with 3 cards and the broom.");
    expect(s.sheet).toEqual([{ ranking: ["p1", "p2", "p3"], left: 3, points: { p1: 2, p2: 1, p3: 0 } }]);
    expect(allCards(s)).toBe(PACK);
  });

  it.each([
    [["p3", "p1", "p2"], "{p3} is left with one card, and goes from President to Sweeper."],
    [["p1", "p2", "p3"], "{p3} is left with one card, and keeps the broom."],
    [["p1", "p3", "p2"], "{p3} is left with one card and the broom."],
  ])("last tells the story of the title after %s", (before, line) => {
    const change: Partial<State> = { turn: "p2", out: ["p1"], handNo: 2, sheet: [record(before)] };
    const t = position(["", "KS", "3D"], { pile: [["p3", "QC"]], change });
    t.move("p2", lay("KS"));
    t.pass();
    expect(newest(t)).toBe(line);
  });
});

/* ------------------------------------------------------------------ */
/* Titles and points                                                   */
/* ------------------------------------------------------------------ */

describe("titles", () => {
  it.each([
    [3, ["President", "Citizen", "Sweeper"]],
    [4, ["President", "Vice President", "Vice Sweeper", "Sweeper"]],
    [5, ["President", "Vice President", "Citizen", "Vice Sweeper", "Sweeper"]],
    [8, ["President", "Vice President", "Citizen", "Citizen", "Citizen", "Citizen", "Vice Sweeper", "Sweeper"]],
  ])("for %i players", (players, titles) => {
    expect(titles.map((_, i) => titleFor(i + 1, players))).toEqual(titles);
  });

  it("are carried into the next hand until a new one is earned", () => {
    const change: Partial<State> = { handNo: 2, sheet: [record(["p4", "p3", "p2", "p1"])] };
    const t = position(["9H", "TS JS 3S", "TD QD 3D", "TC 4C 5C"], { pile: [["p4", "8C"]], change });
    expect(viewOf(t, null).players.p1).toMatchObject({ title: "Sweeper", out: null });
    t.move("p1", lay("9H"));
    expect(newest(t)).toBe("{p1} is out first, and goes from Sweeper to President.");
    expect(viewOf(t, null).players.p1).toMatchObject({ title: "President", out: 1 });
    expect(viewOf(t, null).players.p4).toMatchObject({ title: "President", out: null });
  });
});

describe("points", () => {
  it("are one for every player you beat", () => {
    expect([1, 2, 3, 4].map((place) => pointsFor(place, 4))).toEqual([3, 2, 1, 0]);
    expect([1, 5, 8].map((place) => pointsFor(place, 8))).toEqual([7, 3, 0]);
  });

  /** The last card of the last hand, with these hands before it. p1 is about to finish third, which leaves p2 last. */
  function lastTrick(before: PlayerId[][]): TestTable {
    const change: Partial<State> = { out: ["p3", "p4"], handNo: before.length + 1, length: before.length + 1, sheet: before.map(record) };
    const t = position(["KH", "3S 4S", "", ""], { pile: [["p2", "QS"]], change });
    t.move("p1", lay("KH"));
    t.pass();
    return t;
  }

  it("add up over the match", () => {
    // Hand 1: p1 3, p2 2, p3 1, p4 0. Hand 2: p2 3, p1 2, p4 1, p3 0. This one: p3 3, p4 2, p1 1, p2 0.
    const t = lastTrick([
      ["p1", "p2", "p3", "p4"],
      ["p2", "p1", "p4", "p3"],
    ]);
    const { summary } = viewOf(t, null);
    expect(summary!.line).toBe("{p3} is President. {p2} gets the broom.");
    expect(summary!.left).toBe(2);
    expect(summary!.next).toBeNull();
    // The TV hears about everybody, a phone about its owner.
    expect(viewOf(t, null).prompt).toBe(summary!.line);
    expect(viewOf(t, "p3").prompt).toBe("You are President. That is 3 points.");
    expect(viewOf(t, "p1").prompt).toBe("You are Vice Sweeper. That is one point.");
    expect(viewOf(t, "p2").prompt).toBe("You are Sweeper. No points this time.");
    expect(summary!.rows).toEqual([
      { id: "p1", out: 3, title: "Vice Sweeper", before: "Vice President", points: 1, total: 6, place: 1 },
      { id: "p2", out: 4, title: "Sweeper", before: "President", points: 0, total: 5, place: 2 },
      { id: "p3", out: 1, title: "President", before: "Sweeper", points: 3, total: 4, place: 3 },
      { id: "p4", out: 2, title: "Vice President", before: "Vice Sweeper", points: 2, total: 3, place: 4 },
    ]);
    expect(rules.scores!(stateOf(t))).toEqual({ p1: 6, p2: 5, p3: 4, p4: 3 });
    t.pass();
    expect(t.table.results).toEqual({
      places: [
        { id: "p1", score: 6, place: 1 },
        { id: "p2", score: 5, place: 2 },
        { id: "p3", score: 4, place: 3 },
        { id: "p4", score: 3, place: 4 },
      ],
      headline: "Ana wins with 6 points",
    });
  });

  it("share a place when they are equal", () => {
    // Hand 1: p2 3, p1 2, p4 1, p3 0. This one: p3 3, p4 2, p1 1, p2 0. All on three.
    const t = lastTrick([["p2", "p1", "p4", "p3"]]);
    t.pass();
    expect(t.table.results!.places.map((p) => [p.place, p.score])).toEqual([
      [1, 3],
      [1, 3],
      [1, 3],
      [1, 3],
    ]);
    expect(t.table.results!.headline).toBe("Ana, Bo, Cy and Dee share the win with 3 points");
  });

  it.each([2, 4, 7])("a match of %i hands is that long", (hands) => {
    const t = sit(4, { options: { hands } }).play();
    expect(stateOf(t).sheet).toHaveLength(hands);
  });
});

/* ------------------------------------------------------------------ */
/* Swapping                                                            */
/* ------------------------------------------------------------------ */

describe("swapping", () => {
  const HANDS = ["3H 4H 9H KH", "3D 5D 9D KD", "6S 7S TS AS", "4C 8C 2C AC"];
  const start = (options?: Options) => swapping(HANDS, ["p1", "p2", "p3", "p4"], options);

  it("sends the best cards up by themselves", () => {
    const t = start();
    const s = stateOf(t);
    expect(s.phase).toBe("swap");
    expect(groupsOf(s.hands.p1).map((g) => g.rank).join("")).toBe("349KA2");
    expect([...s.hands.p2].sort()).toEqual(cards("3D 5D 9D AS KD"));
    expect(s.hands.p3).toEqual(cards("6S 7S TS"));
    expect(s.hands.p4).toEqual(cards("4C 8C"));
    expect(lines(t).slice(-2)).toEqual(["{p4} hands their two best cards to {p1}.", "{p3} hands their best card to {p2}."]);
    expect(allCards(s)).toBe(PACK);
  });

  it("waits for both who choose, and takes any cards back", () => {
    const t = start();
    expect(waiting(t)).toEqual(["p1", "p2"]);
    const step = t.step;
    // Not the worst ones, and one that has only just arrived: any will do.
    t.move("p1", give("AC 9H"));
    expect(t.step).toBe(step);
    expect(waiting(t)).toEqual(["p2"]);
    expect(viewOf(t, "p1").prompt).toBe("{p2} is choosing what to give back.");
    t.move("p2", give("3D"));

    const s = stateOf(t);
    expect(s.phase).toBe("swapped");
    expect(s.hands).toEqual({ p1: cards("3H 4H KH 2C"), p2: cards("5D 9D KD AS"), p3: cards("6S 7S TS 3D"), p4: cards("4C 8C AC 9H") });
    expect(allCards(s)).toBe(PACK);
    expect(newest(t)).toBe("The swaps are done. {p4} leads.");
    expect(viewOf(t, null).leads).toBe("p4");
    t.pass();
    expect(waiting(t)).toEqual(["p4"]);
  });

  it("tells each of the two what went and came, and nobody else", () => {
    const t = start();
    expect(mineOf(t, "p1").swap).toEqual({ with: "p4", count: 2, choosing: true, gave: [], got: cards("AC 2C") });
    expect(mineOf(t, "p4").swap).toEqual({ with: "p1", count: 2, choosing: false, gave: cards("AC 2C"), got: [] });
    expect(mineOf(t, "p1").legal).toEqual(mineOf(t, "p1").hand);
    expect(viewOf(t, "p1").prompt).toBe("Choose two cards to give back to {p4}.");
    expect(viewOf(t, "p2").prompt).toBe("Choose one card to give back to {p3}.");
    expect(viewOf(t, "p4").prompt).toBe("Your two best cards went to {p1}. You get two back.");
    expect(viewOf(t, null).prompt).toBe("{p1} and {p2} are choosing what to give back.");
    expect(viewOf(t, null).swaps).toEqual([
      { from: "p4", to: "p1", count: 2, done: false },
      { from: "p3", to: "p2", count: 1, done: false },
    ]);

    t.move("p1", give("3H 4H"));
    // The Sweeper doesn't see them before everybody has chosen.
    expect(mineOf(t, "p4").swap!.got).toEqual([]);
    expect(viewOf(t, null).swaps[0].done).toBe(true);
    t.move("p2", give("3D"));
    expect(mineOf(t, "p4").swap!.got).toEqual(cards("3H 4H"));
    expect(viewOf(t, "p4").prompt).toBe("{p1} gave you two cards back. You lead.");
    t.pass();
    expect(mineOf(t, "p4").swap).toBeNull();
    expect(viewOf(t, null).swaps).toEqual([]);
  });

  it("refuses the wrong number of cards, other people's cards, and second thoughts", () => {
    const t = start();
    expect(refused(t, "p1", give("3H"))).toBe("Pick two cards to give back.");
    expect(refused(t, "p1", give("3H 3H"))).toBe("You don't have those cards. Pick from your own hand.");
    expect(refused(t, "p1", give("3H 6S"))).toBe("You don't have those cards. Pick from your own hand.");
    expect(refused(t, "p2", give("3D 5D"))).toBe("Pick just one card to give back.");
    expect(refused(t, "p4", give("4C 8C"))).toBe("Only the President and the Vice President choose cards to give back.");
    expect(refused(t, "p1", lay("3H"))).toBe("The cards are being swapped first. One moment.");
    t.move("p1", give("3H 4H"));
    expect(refused(t, "p1", give("3H 9H"))).toBe("You have chosen already. One moment.");
  });

  it("with three players is one card, between first and last", () => {
    const t = swapping(["3H 4H 9H", "3D 5D AD", "6S 7S 2S"], ["p2", "p1", "p3"]);
    expect(waiting(t)).toEqual(["p2"]);
    expect(stateOf(t).swaps).toEqual([{ from: "p3", to: "p2", count: 1, up: ["2S"], back: null }]);
    t.move("p2", give("3D"));
    expect(newest(t)).toBe("The swap is done. {p3} leads.");
    expect(stateOf(t).hands).toEqual({ p1: cards("3H 4H 9H"), p2: cards("5D AD 2S"), p3: cards("6S 7S 3D") });
  });

  it("leaves the citizens out of it", () => {
    const t = swapping(["3H 4H", "3D 5D", "6S 7S", "8C 9C", "TH JH"], ["p3", "p1", "p5", "p2", "p4"]);
    expect(stateOf(t).swaps.map((x) => [x.from, x.to, x.count])).toEqual([
      ["p4", "p3", 2],
      ["p2", "p1", 1],
    ]);
    expect(mineOf(t, "p5").swap).toBeNull();
    expect(stateOf(t).hands.p5).toEqual(cards("TH JH"));
  });

  it("is finished by the computer when time is up, also for one who is late alone", () => {
    const both = start({ clock: 25 });
    expect(both.table.clock!.total).toBe(25_000);
    runOut(both);
    expect(stateOf(both).phase).toBe("swapped");
    const one = start({ clock: 25 });
    one.move("p1", give("KH 2C"));
    runOut(one);
    expect(stateOf(one).phase).toBe("swapped");
    expect(stateOf(one).hands.p4).toEqual(cards("4C 8C KH 2C"));
  });

  it("comes before every hand but the first, and the last one deals and leads", () => {
    const t = sit(5, { seed: 4 });
    let dealt = 0;
    while (!t.over) {
      const s = stateOf(t);
      if (s.phase === "deal" && s.handNo > dealt) {
        dealt = s.handNo;
        const last = s.sheet.at(-1)?.ranking.at(-1);
        if (last) expect(s.dealer).toBe(last);
        t.pass();
        expect(stateOf(t).phase).toBe(dealt === 1 ? "play" : "swap");
        if (last) {
          t.answer();
          t.pass();
          expect(stateOf(t)).toMatchObject({ phase: "play", turn: last, pile: [] });
        }
      } else if (!t.answer()) t.pass();
    }
    expect(dealt).toBe(4);
  });
});

/* ------------------------------------------------------------------ */
/* The clock, and people who leave                                     */
/* ------------------------------------------------------------------ */

describe("time", () => {
  it("doesn't run on a turn unless the host wants it to", () => {
    const t = sit(4);
    settle(t);
    expect(t.table.clock).toBeNull();
    const before = JSON.stringify(stateOf(t));
    for (let i = 0; i < 10; i++) t.pass();
    expect(JSON.stringify(stateOf(t))).toBe(before);
  });

  it("plays a sensible card for whoever lets the clock run out", () => {
    const t = position(["4H 8H KH", "3S 5S 9S", "3D 6D QD"], { options: { clock: 25 } });
    t.move("p1", lay("4H"));
    expect(t.table.clock!.total).toBe(25_000);
    runOut(t);
    expect(stateOf(t).pile.at(-1)).toEqual({ seat: "p2", cards: ["5S"] });
  });

  it("carries on when the President walks out in the middle of a swap", () => {
    const t = swapping(["3H 4H 9H KH", "3D 5D 9D KD", "6S 7S TS AS", "4C 8C 2C AC"], ["p1", "p2", "p3", "p4"]);
    t.leave("p1");
    t.move("p2", give("3D"));
    t.pass();
    expect(stateOf(t).phase).toBe("swapped");
    t.play();
  });
});

/* ------------------------------------------------------------------ */
/* The computer player                                                 */
/* ------------------------------------------------------------------ */

describe("the computer player", () => {
  const botMove = (t: TestTable, me: PlayerId, rng: Rng = seededRng(1)): Move | null => rules.bot(viewOf(t, me), me, rng, t.info());

  it("leads its lowest cards, and keeps sets together", () => {
    expect(botMove(position(["4H 4S 7D 9C KH AD", "3S 5S 6S 8S", "3D 5D 6D 8D", "3C 5C 6C 8C"]), "p1")).toEqual(lay("4S 4H"));
  });

  it("follows with the lowest that fits, without breaking a pair", () => {
    const t = position(["7H 7S 9D JC KH AD", "3S 5S 6S 8S", "3D 5D 6D 8D", "3C 4C 5C 8C"], { pile: [["p4", "6C"]] });
    expect(botMove(t, "p1")).toEqual(lay("9D"));
  });

  it("plays a two first when that leaves one set to go out with", () => {
    const t = position(["2H 4D 4S", "3S 5S 6S", "3D 5D 6D", "3C 5C 6C"]);
    expect(botMove(t, "p1")).toEqual(lay("2H"));
  });

  it("goes out when it can", () => {
    expect(botMove(position(["AH AD", "3S 5S 6S 2S", "3D 5D 6D 2D"], { pile: [["p3", "4C 4D"]] }), "p1")).toEqual(lay("AH AD"));
  });

  it("doesn't lead a single card to the only one left with one card", () => {
    const t = position(["3H 8D 8S KC", "QS", ""], { change: { out: ["p3"] } });
    expect(botMove(t, "p1")).toEqual(lay("8S 8D"));
  });

  it("gives back low cards that belong to nothing", () => {
    const t = swapping(["3H 3S 4D 5C 9H 9S KH", "3D 6D", "6S 7S TS AS", "8C 9C 2C AC"], ["p1", "p2", "p3", "p4"]);
    expect(botMove(t, "p1")).toEqual(give("4D 5C"));
  });

  it("has nothing to say when it isn't its turn", () => {
    const t = position(["4H 8H KH", "3S 5S 9S", "3D 6D QD"]);
    expect(botMove(t, "p2")).toBeNull();
    expect(rules.bot(viewOf(t, null), "p1", seededRng(1), t.info())).toBeNull();
  });

  /** Points a hand above the average of the table, for the seats played by the computer. Somebody simpler has the others. */
  function edge(people: number, games: number, isClever: (seat: number, seed: number) => boolean, simple: (view: View, rng: Rng) => Move): number {
    let points = 0;
    let hands = 0;
    for (let seed = 1; seed <= games; seed++) {
      const t = sit(people, { seed, gameNo: seed, options: { hands: 2 } });
      const clever = stateOf(t).order.filter((_, seat) => isClever(seat, seed));
      while (!t.over) {
        const [me] = waiting(t);
        if (!me) t.pass();
        else t.move(me, clever.includes(me) ? botMove(t, me, t.rng) : simple(viewOf(t, me), t.rng));
      }
      for (const id of clever) points += rules.scores!(stateOf(t))[id];
      hands += clever.length * 2;
    }
    return points / hands - (people - 1) / 2;
  }

  // The dealer moves on with every game and the player on their left often has a card more, so the clever seats must not move along.
  const everyOther = (seat: number, seed: number) => (seat + Math.floor(seed / 2)) % 2 === 0;
  const oneSeat = (people: number) => (seat: number, seed: number) => seat === Math.floor(seed / people) % people;

  it.each([4, 6])("does better than somebody who always plays their lowest cards, with %i", (people) => {
    const lowest = (view: View): Move => {
      const { swap, hand, choices } = view.mine!;
      if (swap?.choosing) return { type: "give", cards: hand.slice(0, swap.count) };
      const { cards, plays } = choices[0];
      return { type: "play", cards: cards.slice(0, plays.at(-1)!.count) };
    };
    expect(edge(people, 40, everyOther, lowest)).toBeGreaterThan(0);
  });

  it.each([4, 8])("does far better than somebody who plays anything that is allowed, with %i", (people) => {
    const anything = (view: View, rng: Rng): Move => {
      const { swap, hand, choices, mayPass } = view.mine!;
      if (swap?.choosing) return { type: "give", cards: shuffled(hand, rng).slice(0, swap.count) };
      const plays = choices.flatMap((c) => c.plays.map(({ count }): Move => ({ type: "play", cards: c.cards.slice(0, count) })));
      return pickOne(mayPass ? [...plays, PASS] : plays, rng);
    };
    expect(edge(people, 24, oneSeat(people), anything)).toBeGreaterThan(1);
  });
});

/* ------------------------------------------------------------------ */
/* Whole games                                                         */
/* ------------------------------------------------------------------ */

/** What is wrong at this moment, out of everything that has to be true at any moment of any game. */
function wrongWith(s: State): string[] {
  const holding = s.order.filter((id) => s.hands[id].length > 0);
  const last = s.pile.at(-1)?.seat;
  const playing = s.phase === "play";
  // Each play beats the one under it, with the same number of cards.
  const climbs = s.pile.every(({ cards }, i) => i === 0 || (cards.length === s.pile[i - 1].cards.length && valueOf(cards[0]) > valueOf(s.pile[i - 1].cards[0])));
  return Object.entries({
    "a card is missing or there twice": allCards(s) !== PACK,
    "the pile goes down": !climbs,
    "it is the turn of somebody without cards": playing && !holding.includes(s.turn),
    "it is the turn of somebody who has passed": playing && s.passed.includes(s.turn),
    "somebody has to beat their own cards": playing && last === s.turn,
    "one player is left and plays on": playing && holding.length < 2,
  }).flatMap(([what, wrong]) => (wrong ? [what] : []));
}

describe("whole games", () => {
  it.each([3, 4, 5, 6, 7, 8])("keep every card in its place with %i players", (people) => {
    for (let seed = 1; seed <= 40; seed++) {
      const t = sit(people, { seed, gameNo: seed, options: { hands: 2 } });
      const steps = new Set<string>();
      while (!t.over) {
        const { step } = t;
        const wrong = [...wrongWith(stateOf(t)), ...(steps.has(step) ? ["this step has been before"] : [])];
        if (wrong.length) expect(wrong, `game ${seed} at ${step}`).toEqual([]);
        steps.add(step);
        if (!t.answer()) t.pass();
      }
      const { sheet, order } = stateOf(t);
      for (const hand of sheet) {
        expect([...hand.ranking].sort()).toEqual([...order].sort());
        expect(hand.left).toBeGreaterThan(0);
        expect(Object.values(hand.points).reduce((a, b) => a + b, 0)).toBe((people * (people - 1)) / 2);
      }
      const total = t.table.results!.places.reduce((sum, p) => sum + p.score!, 0);
      expect(total).toBe(people * (people - 1));
    }
  });
});

/* ------------------------------------------------------------------ */
/* Secrets                                                             */
/* ------------------------------------------------------------------ */

const cardsIn = (view: unknown): Card[] => [...JSON.stringify(view).matchAll(/"([2-9TJQKA][SHDC])"/g)].map((m) => m[1]);

/** The cards that `me` has a right to know about. */
function known(s: State, me: PlayerId | null): Set<Card> {
  const out = new Set([...s.gone, ...s.pile.flatMap((x) => x.cards), ...(me ? s.hands[me] : [])]);
  // Whoever gave up their best cards still knows which they were.
  if (s.phase === "swap" || s.phase === "swapped") for (const x of s.swaps) if (x.from === me || x.to === me) for (const c of [...x.up, ...(x.to === me ? (x.back ?? []) : [])]) out.add(c);
  return out;
}

/** The same moment, but with everything that `me` can't know dealt differently. */
function scrambled(s: State, me: PlayerId | null, rng: Rng): State {
  const copy = structuredClone(s);
  const others = copy.order.filter((id) => id !== me);
  let hidden = shuffled(others.flatMap((id) => copy.hands[id]), rng);
  const draw = (n: number) => {
    const some = hidden.slice(0, n);
    hidden = [...hidden.slice(n), ...some];
    return some;
  };
  for (const id of others) copy.hands[id] = draw(copy.hands[id].length);
  for (const x of copy.swaps) {
    if (x.from === me || x.to === me) continue;
    x.up = draw(x.up.length);
    if (x.back) x.back = draw(x.back.length);
  }
  return copy;
}

describe("secrets", () => {
  it("stay with their owners, on every screen and at every moment", () => {
    const rng = seededRng(5);
    let moments = 0;
    for (const people of [3, 4, 5, 8]) {
      for (let seed = 1; seed <= 3; seed++) {
        const t = sit(people, { seed, options: { hands: 2 } });
        while (!t.over) {
          const s = stateOf(t);
          for (const me of [null, ...s.order]) {
            const may = known(s, me);
            const seen = rules.view(structuredClone(s), me, t.info());
            const leaks = cardsIn(seen).filter((c) => !may.has(c));
            if (leaks.length) expect(leaks, `${me} at ${t.step}`).toEqual([]);
            // Not just the cards: nothing on the screen changes when the hidden ones do.
            const other = rules.view(scrambled(s, me, rng), me, t.info());
            if (JSON.stringify(other) !== JSON.stringify(seen)) expect(other, `${me} at ${t.step}`).toEqual(seen);
            moments++;
          }
          if (!t.answer()) t.pass();
        }
      }
    }
    expect(moments).toBeGreaterThan(5000);
  });

  it("are not in the TV's view, and somebody who only watches gets none", () => {
    const t = sit(4);
    settle(t);
    expect(viewOf(t, null).mine).toBeUndefined();
    expect(cardsIn(viewOf(t, null))).toEqual([]);
    expect(viewOf(t, "p9")).toBeNull();
  });

  it("don't slip out when one of two has chosen", () => {
    const views = ["3H 4H", "9H KH", "AC 2C"].map((gift) => {
      const t = swapping(["3H 4H 9H KH", "3D 5D 9D KD", "6S 7S TS AS", "4C 8C 2C AC"], ["p1", "p2", "p3", "p4"]);
      t.move("p1", give(gift));
      return [null, "p2", "p3", "p4"].map((me) => viewOf(t, me));
    });
    expect(views[1]).toEqual(views[0]);
    expect(views[2]).toEqual(views[0]);
  });

  it("are not in the news of a swap", () => {
    const t = swapping(["3H 4H 9H KH", "3D 5D 9D KD", "6S 7S TS AS", "4C 8C 2C AC"], ["p1", "p2", "p3", "p4"]);
    t.move("p1", give("3H 4H"));
    t.move("p2", give("3D"));
    const told = lines(t).join(" ");
    for (const word of ["three", "four", "ace", "a two", "spades", "clubs"]) expect(told).not.toContain(word);
  });
});

/* ------------------------------------------------------------------ */
/* Phones alone                                                        */
/* ------------------------------------------------------------------ */

describe("on phones alone", () => {
  const bar = metaFor(meta, true);

  it("needs only three, so two people get one computer player", () => {
    expect(bar.players).toMatchObject({ max: 8, fillTo: 3 });
    expect(meta.players.fillTo).toBe(4);
    expect(stateOf(new TestTable(bar, rules as AnyRules, { people: 2, pocket: true })).order).toHaveLength(3);
  });

  it("leaves the scores up until everybody has read them, after the last hand as well", () => {
    const t = new TestTable(bar, rules as AnyRules, { people: 3, pocket: true, options: { hands: 2 } });
    const read = new Map<number, boolean>();
    for (let i = 0; i < 3000 && !t.over; i++) {
      if (stateOf(t).phase === "score") read.set(stateOf(t).handNo, !!t.table.clock?.reading);
      if (!t.answer()) t.pass();
    }
    expect(t.over).toBe(true);
    expect([...read]).toEqual([
      [1, true],
      [2, true],
    ]);
  });
});
