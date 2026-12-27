/** Cuckoo: the rules one by one, and then thousands of hands in which every card is counted. */

import { describe, expect, it, vi } from "vitest";
import { pack, type Card } from "@/cards/cards";
import { risks } from "@/games/cuckoo/bot";
import { aCard, livesFor, standings, valueOf } from "@/games/cuckoo/engine";
import meta from "@/games/cuckoo/meta";
import rules, { type Move, type State, type View } from "@/games/cuckoo/rules";
import type { Options, PlayerId } from "@/hub/contract";
import { TestTable } from "../hub/harness";

vi.setConfig({ testTimeout: 60_000 });

const KEEP: Move = { type: "keep" };
const SWAP: Move = { type: "swap" };

/** People only, on phones alone. p1 deals the first hand, so p2 begins. */
const table = (people = 4, options: Options = {}, seed = 1) => new TestTable(meta, rules, { people, bots: 0, options, seed, pocket: true });
const stateOf = (t: TestTable) => t.table.state as State;
const viewOf = (t: TestTable, me: PlayerId | null = null) => t.view(me).view as View;
const mineOf = (t: TestTable, me: PlayerId) => viewOf(t, me).mine!;
const lastLine = (t: TestTable) => stateOf(t).news.at(-1)!.text;
const waitingFor = (t: TestTable) => rules.waiting(stateOf(t));
const lives = (t: TestTable) => stateOf(t).order.map((id) => stateOf(t).lives[id]);

/** Puts these cards into the hands of whoever is still in, in seat order, and `top` on the pack. Then the first one is asked. */
function deal(t: TestTable, cards: Card[], top: Card[] = []): void {
  const s = stateOf(t);
  expect(s.phase).toBe("deal");
  const ids = s.order.filter((id) => s.cards[id] !== undefined);
  expect(cards).toHaveLength(ids.length);
  ids.forEach((id, i) => {
    s.cards[id] = cards[i];
    s.held[id] = [cards[i]];
  });
  s.stock = [...pack().filter((card) => !cards.includes(card) && !top.includes(card)), ...[...top].reverse()];
  t.pass();
  expect(stateOf(t).phase).toBe("turn");
}

/** Lets the picture on the table go by. */
function on(t: TestTable): void {
  expect(waitingFor(t)).toEqual([]);
  t.pass();
}

/** Everybody who is asked says this, one after the other, until the cards are up. */
function turns(t: TestTable, moves: Partial<Record<PlayerId, Move>> = {}): void {
  while (stateOf(t).phase !== "show") {
    const id = waitingFor(t)[0];
    if (id) t.move(id, moves[id] ?? KEEP);
    else t.pass();
  }
}

/** One whole hand, and on to the next one. */
function hand(t: TestTable, cards: Card[], moves: Partial<Record<PlayerId, Move>> = {}, top: Card[] = []): void {
  deal(t, cards, top);
  turns(t, moves);
  on(t);
}

function refusal(t: TestTable, me: PlayerId, move: unknown): string {
  const before = JSON.stringify(t.table.state);
  const res = t.move(me, move, { quiet: true });
  expect(res.ok).toBe(false);
  expect(JSON.stringify(t.table.state)).toBe(before);
  return res.ok ? "" : res.message;
}

const anyMove = (v: View, rng: () => number): Move => (v.mine!.canSwap && rng() < 0.5 ? SWAP : KEEP);

/* ------------------------------------------------------------------ */

describe("the cards", () => {
  it("run from the ace to the king", () => {
    expect(["AS", "2H", "TD", "JC", "QS", "KH"].map(valueOf)).toEqual([1, 2, 10, 11, 12, 13]);
    expect(["AS", "8H", "3D", "KC"].map(aCard)).toEqual(["an ace", "an eight", "a three", "a king"]);
  });

  it("give small tables more lives, but nobody fewer than three", () => {
    expect([2, 3, 4, 5, 6, 7, 8].map(livesFor)).toEqual([7, 6, 5, 4, 3, 3, 3]);
  });
});

