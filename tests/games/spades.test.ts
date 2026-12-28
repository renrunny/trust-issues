/** Spades: the rules one by one, sums worked out by hand, whole matches, and what nobody may see. */

import { describe, expect, it, vi } from "vitest";
import { pack, shuffled, suitOf, type Card } from "@/cards/cards";
import { seededRng } from "@/game/rng";
import { chooseMove } from "@/games/spades/bot";
import meta from "@/games/spades/meta";
import rules, { type Move, type State, type View } from "@/games/spades/rules";
import { endingOf, scoreSide } from "@/games/spades/scoring";
import type { Options, PlayerId } from "@/hub/contract";
import { TestTable } from "../hub/harness";

// Whole matches take a while on a busy machine.
vi.setConfig({ testTimeout: 60_000 });

const PLAYERS = ["p1", "p2", "p3", "p4"] as const;
type Hands = Record<(typeof PLAYERS)[number], string>;

const cards = (text: string): Card[] => text.split(" ").filter(Boolean);

function sit(opts: { seed?: number; options?: Options; gameNo?: number; people?: number } = {}): TestTable {
  return new TestTable(meta, rules, { people: 4, ...opts });
}

const stateOf = (t: TestTable) => t.table.state as State;
const viewOf = (t: TestTable, me: PlayerId | null = null) => t.view(me).view as View;
const lastLine = (t: TestTable) => viewOf(t).news.at(-1)!;

/** A hand in the middle, made by hand: p1 deals, the bids are in, and `turn` is to play. */
function position(hands: Hands, change: Partial<State> = {}, options: Options = {}): TestTable {
  const t = sit({ options });
  const s = stateOf(t);
  s.phase = "play";
  s.hands = Object.fromEntries(PLAYERS.map((id) => [id, cards(hands[id])]));
  s.bids = { p1: 3, p2: 3, p3: 3, p4: 3 };
  s.turn = "p1";
  Object.assign(s, change);
  // Whatever nobody holds was played earlier, and the tricks taken so far add up to it.
  const held = [...Object.values(s.hands).flat(), ...s.trick.map((p) => p.card)];
  s.gone = pack().filter((c) => !held.includes(c));
  if (!change.won) s.won = { p1: 0, p2: s.gone.length / 4, p3: 0, p4: 0 };
  t.table.clock = null;
  return t;
}

const play = (t: TestTable, me: PlayerId, card: Card) => t.move(me, { type: "play", card });
const refused = (t: TestTable, me: PlayerId, move: unknown): string => {
  const res = t.move(me, move, { quiet: true });
  return res.ok ? "it was allowed" : res.message;
};

/* ------------------------------------------------------------------ */

describe("dealing and bidding", () => {
  it("deals thirteen cards each, and a different seat deals every game", () => {
    for (const [gameNo, dealer, first] of [[1, "p1", "p2"], [2, "p2", "p3"], [4, "p4", "p1"]] as const) {
      const t = sit({ gameNo });
      expect(Object.values(stateOf(t).hands).map((h) => h.length)).toEqual([13, 13, 13, 13]);
      expect(viewOf(t).phase).toBe("deal");
      t.pass();
      expect(viewOf(t)).toMatchObject({ phase: "bid", dealer, turn: first });
    }
  });

  it("fills the table up to four, so that there are always two sides", () => {
    const t = sit({ people: 1 });
    expect(viewOf(t).seats.map((s) => [s.id, s.side, s.partner])).toEqual([
      ["p1", 0, "b2"],
      ["b1", 1, "b3"],
      ["b2", 0, "p1"],
      ["b3", 1, "b1"],
    ]);
  });

  it("takes bids in turn from the left of the dealer, and shows them to everybody", () => {
    const t = sit();
    t.pass();
    expect(rules.waiting(stateOf(t))).toEqual(["p2"]);
    expect(refused(t, "p3", { type: "bid", tricks: 3 })).toBe("Not yet. It's Bo's turn.");
    expect(refused(t, "p2", { type: "play", card: stateOf(t).hands.p2[0] })).toBe("First say how many tricks you'll win.");
    expect(refused(t, "p2", { type: "bid", tricks: 14 })).not.toBe("it was allowed");
    expect(refused(t, "p2", { type: "bid", tricks: -1 })).not.toBe("it was allowed");
    expect(viewOf(t, "p2").me!.bids).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]);
    expect(viewOf(t, "p3").me!.bids).toEqual([]);

    t.move("p2", { type: "bid", tricks: 4 });
    expect(viewOf(t).seats.map((s) => s.bid)).toEqual([null, 4, null, null]);
    expect(viewOf(t).sides[1]).toMatchObject({ bid: 4, state: "bidding" });
    t.move("p3", { type: "bid", tricks: 0 });
    expect(viewOf(t).seats[2]).toMatchObject({ bid: 0, nil: "alive" });
    expect(viewOf(t).highlight).toEqual({ kind: "nil", side: 0, who: "p3" });
    t.move("p4", { type: "bid", tricks: 2 });
    t.move("p1", { type: "bid", tricks: 5 });

    // The dealer has spoken last. Everybody gets a look at the four bids, and the seat to the dealer's left leads.
    expect(viewOf(t)).toMatchObject({ phase: "ready", turn: null, trickNo: 0, say: "{p2} leads first" });
    expect(viewOf(t, "p2").me!.say).toBe("You lead first");
    expect(t.table.clock!.total).toBe(3000);
    expect(refused(t, "p2", { type: "play", card: stateOf(t).hands.p2[0] })).toBe("One moment. Nobody plays just now.");
    expect(viewOf(t).sides.map((s) => [s.bid, s.need, s.state])).toEqual([[5, 5, "open"], [6, 6, "open"]]);
    t.pass();
    expect(viewOf(t)).toMatchObject({ phase: "play", turn: "p2", trickNo: 1 });
    expect(refused(t, "p2", { type: "bid", tricks: 1 })).toBe("The bids are in. Play a card.");
  });

  it.each([
    [[3, 4, 3, 0], "{p1} bids nil. All told that is 10 of the 13 tricks. The other 3 are going spare."],
    [[3, 4, 3, 2], "{p1} bids 2. All told that is 12 of the 13 tricks. The last one is going spare."],
    [[3, 4, 3, 3], "{p1} bids 3. All told that is 13 tricks, exactly what there is. Nothing to spare."],
    [[3, 4, 3, 6], "{p1} bids 6. All told that is 16 tricks, and there are only 13. Somebody will be sorry."],
    [[1, 9, 2, 5], "{p1} bids 5. {p1} and {p3} want 14 tricks between them, and there are only 13."],
    [[0, 0, 0, 0], "{p1} bids nil. All told that is no tricks at all. Somebody will have to take them."],
  ])("adds up the bids %j in the line of the last one, because a screen shows only the newest", (bids, line) => {
    const t = sit();
    t.pass();
    bids.forEach((tricks, i) => t.move(["p2", "p3", "p4", "p1"][i], { type: "bid", tricks }));
    expect(lastLine(t).text).toBe(line);
  });

  it("tells a beginner what the hand is worth, until they have bid", () => {
    const t = position({ p1: "AS KS QS JS AH KH 2H 3C 4C 5C 2D 3D 4D", p2: "", p3: "", p4: "" }, { phase: "bid", bids: { p3: 2 } });
    expect(viewOf(t, "p1").me).toMatchObject({ guess: 6, strength: "2 aces, 2 kings, 4 spades", say: "Your partner bids 2. How many will you win?" });
    stateOf(t).bids.p1 = 6;
    expect(viewOf(t, "p1").me).toMatchObject({ guess: null, strength: null });
  });
});

