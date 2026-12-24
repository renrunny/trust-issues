/** Spades: the rules one by one, sums worked out by hand, whole matches, and what nobody may see. */

import { describe, expect, it } from "vitest";
import { pack, shuffled, suitOf, type Card } from "@/cards/cards";
import { seededRng } from "@/game/rng";
import { chooseMove } from "@/games/spades/bot";
import { endingOf, scoreSide } from "@/games/spades/engine";
import meta from "@/games/spades/meta";
import rules, { type State, type View } from "@/games/spades/rules";
import type { Options, PlayerId } from "@/hub/contract";
import { TestTable } from "../hub/harness";

const PLAYERS = ["p1", "p2", "p3", "p4"] as const;
type Hands = Record<(typeof PLAYERS)[number], string>;

const cards = (text: string): Card[] => text.split(" ").filter(Boolean);

function sit(opts: { seed?: number; options?: Options; gameNo?: number; people?: number } = {}): TestTable {
  return new TestTable(meta, rules, { people: 4, ...opts });
}

const stateOf = (t: TestTable) => t.table.state as State;
const viewOf = (t: TestTable, me: PlayerId | null = null) => t.view(me).view as View;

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

/** Everybody bids in turn, starting to the left of the dealer. */
function bidAll(t: TestTable, bids: Record<PlayerId, number>): void {
  while (stateOf(t).phase === "bid") {
    const me = stateOf(t).turn;
    t.move(me, { type: "bid", tricks: bids[me] });
  }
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
    expect(rules.waiting(t.table.state)).toEqual(["p2"]);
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

    // The dealer has spoken last, and the seat to their left leads.
    expect(viewOf(t)).toMatchObject({ phase: "play", turn: "p2", trickNo: 1 });
    expect(viewOf(t).sides.map((s) => [s.bid, s.need, s.state])).toEqual([[5, 5, "open"], [6, 6, "open"]]);
    expect(refused(t, "p2", { type: "bid", tricks: 1 })).toBe("The bids are in. Play a card.");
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
      say: "Follow hearts. To beat: the king of hearts.",
    });
    expect(refused(t, "p2", { type: "play", card: "AS" })).toBe("You have to follow hearts.");
    expect(refused(t, "p2", { type: "play", card: "2C" })).toBe("You don't have that card. Pick one from your hand.");
    expect(refused(t, "p3", { type: "play", card: "2D" })).toBe("Not yet. It's Bo's turn.");
    play(t, "p2", "5H");
    // No hearts: anything goes, a spade included.
    expect(viewOf(t, "p3").me!.legal).toEqual(["4S", "3D", "2D"]);
    expect(viewOf(t, "p3").me!.say).toBe("You have no hearts. Play any card. Your partner is ahead with the king of hearts.");
    play(t, "p3", "2D");
    expect(viewOf(t).seats[2].out).toEqual(["H"]);
    expect(viewOf(t).broken).toBe(false);
  });

  it("keeps spades locked until one has been thrown on another suit", () => {
    const t = position({ p1: "KS KH 2C", p2: "5H 9C 3C", p3: "2S 3D 4D", p4: "9H 8H 3H" });
    expect(viewOf(t, "p1").me).toMatchObject({ legal: ["KH", "2C"], say: "You lead. Anything but spades." });
    expect(refused(t, "p1", { type: "play", card: "KS" })).toBe("Spades are locked until somebody throws one on another suit. Lead something else.");
    play(t, "p1", "KH");
    play(t, "p2", "5H");
    play(t, "p3", "2S");
    expect(viewOf(t).broken).toBe(true);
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
    // p2 to p4 hold no hearts unless they play one.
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
    expect(rules.waiting(t.table.state)).toEqual([]);
    expect(refused(t, "p1", { type: "play", card: "2C" })).toBe("One moment. Nobody plays just now.");
    t.pass();
    expect(viewOf(t)).toMatchObject({ phase: "last", trickNo: 13, turn: null });
    const steps = new Set([t.step]);
    for (let i = 0; i < 4; i++) {
      expect(t.table.clock!.total).toBe(1000);
      t.pass();
      steps.add(t.step);
    }
    expect(steps.size).toBe(5);
    expect(viewOf(t)).toMatchObject({ phase: "trick", winning: { seat: "p2", card: "9C" } });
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
    expect(viewOf(t).news.slice(-2).map((n) => n.text)).toEqual(["{p3} takes the trick, and there goes the nil", "{p2} and {p4} can't make their 5 any more"]);
    t.pass();
    expect(viewOf(t).highlight).toBeNull();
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
        { text: "That makes 10 bags", points: -100 },
      ],
    });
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
  function nearlyOver(change: Partial<State>, options: Options = {}): TestTable {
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

    // 7 won against 5 bid: 52. The other way round: 50 and two nil points short of it.
    const level = nearlyOver({ bids: { p1: 5, p2: 5, p3: 3, p4: 0 }, won: { p1: 3, p2: 5, p3: 3, p4: 0 }, scores: [70, 0] }, { target: 1 });
    level.pass();
    expect(level.table.results!.headline).toBe("A tie at 150");
    expect(level.table.results!.places.map((p) => p.place)).toEqual([1, 1, 1, 1]);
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
    t.pass();
    expect(viewOf(t).seats[1].bid).toBe(1);
    expect(viewOf(t).news.at(-1)!.text).toBe("The table bids 1 for {p2}");
    for (let i = 0; i < 3; i++) t.pass();
    expect(viewOf(t).phase).toBe("play");
    t.pass();
    expect(viewOf(t).trick).toHaveLength(1);
    expect(viewOf(t).news.at(-1)!.text).toMatch(/^The table plays the .+ for \{p2\}$/);
  });

  it("finishes the match when every phone has gone to sleep", () => {
    const t = sit({ seed: 3 });
    for (const id of PLAYERS) t.asleep.add(id);
    // With nothing due, it takes a moment before the hub notices that somebody is asleep.
    for (let i = 0; i < 6000 && !t.over; i++) if (!t.pass()) t.now += 16_000;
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
    const t = position(
      { p1: "KH 2C 3C", p2: "5H 9C 3D", p3: "AH 2H 4D", p4: "9H 8D 7D" },
      { turn: "p3", trick: [{ seat: "p1", card: "QH" }, { seat: "p2", card: "3H" }], won: { p1: 1, p2: 3, p3: 1, p4: 4 } },
    );
    stateOf(t).hands.p4 = cards("9H 8D 7D");
    stateOf(t).trick = [{ seat: "p4", card: "4H" }, { seat: "p1", card: "KH" }, { seat: "p2", card: "3H" }];
    expect(card(t)).toBe("2H");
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
    for (let seed = 1; seed <= 150; seed++) {
      const t = sit({ seed, options: { target: 1 } }).play();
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
      const t = sit({ seed, gameNo: seed, options: { target: seed % 4 ? 1 : 250 } });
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

  it("gives somebody who only watches the TV's view", () => {
    const t = sit();
    expect(viewOf(t, "p9")).toEqual(viewOf(t));
    expect(viewOf(t).me).toBeUndefined();
  });
});
