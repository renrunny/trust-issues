import { describe, expect, it, vi } from "vitest";
import { pack, type Card } from "@/cards/cards";
import { pickOne, seededRng, shuffle, type Rng } from "@/game/rng";
import { aCard, fits, isSaver, waysFor } from "@/games/ninety-nine/count";
import { LIVES } from "@/games/ninety-nine/engine";
import meta from "@/games/ninety-nine/meta";
import rules, { type Move, type State, type View } from "@/games/ninety-nine/rules";
import type { Options, PlayerId } from "@/hub/contract";
import { TestTable } from "../hub/harness";

// Whole matches take a while on a busy machine.
vi.setConfig({ testTimeout: 60_000 });

/** A table of people without computer players. p1 deals the first hand. */
const table = (people = 3, options: Options = {}, seed = 1, gameNo = 1) => new TestTable(meta, rules, { people, bots: 0, seed, options, gameNo, pocket: true });

const stateOf = (t: TestTable) => t.table.state as State;
const viewOf = (t: TestTable, me: PlayerId | null = null) => t.view(me).view as View;
const mineOf = (t: TestTable, me: PlayerId) => viewOf(t, me).mine!;
const lines = (t: TestTable) => stateOf(t).news.map((x) => x.text);
const cards = (text: string): Card[] => text.split(" ").filter(Boolean);

function refusal(t: TestTable, me: PlayerId, move: unknown): string {
  const before = JSON.stringify(t.table.state);
  const res = t.move(me, move, { quiet: true });
  expect(JSON.stringify(t.table.state)).toBe(before);
  return res.ok ? "it was allowed" : res.message;
}

/** Everything in play, wherever it is. */
const allCards = (s: State): Card[] => [...s.stock, ...s.pile, ...Object.values(s.hands).flat()];
const wholePack = pack().sort().join(" ");

/** A hand laid out on purpose: what everybody holds, and the count. p1 is about to play. `next` comes off the stock first. */
function spot(hands: string[], count: number, o: { next?: string; options?: Options; change?: Partial<State> } = {}): TestTable {
  const t = table(hands.length, o.options);
  const ids = stateOf(t).order;
  const held = hands.map(cards);
  const next = cards(o.next ?? "");
  const rest = pack().filter((c) => !held.flat().includes(c) && !next.includes(c));
  const top = rest.shift()!;
  t.table.state = {
    ...stateOf(t),
    phase: "play",
    dealer: ids.at(-1)!,
    turn: "p1",
    count,
    // Somebody brought it there.
    plays: [{ who: ids.at(-1)!, card: top, as: null, total: count }],
    hands: Object.fromEntries(ids.map((id, i) => [id, held[i]])),
    pile: [top],
    stock: [...rest, ...next.reverse()],
    ...o.change,
  } satisfies State;
  t.table.clock = null;
  return t;
}

const play = (t: TestTable, me: PlayerId, card: Card, as?: 1 | 11) => t.move(me, { type: "play", card, ...(as ? { as } : {}) });
const lives = (...n: number[]) => Object.fromEntries(n.map((x, i) => [`p${i + 1}`, x]));