/* ------------------------------------------------------------------ */

describe("playing cards", () => {
  it("makes everybody follow suit if they can, and says so", () => {
    const t = position({ p1: "KH 2C", p2: "5H 9C AS", p3: "2D 3D 4S", p4: "9H 8H 3C" });
    play(t, "p1", "KH");
    expect(viewOf(t, "p2").me).toMatchObject({
      legal: ["5H"],
      only: "5H",
      why: { AS: "You have to follow hearts.", "9C": "You have to follow hearts." },
      say: "Follow hearts.",
      ahead: "You can't win this one.",
    });
    expect(refused(t, "p2", { type: "play", card: "AS" })).toBe("You have to follow hearts.");
    expect(refused(t, "p2", { type: "play", card: "2C" })).toBe("You don't have that card. Pick one from your hand.");
    expect(refused(t, "p3", { type: "play", card: "2D" })).toBe("Not yet. It's Bo's turn.");
    play(t, "p2", "5H");
    // No hearts: anything goes, a spade included.
    expect(viewOf(t, "p3").me!.legal).toEqual(["4S", "3D", "2D"]);
    expect(viewOf(t, "p3").me).toMatchObject({ say: "You have no hearts. Play any card.", ahead: "Your partner is ahead with the king of hearts." });
    play(t, "p3", "2D");
    expect(viewOf(t).seats[2].out).toEqual(["H"]);
    expect(viewOf(t).broken).toBe(false);
  });

  it.each([
    // p4 leads, and p1 is next.
    ["a card to beat", "AH 3H 2C", [["p4", "KH"]], 3, "To beat: the king of hearts."],
    ["nothing high enough", "QH 3H 2C", [["p4", "KH"]], 3, "You can't win this one."],
    ["a heart can't beat a spade", "AH 3H 2C", [["p3", "KH"], ["p4", "2S"]], 3, "You can't win this one."],
    ["neither can anything that isn't one, once spades are led", "AH 3H 2C", [["p4", "2S"]], 3, "You can't win this one."],
    ["no hearts, but a spade", "3S AC 2C", [["p4", "KH"]], 3, "To beat: the king of hearts."],
    ["a nil has it the other way round", "AH 3H 2C", [["p4", "KH"]], 0, "Try to stay under the king of hearts."],
    ["a nil that can relax", "QH 3H 2C", [["p4", "KH"]], 0, "You can't win this one, so you're safe."],
  ] as const)("says what there is to beat: %s", (_, hand, table, bid, ahead) => {
    const trick = table.map(([seat, card]) => ({ seat, card }));
    const t = position({ p1: hand, p2: "4C 5C 6C", p3: "7C 8C", p4: "9C TC" }, { trick, bids: { p1: bid, p2: 3, p3: 3, p4: 3 }, won: { p1: 0, p2: 4, p3: 3, p4: 3 } });
    expect(viewOf(t, "p1").me!.ahead).toBe(ahead);
    expect(viewOf(t, "p2").me!.ahead).toBeNull();
  });

  it("keeps spades locked until one has been thrown on another suit", () => {
    const t = position({ p1: "KS KH 2C", p2: "5H 9C 3C", p3: "2S 3D 4D", p4: "9H 8H 3H" });
    expect(viewOf(t, "p1").me).toMatchObject({ legal: ["KH", "2C"], say: "You lead. Anything but spades." });
    expect(refused(t, "p1", { type: "play", card: "KS" })).toBe("Spades are locked until somebody throws one on another suit. Lead something else.");
    play(t, "p1", "KH");
    play(t, "p2", "5H");
    play(t, "p3", "2S");
    expect(viewOf(t).broken).toBe(true);
    expect(lastLine(t).text).toBe("{p3} trumps with the two of spades. Spades are open now.");
    play(t, "p4", "3H");
    expect(viewOf(t)).toMatchObject({ phase: "trick", winning: { seat: "p3", card: "2S" } });
    t.pass();
    // The winner leads, and now p3 could have led a spade.
    expect(viewOf(t)).toMatchObject({ phase: "play", turn: "p3", trick: [], lastTrick: { winner: "p3" } });
    stateOf(t).turn = "p1";
    expect(viewOf(t, "p1").me!.legal).toEqual(["KS", "2C"]);
  });

  it("lets somebody lead spades who has nothing else, and that alone doesn't open them", () => {
    const t = position({ p1: "3S 2S", p2: "5S 9C", p3: "4S KD", p4: "QS 8H" });
    expect(viewOf(t, "p1").me).toMatchObject({ legal: ["3S", "2S"], say: "You lead. You only have spades." });
    play(t, "p1", "3S");
    play(t, "p2", "5S");
    play(t, "p3", "4S");
    play(t, "p4", "QS");
    expect(viewOf(t).broken).toBe(false);
  });

  it.each([
    ["the highest of the suit led", ["9H", "KH", "2H", "AD"], "p2"],
    ["any spade over the suit led", ["AH", "KH", "2S", "QH"], "p3"],
    ["the highest spade", ["AH", "5S", "2S", "9S"], "p4"],
    ["the lead, if nobody can follow or trump", ["2H", "AD", "AC", "KD"], "p1"],
  ])("gives the trick to %s", (_, trick, winner) => {
    const hands = Object.fromEntries(PLAYERS.map((id, i) => [id, `${trick[i]} ${["3C", "4C", "5C", "6C"][i]}`])) as Hands;
    const t = position(hands);
    PLAYERS.forEach((id, i) => play(t, id, trick[i]));
    expect(viewOf(t).winning!.seat).toBe(winner);
    expect(viewOf(t).seats.find((s) => s.id === winner)!.won).toBe(stateOf(t).won[winner]);
    expect(viewOf(t).say).toBe(`{${winner}} takes the trick`);
    expect(viewOf(t, winner).me!.say).toBe("You take the trick");
  });

  it("plays the last trick by itself, one card a second, and leaves every trick to be looked at", () => {
    const t = position({ p1: "KH 2C", p2: "5H 9C", p3: "2H 3D", p4: "9H 8D" });
    for (const [id, card] of [["p1", "KH"], ["p2", "5H"], ["p3", "2H"], ["p4", "9H"]]) play(t, id, card);
    expect(t.table.clock!.total).toBe(2200);
    expect(rules.waiting(stateOf(t))).toEqual([]);
    expect(refused(t, "p1", { type: "play", card: "2C" })).toBe("One moment. Nobody plays just now.");
    t.pass();
    expect(viewOf(t)).toMatchObject({ phase: "last", trickNo: 13, turn: null });
    // Spades could never be led any more, so opening them now would be no news.
    expect(viewOf(t).broken).toBe(false);
    stateOf(t).hands.p4 = ["8S"];
    const steps = new Set([t.step]);
    for (let i = 0; i < 4; i++) {
      expect(t.table.clock!.total).toBe(1000);
      t.pass();
      steps.add(t.step);
    }
    expect(steps.size).toBe(5);
    expect(viewOf(t)).toMatchObject({ phase: "trick", winning: { seat: "p4", card: "8S" } });
    expect(viewOf(t).news.at(-2)!.text).toBe("{p4} trumps with the eight of spades");
    t.pass();
    expect(viewOf(t).phase).toBe("score");
    expect(t.table.clock!.total).toBe(10_000);
  });

  it("marks the moments worth a shout", () => {
    // p3 bid nil and is about to be stuck with the king; p2 and p4 then can't make their 5 any more.
    const hands = { p1: "2H 3C 4C", p2: "3H 5C 6C", p3: "KH 7C 8C", p4: "4H 9C TC" };
    const t = position(hands, { bids: { p1: 4, p2: 3, p3: 0, p4: 2 }, won: { p1: 8, p2: 2, p3: 0, p4: 0 } });
    expect(viewOf(t, "p3").me!.goal).toBe("You bid nil. Don't win a trick.");
    for (const id of PLAYERS) play(t, id, hands[id].slice(0, 2));
    expect(viewOf(t).highlight).toEqual({ kind: "nilBroken", side: 0, who: "p3" });
    expect(viewOf(t).seats[2].nil).toBe("broken");
    expect(viewOf(t).sides[1]).toMatchObject({ need: 3, state: "lost" });
    // One line for all of it: a second one would push the first off the screen at once.
    expect(lastLine(t)).toMatchObject({ text: "{p3} takes the trick, and there goes the nil. {p2} and {p4} can't make their 5 any more.", sound: "bad" });
    expect(viewOf(t, "p3").me!.goal).toBe("Your nil is gone. Bid made, with 5 bags so far.");
    t.pass();
    expect(viewOf(t).highlight).toBeNull();
  });

  it("says so when the trick that breaks a nil also makes the partner's bid", () => {
    const hands = { p1: "2H 3C 4C", p2: "3H 5C 6C", p3: "KH 7C 8C", p4: "4H 9C TC" };
    const t = position(hands, { bids: { p1: 4, p2: 5, p3: 0, p4: 4 }, won: { p1: 3, p2: 4, p3: 0, p4: 3 } });
    for (const id of PLAYERS) play(t, id, hands[id].slice(0, 2));
    expect(lastLine(t).text).toBe("{p3} takes the trick, and there goes the nil. {p1} and {p3} have their 4.");
    expect(viewOf(t).highlight!.kind).toBe("nilBroken");
  });

  it("makes a moment of a nil that held to the very last trick", () => {
    const t = position({ p1: "2H 3C", p2: "3H 5C", p3: "4H 2C", p4: "KH 9C" }, { bids: { p1: 4, p2: 3, p3: 0, p4: 5 }, won: { p1: 4, p2: 3, p3: 0, p4: 4 } });
    for (const [id, card] of [["p1", "2H"], ["p2", "3H"], ["p3", "4H"], ["p4", "KH"]]) play(t, id, card);
    expect(viewOf(t).seats[2].nil).toBe("alive");
    while (viewOf(t).phase !== "trick" || viewOf(t).trickNo < 13) t.pass();
    expect(viewOf(t).seats[2].nil).toBe("made");
    expect(viewOf(t).highlight).toEqual({ kind: "nilMade", side: 0, who: "p3" });
    expect(lastLine(t)).toMatchObject({ text: "{p4} takes the trick, and a bag with it. {p3} bid nil and kept it.", sound: "big" });
    expect(viewOf(t, "p3").me!.goal).toBe("You bid nil and kept it");
    t.pass();
    expect(viewOf(t).news.at(-2)!.text).toBe("{p1} and {p3} make their 4, {p3} kept the nil: 140 points");
  });

  it.each([
    // The four bids, the tricks taken so far (nine of thirteen), and what p1's phone says about it.
    ["still at it", [4, 3, 3, 3], [3, 2, 2, 2], "You and {p3} need 2 more."],
    ["made, and theirs still open", [3, 4, 2, 4], [3, 2, 2, 2], "Bid made. Every trick now is a bag."],
    ["a bag already", [2, 4, 2, 4], [3, 2, 2, 2], "Bid made, with one bag so far."],
    ["gone, and theirs is made", [7, 3, 4, 1], [3, 2, 2, 2], "Your bid is out of reach. Let them have the bags."],
    ["gone, but theirs can still be spoiled", [7, 4, 4, 2], [3, 2, 2, 2], "Your bid is out of reach. Spoil theirs."],
    ["gone, all of it", [7, 6, 4, 4], [3, 2, 2, 2], "Your bid is out of reach. So is theirs."],
    ["the partner is on nil", [5, 4, 0, 4], [3, 3, 0, 3], "You need 2 more. {p3} must win none."],
    ["the partner is on nil and the bid is gone", [9, 3, 0, 2], [3, 3, 0, 3], "Your bid is out of reach. Let them have the bags. {p3} must win none."],
    ["both on nil", [0, 5, 0, 5], [0, 4, 0, 5], "You bid nil. Don't win a trick."],
    ["my nil went, the partner's holds", [0, 5, 0, 5], [1, 4, 0, 4], "Your nil is gone. {p3} must win none."],
    ["both nils went", [0, 5, 0, 5], [1, 4, 1, 3], "Both nils are gone. Every trick now is a bag."],
  ] as const)("tells a phone how the bid stands: %s", (_, bids, won, goal) => {
    const per = (numbers: readonly number[]) => Object.fromEntries(PLAYERS.map((id, i) => [id, numbers[i]]));
    const t = position({ p1: "2H 3C 4C 5C", p2: "3H 6C 7C 8C", p3: "4H 9C TC JC", p4: "KH QC KC AC" }, { bids: per(bids), won: per(won) });
    expect(viewOf(t, "p1").me!.goal).toBe(goal);
  });
});