describe("a hand", () => {
  it("begins with one card each, and the person after the dealer", () => {
    const t = table(4);
    expect(viewOf(t)).toMatchObject({ phase: "deal", handNo: 1, end: "first", maxLives: 5, dealer: "p1", turn: null, next: null, turns: ["p2", "p3", "p4", "p1"], prompt: "{p1} is dealing.", summary: null, spare: null, laidAway: false });
    expect(viewOf(t, "p3").prompt).toBe("Have a look at your card.");
    expect(waitingFor(t)).toEqual([]);
    expect(lastLine(t)).toBe("{p1} deals one card each. {p2} starts.");
    expect(refusal(t, "p2", KEEP)).toBe("The cards are still going round. One moment.");
    deal(t, ["5S", "9H", "3D", "JC"]);
    expect(waitingFor(t)).toEqual(["p2"]);
    expect(viewOf(t)).toMatchObject({ phase: "turn", turn: "p2", next: "p3", forced: false, prompt: "{p2} keeps or swaps." });
    expect(viewOf(t, "p2").prompt).toBe("Keep your card, or swap with {p3}?");
    expect(viewOf(t, "p3").prompt).toBe("{p2} may want your card.");
    expect(t.table.clock).toBeNull();
    expect(mineOf(t, "p2")).toEqual({ card: "9H", name: "nine", value: 9, text: "That is a good one.", canKeep: true, canSwap: true, whyNoSwap: null, neighbour: "p3", knows: [], safe: false, swapped: null });
    expect(mineOf(t, "p1")).toMatchObject({ neighbour: null, canKeep: false, canSwap: false, whyNoSwap: "It isn't your turn yet." });
  });

  it("goes straight on after somebody keeps", () => {
    const t = table(4);
    deal(t, ["5S", "9H", "3D", "JC"]);
    t.move("p2", KEEP);
    expect(waitingFor(t)).toEqual(["p3"]);
    expect(viewOf(t)).toMatchObject({ turn: "p3", last: { kind: "keep", who: "p2", with: null, card: null }, players: { p2: { did: "keep", card: null } } });
    expect(lastLine(t)).toBe("{p2} keeps.");
    expect(refusal(t, "p2", KEEP)).toBe("You have had your turn.");
    expect(refusal(t, "p4", SWAP)).toBe("It isn't your turn yet.");
  });

  it("swaps with the next player, who can't say no", () => {
    const t = table(4);
    deal(t, ["5S", "3D", "9H", "JC"]);
    t.move("p2", SWAP);
    expect(stateOf(t).cards).toMatchObject({ p1: "5S", p2: "9H", p3: "3D", p4: "JC" });
    expect(viewOf(t)).toMatchObject({ phase: "look", turn: null, last: { kind: "swap", who: "p2", with: "p3", card: null }, prompt: "{p2} and {p3} have swapped." });
    expect(lastLine(t)).toBe("{p2} swaps with {p3}.");
    expect(viewOf(t, "p2").prompt).toBe("You swapped with {p3}.");
    expect(viewOf(t, "p3").prompt).toBe("{p2} has taken your card. This is what you got.");
    expect(mineOf(t, "p2").swapped).toEqual({ with: "p3", gave: "3D", got: "9H", better: true, mine: true });
    expect(mineOf(t, "p3").swapped).toEqual({ with: "p2", gave: "9H", got: "3D", better: false, mine: false });
    expect(mineOf(t, "p4").swapped).toBeNull();
    on(t);
    // The one who got the bad card decides next, and may hand it on.
    expect(waitingFor(t)).toEqual(["p3"]);
    expect(mineOf(t, "p2").swapped).toBeNull();
    t.move("p3", SWAP);
    expect(stateOf(t).cards).toMatchObject({ p3: "JC", p4: "3D" });
  });

  it("tells both what the other one has, for as long as they have it", () => {
    const t = table(4);
    deal(t, ["5S", "3D", "9H", "JC"], ["7C"]);
    t.move("p2", SWAP);
    expect(mineOf(t, "p2").knows).toEqual([{ card: "3D", who: "p3", text: "{p3} has your old three now." }]);
    expect(mineOf(t, "p3").knows).toEqual([{ card: "9H", who: "p2", text: "{p2} has your old nine now." }]);
    on(t);
    t.move("p3", SWAP);
    // Everybody sees the three move on, but only two of them know that it is one.
    expect(mineOf(t, "p2").knows).toEqual([{ card: "3D", who: "p4", text: "{p4} has your old three now." }]);
    expect(mineOf(t, "p3").knows.map((k) => [k.card, k.who])).toEqual([["3D", "p4"], ["9H", "p2"]]);
    on(t);
    t.move("p4", SWAP);
    on(t);
    expect(mineOf(t, "p1")).toMatchObject({ card: "3D", canSwap: true, neighbour: null });
    t.move("p1", SWAP);
    expect(mineOf(t, "p1")).toMatchObject({ card: "7C", swapped: { with: null, gave: "3D", got: "7C", better: true, mine: true } });
    expect(mineOf(t, "p2").knows).toEqual([{ card: "3D", who: null, text: "Your old three has been laid away." }]);
    expect(viewOf(t, "p4").laidAway).toBe(true);
  });

  it("says when a swap changed nothing", () => {
    const t = table(3);
    deal(t, ["5S", "8D", "8H"]);
    t.move("p2", SWAP);
    expect(mineOf(t, "p2").swapped).toMatchObject({ gave: "8D", got: "8H", better: null });
  });

  it("knows when somebody can't lose any more", () => {
    const t = table(4);
    deal(t, ["5S", "3D", "4H", "JC"]);
    t.move("p2", SWAP);
    // The three can still move on, and come back as something better.
    expect(mineOf(t, "p2").safe).toBe(false);
    on(t);
    expect(mineOf(t, "p3").safe).toBe(false);
    t.move("p3", KEEP);
    expect(mineOf(t, "p2")).toMatchObject({ card: "4H", safe: true, text: "You are safe: {p3} has less." });
    expect(mineOf(t, "p3").safe).toBe(false);
    expect(mineOf(t, "p4").safe).toBe(false);
  });

  it("ends with the dealer", () => {
    const t = table(3);
    deal(t, ["9S", "5D", "8H"]);
    t.move("p2", KEEP);
    t.move("p3", KEEP);
    expect(viewOf(t, "p1").prompt).toBe("Keep your card, or take one from the pack?");
    expect(viewOf(t)).toMatchObject({ turn: "p1", next: null });
    t.move("p1", KEEP);
    expect(viewOf(t)).toMatchObject({ phase: "look", prompt: "Everybody has decided. Cards up!" });
    expect(Object.values(viewOf(t).players).map((p) => p.card)).toEqual([null, null, null]);
    on(t);
    expect(viewOf(t).phase).toBe("show");
  });
});