describe("what a card does", () => {
  it("adds its number, ten for a jack and a queen, and one or eleven for an ace", () => {
    const after = Object.fromEntries("A 2 3 4 5 6 7 8 9 T J Q K".split(" ").map((r) => [r, waysFor(`${r}H`, 50).map((w) => w.total)]));
    expect(after).toEqual({ A: [51, 61], 2: [52], 3: [53], 4: [50], 5: [55], 6: [56], 7: [57], 8: [58], 9: [50], T: [40], J: [60], Q: [60], K: [99] });
  });

  it("never goes over 99, nor below nothing", () => {
    expect(waysFor("7H", 92)).toEqual([{ as: null, total: 99 }]);
    expect(waysFor("7H", 93)).toEqual([]);
    expect(waysFor("QH", 89)).toEqual([{ as: null, total: 99 }]);
    expect(waysFor("QH", 90)).toEqual([]);
    expect(waysFor("AH", 88)).toEqual([{ as: 1, total: 89 }, { as: 11, total: 99 }]);
    expect(waysFor("AH", 89)).toEqual([{ as: 1, total: 90 }]);
    expect(waysFor("AH", 98)).toEqual([{ as: 1, total: 99 }]);
    expect(waysFor("AH", 99)).toEqual([]);
    expect(waysFor("TH", 7)).toEqual([{ as: null, total: 0 }]);
    expect(waysFor("TH", 0)).toEqual([{ as: null, total: 0 }]);
  });

  it("leaves four ranks that fit on 99", () => {
    const fit = pack().filter((c) => fits(c, 99));
    expect(new Set(fit.map((c) => c[0]))).toEqual(new Set("49TK"));
    expect(pack().filter(isSaver)).toEqual(fit);
    expect(pack().every((c) => fits(c, 88))).toBe(true);
    expect([aCard("AH"), aCard("8H"), aCard("QH")]).toEqual(["an ace", "an eight", "a queen"]);
  });
});

describe("the deal", () => {
  it.each([2, 3, 4, 5, 6, 7, 8])("gives %i players three cards and three lives each", (people) => {
    const t = table(people);
    const v = viewOf(t);
    expect(Object.values(v.players).map((p) => [p.cards, p.lives])).toEqual(Array(people).fill([3, 3]));
    expect(v).toMatchObject({ phase: "deal", count: 0, room: 99, near: 0, change: null, top: null, turn: null, direction: 1, stock: 52 - 3 * people });
    expect(allCards(stateOf(t)).sort().join(" ")).toBe(wholePack);
    expect(refusal(t, "p2", { type: "play", card: stateOf(t).hands.p2[0] })).toMatch(/still going round/);
    t.pass();
    expect(viewOf(t)).toMatchObject({ phase: "play", turn: "p2", next: people === 2 ? "p1" : "p3" });
    expect(t.table.clock).toBeNull();
  });
});