/* ------------------------------------------------------------------ */

describe("scoring", () => {
  const side = (a: [bid: number, won: number], b: [bid: number, won: number], bags = 0, score = 0) =>
    scoreSide([{ id: "p1", bid: a[0], won: a[1] }, { id: "p3", bid: b[0], won: b[1] }], { score, bags });

  it.each([
    // Exactly what they said: 7 x 10.
    ["exactly made", side([4, 5], [3, 2]), { total: 70, extra: 0, bagsAfter: 0 }],
    // 7 x 10, and two bags for a point each.
    ["two bags", side([4, 5], [3, 4]), { total: 72, extra: 2, bagsAfter: 2 }],
    // One short costs all of it: minus 7 x 10, and no bags.
    ["one short", side([4, 3], [3, 3], 5), { total: -70, extra: 0, made: false, bagsAfter: 5 }],
    // 8 bags and 2 more: 60 + 2 - 100. The books start again at 0.
    ["the tenth bag", side([3, 4], [3, 4], 8), { total: -38, bagsAfter: 0 }],
    // 9 bags and 3 more: 50 + 3 - 100, and two are carried over.
    ["the tenth bag and more", side([3, 4], [2, 4], 9), { total: -47, bagsAfter: 2 }],
    // Bid 1, won all 13: 10 + 12 - 100, with 9 + 12 = 21 bags that costs it twice.
    ["twenty bags at once", side([1, 7], [0, 6], 9), { total: 10 + 12 - 100 - 200, bagsAfter: 1 }],
    // 4 x 10 and a hundred for the nil.
    ["nil made", side([0, 0], [4, 4]), { total: 140, extra: 0 }],
    // The nil takes one, and it completes the partner's four: 40 - 100.
    ["nil broken, and the trick helps the partner", side([0, 1], [4, 3]), { total: -60, made: true, extra: 0 }],
    // 5 bid, 4 won by the partner and none by the nil: -50 + 100.
    ["nil made and the bid missed", side([0, 0], [5, 4]), { total: 50, made: false }],
    ["two nils made", side([0, 0], [0, 0]), { total: 200, bid: 0, extra: 0 }],
    // Two nils, one broken with two tricks: 100 - 100, and both tricks are bags.
    ["two nils, one broken", side([0, 0], [0, 2]), { total: 2, extra: 2, bagsAfter: 2 }],
  ])("%s", (_, got, want) => {
    expect(got).toMatchObject(want);
    expect(got.lines.reduce((sum, line) => sum + line.points, 0)).toBe(got.total);
    expect(got.after).toBe(got.before + got.total);
  });

  it("spells the sum out", () => {
    expect(side([0, 1], [6, 8], 8, 120)).toMatchObject({
      before: 120,
      after: 120 + 60 + 3 - 100 - 100,
      lines: [
        { text: "Bid 6, won 9", points: 60 },
        { text: "3 bags", points: 3 },
        { text: "{p1} bid nil and took one trick", points: -100 },
        { text: "The tenth bag", points: -100 },
      ],
    });
  });

  it.each([
    // Bids and tricks of p1 and p3, the bags they had, and the news.
    ["the tenth bag", [3, 3], [4, 4], 8, "{p1} and {p3} make their 6 with 2 bags, the tenth bag costs 100: minus 38 points"],
    ["a broken nil", [4, 0], [3, 1], 0, "{p1} and {p3} make their 4, {p3} broke the nil: minus 60 points"],
    ["a nil that outweighs the bid", [5, 0], [4, 0], 0, "{p1} and {p3} bid 5 and won 4, {p3} kept the nil: 50 points"],
    ["two nils", [0, 0], [0, 1], 0, "{p1} and {p3} both bid nil with one bag, {p1} kept the nil, {p3} broke the nil: 1 point"],
  ] as const)("says in the news what the points are for: %s", (_, bids, won, bags, line) => {
    // The hand is as good as over: the last trick lies there, and the sweep adds it up.
    const theirs = 13 - won[0] - won[1];
    const t = position({ p1: "", p2: "", p3: "", p4: "" }, { bids: { p1: bids[0], p2: 3, p3: bids[1], p4: 3 }, won: { p1: won[0], p2: theirs, p3: won[1], p4: 0 }, bags: [bags, 0] });
    Object.assign(stateOf(t), { phase: "trick", trick: stateOf(t).gone.splice(-4).map((card, i) => ({ seat: PLAYERS[i], card })) });
    t.table.clock = { at: t.now + 2200, total: 2200 };
    t.pass();
    expect(viewOf(t).phase).toBe("score");
    expect(viewOf(t).news.at(-2)!.text).toBe(line);
  });

  it.each([
    ["nobody is there yet", [249, 180], 250, null],
    ["one side gets there", [250, 249], 250, { winner: 0 }],
    ["both get there, and the higher score wins", [252, 301], 250, { winner: 1 }],
    ["both get there level, so one more hand", [260, 260], 250, null],
    ["a side falls to minus 200", [-200, -40], 250, { winner: 1 }],
    ["minus 199 is still in it", [-199, 10], 250, null],
    ["both fall through the floor", [-210, -205], 250, { winner: 1 }],
    ["a match of one hand", [-20, -30], null, { winner: 0 }],
    ["a match of one hand, level", [52, 52], null, { winner: null }],
  ] as const)("ends the match when it should: %s", (_, scores, target, ending) => {
    expect(endingOf(scores, target)).toEqual(ending);
  });

  /** Two cards each, so that a whole hand ends after one more trick and the one that plays itself. */
  function nearlyOver(change: Partial<State>, options: Options = { target: 250 }): TestTable {
    const t = position({ p1: "KH AC", p2: "5H 9C", p3: "2H 3D", p4: "9H 8D" }, change, options);
    for (const [id, card] of [["p1", "KH"], ["p2", "5H"], ["p3", "2H"], ["p4", "9H"]]) play(t, id, card);
    while (viewOf(t).phase !== "score") t.pass();
    return t;
  }

  it("adds up both sides, writes it on the sheet and deals the next hand", () => {
    // Side 0 bid 7 and had 6; the last two tricks are p1's. Side 1 bid 5 and took exactly that.
    const t = nearlyOver({ bids: { p1: 4, p2: 3, p3: 3, p4: 2 }, won: { p1: 3, p2: 4, p3: 3, p4: 1 }, scores: [100, 40], bags: [3, 0] });
    const { summary, sheet, sides, me } = viewOf(t, "p2");
    expect(summary).toMatchObject({ hand: 1, last: false, outcome: "{p2} deals the next hand" });
    expect(summary!.sides[0]).toMatchObject({ bid: 7, won: 8, total: 71, before: 100, after: 171, bagsBefore: 3, bagsAfter: 4 });
    expect(summary!.sides[1]).toMatchObject({ bid: 5, won: 5, total: 50, before: 40, after: 90 });
    expect(sheet).toEqual([{ hand: 1, points: [71, 50], scores: [171, 90] }]);
    expect(sides.map((s) => [s.name, s.score, s.bags])).toEqual([["Night", 171, 4], ["Day", 90, 0]]);
    expect(me!.hand).toEqual([]);
    t.pass();
    expect(viewOf(t)).toMatchObject({ phase: "deal", hand: 2, dealer: "p2", summary: null, broken: false, gone: [] });
    expect(viewOf(t).seats.map((s) => [s.bid, s.won, s.cards])).toEqual(PLAYERS.map(() => [null, 0, 13]));
    t.pass();
    expect(viewOf(t).turn).toBe("p3");
  });

  it("shows the last sum before it names the winners, who share first place", () => {
    const t = nearlyOver({ bids: { p1: 4, p2: 3, p3: 3, p4: 2 }, won: { p1: 3, p2: 4, p3: 3, p4: 1 }, scores: [190, 230] });
    // 190 + 71 against 230 + 50: both are past 250.
    expect(viewOf(t).summary).toMatchObject({ last: true, outcome: "{p2} and {p4} win, 280 to 261" });
    expect(t.over).toBe(false);
    t.pass();
    expect(t.table.results).toEqual({
      headline: "Bo and Dee win, 280 to 261",
      places: [
        { id: "p2", place: 1, score: 280 },
        { id: "p4", place: 1, score: 280 },
        { id: "p1", place: 3, score: 261 },
        { id: "p3", place: 3, score: 261 },
      ],
    });
  });

  it("stops after one hand if that is all they want, even at a tie", () => {
    const t = nearlyOver({ bids: { p1: 4, p2: 3, p3: 4, p4: 5 }, won: { p1: 3, p2: 4, p3: 3, p4: 1 } }, { target: 1 });
    // 8 bid and 8 won against 8 bid and 5 won.
    expect(viewOf(t)).toMatchObject({ target: null, summary: { last: true } });
    t.pass();
    expect(t.table.results!.headline).toBe("Ana and Cy win, 80 to minus 80");

    // 70 before it and 8 bid and won: 150. Nothing before it, 5 bid and won, and a nil: 150.
    const level = nearlyOver({ bids: { p1: 5, p2: 5, p3: 3, p4: 0 }, won: { p1: 3, p2: 5, p3: 3, p4: 0 }, scores: [70, 0] }, { target: 1 });
    level.pass();
    expect(level.table.results!.headline).toBe("A tie at 150");
    expect(level.table.results!.places.map((p) => p.place)).toEqual([1, 1, 1, 1]);
  });

  it("says why a match is over that nobody has reached 250 in", () => {
    // Minus 130 and a missed bid of 8 against 40 and 5 made.
    const t = nearlyOver({ bids: { p1: 4, p2: 3, p3: 4, p4: 2 }, won: { p1: 2, p2: 4, p3: 3, p4: 2 }, scores: [-130, 40] });
    expect(viewOf(t).floor).toBe(-200);
    expect(viewOf(t).summary).toMatchObject({ last: true, outcome: "{p1} and {p3} have sunk to minus 210, and that ends it. {p2} and {p4} win with 91." });
    t.pass();
    expect(t.table.results!.headline).toBe("Bo and Dee win, 91 to minus 210");
  });

  it("gives the hub each side's points for both partners", () => {
    const t = nearlyOver({ bids: { p1: 4, p2: 3, p3: 3, p4: 2 }, won: { p1: 3, p2: 4, p3: 3, p4: 1 }, scores: [100, 40] });
    expect(t.view(null).seats.map((s) => s.score)).toEqual([171, 90, 171, 90]);
  });

  it("plays one more hand when both sides are past the target and level", () => {
    const t = nearlyOver({ bids: { p1: 5, p2: 5, p3: 3, p4: 0 }, won: { p1: 3, p2: 5, p3: 3, p4: 0 }, scores: [270, 200] });
    expect(viewOf(t).summary).toMatchObject({ last: false, outcome: "All square on 350. One more hand decides it." });
    t.pass();
    expect(viewOf(t).hand).toBe(2);
  });
});

