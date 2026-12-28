/** Trapdoor, rule by rule (docs/TABLES.md), and then a few hundred whole games. */

import { describe, expect, it } from "vitest";
import type { Card, Rank } from "@/cards/cards";
import { seededRng, shuffle } from "@/game/rng";
import { chanceOf, chooseMove, suspicion } from "@/games/trapdoor/bot";
import { smallPack, type State } from "@/games/trapdoor/engine";
import meta from "@/games/trapdoor/meta";
import rules, { type Move, type View } from "@/games/trapdoor/rules";
import type { Options, PlayerId } from "@/hub/contract";
import { TestTable, type AnyRules } from "../hub/harness";

const stateOf = (t: TestTable) => t.table.state as State;
const see = (t: TestTable, me: PlayerId | null) => t.view(me).view as View;
const play = (...cards: Card[]): Move => ({ type: "play", cards });
const CALL: Move = { type: "call" };

function sit(people: number, opts: { seed?: number; options?: Options; gameNo?: number; pocket?: boolean } = {}): TestTable {
  return new TestTable(meta, rules as AnyRules, { people, bots: 0, ...opts });
}

/**
 * A table past the deal, with these cards in these hands and p1 to play. The
 * rest of the pack is out of play, so that the cards still add up.
 */
function table(hands: Record<PlayerId, Card[]>, opts: { rank?: Rank; options?: Options; boards?: Record<PlayerId, number>; round?: number; scores?: Record<PlayerId, number>; pocket?: boolean } = {}): TestTable {
  const t = sit(Object.keys(hands).length, { options: opts.options, pocket: opts.pocket });
  t.pass();
  const s = stateOf(t);
  const used = Object.values(hands).flat();
  s.hands = hands;
  s.aside = smallPack(s.order.length).filter((c) => !used.includes(c));
  s.rank = opts.rank ?? "Q";
  s.round = opts.round ?? 1;
  Object.assign(s.boards, opts.boards);
  Object.assign(s.scores, opts.scores);
  return t;
}

/** Makes the next step on the trapdoor hold, or not. */
function fate(t: TestTable, falls: boolean): void {
  t.rng = () => (falls ? 0 : 0.999);
}

const text = (t: TestTable) => stateOf(t).news.map((n) => n.text);

describe("the pack and the deal", () => {
  it("has six of each rank and two jokers, with jacks from five players on and tens from seven", () => {
    for (const [players, ranks] of [[3, "QKA"], [4, "QKA"], [5, "JQKA"], [6, "JQKA"], [7, "TJQKA"], [8, "TJQKA"]] as const) {
      const cards = smallPack(players);
      expect(new Set(cards).size).toBe(cards.length);
      expect(cards.length).toBe(ranks.length * 6 + 2);
      for (const r of ranks) expect(cards.filter((c) => c[0] === r)).toHaveLength(6);
      expect(cards.filter((c) => c[0] === "X")).toHaveLength(2);
    }
  });

  it("deals five each, four from six players on, and puts the rest aside", () => {
    for (const [players, each, aside] of [[3, 5, 5], [4, 5, 0], [5, 5, 1], [6, 4, 2], [7, 4, 4], [8, 4, 0]]) {
      const s = stateOf(sit(players));
      for (const id of s.order) expect(s.hands[id]).toHaveLength(each);
      expect(s.aside).toHaveLength(aside);
    }
  });

  it("names the rank, gives everybody three seconds to look, and then waits for the starter", () => {
    const t = sit(4, { gameNo: 3 });
    expect(see(t, null)).toMatchObject({ phase: "deal", round: 1, rounds: 10, turn: "p3" });
    expect(text(t)[0]).toBe(`Tonight we're collecting ${see(t, null).ranks}.`);
    expect(t.view(null).clock!.total).toBe(3000);
    expect(rules.waiting(stateOf(t))).toEqual([]);
    expect(t.move("p3", play(stateOf(t).hands.p3[0]), { quiet: true })).toMatchObject({ ok: false, message: expect.stringContaining("Have a look") });
    t.pass();
    expect(rules.waiting(stateOf(t))).toEqual(["p3"]);
    // No clock unless the host wants one.
    expect(t.view(null).clock).toBeNull();
  });

  it("never collects the same rank twice in a row", () => {
    const t = sit(4, { seed: 7, options: { rounds: 15 } });
    const ranks: Rank[] = [stateOf(t).rank];
    for (let round = 1; !t.over; ) {
      if (t.answer() === 0) t.pass();
      const s = stateOf(t);
      if (s.round > round) {
        round = s.round;
        ranks.push(s.rank);
      }
    }
    expect(ranks).toHaveLength(15);
    ranks.slice(1).forEach((r, i) => expect(r).not.toBe(ranks[i]));
  });
});

