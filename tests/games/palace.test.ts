import { describe, expect, it, vi } from "vitest";
import { without, type Card } from "@/cards/cards";
import { pickOne, seededRng, shuffle, type Rng } from "@/game/rng";
import { blindSlots, fitting, goalFor, MOST_ROUNDS, packFor, stageOf } from "@/games/palace/engine";
import meta from "@/games/palace/meta";
import { alikeOnTop, burns, goesOn, whatFits } from "@/games/palace/ranks";
import rules, { type Laid, type Move, type State, type View } from "@/games/palace/rules";
import { fullOptions } from "@/games/registry";
import { isRefusal, type Options, type PlayerId, type Table } from "@/hub/contract";
import { TestTable } from "../hub/harness";

// Whole matches take a while on a busy machine.
vi.setConfig({ testTimeout: 60_000 });

/** A table of people without computer players and without a TV. p1 deals. */
function table(opts: { people?: number; options?: Options; seed?: number; gameNo?: number } = {}): TestTable {
  return new TestTable(meta, rules, { people: 3, bots: 0, pocket: true, ...opts });
}

const stateOf = (t: TestTable) => t.table.state as State;
const viewOf = (t: TestTable, me: PlayerId | null = null) => t.view(me).view as View;
const mineOf = (t: TestTable, me: PlayerId) => viewOf(t, me).mine!;
const waitingFor = (t: TestTable) => rules.waiting(stateOf(t));
const lines = (t: TestTable) => stateOf(t).news.map((x) => x.text);
const lastLine = (t: TestTable) => lines(t).at(-1);
const present = (cards: readonly (Card | null)[]): Card[] => cards.filter((c) => c !== null);

/** Everything in play, wherever it is. */
const everyCard = (s: State): Card[] => [
  ...s.stock,
  ...Object.values(s.hands).flat(),
  ...present(Object.values(s.up).flat()),
  ...present(Object.values(s.down).flat()),
  ...s.pile.flatMap((x) => x.cards),
  ...s.burned,
  ...(s.flip ? [s.flip.card] : []),
];

/** Whether these are all the cards of the pack, each of them once. */
const isWhole = (cards: readonly Card[], whole: ReadonlySet<Card>): boolean => cards.length === whole.size && new Set(cards).size === whole.size && cards.every((c) => whole.has(c));

/** What one player has in front of them, written short: "9H" face up, "?QS" face down. */
interface Set3 {
  hand?: Card[];
  up?: Card[];
  down?: Card[];
}
const three = (cards: Card[] = []): (Card | null)[] => [...cards, null, null, null].slice(0, 3);

/**
 * A hand laid out on purpose, with p1 to move. The pile is a list of cards, or
 * of plays. What isn't mentioned is burned, so that there is nothing to draw,
 * unless `stock` says how many cards there are.
 */
function position(o: { seats: Set3[]; pile?: (Card | Card[])[]; stock?: Card[]; options?: Options } & Partial<Pick<State, "turn" | "round" | "out" | "goal">>): TestTable {
  const { seats, pile = [], stock = [], options, ...rest } = o;
  const t = table({ people: seats.length, options });
  const s = stateOf(t);
  const laid: Laid[] = pile.map((x) => ({ seat: s.order.at(-1)!, cards: typeof x === "string" ? [x] : x, from: "hand" }));
  const used = [...seats.flatMap((x) => [...(x.hand ?? []), ...(x.up ?? []), ...(x.down ?? [])]), ...laid.flatMap((x) => x.cards), ...stock];
  const by = <X,>(f: (x: Set3) => X) => Object.fromEntries(s.order.map((id, i) => [id, f(seats[i])]));
  t.table.state = {
    ...s,
    phase: "play",
    turn: "p1",
    hands: by((x) => [...(x.hand ?? [])]),
    up: by((x) => three(x.up)),
    down: by((x) => three(x.down)),
    stock: [...stock],
    burned: without(packFor(seats.length), used),
    pile: laid,
    ...rest,
  } satisfies State;
  t.table.clock = null;
  return t;
}

const play = (t: TestTable, ...cards: Card[]) => t.move(stateOf(t).turn, { type: "play", cards });
const turnOver = (t: TestTable, slot: number) => t.move(stateOf(t).turn, { type: "flip", slot });

/** Lets the pacing run until this phase has come. */
function until(t: TestTable, phase: State["phase"]): TestTable {
  for (let i = 0; i < 50 && stateOf(t).phase !== phase; i++) t.pass();
  expect(stateOf(t).phase).toBe(phase);
  return t;
}

function refusal(t: TestTable, me: PlayerId, move: unknown): string {
  const before = JSON.stringify(t.table.state);
  const res = t.move(me, move, { quiet: true });
  expect(JSON.stringify(t.table.state)).toBe(before);
  return res.ok ? "it was allowed" : res.message;
}

/** Somebody with plenty of cards left, to play against. */
const BUSY: Set3 = { hand: ["4S", "5S", "KS"], up: ["6S", "8S", "9S"], down: ["JS", "QS", "AS"] };
const BUSY2: Set3 = { hand: ["4C", "5C", "KC"], up: ["6C", "8C", "9C"], down: ["JC", "QC", "AC"] };