/* ------------------------------------------------------------------ */

describe("time", () => {
  /** Lets the clock run out while everybody is awake and nobody does anything. */
  const runOut = (t: TestTable) => {
    const step = t.step;
    for (let i = 0; i < 5 && t.step === step; i++) t.pass();
  };

  it("lets people think unless the host wants a clock", () => {
    const t = sit();
    t.pass();
    expect(t.table.clock).toBeNull();
  });

  it("bids and plays for whoever runs out of time, but never promises nil for them", () => {
    const t = sit({ options: { clock: 25 } });
    t.pass();
    const s = stateOf(t);
    expect(t.table.clock!.total).toBe(25_000);
    s.hands.p2 = cards("2S 3S 2H 3H 4H 5H 2C 3C 4C 5C 2D 3D 4D");
    expect(chooseMove(viewOf(t, "p2"), "p2")).toEqual({ type: "bid", tricks: 0 });
    runOut(t);
    expect(viewOf(t).seats[1].bid).toBe(1);
    expect(viewOf(t).news.at(-1)!.text).toBe("The table bids 1 for {p2}");
    for (let i = 0; i < 3; i++) runOut(t);
    expect(viewOf(t).phase).toBe("ready");
    runOut(t);
    expect(viewOf(t).phase).toBe("play");
    runOut(t);
    expect(viewOf(t).trick).toHaveLength(1);
    expect(viewOf(t).news.at(-1)!.text).toMatch(/^The table plays the .+ for \{p2\}$/);
  });

  it("doesn't promise nil for a phone that has gone to sleep or home, but lets a computer player do it", () => {
    const weak = "2S 3S 2H 3H 4H 5H 2C 3C 4C 5C 2D 3D 4D";
    const asleep = sit();
    asleep.pass();
    stateOf(asleep).hands.p2 = cards(weak);
    asleep.asleep.add("p2");
    asleep.pass();
    expect(viewOf(asleep).seats[1].bid).toBe(1);

    const left = sit();
    left.pass();
    stateOf(left).hands.p2 = cards(weak);
    left.leave("p2");
    left.pass();
    expect(viewOf(left).seats[1].bid).toBe(1);

    const computer = sit({ people: 1 });
    computer.pass();
    stateOf(computer).hands.b1 = cards(weak);
    const skipped = structuredClone(computer.table);
    computer.pass();
    expect(viewOf(computer).seats[1].bid).toBe(0);
    // The host may press Skip on a computer player too, and then the line has to say nil as well.
    computer.table = skipped;
    computer.skip();
    expect(lastLine(computer).text).toBe("The table bids nil for {b1}. Not a single trick, they promise.");
  });

  it("gets through every phase on nothing but Skip", () => {
    const t = sit({ options: { target: 1 } });
    const phases = new Set<string>();
    for (let i = 0; i < 200 && !t.over; i++) {
      phases.add(viewOf(t).phase);
      const step = t.step;
      t.skip();
      expect(t.step).not.toBe(step);
    }
    expect([...phases]).toEqual(["deal", "bid", "ready", "play", "trick", "last", "score"]);
    expect(t.over).toBe(true);
  });

  it("finishes the match when every phone has gone to sleep", () => {
    const t = sit({ seed: 3 });
    for (const id of PLAYERS) t.asleep.add(id);
    for (let i = 0; i < 6000 && !t.over; i++) t.pass();
    expect(t.over).toBe(true);
  });
});

