/** Cheat: the rules one by one, whole games between computer players, and who may see what. */

import { describe, expect, it, vi } from "vitest";
import { pack, rankOf, type Card } from "@/cards/cards";
import { seededRng, shuffle } from "@/game/rng";
import { believes, chooseCards, doubt } from "@/games/cheat/bot";
import { CALLED, REVEAL_SECONDS, SUMMARY_SECONDS, WINDOW_SECONDS, type State } from "@/games/cheat/engine";
import meta from "@/games/cheat/meta";
import rules, { type Move, type View } from "@/games/cheat/rules";
import type { Options, PlayerId } from "@/hub/contract";
import { TestTable } from "../hub/harness";

// Whole games take a while on a busy machine.
vi.setConfig({ testTimeout: 60_000 });

const PASS: Move = { type: "pass" };
const CALL: Move = { type: "call" };
const play = (...cards: Card[]): Move => ({ type: "play", cards });

class Table extends TestTable {
  constructor(opts: { people: number; bots?: number; seed?: number; options?: Options; gameNo?: number }) {
    super(meta, rules, { bots: 0, ...opts });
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
  /** Everyone but these lets it go, in seat order. */
  letGo(...except: PlayerId[]): void {
    const { order, current } = this.state;
    for (const id of order.filter((x) => x !== current && !except.includes(x))) this.move(id, PASS);
  }
}

/** A table in the middle of a hand: these cards, this turn, p1 to play. Seats that aren't mentioned hold a few low clubs. */
function rigged(holding: Record<PlayerId, Card[]>, at: { turn?: number; current?: PlayerId; pile?: State["pile"]; people?: number; options?: Options; bots?: number } = {}): Table {
  const t = new Table({ people: at.people ?? 4, bots: at.bots, options: at.options });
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
    expect(new Table({ people: 4, gameNo: 1, clock: null }).state.current).toBe("p2");
    expect(new Table({ people: 4, gameNo: 2, clock: null }).state.current).toBe("p3");
    expect(new Table({ people: 4, gameNo: 4, clock: null }).state.current).toBe("p1");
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
      t.letGo();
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
    expect(new Set(t.see("p2").me!.coming).size).toBe(13);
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
    expect(t.refused("p2", CALL)).toMatch(/nothing to call yet/);
    expect(t.refused("p2", PASS)).toMatch(/nothing to call yet/);
    t.move("p1", play("KS"));
    expect(t.refused("p2", play("2C"))).toMatch(/chance to call/);
    expect(t.refused("p1", CALL)).toMatch(/your own cards/);
    expect(t.refused("p1", PASS)).toMatch(/your own cards/);
    t.move("p2", CALL);
    expect(t.refused("p3", CALL)).toMatch(/turned over/);
  });

  it("allows up to eight with two packs", () => {
    const aces = ["AS", "AH", "AD", "AC", "AS'", "AH'", "AD'", "AC'"];
    const t = rigged({ p1: [...aces, "KS", "KH"] }, { people: 6 });
    expect(t.refused("p1", play(...aces, "KS"))).toMatch(/^Eight cards at most/);
    t.move("p1", play(...aces));
    expect(t.see(null).claim!.words).toBe("eight aces");
    t.move("p2", CALL);
    // The second pack's aces are aces too.
    expect(t.see(null).reveal).toMatchObject({ honest: true, wrong: [], taker: "p2" });
  });
});