describe("a king", () => {
  it("stays where it is, and lies open from then on", () => {
    const t = table(4);
    deal(t, ["5S", "3D", "KH", "JC"]);
    t.move("p2", SWAP);
    expect(stateOf(t).cards).toMatchObject({ p2: "3D", p3: "KH" });
    expect(lastLine(t)).toBe("Cuckoo! {p3} has a king, so {p2} gets nothing.");
    expect(viewOf(t)).toMatchObject({ phase: "look", last: { kind: "cuckoo", who: "p2", with: "p3", card: "KH" }, prompt: "{p3} has a king.", players: { p2: { did: "cuckoo", card: null }, p3: { card: "KH", did: null } } });
    expect(viewOf(t, "p2").prompt).toBe("{p3} has a king. You keep what you have.");
    expect(viewOf(t, "p3").prompt).toBe("Cuckoo! Your king stays where it is.");
    // Nothing went round, so nobody knows any more about the three.
    expect(mineOf(t, "p3").knows).toEqual([]);
    on(t);
    // There is nothing to think about any more, so nobody is asked.
    expect(viewOf(t)).toMatchObject({ phase: "turn", turn: "p3", forced: true, prompt: "{p3} keeps the king." });
    expect(viewOf(t, "p3")).toMatchObject({ prompt: "Everybody has seen your king. You keep it.", mine: { canKeep: false, canSwap: false } });
    expect(waitingFor(t)).toEqual([]);
    expect(refusal(t, "p3", KEEP)).toBe("Everybody has seen your king, so you keep it.");
    on(t);
    expect(lastLine(t)).toBe("Everybody knows about the king, so {p3} keeps it.");
    expect(waitingFor(t)).toEqual(["p4"]);
    expect(viewOf(t, "p4").players.p3.card).toBe("KH");
  });

  it("that nobody has run into is its owner's secret, but can't be swapped away", () => {
    const t = table(4);
    deal(t, ["5S", "KH", "3D", "JC"]);
    expect(waitingFor(t)).toEqual(["p2"]);
    expect(viewOf(t, "p4").players.p2.card).toBeNull();
    expect(mineOf(t, "p2")).toMatchObject({ canKeep: true, canSwap: false, whyNoSwap: "You have a king. Nothing is better, so hold on to it.", text: "Nothing beats a king." });
    expect(refusal(t, "p2", SWAP)).toBe("You have a king. Nothing is better, so hold on to it.");
    t.move("p2", KEEP);
    expect(lastLine(t)).toBe("{p2} keeps.");
  });

  it("stops the one before the dealer, too", () => {
    const t = table(3);
    deal(t, ["KS", "8D", "2H"]);
    t.move("p2", KEEP);
    t.move("p3", SWAP);
    expect(lastLine(t)).toBe("Cuckoo! {p1} has a king, so {p3} gets nothing.");
    on(t);
    expect(viewOf(t)).toMatchObject({ turn: "p1", forced: true });
    on(t);
    on(t);
    expect(viewOf(t)).toMatchObject({ phase: "show", summary: { line: "{p3} has the lowest card, a two, and loses a life." } });
  });

  it("from the pack doesn't count", () => {
    const t = table(3);
    deal(t, ["3S", "8D", "9H"], ["KC"]);
    t.move("p2", KEEP);
    t.move("p3", KEEP);
    t.move("p1", SWAP);
    expect(lastLine(t)).toBe("{p1} turns up a king from the pack. That one doesn't count.");
    expect(viewOf(t)).toMatchObject({ phase: "look", spare: "KC", laidAway: false, last: { kind: "king", who: "p1", with: null, card: "KC" }, prompt: "{p1} has to keep the old card.", players: { p1: { did: "king", card: null } } });
    expect(viewOf(t, "p1").prompt).toBe("A king from the pack doesn't count. You keep your card.");
    expect(mineOf(t, "p1")).toMatchObject({ card: "3S", swapped: null });
    on(t);
    expect(viewOf(t).summary!.line).toBe("{p1} has the lowest card, a three, and loses a life.");
  });
});