/* ------------------------------------------------------------------ */

describe("computer players", () => {
  const bid = (hand: string, change: Partial<State> = {}) => {
    const t = position({ p1: hand, p2: "", p3: "", p4: "" }, { phase: "bid", bids: {}, won: { p1: 0, p2: 0, p3: 0, p4: 0 }, ...change });
    return chooseMove(viewOf(t, "p1"), "p1");
  };
  const card = (t: TestTable) => {
    const me = stateOf(t).turn;
    const move = chooseMove(viewOf(t, me), me);
    return move?.type === "play" ? move.card : null;
  };

  it("bids what the hand is worth", () => {
    expect(bid("AS KS QS JS TS AH KH 2H AC KC 2C AD 2D")).toEqual({ type: "bid", tricks: 10 });
    expect(bid("4S 3S 2S KH 7H 6H 5H AC TC 9C QD JD 8D")).toEqual({ type: "bid", tricks: 2 });
  });

  it("bids nil on a hand full of nothing, unless the partner has done so already", () => {
    const nothing = "3S 2S 7H 5H 3H 2H 8C 6C 4C 2C 9D 5D 3D";
    expect(bid(nothing)).toEqual({ type: "bid", tricks: 0 });
    expect(bid(nothing, { bids: { p3: 0 } })).toEqual({ type: "bid", tricks: 1 });
    expect(bid(nothing.replace("3S", "AS"))).not.toEqual({ type: "bid", tricks: 0 });
  });

  it("leaves a trick to a partner who has already won it", () => {
    const trick = [{ seat: "p4", card: "4H" }, { seat: "p1", card: "KH" }, { seat: "p2", card: "3H" }];
    const t = position({ p1: "2C 3C 4C", p2: "5C 9C 3D", p3: "AH 2H 4D 5D", p4: "6C 8D 7D" }, { turn: "p3", trick, won: { p1: 1, p2: 3, p3: 1, p4: 4 } });
    expect(card(t)).toBe("2H");
    // The same without hearts: no need to trump it.
    stateOf(t).hands.p3 = cards("AS 2S 4D 5D");
    expect(card(t)).toBe("4D");
  });

  it("takes a trick its side needs, with the cheapest card that does it", () => {
    const trick = [{ seat: "p2", card: "9H" }, { seat: "p3", card: "2H" }, { seat: "p4", card: "TH" }];
    const t = position({ p1: "AH JH 3H 2C", p2: "4C 5C 6C", p3: "7C 8C 9C", p4: "TC JC QC" }, { trick, won: { p1: 2, p2: 3, p3: 1, p4: 3 } });
    expect(card(t)).toBe("JH");
    // No hearts left: the lowest spade is enough.
    stateOf(t).hands.p1 = cards("QS 3S 2C 2D");
    expect(card(t)).toBe("3S");
  });

  it("keeps out of the way once its bid is home", () => {
    const trick = [{ seat: "p2", card: "9H" }, { seat: "p3", card: "2H" }, { seat: "p4", card: "TH" }];
    const t = position({ p1: "AH 8H 3H 2C", p2: "4C 5C 6C", p3: "7C 8C 9C", p4: "TC JC QC" }, { trick, won: { p1: 5, p2: 3, p3: 1, p4: 0 }, bids: { p1: 3, p2: 2, p3: 3, p4: 1 } });
    expect(card(t)).toBe("8H");
  });

  it("doesn't trump a trick its partner has already won, not even with a small spade", () => {
    const trick = [{ seat: "p2", card: "9C" }, { seat: "p3", card: "4S" }, { seat: "p4", card: "KC" }];
    const t = position({ p1: "9S 7S QD 8D", p2: "2H 3H 4H", p3: "5H 6H 7H", p4: "9H TH JH" }, { trick, bids: { p1: 1, p2: 3, p3: 5, p4: 3 }, won: { p1: 1, p2: 2, p3: 2, p4: 4 } });
    expect(card(t)).toBe("8D");
  });

  it("goes after the other side's bid when its own is lost", () => {
    // Everybody bid too much: p1's side needs 6 of the last 5, the others 2.
    const trick = [{ seat: "p2", card: "9H" }, { seat: "p3", card: "2H" }, { seat: "p4", card: "TH" }];
    const change = { trick, bids: { p1: 5, p2: 4, p3: 5, p4: 2 }, won: { p1: 2, p2: 3, p3: 2, p4: 1 } };
    const t = position({ p1: "JH 3H 2C 3C 4C", p2: "5C 6C 7C 8C", p3: "9C TC JC QC", p4: "2D 3D 4D 5D" }, change);
    expect(viewOf(t).sides.map((s) => s.state)).toEqual(["lost", "open"]);
    expect(card(t)).toBe("JH");
    // Once they have theirs, every trick they get is a bag.
    stateOf(t).bids = { p1: 5, p2: 2, p3: 5, p4: 2 };
    expect(card(t)).toBe("3H");
  });

  it("ducks as high as it can on its own nil, and climbs over a partner who is stuck on theirs", () => {
    const own = position(
      { p1: "KH 9H 3H 2C", p2: "4C 5C 6C", p3: "7C 8C 9C", p4: "TC JC QC" },
      { trick: [{ seat: "p4", card: "TH" }], bids: { p1: 0, p2: 3, p3: 4, p4: 3 }, won: { p1: 0, p2: 3, p3: 3, p4: 3 } },
    );
    expect(card(own)).toBe("9H");
    const partners = position(
      { p1: "KH 9H 3H 2C", p2: "4C 5C 6C", p3: "7C 8C 9C", p4: "TC JC QC" },
      { trick: [{ seat: "p2", card: "4H" }, { seat: "p3", card: "TH" }, { seat: "p4", card: "5H" }], bids: { p1: 4, p2: 3, p3: 0, p4: 3 }, won: { p1: 6, p2: 2, p3: 0, p4: 1 } },
    );
    expect(card(partners)).toBe("KH");
  });

  it("makes most of its bids and most of its nils", () => {
    const count = { bids: 0, made: 0, nils: 0, kept: 0 };
    for (let seed = 1; seed <= 80; seed++) {
      const t = sit({ seed, people: 1, options: { target: 1 } }).play();
      for (const sum of viewOf(t).summary!.sides) {
        count.bids++;
        count.made += Number(sum.made);
        count.nils += sum.nils.length;
        count.kept += sum.nils.filter((n) => n.made).length;
      }
    }
    expect(count.made / count.bids).toBeGreaterThan(0.75);
    expect(count.kept / count.nils).toBeGreaterThan(0.6);
  });
});