describe("a turn", () => {
  const four = () =>
    table({ p1: ["QS", "KS", "KH", "AS", "X1"], p2: ["QH", "QC", "KC", "AH", "AC"], p3: ["QD", "KD", "AD", "KS'", "AS'"], p4: ["QS'", "QH'", "KH'", "AH'", "X2"] });

  it("takes one to three cards of your own, face down", () => {
    const t = four();
    const refused = (me: PlayerId, move: Move) => (t.move(me, move, { quiet: true }) as { message?: string }).message;
    expect(refused("p1", play())).toBe("Pick one, two or three cards first.");
    expect(refused("p1", play("QS", "KS", "KH", "AS"))).toBe("Three cards at most. Put one back.");
    expect(refused("p1", play("QH"))).toContain("don't have those cards");
    expect(refused("p1", play("QS", "QS"))).toContain("don't have those cards");
    expect(refused("p2", play("QH"))).toBe("It's not your turn yet.");
    expect(refused("p1", CALL)).toContain("Nobody has said anything yet");

    t.move("p1", play("KS", "KH", "X1"));
    const tv = see(t, null);
    expect(tv.top).toEqual({ who: "p1", count: 3, claim: "three queens" });
    expect(tv.plays).toEqual([{ who: "p1", count: 3 }]);
    expect(tv.seats.p1).toMatchObject({ cards: 2, down: 3, empty: false });
    expect(tv).toMatchObject({ turn: "p2", next: "p3", claimed: 3, possible: 8, packSize: 20, call: null, walk: null });
    expect(tv.status).toBe("{p1} says three queens. Does {p2} believe it?");
    expect(text(t).at(-1)).toBe("{p1} starts with three queens, or so they say.");
  });

  it("tells a phone everything its owner needs, and nobody else", () => {
    const t = four();
    t.move("p1", play("QS", "KS"));
    const mine = see(t, "p1").mine!;
    // Real ones last, so that they sit together.
    expect(mine.hand).toEqual(["KH", "AS", "X1"]);
    expect(mine.real).toEqual(["X1"]);
    expect(mine.down).toEqual(["QS", "KS"]);
    expect(mine).toMatchObject({ canPlay: false, canCall: false, whyNotPlay: "It's not your turn yet.", most: 3, elsewhere: 6 });
    expect(see(t, "p2").mine).toMatchObject({ canPlay: true, canCall: true, whyNotPlay: null, whyNotCall: null, real: ["QH", "QC"], elsewhere: 6 });
    expect(see(t, null).mine).toBeUndefined();
  });

  it("means believing when you play on: only the last play can be called", () => {
    const t = four();
    t.move("p1", play("KS")); // a lie, and it gets through
    t.move("p2", play("QH"));
    t.move("p3", CALL);
    expect(see(t, null).call).toMatchObject({ accused: "p2", lie: false, loser: "p3", cards: [{ card: "QH", real: true }] });
  });

  it("only lets the next player call", () => {
    const t = four();
    t.move("p1", play("KS"));
    for (const id of ["p1", "p3", "p4"]) expect(t.move(id, CALL, { quiet: true }).ok).toBe(false);
    expect(t.move("p2", CALL).ok).toBe(true);
  });

  it("skips whoever has no cards left", () => {
    const t = table({ p1: ["QS", "KS"], p2: ["QH"], p3: ["KD", "AD"], p4: ["AH'", "KH'"] });
    t.move("p1", play("QS"));
    t.move("p2", play("QH"));
    expect(text(t).at(-1)).toBe("{p2} believes it and says one queen. They have no cards left.");
    t.move("p3", play("KD"));
    t.move("p4", play("KH'"));
    expect(see(t, null)).toMatchObject({ turn: "p1", next: "p3" });
    t.move("p1", play("KS"));
    expect(see(t, null).turn).toBe("p3");
    expect(see(t, "p2").mine!.whyNotPlay).toContain("out of cards");
    expect(see(t, null).seats.p2).toMatchObject({ empty: true, cards: 0, down: 1 });
  });

  it("makes the last player with cards call, all by itself", () => {
    const t = table({ p1: ["QS"], p2: ["KD"], p3: ["AD", "AH", "QH"] });
    t.move("p1", play("QS"));
    expect(see(t, "p2").mine!.lastCardsGetCalled).toBe(true);
    t.move("p2", play("KD"));
    expect(see(t, null)).toMatchObject({ phase: "lastcall", turn: "p3", next: null, call: null });
    expect(rules.waiting(stateOf(t))).toEqual([]);
    expect(t.move("p3", play("QH"), { quiet: true })).toMatchObject({ ok: false, message: expect.stringContaining("this call makes itself") });
    expect(t.view(null).clock!.total).toBe(3000);
    t.pass();
    expect(see(t, null).call).toMatchObject({ caller: "p3", accused: "p2", lie: true, winner: "p3", loser: "p2" });
  });

  it("doesn't warn about the last cards while two others can still answer", () => {
    const t = table({ p1: ["QS"], p2: ["KD"], p3: ["AD", "AH"] });
    expect(see(t, "p1").mine!.lastCardsGetCalled).toBe(false);
  });

  it("gives a turn a clock if the host wants one, and plays something sensible when it runs out", () => {
    const t = sit(4, { options: { clock: 25 } });
    t.pass();
    expect(t.view(null).clock!.total).toBe(25_000);
    const before = t.step;
    t.now += 25_000;
    t.pass();
    expect(t.step).not.toBe(before);
    expect(stateOf(t).plays).toHaveLength(1);
    expect(text(t)).toContain("The computer plays this one for {p1}.");
  });

  it("can be skipped by the host in every phase, and always moves on", () => {
    const t = sit(3, { options: { rounds: 5 } });
    const seen = new Set<string>();
    for (let i = 0; !t.over; i++) {
      expect(i).toBeLessThan(500);
      seen.add(stateOf(t).phase);
      const before = t.step;
      t.skip();
      expect(t.step).not.toBe(before);
    }
    expect([...seen].sort()).toEqual(["deal", "landed", "reveal", "stepping", "turn"]);
    // Without a clock nobody ran out of time, so nobody is told so.
    expect(text(t).join(" ")).not.toContain("Time's up");
  });
});

