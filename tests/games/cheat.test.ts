/** Cheat: the rules one by one, whole games between computer players, and who may see what. */

import { describe, expect, it, vi } from "vitest";
import { pack, rankOf, type Card } from "@/cards/cards";
import { seededRng, shuffle } from "@/game/rng";
import { believes, chooseCards, doubt } from "@/games/cheat/bot";
import { CALLED, POCKET_WINDOW_SECONDS, REVEAL_SECONDS, ROUNDS, SUMMARY_SECONDS, WINDOW_SECONDS, type State } from "@/games/cheat/engine";
import meta from "@/games/cheat/meta";
import rules, { type Move, type View } from "@/games/cheat/rules";
import { isRefusal, type Options, type PlayerId, type Table as TableOf } from "@/hub/contract";
import { TestTable } from "../hub/harness";

// Whole games take a while on a busy machine.
vi.setConfig({ testTimeout: 60_000 });

const BELIEVE: Move = { type: "answer", answer: "believe" };
const CHEAT: Move = { type: "answer", answer: "cheat" };
const play = (...cards: Card[]): Move => ({ type: "play", cards });

class Table extends TestTable {
  constructor(opts: { people: number; bots?: number; seed?: number; options?: Options; gameNo?: number; pocket?: boolean }) {
    super(meta, rules, { ...opts, bots: opts.bots ?? 0 });
  }
  get state(): State {
    return this.table.state as State;
  }
  see(me: PlayerId | null): View {
    return this.view(me).view as View;
  }
  /** What the player is told when a move is turned away. */
  refused(me: PlayerId, move: Move): string {
    const res = this.move(me, move, { quiet: true });
    if (res.ok) throw new Error("that move was allowed");
    return res.message;
  }
  /** Seconds left on the clock, or null. */
  get clock(): number | null {
    return this.table.clock ? (this.table.clock.at - this.now) / 1000 : null;
  }
  /** Everybody answers, in seat order: these call, the rest believe it. That closes the window. */
  answers(...callers: PlayerId[]): void {
    const { order, current } = this.state;
    for (const id of order.filter((x) => x !== current)) this.move(id, callers.includes(id) ? CHEAT : BELIEVE);
  }
  /** Everybody answers as above, and the cards have been looked at. */
  settle(...callers: PlayerId[]): void {
    this.answers(...callers);
    if (callers.length) this.pass();
  }
}

/** A table in the middle of a hand: these cards, this turn, p1 to play. Seats that aren't mentioned hold a few low clubs. */
function rigged(holding: Record<PlayerId, Card[]>, at: { turn?: number; current?: PlayerId; pile?: State["pile"]; people?: number; options?: Options; bots?: number; seed?: number } = {}): Table {
  const t = new Table({ people: at.people ?? 4, bots: at.bots, options: at.options, seed: at.seed });
  const s = t.state;
  for (const id of s.order) s.holding[id] = holding[id] ?? ["2C", "3C", "4C", "5C", "6C"];
  s.turn = at.turn ?? 1;
  s.current = at.current ?? "p1";
  s.pile = at.pile ?? [];
  return t;
}

/** Turns for the rank, so that a test can say what it means. */
const turnOf = (rank: string): number => CALLED.indexOf(rank as (typeof CALLED)[number]) + 1;

/* ------------------------------------------------------------------ */

describe("the deal", () => {
  it.each([
    [3, 1, [18, 17, 17]],
    [4, 1, [13, 13, 13, 13]],
    [5, 1, [11, 11, 10, 10, 10]],
    [6, 2, [18, 18, 17, 17, 17, 17]],
    [8, 2, [13, 13, 13, 13, 13, 13, 13, 13]],
  ])("deals everything to %i players, from %i pack(s)", (people, packs, sizes) => {
    const t = new Table({ people });
    const s = t.state;
    // In playing order: whoever starts gets the odd cards.
    const from = s.order.indexOf(s.current);
    const round = s.order.map((_, i) => s.order[(from + i) % people]);
    expect(round.map((id) => s.holding[id].length)).toEqual(sizes);
    expect(Object.values(s.holding).flat().sort()).toEqual(pack({ packs: packs as 1 | 2 }).sort());
    expect(t.see(null).packs).toBe(packs);
    expect(t.see(null).most).toBe(4 * packs);
  });

  it("starts to the dealer's left, and somebody else deals in every game", () => {
    expect(new Table({ people: 4, gameNo: 1 }).state.current).toBe("p2");
    expect(new Table({ people: 4, gameNo: 2 }).state.current).toBe("p3");
    expect(new Table({ people: 4, gameNo: 4 }).state.current).toBe("p1");
  });
});

describe("the ranks", () => {
  it("go from aces to kings and round again, one a turn, whoever plays", () => {
    const t = new Table({ people: 3, seed: 4 });
    const ranks: string[] = [];
    const players: PlayerId[] = [];
    for (let i = 0; i < 15; i++) {
      const s = t.state;
      const v = t.see(null);
      ranks.push(v.rank);
      players.push(s.current);
      expect(v.next!.rank).toBe(CALLED[(i + 1) % 13]);
      t.move(s.current, play(s.holding[s.current][0]));
      expect(t.see(null).claim).toMatchObject({ who: s.current, rank: v.rank, count: 1 });
      t.answers();
    }
    expect(ranks.join("")).toBe("A23456789TJQKA2");
    expect(players.slice(0, 7)).toEqual(["p2", "p3", "p1", "p2", "p3", "p1", "p2"]);
  });

  it("tells every phone what it will have to call next", () => {
    const t = rigged({}, { turn: turnOf("Q") });
    // p1 is on queens, p2 gets kings, p3 aces, p4 twos, then p1 threes.
    expect(t.see("p1").me!.coming.slice(0, 3)).toEqual(["3", "7", "J"]);
    expect(t.see("p2").me!.coming.slice(0, 3)).toEqual(["K", "4", "8"]);
    expect(t.see("p4").me!.coming.slice(0, 3)).toEqual(["2", "6", "T"]);
  });

  it("doesn't promise a phone any turns beyond the last round", () => {
    // p1 plays first, so after the first card there is one less turn to come than there are rounds.
    const first = new Table({ people: 4, gameNo: 4 });
    expect(first.see("p1").me!.coming).toHaveLength(ROUNDS - 1);
    expect(first.see("p2").me!.coming).toHaveLength(ROUNDS);
    // In the last round but one everybody has one turn to look forward to, and in the last those who have played have none.
    const late = rigged({}, { turn: 4 * (ROUNDS - 1), current: "p4" });
    expect(["p1", "p4"].map((id) => late.see(id).me!.coming.length)).toEqual([1, 1]);
    const last = rigged({}, { turn: 4 * (ROUNDS - 1) + 2, current: "p2" });
    expect(["p1", "p2", "p3", "p4"].map((id) => last.see(id).me!.coming.length)).toEqual([0, 0, 1, 1]);
  });
});

describe("putting cards down", () => {
  const mine = ["AS", "AH", "5S", "5H", "5D", "5C", "9S", "KS"];

  it("takes any one to four cards you hold, true or not", () => {
    for (const cards of [["AS"], ["KS"], ["AS", "AH"], ["AS", "5S", "5H", "KS"]]) {
      const t = rigged({ p1: mine });
      t.move("p1", play(...cards));
      expect(t.step).toBe("1:1:window");
      expect(t.see(null).claim).toEqual({ who: "p1", rank: "A", count: cards.length, words: expect.stringMatching(/ aces?$/) });
      expect(t.see(null).seats.p1.cards).toBe(mine.length - cards.length);
      expect(t.see(null).pile).toBe(cards.length);
    }
  });

  it("says what to do when it can't be done", () => {
    const t = rigged({ p1: mine });
    expect(t.refused("p2", play("2C"))).toBe("It's Ana's turn.");
    expect(t.refused("p1", play())).toBe("Pick at least one card to put down.");
    expect(t.refused("p1", play("AS", "AH", "5S", "5H", "5D"))).toBe("Four cards at most. There are no more aces than that.");
    expect(t.refused("p1", play("QD"))).toBe("You don't have those cards. Pick again.");
    expect(t.refused("p1", play("AS", "AS"))).toBe("You don't have those cards. Pick again.");
    expect(t.refused("p2", CHEAT)).toMatch(/nothing to believe yet/);
    expect(t.refused("p2", BELIEVE)).toMatch(/nothing to believe yet/);
    t.move("p1", play("KS"));
    expect(t.refused("p2", play("2C"))).toBe("Wait until the others have said whether they believe it.");
    expect(t.refused("p1", CHEAT)).toMatch(/your own cards/);
    expect(t.refused("p1", BELIEVE)).toMatch(/your own cards/);
    t.answers("p2");
    expect(t.refused("p3", CHEAT)).toMatch(/turned over/);
  });

  it("allows up to eight with two packs", () => {
    const aces = ["AS", "AH", "AD", "AC", "AS'", "AH'", "AD'", "AC'"];
    const t = rigged({ p1: [...aces, "KS", "KH"] }, { people: 6 });
    expect(t.refused("p1", play(...aces, "KS"))).toMatch(/^Eight cards at most/);
    t.move("p1", play(...aces));
    expect(t.see(null).claim!.words).toBe("eight aces");
    t.answers("p2");
    // The second pack's aces are aces too.
    expect(t.see(null).reveal).toMatchObject({ honest: true, wrong: [], shares: [{ who: "p2", cards: 8 }] });
  });
});