describe("the end of a hand", () => {
  it("turns all cards over, and takes a life from the lowest", () => {
    const t = table(4);
    deal(t, ["5S", "3D", "9H", "JC"]);
    turns(t, { p2: SWAP });
    expect(viewOf(t)).toMatchObject({ phase: "show", turn: null, last: { kind: "show", who: null } });
    expect(viewOf(t).summary).toEqual({
      line: "{p3} has the lowest card, a three, and loses a life.",
      note: null,
      counts: true,
      nextDealer: "p2",
      rows: [
        { id: "p4", card: "JC", value: 11, lowest: false, lost: false, lives: 5, out: false, had: ["JC"], regret: null },
        { id: "p2", card: "9H", value: 9, lowest: false, lost: false, lives: 5, out: false, had: ["3D", "9H"], regret: null },
        { id: "p1", card: "5S", value: 5, lowest: false, lost: false, lives: 5, out: false, had: ["5S"], regret: null },
        { id: "p3", card: "3D", value: 3, lowest: true, lost: true, lives: 4, out: false, had: ["9H", "3D"], regret: null },
      ],
    });
    expect(viewOf(t, "p3").prompt).toBe("You have the lowest card. You lose a life.");
    expect(viewOf(t, "p2").prompt).toBe("You are safe with a nine.");
    expect(viewOf(t).players.p3).toMatchObject({ card: "3D", lives: 4, total: 3, place: 4 });
    expect(refusal(t, "p2", KEEP)).toBe("All cards are up. Wait for the next hand.");
    on(t);
    expect(viewOf(t)).toMatchObject({ phase: "deal", handNo: 2, dealer: "p2", turns: ["p3", "p4", "p1", "p2"], summary: null });
    expect(Object.values(viewOf(t).players).every((p) => p.card === null && p.did === null)).toBe(true);
    expect(lastLine(t)).toBe("{p2} deals one card each. {p3} starts.");
  });

  it("groans with whoever gave the better card away", () => {
    const t = table(3);
    deal(t, ["9S", "8D", "2H"]);
    turns(t, { p2: SWAP });
    expect(viewOf(t).summary).toMatchObject({ line: "{p2} gave away an eight and is left with a two. That costs a life.", rows: [{ id: "p1" }, { id: "p3", regret: null }, { id: "p2", regret: "8D" }] });
    on(t);
    // From the pack, too: p2 deals now.
    deal(t, ["9S", "7D", "TH"], ["4C"]);
    turns(t, { p2: SWAP });
    expect(viewOf(t).summary!.line).toBe("{p2} gave away a seven and is left with a four. That costs a life.");
  });

  it("costs everybody who shares the lowest card a life", () => {
    const t = table(4);
    deal(t, ["4S", "4D", "9H", "JC"]);
    turns(t);
    expect(lastLine(t)).toBe("{p1} and {p2} both have a four. A life each.");
    expect(viewOf(t, "p1").prompt).toBe("You share the lowest card. You lose a life.");
    expect(lives(t)).toEqual([4, 4, 5, 5]);
    on(t);
    deal(t, ["4S", "4D", "4H", "JC"]);
    turns(t);
    expect(lastLine(t)).toBe("{p1}, {p2} and {p3} all have a four. A life each.");
    on(t);
    // All of them together lose one each: nobody is any better off, but that is how it goes.
    deal(t, ["4S", "4D", "4H", "4C"]);
    turns(t);
    expect(lives(t)).toEqual([2, 2, 3, 4]);
  });

  it("warns when somebody is down to one life", () => {
    const t = table(3, {}, 2);
    stateOf(t).lives = { p1: 6, p2: 2, p3: 2 };
    deal(t, ["9S", "2D", "2H"]);
    turns(t);
    expect(viewOf(t).summary!.note).toBe("{p2} and {p3} are down to one life.");
    expect(lastLine(t)).toBe("{p2} and {p3} are down to one life.");
  });
});