describe("the call", () => {
  const start = () => table({ p1: ["QS", "KS", "X1", "AS"], p2: ["QH", "KC"], p3: ["QD", "KD"] });

  it("pays the caller 200 for a lie, and sends the liar to the trapdoor", () => {
    const t = start();
    t.move("p1", play("QS", "KS", "AS"));
    t.move("p2", CALL);
    const tv = see(t, null);
    expect(tv.phase).toBe("reveal");
    expect(tv.call).toEqual({
      caller: "p2",
      accused: "p1",
      lie: true,
      winner: "p2",
      loser: "p1",
      claim: "three queens",
      points: 200,
      cards: [
        { card: "QS", real: true },
        { card: "KS", real: false },
        { card: "AS", real: false },
      ],
    });
    expect(tv.seats.p2).toMatchObject({ score: 200, gained: 200 });
    expect(tv.seats.p1).toMatchObject({ score: 0, tally: { called: 1, caught: 1, right: 0, gotAway: null } });
    // The hub shows the points at the top of every phone: not before the TV has turned the cards over.
    expect(t.view("p2").seats.map((seat) => seat.score)).toEqual([0, 0, 0]);
    expect(text(t).slice(-2)).toEqual(["{p2} calls {p1} a liar.", "It was a lie: a king and an ace. 200 points for {p2}."]);
    expect(t.view(null).clock!.total).toBe(4000);
    t.pass();
    expect(t.view("p2").seats.map((seat) => seat.score)).toEqual([0, 200, 0]);
  });

  it("pays the honest player 200 when the caller was wrong", () => {
    const t = start();
    t.move("p1", play("QS"));
    t.move("p2", CALL);
    expect(see(t, null).call).toMatchObject({ lie: false, winner: "p1", loser: "p2" });
    expect(see(t, null).seats.p1).toMatchObject({ score: 200, tally: { called: 1, caught: 0, right: 1 } });
    expect(text(t).at(-1)).toBe("It was real all along. 200 points for {p1}.");
  });

  it("lets jokers pass for anything", () => {
    const t = start();
    t.move("p1", play("X1", "QS"));
    t.move("p2", CALL);
    expect(see(t, null).call).toMatchObject({ lie: false, cards: [{ card: "X1", real: true }, { card: "QS", real: true }] });
    // Said out loud, or a joker among queens looks like a mistake.
    expect(text(t).at(-1)).toBe("They were real all along, because jokers pass for anything. 200 points for {p1}.");
    const u = start();
    u.move("p1", play("X1"));
    u.move("p2", CALL);
    expect(text(u).at(-1)).toBe("It was a joker, and jokers pass for anything. 200 points for {p1}.");
  });

  it("only counts the lies when a joker lies among them", () => {
    const t = start();
    t.move("p1", play("X1", "KS", "QS"));
    t.move("p2", CALL);
    expect(see(t, null).call).toMatchObject({ lie: true, loser: "p1" });
    expect(text(t).at(-1)).toBe("It was a lie: a king. 200 points for {p2}.");
  });
});