describe("what goes on what", () => {
  it("takes the same rank or a higher one", () => {
    expect(["8H", "9H", "JH", "AH"].map((c) => goesOn(c, "9", false))).toEqual([false, true, true, true]);
    expect(["KH", "AH", "3H"].map((c) => goesOn(c, "A", false))).toEqual([false, true, false]);
    expect(goesOn("3H", null, false)).toBe(true);
  });

  it("takes twos and tens anywhere, and anything on a two", () => {
    for (const top of ["3", "7", "K", "A"] as const) expect([goesOn("2H", top, false), goesOn("TH", top, false)]).toEqual([true, true]);
    for (const card of ["3H", "7H", "AH", "2S"]) expect(goesOn(card, "2", false)).toBe(true);
  });

  it("wants a seven or lower on a seven, by the house rule only", () => {
    expect(["3H", "7H", "8H", "AH"].map((c) => goesOn(c, "7", true))).toEqual([true, true, false, false]);
    expect(["3H", "7H", "8H", "AH"].map((c) => goesOn(c, "7", false))).toEqual([false, true, true, true]);
    expect([goesOn("2H", "7", true), goesOn("TH", "7", true)]).toEqual([true, true]);
    expect(goesOn("8H", "6", true)).toBe(true);
  });

  it("burns with a ten and with four of a kind lying on each other", () => {
    expect(burns(["3H", "TH"])).toBe(true);
    expect(burns(["9H", "9S", "9C", "9D"])).toBe(true);
    expect(burns(["9H", "9S", "KH", "9C", "9D"])).toBe(false);
    expect(burns(["2H", "2S", "2C", "2D"])).toBe(true);
    // Somebody's two in between, and they have to start counting again.
    expect(burns(["9H", "9S", "2D", "9C", "9D"])).toBe(false);
    // With two packs there can be more of them.
    expect(burns(["9H", "9H'", "9S", "9C", "9D"])).toBe(true);
    expect(burns([])).toBe(false);
    expect(alikeOnTop(["9H", "KH", "KS"])).toBe(2);
  });

  it("says what fits in words", () => {
    expect([whatFits("9", false), whatFits("J", false), whatFits("K", false), whatFits("A", false)]).toEqual(["a nine or higher", "a jack or higher", "a king or an ace", "an ace"]);
    expect([whatFits("Q", false), whatFits("2", false), whatFits(null, false), whatFits("7", true)]).toEqual(["a queen or higher", null, null, "a seven or lower"]);
  });
});

describe("dealing", () => {
  it("gives everybody three down, three up and three to hold, at every size of table", () => {
    for (let people = 2; people <= 8; people++) {
      const s = stateOf(table({ people, seed: people }));
      for (const id of s.order) expect([s.down[id].length, s.up[id].length, s.hands[id].length]).toEqual([3, 3, 3]);
      expect(s.stock).toHaveLength((people >= 6 ? 104 : 52) - 9 * people);
      expect(isWhole(everyCard(s), new Set(packFor(people)))).toBe(true);
    }
  });

  it("ends when three are out, or as the host likes", () => {
    expect([2, 3, 4, 5, 8].map((n) => goalFor("three", n))).toEqual([1, 2, 3, 3, 3]);
    expect([2, 4, 8].map((n) => goalFor("last", n))).toEqual([1, 3, 7]);
    expect([2, 4, 8].map((n) => goalFor("first", n))).toEqual([1, 1, 1]);
  });

  it("starts with a deal that everybody watches", () => {
    const t = table();
    expect(viewOf(t)).toMatchObject({ phase: "deal", dealer: "p1", turn: null, stock: 25, pile: [], top: null, burned: 0, prompt: "{p1} is dealing." });
    expect(viewOf(t).players.p2).toMatchObject({ hand: 3, down: [true, true, true], stage: "hand", left: 9, out: null });
    expect(refusal(t, "p1", { type: "arrange", up: stateOf(t).hands.p1 })).toMatch(/still going round/);
    expect(viewOf(table({ gameNo: 2 })).dealer).toBe("p2");
  });
});

describe("arranging", () => {
  /** p1 holds the lowest card. Everybody is about to arrange. */
  function arranging(): TestTable {
    const t = position({
      seats: [
        { hand: ["3H", "AH", "TH"], up: ["4H", "2H", "5H"], down: ["6H", "7H", "8H"] },
        { hand: ["4S", "5S", "KS"], up: ["6S", "8S", "9S"], down: ["JS", "QS", "AS"] },
        { hand: ["4C", "5C", "KC"], up: ["6C", "8C", "9C"], down: ["JC", "QC", "AC"] },
      ],
    });
    t.table.state = { ...stateOf(t), phase: "arrange" };
    return t;
  }

  it("lets everybody swap at the same time, and shows nothing until the last one is ready", () => {
    const t = arranging();
    expect(waitingFor(t)).toEqual(["p1", "p2", "p3"]);
    expect(mineOf(t, "p1")).toMatchObject({ six: ["3H", "4H", "5H", "AH", "2H", "TH"], plan: null, legal: null });
    expect(viewOf(t, "p1").prompt).toMatch(/^Pick three cards to lie face up/);
    const step = t.step;
    const before = lines(t);
    t.move("p1", { type: "arrange", up: ["TH", "2H", "AH"] });
    expect([t.step, lines(t), waitingFor(t)]).toEqual([step, before, ["p2", "p3"]]);
    for (const me of [null, "p2", "p3"]) {
      expect(viewOf(t, me).players.p1.up).toEqual(["4H", "2H", "5H"]);
      expect(JSON.stringify(viewOf(t, me))).not.toMatch(/"TH"|"AH"/);
    }
    expect(viewOf(t, "p1")).toMatchObject({ answered: ["p1"], prompt: "You're ready. You can change it until everybody is.", mine: { plan: ["TH", "2H", "AH"] } });
    t.move("p2", { type: "arrange", up: ["6S", "8S", "9S"] });
    expect(viewOf(t).prompt).toBe("Only {p3} is still swapping.");
    // Thinking again is fine for as long as somebody else is thinking.
    t.move("p1", { type: "arrange", up: ["TH", "2H", "3H"] });
    t.move("p1", { type: "arrange", up: ["TH", "2H", "AH"] });
    t.move("p3", { type: "arrange", up: ["KC", "8C", "9C"] });
    expect(viewOf(t)).toMatchObject({ phase: "ready", starter: "p1", answered: [] });
    // The two that stayed kept their places.
    expect(viewOf(t).players.p1.up).toEqual(["TH", "2H", "AH"]);
    expect(viewOf(t).players.p3.up).toEqual(["KC", "8C", "9C"]);
    expect(mineOf(t, "p1").hand).toEqual(["3H", "4H", "5H"]);
    expect(lastLine(t)).toBe("2 players swapped cards. The lowest card in a hand is a three, so {p1} starts.");
    expect(t.table.clock!.total).toBe(3000);
    t.pass();
    expect(viewOf(t)).toMatchObject({ phase: "play", turn: "p1", prompt: "{p1} starts a new pile." });
  });

  it("wants exactly three of your own cards", () => {
    const t = arranging();
    expect(refusal(t, "p1", { type: "arrange", up: ["TH", "2H"] })).toBe("Exactly three cards lie face up.");
    expect(refusal(t, "p1", { type: "arrange", up: ["TH", "2H", "4S"] })).toBe("Pick three of your own six cards.");
    expect(refusal(t, "p1", { type: "arrange", up: ["TH", "TH", "2H"] })).toBe("Pick three of your own six cards.");
    // Nor one of those that nobody has seen.
    expect(refusal(t, "p1", { type: "arrange", up: ["TH", "2H", "6H"] })).toBe("Pick three of your own six cards.");
    expect(refusal(t, "p1", { type: "play", cards: ["3H"] })).toBe("First everybody gets their cards ready.");
  });

  it("starts with the lowest card in a hand, and of equals with the first from the dealer's left", () => {
    const t = arranging();
    // Everybody keeps what they have, but p1 puts the three on the table: two fours are left, and p2 sits left of the dealer.
    t.move("p1", { type: "arrange", up: ["3H", "4H", "5H"] });
    t.move("p2", { type: "arrange", up: ["6S", "8S", "9S"] });
    t.move("p3", { type: "arrange", up: ["6C", "8C", "9C"] });
    expect(viewOf(t)).toMatchObject({ starter: "p2" });
    expect(viewOf(t, "p2").prompt).toBe("You hold the lowest card, so you start.");
    expect(lastLine(t)).toMatch(/lowest card in a hand is a four, so \{p2\} starts\.$/);
  });

  it("leaves the cards of whoever does nothing as they are", () => {
    const t = arranging();
    for (const p of t.people) t.asleep.add(p.id);
    t.skip();
    t.now += 2000;
    if (stateOf(t).phase === "arrange") t.skip();
    expect(viewOf(t).players.p1.up).toEqual(["4H", "2H", "5H"]);
    expect(lastLine(t)).toMatch(/^Nobody swapped anything\./);
  });
});