describe("the end of the match", () => {
  /** A table where p2 has one life left. */
  const close = (people = 4, options: Options = {}) => {
    const t = table(people, options);
    stateOf(t).lives.p2 = 1;
    return t;
  };

  it("comes with the first last life", () => {
    const t = close();
    deal(t, ["9S", "2D", "7H", "JC"]);
    turns(t);
    expect(viewOf(t)).toMatchObject({ phase: "show", players: { p2: { lives: 0, out: true } }, summary: { note: "{p2} has no lives left, so that was the last hand.", nextDealer: null, rows: [{}, {}, {}, { id: "p2", lost: true, out: true }] } });
    expect(viewOf(t, "p2").prompt).toBe("You have the lowest card. That was your last life.");
    // Everybody gets to see it before the ceremony, for twice as long on phones alone.
    expect(t.over).toBe(false);
    expect(waitingFor(t)).toEqual([]);
    expect(t.table.clock).toMatchObject({ total: 14_000, reading: true });
    on(t);
    expect(t.over).toBe(true);
    // Equal lives: the better cards in the whole match, here one hand.
    expect(t.table.results).toEqual({
      places: [
        { id: "p4", place: 1, score: 5 },
        { id: "p1", place: 2, score: 5 },
        { id: "p3", place: 3, score: 5 },
        { id: "p2", place: 4, score: 0 },
      ],
      headline: "Dee wins with 5 lives and the better cards",
    });
    expect(viewOf(t)).toMatchObject({ phase: "over", summary: { rows: [{ id: "p4" }, {}, {}, {}] } });
  });

  it("goes to whoever has the most lives, whatever the cards", () => {
    const t = close(3);
    stateOf(t).lives.p1 = 3;
    hand(t, ["KS", "2D", "7H"]);
    expect(t.table.results).toMatchObject({ places: [{ id: "p3", score: 6 }, { id: "p1", score: 3 }, { id: "p2", score: 0 }], headline: "Cy wins with 6 lives left" });
  });

  it("is shared if the cards are equal, too", () => {
    const t = close(3);
    hand(t, ["9S", "2D", "9H"]);
    expect(t.table.results).toMatchObject({ places: [{ id: "p1", place: 1 }, { id: "p3", place: 1 }, { id: "p2", place: 3 }], headline: "Ana and Cy share the win with 6 lives each" });
  });

  it("can put several people out at once", () => {
    const t = close(4);
    stateOf(t).lives.p3 = 1;
    deal(t, ["9S", "2D", "2H", "JC"]);
    turns(t);
    expect(viewOf(t).summary!.note).toBe("{p2} and {p3} have no lives left, so that was the last hand.");
    on(t);
    expect(t.table.results!.places.map((p) => p.place)).toEqual([1, 2, 3, 3]);
  });

  it("doesn't come if it would leave nobody", () => {
    const t = table(3);
    stateOf(t).lives = { p1: 1, p2: 1, p3: 1 };
    deal(t, ["4S", "4D", "4H"]);
    turns(t);
    expect(viewOf(t)).toMatchObject({ phase: "show", summary: { counts: false, line: "Everybody has a four, and it would be the last life for all. This hand doesn't count.", note: null, nextDealer: "p2" } });
    expect(viewOf(t, "p1").prompt).toBe("Everybody has the same, so this hand doesn't count.");
    expect(lives(t)).toEqual([1, 1, 1]);
    expect(stateOf(t).totals).toEqual({ p1: 0, p2: 0, p3: 0 });
    on(t);
    expect(t.over).toBe(false);
    hand(t, ["4S", "5D", "6H"]);
    expect(t.table.results).toMatchObject({ places: [{ id: "p3" }, { id: "p2" }, { id: "p1", score: 0 }] });
  });

  it("only comes with the last player, if the table wants it that way", () => {
    const t = close(4, { end: "last" });
    expect(viewOf(t).end).toBe("last");
    deal(t, ["9S", "2D", "7H", "JC"]);
    turns(t);
    expect(viewOf(t).summary).toMatchObject({ note: "{p2} is out.", nextDealer: "p3" });
    on(t);
    // The next dealer would have been p2, who only watches from now on.
    expect(viewOf(t)).toMatchObject({ phase: "deal", dealer: "p3", turns: ["p4", "p1", "p3"], players: { p2: { in: false, out: true, card: null } } });
    expect(viewOf(t, "p2").mine).toBeUndefined();
    expect(viewOf(t, "p2").prompt).toBe("{p3} is dealing.");
    expect(refusal(t, "p2", SWAP)).toBe("You are out of lives. Watch how the others do.");
    // p1 sits next to p3 now.
    stateOf(t).lives = { p1: 1, p2: 0, p3: 2, p4: 1 };
    deal(t, ["2S", "9H", "JC"]);
    t.move("p4", KEEP);
    expect(viewOf(t)).toMatchObject({ turn: "p1", next: "p3" });
    expect(viewOf(t, "p2").prompt).toBe("{p1} keeps or swaps.");
    turns(t);
    on(t);
    expect(viewOf(t)).toMatchObject({ dealer: "p4", turns: ["p3", "p4"] });
    deal(t, ["9H", "2C"]);
    turns(t);
    expect(viewOf(t).summary).toMatchObject({ note: "{p4} is out. Only {p3} is left.", nextDealer: null });
    on(t);
    // Whoever lasted longer comes first.
    expect(t.table.results).toMatchObject({
      places: [{ id: "p3", place: 1, score: 2 }, { id: "p4", place: 2, score: 0 }, { id: "p1", place: 3 }, { id: "p2", place: 4 }],
      headline: "Cy is the last one left",
    });
  });
});