/** Bids a sensible number, then plays anything that is allowed. */
function careless(view: View, rng: () => number): Move {
  const me = view.me!;
  return view.phase === "bid" ? { type: "bid", tricks: me.guess! } : { type: "play", card: me.legal[Math.floor(rng() * me.legal.length)] };
}

describe("computer players against somebody who plays any card they may", () => {
  it("win nearly always", () => {
    const rng = seededRng(5);
    let won = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const t = sit({ seed, gameNo: seed, options: { target: 1 } });
      while (!t.over) {
        const [me] = rules.waiting(stateOf(t));
        // The careless pair changes sides from match to match.
        if (me && (PLAYERS.indexOf(me as "p1") + seed) % 2) t.move(me, careless(viewOf(t, me), rng));
        else if (t.answer() === 0) t.pass();
      }
      won += Number(t.table.results!.places[0].id === PLAYERS[seed % 2]);
    }
    expect(won).toBeGreaterThan(30);
  });
});

/* ------------------------------------------------------------------ */

describe("whole matches", () => {
  const whole = pack().sort().join(" ");

  /** Calls `check` before every move and every turned page. */
  function follow(t: TestTable, check: (s: State) => void): void {
    for (let i = 0; i < 6000 && !t.over; i++) {
      check(stateOf(t));
      if (t.answer() === 0) t.pass();
    }
    check(stateOf(t));
    expect(t.over).toBe(true);
  }

  it("has every card exactly once, all the time, for a few hundred matches", () => {
    for (let seed = 1; seed <= 200; seed++) {
      // Computer players are the ones who bid nil, so there are some at most tables.
      const t = sit({ seed, people: 1 + (seed % 4), gameNo: seed, options: { target: seed % 10 ? 1 : 250 } });
      follow(t, (s) => {
        const all = [...Object.values(s.hands).flat(), ...s.trick.map((p) => p.card), ...s.gone];
        if (all.sort().join(" ") !== whole) throw new Error(`the pack is wrong at ${t.step}: ${all.join(" ")}`);
        const taken = Object.values(s.won).reduce((a, b) => a + b, 0);
        if (taken !== (s.gone.length + (s.phase === "trick" ? 4 : 0)) / 4) throw new Error(`${taken} tricks at ${t.step}`);
      });
      const s = stateOf(t);
      // The sheet adds up to the score, and thirteen tricks were won in the last hand.
      for (const side of [0, 1] as const) expect(s.sheet.reduce((sum, h) => sum + h.points[side], 0)).toBe(s.scores[side]);
      expect(s.sums![0].won + s.sums![1].won).toBe(13);
      const scores = t.table.results!.places.map((p) => p.score!);
      expect(scores[0]).toBe(Math.max(...s.scores));
      expect(scores[0]).toBe(scores[1]);
    }
  });

  it("never gives a moment the label of an earlier one", () => {
    const t = sit({ seed: 12 }).play();
    expect(new Set(t.steps).size).toBe(t.steps.length);
  });
});