describe("the window", () => {
  /** p1 says that the king of spades is an ace. */
  const lie = (opts: Parameters<typeof rigged>[1] = {}) => {
    const t = rigged({ p1: ["KS", "9H", "8H"] }, opts);
    t.move("p1", play("KS"));
    return t;
  };

  it("asks everyone else at once, under one label", () => {
    const t = lie();
    const step = t.step;
    expect(rules.waiting(t.state)).toEqual(["p2", "p3", "p4"]);
    t.move("p3", BELIEVE);
    t.move("p2", CHEAT);
    expect(t.step).toBe(step);
    expect(rules.waiting(t.state)).toEqual(["p4"]);
  });

  it("closes as soon as everybody has answered, and play goes on if nobody called", () => {
    const t = lie();
    t.move("p3", BELIEVE);
    t.move("p2", BELIEVE);
    expect(t.state.phase).toBe("window");
    t.move("p4", BELIEVE);
    expect(t.see(null)).toMatchObject({ phase: "play", turn: 2, current: "p2", rank: "2", pile: 1, claim: null });
  });

  it("always has a clock, whatever the host chose for turns, and no answer starts it again", () => {
    for (const clock of [0, 25, 60]) {
      const t = lie({ options: { clock } });
      expect(t.clock).toBe(WINDOW_SECONDS);
      t.now += 3000;
      t.move("p2", BELIEVE);
      expect(t.clock).toBe(WINDOW_SECONDS - 3);
      t.pass();
      expect(t.step).toBe("1:2:play");
      expect(t.clock).toBe(clock || null);
    }
  });

  it("takes no answer for \"I believe it\" when the time is up", () => {
    const quiet = lie();
    quiet.pass();
    expect(quiet.see(null)).toMatchObject({ phase: "play", turn: 2, pile: 1 });
    const one = lie();
    one.move("p4", CHEAT);
    expect(one.state.phase).toBe("window");
    one.pass();
    expect(one.see(null).reveal).toMatchObject({ callers: ["p4"], honest: false });
  });

  it("does the same when the host presses Skip", () => {
    const quiet = lie();
    quiet.skip();
    expect(quiet.step).toBe("1:2:play");
    const one = lie();
    one.move("p3", CHEAT);
    one.skip();
    expect(one.see(null).reveal).toMatchObject({ callers: ["p3"] });
  });

  it("doesn't care who was first", () => {
    const orders: PlayerId[][] = [["p2", "p3", "p4"], ["p4", "p3", "p2"], ["p3", "p4", "p2"]];
    const ends = orders.map((order) => {
      const t = lie();
      for (const id of order) t.move(id, id === "p3" ? BELIEVE : CHEAT);
      return t.see(null);
    });
    expect(ends[0].reveal!.callers).toEqual(["p2", "p4"]);
    expect(ends[1]).toEqual(ends[0]);
    expect(ends[2]).toEqual(ends[0]);
  });

  it("lets you change your mind, both ways, and only the last answer counts", () => {
    const t = lie();
    expect(t.see("p2").me).toMatchObject({ canAnswer: true, answer: null, ask: "Is that really an ace?" });
    t.move("p2", BELIEVE);
    expect(t.see("p2").me).toMatchObject({ canAnswer: true, answer: "believe", ask: "You believe it. You can still change your mind." });
    t.move("p2", CHEAT);
    expect(t.see("p2").me).toMatchObject({ canAnswer: true, answer: "cheat", ask: "You call that a lie. You can still change your mind." });
    t.move("p3", CHEAT);
    t.move("p3", CHEAT);
    t.move("p3", BELIEVE);
    expect(rules.waiting(t.state)).toEqual(["p4"]);
    t.move("p4", BELIEVE);
    expect(t.see(null).reveal!.callers).toEqual(["p2"]);
    expect(t.state.deeds.p3.calls).toBe(0);
  });

  it("is over when it is over", () => {
    const t = lie();
    const { step } = t;
    t.pass();
    expect(t.move("p2", CHEAT, { step, quiet: true })).toMatchObject({ ok: false, code: "stale" });
    expect(t.state.phase).toBe("play");
  });

  it("forgets all answers before the next cards go down", () => {
    const t = lie();
    t.settle("p4");
    t.move("p2", play("2C"));
    expect(rules.waiting(t.state)).toEqual(["p3", "p4", "p1"]);
    expect(t.see("p4").me!.answer).toBeNull();
    t.answers();
    expect(t.step).toBe("1:3:play");
  });

  it("treats somebody who can prove it like everybody else", () => {
    // p2 holds all four aces. p3 is only guessing.
    const t = rigged({ p1: ["KS", "9H"], p2: ["AS", "AH", "AD", "AC", "2C"] });
    t.move("p1", play("KS"));
    t.move("p3", CHEAT);
    t.move("p2", CHEAT);
    expect(t.state.phase).toBe("window");
    t.move("p4", BELIEVE);
    expect(t.see(null).reveal!.callers).toEqual(["p2", "p3"]);
    expect(t.state.deeds).toMatchObject({ p2: { calls: 1, right: 1 }, p3: { calls: 1, right: 1 } });
  });

  it.each([0, 2])("shows who has answered, but never what (%i computers)", (bots) => {
    const views = (...moves: Move[]) => {
      const t = lie({ bots });
      for (const move of moves) t.move("p2", move);
      return ["p1", "p3", "p4", null].map((me) => t.view(me));
    };
    const believed = views(BELIEVE);
    expect(views(CHEAT)).toEqual(believed);
    expect(views(BELIEVE, CHEAT)).toEqual(believed);
    expect(views(CHEAT, BELIEVE, CHEAT)).toEqual(believed);
    const { seats } = believed[3].view as View;
    expect([seats.p1.answered, seats.p2.answered, seats.p3.answered]).toEqual([false, true, false]);
  });

  it("asks computers and people at the same time, and each computer just once", () => {
    const t = lie({ people: 2, bots: 2 });
    expect(rules.waiting(t.state)).toEqual(["p2", "b1", "b2"]);
    const from = t.now;
    while (rules.waiting(t.state).length > 1) t.pass();
    expect(t.now - from).toBeLessThan(3500);
    expect(rules.waiting(t.state)).toEqual(["p2"]);
    // They have had their say. Now nothing happens until p2 answers, or time is up.
    const { answers } = t.state;
    expect(t.pass()).toBe(true);
    expect(t.now - from).toBeGreaterThanOrEqual(WINDOW_SECONDS * 1000 - 400);
    expect(t.state.phase).toBe(Object.values(answers).includes("cheat") ? "reveal" : "play");
  });

  it("closes quickly when only computers are asked", () => {
    for (let seed = 1; seed <= 20; seed++) {
      const t = new Table({ people: 1, bots: 3, seed, gameNo: 4 });
      const from = t.now;
      t.move("p1", play(t.state.holding.p1[0]));
      while (t.state.phase === "window") expect(t.pass()).toBe(true);
      expect(t.now - from).toBeLessThan(3500);
    }
  });

  it("keeps the answer of somebody who leaves, and has the computer answer if there was none", () => {
    const t = lie();
    t.move("p2", CHEAT);
    t.leave("p2");
    t.leave("p3");
    expect(rules.waiting(t.state)).toEqual(["p3", "p4"]);
    const from = t.now;
    t.pass();
    expect(t.now - from).toBeLessThan(2000);
    expect(rules.waiting(t.state)).toEqual(["p4"]);
    t.move("p4", BELIEVE);
    expect(t.see(null).reveal!.callers).toContain("p2");
  });
});