describe("two and eight players", () => {
  it("works with two", () => {
    const t = table(2);
    expect(lives(t)).toEqual([7, 7]);
    deal(t, ["6S", "3D"], ["AH"]);
    expect(viewOf(t)).toMatchObject({ turns: ["p2", "p1"], turn: "p2", next: "p1" });
    t.move("p2", SWAP);
    on(t);
    expect(mineOf(t, "p1")).toMatchObject({ card: "3D", knows: [{ card: "6S", who: "p2" }], neighbour: null, safe: false });
    t.move("p1", SWAP);
    on(t);
    expect(viewOf(t).summary!.line).toBe("{p1} gave away a three and is left with an ace. That costs a life.");
    on(t);
    expect(viewOf(t).dealer).toBe("p2");
  });

  it("works with eight", () => {
    const t = table(8);
    expect(lives(t)).toEqual([3, 3, 3, 3, 3, 3, 3, 3]);
    deal(t, ["6S", "AD", "3D", "4D", "5D", "7D", "8D", "9D"], ["2C"]);
    // The ace goes all the way round and ends in the pack.
    turns(t, Object.fromEntries(stateOf(t).order.map((id) => [id, SWAP])));
    expect(viewOf(t).summary!.rows.map((r) => [r.id, r.card])).toEqual([["p7", "9D"], ["p6", "8D"], ["p5", "7D"], ["p8", "6S"], ["p4", "5D"], ["p3", "4D"], ["p2", "3D"], ["p1", "2C"]]);
    // A bit longer for each player after the fourth, and doubled as always.
    expect(t.table.clock!.total).toBe(17_200);
  });
});

describe("the clock", () => {
  it("runs only if somebody asked for it, and then the computer decides", () => {
    const calm = table(4);
    calm.pass();
    expect(calm.table.clock).toBeNull();
    const t = table(4, { clock: 20 });
    deal(t, ["5S", "AD", "9H", "JC"]);
    expect(t.table.clock).not.toBeNull();
    t.pass();
    // Nobody in their right mind keeps an ace.
    expect(lastLine(t)).toBe("{p2} swaps with {p3}.");
  });

  it("does what the computer would for somebody who is skipped", () => {
    const t = table(3);
    deal(t, ["5S", "QD", "9H"]);
    t.asleep.add("p2");
    t.now += 60_000;
    t.skip();
    expect(stateOf(t).did.p2).toBe("keep");
  });
});

