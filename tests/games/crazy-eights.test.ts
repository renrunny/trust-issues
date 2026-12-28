/** Crazy Eights: the rules one by one, the scoring by hand, and whole games with every card counted. */

import { describe, expect, it, vi } from "vitest";
import { cardName, pack, rankOf, shuffled, SUITS, suitOf, without, type Card, type Suit } from "@/cards/cards";
import { chooseMove } from "@/games/crazy-eights/bot";
import { ADDED_SECONDS, OUT_SECONDS, PICK_SECONDS, ROUNDS_CAP, SETTLED_SECONDS, SHOW_SECONDS, SLIP_SECONDS } from "@/games/crazy-eights/engine";
import meta from "@/games/crazy-eights/meta";
import rules, { type Move, type State, type View } from "@/games/crazy-eights/rules";
import { CLASSIC, drawOffer, HOUSE_RULES, houseRule, type RuleId } from "@/games/crazy-eights/rules-list";
import { pointsIn, pointsOf } from "@/games/crazy-eights/state";
import { pickOne, seededRng, shuffle, type Rng } from "@/game/rng";
import type { Options, PlayerId } from "@/hub/contract";
import { metaFor } from "@/hub/facts";
import { moveAt } from "@/hub/table";
import { TestTable, type AnyRules } from "../hub/harness";

// Hundreds of whole games take longer than the usual five seconds on a busy machine.
vi.setConfig({ testTimeout: 60_000 });

/* ------------------------------------------------------------------ */
/* Setting up                                                          */
/* ------------------------------------------------------------------ */

const ALL_RULES = HOUSE_RULES.map((r) => r.id);

/** The same game, but people forget "Last card!" as often as computers do. Somebody who only stands in for them never does. */
const forgetful: AnyRules = { ...rules, bot: (view: View, me: PlayerId, rng: Rng) => chooseMove(view, me, rng) };

const stateOf = (t: TestTable): State => t.table.state as State;
const viewOf = (t: TestTable, me: PlayerId | null): View => t.view(me).view as View;
const mineOf = (t: TestTable, me: PlayerId) => viewOf(t, me).mine!;
const newest = (t: TestTable): string => stateOf(t).news.at(-1)!.text;
const waiting = (t: TestTable): PlayerId[] => rules.waiting(stateOf(t));
const sit = (people: number, opts: { bots?: number; seed?: number; options?: Options; gameNo?: number } = {}): TestTable =>
  new TestTable(meta, forgetful, { people, bots: 0, ...opts });

interface Position {
  /** The top card. */
  top: Card;
  /** What is under it. Nothing, unless given. */
  under?: Card[];
  /** The next cards to be drawn, the first one first. The rest of the pack goes underneath. */
  next?: Card[];
  /** The whole stock is just `next`. */
  only?: boolean;
  /** The house rules in force. None, unless given. */
  rules?: readonly RuleId[];
  change?: Partial<State>;
  options?: Options;
  bots?: number;
  seed?: number;
}

/** A table with exactly these hands. It is p1's turn, and p2 comes next. */
function position(hands: string[], { top, under = [], next = [], only, rules = [], change, options, bots = 0, seed }: Position): TestTable {
  const t = sit(hands.length - bots, { bots, options, seed });
  const s = stateOf(t);
  const held = hands.map((h) => h.split(" "));
  const used = [...held.flat(), top, ...under, ...next];
  const rest = only ? [] : without(pack({ packs: hands.length >= 6 ? 2 : 1 }), used);
  s.order.forEach((id, i) => (s.hands[id] = held[i]));
  s.rules = rules.map((id) => ({ id, by: null }));
  Object.assign(s, { turn: "p1", pile: [...under, top], suit: suitOf(top), stock: [...rest, ...[...next].reverse()], ...change });
  return t;
}