describe("the window", () => {
  it("asks everyone else at once, under one label", () => {
    const t = rigged({});
    t.move("p1", play("2C"));
    const step = t.step;
    expect(rules.waiting(t.state)).toEqual(["p2", "p3", "p4"]);
    t.move("p3", PASS);
    t.move("p2", PASS);
    expect(t.step).toBe(step);
    t.move("p4", PASS);
    expect(t.step).toBe("1:2:play");
    expect(t.state.current).toBe("p2");
    expect(t.see(null).pile).toBe(1);
  });

  it("always has a clock, whatever the host chose for turns", () => {
    for (const clock of [0, 25, 60]) {
      const t = rigged({}, { options: { clock } });
      t.move("p1", play("2C"));
      expect(t.clock).toBe(WINDOW_SECONDS);
      t.move("p2", PASS);
      expect(t.clock).toBe(WINDOW_SECONDS);
      t.pass();
      expect(t.step).toBe("1:2:play");
      expect(t.clock).toBe(clock || null);
    }
  });

  it("closes quickly when only computer players are left to answer", () => {
    // Nobody holds anything that proves a lie, so mostly they let it go.
    for (let seed = 1; seed <= 20; seed++) {
      const t = new Table({ people: 1, bots: 3, seed, gameNo: 4, clock: null });
      const from = t.now;
      t.move("p1", play(t.state.holding.p1[0]));
      while (t.state.phase === "window") expect(t.pass()).toBe(true);
      expect(t.now - from).toBeLessThan(3500);
    }
  });

  it("doesn't wait for the clock once a person has let it go and the computers have too", () => {
    const t = new Table({ people: 2, bots: 2, seed: 2, gameNo: 4, clock: null });
    const from = t.now;
    t.move("p1", play(t.state.holding.p1[0]));
    t.move("p2", PASS);
    while (t.state.phase === "window") t.pass();
    expect(t.now - from).toBeLessThan(3500);
  });

  it("lets you change your mind while it is open", () => {
    const t = rigged({ p1: ["KS", "9H"] });
    t.move("p1", play("KS"));
    t.move("p2", PASS);
    expect(t.see("p2").me).toMatchObject({ letGo: true, canPass: false, canCall: true });
    t.move("p2", PASS);
    t.move("p2", CALL);
    expect(t.see(null).reveal).toMatchObject({ caller: "p2", taker: "p1" });
  });

  it("goes to whoever calls first", () => {
    const t = rigged({ p1: ["KS", "9H"] });
    t.move("p1", play("KS"));
    const step = t.step;
    t.move("p4", CALL, { step });
    const late = t.move("p2", CALL, { step, quiet: true });
    expect(late).toMatchObject({ ok: false, code: "stale" });
    expect(t.see(null).reveal!.caller).toBe("p4");
  });

  it("tells nobody who has let it go, not even by who the table waits for", () => {
    const before = rigged({ p1: ["KS", "9H"] });
    before.move("p1", play("KS"));
    const seen = (t: Table) => ["p1", "p3", "p4", null].map((me) => JSON.stringify(t.view(me)));
    const quiet = seen(before);
    before.move("p2", PASS);
    expect(seen(before)).toEqual(quiet);
  });

  it("still moves on when somebody lets it go and then leaves", () => {
    const t = rigged({ p1: ["KS", "9H"] });
    t.move("p1", play("KS"));
    t.move("p2", PASS);
    t.leave("p2");
    expect(rules.waiting(t.state)).toEqual(["p3", "p4"]);
    t.move("p3", PASS);
    t.move("p4", PASS);
    expect(t.step).toBe("1:2:play");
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
    t.move("p2", CALL);
    expect(t.clock).toBe(REVEAL_SECONDS);
    expect(rules.waiting(t.state)).toEqual([]);
    expect(t.see(null).reveal).toEqual({
      caller: "p2",
      who: "p1",
      cards: ["7S"],
      wrong: ["7S"],
      honest: false,
      taker: "p1",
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
    t.move("p3", CALL);
    expect(t.see(null).reveal).toMatchObject({ honest: true, wrong: [], taker: "p3", pile: 5, line: "They really are queens. {p3} takes the whole pile, 5 cards." });
    t.pass();
    // Five low clubs from the start, and five from the pile. Play goes on to the left of whoever put the cards down.
    expect(t.see(null)).toMatchObject({ pile: 0, current: "p2", seats: { p1: { cards: 1 }, p3: { cards: 10 } } });
  });

  it("counts one wrong card among the right ones as a lie", () => {
    const t = rigged({ p1: ["QS", "QD", "8S", "9S"] }, { turn: turnOf("Q") });
    t.move("p1", play("QS", "8S", "QD"));
    t.move("p2", CALL);
    expect(t.see(null).reveal).toMatchObject({ honest: false, wrong: ["8S"], taker: "p1", line: "Only two of those are queens. {p1} takes the whole pile, 3 cards." });
  });

  it("clears the pile, so that old cards are forgotten", () => {
    const t = rigged({ p1: ["7S", "8S"], p3: ["TH", "9H", "9D"] }, { turn: turnOf("Q"), pile });
    expect(t.see("p3").me!.inPile).toEqual(["TC", "TD"]);
    t.move("p1", play("7S"));
    t.move("p2", CALL);
    t.pass();
    expect(t.see("p3").me!.inPile).toEqual([]);
    expect(t.see(null).said).toEqual([]);
  });
});

describe("the last card", () => {
  const four = { p1: ["QS"], p2: ["2C", "3C"], p3: ["4C", "5C", "6C"], p4: ["7C", "8C"] };

  it("wins once the others have let it go, and the rest are placed by what they hold", () => {
    const t = rigged(four, { turn: turnOf("Q") });
    t.move("p1", play("QS"));
    expect(t.see(null).news.at(-1)).toMatchObject({ text: "{p1} puts down their last card and says it is a queen.", sound: "big" });
    expect(t.see(null).summary).toBeNull();
    t.letGo();
    const v = t.see(null);
    expect(v.phase).toBe("summary");
    expect(t.clock).toBe(SUMMARY_SECONDS);
    expect(v.summary).toMatchObject({ winner: "p1", final: true, liar: null, last: { cards: ["QS"], honest: true, called: false, claim: "one queen" } });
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
    expect(t.see(null).summary).toMatchObject({ winner: "p1", last: { cards: ["7S"], honest: false }, liar: "{p1} told one lie and was never caught." });
    expect(t.see(null).summary!.line).toBe("{p1} has no cards left and wins the hand. That last card was a seven, by the way, not a queen.");
  });

  it("wins if the call was wrong, and the caller has the pile to show for it", () => {
    const t = rigged(four, { turn: turnOf("Q") });
    t.move("p1", play("QS"));
    t.move("p2", CALL);
    expect(t.state.phase).toBe("reveal");
    t.pass();
    expect(t.see(null).summary).toMatchObject({ winner: "p1", last: { called: true } });
    expect(t.see(null).summary!.rows.map((r) => [r.id, r.cards])).toEqual([
      ["p1", 0],
      ["p4", 2],
      ["p2", 3],
      ["p3", 3],
    ]);
  });

  it("isn't the last card if it was a lie and somebody called", () => {
    const t = rigged({ ...four, p1: ["7S"] }, { turn: turnOf("Q"), pile: [{ who: "p4", rank: "J", cards: ["JH"] }] });
    t.move("p1", play("7S"));
    t.move("p3", CALL);
    t.pass();
    expect(t.see(null)).toMatchObject({ phase: "play", current: "p2", rank: "K", summary: null, seats: { p1: { cards: 2 } } });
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
    t.letGo();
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
      headline: "Dee wins with 5 points",
    });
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
    t.move("p2", CALL);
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
    expect(t.see("p1").me).toMatchObject({ matching: ["QS"], known: 1, canPlay: true, hint: "You have one queen.", ask: "Put down one to four cards and say they are queens." });
    expect(t.see("p2").me).toMatchObject({ known: 1, canPlay: false, canCall: false, hint: "You hold one of the four queens." });
    expect(t.see("p3").me).toMatchObject({ known: 1, hint: "You put one of the four queens in the pile yourself." });
    expect(t.see("p4").me).toMatchObject({ known: 0, hint: "You hold none of the four queens." });
    t.move("p1", play("KH"));
    expect(t.see("p1").me).toMatchObject({ putDown: { cards: ["KH"], honest: false }, canCall: false, ask: "You lied. Look innocent." });
    expect(t.see("p2").me).toMatchObject({ putDown: null, canCall: true, canPass: true, ask: "Is that really a queen?" });
  });

  it("says it when there is no way round a lie", () => {
    const t = rigged({ p1: ["KH", "KD"] }, { turn: turnOf("6") });
    expect(t.see("p1").me!.hint).toBe("You have no sixes, so this has to be a lie.");
  });

  it("holds the hand by rank, aces first", () => {
    const t = rigged({ p1: ["KH", "2S", "AD", "TS", "2H"] });
    expect(t.see("p1").me!.cards).toEqual(["AD", "2S", "2H", "TS", "KH"]);
  });

  it("gives people who only watch the same as the TV", () => {
    const t = rigged({});
    expect(t.see("nobody")).toEqual(t.see(null));
    expect(t.see(null).me).toBeUndefined();
  });
});