describe("playing", () => {
  it("puts down one or more of a rank, and fills the hand up to three", () => {
    const t = position({ seats: [{ hand: ["9H", "9D", "3H"], up: ["AH"], down: ["AD"] }, BUSY, BUSY2], pile: ["7H"], stock: ["JH", "QH", "KH"] });
    expect(viewOf(t, "p1")).toMatchObject({ prompt: "Play a seven or higher.", top: { rank: "7", count: 1, name: "a seven", needs: "a seven or higher", toBurn: 3 } });
    expect(mineOf(t, "p1")).toMatchObject({
      hand: ["3H", "9H", "9D"],
      legal: ["9H", "9D"],
      blocked: { "3H": "Too low. You need a seven or higher." },
      choices: [{ rank: "9", cards: ["9H", "9D"], plays: [{ count: 1, label: "Play a nine" }, { count: 2, label: "Play a pair of nines" }], does: null }],
      flips: null,
      auto: null,
    });
    play(t, "9H", "9D");
    expect(stateOf(t).hands.p1.sort()).toEqual(["3H", "KH", "QH"]);
    expect(mineOf(t, "p1").drew).toEqual(["KH", "QH"]);
    expect(viewOf(t)).toMatchObject({ turn: "p2", stock: 1, pileCount: 3, top: { name: "two nines", count: 2, toBurn: 2 }, prompt: "{p2} needs a nine or higher." });
    expect(viewOf(t).pile.at(-1)).toEqual({ seat: "p1", cards: ["9H", "9D"], from: "hand" });
    expect(lastLine(t)).toBe("{p1} plays a pair of nines.");
    play(t, "KS");
    expect(viewOf(t)).toMatchObject({ stock: 0, turn: "p3" });
    expect(stateOf(t).hands.p2).toHaveLength(3);
    play(t, "KC");
    // Nothing left to draw.
    expect(stateOf(t).hands.p3).toEqual(["4C", "5C"]);
  });

  it("refuses what doesn't fit, and says why", () => {
    const t = position({ seats: [{ hand: ["9H", "JD", "3H"], up: ["AH"] }, BUSY, BUSY2], pile: ["7H"] });
    expect(refusal(t, "p1", { type: "play", cards: ["3H"] })).toBe("Too low. You need a seven or higher.");
    expect(refusal(t, "p1", { type: "play", cards: ["9H", "JD"] })).toBe("Several cards at once have to be of the same rank.");
    expect(refusal(t, "p1", { type: "play", cards: ["AH"] })).toBe("First you play the cards in your hand.");
    expect(refusal(t, "p1", { type: "play", cards: ["9H", "9H"] })).toBe("First you play the cards in your hand.");
    expect(refusal(t, "p1", { type: "flip", slot: 0 })).toBe("Those come last. First you play the cards you can see.");
    expect(refusal(t, "p2", { type: "play", cards: ["KS"] })).toBe("It isn't your turn yet.");
    expect(refusal(t, "p1", { type: "arrange", up: ["9H", "JD", "3H"] })).toBe("It's too late to swap. Everybody was ready.");
    expect(refusal(t, "p1", { type: "play", cards: [] })).toMatch(/didn't make sense/);
  });

  it("starts again from low with a two", () => {
    const t = position({ seats: [{ hand: ["2H", "4H", "3H"] }, BUSY, BUSY2], pile: ["AH"] });
    expect(mineOf(t, "p1").choices).toMatchObject([{ rank: "2", does: "resets" }]);
    play(t, "2H");
    expect(lastLine(t)).toBe("{p1} plays a two. Anything goes again.");
    expect(viewOf(t)).toMatchObject({ turn: "p2", top: { rank: "2", needs: null }, prompt: "{p2} may play anything." });
    expect(viewOf(t, "p2").prompt).toBe("Play anything you like.");
    play(t, "4S");
    expect(viewOf(t).top).toMatchObject({ rank: "4", needs: "a four or higher" });
  });

  it("asks for a seven or lower on a seven, if that is the house rule", () => {
    const t = position({ seats: [{ hand: ["7D", "4H", "3H"] }, BUSY, BUSY2], pile: ["5H"], options: { sevens: true } });
    expect(viewOf(t).ranks).toEqual({ reset: "2", burn: "T", low: "7" });
    play(t, "7D");
    expect(viewOf(t, "p2")).toMatchObject({ prompt: "Play a seven or lower.", mine: { legal: ["4S", "5S"], blocked: { KS: "Too high. You need a seven or lower." } } });
    expect(refusal(t, "p2", { type: "play", cards: ["KS"] })).toBe("Too high. You need a seven or lower.");
    play(t, "4S");
    // After that it goes up again as usual.
    expect(viewOf(t).top!.needs).toBe("a four or higher");
    expect(viewOf(position({ seats: [BUSY, BUSY2], pile: ["7H"] })).ranks.low).toBeNull();
  });

  it("burns the pile with a ten, and whoever did goes again", () => {
    const t = position({ seats: [{ hand: ["TH", "4H", "3H"] }, BUSY, BUSY2], pile: ["KH", "AH"], stock: ["8H", "7H"] });
    expect(mineOf(t, "p1").choices).toMatchObject([{ rank: "T", does: "burns" }]);
    play(t, "TH");
    expect(viewOf(t)).toMatchObject({ phase: "burn", burning: true, turn: "p1", pileCount: 3, burned: stateOf(t).burned.length, prompt: "The pile is gone. {p1} goes again." });
    expect(lastLine(t)).toBe("{p1} burns the pile with a ten.");
    expect(waitingFor(t)).toEqual([]);
    expect(stateOf(t).hands.p1).toHaveLength(3);
    const burned = stateOf(t).burned.length;
    t.pass();
    expect(viewOf(t)).toMatchObject({ phase: "play", turn: "p1", pileCount: 0, top: null, burning: false, burned: burned + 3 });
    expect(viewOf(t, "p1").prompt).toBe("Start a new pile with any card.");
    play(t, "3H");
    expect(lastLine(t)).toBe("{p1} starts a pile with a three.");
  });

  it("burns it with four of a kind too, whoever put them there", () => {
    const seats = [{ hand: ["3H", "3D", "9H"], down: ["AH"] }, BUSY, BUSY2];
    const t = position({ seats, pile: ["2H", "3S", "3C"] });
    expect(mineOf(t, "p1").choices).toMatchObject([{ rank: "3", does: "burns" }, { rank: "9", does: null }]);
    play(t, "3H");
    expect(viewOf(t)).toMatchObject({ phase: "play", turn: "p2", top: { name: "three threes", toBurn: 1 } });
    const four = position({ seats, pile: ["2H", ["3S", "3C"]] });
    play(four, "3H", "3D");
    expect(viewOf(four)).toMatchObject({ phase: "burn", turn: "p1", top: { toBurn: 0 } });
    expect(lastLine(four)).toBe("{p1} plays a pair of threes. Four of a kind burn the pile!");
  });

  it("lets a ten go on an empty table, where it only burns itself", () => {
    const t = position({ seats: [{ hand: ["TH", "5H"] }, BUSY, BUSY2] });
    play(t, "TH");
    expect(lastLine(t)).toBe("{p1} plays a ten on an empty table. That just burns.");
    t.pass();
    expect(viewOf(t)).toMatchObject({ phase: "play", turn: "p1", pileCount: 0 });
    const blind = position({ seats: [{ down: ["TH", "5H"] }, BUSY, BUSY2] });
    turnOver(blind, 0);
    expect(viewOf(blind, "p1")).toMatchObject({ flip: { fits: true }, burning: true });
    blind.pass();
    expect(lastLine(blind)).toBe("A ten on an empty table. That just burns.");
    blind.pass();
    expect(viewOf(blind)).toMatchObject({ phase: "play", turn: "p1" });
  });

  it("draws what there is, and nobody draws who holds three or more", () => {
    const t = position({ seats: [{ hand: ["9H", "9D", "8H", "3H"] }, { hand: ["JS", "4S", "5S", "6S", "7S"] }, BUSY2], pile: ["7H"], stock: ["QH"] });
    play(t, "9H", "9D");
    // Two cards left and one to draw.
    expect(stateOf(t).hands.p1).toEqual(["8H", "3H", "QH"]);
    play(t, "JS");
    expect([viewOf(t).players.p2.hand, viewOf(t).stock]).toEqual([4, 0]);
  });

  it("gives the whole pile to whoever can't play, by itself", () => {
    const t = position({ seats: [{ hand: ["3H", "4H"], up: ["AH"], down: ["AD"] }, BUSY, BUSY2], pile: ["7H", ["KH", "KD"]] });
    expect(waitingFor(t)).toEqual([]);
    expect(t.table.clock).toBeNull();
    expect(viewOf(t, "p1")).toMatchObject({ prompt: "Nothing you have goes on a king. You take the pile.", mine: { auto: "take", legal: null, choices: [] } });
    expect(refusal(t, "p1", { type: "play", cards: ["3H"] })).toBe("Nothing you have fits, so you take the pile.");
    t.skip();
    expect(lastLine(t)).toBe("{p1} has nothing for a king, and takes all 3 cards.");
    expect(viewOf(t)).toMatchObject({ phase: "play", turn: "p2", pile: [], took: { who: "p1", count: 3 }, prompt: "{p2} starts a new pile." });
    expect(mineOf(t, "p1").hand).toEqual(["3H", "4H", "7H", "KH", "KD"]);
    play(t, "4S");
    expect(viewOf(t).took).toBeNull();
  });

  it("says how many that is as people do", () => {
    const line = (...pile: Card[]) => {
      const t = position({ seats: [{ hand: ["3H"] }, BUSY, BUSY2], pile });
      t.skip();
      return lastLine(t);
    };
    expect(line("KH")).toBe("{p1} has nothing for a king, and takes it.");
    expect(line("QH", "KH")).toBe("{p1} has nothing for a king, and takes both cards.");
  });

  it("gives them a moment to see that nothing fits", () => {
    const t = position({ seats: [BUSY, { hand: ["3H"], up: ["AH"] }, BUSY2], pile: ["7H"] });
    play(t, "KS");
    expect(viewOf(t, "p2").mine!.auto).toBe("take");
    expect(t.table.clock!.total).toBe(1800);
    // Everybody sees it coming, and nobody sees why.
    expect(viewOf(t, "p3")).toMatchObject({ stuck: { who: "p2", count: 2, huge: false }, prompt: "{p2} has nothing for a king." });
    expect(JSON.stringify(viewOf(t, "p3"))).not.toContain("3H");
    t.skip();
    expect(viewOf(t).stuck).toBeNull();
  });

  it("gives everybody longer to enjoy a big pile", () => {
    const t = position({ seats: [BUSY, { hand: ["3H"] }, BUSY2], pile: ["4H", "5H", "6H", "7H", "8H", "9H", "JH"] });
    play(t, "KS");
    expect(viewOf(t).stuck).toEqual({ who: "p2", count: 8, huge: true });
    expect(t.table.clock!.total).toBe(3000);
  });
});

describe("the cards on the table", () => {
  it("come after the hand, when there is nothing left to draw", () => {
    const t = position({ seats: [{ hand: ["9H"], up: ["AH", "QH", "QD"], down: ["3H", "4H", "5H"] }, BUSY, BUSY2], pile: ["7H"] });
    play(t, "9H");
    expect(lastLine(t)).toBe("{p1} plays a nine. Now for the face-up cards.");
    expect(viewOf(t).players.p1).toMatchObject({ hand: 0, stage: "up", left: 6 });
    play(t, "KS");
    play(t, "KC");
    expect(mineOf(t, "p1")).toMatchObject({ legal: ["AH"], blocked: { QH: "Too low. You need a king or an ace.", QD: "Too low. You need a king or an ace." } });
    expect(refusal(t, "p1", { type: "play", cards: ["5H"] })).toBe("Pick from your face-up cards.");
    play(t, "AH");
    expect(viewOf(t).players.p1.up).toEqual([null, "QH", "QD"]);
    expect(viewOf(t).pile.at(-1)).toMatchObject({ from: "up" });
  });

  it("go back to being second when the pile has to be taken", () => {
    const t = position({ seats: [{ up: ["3H", "4H", "5H"], down: ["7H"] }, BUSY, BUSY2], pile: ["KH"] });
    t.skip();
    expect(viewOf(t).players.p1).toMatchObject({ hand: 1, stage: "hand", up: ["3H", "4H", "5H"], left: 5 });
  });

  it("are followed by the blind ones, one at a time", () => {
    const t = position({ seats: [{ up: ["QH", "QD"], down: ["3H", "AH", "5H"] }, BUSY, BUSY2], pile: ["7H"] });
    play(t, "QH", "QD");
    expect(lastLine(t)).toBe("{p1} plays a pair of queens. From here on it's blind.");
    expect(viewOf(t).players.p1).toMatchObject({ stage: "down", down: [true, true, true], left: 3 });
    play(t, "KS");
    play(t, "KC");
    expect(waitingFor(t)).toEqual(["p1"]);
    expect(viewOf(t, "p1")).toMatchObject({ prompt: "Turn over one of your face-down cards.", mine: { flips: [0, 1, 2], legal: null, auto: null } });
    expect(refusal(t, "p1", { type: "play", cards: ["AH"] })).toBe("You play blind now. Turn over one of your face-down cards.");
    turnOver(t, 1);
    expect(viewOf(t)).toMatchObject({ phase: "flip", turn: "p1", flip: { who: "p1", slot: 1, card: "AH", fits: true }, pileCount: 5, prompt: "It fits. {p1} is rid of it." });
    expect(lastLine(t)).toBe("{p1} turns over the ace of hearts.");
    expect(t.table.clock!.total).toBe(2600);
    expect(refusal(t, "p1", { type: "flip", slot: 0 })).toBe("One moment. Have a look at the table.");
    t.pass();
    expect(viewOf(t)).toMatchObject({ phase: "play", turn: "p2", flip: null, pileCount: 6 });
    expect(viewOf(t).players.p1.down).toEqual([true, false, true]);
    expect(lastLine(t)).toBe("It fits, and {p1} is through with that one.");
  });

  it("are taken with the pile when they don't fit", () => {
    const t = position({ seats: [{ down: ["3H", "AH", "5H"] }, BUSY, BUSY2], pile: ["7H", "KH"] });
    turnOver(t, 2);
    expect(viewOf(t, "p1")).toMatchObject({ flip: { card: "5H", fits: false }, prompt: "It doesn't fit. You take the pile." });
    t.pass();
    expect(lastLine(t)).toBe("A five doesn't go on a king, so {p1} takes 3 cards.");
    expect(viewOf(t)).toMatchObject({ turn: "p2", pile: [], took: { who: "p1", count: 3 } });
    expect(viewOf(t).players.p1).toMatchObject({ stage: "hand", hand: 3, down: [true, true, false], left: 5 });
    expect(mineOf(t, "p1").hand).toEqual(["5H", "7H", "KH"]);
  });

  it("can burn the pile blind, and then the same player goes again", () => {
    const t = position({ seats: [{ down: ["TH", "AH"] }, BUSY, BUSY2], pile: ["7H", "KH"] });
    turnOver(t, 0);
    expect(viewOf(t)).toMatchObject({ phase: "flip", burning: true });
    t.pass();
    expect(viewOf(t)).toMatchObject({ phase: "burn", turn: "p1" });
    expect(lastLine(t)).toBe("It burns the pile for {p1}.");
    t.pass();
    expect(viewOf(t)).toMatchObject({ phase: "play", turn: "p1", pile: [] });
  });

  it("can be the fourth of a kind, or too high for a low seven", () => {
    const others = [{ hand: ["4S", "KS"] }, { hand: ["4C", "KC"] }];
    const four = position({ seats: [{ down: ["9H", "AH"] }, ...others], pile: ["2H", ["9D", "9C"], "9S"] });
    turnOver(four, 0);
    four.pass();
    expect([lastLine(four), viewOf(four).phase]).toEqual(["It burns the pile for {p1}.", "burn"]);
    // The last of all, and it burns as well: out, and the next one starts on an empty table.
    const last = position({ seats: [{ down: ["9H"] }, ...others], pile: ["2H", ["9D", "9C"], "9S"] });
    turnOver(last, 0);
    last.pass();
    expect(viewOf(last)).toMatchObject({ phase: "out", moment: { who: "p1", place: 1 }, burning: true });
    last.pass();
    expect(viewOf(last)).toMatchObject({ phase: "play", turn: "p2", pile: [] });
    const seven = position({ seats: [{ down: ["KH", "AH"] }, BUSY, BUSY2], pile: ["7H"], options: { sevens: true } });
    turnOver(seven, 0);
    seven.pass();
    expect(lastLine(seven)).toBe("A king doesn't go on a seven, so {p1} takes both.");
  });

  it("turn the last one over by themselves, unless its owner is quicker", () => {
    const start = () => play2(position({ seats: [BUSY, { down: ["QH"] }, BUSY2], pile: ["7H"] }));
    const play2 = (t: TestTable) => (play(t, "KS"), t);
    const t = start();
    expect(waitingFor(t)).toEqual([]);
    expect(t.table.clock!.total).toBe(3000);
    expect(viewOf(t).prompt).toBe("{p2} plays blind, with one card left.");
    expect(viewOf(t, "p2")).toMatchObject({ prompt: "Your last card. Turn it over!", mine: { auto: "flip", flips: [0] } });
    t.pass();
    expect(viewOf(t)).toMatchObject({ phase: "flip", flip: { card: "QH", fits: false } });
    const quick = start();
    turnOver(quick, 0);
    expect(viewOf(quick).phase).toBe("flip");
    // The very last one turns slowly.
    expect(quick.table.clock!.total).toBe(4400);
  });

  it("refuse a place that is empty", () => {
    const t = position({ seats: [{ down: ["3H", "AH"] }, BUSY, BUSY2], pile: ["7H"] });
    expect(refusal(t, "p1", { type: "flip", slot: 2 })).toBe("There is no card there any more.");
    expect(refusal(t, "p1", { type: "flip", slot: 3 })).toMatch(/didn't make sense/);
  });
});

describe("going out", () => {
  it("wins for the first, and the others go on", () => {
    const t = position({ seats: [{ up: ["QH"] }, BUSY, BUSY2], pile: ["7H"] });
    play(t, "QH");
    expect(viewOf(t)).toMatchObject({ phase: "out", moment: { who: "p1", place: 1 }, prompt: "{p1} is out first, and wins." });
    expect(viewOf(t, "p1").prompt).toBe("You are out first. You win!");
    expect(lastLine(t)).toBe("{p1} is out of cards, and wins!");
    expect(viewOf(t).players.p1).toMatchObject({ stage: "out", out: 1, left: 0 });
    expect(t.table.clock!.total).toBe(3400);
    t.pass();
    // The pile stays, and the next one has to beat it.
    expect(viewOf(t)).toMatchObject({ phase: "play", turn: "p2", top: { rank: "Q" }, moment: null });
    play(t, "KS");
    play(t, "KC");
    expect(viewOf(t).turn).toBe("p2");
    expect(refusal(t, "p1", { type: "play", cards: ["3H"] })).toBe("You're out already. Well done.");
  });

  it("comes about by the book, from the last cards in the hand to the last blind one", () => {
    const t = position({ seats: [{ hand: ["5H", "TH"], up: ["9H", "9D"], down: ["3H"] }, { hand: ["9S"], up: ["KS"], down: ["4S", "2S"] }], pile: ["9C"] });
    expect(mineOf(t, "p1").legal).toEqual(["TH"]);
    play(t, "TH");
    t.pass();
    play(t, "5H");
    expect(lastLine(t)).toBe("{p1} starts a pile with a five. Now for the face-up cards.");
    play(t, "9S");
    // Three nines now. The fourth went up in smoke with the ten.
    play(t, "9H", "9D");
    expect(viewOf(t).top).toMatchObject({ name: "three nines", toBurn: 1 });
    play(t, "KS");
    // The last blind card of p1 turns itself over: a three on a king.
    expect(mineOf(t, "p1").auto).toBe("flip");
    t.pass();
    t.pass();
    expect(lastLine(t)).toBe("A three doesn't go on a king, so {p1} takes 6 cards.");
    turnOver(t, 0);
    t.pass();
    expect(viewOf(t).top!.rank).toBe("4");
    play(t, "9S", "9H", "9D");
    t.pass();
    expect(viewOf(t).flip).toMatchObject({ who: "p2", card: "2S", fits: true });
    until(t, "score");
    expect(viewOf(t).summary).toMatchObject({ line: "{p2} wins. {p1} is left with 3 cards.", counted: false });
  });

  it("leaves an empty table behind if it burned the pile", () => {
    const t = position({ seats: [{ up: ["TH"] }, BUSY, BUSY2], pile: ["7H"] });
    play(t, "TH");
    expect(viewOf(t)).toMatchObject({ phase: "out", burning: true });
    t.pass();
    expect(viewOf(t)).toMatchObject({ phase: "play", turn: "p2", pile: [] });
  });

  it("works with a blind card as well", () => {
    const t = position({ seats: [{ down: ["QH"] }, BUSY], pile: ["7H"] });
    turnOver(t, 0);
    t.pass();
    expect(viewOf(t)).toMatchObject({ phase: "out", moment: { who: "p1", place: 1 } });
    t.pass();
    // With two people that was all.
    expect(viewOf(t)).toMatchObject({ phase: "score", summary: { line: "{p1} wins. {p2} is left with 9 cards.", counted: false } });
  });

  it("places everybody by when they were out, and then by their cards", () => {
    const t = position({ seats: [{ up: ["QH"] }, BUSY, { hand: ["4C", "5C"] }, { hand: ["4D", "5D"] }], pile: ["7H"], options: { end: "first" } });
    play(t, "QH");
    until(t, "score");
    expect(viewOf(t).summary!.rows).toEqual([
      { id: "p1", place: 1, out: true, left: 0, hand: 0, up: 0, down: 0 },
      { id: "p3", place: 2, out: false, left: 2, hand: 2, up: 0, down: 0 },
      { id: "p4", place: 2, out: false, left: 2, hand: 2, up: 0, down: 0 },
      { id: "p2", place: 4, out: false, left: 9, hand: 3, up: 3, down: 3 },
    ]);
    // Everybody can read it before the hub takes over: fourteen seconds without a TV.
    expect(waitingFor(t)).toEqual([]);
    expect(t.table.clock).toMatchObject({ total: 14_000, reading: true });
    expect(t.over).toBe(false);
    t.pass();
    expect(t.table.results).toEqual({ places: [{ id: "p1", place: 1 }, { id: "p3", place: 2 }, { id: "p4", place: 2 }, { id: "p2", place: 4 }], headline: "Ana got rid of every card and wins" });
  });

  it("ends the hand when three are out, or goes on until one is left", () => {
    const seats = [{ up: ["QH"] }, BUSY, BUSY2, { hand: ["4D"] }, { hand: ["5D"] }];
    for (const [end, phase] of [["three", "score"], ["last", "play"]] as const) {
      const t = position({ seats, pile: ["7H"], options: { end } });
      t.table.state = { ...stateOf(t), out: ["p4", "p5"], hands: { ...stateOf(t).hands, p4: [], p5: [] }, burned: [...stateOf(t).burned, "4D", "5D"] };
      play(t, "QH");
      expect(lastLine(t)).toBe("{p1} is out too, in third place.");
      t.pass();
      expect(viewOf(t).phase).toBe(phase);
    }
  });

  it("counts the cards when it drags on", () => {
    const t = position({ seats: [BUSY, { hand: ["AH", "3H"] }, BUSY2], turn: "p3", round: MOST_ROUNDS });
    play(t, "KC");
    expect(viewOf(t)).toMatchObject({ phase: "score", round: MOST_ROUNDS, summary: { counted: true, line: "{p2} has the fewest cards left." } });
    expect(lastLine(t)).toBe(`That's ${MOST_ROUNDS} rounds, so the cards are counted. {p1} is left with 9 cards.`);
    t.pass();
    expect(t.table.results).toMatchObject({ headline: "Bo wins with 2 cards left", places: [{ id: "p2", place: 1 }, { id: "p3", place: 2 }, { id: "p1", place: 3 }] });
  });

  it("counts a round every time the turn has gone past the first seat", () => {
    const t = position({ seats: [BUSY, BUSY2, { hand: ["3H", "3D", "AH", "AD"] }] });
    play(t, "4S");
    play(t, "4C");
    expect(viewOf(t).round).toBe(1);
    play(t, "AH");
    expect(viewOf(t)).toMatchObject({ round: 2, turn: "p1" });
  });
});

/* ------------------------------------------------------------------ */
/* Whole games                                                         */
/* ------------------------------------------------------------------ */

type Player = (s: State, me: PlayerId, rng: Rng, table: Table) => Move;
const computer: Player = (s, me, rng, table) => rules.bot(rules.view(s, me, table), me, rng, table)!;
/** Any legal move. Looks at the state itself, because making a view for every move takes longer than all the rest. */
const anything: Player = (s, me, rng) => {
  if (s.phase === "arrange") return { type: "arrange", up: shuffle([...s.hands[me], ...present(s.up[me])], rng).slice(0, 3) };
  if (stageOf(s, me) === "down") return { type: "flip", slot: pickOne(blindSlots(s, me), rng) };
  const cards = fitting(s, me);
  const [rank] = pickOne(cards, rng);
  const alike = cards.filter((c) => c[0] === rank);
  return { type: "play", cards: alike.slice(0, 1 + Math.floor(rng() * alike.length)) };
};

/** Plays a game without the hub, which is a good deal faster. `players` go round if there are fewer of them than seats. */
function game(people: number, seed: number, players: Player[], look?: (s: State) => void, options: Options = {}): State {
  const rng = seededRng(seed);
  const seats = Array.from({ length: people }, (_, i) => ({ id: `p${i + 1}`, name: `P${i + 1}`, avatar: i, bot: false, connected: true, gone: false }));
  const t: Table = { now: 0, rng, seats, options: { ...fullOptions(meta, undefined), ...options }, gameNo: seed, pocket: true, seen: {}, clock: null, markSeen: () => {}, timer: () => {} };
  let s = rules.start(t);
  for (let i = 0; i < 20_000 && s.phase !== "over"; i++) {
    look?.(s);
    const [who] = rules.waiting(s);
    const next = who ? rules.move(s, who, players[(Number(who.slice(1)) - 1) % players.length](s, who, rng, t), t) : rules.timeout(s, t);
    if (isRefusal(next)) throw new Error(next.refused);
    s = next;
  }
  expect(s.phase).toBe("over");
  return s;
}

describe("whole games", () => {
  it("never lose or double a card, over thousands of random games", () => {
    for (let people = 2; people <= 8; people++) {
      const whole = new Set(packFor(people));
      for (let seed = 1; seed <= 300; seed++) {
        const s = game(people, seed, [anything], (x) => {
          if (!isWhole(everyCard(x), whole)) throw new Error(`cards are missing at ${rules.step(x)}`);
        }, { sevens: seed % 3 === 0, end: ["first", "three", "last"][seed % 3] });
        const places = rules.results(s, [])!.places;
        expect(places).toHaveLength(people);
        // Whoever is out is ahead of everybody who isn't, in the order they went.
        expect(places.slice(0, s.out.length)).toEqual(s.out.map((id, i) => ({ id, place: i + 1 })));
      }
    }
  });

  it("show nobody a card they shouldn't know, blind ones not even to their owner", () => {
    const nobody = { seats: [] } as unknown as Table;
    for (let people = 2; people <= 8; people += 3) {
      for (let seed = 1; seed <= 2; seed++) {
        game(people, seed, [anything], (s) => {
          const open = new Set([...present(Object.values(s.up).flat()), ...s.pile.flatMap((x) => x.cards), ...(s.flip ? [s.flip.card] : [])]);
          for (const me of [null, ...s.order]) {
            const text = JSON.stringify(rules.view(s, me, nobody));
            for (const card of packFor(people)) if (!open.has(card) && !(me && s.hands[me].includes(card)) && text.includes(`"${card}"`)) throw new Error(`${me ?? "everybody"} can see the ${card} at ${rules.step(s)}`);
          }
        });
      }
    }
  });

  it("mostly end with somebody out of cards, and not with counting", () => {
    let counted = 0;
    for (let seed = 1; seed <= 100; seed++) if (game(2, seed, [computer]).out.length === 0) counted++;
    expect(counted).toBeLessThan(20);
  });
});

describe("the computer player", () => {
  it("beats somebody who plays at random, clearly", () => {
    for (const people of [2, 4, 6]) {
      let ahead = 0;
      const games = 60;
      for (let seed = 1; seed <= games; seed++) {
        const places = rules.results(game(people, seed, [computer, anything]), [])!.places;
        const best = places.filter((p) => p.place === 1);
        if (best.every((p) => Number(p.id.slice(1)) % 2)) ahead++;
      }
      expect(ahead / games, `${people} players`).toBeGreaterThan(0.8);
    }
  });

  it("puts its best cards face up", () => {
    const t = position({ seats: [{ hand: ["AH", "KH", "TH"], up: ["3H", "4H", "5H"] }, BUSY, BUSY2] });
    t.table.state = { ...stateOf(t), phase: "arrange" };
    expect((rules.bot(viewOf(t, "p1"), "p1", seededRng(1), t.info()) as { up: Card[] }).up.sort()).toEqual(["AH", "KH", "TH"]);
  });

  it("keeps twos and tens for when nothing else goes", () => {
    for (let seed = 1; seed <= 20; seed++) {
      const t = position({ seats: [{ hand: ["2H", "TH", "QH"], up: ["AH"] }, BUSY, BUSY2], pile: ["7H", "9H"], stock: ["3H", "3D"] });
      expect(rules.bot(viewOf(t, "p1"), "p1", seededRng(seed), t.info())).toEqual({ type: "play", cards: ["QH"] });
      const stuck = position({ seats: [{ hand: ["2H", "TH", "3H"], up: ["AH"] }, BUSY, BUSY2], pile: ["AD"] });
      expect((rules.bot(viewOf(stuck, "p1"), "p1", seededRng(seed), stuck.info()) as { cards: Card[] }).cards[0]).toMatch(/^[2T]/);
    }
  });

  it("takes four of a kind when they are there, and gets rid of low pairs together", () => {
    const t = position({ seats: [{ hand: ["3H", "3D", "QH"], up: ["AH"] }, BUSY, BUSY2], pile: ["3S", "3C"], stock: ["8H", "7H"] });
    expect((rules.bot(viewOf(t, "p1"), "p1", seededRng(1), t.info()) as { cards: Card[] }).cards).toHaveLength(2);
    const low = position({ seats: [{ hand: ["4H", "4D", "QH"], up: ["AH"] }, BUSY, BUSY2], stock: ["3H", "3D"] });
    expect((rules.bot(viewOf(low, "p1"), "p1", seededRng(1), low.info()) as { cards: Card[] }).cards.sort()).toEqual(["4D", "4H"]);
  });

  it("sees when a burning pile lets it finish at once", () => {
    const ask = (seats: Set3[], pile: Card[]) => {
      const t = position({ seats, pile });
      return Array.from({ length: 10 }, (_, seed) => (rules.bot(viewOf(t, "p1"), "p1", seededRng(seed), t.info()) as { cards: Card[] }).cards);
    };
    // The five would do, but then the ten has to wait for another turn.
    for (const cards of ask([{ hand: ["TH", "5H"] }, BUSY, BUSY2], ["4H"])) expect(cards).toEqual(["TH"]);
    // Whatever the blind one is, it goes on an empty table.
    for (const cards of ask([{ up: ["TH"], down: ["3H"] }, BUSY, BUSY2], ["4H"])) expect(cards).toEqual(["TH"]);
    for (const cards of ask([{ hand: ["TH", "5H"], up: ["8H"] }, BUSY, BUSY2], ["4H"])) expect(cards).toEqual(["5H"]);
  });

  it("puts something on the pile that somebody who is nearly out can't beat", () => {
    const seats = (up: Card[]): Set3[] => [{ hand: ["6H", "JH", "KH"], up: ["3H"], down: ["3D", "4D", "5D"] }, { up, down: ["8S"] }];
    const ask = (up: Card[]) => {
      const t = position({ seats: seats(up), pile: ["4H", "4S", "5H", "5S", "5C"] });
      return Array.from({ length: 10 }, (_, seed) => (rules.bot(viewOf(t, "p1"), "p1", seededRng(seed), t.info()) as { cards: Card[] }).cards[0]);
    };
    // Everybody can see that they have nothing but a nine.
    expect(new Set(ask(["9S"]))).toEqual(new Set(["JH"]));
    expect(new Set(ask(["QS"]))).toEqual(new Set(["KH"]));
    // Nothing stops a two, so it might as well be the six.
    expect(new Set(ask(["2S"]))).toEqual(new Set(["6H"]));
  });

  it("does nothing when nothing is asked of it", () => {
    const t = position({ seats: [{ hand: ["9H"] }, BUSY, BUSY2] });
    expect(rules.bot(viewOf(t, "p2"), "p2", t.rng, t.info())).toBeNull();
    expect(rules.bot(viewOf(t), "p1", t.rng, t.info())).toBeNull();
  });
});