describe("calling", () => {
  const pile: State["pile"] = [
    { who: "p3", rank: "T", cards: ["TD", "TC"] },
    { who: "p4", rank: "J", cards: ["3H"] },
  ];

  it("gives the liar the whole pile", () => {
    const t = rigged({ p1: ["7S", "8S"], p2: ["2C"] }, { turn: turnOf("Q"), pile });
    t.move("p1", play("7S"));
    t.answers("p2");
    expect(t.clock).toBe(REVEAL_SECONDS);
    expect(rules.waiting(t.state)).toEqual([]);
    expect(t.see(null).reveal).toEqual({
      callers: ["p2"],
      who: "p1",
      cards: ["7S"],
      wrong: ["7S"],
      honest: false,
      shares: [{ who: "p1", cards: 4 }],
      pile: 4,
      line: "That is a seven, not a queen. {p1} takes the whole pile, 4 cards.",
    });
    // The pile stays on the table until everyone has seen the cards.
    expect(t.see(null)).toMatchObject({ pile: 4, seats: { p1: { cards: 1 } } });
    t.pass();
    expect(t.see(null)).toMatchObject({ phase: "play", pile: 0, current: "p2", rank: "K", reveal: null, seats: { p1: { cards: 5 }, p2: { cards: 1 } } });
    expect(t.see("p1").me!.cards).toEqual(["3H", "7S", "8S", "TC", "TD"]);
    expect([...t.see("p1").me!.fresh].sort()).toEqual(["3H", "7S", "TC", "TD"]);
  });

  it("gives the pile to the caller if it was the truth", () => {
    const t = rigged({ p1: ["QS", "QD", "8S"], p2: ["2C"] }, { turn: turnOf("Q"), pile });
    t.move("p1", play("QD", "QS"));
    t.answers("p3");
    expect(t.see(null).reveal).toMatchObject({ honest: true, wrong: [], shares: [{ who: "p3", cards: 5 }], pile: 5, line: "They really are queens. {p3} takes the whole pile, 5 cards." });
    t.pass();
    // Five low clubs from the start, and five from the pile. Play goes on to the left of whoever put the cards down.
    expect(t.see(null)).toMatchObject({ pile: 0, current: "p2", seats: { p1: { cards: 1 }, p3: { cards: 10 } } });
  });

  it("gives the liar the pile just once, however many called", () => {
    const t = rigged({ p1: ["7S", "8S"] }, { turn: turnOf("Q"), pile });
    t.move("p1", play("7S"));
    t.answers("p2", "p3", "p4");
    expect(t.see(null).reveal).toMatchObject({ callers: ["p2", "p3", "p4"], shares: [{ who: "p1", cards: 4 }], line: "That is a seven, not a queen. {p1} takes the whole pile, 4 cards." });
    t.pass();
    expect(Object.values(t.see(null).seats).map((x) => x.cards)).toEqual([5, 5, 5, 5]);
    expect(t.state.deeds).toMatchObject({ p1: { doubted: 1, caught: 1 }, p2: { calls: 1, right: 1 }, p3: { calls: 1, right: 1 }, p4: { calls: 1, right: 1 } });
  });

  it("shares the pile between everybody who was wrong to call, the odd cards to those nearest after the player", () => {
    // Eleven cards in the pile once p3's queens are down.
    const big: State["pile"] = [{ who: "p1", rank: "J", cards: ["2S", "3S", "4S", "5S", "6S", "7S", "8S", "9S", "TS"] }];
    const shared = (...callers: PlayerId[]) => {
      const t = rigged({ p1: ["2H"], p2: ["3H"], p3: ["QS", "QD", "4H"], p4: ["5H"], p5: ["6H"] }, { people: 5, turn: turnOf("Q"), current: "p3", pile: structuredClone(big) });
      t.move("p3", play("QS", "QD"));
      t.answers(...callers);
      const { shares, line } = t.see(null).reveal!;
      const before = t.see(null).seats;
      t.pass();
      const after = t.see(null).seats;
      // What was announced is what happens.
      for (const { who, cards } of shares) expect(after[who].cards - before[who].cards).toBe(cards);
      expect(shares.reduce((n, x) => n + x.cards, 0)).toBe(11);
      expect(t.see(null)).toMatchObject({ pile: 0, current: "p4", rank: "K" });
      return { shares: shares.map((x) => `${x.who} ${x.cards}`), line };
    };
    // Round the table from p3 it goes p4, p5, p1, p2.
    expect(shared("p1", "p2")).toEqual({ shares: ["p1 6", "p2 5"], line: "They really are queens. {p1} and {p2} share the whole pile, 11 cards." });
    expect(shared("p1", "p4").shares).toEqual(["p4 6", "p1 5"]);
    expect(shared("p2", "p4", "p5")).toEqual({ shares: ["p4 4", "p5 4", "p2 3"], line: "They really are queens. {p4}, {p5} and {p2} share the whole pile, 11 cards." });
    expect(shared("p1", "p2", "p4", "p5").shares).toEqual(["p4 3", "p5 3", "p1 3", "p2 2"]);
  });

  it("goes as far as it goes when the pile is smaller than the number of callers", () => {
    const t = rigged({ p1: ["QS", "2H"] }, { turn: turnOf("Q") });
    t.move("p1", play("QS"));
    t.answers("p2", "p3", "p4");
    expect(t.see(null).reveal).toMatchObject({ callers: ["p2", "p3", "p4"], shares: [{ who: "p2", cards: 1 }], line: "It really is a queen. {p2} takes that one card." });
    expect(t.see("p2").me!.ask).toBe("It was the truth. You take that one card.");
    expect(t.see("p4").me!.ask).toBe("It was the truth, but the pile is so small that you get none of it.");
    t.pass();
    expect(Object.values(t.see(null).seats).map((x) => x.cards)).toEqual([1, 6, 5, 5]);
    expect(t.see("p2").me!.fresh).toEqual(["QS"]);
    expect(t.see("p3").me!.fresh).toEqual([]);
  });

  it("shuffles the pile before anybody picks it up, so that nobody learns who had put down what", () => {
    const long: State["pile"] = [{ who: "p3", rank: "J", cards: ["2S", "3S", "4S", "5S", "6S", "7S", "8S", "9S", "TS"] }];
    const picked = [1, 2, 3].map((seed) => {
      const t = rigged({ p1: ["KS", "8D"] }, { turn: turnOf("Q"), pile: structuredClone(long), seed });
      t.move("p1", play("KS"));
      t.settle("p2");
      return t.see("p1").me!.fresh.join(" ");
    });
    expect(new Set(picked).size).toBe(3);
  });

  it("counts one wrong card among the right ones as a lie", () => {
    const t = rigged({ p1: ["QS", "QD", "8S", "9S"] }, { turn: turnOf("Q") });
    t.move("p1", play("QS", "8S", "QD"));
    t.answers("p2");
    expect(t.see(null).reveal).toMatchObject({ honest: false, wrong: ["8S"], shares: [{ who: "p1", cards: 3 }], line: "Only two of those are queens. {p1} takes the whole pile, 3 cards." });
  });

  it.each<[string, Card[], string]>([
    ["one right card", ["QS"], "It really is a queen."],
    ["one wrong card", ["8S"], "That is an eight, not a queen."],
    ["several right cards", ["QS", "QH"], "They really are queens."],
    ["one right card among several", ["QS", "8S", "9S"], "Only one of those is a queen."],
    ["two right cards among several", ["QS", "QH", "9S"], "Only two of those are queens."],
    ["no right card among several", ["8S", "9S"], "There isn't a single queen among them."],
  ])("says what the cards were: %s", (_, cards, words) => {
    const t = rigged({ p1: [...cards, "2S", "3S", "4S"] }, { turn: turnOf("Q") });
    t.move("p1", play(...cards));
    t.answers("p2");
    const { line } = t.see(null).reveal!;
    expect(line.startsWith(`${words} `)).toBe(true);
    // The commentary repeats it, but only after the cards have been turned over.
    expect(t.see(null).news.at(-1)!.text).toBe('{p2} doesn\'t believe {p1} and calls "Cheat!"');
    t.pass();
    expect(t.see(null).news.at(-1)!.text).toBe(line);
  });

  it("names everybody who called", () => {
    const said = (...callers: PlayerId[]) => {
      const t = rigged({ p1: ["8S", "2S", "3S"] }, { turn: turnOf("Q") });
      t.move("p1", play("8S"));
      t.answers(...callers);
      return t.see(null).news.at(-1);
    };
    expect(said("p3")).toMatchObject({ text: '{p3} doesn\'t believe {p1} and calls "Cheat!"', who: "p3", sound: "reveal" });
    expect(said("p2", "p4")!.text).toBe('{p2} and {p4} don\'t believe {p1} and call "Cheat!"');
    expect(said("p2", "p3", "p4")!.text).toBe('Nobody believes {p1}. "Cheat!" from all sides.');
  });

  it("tells everybody it is about how it went for them", () => {
    const asks = (card: Card, ...callers: PlayerId[]) => {
      const t = rigged({ p1: [card, "2S", "3S"] }, { turn: turnOf("Q"), pile });
      t.move("p1", play(card));
      t.answers(...callers);
      return ["p1", "p2", "p3", "p4"].map((id) => t.see(id).me!.ask);
    };
    expect(asks("8S", "p2", "p3")).toEqual([
      "You were caught. You take the whole pile, 4 cards.",
      "You were right. {p1} takes the whole pile, 4 cards.",
      "You were right. {p1} takes the whole pile, 4 cards.",
      "That is an eight, not a queen. {p1} takes the whole pile, 4 cards.",
    ]);
    expect(asks("QS", "p2").slice(0, 3)).toEqual([
      "You told the truth. {p2} takes the whole pile, 4 cards.",
      "It was the truth. You take the whole pile, 4 cards.",
      "It really is a queen. {p2} takes the whole pile, 4 cards.",
    ]);
    expect(asks("QS", "p2", "p3", "p4")).toEqual([
      "You told the truth. {p2}, {p3} and {p4} share the whole pile, 4 cards.",
      "It was the truth. You take 2 of the 4 cards.",
      "It was the truth. You take one of the 4 cards.",
      "It was the truth. You take one of the 4 cards.",
    ]);
  });

  it("remembers in public who was caught, but not who got away with it", () => {
    const t = rigged({ p1: ["KS", "KH", "9S", "8S"], p2: ["KD", "2C", "3C"] }, { turn: turnOf("Q") });
    t.move("p1", play("KS"));
    t.answers();
    expect(t.see(null).seats.p1).toMatchObject({ doubted: 0, caught: 0 });
    t.move("p2", play("KD"));
    t.answers("p3");
    t.pass();
    expect(t.see(null).seats.p2).toMatchObject({ doubted: 1, caught: 0 });
    t.move("p3", play("2C"));
    t.answers("p1");
    t.pass();
    expect(t.see(null).seats.p3).toMatchObject({ doubted: 1, caught: 1 });
  });

  it("clears the pile, so that old cards are forgotten", () => {
    const t = rigged({ p1: ["7S", "8S"], p3: ["TH", "9H", "9D"] }, { turn: turnOf("Q"), pile });
    expect(t.see("p3").me!.inPile).toEqual(["TC", "TD"]);
    t.move("p1", play("7S"));
    t.answers("p2");
    t.pass();
    expect(t.see("p3").me!.inPile).toEqual([]);
    expect(t.see(null).said).toEqual([]);
  });
});