describe("the trapdoor", () => {
  /** p1 lies, p2 calls it, and the table stands at the reveal. */
  function caught(boards = 6, opts: { round?: number; scores?: Record<PlayerId, number> } = {}): TestTable {
    const t = table({ p1: ["KS", "AS"], p2: ["QH", "KC"], p3: ["QD", "KD"] }, { boards: { p1: boards }, ...opts });
    t.move("p1", play("KS"));
    t.move("p2", CALL);
    return t;
  }

  it("steps first and decides afterwards, so that there is nothing to peek at", () => {
    const t = caught();
    expect(see(t, null).walk).toBeNull();
    t.pass();
    expect(see(t, null)).toMatchObject({ phase: "stepping", walk: { who: "p1", odds: 6, outcome: null, points: null }, seats: { p1: { score: 0, odds: 6 } } });
    // Not in the state either: the same moment can still go both ways.
    const saved = structuredClone(t.table);
    fate(t, false);
    t.pass();
    expect(see(t, null).walk).toEqual({ who: "p1", odds: 6, outcome: "held", points: 50 });
    t.table = saved;
    fate(t, true);
    t.pass();
    expect(see(t, null).walk).toEqual({ who: "p1", odds: 6, outcome: "fell", points: -400 });
  });

  it("pays 50 when it holds, and uses up one safe board", () => {
    const t = caught();
    fate(t, false);
    t.pass();
    t.pass();
    expect(see(t, null).seats.p1).toMatchObject({ score: 50, gained: 50, odds: 5, tally: { steps: 1, falls: 0 } });
    expect(text(t).at(-1)).toBe("It holds. {p1} gets 50 points for their nerves.");
  });

  it("costs 400 to fall, and brings six fresh boards", () => {
    const t = caught(3);
    fate(t, true);
    t.pass();
    t.pass();
    expect(see(t, null).seats.p1).toMatchObject({ score: -400, gained: -400, odds: 6, tally: { steps: 1, falls: 1 } });
    // Nobody else's boards change.
    expect(see(t, null).seats.p2.odds).toBe(6);
  });

  it("always gives way when only the rotten board is left", () => {
    const t = caught(1);
    fate(t, false);
    t.pass();
    expect(text(t).at(-1)).toContain("Only the rotten board is left");
    t.pass();
    expect(see(t, null).walk!.outcome).toBe("fell");
  });

  it("falls as often as the TV says: 1 in 6, 1 in 5 and so on", () => {
    for (let boards = 6; boards >= 2; boards--) {
      const t = caught(boards);
      t.pass();
      const state = JSON.stringify(stateOf(t));
      const rng = seededRng(boards);
      const info = { ...t.view(null), gameNo: 1, rng, now: 0, seen: {}, markSeen() {}, timer() {}, clock: null };
      let falls = 0;
      for (let i = 0; i < 6000; i++) falls += rules.timeout(JSON.parse(state), info).walk!.fell ? 1 : 0;
      expect(falls / 6000).toBeGreaterThan(1 / boards - 0.025);
      expect(falls / 6000).toBeLessThan(1 / boards + 0.025);
    }
  });

  it("deals new cards afterwards, and whoever stepped on it starts", () => {
    const t = table({ p1: ["QS", "KS"], p2: ["QH", "KC"], p3: ["QD", "KD"] });
    t.move("p1", play("QS"));
    t.move("p2", CALL);
    t.pass();
    t.pass();
    t.pass();
    const s = stateOf(t);
    expect(s).toMatchObject({ phase: "deal", round: 2, turn: "p2", plays: [], call: null, walk: null, gained: { p1: 0, p2: 0, p3: 0 } });
    for (const id of s.order) expect(s.hands[id]).toHaveLength(5);
    expect(s.scores.p1).toBe(200);
    // Boards are kept from round to round.
    expect([5, 6]).toContain(s.boards.p2);
  });

  it("says what the walk means for the next one", () => {
    const after = (t: TestTable, falls: boolean) => {
      fate(t, falls);
      t.pass();
      t.pass();
      return see(t, null).status;
    };
    expect(after(caught(), false)).toBe("The trapdoor holds. Next time it's 1 in 5 for {p1}.");
    expect(after(caught(2), false)).toBe("The trapdoor holds. Only the rotten board is left for {p1}.");
    expect(after(caught(2), true)).toBe("{p1} fell through. Their trapdoor gets six new boards.");
    // There is no next time after the last round.
    expect(after(caught(6, { round: 10 }), false)).toBe("The trapdoor holds. {p1} is safe.");
    expect(after(caught(6, { round: 10 }), true)).toBe("{p1} fell through.");
  });

  it("announces the last round, and promises no new cards after it", () => {
    const early = caught();
    expect(see(early, "p3").mine!.whyNotPlay).toContain("New cards are coming");
    const t = caught(6, { round: 9 });
    for (let i = 0; i < 3; i++) t.pass();
    expect(text(t).at(-1)).toMatch(/^Last round, and now we're collecting (kings|aces)\.$/);
    expect(see(caught(6, { round: 10 }), "p3").mine!.whyNotPlay).not.toContain("New cards");
  });

  it("ends after the last round, most points first", () => {
    const t = caught(6, { round: 10, scores: { p1: 300, p2: 100, p3: 400 } });
    fate(t, false);
    for (let i = 0; i < 3; i++) t.pass();
    // p1: 300 + 50. p2: 100 + 200. p3: 400.
    expect(t.table.results).toEqual({
      headline: "Cy wins with 400 points",
      places: [
        { id: "p3", score: 400, place: 1 },
        { id: "p1", score: 350, place: 2 },
        { id: "p2", score: 300, place: 3 },
      ],
    });
    expect(text(t).at(-1)).toBe("That was the last round. {p3} wins.");
  });

  it("shares the win on equal points, and can be won below zero", () => {
    const t = caught(6, { round: 10, scores: { p1: 0, p2: -250, p3: -50 } });
    fate(t, true);
    for (let i = 0; i < 3; i++) t.pass();
    expect(t.table.results!.headline).toBe("Bo and Cy share the win with minus 50 points");
  });

  it("tells who got away with what, but only once it is over", () => {
    const t = table({ p1: ["KS", "AS"], p2: ["QH", "KC", "AC"], p3: ["QD", "KD"] }, { round: 10 });
    t.move("p1", play("KS"));
    t.move("p2", play("KC"));
    t.move("p3", CALL);
    for (const me of [null, "p1", "p2", "p3"]) for (const seat of Object.values(see(t, me).seats)) expect(seat.tally.gotAway).toBeNull();
    for (let i = 0; i < 3; i++) t.pass();
    const seats = see(t, null).seats;
    expect([seats.p1.tally.gotAway, seats.p2.tally.gotAway, seats.p3.tally.gotAway]).toEqual([1, 0, 0]);
  });
});

describe("without a TV", () => {
  it("has room for eight, and nobody is told to look at a TV", () => {
    expect(meta.players.max).toBe(6);
    expect(meta.pocket).toMatchObject({ players: { max: 8, fillTo: 3 } });
    const t = table({ p1: ["KS", "AS"], p2: ["QH", "KC"], p3: ["QD", "KD"] }, { pocket: true });
    const refusal = () => {
      const res = t.move("p1", play("AS"), { quiet: true });
      return res.ok ? "" : res.message;
    };
    t.move("p1", play("KS"));
    t.move("p2", CALL);
    expect(refusal()).toBe("Just watch. New cards are coming after this.");
    stateOf(t).round = stateOf(t).rounds;
    expect(refusal()).toBe("Just watch. This is how it ends.");
  });

  it("collects tens as well once there are seven", () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 40; seed++) seen.add(see(sit(8, { seed, pocket: true }), "p8").ranks);
    expect([...seen].sort()).toEqual(["aces", "jacks", "kings", "queens", "tens"]);
    const t = table({ p1: ["TS", "AS"], p2: ["QH"], p3: ["QD"], p4: ["QS"], p5: ["KD"], p6: ["KH"], p7: ["AD"] }, { rank: "T", pocket: true });
    t.move("p1", play("TS"));
    expect(see(t, "p2")).toMatchObject({ top: { claim: "one ten" }, possible: 8, packSize: 32 });
    t.move("p2", CALL);
    expect(see(t, null).call).toMatchObject({ lie: false, winner: "p1", loser: "p2" });
  });

  it("gives people longer to look down at the cards and at the trapdoor", () => {
    const clocks = (pocket: boolean) => {
      const t = table({ p1: ["KS", "AS"], p2: ["QH", "KC"], p3: ["QD", "KD"] }, { pocket });
      t.move("p1", play("KS"));
      t.move("p2", CALL);
      return ["reveal", "stepping", "landed"].map((phase) => {
        expect(stateOf(t).phase).toBe(phase);
        const { total } = t.view(null).clock!;
        t.pass();
        return total;
      });
    };
    const [tv, alone] = [clocks(false), clocks(true)];
    expect(tv).toEqual([4000, 3000, 3500]);
    alone.forEach((ms, i) => expect(ms).toBeGreaterThan(tv[i]));
  });

  it("counts the lies nobody caught before the game is over, and then it is", () => {
    const t = table({ p1: ["KS", "AS"], p2: ["QH", "KC", "AC"], p3: ["QD", "KD"] }, { round: 10, pocket: true });
    t.move("p1", play("KS"));
    t.move("p2", play("KC"));
    t.move("p3", CALL);
    for (let i = 0; i < 3; i++) t.pass();
    expect(stateOf(t).phase).toBe("tally");
    expect(t.over).toBe(false);
    expect(rules.waiting(stateOf(t))).toEqual([]);
    // Long enough for the hub to offer "Carry on".
    expect(t.view("p1").clock!.total).toBeGreaterThanOrEqual(7000);
    expect(see(t, "p1").seats.p1.tally.gotAway).toBe(1);
    expect(text(t).at(-1)).toContain("That was the last round.");
    expect(t.move("p1", play("AS"), { quiet: true })).toMatchObject({ ok: false, message: "That was the last round." });
    t.pass();
    expect(t.over).toBe(true);
  });
});