/* ------------------------------------------------------------------ */

describe("secrets", () => {
  /** Every card named anywhere in a view, in the data or in words. */
  function named(view: View): Set<Card> {
    const text = JSON.stringify(view);
    const found = new Set(text.match(/\b[2-9TJQKA][SHDC]\b/g) ?? []);
    const ranks = ["two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "jack", "queen", "king", "ace"];
    for (const [, rank, suit] of text.matchAll(/\bthe (\w+) of (spades|hearts|clubs|diamonds)\b/g)) {
      found.add(`${"23456789TJQKA"[ranks.indexOf(rank)]}${suit[0].toUpperCase()}`);
    }
    return found;
  }

  it("shows nobody a card they shouldn't see, and nothing that depends on one", () => {
    const rng = seededRng(99);
    for (let seed = 1; seed <= 12; seed++) {
      const t = sit({ seed, gameNo: seed, options: { target: 1 } });
      for (let i = 0; i < 400 && !t.over; i++) {
        for (const me of [null, ...PLAYERS]) {
          const s = stateOf(t);
          const mine = me ? s.hands[me] : [];
          const view = viewOf(t, me);
          expect(view.me?.hand.length ?? 0).toBe(mine.length);
          for (const c of named(view)) {
            const seen = mine.includes(c) || s.gone.includes(c) || s.trick.some((p) => p.card === c);
            if (!seen) throw new Error(`${me ?? "the TV"} can see ${c} at ${t.step}`);
          }
          // Deal the cards this screen can't see all over again: it mustn't notice.
          const saved = structuredClone(t.table);
          const others = PLAYERS.filter((id) => id !== me);
          const hidden = shuffled(others.flatMap((id) => s.hands[id]), rng);
          for (const id of others) stateOf(t).hands[id] = hidden.splice(0, s.hands[id].length);
          expect(viewOf(t, me)).toEqual(view);
          t.table = saved;
        }
        if (t.answer() === 0) t.pass();
      }
    }
  });

  it("holds a hand the way people do: spades first, high to low", () => {
    const t = position({ p1: "2D AH 3S KS 9C TH", p2: "", p3: "", p4: "" });
    expect(viewOf(t, "p1").me!.hand).toEqual(["KS", "3S", "AH", "TH", "9C", "2D"]);
    expect(viewOf(t, "p1").me!.hand.map(suitOf).join("")).toBe("SSHHCD");
  });

  it("gives nothing to somebody who only watches, and no hand to the TV", () => {
    const t = sit();
    expect(viewOf(t, "p9")).toBeNull();
    expect(viewOf(t).me).toBeUndefined();
  });
});

describe("without a TV", () => {
  /** What each phase of a match set the clock to, in seconds, and whether the hub took it for something to read. */
  function clocks(pocket: boolean) {
    const seen: Record<string, { seconds: Set<number>; reading: Set<boolean> }> = {};
    let ending: string | undefined;
    for (let seed = 1; seed <= 6; seed++) {
      const t = new TestTable(meta, rules, { people: 4, seed, options: { target: 150 }, pocket });
      for (let i = 0; i < 2000 && !t.over; i++) {
        const s = stateOf(t);
        if (!rules.waiting(s).length && t.table.clock) {
          const at = (seen[s.phase] ??= { seconds: new Set(), reading: new Set() });
          at.seconds.add(t.table.clock.total / 1000);
          at.reading.add(!!t.table.clock.reading);
          if (s.ending) ending = s.phase;
        }
        if (t.answer() === 0) t.pass();
      }
      expect(t.over).toBe(true);
    }
    return { seen, ending };
  }

  it("holds every moment a little longer, and only the scores until people have read them", () => {
    const [tv, alone] = [clocks(false).seen, clocks(true)];
    for (const phase of ["deal", "ready", "trick", "last"]) {
      expect(Math.min(...alone.seen[phase].seconds)).toBeGreaterThan(Math.min(...tv[phase].seconds));
      expect([...alone.seen[phase].reading]).toEqual([false]);
    }
    expect([...alone.seen.score.reading]).toEqual([true]);
    // The last hand too: the hub's own ending only comes after it.
    expect(alone.ending).toBe("score");
  });

  it("gives a bid that can't be made any more time to sink in", () => {
    const { seen } = clocks(true);
    expect([...seen.trick.seconds].sort()).toEqual(expect.arrayContaining([2.8, 4.2]));
  });

  it("changes nothing for a table with one", () => {
    const { seen } = clocks(false);
    expect([seen.deal, seen.ready, seen.last, seen.score].map((x) => [...x.seconds])).toEqual([[2], [3], [1], [10]]);
    for (const n of seen.trick.seconds) expect([2.2, 4.5]).toContain(n);
  });
});