describe("the last card", () => {
  const four = { p1: ["QS"], p2: ["2C", "3C"], p3: ["4C", "5C", "6C"], p4: ["7C", "8C"] };

  it("wins once nobody has called, and the rest are placed by what they hold", () => {
    const t = rigged(four, { turn: turnOf("Q") });
    t.move("p1", play("QS"));
    expect(t.see(null).news.at(-1)).toMatchObject({ text: "{p1} puts down their last card and says it is a queen.", sound: "big" });
    expect(t.see(null).summary).toBeNull();
    t.answers();
    const v = t.see(null);
    expect(v.phase).toBe("summary");
    expect(t.clock).toBe(SUMMARY_SECONDS);
    expect(v.summary).toMatchObject({ winners: ["p1"], final: true, liar: null, last: { cards: ["QS"], honest: true, called: false, claim: "one queen" } });
    expect(v.summary!.rows.map((r) => [r.id, r.place, r.cards, r.gained])).toEqual([
      ["p1", 1, 0, 3],
      ["p2", 2, 2, 1],
      ["p4", 2, 2, 1],
      ["p3", 4, 3, 0],
    ]);
    t.pass();
    expect(t.table.results).toEqual({
      places: [
        { id: "p1", place: 1 },
        { id: "p2", place: 2 },
        { id: "p4", place: 2 },
        { id: "p3", place: 4 },
      ],
      headline: "Ana got rid of every card and wins",
    });
  });

  it("wins with a lie that nobody questions, and the truth comes out afterwards", () => {
    const t = rigged({ ...four, p1: ["7S"] }, { turn: turnOf("Q") });
    t.move("p1", play("7S"));
    expect(JSON.stringify([t.see(null), t.see("p2")])).not.toContain("7S");
    t.pass();
    expect(t.see(null).summary).toMatchObject({ winners: ["p1"], last: { cards: ["7S"], honest: false }, liar: "{p1} told one lie and was never caught." });
    expect(t.see(null).summary!.line).toBe("{p1} has no cards left and wins the hand. That last card was a seven, by the way, not a queen.");
  });

  it("wins if the call was wrong, and the callers have the pile to show for it", () => {
    const t = rigged(four, { turn: turnOf("Q"), pile: [{ who: "p2", rank: "J", cards: ["JH"] }] });
    t.move("p1", play("QS"));
    t.answers("p2", "p4");
    expect(t.state.phase).toBe("reveal");
    t.pass();
    expect(t.see(null).summary).toMatchObject({ winners: ["p1"], last: { called: true }, line: "{p1} has no cards left and wins the hand. The last call came to nothing." });
    expect(t.see(null).summary!.rows.map((r) => [r.id, r.cards])).toEqual([
      ["p1", 0],
      ["p2", 3],
      ["p3", 3],
      ["p4", 3],
    ]);
  });

  it("is announced before it comes to that", () => {
    const t = rigged({ ...four, p1: ["QS", "7S", "8S", "9S"] }, { turn: turnOf("Q") });
    const said = () => t.see(null).news.at(-1)!.text;
    t.move("p1", play("QS"));
    expect(said()).toBe("{p1} puts down one card and says it is a queen.");
    const later = (left: Card[]) => {
      const x = rigged({ ...four, p1: ["QS", ...left] }, { turn: turnOf("Q") });
      x.move("p1", play("QS"));
      return x.see(null).news.at(-1)!.text;
    };
    expect(later(["7S", "8S"])).toBe("{p1} puts down one card and says it is a queen. Two cards left.");
    expect(later(["7S"])).toBe("{p1} puts down one card and says it is a queen. One card left.");
  });

  it("isn't the last card if it was a lie and somebody called", () => {
    const t = rigged({ ...four, p1: ["7S"] }, { turn: turnOf("Q"), pile: [{ who: "p4", rank: "J", cards: ["JH"] }] });
    t.move("p1", play("7S"));
    t.answers("p3");
    t.pass();
    expect(t.see(null)).toMatchObject({ phase: "play", current: "p2", rank: "K", summary: null, seats: { p1: { cards: 2 } } });
    expect(t.see(null).news.at(-1)!.text).toBe("That is a seven, not a queen. {p1} takes the whole pile, 2 cards. So close.");
  });
});