describe("a whole game", () => {
  it("adds up to a score worked out by hand", () => {
    const t = sit(3, { options: { rounds: 5 } });
    // Who lies or calls wrongly in each round, on how many boards, and whether they fall.
    const falls = [false, false, true, false, false];
    falls.forEach((fall, i) => {
      t.pass();
      const s = stateOf(t);
      const starter = s.turn!;
      const honest = i % 2 === 1;
      const card = s.rank === "K" ? "AS" : "KS";
      s.hands[starter] = [honest ? `${s.rank}S` : card, "X1"];
      t.move(starter, play(s.hands[starter][0]));
      t.move(stateOf(t).turn!, CALL);
      t.pass();
      fate(t, fall);
      t.pass();
      t.rng = seededRng(i);
      t.pass();
    });
    // 1: p1 lies, p2 +200, p1 +50 and starts.   2: p1 is honest +200, p2 +50 and starts.
    // 3: p2 lies, p3 +200, p2 falls -400.        4: p2 is honest +200, p3 +50 and starts.
    // 5: p3 lies, p1 +200, p3 +50.
    expect(stateOf(t).scores).toEqual({ p1: 450, p2: 50, p3: 300 });
    expect(stateOf(t).boards).toEqual({ p1: 5, p2: 6, p3: 4 });
    expect(t.over).toBe(true);
  });
});

