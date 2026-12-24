/** Crazy Eights: the rules one by one, the scoring by hand, and whole games with every card counted. */

import { describe, expect, it } from "vitest";
import { cardName, pack, rankOf, shuffled, SUITS, suitOf, without, type Card, type Suit } from "@/cards/cards";
import { chooseMove } from "@/games/crazy-eights/bot";
import { ADDED_SECONDS, OUT_SECONDS, PICK_SECONDS, ROUNDS_CAP, SETTLED_SECONDS, SHOW_SECONDS, SLIP_SECONDS } from "@/games/crazy-eights/engine";
import meta from "@/games/crazy-eights/meta";
import rules, { type Move, type State, type View } from "@/games/crazy-eights/rules";
import { CLASSIC, drawOffer, HOUSE_RULES, houseRule, type RuleId } from "@/games/crazy-eights/rules-list";
import { pointsIn, pointsOf } from "@/games/crazy-eights/state";
import { pickOne, seededRng, shuffle, type Rng } from "@/game/rng";
import type { Options, PlayerId } from "@/hub/contract";
import { moveAt } from "@/hub/table";
import { TestTable, type AnyRules } from "../hub/harness";

/* ------------------------------------------------------------------ */
/* Setting up                                                          */
/* ------------------------------------------------------------------ */

const ALL_RULES = HOUSE_RULES.map((r) => r.id);

const stateOf = (t: TestTable): State => t.table.state as State;
const viewOf = (t: TestTable, me: PlayerId | null): View => t.view(me).view as View;
const mineOf = (t: TestTable, me: PlayerId) => viewOf(t, me).mine!;
const newest = (t: TestTable): string => stateOf(t).news.at(-1)!.text;
const waiting = (t: TestTable): PlayerId[] => rules.waiting(stateOf(t));
const sit = (people: number, opts: { bots?: number; seed?: number; options?: Options; gameNo?: number } = {}): TestTable =>
  new TestTable(meta, rules as AnyRules, { people, bots: 0, ...opts });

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

describe("whole games", () => {
  it("account for every card after every move", () => {
    for (let seed = 1; seed <= 300; seed++) {
      const people = 2 + (seed % 6);
      const t = sit(people, { seed, gameNo: seed, options: { hands: 1, tricks: seed % 4 !== 0, shout: seed % 5 !== 0 } });
      const all = pack({ packs: people >= 6 ? 2 : 1 }).sort().join();
      follow(t, () => {
        const s = stateOf(t);
        const cards = [...Object.values(s.hands).flat(), ...s.stock, ...s.pile];
        if (cards.sort().join() !== all) throw new Error(`cards are missing or doubled at ${t.step}, seed ${seed}`);
        const v = viewOf(t, null);
        if (v.stock + v.discards + v.players.reduce((n, p) => n + p.cards, 0) !== cards.length) throw new Error(`the TV miscounts at ${t.step}, seed ${seed}`);
        if (s.phase !== "turn") return;
        // The one to move can always do something, and never both draw again and pass.
        const mine = mineOf(t, s.turn);
        expect(mine.play.length > 0 || mine.draw > 0 || mine.pass).toBe(true);
        expect(mine.draw > 0 && mine.pass).toBe(false);
      });
    }
  });

  it("offer every phone exactly what the rules accept", () => {
    for (let seed = 1; seed <= 30; seed++) {
      const people = 2 + (seed % 6);
      const t = sit(people, { seed, gameNo: seed, options: { hands: 1, tricks: seed % 3 !== 0, shout: seed % 4 !== 0 } });
      const moves: Move[] = [DRAW, PASS, SHOUT, ...stateOf(t).order.map(grab), ...pack({ packs: people >= 6 ? 2 : 1 }).map((card) => lay(card, { suit: "H" }))];
      const key = (m: Move) => [m.type, m.type === "play" ? m.card : m.type === "catch" ? m.target : ""].join();
      let steps = 0;
      follow(t, () => {
        // Every move there is, for everybody at the table, is slow. A look now and then is enough.
        if (steps++ % 4 !== seed % 4) return;
        const now = t.table;
        for (const id of stateOf(t).order) {
          const mine = mineOf(t, id);
          const offered = [...mine.play.map((card) => lay(card)), ...(mine.draw ? [DRAW] : []), ...(mine.pass ? [PASS] : []), ...(mine.shout ? [SHOUT] : []), ...(mine.catch ? [grab(mine.catch)] : [])];
          const accepted = moves.filter((move) => {
            const { ok } = moveAt(now, rules as AnyRules, id, { step: t.step, move }, t.ctx());
            return ok;
          });
          if (offered.map(key).sort().join(" ") !== accepted.map(key).sort().join(" ")) throw new Error(`${id} is offered something else than what is allowed at ${t.step}, seed ${seed}`);
        }
      });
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
    const hidden = [...s.stock, ...s.order.filter((id) => id !== me).flatMap((id) => s.hands[id])];
    const others = shuffled(hidden, rng);
    const swap = new Map(hidden.map((card, i) => [card, others[i]]));
    const change = (cards: Card[]) => cards.map((card) => swap.get(card) ?? card);
    const out = structuredClone(s);
    out.stock = change(s.stock);
    for (const id of s.order) {
      out.hands[id] = change(s.hands[id]);
      out.fresh[id] = change(s.fresh[id]);
    }
    if (s.drawn) out.drawn = change([s.drawn])[0];
    return out;
  }

  it("shows nobody a card they should not see", () => {
    const rng = seededRng(99);
    for (let seed = 1; seed <= 24; seed++) {
      const t = sit(2 + (seed % 6), { seed, options: { hands: 1 } });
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
      follow(sit(4, { seed, options: { hands: 1 } }), (t) => {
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