describe("the last round", () => {
  const LAST = 4 * ROUNDS;
  const hands = { p1: ["2S", "3S", "4S"], p2: ["2H", "3H", "4H"], p3: ["2D", "3D", "4D", "5D"], p4: ["5H", "6H"] };
  /** The last turn of the hand, which is p4's. The rank is whatever it is; p4 has nothing of it. */
  const lastTurn = (more: Record<PlayerId, Card[]> = {}, opts: Parameters<typeof rigged>[1] = {}) => rigged({ ...hands, ...more }, { turn: LAST, current: "p4", ...opts });

  it("is counted down on every screen, from three rounds on", () => {
    const at = (turn: number) => rigged({}, { turn }).see(null).countdown;
    expect(at(1)).toBeNull();
    expect(at(LAST - 12)).toBeNull();
    expect(at(LAST - 11)).toEqual({ rounds: 3, words: "Three rounds left" });
    expect(at(LAST - 8)).toEqual({ rounds: 3, words: "Three rounds left" });
    expect(at(LAST - 7)).toEqual({ rounds: 2, words: "Two rounds left" });
    expect(at(LAST - 3)).toEqual({ rounds: 1, words: "Last round" });
    expect(at(LAST)).toEqual({ rounds: 1, words: "Last round" });
  });

  it("is announced once, when each of them starts", () => {
    const t = new Table({ people: 4, gameNo: 4 });
    // Everybody puts down one card and picks up another, so that nobody ever runs out.
    const said: string[] = [];
    for (let turn = 1; turn <= LAST; turn++) {
      const s = t.state;
      for (const id of s.order) s.holding[id] = ["2C", "3C", "4C"];
      const words = t.see(null).news.at(-1)!.text;
      if (words.includes("ound")) said.push(`${turn}: ${words}`);
      t.move(s.current, play("2C"));
      t.answers();
    }
    expect(said).toEqual([
      `${LAST - 11}: Three rounds left. After that, the fewest cards wins.`,
      `${LAST - 7}: Two rounds left. After that, the fewest cards wins.`,
      `${LAST - 3}: Last round. Whoever has the fewest cards after it wins.`,
    ]);
    expect(t.state.phase).toBe("summary");
  });

  it("still says so while the cards are judged and turned over, and has nobody coming next on the last turn", () => {
    const t = lastTurn();
    const last = { countdown: { rounds: 1 }, next: null };
    expect(t.see(null)).toMatchObject({ phase: "play", ...last });
    expect(t.see("p4").me!.coming).toEqual([]);
    t.move("p4", play("5H"));
    expect(t.see(null)).toMatchObject({ phase: "window", ...last });
    t.answers("p1");
    expect(t.see(null)).toMatchObject({ phase: "reveal", ...last });
    t.pass();
    expect(t.see(null)).toMatchObject({ phase: "summary", countdown: null, next: null });
  });

  it("ends the hand when the last play goes by, and the fewest cards wins", () => {
    const pile: State["pile"] = [{ who: "p1", rank: "J", cards: ["JC", "TC"] }];
    const t = lastTurn({}, { pile });
    t.move("p4", play("5H"));
    t.answers();
    const v = t.see(null);
    expect(v.phase).toBe("summary");
    expect(t.clock).toBe(SUMMARY_SECONDS);
    expect(v.summary).toMatchObject({ winners: ["p4"], last: null, final: true, line: "The last round is over. {p4} is left with the fewest cards, one, and wins the hand." });
    expect(v.summary!.rows.map((r) => [r.id, r.place, r.cards, r.gained])).toEqual([
      ["p4", 1, 1, 3],
      ["p1", 2, 3, 1],
      ["p2", 2, 3, 1],
      ["p3", 4, 4, 0],
    ]);
    expect(v.news.at(-1)).toMatchObject({ who: "p4", sound: "win", text: v.summary!.line });
    expect([t.see("p4").me!.ask, t.see("p3").me!.ask]).toEqual(["You have the fewest cards. The hand is yours.", "You were left with 4 cards."]);
    // Nobody called, so the pile stays face down, for good.
    expect(v.pile).toBe(3);
    for (const id of [null, "p2", "p3"]) expect(JSON.stringify(t.see(id))).not.toMatch(/JC|TC|5H/);
    t.pass();
    expect(t.table.results).toEqual({
      places: [
        { id: "p4", place: 1 },
        { id: "p1", place: 2 },
        { id: "p2", place: 2 },
        { id: "p3", place: 4 },
      ],
      headline: "Dee wins with one card left",
    });
  });

  it("settles the last call first, and only then counts", () => {
    const caught = lastTurn();
    caught.move("p4", play("5H"));
    caught.answers("p3");
    expect(caught.state.phase).toBe("reveal");
    caught.pass();
    // p4 is back to two cards, which is still the fewest.
    expect(caught.see(null).summary).toMatchObject({ winners: ["p4"] });
    expect(caught.see(null).summary!.rows[0].cards).toBe(2);

    const pile: State["pile"] = [{ who: "p1", rank: "J", cards: ["JC", "TC"] }];
    const buried = lastTurn({}, { pile });
    buried.move("p4", play("5H"));
    buried.settle("p3");
    // Now it is four cards, and the hand goes to the two who hold three.
    expect(buried.see(null).summary).toMatchObject({ winners: ["p1", "p2"] });

    const rank = CALLED[(LAST - 1) % 13];
    const honest = lastTurn({ p4: [`${rank}S`, "5H", "6H", "7H"] }, { pile });
    honest.move("p4", play(`${rank}S`));
    honest.settle("p1", "p2");
    // Two cards of the three go to p1 and one to p2, so p4 has the fewest, with three.
    expect(honest.see(null).summary!.rows.map((r) => [r.id, r.cards])).toEqual([
      ["p4", 3],
      ["p2", 4],
      ["p3", 4],
      ["p1", 5],
    ]);
  });

  it("can have several winners", () => {
    const t = lastTurn({ p4: ["5H", "6H", "7H", "8H"] });
    t.move("p4", play("5H"));
    t.answers();
    const { summary, news } = t.see(null);
    expect(summary).toMatchObject({ winners: ["p1", "p2", "p4"], last: null, line: "The last round is over. {p1}, {p2} and {p4} are left with the fewest cards, three each, and share the win." });
    expect(news.at(-1)!.who).toBeUndefined();
    expect(t.see("p2").me!.ask).toBe("Nobody has fewer cards than you. You share the win.");
    t.pass();
    expect(t.table.results).toMatchObject({ headline: "Ana, Bo and Dee share the win with 3 cards left each", places: [{ place: 1 }, { place: 1 }, { place: 1 }, { place: 4 }] });
  });

  it("can still be won the proper way, on the very last turn", () => {
    const t = lastTurn({ p4: ["5H"] });
    t.move("p4", play("5H"));
    t.answers();
    expect(t.see(null).summary).toMatchObject({ winners: ["p4"], last: { cards: ["5H"], honest: false } });
    t.pass();
    expect(t.table.results!.headline).toBe("Dee got rid of every card and wins");
  });

  it("is followed by the next hand in a match of three", () => {
    const t = lastTurn({}, { options: { hands: 3 } });
    t.move("p4", play("5H"));
    t.answers();
    expect(t.see(null).summary!.final).toBe(false);
    expect(t.see(null).seats).toMatchObject({ p4: { points: 3 }, p1: { points: 1 }, p2: { points: 1 }, p3: { points: 0 } });
    t.pass();
    expect(t.see(null)).toMatchObject({ phase: "play", hand: 2, turn: 1, rank: "A", countdown: null, summary: null, pile: 0 });
  });

  it("comes after the same number of rounds at every table", () => {
    for (const people of [3, 5, 8]) {
      const t = rigged({}, { people, turn: people * ROUNDS - 1 });
      t.state.current = t.state.order.at(-2)!;
      t.skip();
      t.skip();
      expect(t.see(null)).toMatchObject({ phase: "play", next: null, countdown: { rounds: 1 } });
      t.skip();
      t.skip();
      expect(t.state.phase).toBe("summary");
    }
  });
});

describe("the commentary", () => {
  it("doesn't mention every time that nothing happens", () => {
    const lines: string[] = [];
    let turns = 0;
    for (let seed = 1; seed <= 5; seed++) {
      const t = new Table({ people: 4, seed });
      let last = 0;
      while (!t.over) {
        for (const line of t.see(null).news.filter((x) => x.n > last)) {
          // Not one line slips by between two looks at the table.
          expect(line.n).toBe(last + 1);
          last = line.n;
          lines.push(line.text);
        }
        if (t.answer() === 0) t.pass();
      }
      turns += t.state.turn;
    }
    expect(lines.filter((x) => x.includes("nobody says a word") || x.includes("Nobody says a word")).length).toBeLessThan(turns / 3);
  });

  it("does mention a big claim that goes unchallenged, and a pile that is getting big", () => {
    const t = rigged({ p1: ["QS", "QH", "QD", "7S", "8S", "9S"] }, { turn: turnOf("Q") });
    t.move("p1", play("QS", "QH", "QD", "7S"));
    t.answers();
    expect(t.see(null).news.at(-1)!.text).toBe("Four queens, and nobody says a word.");
    const pile: State["pile"] = [{ who: "p4", rank: "J", cards: pack().slice(20, 29) }];
    const u = rigged({ p1: ["QS", "7S", "8S", "9S"] }, { turn: turnOf("Q"), pile });
    u.move("p1", play("QS"));
    u.answers();
    expect(u.see(null).news.at(-1)!.text).toBe("Nobody says a word, and the pile is up to 10 cards.");
  });
});