describe("thousands of hands", () => {
  it("accounts for every card and every life", () => {
    let hands = 0;
    for (let seed = 1; seed <= 260; seed++) {
      const people = 2 + (seed % 7);
      const t = table(people, { end: seed % 3 ? "first" : "last" }, seed);
      let before = lives(t);
      while (!t.over) {
        const s = stateOf(t);
        const all = [...s.stock, ...Object.values(s.cards), ...(s.aside ? [s.aside] : []), ...(s.spare ? [s.spare] : [])];
        if (all.length !== 52 || new Set(all).size !== 52) throw new Error(`${all.length} cards at ${t.step}, seed ${seed}`);
        for (const [id, card] of Object.entries(s.cards)) if (s.held[id].at(-1) !== card) throw new Error(`${id} has a card from nowhere at ${t.step}`);
        if (s.phase === "show" && s.last.kind === "show") {
          const values = Object.entries(s.cards).map(([id, card]) => [id, valueOf(card)] as const);
          const least = Math.min(...values.map(([, v]) => v));
          const now = lives(t);
          const lost = s.order.filter((_, i) => now[i] < before[i]);
          const should = values.filter(([, v]) => v === least).map(([id]) => id);
          if (lost.length ? [...lost].sort().join() !== [...should].sort().join() : s.ending!.lost.length) throw new Error(`the wrong ones lost a life at ${t.step}, seed ${seed}`);
          before = now;
          hands++;
        }
        const id = waitingFor(t)[0];
        if (id) t.move(id, anyMove(viewOf(t, id), t.rng));
        else t.pass();
      }
      const { places } = t.table.results!;
      expect(places).toHaveLength(people);
      expect(places[0]).toMatchObject({ place: 1 });
      expect(places[0].score).toBeGreaterThan(0);
      const out = lives(t).filter((x) => x === 0).length;
      if (seed % 3) expect(out).toBeGreaterThan(0);
      else expect(out).toBe(people - 1);
    }
    expect(hands).toBeGreaterThan(2000);
  });

  it("refuses exactly what the screen says can't be done", () => {
    for (let seed = 1; seed <= 25; seed++) {
      const t = table(2 + (seed % 7), { end: "last" }, seed);
      while (!t.over) {
        for (const me of stateOf(t).order) {
          const { mine } = viewOf(t, me);
          for (const [move, may] of [[KEEP, mine?.canKeep ?? false], [SWAP, mine?.canSwap ?? false]] as const) {
            if (may) continue;
            const said = refusal(t, me, move);
            expect(said).toBeTruthy();
            if (mine && move === SWAP) expect(said).toBe(mine.whyNoSwap);
          }
        }
        const id = waitingFor(t)[0];
        if (id) t.move(id, anyMove(viewOf(t, id), t.rng));
        else t.pass();
      }
    }
  });

  it("never shows anybody a card they don't know", () => {
    const deck = pack();
    for (let seed = 1; seed <= 60; seed++) {
      const t = table(2 + (seed % 7), { end: seed % 2 ? "first" : "last" }, seed);
      while (!t.over) {
        const s = stateOf(t);
        if (s.phase !== "show") {
          for (const me of [null, ...s.order]) {
            const known = new Set<Card>([...s.open.map((id) => s.cards[id]), ...(s.spare ? [s.spare] : []), ...((me && s.held[me]) || [])]);
            const { mine, ...open } = viewOf(t, me);
            const screen = JSON.stringify([open, mine, t.step, t.view(me).seats]);
            for (const card of deck) if (!known.has(card) && screen.includes(`"${card}"`)) throw new Error(`${me} can see the ${card} at ${t.step}`);
            // What stands outside of `mine` is the same for all, and names no card but an open king.
            const words = [open.prompt, ...open.news.slice(open.news.findLastIndex((x) => x.sound === "shuffle")).map((x) => x.text)].join(" ");
            if (/\b(ace|two|three|four|five|six|seven|eight|nine|ten|jack|queen)\b/.test(words)) throw new Error(`"${words}" gives a card away`);
          }
        }
        const id = waitingFor(t)[0];
        if (id) t.move(id, anyMove(viewOf(t, id), t.rng));
        else t.pass();
      }
    }
  });

  it("gives every moment a step of its own", () => {
    const t = table(6, { end: "last" }, 3).play();
    expect(new Set(t.steps).size).toBe(t.steps.length);
  });

  it("doesn't mind in which order the database files things", () => {
    const filed = (x: unknown): unknown => {
      if (Array.isArray(x)) return x.map(filed);
      if (typeof x !== "object" || x === null) return x;
      const keys = Object.keys(x).sort((a, b) => a.length - b.length || (a < b ? -1 : 1));
      return Object.fromEntries(keys.map((key) => [key, filed(x[key as keyof typeof x])]));
    };
    const play = (file: boolean) => {
      const t = new TestTable(meta, rules, { people: 3, bots: 2, seed: 4 });
      while (!t.over) {
        if (file) t.table.state = filed(t.table.state);
        if (t.answer() === 0) t.pass();
      }
      return JSON.stringify([t.table.results!.places, standings(stateOf(t)), t.steps]);
    };
    expect(play(true)).toBe(play(false));
  });
});