describe("the computer", () => {
  it("knows its odds", () => {
    // At least one of 6 good cards among 5 of 15: 1 - (9 over 5) / (15 over 5).
    expect(chanceOf(1, 5, 6, 15)).toBeCloseTo(1 - 126 / 3003, 10);
    expect(chanceOf(0, 5, 6, 15)).toBe(1);
    expect(chanceOf(3, 2, 6, 15)).toBeCloseTo(0, 10);
  });

  it("always calls what can't be true", () => {
    // p2 holds six of the eight cards that pass for queens, so three more don't exist.
    const t = table({ p1: ["KS", "KH", "AS"], p2: ["QS", "QH", "QC", "QD", "X1", "X2"], p3: ["AD", "KD"] });
    t.move("p1", play("KS", "KH", "AS"));
    for (let seed = 1; seed <= 50; seed++) expect(chooseMove(see(t, "p2"), seededRng(seed))).toEqual(CALL);
  });

  it("finds a big claim fishier than a small one", () => {
    const hands = { p1: ["KS", "KH", "AS", "QC", "QS"], p2: ["QH", "AC", "KC", "AH", "KS'"], p3: ["AD", "KD", "QD", "X1", "X2"] };
    const doubt = [1, 2, 3].map((n) => {
      const t = table(structuredClone(hands));
      t.move("p1", play(...hands.p1.slice(0, n)));
      const view = see(t, "p2");
      return suspicion(view, view.mine!);
    });
    expect(doubt[0]).toBeLessThan(doubt[1]);
    expect(doubt[1]).toBeLessThan(doubt[2]);
  });

  it("goes out with the truth when it can, and never with a lie that has to be called", () => {
    const t = table({ p1: ["QS"], p2: ["QH", "QD"], p3: ["AD", "KD", "AC"] });
    t.move("p1", play("QS"));
    for (let seed = 1; seed <= 50; seed++) {
      const move = chooseMove(see(t, "p2"), seededRng(seed))!;
      if (move.type === "play") expect(move.cards).toHaveLength(2);
    }
    const u = table({ p1: ["QS"], p2: ["KH", "KD"], p3: ["AD", "KC", "AC"] });
    u.move("p1", play("QS"));
    for (let seed = 1; seed <= 50; seed++) {
      const move = chooseMove(see(u, "p2"), seededRng(seed))!;
      if (move.type === "play") expect(move.cards).toHaveLength(1);
    }
  });

  it("plays its last cards rather than call when they are real, because somebody has to call them", () => {
    // p1's three queens could just exist, which would otherwise tempt it to call.
    const t = table({ p1: ["KS", "KH", "AS"], p2: ["QH", "X1"], p3: ["AD", "KC", "AC"] });
    t.move("p1", play("KS", "KH", "AS"));
    for (let seed = 1; seed <= 50; seed++) expect(chooseMove(see(t, "p2"), seededRng(seed))).toEqual(play("QH", "X1"));
  });

  it("learns who tells the truth, from what was turned over", () => {
    const doubt = (called: number, caught: number) => {
      const t = table({ p1: ["KS", "KH", "AS", "QC", "QS"], p2: ["QH", "AC", "KC", "AH", "KS'"], p3: ["AD", "KD", "QD", "X1", "X2"] });
      Object.assign(stateOf(t).tally.p1, { called, caught });
      t.move("p1", play("KS", "KH"));
      const view = see(t, "p2");
      return suspicion(view, view.mine!);
    };
    expect(doubt(3, 0)).toBeLessThan(doubt(0, 0) - 0.1);
    expect(doubt(3, 3)).toBeGreaterThan(doubt(0, 0));
    expect(doubt(8, 8)).toBeLessThan(1);
  });

  it("thinks quickly", () => {
    const t = sit(6);
    t.pass();
    t.move("p1", play(stateOf(t).hands.p1[0]));
    const from = performance.now();
    for (let i = 0; i < 200; i++) chooseMove(see(t, "p2"), t.rng);
    expect((performance.now() - from) / 200).toBeLessThan(10);
  });
});