describe("a match of three hands", () => {
  /** Ends the current hand at once: the player goes out with the right card, the others hold this many. */
  function finish(t: Table, winner: PlayerId, left: Record<PlayerId, number>): void {
    const s = t.state;
    s.pile = [];
    s.turn = 1;
    s.current = winner;
    const rest = pack().filter((c) => rankOf(c) !== "A");
    for (const id of s.order) s.holding[id] = id === winner ? ["AS"] : rest.splice(0, left[id]);
    t.move(winner, play("AS"));
    t.answers();
  }

  it("gives a point for every player you beat, and deals again", () => {
    const t = new Table({ people: 4, options: { hands: 3 } });
    expect(t.state.dealer).toBe("p1");
    finish(t, "p1", { p2: 5, p3: 9, p4: 5 });
    expect(t.see(null).summary!.final).toBe(false);
    expect(t.see(null).seats).toMatchObject({ p1: { points: 3 }, p2: { points: 1 }, p3: { points: 0 }, p4: { points: 1 } });
    t.pass();
    expect(t.see(null)).toMatchObject({ phase: "play", hand: 2, rank: "A", current: "p3", summary: null, pile: 0 });
    expect(Object.values(t.state.holding).flat()).toHaveLength(52);
    expect(Object.values(t.state.deeds).every((d) => d.lies + d.calls === 0)).toBe(true);

    finish(t, "p2", { p1: 10, p3: 4, p4: 6 });
    // p1 3+0, p2 1+3, p3 0+2, p4 1+1
    t.pass();
    finish(t, "p4", { p1: 2, p2: 20, p3: 7 });
    // p1 3+2, p2 4+0, p3 2+1, p4 2+3
    expect(t.see(null).summary!.final).toBe(true);
    t.pass();
    // p1 and p4 both have 5 points. p1 was left with 0+10+2 cards, p4 with 5+6+0, so p4 is ahead.
    expect(t.table.results).toEqual({
      places: [
        { id: "p4", place: 1, score: 5 },
        { id: "p1", place: 2, score: 5 },
        { id: "p2", place: 3, score: 4 },
        { id: "p3", place: 4, score: 3 },
      ],
      headline: "Dee wins with 5 points and fewer cards left over",
    });
  });

  it("doesn't mention the cards when the points settle it", () => {
    const t = new Table({ people: 3, options: { hands: 3 } });
    for (let hand = 1; hand <= 3; hand++) {
      finish(t, "p2", { p1: 4, p3: 8 });
      t.pass();
    }
    expect(t.table.results!.headline).toBe("Bo wins with 6 points");
  });

  it("shows the points under the names, and says which hand it is", () => {
    const t = new Table({ people: 3, options: { hands: 3 } });
    expect(t.see(null).news.at(-1)!.text).toMatch(/^Hand 1 of 3\. The whole pack/);
    finish(t, "p1", { p2: 4, p3: 8 });
    expect(t.view(null).seats.map((x) => x.score)).toEqual([2, 1, 0]);
    // One hand has no points worth showing.
    const single = new Table({ people: 3 });
    expect(single.view(null).seats.map((x) => x.score)).toEqual([null, null, null]);
    expect(single.see(null).news.at(-1)!.text).toMatch(/^The whole pack/);
  });

  it("shares the place if the cards left over are the same as well", () => {
    const t = new Table({ people: 3, options: { hands: 3 } });
    finish(t, "p1", { p2: 4, p3: 8 });
    t.pass();
    finish(t, "p2", { p1: 4, p3: 8 });
    t.pass();
    finish(t, "p3", { p1: 6, p2: 6 });
    t.pass();
    // p1 2+1+0, p2 1+2+0, p3 0+0+2; ten cards left over each for p1 and p2.
    expect(t.table.results!.places).toEqual([
      { id: "p1", place: 1, score: 3 },
      { id: "p2", place: 1, score: 3 },
      { id: "p3", place: 3, score: 2 },
    ]);
    expect(t.table.results!.headline).toBe("Ana and Bo share the win with 3 points");
  });

  it("says why somebody with as many points doesn't share the win", () => {
    const t = new Table({ people: 3, options: { hands: 3 } });
    finish(t, "p1", { p2: 4, p3: 8 });
    t.pass();
    finish(t, "p2", { p1: 6, p3: 2 });
    t.pass();
    finish(t, "p3", { p1: 2, p2: 4 });
    t.pass();
    // p1 2+0+1, p2 1+2+0, p3 0+1+2, so three points each. p1 and p2 have eight cards left over, p3 has ten.
    expect(t.table.results!.places).toEqual([
      { id: "p1", place: 1, score: 3 },
      { id: "p2", place: 1, score: 3 },
      { id: "p3", place: 3, score: 3 },
    ]);
    expect(t.table.results!.headline).toBe("Ana and Bo share the win with 3 points and fewer cards left over");
  });
});

describe("the clock", () => {
  it("doesn't run on a turn unless the host wants it, and then plays something sensible", () => {
    expect(rigged({}).clock).toBeNull();
    const t = new Table({ people: 4, seed: 6, options: { clock: 25 } });
    expect(t.clock).toBe(25);
    const who = t.state.current;
    // On the way there the hub also looks whether anybody's phone has dozed off, which is nothing to do with us.
    const from = t.now;
    while (t.state.phase === "play") t.pass();
    expect(t.now - from).toBe(25_000);
    expect(t.state.phase).toBe("window");
    expect(t.state.pile[0].who).toBe(who);
  });

  it("moves every phase along, one step at a time", () => {
    const t = rigged({ p1: ["KS"], p2: ["QS", "QH"] }, { options: { hands: 3 } });
    t.skip();
    expect(t.step).toBe("1:1:window");
    t.answers("p2");
    t.skip();
    expect(t.step).toBe("1:2:play");
    t.state.holding.p2 = ["2S"];
    t.skip();
    t.skip();
    expect(t.step).toBe("1:2:summary");
    t.skip();
    expect(t.step).toBe("2:1:play");
  });
});

describe("what a phone says", () => {
  it("knows how many of the rank you hold and have put in the pile", () => {
    const t = rigged(
      { p1: ["QS", "KH"], p2: ["QD", "2C"], p3: ["3C"], p4: ["4C"] },
      { turn: turnOf("Q"), pile: [{ who: "p3", rank: "J", cards: ["QC"] }] },
    );
    expect(t.see("p1").me).toMatchObject({ matching: ["QS"], known: 1, canPlay: true, hint: "You have one queen.", ask: "Put down one or two cards and say they are queens." });
    expect(t.see("p2").me).toMatchObject({ known: 1, canPlay: false, canAnswer: false, hint: "You hold one of the four queens." });
    expect(t.see("p3").me).toMatchObject({ known: 1, hint: "You put one of the four queens in the pile yourself." });
    expect(t.see("p4").me).toMatchObject({ known: 0, hint: "You hold none of the four queens." });
    t.move("p1", play("KH"));
    expect(t.see("p1").me).toMatchObject({ putDown: { cards: ["KH"], honest: false }, canAnswer: false, answer: null, ask: "You lied. Look innocent." });
    expect(t.see("p2").me).toMatchObject({ putDown: null, canAnswer: true, answer: null, ask: "Is that really a queen?" });
  });

  it("doesn't ask for more cards than you have", () => {
    const ask = (...cards: Card[]) => rigged({ p1: cards }, { turn: turnOf("8") }).see("p1").me!.ask;
    expect(ask("2S", "3S", "4S", "5S", "6S")).toBe("Put down one to four cards and say they are eights.");
    expect(ask("2S", "3S", "4S")).toBe("Put down one to three cards and say they are eights.");
    expect(ask("2S", "3S")).toBe("Put down one or two cards and say they are eights.");
    expect(ask("2S")).toBe("Put down your last card and say it is an eight.");
  });

  it("says it plainly when you can account for every card of the rank", () => {
    const queens = ["QS", "QH", "QD", "QC"];
    const t = rigged({ p1: ["2S", "3S"], p2: queens, p3: ["4S"], p4: ["QS", "QH"] }, { turn: turnOf("Q"), pile: [{ who: "p3", rank: "J", cards: queens }, { who: "p4", rank: "J", cards: ["QD", "QC"] }] });
    expect(["p2", "p3", "p4"].map((id) => t.see(id).me!.hint)).toEqual([
      "You hold all four queens.",
      "You put all four queens in the pile yourself.",
      "You hold two of the four queens and put two in the pile.",
    ]);
  });

  it("gives the reason for the limit before anybody runs into it", () => {
    const t = rigged({ p1: ["2S", "3S", "4S", "5S", "6S"] }, { turn: turnOf("6") });
    const { limit } = t.see("p1").me!;
    expect(limit).toBe("Four cards at most. There are no more sixes than that.");
    expect(t.refused("p1", play("2S", "3S", "4S", "5S", "6S"))).toBe(limit);
  });

  it("says it when there is no way round a lie", () => {
    const t = rigged({ p1: ["KH", "KD"] }, { turn: turnOf("6") });
    expect(t.see("p1").me!.hint).toBe("You have no sixes, so this has to be a lie.");
  });

  it("holds the hand by rank, aces first", () => {
    const t = rigged({ p1: ["KH", "2S", "AD", "TS", "2H"] });
    expect(t.see("p1").me!.cards).toEqual(["AD", "2S", "2H", "TS", "KH"]);
  });

  it("gives nothing to the phones of people who only watch, and no hand to the TV", () => {
    const t = rigged({});
    expect(t.see("nobody")).toBeNull();
    expect(t.see(null).me).toBeUndefined();
  });
});