describe("the computer player", () => {
  const thinks = (t: TestTable, me: PlayerId) => rules.bot(viewOf(t, me), me, t.rng, t.info());

  it("gets rid of low cards and holds on to high ones", () => {
    for (const [card, move] of [["AS", SWAP], ["2S", SWAP], ["3S", SWAP], ["TS", KEEP], ["QS", KEEP], ["KS", KEEP]] as const) {
      const t = table(4);
      deal(t, ["9H", card, "7D", "JC"]);
      expect(thinks(t, "p2"), card).toEqual(move);
      expect(thinks(t, "p3")).toBeNull();
    }
  });

  it("remembers what it gave away", () => {
    const t = table(4);
    deal(t, ["9H", "2S", "4D", "JC"]);
    t.move("p2", SWAP);
    on(t);
    // p3 knows that p2 has the four now. The two in hand is the lowest unless somebody has an ace.
    expect(risks(viewOf(t, "p3"), "p3", t.rng).keep).toBeGreaterThan(0.85);
    expect(thinks(t, "p3")).toEqual(SWAP);
    const safe = table(4);
    deal(safe, ["2D", "JC", "8D", "3S"]);
    safe.move("p2", KEEP);
    safe.move("p3", KEEP);
    safe.move("p4", SWAP);
    on(safe);
    // The dealer gave a two and got a three, and p4 can't do anything about it any more.
    expect(mineOf(safe, "p1")).toMatchObject({ card: "3S", safe: true });
    expect(thinks(safe, "p1")).toEqual(KEEP);
  });

  it("holds its own against somebody sensible, also with two", () => {
    // Swapping everything below an eight is about as good as it gets with two players.
    let won = 0;
    const games = 160;
    for (let seed = 1; seed <= games; seed++) {
      const t = table(2, {}, seed);
      const sensible = (v: View): Move => (v.mine!.canSwap && !v.mine!.safe && v.mine!.value < 8 ? SWAP : KEEP);
      while (!t.over) {
        const id = waitingFor(t)[0];
        if (!id) t.pass();
        else t.move(id, (id === "p1") === (seed % 2 === 0) ? (thinks(t, id) as Move) : sensible(viewOf(t, id)));
      }
      const { places } = t.table.results!;
      const bot = seed % 2 === 0 ? "p1" : "p2";
      won += places[1].place === 1 ? 0.5 : places[0].id === bot ? 1 : 0;
    }
    expect(won / games).toBeGreaterThan(0.38);
  });

  it("loses far fewer lives than somebody who throws a coin", () => {
    let won = 0;
    const lost = { bot: 0, coin: 0 };
    const games = 150;
    for (let seed = 1; seed <= games; seed++) {
      const t = table(4, {}, seed);
      const clever = (id: PlayerId) => (id === "p1" || id === "p3") === (seed % 2 === 0);
      while (!t.over) {
        const id = waitingFor(t)[0];
        if (!id) t.pass();
        else t.move(id, clever(id) ? (thinks(t, id) as Move) : anyMove(viewOf(t, id), t.rng));
      }
      for (const { id, place, score } of t.table.results!.places) {
        lost[clever(id) ? "bot" : "coin"] += 5 - score!;
        if (place === 1 && clever(id)) won++;
      }
    }
    // About twice as many against it, and seven matches out of eight for it.
    expect(lost.coin / lost.bot).toBeGreaterThan(1.7);
    expect(won / games).toBeGreaterThan(0.75);
  });
});