/* ------------------------------------------------------------------ */
/* Hundreds of games                                                   */
/* ------------------------------------------------------------------ */

const everyCard = (s: State) => [...Object.values(s.hands).flat(), ...s.plays.flatMap((p) => p.cards), ...s.aside].sort().join(" ");

/** What everybody's points should be, worked out from what they did. */
const pointsOf = (s: State) =>
  Object.fromEntries(
    s.order.map((id) => {
      const { right, steps, falls } = s.tally[id];
      const held = steps - falls - (s.phase === "stepping" && s.walk!.who === id ? 1 : 0);
      return [id, 200 * right + 50 * held - 400 * falls];
    }),
  );

/** All the cards named anywhere in a view. */
const cardsIn = (view: View): Set<string> => new Set(JSON.stringify(view).match(/"([JQKA][SHCD]'?|X[12])"/g)?.map((x) => x.slice(1, -1)));

/** The same table with the hidden cards of everybody but `me` dealt differently. */
function reshuffled(s: State, me: PlayerId | null, seed: number): State {
  const out = structuredClone(s);
  const rng = seededRng(seed);
  // The called cards lie face up from the reveal on, so they stay.
  const hidden = [
    ...out.order.filter((id) => id !== me).map((id) => out.hands[id]),
    ...out.plays.filter((p, i) => p.who !== me && !(out.call && i === out.plays.length - 1)).map((p) => p.cards),
    out.aside,
  ];
  const pool = shuffle(hidden.flat(), rng);
  for (const cards of hidden) cards.splice(0, cards.length, ...pool.splice(0, cards.length));
  return out;
}