describe("a turn", () => {
  it("adds the card, says the new count, and brings a new card in the same place", () => {
    const t = spot(["7H 5D KS", "2S 3S 4S", "8S 9S JS"], 35, { next: "QD" });
    play(t, "p1", "5D");
    const v = viewOf(t);
    expect(v).toMatchObject({ count: 40, room: 59, change: 5, top: "5D", turn: "p2", next: "p3", direction: 1 });
    expect(v.near).toBeCloseTo(40 / 99, 2);
    expect(v.plays.at(-1)).toEqual({ who: "p1", card: "5D", as: null, total: 40 });
    expect(lines(t).at(-1)).toBe("{p1} plays a five: 40.");
    expect(mineOf(t, "p1")).toMatchObject({ hand: ["7H", "QD", "KS"], fresh: "QD", legal: null, only: null });
    expect(viewOf(t, "p2").prompt).toBe("Your turn. Play a card.");
    expect(viewOf(t, "p3").prompt).toBe("It is {p2}'s turn. You are next.");
  });

  it("lets an ace be one or eleven", () => {
    const hands = ["AH 5D KS", "2S 3S 4S", "8S 9S JS"];
    const t = spot(hands, 35);
    expect(refusal(t, "p1", { type: "play", card: "AH" })).toBe("Say whether your ace counts 1 or 11.");
    expect(refusal(t, "p1", { type: "play", card: "AH", as: 5 })).not.toBe("it was allowed");
    play(t, "p1", "AH", 11);
    expect(viewOf(t).count).toBe(46);
    expect(lines(t).at(-1)).toBe("{p1} plays an ace as eleven: 46.");
    const low = spot(hands, 35);
    play(low, "p1", "AH", 1);
    expect(lines(low).at(-1)).toBe("{p1} plays an ace as one: 36.");
    // Only one of the two fits, so there is nothing to say.
    const high = spot(hands, 95);
    expect(refusal(high, "p1", { type: "play", card: "AH", as: 11 })).toBe("Eleven would make 106. Play it as one.");
    play(high, "p1", "AH");
    expect(viewOf(high)).toMatchObject({ count: 96, plays: [{}, { as: 1 }] });
  });

  it("does nothing for a nine, takes ten off for a ten, and jumps to 99 for a king", () => {
    const t = spot(["9H TD KS", "9S TS KD", "9D TC KH"], 35, { next: "2H 2D 2C" });
    play(t, "p1", "9H");
    expect(viewOf(t)).toMatchObject({ count: 35, change: 0, turn: "p2" });
    expect(lines(t).at(-1)).toBe("{p1} plays a nine. Still 35.");
    play(t, "p2", "TS");
    expect(viewOf(t)).toMatchObject({ count: 25, change: -10 });
    expect(lines(t).at(-1)).toBe("{p2} plays a ten and takes it down to 25.");
    play(t, "p3", "KH");
    expect(viewOf(t)).toMatchObject({ count: 99, change: 74, room: 0, near: 1 });
    expect(lines(t).at(-1)).toBe("{p3} plays a king: 99!");
    expect(viewOf(t, "p1").prompt).toBe("It is on 99. Your turn.");
  });

  it("doesn't say that something changed if nothing did", () => {
    const t = spot(["KH TD 7S", "KS 3S 6S", "TS 9S 4S"], 99, { next: "2H 2D" });
    expect(mineOf(t, "p1").cards.map((c) => c.does)).toEqual(["Still 99", "Down to 89", "Doesn't fit"]);
    play(t, "p1", "KH");
    expect(stateOf(t).news.at(-1)).toMatchObject({ text: "{p1} plays a king. Still 99.", sound: "card" });
    const low = spot(["TD 7S 5S", "KS 3S 6S", "TS 9S 4S"], 0);
    expect(mineOf(low, "p1").cards[0].does).toBe("Still 0");
    play(low, "p1", "TD");
    expect(lines(low).at(-1)).toBe("{p1} plays a ten. Still 0.");
    // On seven it takes off what there is.
    const seven = spot(["TD 7S 5S", "KS 3S 6S", "TS 9S 4S"], 7);
    play(seven, "p1", "TD");
    expect(viewOf(seven)).toMatchObject({ count: 0, change: -7 });
  });

  it("goes back past whoever is out, and hands the trouble back with a four", () => {
    const t = spot(["7H 5D KS", "", "4S 3S 6S", "KD 9S JS"], 99, { options: { end: "last" }, change: { end: "last", lives: lives(2, 0, 1, 2), turn: "p3" } });
    play(t, "p3", "4S");
    // p2 is out, so p1 has to face the 99 again.
    expect(viewOf(t)).toMatchObject({ direction: -1, turn: "p1", next: "p4" });
    play(t, "p1", "KS");
    play(t, "p4", "9S");
    expect(viewOf(t)).toMatchObject({ phase: "stuck", stuck: "p3" });
  });

  it("turns the direction round with a four", () => {
    const t = spot(["4H 5D KS", "2S 3S 6S", "8S 9S 4S", "2D 3D 6D"], 35);
    play(t, "p1", "4H");
    expect(viewOf(t)).toMatchObject({ count: 35, change: 0, direction: -1, turn: "p4", next: "p3" });
    expect(lines(t).at(-1)).toBe("{p1} plays a four and turns it round. Still 35.");
    play(t, "p4", "2D");
    play(t, "p3", "4S");
    expect(viewOf(t)).toMatchObject({ direction: 1, turn: "p4", next: "p1" });
  });

  it("means another turn with two at the table", () => {
    const t = spot(["4H 5D KS", "2S 3S 6S"], 35, { next: "7D" });
    expect(viewOf(t).duel).toBe(true);
    expect(mineOf(t, "p1").cards[0].does).toBe("Still 35, and you go again");
    play(t, "p1", "4H");
    expect(viewOf(t)).toMatchObject({ count: 35, direction: 1, turn: "p1", next: "p2" });
    expect(lines(t).at(-1)).toBe("{p1} plays a four and goes again. Still 35.");
    play(t, "p1", "7D");
    expect(viewOf(t).turn).toBe("p2");
  });

  it("means the same once only two are left of more", () => {
    const t = spot(["4H 5D KS", "", "2S 3S 6S"], 35, { options: { end: "last" }, change: { end: "last", lives: lives(2, 0, 1) } });
    play(t, "p1", "4H");
    expect(viewOf(t)).toMatchObject({ turn: "p1", next: "p3", duel: true });
  });

  it("tells everybody what each of their cards would do", () => {
    const t = spot(["AH QD TS", "2S 9S 4S", "8S 7S JS"], 88);
    expect(mineOf(t, "p1").cards).toEqual([
      { card: "AH", ways: [{ as: 1, total: 89 }, { as: 11, total: 99 }], does: "Makes 89 or 99", why: null, saver: false },
      { card: "QD", ways: [{ as: null, total: 98 }], does: "Makes 98", why: null, saver: false },
      { card: "TS", ways: [{ as: null, total: 78 }], does: "Down to 78", why: null, saver: true },
    ]);
    expect(mineOf(t, "p2").cards.map((c) => c.does)).toEqual(["Makes 90", "Still 88", "Still 88, and turns it round"]);
    play(t, "p1", "QD");
    expect(mineOf(t, "p2")).toMatchObject({ legal: ["9S", "4S"], only: null, cards: [{ does: "Doesn't fit", why: "That would make 100, and 99 is the most." }, {}, {}] });
    expect(refusal(t, "p2", { type: "play", card: "2S" })).toBe("That would make 100, and 99 is the most.");
    expect(refusal(t, "p2", { type: "play", card: "7S" })).toMatch(/don't have that card/);
    expect(refusal(t, "p3", { type: "play", card: "7S" })).toBe("It isn't your turn yet.");
  });

  it("doesn't play the only card that fits, but says which it is", () => {
    const t = spot(["9H QD JS", "2S 9S 4S"], 95);
    expect(rules.waiting(stateOf(t))).toEqual(["p1"]);
    expect(mineOf(t, "p1").only).toBe("9H");
    expect(viewOf(t, "p1").prompt).toBe("Only your nine fits.");
    // The table isn't told that the other two are no good.
    expect(viewOf(t, "p2").prompt).toBe("It is {p1}'s turn. You are next.");
  });

  it("shuffles the cards that were played when the stock runs out", () => {
    const t = spot(["5H QD JS", "2S 9S 4S"], 40, { change: { stock: [], pile: cards("2H 3H 4H 6H") } });
    play(t, "p1", "5H");
    const s = stateOf(t);
    expect(s.pile).toEqual(["5H"]);
    expect([...s.stock, s.fresh.p1].sort()).toEqual(cards("2H 3H 4H 6H"));
  });
});

describe("nothing that fits", () => {
  const STUCK = ["KH 5D 6S", "2S QS JS", "8S 9S 4S"];

  it("costs a life, and everybody sees the three cards", () => {
    const t = spot(STUCK, 40, { next: "2D" });
    play(t, "p1", "KH");
    // The king is looked at first.
    expect(viewOf(t)).toMatchObject({ phase: "stuck", stuck: "p2", turn: null, next: null, bust: null, players: { p2: { lives: 3 } } });
    expect(rules.waiting(stateOf(t))).toEqual([]);
    expect(lines(t).at(-1)).toBe("{p1} plays a king: 99!");
    expect(viewOf(t, "p2").prompt).toBe("None of your cards fits on 99.");
    expect(viewOf(t, "p1").prompt).toBe("{p2} has to play on 99.");
    expect(refusal(t, "p2", { type: "play", card: "2S" })).toBe("Wait for the next hand.");
    t.pass();
    const v = viewOf(t);
    expect(v).toMatchObject({ phase: "bust", stuck: "p2", final: false, bust: { who: "p2", count: 99, hand: cards("2S QS JS"), by: "p1", lives: 2 } });
    expect(v.players).toMatchObject({ p1: { lives: 3, felled: 1, place: 1 }, p2: { lives: 2, felled: 0, place: 3 }, p3: { place: 2 } });
    expect(lines(t).at(-1)).toBe("{p2} can't play on 99 and loses a life.");
    expect(viewOf(t, "p2").prompt).toBe("You lose a life. 2 lives left.");
    expect(t.table.clock!.total).toBe(4000);
    t.pass();
    // The deal moves on, and so does the first turn. The count starts again.
    expect(viewOf(t)).toMatchObject({ phase: "deal", handNo: 2, count: 0, direction: 1, dealer: "p1", bust: null, plays: [] });
    t.pass();
    expect(viewOf(t).turn).toBe("p2");
  });

  it("can be somebody's own doing with two at the table", () => {
    const t = spot(["4H 5D 6S", "2S 9S TS"], 99, { next: "7D" });
    play(t, "p1", "4H");
    expect(viewOf(t)).toMatchObject({ phase: "stuck", stuck: "p1" });
    t.pass();
    expect(viewOf(t)).toMatchObject({ bust: { who: "p1", by: "p1" }, players: { p1: { lives: 2, felled: 0 }, p2: { felled: 0 } } });
  });

  it("says how many lives are left", () => {
    const end = (left: number, options: Options = {}) => {
      const t = spot(STUCK, 40, { options, next: "2D", change: { lives: lives(3, left, 3), ...(options.end ? { end: options.end as State["end"] } : {}) } });
      play(t, "p1", "KH");
      t.pass();
      return [lines(t).at(-1), viewOf(t, "p2").prompt];
    };
    expect(end(2)).toEqual(["{p2} can't play on 99 and is down to one life.", "You lose a life. One life left."]);
    expect(end(1)).toEqual(["{p2} can't play on 99 and loses the last life.", "That was your last life."]);
    expect(end(1, { end: "last" })[0]).toBe("{p2} can't play on 99 and loses the last life. {p2} is out.");
  });
});

describe("the end of the match", () => {
  const LAST = ["KH 5D 6S", "2S QS JS", "8S 9S 4S"];

  it("comes with the first last life, after everybody has seen it", () => {
    const t = spot(LAST, 40, { next: "2D", change: { lives: lives(2, 1, 3) } });
    play(t, "p1", "KH");
    t.pass();
    expect(viewOf(t)).toMatchObject({ phase: "bust", final: true });
    expect(t.over).toBe(false);
    // Eight seconds, twice as long without a TV, and a button to carry on.
    expect(t.table.clock).toMatchObject({ total: 16_000, reading: true });
    t.pass();
    expect(t.table.results).toEqual({
      places: [
        { id: "p3", place: 1, score: 3 },
        { id: "p1", place: 2, score: 2 },
        { id: "p2", place: 3, score: 0 },
      ],
      headline: "Cy wins with 3 lives left",
    });
    expect(viewOf(t).bust).not.toBeNull();
  });

  it("with equal lives goes to whoever left more people stuck", () => {
    const t = spot(LAST, 40, { next: "2D", change: { lives: lives(1, 1, 1) } });
    play(t, "p1", "KH");
    t.pass();
    t.pass();
    expect(t.table.results).toMatchObject({
      headline: "Ana wins with one life left, ahead of Cy for leaving more people stuck",
      places: [{ id: "p1", place: 1 }, { id: "p3", place: 2 }, { id: "p2", place: 3 }],
    });
  });

  it("is shared when that is equal too", () => {
    const t = spot(LAST, 40, { next: "2D", change: { lives: lives(1, 1, 1), felled: { p1: 0, p2: 0, p3: 1 } } });
    play(t, "p1", "KH");
    t.pass();
    t.pass();
    expect(t.table.results).toMatchObject({ headline: "Ana and Cy share the win with one life each", places: [{ id: "p1", place: 1 }, { id: "p3", place: 1 }, { id: "p2", place: 3 }] });
  });

  it("with one left standing: whoever is out watches the rest", () => {
    const t = spot(LAST, 40, { next: "2D", options: { end: "last" }, change: { end: "last", lives: lives(2, 1, 3), dealer: "p1" } });
    play(t, "p1", "KH");
    t.pass();
    expect(viewOf(t)).toMatchObject({ final: false, players: { p2: { out: true, cards: 3 } } });
    t.pass();
    // p2 would have dealt next.
    expect(viewOf(t)).toMatchObject({ phase: "deal", dealer: "p3", players: { p2: { cards: 0, out: true } } });
    expect(viewOf(t, "p2").mine).toBeUndefined();
    expect(allCards(stateOf(t)).sort().join(" ")).toBe(wholePack);
    t.pass();
    expect(viewOf(t)).toMatchObject({ turn: "p1", next: "p3", duel: true });
    expect(refusal(t, "p2", { type: "play", card: "2S" })).toMatch(/no lives left/);
  });

  it("with one left standing: places follow how long people lasted", () => {
    const t = spot(["KH 5D 6S", "2S QS JS", "", ""], 40, {
      next: "2D",
      options: { end: "last" },
      change: { end: "last", handNo: 9, lives: lives(1, 1, 0, 0), outIn: { p3: 5, p4: 7 } },
    });
    play(t, "p1", "KH");
    t.pass();
    expect(lines(t).at(-1)).toBe("{p2} can't play on 99 and loses the last life. Only {p1} is left.");
    t.pass();
    expect(t.table.results!.headline).toBe("Ana is the last one left");
    expect(t.table.results!.places.map((p) => [p.id, p.place])).toEqual([["p1", 1], ["p2", 2], ["p4", 3], ["p3", 4]]);
  });
});

describe("the clock", () => {
  it("only runs if the host wants one, and then plays a card for whoever is late", () => {
    const t = table(3, { clock: 25 });
    t.pass();
    expect(t.table.clock!.total).toBe(25_000);
    t.pass();
    expect(viewOf(t)).toMatchObject({ turn: "p3", plays: [{ who: "p2" }] });
    expect(lines(t)).toContain("The table plays for {p2}.");
  });

  it("gives every moment a label of its own", () => {
    const t = table(4, { end: "last" }, 9).play();
    expect(new Set(t.steps).size).toBe(t.steps.length);
  });
});

describe("the computer", () => {
  const ask = (t: TestTable, me: PlayerId, rng: Rng = seededRng(1)) => rules.bot(viewOf(t, me), me, rng, t.info()) as Move | null;
  /** It plays the hand on in its head, so it can be of two minds. How often it plays this card, of 20 times. */
  const often = (t: TestTable, card: Card, as?: 1 | 11) =>
    Array.from({ length: 20 }, (_, i) => ask(t, "p1", seededRng(i + 1))!).filter((m) => m.card === card && (!as || m.as === as)).length;

  it("keeps what will save it later", () => {
    const early = spot(["6H 5D 9S", "2S 3S 4S", "8S 9D JS"], 30);
    expect(often(early, "9S")).toBeLessThan(2);
    expect(often(spot(["4H TD 7S", "2S 3S 4S", "8S 9S JS"], 80), "7S")).toBeGreaterThan(16);
  });

  it("lands on 99 if it can", () => {
    expect(often(spot(["9H 5D 8S", "2S 3S 4S", "7H 9S JS"], 94), "5D")).toBeGreaterThan(16);
    expect(often(spot(["AH TD 9S", "2S 3S 4S", "8S 9H JS"], 88), "AH", 11)).toBeGreaterThan(16);
  });

  it("hardly ever throws a king on an empty table", () => {
    expect(often(spot(["KH 5D 8S", "2S 3S 4S", "7H 9S JS"], 5), "KH")).toBeLessThan(6);
  });

  it("plays what fits, whatever it holds", () => {
    expect(ask(spot(["TH QD JS", "2S 3S 4S"], 99), "p1")).toEqual({ type: "play", card: "TH" });
    expect(ask(spot(["4H QD JS", "2S 3S 5S"], 99), "p1")).toEqual({ type: "play", card: "4H" });
    expect(ask(spot(["AH QD JS", "2S 3S 5S"], 98), "p1")).toEqual({ type: "play", card: "AH", as: 1 });
  });

  it("has nothing to say when it isn't its turn", () => {
    expect(ask(spot(["TH QD JS", "2S 3S 4S"], 99), "p2")).toBeNull();
  });

  it("beats somebody who keeps the four, nine, ten and king and otherwise plays the highest card", () => {
    /** One simple rule, and most people find it after two hands. */
    const simple = (v: View): Move => {
      const moves = movesFor(v);
      const others = moves.filter((m) => !isSaver(m.card));
      const total = (m: Move) => waysFor(m.card, v.count).find((w) => w.as === (m.as ?? null))!.total;
      if (others.length) return others.reduce((a, b) => (total(b) > total(a) ? b : a));
      return moves.reduce((a, b) => ("94TK".indexOf(b.card[0]) < "94TK".indexOf(a.card[0]) ? b : a));
    };
    let won = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const t = table(2, {}, seed, seed);
      const me = seed % 4 < 2 ? "p1" : "p2";
      while (!t.over) {
        const [id] = rules.waiting(stateOf(t));
        if (!id) t.pass();
        else t.move(id, id === me ? ask(t, id, t.rng) : simple(viewOf(t, id)));
      }
      if (t.table.results!.places[0].id === me) won++;
    }
    expect(won / 200).toBeGreaterThan(0.55);
  });

  it("loses far fewer hands than people who press just anything", () => {
    let lost = 0;
    let hands = 0;
    for (let seed = 1; seed <= 150; seed++) {
      const t = table(4, {}, seed, seed);
      while (!t.over) {
        const [id] = rules.waiting(stateOf(t));
        if (!id) t.pass();
        else t.move(id, id === "p1" ? ask(t, id, t.rng) : pickOne(movesFor(viewOf(t, id)), t.rng));
        const v = viewOf(t);
        if (v.phase !== "bust" || !t.table.clock || t.table.stepAt !== t.now) continue;
        hands++;
        if (v.bust!.who === "p1") lost++;
      }
    }
    expect(hands).toBeGreaterThan(600);
    // One in four would be its fair share, and a good deal of this game is luck.
    expect(lost / hands).toBeLessThan(0.2);
  });
});