/** One hand with house rules that would take a whole evening to collect. */
function grown(people: number, seed: number, ids: readonly RuleId[], options: Options = {}): TestTable {
  const t = sit(people, { seed, gameNo: seed, options: { hands: 1, ...options } });
  stateOf(t).rules = ids.map((id) => ({ id, by: null }));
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

const lay = (card: Card, extra: { suit?: Suit; shout?: boolean } = {}): Move => ({ type: "play", card, ...extra });
const DRAW: Move = { type: "draw" };
const PASS: Move = { type: "pass" };
const SHOUT: Move = { type: "shout" };
const grab = (target: PlayerId): Move => ({ type: "catch", target });
const choose = (player: PlayerId | null, shout?: boolean): Move => ({ type: "choose", player, ...(shout ? { shout } : {}) });
const give = (card: Card, shout?: boolean): Move => ({ type: "give", card, ...(shout ? { shout } : {}) });
const add = (rule: RuleId): Move => ({ type: "rule", rule });

/* ------------------------------------------------------------------ */
/* Dealing                                                             */
/* ------------------------------------------------------------------ */

describe("dealing", () => {
  it.each([
    [2, 7, 52],
    [3, 5, 52],
    [4, 5, 52],
    [5, 5, 52],
    [6, 5, 104],
    [7, 5, 104],
  ])("with %i players: %i cards each from %i", (people, each, all) => {
    const s = stateOf(sit(people));
    for (const id of s.order) expect(s.hands[id]).toHaveLength(each);
    expect(s.pile).toHaveLength(1);
    expect(s.stock).toHaveLength(all - people * each - 1);
  });

  it("lets two people play on their own, without a computer making three", () => {
    const t = new TestTable(meta, rules as AnyRules, { people: 2 });
    expect(stateOf(t).order).toEqual(["p1", "p2"]);
  });

  it("turns up an ordinary card to begin with", () => {
    for (let seed = 1; seed <= 200; seed++) {
      expect("8 2 Q A").not.toContain(rankOf(stateOf(sit(4, { seed, options: { house: "classic" } })).pile[0]));
      expect(rankOf(stateOf(sit(4, { seed })).pile[0])).not.toBe("8");
      expect(rankOf(stateOf(sit(4, { seed, options: { house: "plain" } })).pile[0])).not.toBe("8");
    }
  });

  it("doesn't turn up a card with a new rule either", () => {
    for (let seed = 1; seed <= 60; seed++) {
      // Everything but the twos and the aces does something.
      const t = position(["4S", "3S 5C", "6C 7C"], { top: "9S", seed, options: { house: "classic" }, rules: ALL_RULES.filter((id) => id !== "twos" && id !== "aces") });
      t.move("p1", lay("4S"));
      while (stateOf(t).round === 1) t.pass();
      expect("2 A").toContain(rankOf(stateOf(t).pile[0]));
    }
  });

  it("starts to the left of the dealer, and the deal goes round", () => {
    const t = sit(3, { gameNo: 2 });
    const dealers: string[] = [];
    const starts: string[] = [];
    let round = 0;
    while (!t.over) {
      const s = stateOf(t);
      if (s.round !== round) {
        round = s.round;
        dealers.push(s.dealer);
        starts.push(s.turn);
      }
      if (!t.answer()) t.pass();
    }
    expect(dealers).toEqual(["p2", "p3", "p1", "p2"]);
    expect(starts).toEqual(["p3", "p1", "p2", "p3"]);
  });
});

/* ------------------------------------------------------------------ */
/* Playing a card                                                      */
/* ------------------------------------------------------------------ */

describe("matching", () => {
  const start = () => position(["9H 4S KD 8C", "3C 4C 5C", "6C 7C TC"], { top: "9S" });

  it("takes the same suit, the same rank or an eight", () => {
    const mine = mineOf(start(), "p1");
    expect([...mine.play].sort()).toEqual(["4S", "8C", "9H"]);
    expect(mine.wild).toEqual(["8C"]);
    expect(mine.why).toBe("It has to be a spade, a nine or an eight.");
    expect(mine.hint).toBe("Play a spade, a nine or an eight, or draw a card.");
  });

  it("goes round in seat order", () => {
    const t = start();
    t.move("p1", lay("4S"));
    expect(stateOf(t)).toMatchObject({ turn: "p2", suit: "S", pile: ["9S", "4S"] });
    expect(newest(t)).toBe("{p1} plays the four of spades.");
    t.move("p2", lay("4C"));
    expect(stateOf(t)).toMatchObject({ turn: "p3", suit: "C" });
    t.move("p3", lay("6C"));
    expect(stateOf(t).turn).toBe("p1");
  });

  it("says why a card can't be played", () => {
    const t = start();
    expect(refused(t, "p1", lay("KD"))).toBe("It has to be a spade, a nine or an eight.");
    expect(refused(t, "p1", lay("3C"))).toBe("You don't have that card.");
    expect(refused(t, "p2", lay("3C"))).toBe("It isn't your turn yet.");
    expect(refused(t, "p2", DRAW)).toBe("It isn't your turn yet.");
  });

  it("sees a second pack's cards as the same card", () => {
    const t = position(["9H' 4S", "3C 4C", "3D 4D", "5C 6C", "5D 6D", "7C 7D"], { top: "9H" });
    t.move("p1", lay("9H'", { shout: true }));
    expect(stateOf(t).suit).toBe("H");
  });
});

describe("eights", () => {
  it("go on anything and name the next suit", () => {
    const t = position(["8C KD 4H", "3C 4C QS 8D", "6C 7C TC"], { top: "9S" });
    expect(refused(t, "p1", lay("8C"))).toBe("Choose the next suit for your eight.");
    t.move("p1", lay("8C", { suit: "S" }));
    const v = viewOf(t, "p2");
    expect(v).toMatchObject({ suit: "S", named: true, top: "8C", wanted: "a spade or an eight" });
    expect([...v.mine!.play].sort()).toEqual(["8D", "QS"]);
    expect(refused(t, "p2", lay("3C"))).toBe("It has to be a spade or an eight.");
    expect(newest(t)).toBe("{p1} plays the eight of clubs. Now it has to be spades.");
    expect(v.last).toMatchObject({ kind: "play", card: "8C", effect: "suit" });
  });

  it("ignore a suit named with any other card", () => {
    const t = position(["9H KD 4H", "3C 4C", "6C 7C"], { top: "9S" });
    t.move("p1", lay("9H", { suit: "C" }));
    expect(viewOf(t, null)).toMatchObject({ suit: "H", named: false });
  });

  it("need no suit as the very last card", () => {
    const t = position(["8C", "3C 4C", "6C 7C"], { top: "9S" });
    expect(mineOf(t, "p1")).toMatchObject({ play: ["8C"], wild: [] });
    t.move("p1", lay("8C"));
    // Nobody has named anything, so the TV must not announce a suit.
    expect(viewOf(t, null)).toMatchObject({ phase: "out", named: false });
  });
});

/* ------------------------------------------------------------------ */
/* Drawing                                                             */
/* ------------------------------------------------------------------ */

describe("drawing", () => {
  it("ends the turn when the card doesn't fit", () => {
    const t = position(["KD 4H", "3C 4C", "6C 7C"], { top: "9S", next: ["5D"] });
    expect(mineOf(t, "p1")).toMatchObject({ play: [], draw: 1, pass: false, hint: "Nothing fits. Draw a card." });
    expect(refused(t, "p1", PASS)).toBe("You can only pass after drawing a card.");
    t.move("p1", DRAW);
    expect(stateOf(t).turn).toBe("p2");
    expect(mineOf(t, "p1")).toMatchObject({ hand: ["4H", "KD", "5D"], fresh: ["5D"] });
    expect(newest(t)).toBe("{p1} draws a card and passes.");
    // The turn has gone, so the phone says why, and nobody else is told which card it was.
    expect(mineOf(t, "p1")).toMatchObject({ got: "You drew the five of diamonds and couldn't play it.", hint: "{p2} is choosing." });
    expect(mineOf(t, "p3")).toMatchObject({ got: null, hint: "{p2} is choosing." });
  });

  it("lets a card that fits be played at once, but no other", () => {
    const t = position(["KD 4S 2H", "3C 4C", "6C 7C"], { top: "9S", next: ["5S"] });
    t.move("p1", DRAW);
    expect(stateOf(t).turn).toBe("p1");
    expect(mineOf(t, "p1")).toMatchObject({ drawn: "5S", play: ["5S"], draw: 0, pass: true, got: "You drew the five of spades.", why: "You have drawn, so you can only play the new card now." });
    expect(refused(t, "p1", lay("4S"))).toBe("You have drawn, so you can only play the new card now.");
    expect(refused(t, "p1", DRAW)).toBe("You have drawn already. Play the new card, or pass.");
    t.move("p1", lay("5S"));
    expect(stateOf(t)).toMatchObject({ turn: "p2", drawn: null });
  });

  it("lets a card that fits be kept", () => {
    const t = position(["KD 4H", "3C 4C", "6C 7C"], { top: "9S", next: ["5S"] });
    t.move("p1", DRAW);
    t.move("p1", PASS);
    expect(stateOf(t)).toMatchObject({ turn: "p2", drawn: null });
    expect(stateOf(t).hands.p1).toEqual(["KD", "4H", "5S"]);
    expect(mineOf(t, "p1")).toMatchObject({ fresh: [], got: null, hint: "{p2} is choosing." });
  });

  it("shuffles the discards when the stock is used up, and leaves the top card and its suit", () => {
    const t = position(["KD 4H", "3C 4C", "6C 7C"], { top: "8S", under: ["5C", "6D", "7D"], next: [], only: true, change: { suit: "S" } });
    expect(viewOf(t, null).stock).toBe(0);
    expect(mineOf(t, "p1").draw).toBe(1);
    t.move("p1", DRAW);
    const s = stateOf(t);
    expect(s.pile).toEqual(["8S"]);
    expect(s.suit).toBe("S");
    expect([...s.stock, ...s.hands.p1].sort()).toEqual(["4H", "5C", "6D", "7D", "KD"]);
    expect(newest(t)).toContain("The stock ran out, so the discards go round again.");
    expect(viewOf(t, null).last).toMatchObject({ kind: "draw", who: "p1", moved: [{ from: "stock", to: "p1", cards: 1 }], shuffled: true });
  });

  it("means passing when there is nothing left to draw", () => {
    const t = position(["KD 4H", "3S 4C", "6C 7C"], { top: "9S", only: true });
    expect(mineOf(t, "p1")).toMatchObject({ play: [], draw: 0, pass: true });
    expect(refused(t, "p1", DRAW)).toBe("There is nothing left to draw. Pass instead.");
    t.move("p1", PASS);
    expect(stateOf(t).turn).toBe("p2");
    // Whoever can play has to, or everybody could sit there for ever.
    expect(mineOf(t, "p2")).toMatchObject({ play: ["3S"], draw: 0, pass: false });
    expect(refused(t, "p2", PASS)).toBe("There is nothing left to draw. Play a card.");
    expect(refused(t, "p2", DRAW)).toBe("There is nothing left to draw. Play a card.");
  });
});

/* ------------------------------------------------------------------ */
/* Twos, queens and aces                                               */
/* ------------------------------------------------------------------ */

describe("the usual house rules", () => {
  it("two: the next player takes two and loses the turn", () => {
    const t = position(["2S 4H KD", "3S 8C TS", "6C 7C"], { rules: CLASSIC, top: "9S", next: ["5S", "5D", "5H"] });
    t.move("p1", lay("2S"));
    expect(viewOf(t, "p2")).toMatchObject({ pending: 2, wanted: "a two", turn: "p2" });
    // Neither the right suit nor an eight helps.
    expect(mineOf(t, "p2")).toMatchObject({ play: [], draw: 2, pass: false, hint: "You have no two to answer with. Take 2 cards." });
    expect(refused(t, "p2", lay("3S"))).toBe("Only a two gets you out of this. Otherwise take 2 cards.");
    expect(refused(t, "p2", lay("8C", { suit: "H" }))).toContain("Only a two");
    expect(refused(t, "p2", PASS)).toContain("take 2 cards");
    t.move("p2", DRAW);
    expect(stateOf(t)).toMatchObject({ turn: "p3", pending: 0 });
    expect(stateOf(t).hands.p2).toEqual(["3S", "8C", "TS", "5S", "5D"]);
    expect(newest(t)).toBe("{p2} takes 2 cards and loses the turn.");
    // It is an ordinary two for the one after that.
    expect(viewOf(t, "p3").wanted).toBe("a spade, a two or an eight");
  });

  it("two on two: four, then six, for whoever has none", () => {
    const t = position(["2S 4H KD", "2H 8C TS", "2C 7C 6C"], { rules: CLASSIC, top: "9S" });
    t.move("p1", lay("2S"));
    expect(mineOf(t, "p2")).toMatchObject({ play: ["2H"], draw: 2, hint: "Answer with a two, or take 2 cards." });
    t.move("p2", lay("2H"));
    expect(viewOf(t, null).pending).toBe(4);
    t.move("p3", lay("2C"));
    expect(viewOf(t, null).pending).toBe(6);
    t.move("p1", DRAW);
    expect(stateOf(t).hands.p1).toHaveLength(2 + 6);
    expect(stateOf(t)).toMatchObject({ turn: "p2", pending: 0 });
  });

  it("two: may be taken even with a two in the hand", () => {
    const t = position(["2S 4H KD", "2H 8C TS", "2C 7C 6C"], { rules: CLASSIC, top: "9S" });
    t.move("p1", lay("2S"));
    t.move("p2", DRAW);
    expect(stateOf(t).hands.p2).toHaveLength(5);
    expect(stateOf(t).turn).toBe("p3");
  });

  it("two: takes as many as there are, shuffling on the way", () => {
    const t = position(["2S 4H KD", "2H 8C TS", "7C 6C"], { rules: CLASSIC, top: "9S", under: ["5C"], next: ["3D"], only: true });
    t.move("p1", lay("2S"));
    t.move("p2", lay("2H"));
    // Four are due, and there are four: one in the stock, three under the top card.
    t.move("p3", DRAW);
    expect([...stateOf(t).hands.p3].sort()).toEqual(["2S", "3D", "5C", "6C", "7C", "9S"]);
    expect(stateOf(t)).toMatchObject({ stock: [], pile: ["2H"], turn: "p1" });
    // The one card that was still in the stock came first.
    expect(stateOf(t).hands.p3[2]).toBe("3D");
    expect(newest(t)).toBe("{p3} takes 4 cards and loses the turn. The stock ran out, so the discards go round again.");
    expect(mineOf(t, "p3")).toMatchObject({ got: "You had to take 4 cards.", hint: "{p1} is choosing." });
    expect(viewOf(t, null).last).toMatchObject({ kind: "draw", moved: [{ from: "stock", to: "p3", cards: 4 }], shuffled: true });
  });

  it("two: with nothing left to take, whoever has no two passes and it is over", () => {
    const t = position(["KD 3H", "3S 9C TS", "2C 7C"], { rules: CLASSIC, top: "2S", only: true, change: { pending: 2 } });
    expect(mineOf(t, "p1")).toMatchObject({ play: [], draw: 0, pass: true, why: "Only a two gets you out of this. Otherwise you have to pass." });
    t.move("p1", PASS);
    expect(stateOf(t)).toMatchObject({ turn: "p2", pending: 0 });
    expect(mineOf(t, "p2").play).toEqual(["TS", "3S"]);
  });

  it("queen: skips the next player", () => {
    const t = position(["QS 4H KD", "2H 8C TS", "2C 7C 6C"], { rules: CLASSIC, top: "9S" });
    t.move("p1", lay("QS"));
    expect(stateOf(t).turn).toBe("p3");
    expect(newest(t)).toBe("{p1} plays the queen of spades. {p2} is skipped.");
    expect(stateOf(t).last).toMatchObject({ kind: "play", card: "QS", effect: "skip", target: "p2" });
  });

  it("ace: turns the direction round", () => {
    const t = position(["AS 4H KD", "2H 8C TS", "2C 7C 6C", "QS AD 9H"], { rules: CLASSIC, top: "9S" });
    expect(viewOf(t, null)).toMatchObject({ direction: 1, next: "p2" });
    t.move("p1", lay("AS"));
    expect(viewOf(t, null)).toMatchObject({ turn: "p4", direction: -1, next: "p3" });
    // Skipping follows the new direction.
    t.move("p4", lay("QS"));
    expect(stateOf(t).turn).toBe("p2");
    t.move("p2", lay("TS"));
    expect(stateOf(t).turn).toBe("p1");
  });

  it("ace: turns it back again, and twos follow it", () => {
    const t = position(["AS 4H KD", "2S 8C TS", "AD 7C 6C"], { rules: CLASSIC, top: "9S" });
    t.move("p1", lay("AS"));
    t.move("p3", lay("AD"));
    expect(stateOf(t)).toMatchObject({ turn: "p1", direction: 1 });
    const back = position(["2S 4H KD", "3C 8C TS", "4C 7C 6C"], { rules: CLASSIC, top: "9S", change: { direction: -1 } });
    back.move("p1", lay("2S"));
    expect(stateOf(back).turn).toBe("p3");
  });

  it.each(["QS", "AS"])("with two players %s means another turn", (card) => {
    const t = position([`${card} 4H KD`, "2H 8C TS"], { rules: CLASSIC, top: "9S" });
    t.move("p1", lay(card));
    expect(stateOf(t)).toMatchObject({ turn: "p1", direction: 1 });
    expect(newest(t)).toContain("{p2} is skipped and {p1} goes again.");
  });

  it("come with the option, and can be switched off", () => {
    const usual = viewOf(sit(3, { options: { house: "classic" } }), null);
    expect(usual.rules.map((r) => [r.id, r.by])).toEqual([["twos", null], ["queens", null], ["aces", null]]);
    expect(usual).toMatchObject({ grows: false, added: null, offer: null });
    expect(viewOf(sit(3, { options: { house: "plain" } }), null)).toMatchObject({ rules: [], grows: false });
    for (const card of ["2S", "QS", "AS"]) {
      const t = position([`${card} 4H KD`, "2H 8C TS", "2C 7C 6C"], { top: "9S" });
      t.move("p1", lay(card));
      expect(stateOf(t)).toMatchObject({ turn: "p2", pending: 0, direction: 1 });
      expect(newest(t)).toBe(`{p1} plays the ${cardName(card)}.`);
    }
  });
});

/* ------------------------------------------------------------------ */
/* House rules that grow                                               */
/* ------------------------------------------------------------------ */

describe("rules that grow", () => {
  /** p1 has just won a hand, and the hands have been counted. */
  function wonHand(extra: Partial<Position> = {}, others = ["3S 5C", "6C 7C"]): TestTable {
    const t = position(["4S", ...others], { top: "9S", ...extra });
    t.move("p1", lay("4S"));
    t.pass();
    expect(stateOf(t).phase).toBe("show");
    t.pass();
    return t;
  }

  it("start with nothing but the eights", () => {
    expect(viewOf(sit(4), null)).toMatchObject({ grows: true, rules: [], added: null, offer: null, rounds: 4 });
  });

  it("offer the winner three rules, and let everybody see them", () => {
    const t = wonHand();
    expect(waiting(t)).toEqual(["p1"]);
    expect(t.table.clock!.total).toBe(PICK_SECONDS * 1000);
    for (const me of [null, "p1", "p2"]) {
      const v = viewOf(t, me);
      expect(v).toMatchObject({ phase: "pick", turn: null, winner: "p1", offer: { by: "p1" }, status: "{p1} chooses a new rule for everybody." });
      expect(new Set(v.offer!.rules.map((r) => r.id)).size).toBe(3);
      for (const r of v.offer!.rules) expect(r).toEqual(houseRule(r.id, 3));
    }
    expect(mineOf(t, "p1")).toMatchObject({ pick: true, hint: "You won the hand. Choose a new rule for everybody." });
    expect(mineOf(t, "p2")).toMatchObject({ pick: false, hint: "{p1} chooses a new rule for everybody." });
  });

  it("put the chosen one in force from the next hand on, for everybody", () => {
    const t = wonHand();
    const [, id] = stateOf(t).offer;
    t.move("p1", add(id));
    const rule = houseRule(id, 3);
    expect(viewOf(t, null)).toMatchObject({ phase: "added", round: 1, offer: null, added: { by: "p1", rule }, rules: [{ ...rule, by: "p1" }] });
    expect(newest(t)).toBe(`{p1} adds a rule: ${rule.name.charAt(0).toLowerCase()}${rule.name.slice(1)}.`);
    expect(waiting(t)).toEqual([]);
    expect(t.table.clock!.total).toBe(ADDED_SECONDS * 1000);
    t.pass();
    // Still marked as the new one while it is played for the first time.
    expect(viewOf(t, "p3")).toMatchObject({ phase: "turn", round: 2, added: { by: "p1", rule }, rules: [{ ...rule, by: "p1" }] });
  });

  it("let nobody but the winner choose, and only from what is on offer", () => {
    const t = wonHand();
    const { offer } = stateOf(t);
    const other = ALL_RULES.find((id) => !offer.includes(id))!;
    expect(refused(t, "p2", add(offer[0]))).toBe("Only the winner of the hand can add a rule.");
    expect(refused(t, "p2", DRAW)).toBe("This hand is over. The next one starts when there is a new rule.");
    expect(refused(t, "p1", add(other))).toBe("Choose one of the three rules on offer.");
    expect(refused(t, "p1", DRAW)).toBe("You won the hand. Choose a new rule first.");
    t.move("p1", add(offer[0]));
    expect(refused(t, "p1", add(offer[1]))).toBe("This hand is over. The next one starts in a moment.");
    t.pass();
    const { turn } = stateOf(t);
    expect(refused(t, turn, add(offer[1]))).toBe("There is nothing to choose now. Play a card, or draw one.");
  });

  it("take the first one on offer when time is up, with the turn clock if there is one", () => {
    const t = wonHand();
    const { offer } = stateOf(t);
    t.asleep.add("p1");
    t.skip();
    expect(stateOf(t).rules).toEqual([{ id: offer[0], by: "p1" }]);
    expect(wonHand({ options: { clock: 60 } }).table.clock!.total).toBe(60_000);
  });

  it("add nothing after the last hand", () => {
    const t = position(["4S", "3S 5C", "6C 7C"], { top: "9S", change: { round: 4 } });
    t.move("p1", lay("4S"));
    t.pass();
    t.pass();
    expect(t.over).toBe(true);
    expect(viewOf(t, null)).toMatchObject({ phase: "over", rules: [], offer: null });
    for (const [hands, house, rules] of [[1, "grow", 0], [3, "grow", 2], [5, "grow", 4], [3, "classic", 3], [3, "plain", 0]] as const) {
      const played = stateOf(sit(4, { options: { hands, house } }).play());
      expect(played.rules, `${hands} hands, ${house}`).toHaveLength(rules);
      expect(new Set(played.rules.map((r) => r.id)).size).toBe(rules);
    }
  });

  it("never offer a rule twice, nor one that is no good with this many players", () => {
    const rng = seededRng(3);
    const seen = (players: number, inForce: RuleId[] = []) => {
      const all = new Set(Array.from({ length: 200 }, () => drawOffer(inForce, players, rng)).flat());
      return ALL_RULES.filter((id) => !all.has(id));
    };
    expect(seen(4)).toEqual([]);
    expect(seen(4, ["sevens", "tens"])).toEqual(["sevens", "tens"]);
    // With two, these do the same as others. With many, threes make a hand far too long.
    expect(seen(2)).toEqual(["fives", "queens", "aces"]);
    expect(seen(7)).toEqual(["threes"]);
  });

  it("have a name and one sentence for each", () => {
    expect(ALL_RULES).toHaveLength(12);
    for (const { id, name, text, rank } of HOUSE_RULES) {
      expect(name.length, id).toBeLessThanOrEqual(24);
      expect(text, id).toMatch(/^[A-Z][^—–!.]*\.$/);
      expect(text.length, id).toBeLessThanOrEqual(100);
      expect(rank).not.toBe("8");
    }
    expect(houseRule("aces", 2).text).toBe("With only two players, an ace skips the other one.");
  });
});

/* ------------------------------------------------------------------ */
/* What each rule does                                                 */
/* ------------------------------------------------------------------ */

describe("rules without a choice", () => {
  it("three: everybody else draws a card", () => {
    const t = position(["3S 4H KD", "5C 6C", "7C 9C", "TC JC"], { rules: ["threes"], top: "9S", next: ["5D", "6D", "7D"] });
    t.move("p1", lay("3S"));
    const s = stateOf(t);
    expect(s.hands).toEqual({ p1: ["4H", "KD"], p2: ["5C", "6C", "5D"], p3: ["7C", "9C", "6D"], p4: ["TC", "JC", "7D"] });
    expect(s).toMatchObject({ turn: "p2", phase: "turn" });
    expect(newest(t)).toBe("{p1} plays the three of spades. Everybody else draws a card.");
    expect(viewOf(t, null).last).toMatchObject({
      kind: "play",
      effect: "draw",
      moved: [
        { from: "p1", to: "pile", cards: 1 },
        { from: "stock", to: "p2", cards: 1 },
        { from: "stock", to: "p3", cards: 1 },
        { from: "stock", to: "p4", cards: 1 },
      ],
    });
    // Whoever got one is told which, also when their own turn comes.
    expect(mineOf(t, "p2")).toMatchObject({ fresh: ["5D"], got: "{p1} made you draw the five of diamonds." });
  });

  it("three: goes round until the cards run out, the next player first", () => {
    const t = position(["3S 4H KD", "5C 6C", "7C 9C", "TC JC"], { rules: ["threes"], top: "9S", under: ["2D"], only: true, change: { direction: -1 } });
    t.move("p1", lay("3S"));
    const s = stateOf(t);
    expect(s.order.map((id) => s.hands[id].length)).toEqual([2, 2, 3, 3]);
    expect(newest(t)).toBe("{p1} plays the three of spades. There are only enough cards for {p4} and {p3} to draw one. The stock ran out, so the discards go round again.");
    expect(s).toMatchObject({ turn: "p4", stock: [], pile: ["3S"] });
  });

  it("three: takes back what somebody said about their last card", () => {
    const t = position(["3S 4H KD", "5C", "7C 9C"], { rules: ["threes"], top: "9S", change: { said: ["p2"] } });
    t.move("p1", lay("3S"));
    expect(viewOf(t, null).players[1]).toMatchObject({ cards: 2, said: false, slip: false });
    expect(mineOf(t, "p2").hand).toHaveLength(2);
  });

  it("four: whoever played it goes again, and draws if nothing fits", () => {
    const t = position(["4S 6S KD", "5C 6C", "7C 9C"], { rules: ["fours"], top: "9S", next: ["5D"] });
    const step = t.step;
    t.move("p1", lay("4S"));
    expect(stateOf(t)).toMatchObject({ turn: "p1", phase: "turn" });
    expect(t.step).not.toBe(step);
    expect(newest(t)).toBe("{p1} plays the four of spades. {p1} goes again.");
    expect(viewOf(t, null).last).toMatchObject({ effect: "again" });
    const stuck = position(["4S 6H KD", "5C 6C", "7C 9C"], { rules: ["fours"], top: "9S", next: ["5D"] });
    stuck.move("p1", lay("4S"));
    expect(mineOf(stuck, "p1")).toMatchObject({ play: [], draw: 1 });
    stuck.move("p1", DRAW);
    expect(stateOf(stuck).turn).toBe("p2");
  });

  it("four: leaves one card in the open until they play again", () => {
    const t = position(["4S KD", "5C 6C", "7C 9C"], { rules: ["fours"], top: "9S" });
    t.move("p1", lay("4S"));
    expect(stateOf(t)).toMatchObject({ turn: "p1", slip: "p1" });
    expect(mineOf(t, "p1").shout).toBe("late");
    t.move("p3", grab("p1"));
    expect(stateOf(t).hands.p1).toHaveLength(3);
  });

  it("nine: only the suit will do, or an eight", () => {
    const t = position(["9H 4H KD", "9C 4C 8C 5H JD", "7C 9D"], { rules: ["nines", "jacks"], top: "9S", change: { suit: "S" } });
    // It was somebody's nine before, so it is strict already.
    expect(viewOf(t, null).wanted).toBe("a spade or an eight");
    expect(mineOf(t, "p1").play).toEqual([]);
    const next = position(["9H 4H KD", "9C 4C 8C 5H JD", "7C 9D"], { rules: ["nines", "jacks"], top: "3H" });
    next.move("p1", lay("9H"));
    expect(newest(next)).toBe("{p1} plays the nine of hearts. Only a heart or an eight will do now.");
    expect(viewOf(next, null).last).toMatchObject({ effect: "strict" });
    // Not even the jack of the right colour gets round it.
    expect([...mineOf(next, "p2").play].sort()).toEqual(["5H", "8C"]);
    expect(refused(next, "p2", lay("9C"))).toBe("It has to be a heart or an eight.");
    next.move("p2", lay("5H"));
    expect(viewOf(next, null).wanted).toBe("a heart, a five, a red jack or an eight");
  });

  it("nine: goes on another nine as long as they aren't strict", () => {
    expect(mineOf(position(["9H 4H KD", "9C 4C", "7C 9D"], { top: "9S" }), "p1").play).toEqual(["9H"]);
  });

  it("jack: goes on every card of its colour", () => {
    const hands = ["JH JD JS JC 4C", "3C 4H", "6C 7C"];
    expect([...mineOf(position(hands, { rules: ["jacks"], top: "9H" }), "p1").play].sort()).toEqual(["JD", "JH"]);
    expect([...mineOf(position(hands, { rules: ["jacks"], top: "9S" }), "p1").play].sort()).toEqual(["JC", "JS"]);
    expect(mineOf(position(hands, { top: "9S" }), "p1").play).toEqual(["JS"]);
    // After an eight it is the suit that was named that counts.
    const named = position(hands, { rules: ["jacks"], top: "8S", change: { suit: "D" } });
    expect(viewOf(named, null).wanted).toBe("a diamond, a red jack or an eight");
    expect([...mineOf(named, "p1").play].sort()).toEqual(["JD", "JH"]);
    // Any jack goes on a jack, as always.
    const jack = position(hands.with(0, "JH JS JC 4C"), { rules: ["jacks"], top: "JD" });
    expect(viewOf(jack, null).wanted).toBe("a diamond, a jack or an eight");
    expect(mineOf(jack, "p1").play).toHaveLength(3);
    // But nothing gets round a two that wants an answer.
    const two = position(hands, { rules: ["jacks", "twos"], top: "2S", change: { pending: 2 } });
    expect(mineOf(two, "p1").play).toEqual([]);
    jack.move("p1", lay("JH"));
    expect(viewOf(jack, null)).toMatchObject({ turn: "p2", suit: "H" });
  });

  it("jack: gets a word of explanation when only its colour fits", () => {
    const after = (card: Card, top: Card, change: Partial<State> = {}) => {
      const t = position([`${card} 4C 5C`, "3C 4H", "6C 7C"], { rules: ["jacks"], top, change });
      t.move("p1", lay(card));
      return newest(t);
    };
    expect(after("JH", "9D")).toBe("{p1} plays the jack of hearts. A red jack goes on anything red.");
    expect(after("JC", "9S")).toBe("{p1} plays the jack of clubs. A black jack goes on anything black.");
    // The same suit, another jack, and a suit that was named need none.
    expect(after("JH", "9H")).toBe("{p1} plays the jack of hearts.");
    expect(after("JH", "JD")).toBe("{p1} plays the jack of hearts.");
    expect(after("JH", "8D", { suit: "H" })).toBe("{p1} plays the jack of hearts.");
  });
});

describe("fives", () => {
  const start = (extra: Partial<Position> = {}) => position(["5S 4H KD", "3C 6C", "7C 9C"], { rules: ["fives"], top: "9S", next: ["TD", "JD"], ...extra });

  it("let whoever plays one choose who draws", () => {
    const t = start();
    t.move("p1", lay("5S"));
    expect(waiting(t)).toEqual(["p1"]);
    expect(viewOf(t, null)).toMatchObject({
      phase: "choice",
      turn: "p1",
      next: "p2",
      choice: { rule: { id: "fives" }, by: "p1", waiting: ["p1"], ready: [] },
      last: { kind: "play", card: "5S", effect: "ask" },
      status: "{p1} is choosing who draws a card.",
    });
    expect(mineOf(t, "p1")).toMatchObject({ choose: ["p2", "p3"], keep: false, give: [], play: [], draw: 0, pass: false, hint: "Choose who draws a card.", why: "Choose a player first." });
    expect(mineOf(t, "p2")).toMatchObject({ choose: [], hint: "{p1} is choosing who draws a card." });
    t.move("p1", choose("p3"));
    expect(stateOf(t).hands).toEqual({ p1: ["4H", "KD"], p2: ["3C", "6C"], p3: ["7C", "9C", "TD"] });
    expect(viewOf(t, null)).toMatchObject({ phase: "turn", turn: "p2", choice: null, last: { kind: "choice", effect: "draw", who: "p1", target: "p3" } });
    expect(newest(t)).toBe("{p1} points at {p3}, who draws a card.");
    expect(mineOf(t, "p3")).toMatchObject({ fresh: ["TD"], got: "{p1} made you draw the ten of diamonds." });
  });

  it("turn away everything else meanwhile", () => {
    const t = start();
    t.move("p1", lay("5S"));
    expect(refused(t, "p1", choose("p1"))).toBe("Choose somebody else.");
    expect(refused(t, "p1", choose(null))).toBe("Somebody has to draw a card. Choose who.");
    expect(refused(t, "p1", choose("p9"))).toBe("They aren't at this table.");
    expect(refused(t, "p1", lay("4H"))).toBe("Choose a player first.");
    expect(refused(t, "p1", give("4H"))).toBe("Choose a player first.");
    expect(refused(t, "p2", choose("p3"))).toBe("Wait a moment. Somebody has to choose something first.");
    expect(refused(t, "p2", lay("3C"))).toBe("Wait a moment. Somebody has to choose something first.");
  });

  it("can hit whoever has just said \"Last card!\"", () => {
    const t = position(["5S 4H KD", "3C", "7C 9C"], { rules: ["fives"], top: "9S", change: { said: ["p2"] } });
    t.move("p1", lay("5S"));
    t.move("p1", choose("p2"));
    expect(viewOf(t, null).players[1]).toMatchObject({ cards: 2, said: false });
  });

  it("find nothing to draw if a catch takes the last cards first", () => {
    const t = position(["5S KD", "3C 6C", "7C 9C"], { rules: ["fives"], top: "9S", next: ["TD"], only: true });
    t.move("p1", lay("5S"));
    expect(viewOf(t, null)).toMatchObject({ phase: "choice", slip: "p1" });
    t.move("p2", grab("p1"));
    expect(stateOf(t)).toMatchObject({ phase: "choice", stock: [], pile: ["5S"] });
    t.move("p1", choose("p2"));
    expect(newest(t)).toBe("{p1} points at {p2}, but there is nothing left to draw.");
    expect(stateOf(t)).toMatchObject({ phase: "turn", turn: "p2" });
    expect(mineOf(t, "p2").got).toBe(null);
  });
});

describe("sixes", () => {
  it("give a card to the player on the left, whichever way the game is going", () => {
    for (const direction of [1, -1] as const) {
      const t = position(["6S 4H KD QC", "3C 9H", "7C 9C"], { rules: ["sixes"], top: "9S", change: { direction } });
      t.move("p1", lay("6S"));
      expect(mineOf(t, "p1")).toMatchObject({ give: ["4H", "QC", "KD"], to: "p2", choose: [], hint: "Choose a card for {p2}.", why: "Choose a card to part with first." });
      expect(viewOf(t, "p2")).toMatchObject({ status: "{p1} is choosing a card for {p2}.", mine: { give: [], to: null } });
      expect(refused(t, "p1", give("3C"))).toBe("You don't have that card.");
      expect(refused(t, "p1", choose("p2"))).toBe("Choose a card to part with first.");
      t.move("p1", give("KD"));
      expect(stateOf(t).hands).toEqual({ p1: ["4H", "QC"], p2: ["3C", "9H", "KD"], p3: ["7C", "9C"] });
      expect(stateOf(t).turn).toBe(direction === 1 ? "p2" : "p3");
      expect(newest(t)).toBe("{p1} gives {p2} a card.");
      expect(viewOf(t, null).last).toMatchObject({ kind: "choice", effect: "give", target: "p2", moved: [{ from: "p1", to: "p2", cards: 1 }] });
      expect(mineOf(t, "p2")).toMatchObject({ fresh: ["KD"], got: "{p1} gave you the king of diamonds." });
      // Nobody else is told which one it was.
      expect(JSON.stringify(viewOf(t, "p3"))).not.toMatch(/KD|king/);
    }
  });

  it("win the hand by giving the last card away", () => {
    const t = position(["6S KD", "3C 9H", "7C 9C"], { rules: ["sixes"], top: "9S" });
    t.move("p1", lay("6S"));
    expect(viewOf(t, null)).toMatchObject({ phase: "out", winner: "p1", slip: null });
    expect(newest(t)).toBe("{p1} plays the six of spades and is out of cards. The last one goes to {p2}.");
    expect(stateOf(t).hands.p2).toEqual(["3C", "9H", "KD"]);
    // The present counts: 3 + 9 + 10, and 7 + 9.
    expect(stateOf(t).history).toEqual([{ winner: "p1", points: 38 }]);
  });

  it("want \"Last card!\" when the present leaves one", () => {
    const start = () => {
      const t = position(["6S 4H KD", "3C 9H", "7C 9C"], { rules: ["sixes"], top: "9S" });
      expect(mineOf(t, "p1").shout).toBe(null);
      t.move("p1", lay("6S"));
      expect(mineOf(t, "p1").shout).toBe("now");
      return t;
    };
    const said = start();
    said.move("p1", give("KD", true));
    expect(viewOf(said, null)).toMatchObject({ slip: null, players: [{ cards: 1, said: true }, {}, {}] });
    expect(newest(said)).toBe('{p1} gives {p2} a card: "Last card!"');
    const before = start();
    before.move("p1", SHOUT);
    before.move("p1", give("KD"));
    expect(viewOf(before, null).slip).toBe(null);
    const forgot = start();
    forgot.move("p1", give("KD"));
    expect(newest(forgot)).toBe("{p1} gives {p2} a card, has one card left and says nothing.");
    forgot.move("p3", grab("p1"));
    expect(stateOf(forgot).hands.p1).toHaveLength(3);
  });
});

describe("sevens", () => {
  const start = (extra: Partial<Position> = {}) => position(["7S 4H KD QC", "3C 9H", "6C"], { rules: ["sevens"], top: "9S", change: { said: ["p3"] }, ...extra });

  it("swap hands with anybody", () => {
    const t = start();
    t.move("p1", lay("7S"));
    expect(mineOf(t, "p1")).toMatchObject({ choose: ["p2", "p3"], keep: true, hint: "Swap hands with somebody, or keep yours.", why: "Swap hands with somebody first, or keep yours." });
    t.move("p1", choose("p2"));
    expect(stateOf(t).hands).toEqual({ p1: ["3C", "9H"], p2: ["4H", "KD", "QC"], p3: ["6C"] });
    expect(viewOf(t, null)).toMatchObject({
      turn: "p2",
      last: { kind: "choice", effect: "swap", who: "p1", target: "p2", moved: [{ from: "p1", to: "p2", cards: 3 }, { from: "p2", to: "p1", cards: 2 }] },
    });
    expect(newest(t)).toBe("{p1} swaps hands with {p2}.");
    expect(mineOf(t, "p1")).toMatchObject({ got: "You have {p2}'s hand now.", fresh: [] });
    expect(mineOf(t, "p2")).toMatchObject({ got: "You have {p1}'s hand now.", fresh: [] });
  });

  it("may be kept to oneself", () => {
    const t = start();
    t.move("p1", lay("7S"));
    t.move("p1", choose(null));
    expect(stateOf(t)).toMatchObject({ turn: "p2", hands: { p1: ["4H", "KD", "QC"] } });
    expect(newest(t)).toBe("{p1} looks round the table and keeps their own hand.");
    expect(viewOf(t, null).last).toMatchObject({ kind: "choice", effect: "keep" });
  });

  it("want \"Last card!\" from whoever takes a single card, not from whoever is left with one", () => {
    const taken = start();
    taken.move("p1", lay("7S"));
    expect(mineOf(taken, "p1").shout).toBe("now");
    taken.move("p1", choose("p3"));
    expect(viewOf(taken, null)).toMatchObject({ slip: "p1", players: [{ cards: 1, slip: true }, {}, { cards: 3, said: false }] });
    expect(newest(taken)).toBe("{p1} swaps hands with {p3}, has one card left and says nothing.");
    const said = start();
    said.move("p1", lay("7S"));
    said.move("p1", choose("p3", true));
    expect(viewOf(said, null)).toMatchObject({ slip: null, players: [{ cards: 1, said: true }, {}, {}] });
    expect(stateOf(said).news.at(-1)).toMatchObject({ text: '{p1} swaps hands with {p3}: "Last card!"', sound: "knock" });
    // Said, and then taking two cards after all: nobody hears it, not even as a sound.
    const two = start();
    two.move("p1", lay("7S"));
    two.move("p1", choose("p2", true));
    expect(stateOf(two).news.at(-1)).toMatchObject({ text: "{p1} swaps hands with {p2}.", sound: "reveal" });
    expect(stateOf(two).said).toEqual(["p3"]);
    // Said too early, and then thought better of it: it doesn't count for later.
    const kept = start();
    kept.move("p1", lay("7S"));
    kept.move("p1", SHOUT);
    kept.move("p1", choose(null));
    expect(stateOf(kept).said).toEqual(["p3"]);
    // One card, forgotten, and handed to somebody else: now it is nobody's fault.
    const passed = position(["7S KD", "3C 9H", "6C 5C"], { rules: ["sevens"], top: "9S" });
    passed.move("p1", lay("7S"));
    expect(viewOf(passed, null).slip).toBe("p1");
    passed.move("p1", choose("p2"));
    expect(viewOf(passed, null)).toMatchObject({ slip: null, players: [{ cards: 2 }, { cards: 1, slip: false }, {}] });
    expect(refused(passed, "p3", grab("p2"))).toBe("Too late. There is nobody to catch now.");
  });

  it("do nothing as the very last card", () => {
    const t = position(["7S", "3C 9H", "6C 5C"], { rules: ["sevens"], top: "9S" });
    t.move("p1", lay("7S"));
    expect(viewOf(t, null)).toMatchObject({ phase: "out", winner: "p1", choice: null });
    expect(newest(t)).toBe("{p1} plays the seven of spades and is out of cards.");
  });
});

describe("tens", () => {
  const start = (extra: Partial<Position> = {}) => position(["TS 4H KD", "3C 9H", "6C 7C 5C"], { rules: ["tens"], top: "9S", ...extra });

  it("pass everybody's card on at the same time, and nobody sees them go", () => {
    const t = start();
    t.move("p1", lay("TS"));
    expect(waiting(t)).toEqual(["p1", "p2", "p3"]);
    expect(viewOf(t, null)).toMatchObject({ phase: "choice", status: "Everybody is choosing a card for the next player." });
    expect(mineOf(t, "p2")).toMatchObject({ give: ["9H", "3C"], to: "p3", chosen: null, shout: null, hint: "Choose a card to pass to {p3}." });
    const step = t.step;
    t.move("p2", give("3C"));
    // The question is still the same one for the others, and nothing has moved yet.
    expect(t.step).toBe(step);
    expect(waiting(t)).toEqual(["p1", "p3"]);
    expect(viewOf(t, "p1").choice).toMatchObject({ waiting: ["p1", "p3"], ready: ["p2"] });
    expect(JSON.stringify([viewOf(t, "p1"), viewOf(t, null)])).not.toMatch(/3C|three/);
    expect(mineOf(t, "p2")).toMatchObject({ chosen: "3C", hand: ["9H", "3C"], hint: "The three of clubs goes to {p3}. You can change it until everybody is ready." });
    // They have done their part, so there is nothing to tell them but to wait.
    expect(refused(t, "p2", lay("9H"))).toBe("Wait a moment. Somebody has to choose something first.");
    t.move("p2", give("9H"));
    t.move("p3", give("7C"), { step });
    t.move("p1", give("KD"), { step });
    expect(stateOf(t).hands).toEqual({ p1: ["4H", "7C"], p2: ["3C", "KD"], p3: ["6C", "5C", "9H"] });
    expect(stateOf(t)).toMatchObject({ phase: "turn", turn: "p2", choice: null });
    expect(newest(t)).toBe("Everybody passes a card to the next player.");
    expect(mineOf(t, "p1")).toMatchObject({ fresh: ["7C"], got: "{p3} gave you the seven of clubs." });
    expect(JSON.stringify(viewOf(t, null))).not.toMatch(/3C|KD|9H|7C/);
    expect(viewOf(t, null).last).toMatchObject({ kind: "choice", effect: "pass", who: "p1", moved: [{ from: "p1", to: "p2" }, { from: "p2", to: "p3" }, { from: "p3", to: "p1" }] });
  });

  it("go the other way when the game does", () => {
    const t = start({ change: { direction: -1 } });
    t.move("p1", lay("TS"));
    expect(mineOf(t, "p1").to).toBe("p3");
    for (const [id, card] of [["p1", "KD"], ["p2", "3C"], ["p3", "7C"]]) t.move(id, give(card));
    expect(stateOf(t).hands).toEqual({ p1: ["4H", "3C"], p2: ["9H", "7C"], p3: ["6C", "5C", "KD"] });
    expect(stateOf(t).turn).toBe("p3");
  });

  it("don't ask whoever has only one card, and a last card stays a last card", () => {
    const t = position(["TS KD", "3C", "6C 7C"], { rules: ["tens"], top: "9S", change: { said: ["p2"] } });
    t.move("p1", lay("TS", { shout: true }));
    expect(waiting(t)).toEqual(["p3"]);
    expect(mineOf(t, "p2")).toMatchObject({ chosen: "3C", hint: "The three of clubs goes to {p3}." });
    t.move("p3", give("6C"));
    expect(stateOf(t).hands).toEqual({ p1: ["6C"], p2: ["KD"], p3: ["7C", "3C"] });
    expect(viewOf(t, null)).toMatchObject({ slip: null, players: [{ said: true }, { said: true }, { said: false }] });
  });

  it("pass by themselves when everybody has one card", () => {
    const t = position(["TS KD", "3C"], { rules: ["tens"], top: "9S", change: { said: ["p2"] } });
    t.move("p1", lay("TS"));
    expect(stateOf(t)).toMatchObject({ phase: "turn", turn: "p2", slip: "p1", hands: { p1: ["3C"], p2: ["KD"] } });
    expect(newest(t)).toBe("{p1} plays the ten of spades, has one card left and says nothing. Everybody passes on the only card they have.");
  });

  it("let somebody be caught while the others are still choosing", () => {
    const t = position(["TS KD", "3C 4C", "6C 7C"], { rules: ["tens"], top: "9S", next: ["2D", "3D"] });
    t.move("p1", lay("TS"));
    const step = t.step;
    t.move("p2", give("3C"));
    t.move("p2", grab("p1"), { step });
    // They have a choice after all, but nobody has to wait for it.
    expect(mineOf(t, "p1")).toMatchObject({ give: ["KD", "3D", "2D"], chosen: "KD" });
    t.move("p3", give("6C"), { step });
    expect(stateOf(t).hands).toEqual({ p1: ["2D", "3D", "6C"], p2: ["4C", "KD"], p3: ["7C", "3C"] });
  });
});

describe("kings", () => {
  it("make whoever holds the most get rid of one, unseen", () => {
    const t = position(["KS 4H KD", "3C 9H 5H 7D", "6C 7C 5C"], { rules: ["kings"], top: "9S" });
    t.move("p1", lay("KS"));
    expect(waiting(t)).toEqual(["p2"]);
    expect(newest(t)).toBe("{p1} plays the king of spades. {p2} holds the most cards and gets rid of one.");
    expect(viewOf(t, "p2")).toMatchObject({ turn: "p1", choice: { by: "p1", waiting: ["p2"] }, mine: { to: null, hint: "You hold the most cards. Choose one to get rid of." } });
    expect(mineOf(t, "p2").give).toHaveLength(4);
    expect(refused(t, "p1", give("KD"))).toBe("Wait a moment. Somebody has to choose something first.");
    const { discards } = viewOf(t, null);
    t.move("p2", give("9H"));
    expect(stateOf(t)).toMatchObject({ turn: "p2", under: ["9H"], pile: ["9S", "KS"], hands: { p2: ["3C", "5H", "7D"] } });
    expect(viewOf(t, null)).toMatchObject({ discards: discards + 1, last: { kind: "choice", effect: "tidy", target: "p2", moved: [{ from: "p2", to: "under", cards: 1 }] } });
    expect(newest(t)).toBe("{p2} slips a card under the pile.");
    for (const me of [null, "p1", "p3"]) expect(JSON.stringify(viewOf(t, me))).not.toMatch(/9H|nine of hearts/);
  });

  it("can be good for whoever plays one", () => {
    const t = position(["KS 4H KD 2D 3D", "3C 9H", "6C 7C 5C"], { rules: ["kings"], top: "9S" });
    t.move("p1", lay("KS"));
    expect(waiting(t)).toEqual(["p1"]);
    t.move("p1", give("KD"));
    expect(stateOf(t)).toMatchObject({ turn: "p2", hands: { p1: ["4H", "2D", "3D"] } });
  });

  it("do nothing in a tie", () => {
    const t = position(["KS 4H KD", "3C 9H 5H", "6C 7C 5C"], { rules: ["kings"], top: "9S" });
    t.move("p1", lay("KS"));
    expect(stateOf(t)).toMatchObject({ phase: "turn", turn: "p2" });
    expect(newest(t)).toBe("{p1} plays the king of spades. It's a tie for the most cards, so nobody gets rid of one.");
  });

  it("want \"Last card!\" from whoever is down to one after it", () => {
    const start = () => position(["KS 4H", "3C 9H", "6C"], { rules: ["kings"], top: "9S", change: { said: ["p3"] }, next: ["2D", "3D"] });
    const said = start();
    said.move("p1", lay("KS", { shout: true }));
    expect(mineOf(said, "p2").shout).toBe("now");
    said.move("p2", give("9H", true));
    expect(viewOf(said, null)).toMatchObject({ slip: null, players: [{ said: true }, { said: true }, { said: true }] });
    // Two people forget in a row, and then only the newer one can be caught.
    const forgot = start();
    forgot.move("p1", lay("KS"));
    expect(viewOf(forgot, null).slip).toBe("p1");
    forgot.move("p2", give("9H"));
    expect(viewOf(forgot, null)).toMatchObject({ slip: "p2", turn: "p2" });
    expect(refused(forgot, "p3", grab("p1"))).toBe("Too late. There is nobody to catch now.");
    forgot.move("p1", grab("p2"));
    expect(stateOf(forgot).hands.p2).toEqual(["3C", "2D", "3D"]);
  });

  it("lose nothing: what lies under the pile is shuffled into the stock with the rest", () => {
    const t = position(["KD 4H", "3S 4C", "6C 7C"], { top: "9S", under: ["5C"], only: true, change: { under: ["2D", "3D"] } });
    expect(viewOf(t, null)).toMatchObject({ stock: 0, discards: 4 });
    t.move("p1", DRAW);
    const s = stateOf(t);
    expect(s).toMatchObject({ under: [], pile: ["9S"] });
    expect([...s.stock, ...s.hands.p1].sort()).toEqual(["2D", "3D", "4H", "5C", "KD"]);
  });
});

/* ------------------------------------------------------------------ */
/* Hands that never end                                                */
/* ------------------------------------------------------------------ */

describe("a hand that goes on for ever", () => {
  it("is stopped after forty rounds, and the lowest hand wins it", () => {
    // Three people who have nothing and find nothing: spades is wanted, and there is none left.
    const t = position(["KD 4H", "2C 3D", "6C 7C"], { top: "9S", only: true });
    let moves = 0;
    while (stateOf(t).phase === "turn") {
      t.move(stateOf(t).turn, PASS);
      moves++;
    }
    // The turn that p1 began with was the first one.
    expect(moves).toBe(ROUNDS_CAP * 3);
    expect(viewOf(t, null)).toMatchObject({ phase: "out", winner: "p2", last: { kind: "cap", who: "p2" } });
    expect(newest(t)).toBe("That was 40 times round the table, which is plenty. {p2} has the lowest hand and wins.");
    t.pass();
    // 14 and 13 for the others. The winner's own 5 are shown, but nobody gets them.
    expect(viewOf(t, null).summary).toEqual({
      winner: "p2",
      points: 27,
      hands: [
        { id: "p1", cards: ["4H", "KD"], points: 14 },
        { id: "p2", cards: ["2C", "3D"], points: 5 },
        { id: "p3", cards: ["7C", "6C"], points: 13 },
      ],
      stopped: true,
      final: false,
    });
    expect(stateOf(t).scores).toEqual({ p1: 0, p2: 27, p3: 0 });
  });

  it("goes to the fewest cards if two hands are equally low, and then to whoever started", () => {
    const stop = (hands: string[]) => {
      const t = position(hands, { top: "9S", only: true, change: { turns: ROUNDS_CAP * 3 } });
      t.move("p1", PASS);
      return viewOf(t, null).winner;
    };
    expect(stop(["KD 4H", "2C 3D", "5C"])).toBe("p3");
    // p1 dealt, so p2 started.
    expect(stop(["5D KD", "7C", "7D"])).toBe("p2");
    expect(stop(["7H", "KC", "7D"])).toBe("p3");
  });
});

/* ------------------------------------------------------------------ */
/* Last card                                                           */
/* ------------------------------------------------------------------ */

describe("last card", () => {
  const start = (extra: Partial<Position> = {}) => position(["4S KD", "3S 8C TS", "2C 7C 6S"], { top: "9S", next: ["5D", "5H", "5C"], ...extra });

  it("is safe when said together with the card", () => {
    const t = start();
    expect(mineOf(t, "p1").shout).toBe("now");
    t.move("p1", lay("4S", { shout: true }));
    expect(viewOf(t, "p2")).toMatchObject({ slip: null });
    expect(viewOf(t, "p2").players[0]).toMatchObject({ cards: 1, said: true, slip: false });
    expect(newest(t)).toBe('{p1} plays the four of spades: "Last card!"');
    expect(refused(t, "p2", grab("p1"))).toBe("Too late. Ana has said it.");
  });

  it("is safe when said just before the card", () => {
    const t = start();
    const step = t.step;
    t.move("p1", SHOUT);
    expect(t.step).toBe(step);
    expect(mineOf(t, "p1").shout).toBe(null);
    expect(refused(t, "p1", SHOUT)).toBe("You have already said it.");
    t.move("p1", lay("4S"));
    expect(viewOf(t, null)).toMatchObject({ slip: null, players: [{ cards: 1, said: true }, {}, {}] });
    // They have said it once, and the commentary doesn't make them say it again.
    expect(stateOf(t).news.slice(-2).map((x) => x.text)).toEqual(['{p1} says "Last card!"', "{p1} plays the four of spades and has one card left."]);
  });

  it("can still be said until somebody notices", () => {
    const t = start();
    t.move("p1", lay("4S"));
    expect(viewOf(t, null)).toMatchObject({ slip: "p1", turn: "p2" });
    expect(mineOf(t, "p1").shout).toBe("late");
    t.move("p1", SHOUT);
    expect(viewOf(t, null)).toMatchObject({ slip: null });
    expect(refused(t, "p3", grab("p1"))).toBe("Too late. Ana has said it.");
  });

  it("costs two cards when anybody at the table notices", () => {
    for (const catcher of ["p2", "p3"]) {
      const t = start();
      t.move("p1", lay("4S"));
      expect(mineOf(t, catcher).catch).toBe("p1");
      expect(mineOf(t, "p1").catch).toBe(null);
      t.move(catcher, grab("p1"));
      expect(stateOf(t).hands.p1).toEqual(["KD", "5D", "5H"]);
      expect(stateOf(t)).toMatchObject({ slip: null, turn: "p2" });
      expect(newest(t)).toBe(`{${catcher}} catches {p1}, who never said "Last card!" That costs 2 cards.`);
      expect(refused(t, catcher === "p2" ? "p3" : "p2", grab("p1"))).toBe("Too late. There is nobody to catch now.");
      expect(refused(t, "p1", SHOUT)).toBe("Save it for when you are about to have one card left.");
    }
  });

  it("doesn't turn away a card that is played while somebody else is caught", () => {
    const t = start();
    t.move("p1", lay("4S"));
    const step = t.step;
    t.move("p3", grab("p1"), { step });
    t.move("p2", lay("3S"), { step });
    expect(stateOf(t).turn).toBe("p3");
  });

  it("is forgotten as soon as the next player moves, whatever they do", () => {
    const moves: Move[] = [lay("3S"), DRAW];
    for (const move of moves) {
      const t = start();
      t.move("p1", lay("4S"));
      t.move("p2", move);
      expect(viewOf(t, null).slip).toBe(null);
      expect(refused(t, "p3", grab("p1"))).toBe("Too late. There is nobody to catch now.");
    }
  });

  it("can't be used on yourself or on somebody who did nothing wrong", () => {
    const t = start();
    t.move("p1", lay("4S"));
    expect(refused(t, "p1", grab("p1"))).toBe("You can't catch yourself.");
    expect(refused(t, "p2", grab("p3"))).toBe("Too late. There is nobody to catch now.");
    expect(refused(t, "p2", grab("nobody"))).toBe("Too late. There is nobody to catch now.");
  });

  it("is only for the play that leaves one card", () => {
    const t = position(["4S KD 7H", "3S 8C", "2C 7C 6S"], { top: "9S" });
    expect(mineOf(t, "p1").shout).toBe(null);
    expect(refused(t, "p1", SHOUT)).toBe("Save it for when you are about to have one card left.");
    expect(refused(t, "p2", SHOUT)).toBe("Save it for when you are about to have one card left.");
    t.move("p1", lay("4S", { shout: true }));
    expect(stateOf(t).said).toEqual([]);
  });

  it("doesn't count when they draw after saying it", () => {
    const t = start();
    t.move("p1", SHOUT);
    t.move("p1", DRAW);
    expect(stateOf(t)).toMatchObject({ turn: "p2", said: [] });
  });

  it("has to be said again after picking up cards", () => {
    const t = position(["KD", "3S 8C TS", "2C 7C 6S"], { top: "9S", next: ["5S", "5H"], change: { said: ["p1"] } });
    t.move("p1", DRAW);
    expect(stateOf(t).said).toEqual([]);
    expect(mineOf(t, "p1")).toMatchObject({ drawn: "5S", shout: "now" });
    t.move("p1", lay("5S"));
    expect(stateOf(t).slip).toBe("p1");
  });

  it("doesn't count when they say it and then keep the card they drew", () => {
    const t = position(["KD", "3S 8C TS", "2C 7C 6S"], { top: "9S", next: ["5S"] });
    t.move("p1", DRAW);
    t.move("p1", SHOUT);
    t.move("p1", PASS);
    expect(stateOf(t).said).toEqual([]);
  });

  it("with two players: is open until the forgetful one plays again", () => {
    const t = position(["QS KS", "3S 8C TS"], { rules: CLASSIC, top: "9S" });
    t.move("p1", lay("QS"));
    expect(stateOf(t)).toMatchObject({ turn: "p1", slip: "p1" });
    expect(mineOf(t, "p1").shout).toBe("late");
    t.move("p2", grab("p1"));
    expect(stateOf(t).hands.p1).toHaveLength(3);
    expect(stateOf(t).turn).toBe("p1");
  });

  it("can be switched off", () => {
    const t = start({ options: { shout: false }, change: { shout: false } });
    expect(mineOf(t, "p1").shout).toBe(null);
    expect(refused(t, "p1", SHOUT)).toBe("Nobody has to say it in this game.");
    t.move("p1", lay("4S", { shout: true }));
    expect(viewOf(t, null)).toMatchObject({ slip: null, shout: false });
    expect(refused(t, "p2", grab("p1"))).toBe("Nobody can be caught in this game.");
    expect(newest(t)).toBe("{p1} plays the four of spades and has one card left.");
  });

  it("gives people a moment when a computer is next", () => {
    const t = position(["2C 7C 6S", "4S KD", "3S 8C TS"], { top: "9S", bots: 1, change: { turn: "p2" } });
    t.move("p2", lay("4S"));
    expect(viewOf(t, null).turn).toBe("b1");
    expect(rules.waiting(stateOf(t))).toEqual([]);
    expect(t.table.clock!.total).toBe(SLIP_SECONDS * 1000);
    t.now += 3500;
    t.move("p1", grab("p2"));
    expect(stateOf(t).hands.p2).toHaveLength(3);
    // However late the catch came, there is time to read about it before the computer goes on.
    expect(t.table.clock!.at - t.now).toBe(SETTLED_SECONDS * 1000);
    t.pass();
    expect(rules.waiting(stateOf(t))).toEqual(["b1"]);
    expect(t.table.clock).toBe(null);
    t.pass();
    expect(viewOf(t, null).players[2].cards).toBe(2);
    // Between people there is no such pause, and no pause when nothing was forgotten.
    const people = start();
    people.move("p1", lay("4S"));
    expect(rules.waiting(stateOf(people))).toEqual(["p2"]);
    const said = position(["2C 7C 6S", "4S KD", "3S 8C TS"], { top: "9S", bots: 1, change: { turn: "p2" } });
    said.move("p2", lay("4S", { shout: true }));
    expect(rules.waiting(stateOf(said))).toEqual(["b1"]);
  });
});

/* ------------------------------------------------------------------ */
/* The end of a hand, and of the match                                 */
/* ------------------------------------------------------------------ */

describe("scoring", () => {
  it("counts eights 50, court cards 10, aces 1 and the rest face value", () => {
    expect(["8S", "KH", "QD", "JC", "TS", "AH", "2D", "3C", "7S", "9H", "8S'"].map(pointsOf)).toEqual([50, 10, 10, 10, 10, 1, 2, 3, 7, 9, 50]);
    expect(pointsIn(["8S", "KH", "AH", "7S"])).toBe(68);
    expect(pointsIn([])).toBe(0);
  });

  it("gives the first one out everything the others hold", () => {
    const t = position(["4S", "3S 8C TS", "AC 7C KD QD"], { top: "9S" });
    t.move("p1", lay("4S"));
    expect(viewOf(t, "p2")).toMatchObject({ phase: "out", winner: "p1", summary: null, turn: null, history: [] });
    expect(t.table.clock!.total).toBe(OUT_SECONDS * 1000);
    expect(refused(t, "p2", lay("3S"))).toBe("This hand is over. The next one starts when there is a new rule.");
    t.pass();
    const v = viewOf(t, null);
    expect(t.table.clock!.total).toBe(SHOW_SECONDS * 1000);
    // 3 + 50 + 10 = 63, and 1 + 7 + 10 + 10 = 28.
    expect(v.summary).toEqual({
      winner: "p1",
      points: 91,
      hands: [
        { id: "p2", cards: ["TS", "3S", "8C"], points: 63 },
        { id: "p3", cards: ["AC", "7C", "KD", "QD"], points: 28 },
      ],
      stopped: false,
      final: false,
    });
    expect(v.players.map((p) => [p.score, p.place])).toEqual([
      [91, 1],
      [0, 2],
      [0, 2],
    ]);
    expect(v.history).toEqual([{ winner: "p1", points: 91 }]);
  });

  it("puts everybody's points at the top of their phone, once the hand has been counted", () => {
    const t = position(["4S", "3S 8C TS", "AC 7C KD QD"], { top: "9S" });
    const scores = () => t.view(null).seats.map((s) => s.score);
    t.move("p1", lay("4S"));
    expect(scores()).toEqual([0, 0, 0]);
    t.pass();
    expect(scores()).toEqual([91, 0, 0]);
  });

  it("promises a next hand only when there is one", () => {
    const t = position(["4S", "3S TS", "AC 7C"], { top: "9S", change: { round: 4 } });
    t.move("p1", lay("4S"));
    expect(refused(t, "p2", lay("3S"))).toBe("This hand is over. It was the last one.");
  });

  it("ends the hand at once, even with a two", () => {
    const t = position(["2S", "3S TS", "AC 7C"], { rules: CLASSIC, top: "9S" });
    t.move("p1", lay("2S"));
    expect(stateOf(t)).toMatchObject({ phase: "out", pending: 0 });
    expect(stateOf(t).hands.p2).toHaveLength(2);
    expect(stateOf(t).history).toEqual([{ winner: "p1", points: 3 + 10 + 1 + 7 }]);
  });

  it("adds the hands up, and most points wins", () => {
    const t = position(["4S", "3S 5C", "6C 7C"], { top: "9S", change: { round: 4, scores: { p1: 10, p2: 40, p3: 0 }, history: [{ winner: "p2", points: 40 }, { winner: "p1", points: 10 }] } });
    t.move("p1", lay("4S"));
    t.pass();
    expect(viewOf(t, null).summary).toMatchObject({ points: 21, final: true });
    expect(t.over).toBe(false);
    t.pass();
    expect(t.table.results).toEqual({
      places: [
        { id: "p2", score: 40, place: 1 },
        { id: "p1", score: 31, place: 2 },
        { id: "p3", score: 0, place: 3 },
      ],
      headline: "Bo wins with 40 points",
    });
    expect(viewOf(t, null)).toMatchObject({ phase: "over", summary: { winner: "p1" } });
  });

  it("shares the win when it is a tie", () => {
    const t = position(["4S", "3S 5C", "6C 7C"], { top: "9S", change: { round: 4, scores: { p1: 0, p2: 21, p3: 0 } } });
    t.move("p1", lay("4S"));
    t.pass();
    t.pass();
    expect(t.table.results!.headline).toBe("Ana and Bo share the win with 21 points");
    expect(t.table.results!.places.map((p) => p.place)).toEqual([1, 1, 3]);
  });

  it.each([1, 3, 4, 5])("plays %i hands when asked to", (hands) => {
    const t = sit(4, { options: { hands } }).play();
    const s = stateOf(t);
    expect(s.history).toHaveLength(hands);
    expect(s.history.reduce((sum, h) => sum + h.points, 0)).toBe(Object.values(s.scores).reduce((a, b) => a + b, 0));
  });
});

/* ------------------------------------------------------------------ */
/* Nobody there                                                        */
/* ------------------------------------------------------------------ */

describe("when time is up", () => {
  it("plays a card for whoever is late, and says \"Last card!\" for them", () => {
    for (let seed = 1; seed <= 40; seed++) {
      const t = position(["4S KD", "3S 8C TS", "2C 7C 6S"], { top: "9S", seed });
      t.skip();
      expect(stateOf(t)).toMatchObject({ turn: "p2", said: ["p1"], slip: null });
      expect(newest(t)).toMatch(/^The table steps in, and \{p1\} plays the .*: "Last card!"$/);
    }
  });

  it("draws for them, and finishes the turn", () => {
    const t = position(["KD 4H", "3S 8C TS", "2C 7C 6S"], { top: "9S", next: ["5S"] });
    t.skip();
    expect(stateOf(t)).toMatchObject({ turn: "p2", pile: ["9S", "5S"] });
    expect(stateOf(t).news.slice(-2).map((x) => x.text)).toEqual(["{p1} draws a card.", "The table steps in, and {p1} plays the five of spades."]);
  });

  it("only hurries a computer along, without saying that the table plays for it", () => {
    const t = position(["2C 7C 6S", "4S KD QD"], { top: "9S", bots: 1, change: { turn: "b1" } });
    t.skip();
    expect(newest(t)).toBe("{b1} plays the four of spades.");
  });

  it("ends the pause after a forgotten \"Last card!\" at once when the host presses Skip", () => {
    const t = position(["4S KD", "3S 8C TS"], { top: "9S", bots: 1 });
    t.move("p1", lay("4S"));
    expect(rules.waiting(stateOf(t))).toEqual([]);
    t.skip();
    expect(rules.waiting(stateOf(t))).toEqual(["b1"]);
    expect(viewOf(t, null).slip).toBe("p1");
  });

  it("chooses for whoever has to, and finishes what they began", () => {
    const five = position(["5S KD QH", "3H 6C 7C", "7H 9C"], { rules: ["fives"], top: "9S", next: ["TD"] });
    five.move("p1", lay("5S"));
    five.skip();
    expect(stateOf(five)).toMatchObject({ phase: "turn", turn: "p2", hands: { p3: ["7H", "9C", "TD"] } });
    expect(newest(five)).toBe("The table steps in, and {p1} points at {p3}, who draws a card.");
    // Nobody is there for the card either, so the table does both at once.
    const both = position(["6S KD QH", "3H 6C 7C", "7H 9C"], { rules: ["sixes"], top: "9S" });
    both.skip();
    expect(stateOf(both)).toMatchObject({ phase: "turn", turn: "p2", said: ["p1"], hands: { p2: { length: 4 } } });
    expect(newest(both)).toBe('The table steps in, and {p1} gives {p2} a card: "Last card!"');
  });

  it("chooses for everybody who is late with a card to pass on, and leaves the others alone", () => {
    const t = position(["TS 4H KD", "3C 9H", "6C 7C 5C"], { rules: ["tens"], top: "9S", options: { clock: 60 } });
    t.move("p1", lay("TS"));
    expect(t.table.clock!.at - t.now).toBe(60_000);
    t.now += 30_000;
    t.move("p2", give("3C"));
    // The same clock for everybody.
    expect(t.table.clock!.at - t.now).toBe(30_000);
    t.now += 30_000;
    t.skip();
    expect(stateOf(t)).toMatchObject({ phase: "turn", turn: "p2" });
    expect(stateOf(t).hands.p3).toContain("3C");
    expect(newest(t)).toBe("Everybody passes a card to the next player.");
  });

  it("uses the clock only when there is one", () => {
    expect(sit(3).table.clock).toBe(null);
    const t = sit(3, { options: { clock: 25 } });
    expect(t.table.clock!.total).toBe(25_000);
    t.now += 20_000;
    const first = stateOf(t).turn;
    t.answer();
    if (stateOf(t).turn !== first) expect(t.table.clock!.at - t.now).toBe(25_000);
  });

  it("comes to an end when every phone is asleep", () => {
    for (let seed = 1; seed <= 10; seed++) {
      const t = sit(3, { seed });
      for (const p of t.people) t.asleep.add(p.id);
      // Phones count as awake for a little while after they last checked in.
      t.now += 20_000;
      for (let i = 0; i < 3000 && !t.over; i++) expect(t.pass()).toBe(true);
      expect(t.over).toBe(true);
    }
  });
});

/* ------------------------------------------------------------------ */
/* Whole games                                                         */
/* ------------------------------------------------------------------ */

/** Plays a game to the end and looks at the table after every move. */
function follow(t: TestTable, look: (t: TestTable) => void): void {
  look(t);
  for (let i = 0; i < 6000 && !t.over; i++) {
    if (!t.answer()) t.pass();
    look(t);
  }
  expect(t.over).toBe(true);
}

/** Everything a phone offers its owner right now. */
function offers(t: TestTable, id: PlayerId): Move[] {
  const { offer, mine } = viewOf(t, id);
  return [
    ...mine!.play.map((card) => lay(card, mine!.wild.includes(card) ? { suit: "H" } : {})),
    ...(mine!.draw ? [DRAW] : []),
    ...(mine!.pass ? [PASS] : []),
    ...mine!.choose.map((player) => choose(player)),
    ...(mine!.keep ? [choose(null)] : []),
    ...mine!.give.map((card) => give(card)),
    ...(mine!.pick ? offer!.rules.map((rule) => add(rule.id)) : []),
    ...(mine!.shout ? [SHOUT] : []),
    ...(mine!.catch ? [grab(mine!.catch)] : []),
  ];
}

/** Every card there is lies in exactly one place, and nobody is in a state that the rules don't know. */
function check(t: TestTable, all: string): void {
  const s = stateOf(t);
  const cards = [...Object.values(s.hands).flat(), ...s.stock, ...s.pile, ...s.under];
  if (cards.sort().join() !== all) throw new Error(`cards are missing or doubled at ${t.step}`);
  if (s.phase !== "turn" && s.phase !== "choice") return;
  for (const id of s.order) {
    // Whoever has no cards has won at once, and nobody can be caught without a reason.
    expect(s.hands[id].length).toBeGreaterThan(0);
    if (s.slip === id) expect(s.hands[id].length === 1 && !s.said.includes(id)).toBe(true);
  }
}

/** Up to six house rules, and all of them now and then. The same ones for the same seed. */
const someRules = (seed: number): RuleId[] => shuffle(ALL_RULES, seededRng(seed * 7)).slice(0, seed % 10 === 9 ? 12 : seed % 7);

describe("whole games", () => {
  it("account for every card after every move", () => {
    for (let seed = 1; seed <= 200; seed++) {
      const people = 2 + (seed % 6);
      const t = grown(people, seed, someRules(seed), { shout: seed % 5 !== 0 });
      const all = pack({ packs: people >= 6 ? 2 : 1 }).sort().join();
      follow(t, () => {
        check(t, all);
        const s = stateOf(t);
        const v = viewOf(t, null);
        const counted = v.stock + v.discards + v.players.reduce((n, p) => n + p.cards, 0);
        if (counted !== (people >= 6 ? 104 : 52)) throw new Error(`the TV miscounts at ${t.step}, seed ${seed}`);
        for (const id of s.phase === "choice" ? waiting(t) : []) expect(mineOf(t, id).choose.length + mineOf(t, id).give.length).toBeGreaterThan(0);
        if (s.phase !== "turn") return;
        // The one to move can always do something, and never both draw again and pass.
        const mine = mineOf(t, s.turn);
        expect(mine.play.length > 0 || mine.draw > 0 || mine.pass).toBe(true);
        expect(mine.draw > 0 && mine.pass).toBe(false);
      });
    }
  });

  it("offer every phone exactly what the rules accept", () => {
    const key = (m: Move) => JSON.stringify({ ...m, suit: undefined });
    for (let seed = 1; seed <= 12; seed++) {
      const t = grown(2 + (seed % 6), seed, someRules(seed + 2).slice(0, 6), { hands: 2, shout: seed % 4 !== 0 });
      const { order } = stateOf(t);
      const always: Move[] = [DRAW, PASS, SHOUT, choose(null), ...order.map(grab), ...order.map((id) => choose(id)), ...ALL_RULES.map(add)];
      let steps = 0;
      follow(t, () => {
        // Every move there is, for everybody at the table, takes a while. A look now and then is enough.
        if (steps++ % 6 !== 0 && stateOf(t).phase === "turn") return;
        const now = t.table;
        for (const id of order) {
          // Their own cards, and the one on the table for somebody else's.
          const cards = [...stateOf(t).hands[id], stateOf(t).pile.at(-1)!];
          const moves = [...always, ...cards.map((card) => lay(card, { suit: "H" })), ...cards.map((card) => give(card))];
          const accepted = moves.filter((move) => moveAt(now, rules as AnyRules, id, { step: t.step, move }, t.ctx()).ok);
          if (offers(t, id).map(key).sort().join(" ") !== accepted.map(key).sort().join(" ")) throw new Error(`${id} is offered something else than what is allowed at ${t.step}, seed ${seed}`);
        }
      });
    }
  });

  it("survive people who press whatever is offered, whoever's turn it is", () => {
    for (let seed = 1; seed <= 30; seed++) {
      const people = 2 + (seed % 6);
      const t = grown(people, seed, someRules(seed + 5));
      const rng = seededRng(seed);
      const all = pack({ packs: people >= 6 ? 2 : 1 }).sort().join();
      for (let i = 0; i < 6000 && !t.over; i++) {
        // Mostly those the game is waiting for, or it would hardly move.
        const some = rng() < 0.7 && waiting(t).length ? waiting(t) : stateOf(t).order;
        const id = pickOne(some, rng);
        const moves = offers(t, id);
        if (moves.length) t.move(id, pickOne(moves, rng));
        else if (rng() < 0.1) t.skip();
        check(t, all);
      }
      expect(t.over, `seed ${seed} never ends`).toBe(true);
    }
  });

  it("have something to catch now and then", () => {
    let caught = 0;
    let missed = 0;
    let said = 0;
    for (let seed = 1; seed <= 60; seed++) {
      let n = 0;
      follow(sit(4, { seed }), (t) => {
        const { last } = stateOf(t);
        if (last.n === n) return;
        n = last.n;
        if (last.kind === "catch") caught++;
        if (last.kind !== "play" || !viewOf(t, null).players.some((p) => p.id === last.who && p.cards === 1)) return;
        if (stateOf(t).slip === last.who) missed++;
        else said++;
      });
    }
    // One in eight is forgotten, and about half of those are noticed.
    expect(missed / (missed + said)).toBeGreaterThan(0.06);
    expect(missed / (missed + said)).toBeLessThan(0.2);
    expect(caught / missed).toBeGreaterThan(0.3);
    expect(caught / missed).toBeLessThan(0.7);
  });
});

/* ------------------------------------------------------------------ */
/* Secrets                                                             */
/* ------------------------------------------------------------------ */

describe("secrets", () => {
  const everyCard = new Set(pack({ packs: 2 }));

  /** Every card named anywhere in a view, however deep. */
  function cardsIn(x: unknown): Card[] {
    if (typeof x === "string") return everyCard.has(x) ? [x] : [];
    if (typeof x !== "object" || x === null) return [];
    return Object.values(x).flatMap(cardsIn);
  }

  /** The same table, with the cards that `me` can't see dealt out differently. */
  function reshuffled(s: State, me: PlayerId | null, rng: Rng): State {
    const hidden = [...s.stock, ...s.under, ...s.order.filter((id) => id !== me).flatMap((id) => s.hands[id])];
    const others = shuffled(hidden, rng);
    const swap = new Map(hidden.map((card, i) => [card, others[i]]));
    const change = (cards: Card[]) => cards.map((card) => swap.get(card) ?? card);
    const out = structuredClone(s);
    out.stock = change(s.stock);
    out.under = change(s.under);
    for (const id of s.order) {
      out.hands[id] = change(s.hands[id]);
      out.arrived[id] = s.arrived[id].map((a) => ({ ...a, cards: change(a.cards) }));
    }
    if (out.choice) for (const [id, card] of Object.entries(s.choice!.cards)) out.choice.cards[id] = change([card])[0];
    if (s.drawn) out.drawn = change([s.drawn])[0];
    return out;
  }

  it("shows nobody a card they should not see", () => {
    const rng = seededRng(99);
    for (let seed = 1; seed <= 24; seed++) {
      const t = grown(2 + (seed % 6), seed, someRules(seed + 3));
      follow(t, () => {
        const s = stateOf(t);
        if (s.phase === "show" || s.phase === "over") return;
        const info = { now: t.now, seats: t.view(null).seats, options: t.table.options, gameNo: 1, clock: null };
        for (const me of [null, ...s.order]) {
          const v = viewOf(t, me);
          const allowed = new Set([...s.pile, ...(me ? s.hands[me] : [])]);
          for (const card of cardsIn(v)) if (!allowed.has(card)) throw new Error(`${me ?? "the TV"} can see ${card} at ${t.step}, seed ${seed}`);
          // And nothing in the view depends on what is hidden, not even in a roundabout way.
          expect(rules.view(reshuffled(s, me, rng), me, info)).toEqual(v);
        }
        expect(viewOf(t, null).mine).toBeUndefined();
      });
    }
  });

  it("names only cards that lie on the table in the commentary", () => {
    const names = [...new Set(pack().map(cardName))];
    for (let seed = 1; seed <= 20; seed++) {
      let n = 0;
      follow(grown(4, seed, seed % 2 ? ALL_RULES : []), (t) => {
        const s = stateOf(t);
        for (const line of s.news.filter((x) => x.n > n)) {
          for (const name of names) if (line.text.includes(name)) expect(name).toBe(cardName(s.pile.at(-1)!));
          expect(line.text).not.toMatch(/undefined|null|—|–/);
        }
        n = s.news.at(-1)!.n;
      });
    }
  });

  it("turns the hands over only when the hand is finished", () => {
    const t = position(["4S", "3S 5C", "6C 7C"], { top: "9S" });
    t.move("p1", lay("4S"));
    expect(cardsIn(viewOf(t, null)).sort()).toEqual(["4S", "4S", "4S", "9S"]);
    t.pass();
    expect(viewOf(t, null).summary!.hands.map((h) => h.id)).toEqual(["p2", "p3"]);
  });
});

/* ------------------------------------------------------------------ */
/* Phones alone                                                        */
/* ------------------------------------------------------------------ */

describe("on phones alone", () => {
  const bar = metaFor(meta, true);
  const barTable = (people: number, opts: { seed?: number; options?: Options } = {}): TestTable => new TestTable(bar, forgetful, { people, bots: 0, pocket: true, ...opts });

  it("seats eight, and seven on a TV as before", () => {
    expect(bar.players.max).toBe(8);
    expect(meta.players.max).toBe(7);
  });

  it("deals five each to seven and eight people, from two packs", () => {
    for (const people of [7, 8]) {
      const s = stateOf(barTable(people));
      expect(s.order).toHaveLength(people);
      for (const id of s.order) expect(s.hands[id]).toHaveLength(5);
      expect(s.pile).toHaveLength(1);
      expect(s.stock).toHaveLength(104 - people * 5 - 1);
    }
  });

  it("plays whole games with eight, and loses no card on the way", () => {
    for (let seed = 1; seed <= 6; seed++) {
      const t = barTable(8, { seed, options: { hands: 3 } });
      follow(t, () => {
        const s = stateOf(t);
        expect([...s.stock, ...s.pile, ...s.under, ...Object.values(s.hands).flat()]).toHaveLength(104);
      });
      expect(t.over).toBe(true);
    }
  });

  it("leaves a new rule and the last scores up until everybody has read them", () => {
    const t = barTable(3, { options: { hands: 3 } });
    const read = new Map<string, boolean>();
    follow(t, () => {
      const { phase } = stateOf(t);
      if (phase === "added" || phase === "show") read.set(`${phase}${stateOf(t).history.length}`, !!t.table.clock?.reading);
    });
    expect([...read]).toEqual(["show1", "added1", "show2", "added2", "show3"].map((x) => [x, true]));
  });
});

/* ------------------------------------------------------------------ */
/* Computer players                                                    */
/* ------------------------------------------------------------------ */

describe("computer players", () => {
  const ask = (t: TestTable, seed = 1) => chooseMove(viewOf(t, "p1"), "p1", seededRng(seed));
  const many = (t: TestTable, n = 200) => Array.from({ length: n }, (_, i) => ask(t, i + 1)!);

  it("save their eights while something else fits", () => {
    const t = position(["8C 3S KD KH", "3C 4C 5C", "6C 7C TC"], { top: "9S" });
    for (const m of many(t, 30)) expect(m).toMatchObject({ type: "play", card: "3S" });
  });

  it("keep an eight for the very last card, even when somebody else is nearly out", () => {
    const t = position(["8C 3S", "3C", "6C 7C TC"], { top: "9S", change: { said: ["p2"] } });
    for (const m of many(t, 30)) expect(m).toMatchObject({ type: "play", card: "3S" });
  });

  it("stop somebody who is nearly out, and don't hand them the turn", () => {
    // The next player has one card: a queen skips them. The one before me has one: an ace would be a present.
    const said = { said: ["p2", "p3"] };
    for (const m of many(position(["QS 3S 4S KD", "3C", "6C 7C TC"], { rules: CLASSIC, top: "9S", change: said }), 30)) expect(m).toMatchObject({ card: "QS" });
    for (const m of many(position(["AS 3S 4S KD", "6C 7C TC", "3C"], { rules: CLASSIC, top: "9S", change: said }), 30)) expect(m).not.toMatchObject({ card: "AS" });
  });

  it("name the suit they hold most of", () => {
    const t = position(["8C 3D KD KH", "3C 4C 5C", "6C 7C TC"], { top: "9S" });
    for (const m of many(t, 30)) expect(m).toEqual({ type: "play", card: "8C", suit: "D" });
  });

  it("take the shortest hand with a seven, and keep their own when it is the shortest", () => {
    const after = (hands: string[], change: Partial<State> = {}) => {
      const t = position(hands, { rules: ["sevens"], top: "9S", change });
      t.move("p1", lay("7S"));
      return many(t, 30);
    };
    for (const m of after(["7S 4H KD QC", "3C 9H 5H", "6C 5C"], { said: [] })) expect(m).toEqual(choose("p3"));
    for (const m of after(["7S 4H KD", "3C 9H 5H", "6C 5C"])) expect(m).toEqual(choose(null));
  });

  it("make whoever is nearly out draw", () => {
    const t = position(["5S 4H KD", "3C 9H 5H", "6C 5C"], { rules: ["fives"], top: "9S" });
    t.move("p1", lay("5S"));
    for (const m of many(t, 30)) expect(m).toEqual(choose("p3"));
  });

  it("part with something expensive and lonely, but not with an eight", () => {
    const t = position(["6S 8H KD 3C 4C", "3H 9H", "6C 5C"], { rules: ["sixes"], top: "9S" });
    t.move("p1", lay("6S"));
    for (const m of many(t, 30)) expect(m).toEqual(give("KD"));
  });

  it("know that a six wins with two cards left, and that a four is a nuisance with nothing to go on with", () => {
    const six = position(["6S QS", "3C 9H", "7C 5C"], { rules: ["sixes"], top: "9S" });
    for (const m of many(six, 30)) expect(m).toMatchObject({ card: "6S" });
    const four = position(["4S QS KD", "3C 9H", "7C 5C"], { rules: ["fours"], top: "9S" });
    for (const m of many(four, 30)) expect(m).toMatchObject({ card: "4S" });
    const stuck = position(["4S QD QS", "3C 9H", "7C 5C"], { rules: ["fours"], top: "9D", change: { suit: "S" } });
    for (const m of many(stuck, 30)) expect(m).toMatchObject({ card: "4S" });
    const alone = position(["4S 4D QD KD", "3C 9H", "7C 5C"], { rules: ["fours"], top: "4H" });
    for (const m of many(alone, 30)) expect(m).toMatchObject({ card: "4D" });
  });

  it("add a rule that is fun, and not always the same one", () => {
    const t = position(["4S", "3S 5C", "6C 7C"], { top: "9S" });
    t.move("p1", lay("4S"));
    t.pass();
    t.pass();
    stateOf(t).offer = ["nines", "sevens", "jacks"];
    const picked = many(t, 400).map((m) => (m as Extract<Move, { type: "rule" }>).rule);
    const share = (id: RuleId) => picked.filter((x) => x === id).length / picked.length;
    expect(share("sevens")).toBeGreaterThan(0.6);
    expect(share("nines")).toBeGreaterThan(0.05);
    expect(share("jacks")).toBeGreaterThan(0.05);
    expect(chooseMove(viewOf(t, "p2"), "p2", seededRng(1))).toBe(null);
  });

  it("answer a two with a two, and otherwise take the cards", () => {
    const t = position(["2C 3S KD KH", "3C 4C 5C", "6C 7C TC"], { rules: CLASSIC, top: "2S", change: { pending: 2 } });
    expect(ask(t)).toMatchObject({ type: "play", card: "2C" });
    expect(ask(position(["8C 3S KD KH", "3C 4C 5C", "6C 7C TC"], { rules: CLASSIC, top: "2S", change: { pending: 2 } }))).toEqual(DRAW);
  });

  it("forget \"Last card!\" about one time in eight", () => {
    const t = position(["3S KD", "3C 4C 5C", "6C 7C TC"], { top: "9S" });
    const forgot = many(t, 2000).filter((m) => m.type === "play" && !m.shout).length;
    expect(forgot).toBeGreaterThan(180);
    expect(forgot).toBeLessThan(320);
  });

  it("never forget it when they stand in for somebody whose phone is asleep", () => {
    const forgot = (bots: number) => {
      const who = bots ? "b1" : "p3";
      let n = 0;
      for (let seed = 1; seed <= 100; seed++) {
        const t = position(["3C 4C 5C", "6C 7C TC", "3S KD"], { top: "9S", bots, seed, change: { turn: who } });
        t.rules = rules as AnyRules;
        t.asleep.add("p3");
        t.now += 20_000;
        while (stateOf(t).turn === who) t.pass();
        if (stateOf(t).slip === who) n++;
      }
      return n;
    };
    expect(forgot(0)).toBe(0);
    expect(forgot(1)).toBeGreaterThan(3);
  });

  it("notice about half of what others forget, on their own turn only", () => {
    const t = position(["3S KD 4H", "3C", "6C 7C TC"], { top: "9S", change: { slip: "p2" } });
    const caught = many(t, 1000).filter((m) => m.type === "catch").length;
    expect(caught).toBeGreaterThan(400);
    expect(caught).toBeLessThan(600);
    expect(chooseMove(viewOf(t, "p3"), "p3", seededRng(1))).toBe(null);
  });

  it("do better than somebody who plays any card that fits", () => {
    const rng = seededRng(5);
    const careless = (v: View): Move => {
      const mine = v.mine!;
      if (!mine.play.length) return mine.draw ? DRAW : PASS;
      const card = pickOne(mine.play, rng);
      return lay(card, { shout: true, ...(rankOf(card) === "8" ? { suit: pickOne(SUITS, rng) } : {}) });
    };
    let won = 0;
    const games = 240;
    for (let seed = 1; seed <= games; seed++) {
      const t = sit(3, { seed, gameNo: seed, options: { hands: 1 } });
      while (stateOf(t).phase === "turn") {
        const who = stateOf(t).turn;
        const v = viewOf(t, who);
        t.move(who, who === "p1" ? chooseMove(v, who, rng) : careless(v));
      }
      if (viewOf(t, null).winner === "p1") won++;
    }
    expect(won / games).toBeGreaterThan(0.37);
  });

  it("make up their minds quickly", () => {
    const t = position(["8C 3S KD KH 4S 5S 6S 9D 9C TH", "3C 4C 5C", "6C 7C TC"], { top: "9S" });
    const v = viewOf(t, "p1");
    const rng = seededRng(1);
    const from = performance.now();
    for (let i = 0; i < 500; i++) chooseMove(v, "p1", rng);
    expect((performance.now() - from) / 500).toBeLessThan(2);
  });
});