describe("the computer players", () => {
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

  it("doubt more the more is claimed and the more they hold themselves", () => {
    const full = Object.fromEntries(["p1", "p2", "p3", "p4"].map((id, i) => [id, pack().filter((_, k) => k % 4 === i)]));
    const claim = (n: number, queens: number) => {
      const t = rigged(full, { turn: turnOf("Q") });
      const other = t.state.holding.p2.filter((c) => rankOf(c) !== "Q");
      t.state.holding.p2 = [...["QS", "QH", "QD"].slice(0, queens), ...other.slice(0, 13 - queens)];
      t.state.holding.p1 = ["KS", "KH", "KD", "KC", ...t.state.holding.p1.slice(0, 9)];
      t.move("p1", play(...["KS", "KH", "KD", "KC"].slice(0, n)));
      return doubt(t.see("p2"));
    };
    expect(claim(2, 0)).toBeGreaterThan(claim(1, 0));
    expect(claim(3, 0)).toBeGreaterThan(claim(2, 0));
    expect(claim(1, 2)).toBeGreaterThan(claim(1, 0));
    expect(claim(1, 0)).toBeLessThan(0.5);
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
  const open = s.phase === "reveal" ? s.pile.at(-1)!.cards : (s.ending?.put.cards ?? []);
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

describe("whole games", () => {
  it("keep every card in the game, after every move of a few hundred games", () => {
    let hands = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const people = 3 + (seed % 6);
      const t = new Watched({ people, seed, gameNo: seed, options: { hands: seed % 20 === 0 ? 3 : 1 } });
      const whole = new Set(pack({ packs: people >= 6 ? 2 : 1 }));
      t.watch = () => countCards(t.state, whole);
      t.play(20_000);
      hands += t.state.hand;
      const s = t.state;
      const winner = s.order.filter((id) => !s.holding[id].length);
      expect(winner).toEqual([s.ending!.put.who]);
    }
    expect(hands).toBe(200 + 10 * 2);
  });

  it("never put a card on the wrong screen", () => {
    for (let seed = 1; seed <= 18; seed++) {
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
            for (const id of other.order) if (id !== me) Object.assign(other.deeds[id], { lies: 9, caught: 3 });
            other.letGo = s.letGo.filter((id) => id === me);
            const info = { now: t.now, seats: [], options: t.table.options, gameNo: 1, clock: null };
            expect(rules.view(other, me, info)).toEqual(rules.view(structuredClone(s), me, info));
          }
        }
        if (t.answer() === 0) t.pass();
      }
    }
  });

  it("don't last all evening", () => {
    const turns: number[] = [];
    for (let seed = 1; seed <= 60; seed++) {
      const t = new Table({ people: 4, seed, gameNo: seed, clock: null }).play(20_000);
      turns.push(t.state.turn);
    }
    turns.sort((a, b) => a - b);
    expect(turns[30]).toBeGreaterThan(35);
    expect(turns[30]).toBeLessThan(90);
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