describe("the computer players", () => {
  /** How much p2 doubts p1, who says this many queens, while p2 holds some of them. */
  function doubtOf(count: number, queens: number, known: { doubted: number; caught: number } = { doubted: 0, caught: 0 }): number {
    const full = Object.fromEntries(["p1", "p2", "p3", "p4"].map((id, i) => [id, pack().filter((_, k) => k % 4 === i)]));
    const t = rigged(full, { turn: turnOf("Q") });
    const s = t.state;
    s.holding.p2 = [...["QS", "QH", "QD"].slice(0, queens), ...s.holding.p2.filter((c) => rankOf(c) !== "Q").slice(0, 13 - queens)];
    s.holding.p1 = ["KS", "KH", "KD", "KC", ...s.holding.p1.slice(0, 9)];
    Object.assign(s.deeds.p1, known);
    t.move("p1", play(...["KS", "KH", "KD", "KC"].slice(0, count)));
    return doubt(t.see("p2"));
  }

  it("hardly ever miss a lie they can prove", () => {
    const t = rigged({ p1: ["KS", "KH", "9S"], p2: ["QS", "QH", "QD", "2C"] }, { turn: turnOf("Q") });
    t.move("p1", play("KS", "KH"));
    const v = t.see("p2");
    expect(doubt(v)).toBe(1);
    const rng = seededRng(3);
    const missed = Array.from({ length: 1000 }, () => believes(v, "p2", rng)).filter(Boolean).length;
    expect(missed).toBeGreaterThan(10);
    expect(missed).toBeLessThan(90);
  });

  it("doubt more the more they hold themselves, and four at once more than two", () => {
    // Two aren't more suspicious than one: whoever has to lie mostly does it with a single card.
    expect(doubtOf(1, 1)).toBeGreaterThan(doubtOf(1, 0));
    expect(doubtOf(1, 2)).toBeGreaterThan(doubtOf(1, 1));
    expect(doubtOf(2, 1)).toBeGreaterThan(doubtOf(2, 0));
    expect(doubtOf(4, 0)).toBeGreaterThan(doubtOf(2, 0));
    expect(doubtOf(1, 0)).toBeLessThan(0.5);
  });

  it("remember who was caught, and who told the truth", () => {
    expect(doubtOf(1, 0, { doubted: 2, caught: 2 })).toBeGreaterThan(doubtOf(1, 0));
    expect(doubtOf(1, 0, { doubted: 2, caught: 0 })).toBeLessThan(doubtOf(1, 0));
  });

  it("lie with four cards as well now and then, so that four is never a sure thing", () => {
    const t = rigged({ p1: ["QS", "QH", "QD", "2S", "5S", "9S", "TS"] }, { turn: turnOf("Q") });
    const rng = seededRng(5);
    const four = Array.from({ length: 500 }, () => chooseCards(t.see("p1"), rng)).filter((c) => c.length === 4).length;
    expect(four).toBeGreaterThan(20);
    expect(four).toBeLessThan(120);
  });

  it("keep a lie small when there is a big pile to lose", () => {
    const big = (size: number) => {
      const t = rigged({ p1: ["2S", "5S", "9S", "TS", "KS"] }, { turn: turnOf("Q"), pile: [{ who: "p2", rank: "J", cards: pack().slice(0, size) }] });
      const rng = seededRng(5);
      return Array.from({ length: 300 }, () => chooseCards(t.see("p1"), rng)).filter((c) => c.length > 1).length;
    };
    expect(big(2)).toBeGreaterThan(30);
    expect(big(12)).toBe(0);
  });

  it("put down everything true they have, and now and then something extra", () => {
    const t = rigged({ p1: ["QS", "QH", "2S", "5S", "9S", "TS", "KS"] }, { turn: turnOf("Q") });
    const rng = seededRng(5);
    const sizes = Array.from({ length: 500 }, () => chooseCards(t.see("p1"), rng));
    expect(sizes.every((c) => c.includes("QS") && c.includes("QH"))).toBe(true);
    const extra = sizes.filter((c) => c.length > 2).length;
    expect(extra).toBeGreaterThan(40);
    expect(extra).toBeLessThan(150);
  });

  it("lie with the cards they need last", () => {
    // After queens, p1 gets threes, then sevens, then jacks. Aces come round last of all these.
    const t = rigged({ p1: ["3S", "7S", "JS", "AS"] }, { turn: turnOf("Q") });
    expect(t.see("p1").me!.coming.indexOf("A")).toBeGreaterThan(t.see("p1").me!.coming.indexOf("J"));
    const rng = seededRng(5);
    for (let i = 0; i < 100; i++) expect(chooseCards(t.see("p1"), rng)[0]).toBe("AS");
  });

  it("near the end, lie first with the cards that won't come round again", () => {
    const turn = 4 * ROUNDS - 11;
    const t = rigged({ p1: CALLED.filter((rank) => rank !== CALLED[(turn - 1) % 13]).map((rank) => `${rank}S`) }, { turn });
    const { coming } = t.see("p1").me!;
    expect(coming).toHaveLength(2);
    const rng = seededRng(5);
    for (let i = 0; i < 100; i++) for (const c of chooseCards(t.see("p1"), rng)) expect(coming).not.toContain(rankOf(c));
  });

  /** p1's last turn, with this many cards of the right rank and this many others. Everybody else holds five. */
  function lastTurnOf(right: number, wrong: number): Table {
    const turn = 4 * ROUNDS - 3;
    const rank = CALLED[(turn - 1) % 13];
    const cards = [...pack().filter((c) => rankOf(c) === rank).slice(0, right), ...pack().filter((c) => rankOf(c) !== rank).slice(0, wrong)];
    return rigged({ p1: cards }, { turn });
  }

  it("take one last chance, with just enough cards to be ahead, and don't lie if the truth will do", () => {
    const rng = seededRng(5);
    const sizes = (right: number, wrong: number) => {
      const v = lastTurnOf(right, wrong).see("p1");
      const puts = Array.from({ length: 200 }, () => chooseCards(v, rng));
      expect(puts.every((c) => v.me!.matching.every((x) => c.includes(x)))).toBe(true);
      return [...new Set(puts.map((c) => c.length))].sort();
    };
    // Seven cards against five: three have to go to be ahead. One of them is right.
    expect(sizes(1, 6)).toEqual([1, 3]);
    expect(sizes(0, 7)).toEqual([1, 3]);
    // Six against five, and two right ones: there is no need for more.
    expect(sizes(2, 4)).toEqual([2]);
    // Hopeless. Nobody would believe six cards.
    expect(sizes(1, 9)).toEqual([1]);
  });

  it("don't let somebody win on the last turn without asking questions", () => {
    const doubters = (turn: number) => {
      const eight = pack().slice(20, 28);
      const t = rigged({ p1: ["2S", "2D", "3D", "3S", "4S", "4D", "5S"], p2: eight, p3: eight, p4: eight }, { turn });
      t.move("p1", play("2S"));
      const v = t.see("p2");
      const rng = seededRng(5);
      return Array.from({ length: 1000 }, () => believes(v, "p2", rng)).filter((x) => !x).length;
    };
    // The same rank, the same cards, one time round the ranks earlier.
    const turn = 4 * ROUNDS - 3;
    expect(doubters(turn)).toBeGreaterThan(3 * doubters(turn - 13));
  });
});

/* ------------------------------------------------------------------ */
/* Whole games                                                         */
/* ------------------------------------------------------------------ */

const CARD = /"([2-9TJQKA][SHDC]'?)"/g;
const cardsIn = (x: unknown): string[] => [...JSON.stringify(x).matchAll(CARD)].map((m) => m[1]);

/** Every card of the pack is in exactly one hand or in the pile. */
function countCards(s: State, whole: ReadonlySet<Card>): void {
  const all = [...Object.values(s.holding).flat(), ...s.pile.flatMap((p) => p.cards)];
  if (all.length !== whole.size || new Set(all).size !== whole.size || !all.every((c) => whole.has(c))) {
    throw new Error(`the pack is not complete at ${s.hand}:${s.turn}:${s.phase}`);
  }
}

/** Nobody's screen names a card they have no business seeing. */
function checkSecrets(t: Table): void {
  const s = t.state;
  const open = s.phase === "reveal" ? s.pile.at(-1)!.cards : (s.out?.put.cards ?? []);
  for (const me of [null, ...s.order]) {
    const mine = me ? [...s.holding[me], ...s.pile.filter((p) => p.who === me).flatMap((p) => p.cards)] : [];
    const may = new Set([...open, ...mine]);
    for (const c of cardsIn(t.see(me))) if (!may.has(c)) throw new Error(`${me ?? "the TV"} can see ${c} at ${t.step}`);
  }
}

/** Looks at the table after every single move. */
class Watched extends Table {
  watch: (() => void) | null = null;
  override move(...args: Parameters<TestTable["move"]>) {
    const res = super.move(...args);
    this.watch?.();
    return res;
  }
  override pass(): boolean {
    const going = super.pass();
    this.watch?.();
    return going;
  }
}

type Player = (v: View, me: PlayerId, rng: () => number) => Move;

/** Plays a whole match without the hub, which makes it quick. Returns the state at the end. */
function playOut(people: number, seed: number, opts: { hands?: number; player?: Player; watch?: (s: State) => void } = {}): State {
  const rng = seededRng(seed);
  const seats = Array.from({ length: people }, (_, i) => ({ id: `p${i + 1}`, name: `P${i + 1}`, avatar: i, bot: false, connected: true, gone: false }));
  const table: TableOf = { now: 0, rng, seats, options: { hands: opts.hands ?? 1, clock: 0 }, gameNo: seed, seen: {}, clock: null, markSeen: () => {}, timer: () => {} };
  const player = opts.player ?? ((v, me) => rules.bot(v, me, rng, table)!);
  let s = rules.start(table);
  opts.watch?.(s);
  while (!rules.results(s, seats)) {
    const step = rules.step(s);
    for (const id of shuffle(rules.waiting(s), rng)) {
      const next = rules.move(s, id, player(rules.view(s, id, table), id, rng), table);
      if (isRefusal(next)) throw new Error(next.refused);
      s = next;
      opts.watch?.(s);
      if (rules.step(s) !== step) break;
    }
    // Nobody left to ask: the page turns.
    if (rules.step(s) === step) s = rules.timeout(s, table);
    opts.watch?.(s);
  }
  return s;
}