describe("hundreds of games", () => {
  it("accounts for every card, every point and every board after every move", () => {
    let calls = 0;
    let lies = 0;
    for (const people of [3, 4, 5, 6, 7, 8]) {
      const whole = smallPack(people).sort().join(" ");
      for (let seed = 1; seed <= 75; seed++) {
        const t = sit(people, { seed, gameNo: seed });
        while (!t.over) {
          if (t.answer() === 0) t.pass();
          const s = stateOf(t);
          expect(everyCard(s)).toBe(whole);
          expect(s.scores).toEqual(pointsOf(s));
          expect(Object.values(s.boards).every((n) => n >= 1 && n <= 6)).toBe(true);
        }
        const tally = Object.values(stateOf(t).tally);
        expect(tally.reduce((n, x) => n + x.right, 0)).toBe(10);
        expect(tally.reduce((n, x) => n + x.steps, 0)).toBe(10);
        expect(tally.reduce((n, x) => n + x.called, 0)).toBe(10);
        calls += 8;
        lies += tally.reduce((n, x) => n + x.caught, 0);
      }
    }
    // The computers should be worth playing against: calls that are neither always right nor always wrong.
    expect(lies / calls).toBeGreaterThan(0.4);
    expect(lies / calls).toBeLessThan(0.75);
  }, 60_000);

  it("also adds up when people hardly ever call and hands run empty", () => {
    let lastCalls = 0;
    for (const people of [3, 4, 5, 6, 7, 8]) {
      const whole = smallPack(people).sort().join(" ");
      for (let seed = 1; seed <= 25; seed++) {
        const t = sit(people, { seed, gameNo: seed });
        const rng = seededRng(seed);
        while (!t.over) {
          const s = stateOf(t);
          if (s.phase === "turn") {
            const { hand, most, canCall } = see(t, s.turn!).mine!;
            t.move(s.turn!, canCall && rng() < 0.03 ? CALL : play(...shuffle(hand, rng).slice(0, 1 + Math.floor(rng() * most))));
          } else t.pass();
          const after = stateOf(t);
          expect(everyCard(after)).toBe(whole);
          expect(after.scores).toEqual(pointsOf(after));
          // Whoever has the turn always has something to play.
          if (after.phase === "turn") expect(after.hands[after.turn!].length).toBeGreaterThan(0);
          if (after.phase === "lastcall") {
            lastCalls++;
            expect(after.order.filter((id) => after.hands[id].length)).toEqual([after.turn]);
            expect(after.plays.at(-1)!.who).not.toBe(after.turn);
          }
        }
      }
    }
    expect(lastCalls).toBeGreaterThan(100);
  }, 60_000);

  it("never shows anybody a card they shouldn't see, nor lets them work one out", () => {
    for (const people of [3, 4, 5, 6, 7, 8]) {
      for (let seed = 1; seed <= 8; seed++) {
        const t = sit(people, { seed, options: { rounds: 5 } });
        while (!t.over) {
          if (t.answer() === 0) t.pass();
          const s = stateOf(t);
          // Open to all: what was called, once it is turned over.
          const shown = s.call ? s.plays.at(-1)!.cards : [];
          for (const me of [null, ...s.order]) {
            const view = see(t, me);
            const own = me ? [...s.hands[me], ...s.plays.filter((p) => p.who === me).flatMap((p) => p.cards)] : [];
            const allowed = new Set([...own, ...shown]);
            for (const card of cardsIn(view)) expect(allowed.has(card), `${me ?? "the TV"} can see ${card} at ${t.step}`).toBe(true);
            // Whatever the others hold, this screen looks exactly the same.
            const twin = rules.view(reshuffled(s, me, seed), me, { ...t.view(me), gameNo: 1, now: t.now, clock: null });
            expect(JSON.stringify(twin)).toBe(JSON.stringify(view));
          }
        }
      }
    }
  }, 60_000);
});