/** Everything a phone offers its owner right now. */
function movesFor(view: View): Move[] {
  if (!view.mine?.legal) return [];
  return view.mine.cards.flatMap((c) => c.ways.map((w) => ({ type: "play", card: c.card, ...(w.as ? { as: w.as } : {}) }) as const));
}

/* ------------------------------------------------------------------ */

describe("whole games", () => {
  /** Plays a game to the end, calling `look` after every single move. With `wild` people press just anything. */
  function run(t: TestTable, look: (t: TestTable) => void, wild = false): TestTable {
    look(t);
    for (let i = 0; i < 6000 && !t.over; i++) {
      const id = rules.waiting(stateOf(t))[0];
      if (id) t.move(id, wild ? pickOne(movesFor(viewOf(t, id)), t.rng) : rules.bot(viewOf(t, id), id, t.rng, t.info()));
      else if (!t.pass()) throw new Error(`stuck at ${t.step}`);
      look(t);
    }
    expect(t.over).toBe(true);
    return t;
  }

  /** The count once more, from nothing but the cards. */
  const recount = (s: State): number =>
    s.plays.reduce((n, p) => {
      const r = p.card[0];
      if (r === "K") return 99;
      if (r === "T") return Math.max(0, n - 10);
      return n + (r === "A" ? p.as! : "49".includes(r) ? 0 : "JQ".includes(r) ? 10 : Number(r));
    }, 0);

  /** Some 4,000 hands. */
  it("never lose or double a card or a life, and never go over 99", () => {
    let longest = 0;
    for (let seed = 1; seed <= 500; seed++) {
      const people = 2 + (seed % 7);
      const end = seed % 5 ? "first" : "last";
      const t = run(
        table(people, { end }, seed, seed),
        (now) => {
          const s = stateOf(now);
          if (allCards(s).sort().join(" ") !== wholePack) throw new Error(`the pack is wrong at ${now.step}`);
          if (s.count !== recount(s) || s.count > 99 || s.count < 0) throw new Error(`the count is ${s.count} at ${now.step}`);
          for (const id of s.order) if (s.hands[id].length !== 3 && !(s.hands[id].length === 0 && s.lives[id] === 0)) throw new Error(`${id} has ${s.hands[id].length} cards at ${now.step}`);
          const lost = Object.values(s.lives).reduce((sum, n) => sum + LIVES - n, 0);
          if (lost !== s.handNo - (s.phase === "bust" || s.phase === "over" ? 0 : 1)) throw new Error(`${lost} lives are gone at ${now.step}`);
          if (s.phase === "bust" && s.bust!.hand.some((c) => fits(c, s.count))) throw new Error(`they could have played at ${now.step}`);
          longest = Math.max(longest, s.plays.length);
        },
        // The computer thinks for a while about every card, so most of these are played by people who don't.
        seed % 4 !== 0,
      );
      const left = stateOf(t).order.filter((id) => stateOf(t).lives[id] > 0).length;
      expect(left).toBe(end === "last" ? 1 : people - 1);
    }
    // A hand comes to an end by itself.
    expect(longest).toBeLessThan(80);
  });

  it("allow exactly what the phones offer, to everybody and at any time", () => {
    const every: Move[] = pack().flatMap((card): Move[] => (card[0] === "A" ? [{ type: "play", card, as: 1 }, { type: "play", card, as: 11 }] : [{ type: "play", card }]));
    const key = (moves: Move[]) => moves.map((m) => JSON.stringify(m)).sort();
    for (let seed = 1; seed <= 6; seed++) {
      let n = 0;
      run(table(2 + (seed % 4), { end: seed % 2 ? "first" : "last" }, seed), (t) => {
        if (n++ % 3 || t.over) return;
        for (const id of stateOf(t).order) {
          const offered = key(movesFor(viewOf(t, id)));
          const allowed = every.filter((move) => {
            const saved = t.table;
            const { ok } = t.move(id, move, { quiet: true });
            t.table = saved;
            return ok;
          });
          expect(key(allowed)).toEqual(offered);
        }
      });
    }
  });

  it("look exactly the same to everybody if the cards they can't see are dealt differently", () => {
    let looked = 0;
    for (let seed = 1; seed <= 30; seed++) {
      let n = 0;
      run(table(2 + (seed % 7), { end: seed % 3 ? "first" : "last" }, seed), (t) => {
        const s = stateOf(t);
        // Whether somebody can play at all is no secret once it is their turn, and afterwards all three cards are open.
        if (n++ % 3 || s.phase !== "play") return;
        for (const me of [null, ...s.order]) {
          const other = dealUnseenAgain(s, me, n);
          if (!other) continue;
          const seen = JSON.stringify([viewOf(t, me), t.step, rules.waiting(s)]);
          const saved = t.table.state;
          t.table.state = other;
          expect(JSON.stringify([viewOf(t, me), t.step, rules.waiting(other)])).toBe(seen);
          t.table.state = saved;
          looked++;
        }
      });
    }
    expect(looked).toBeGreaterThan(1000);
  });

  /** Shuffles all the cards `me` can't see among the places where they could be. Null if whoever's turn it is couldn't play then. */
  function dealUnseenAgain(s: State, me: PlayerId | null, seed: number): State | null {
    const next = structuredClone(s);
    const others = s.order.filter((id) => id !== me);
    const pool = shuffle([...others.flatMap((id) => s.hands[id]), ...s.stock], seededRng(seed));
    for (const id of others) {
      next.hands[id] = s.hands[id].map(() => pool.pop()!);
      if (s.fresh[id]) next.fresh[id] = next.hands[id][0];
    }
    next.stock = pool;
    return next.hands[s.turn].some((c) => fits(c, s.count)) ? next : null;
  }
});