describe("whole games", () => {
  /** Throws cards and calls people cheats without looking. Nearly every pile is turned over, and mostly by several people. */
  const anything: Player = (v, _, rng) =>
    v.me!.canPlay ? play(...shuffle(v.me!.cards, rng).slice(0, 1 + Math.floor(rng() * 4))) : rng() < 0.5 ? CHEAT : BELIEVE;

  it("keep every card in the game, after every move of a few hundred games", () => {
    for (let seed = 1; seed <= 300; seed++) {
      const people = 3 + (seed % 6);
      const hands = seed % 20 === 0 ? 3 : 1;
      const whole = new Set(pack({ packs: people >= 6 ? 2 : 1 }));
      const s = playOut(people, seed, { hands, watch: (now) => countCards(now, whole), ...(seed % 4 === 0 ? { player: anything } : {}) });
      expect(s.hand).toBe(hands);
      expect(s.order.filter((id) => !s.holding[id].length)).toEqual(s.out ? [s.out.put.who] : []);
      if (!s.out) expect(s.turn).toBe(people * ROUNDS);
    }
  });

  it("do so at a real table with computers as well, clock and all", () => {
    for (let seed = 1; seed <= 16; seed++) {
      const people = 1 + (seed % 4);
      const bots = 4 - people + (seed % 3);
      const t = new Watched({ people, bots, seed, gameNo: seed });
      const whole = new Set(pack({ packs: people + bots >= 6 ? 2 : 1 }));
      t.watch = () => countCards(t.state, whole);
      t.play(20_000);
    }
  });

  it("never put a card on the wrong screen", () => {
    for (let seed = 1; seed <= 12; seed++) {
      const t = new Watched({ people: 3 + (seed % 6), seed });
      t.watch = () => checkSecrets(t);
      t.play(20_000);
    }
  });

  /** Shuffle everything a player can't see. If their screen changes, it was giving something away. */
  it("never give anything away about cards that are out of sight", () => {
    const rng = seededRng(9);
    for (let seed = 1; seed <= 12; seed++) {
      const t = new Table({ people: 3 + (seed % 5), seed });
      for (let i = 0; i < 60 && !t.over; i++) {
        const s = t.state;
        if (s.phase === "play" || s.phase === "window") {
          for (const me of [null, ...s.order]) {
            const other = structuredClone(s);
            const hidden = [...other.order.filter((id) => id !== me).map((id) => other.holding[id]), ...other.pile.filter((p) => p.who !== me).map((p) => p.cards)];
            const mixed = shuffle(hidden.flat(), rng);
            for (const place of hidden) place.splice(0, place.length, ...mixed.splice(0, place.length));
            for (const id of other.order) if (id !== me) other.deeds[id].lies = 9;
            for (const id of Object.keys(other.answers)) if (id !== me) other.answers[id] = other.answers[id] === "cheat" ? "believe" : "cheat";
            const info = { now: t.now, seats: [], options: t.table.options, gameNo: 1, clock: null };
            expect(rules.view(other, me, info)).toEqual(rules.view(structuredClone(s), me, info));
          }
        }
        if (t.answer() === 0) t.pass();
      }
    }
  });

  /** How long a hand of four people takes: 5 to 8 seconds a turn, and up to 5 for everybody to answer at once. Now and then somebody doesn't. */
  it("don't last all evening", () => {
    const pace = seededRng(1);
    const answerTime = () => (pace() < 0.05 ? WINDOW_SECONDS : 1.5 + 3.5 * pace());
    const seconds = { play: () => 5 + 3 * pace(), window: () => Math.max(answerTime(), answerTime(), answerTime()), reveal: () => REVEAL_SECONDS, summary: () => SUMMARY_SECONDS, over: () => 0 };
    let ranOut = 0;
    const minutes = Array.from({ length: 200 }, (_, i) => {
      let total = 0;
      let step = "";
      const s = playOut(4, i + 1, {
        watch: (now) => {
          if (rules.step(now) !== step) total += seconds[now.phase]();
          step = rules.step(now);
        },
      });
      expect(s.turn).toBeLessThanOrEqual(4 * ROUNDS);
      if (!s.out) ranOut++;
      return total / 60;
    }).sort((a, b) => a - b);
    expect(minutes[100]).toBeGreaterThan(6);
    expect(minutes[100]).toBeLessThan(8);
    expect(minutes[199]).toBeLessThan(10);
    // The last round is for hands that drag. Most still end the proper way, with somebody going out.
    expect(ranOut / 200).toBeLessThan(0.5);
  });

  /** How often p1 wins when p1 plays one way and the other three another. A win shared by two counts as half of one, and so on. */
  function winsOf(first: Player | undefined, others: Player | undefined, games: number): number {
    let won = 0;
    for (let seed = 1; seed <= games; seed++) {
      const bot: Player = (v, me, rng) => rules.bot(v, me, rng, { now: 0, seats: [], options: {}, gameNo: 1, clock: null })!;
      const s = playOut(4, seed, { player: (v, me, rng) => ((me === "p1" ? first : others) ?? bot)(v, me, rng) });
      const winners = rules.view(s, null, { now: 0, seats: [], options: {}, gameNo: 1, clock: null }).summary!.winners;
      if (winners.includes("p1")) won += 1 / winners.length;
    }
    return won / games;
  }

  it("are won by a computer player far more often than by people who just throw cards", () => {
    // One in four would be fair.
    expect(winsOf(undefined, anything, 150)).toBeGreaterThan(0.75);
  });

  it("aren't won by honesty alone: computer players hold their own against somebody careful", () => {
    // The truth where possible, one card where not, and no call without proof.
    const careful: Player = (v) => {
      const { canPlay, matching, cards, coming, known } = v.me!;
      if (!canPlay) return v.claim!.count > v.most - known ? CHEAT : BELIEVE;
      // The card whose rank comes round last, or not at all any more.
      const wait = (c: Card) => (coming.includes(rankOf(c)) ? coming.indexOf(rankOf(c)) : coming.length);
      return play(...(matching.length ? matching : [[...cards].sort((a, b) => wait(b) - wait(a))[0]]));
    };
    expect(winsOf(careful, undefined, 200)).toBeLessThan(0.48);
  });

  it("have computer players that decide in no time", () => {
    const t = new Table({ people: 8, seed: 1 });
    const v = t.see(t.state.current);
    const rng = seededRng(1);
    const from = performance.now();
    for (let i = 0; i < 200; i++) rules.bot(v, t.state.current, rng, { now: 0, seats: [], options: {}, gameNo: 1, clock: null });
    expect((performance.now() - from) / 200).toBeLessThan(5);
  });
});

/* ------------------------------------------------------------------ */

describe("without a TV", () => {
  it("shows everybody which rank each player has to say next", () => {
    const t = rigged({}, { turn: turnOf("Q") });
    const says = () => Object.values(t.see(null).seats).map((x) => x.says);
    expect(says()).toEqual(["Q", "K", "A", "2"]);
    t.move("p1", play("2C"));
    // Until everybody has answered, the queens are still p1's.
    expect(says()).toEqual(["Q", "K", "A", "2"]);
    t.answers();
    expect(says()).toEqual(["3", "K", "A", "2"]);
    // Whoever has had their last turn has nothing left to say.
    const last = rigged({}, { turn: 4 * (ROUNDS - 1) + 2, current: "p2" });
    expect(Object.values(last.see(null).seats).map((x) => x.says)).toEqual([null, ...last.state.order.slice(1).map((id) => last.see(id).seats[id].says)]);
    expect(last.see(null).seats.p1.says).toBeNull();
  });

  it("leaves more time to answer, because the phone may be lying on the bar", () => {
    for (const [pocket, seconds] of [
      [false, WINDOW_SECONDS],
      [true, POCKET_WINDOW_SECONDS],
    ] as const) {
      const t = new Table({ people: 4, pocket });
      const { current, holding } = t.state;
      t.move(current, play(holding[current][0]));
      expect(t.clock).toBe(seconds);
    }
  });

  it("shows the last hand before the game is over, for as long as people want to look", () => {
    const t = new Table({ people: 3, pocket: true });
    const s = t.state;
    s.holding[s.current] = s.holding[s.current].slice(0, 1);
    t.move(s.current, play(...s.holding[s.current]));
    t.answers();
    expect(t.state.phase).toBe("summary");
    expect(t.over).toBe(false);
    expect(t.clock).toBeGreaterThan(SUMMARY_SECONDS);
    t.pass();
    expect(t.over).toBe(true);
  });
});
