import { describe, expect, it } from "vitest";
import { cardName, pack, RANKS, rankOf, without, type Card, type Rank } from "@/cards/cards";
import { seededRng, shuffle } from "@/game/rng";
import { chooseMove } from "@/games/go-fish/bot";
import meta from "@/games/go-fish/meta";
import rules, { type Asked, type State, type View } from "@/games/go-fish/rules";
import { countOf, manyOf, oneOf } from "@/games/go-fish/words";
import type { Options, PlayerId } from "@/hub/contract";
import { TestTable } from "../hub/harness";

/** A table of people without computer players. p1 deals the first game, so p2 begins. */
function table(opts: { people?: number; options?: Options; seed?: number; gameNo?: number; pocket?: boolean } = {}): TestTable {
  return new TestTable(meta, rules, { people: 4, bots: 0, ...opts });
}

const stateOf = (t: TestTable) => t.table.state as State;
const viewOf = (t: TestTable, me: PlayerId | null = null) => t.view(me).view as View;
const lines = (t: TestTable) => stateOf(t).news.map((x) => x.text);
const cards = (text: string): Card[] => text.split(" ").filter(Boolean);

/**
 * A game laid out on purpose. It is p1's turn, unless it says otherwise. `next`
 * is what will be fished, in that order. Whatever isn't mentioned lies at the
 * bottom of the pond, or, with `dry`, has gone into books that `dry` collected.
 */
function position(o: { hands: string[]; next?: string; books?: Record<PlayerId, Rank[]>; dry?: PlayerId; pocket?: boolean } & Partial<Pick<State, "phase" | "turn" | "questions">>): TestTable {
  const t = table({ people: o.hands.length, pocket: o.pocket });
  const s = stateOf(t);
  const hands = Object.fromEntries(s.order.map((id, i) => [id, cards(o.hands[i])]));
  const next = cards(o.next ?? "");
  const books: State["books"] = Object.fromEntries(s.order.map((id) => [id, [...(o.books?.[id] ?? [])]]));
  let rest = without(pack(), [...Object.values(hands).flat(), ...next]).filter((c) => !Object.values(books).flat().includes(rankOf(c)));
  if (o.dry) {
    books[o.dry].push(...RANKS.filter((r) => rest.filter((c) => rankOf(c) === r).length === 4));
    rest = rest.filter((c) => !books[o.dry!].includes(rankOf(c)));
    expect(rest, "these cards are nowhere").toEqual([]);
  }
  t.table.state = { ...s, phase: "turn", turn: "p1", beat: 50, hands, books, pond: [...rest, ...next.reverse()], ...pick(o, ["phase", "turn", "questions"]) } satisfies State;
  if (o.phase !== "deal") t.table.clock = null;
  count(stateOf(t));
  return t;
}

function pick<T extends object, K extends keyof T>(from: T, keys: K[]): Pick<T, K> {
  return Object.fromEntries(keys.filter((k) => from[k] !== undefined).map((k) => [k, from[k]])) as Pick<T, K>;
}

/** Every card is in exactly one place: a hand, the pond, or a book. */
function count(s: State): void {
  const books = Object.values(s.books).flat();
  const all = [...Object.values(s.hands).flat(), ...s.pond, ...pack().filter((c) => books.includes(rankOf(c)))];
  if (all.length !== 52 || new Set(all).size !== 52 || new Set(books).size !== books.length) throw new Error(`the pack doesn't add up at ${rules.step(s)}`);
}

/** Asks, and lets the question hang in the air. */
const ask = (t: TestTable, target: PlayerId, rank: Rank): TestTable => {
  t.move(stateOf(t).turn, { type: "ask", target, rank });
  return t;
};

/** Asks, and waits until the answer is on the table. */
function hear(t: TestTable, target: PlayerId, rank: Rank): TestTable {
  ask(t, target, rank).pass();
  return t;
}

/** Lets everything play out until somebody has to choose, or the game is over. */
function settle(t: TestTable): TestTable {
  while (!t.over && !rules.waiting(stateOf(t)).length) t.pass();
  return t;
}

function refusal(t: TestTable, me: PlayerId, target: PlayerId, rank: unknown): string {
  const before = JSON.stringify(t.table.state);
  const res = t.move(me, { type: "ask", target, rank }, { quiet: true });
  expect(JSON.stringify(t.table.state)).toBe(before);
  return res.ok ? "it was allowed" : res.message;
}

const sorted = (list: readonly Card[]) => [...list].sort();

describe("dealing", () => {
  it.each([
    [2, 7, 38],
    [3, 7, 31],
    [4, 5, 32],
    [5, 5, 27],
    [6, 5, 22],
  ])("gives %i players %i cards each and puts %i in the pond", (people, each, pond) => {
    const t = table({ people });
    expect(Object.values(stateOf(t).hands).map((h) => h.length)).toEqual(Array(people).fill(each));
    expect(viewOf(t)).toMatchObject({ phase: "deal", pond, booksLeft: 13, turn: null, request: null, prompt: "The cards are going round." });
    expect(lines(t)).toEqual([`${each === 7 ? "Seven" : "Five"} cards each. The other ${pond} go in the pond.`]);
    count(stateOf(t));
  });

  it("begins on the left of the dealer, and the deal moves on from one game to the next", () => {
    expect(viewOf(settle(table({ seed: 2 }))).turn).toBe("p2");
    expect(viewOf(settle(table({ seed: 2, gameNo: 4 }))).turn).toBe("p1");
  });

  it("sorts a hand by rank, low to high, and lists what can be asked for", () => {
    const mine = viewOf(position({ hands: ["KS 7D 2H 7S TC", "AS", "AH", "AD"] }), "p1").mine!;
    expect(mine.hand).toEqual(["2H", "7S", "7D", "TC", "KS"]);
    expect(mine.ranks).toEqual([
      { rank: "2", name: "twos", question: "Got any twos?", cards: ["2H"] },
      { rank: "7", name: "sevens", question: "Got any sevens?", cards: ["7S", "7D"] },
      { rank: "T", name: "tens", question: "Got any tens?", cards: ["TC"] },
      { rank: "K", name: "kings", question: "Got any kings?", cards: ["KS"] },
    ]);
  });

  it("lays down four of a kind that came with the deal before anybody asks", () => {
    const t = position({ phase: "deal", turn: "p2", hands: ["2S 3S", "9S 9H 9C 9D 4S", "5S 6S", "7S 8S"] });
    expect(viewOf(t).players.p2).toEqual({ cards: 5, books: [], place: 1, out: false });
    t.skip();
    expect(viewOf(t)).toMatchObject({ phase: "book", laid: [{ who: "p2", rank: "9" }], prompt: "{p2} has all four nines.", booksLeft: 12 });
    expect(viewOf(t, "p2").prompt).toBe("You have all four nines.");
    expect(viewOf(t).players).toMatchObject({ p2: { cards: 1, books: ["9"], place: 1 }, p1: { place: 2 } });
    expect(lines(t).at(-1)).toBe("{p2} was dealt all four nines. A book already.");
    // Nobody has asked anything yet, so the phones must not talk about a question.
    expect(viewOf(t, "p2").mine!.why).toBe("Four of a kind go on the table. One moment.");
    t.pass();
    expect(viewOf(t)).toMatchObject({ phase: "turn", turn: "p2", streak: 0, laid: [], prompt: "{p2} is choosing who to ask." });
  });
});

describe("words", () => {
  it("knows its plurals", () => {
    expect(RANKS.map(manyOf).join(" ")).toBe("twos threes fours fives sixes sevens eights nines tens jacks queens kings aces");
    expect([0, 1, 2, 3].map((n) => countOf(n, "6"))).toEqual(["no sixes", "a six", "two sixes", "three sixes"]);
    expect([oneOf("7"), oneOf("8"), oneOf("A")]).toEqual(["a seven", "an eight", "an ace"]);
  });
});

describe("asking", () => {
  const start = () => position({ hands: ["7S 7H 4C", "7D KS", "9S 9H", "2S 3S"], next: "QS" });

  it("takes only a rank you hold, and says so kindly", () => {
    const t = start();
    expect(refusal(t, "p1", "p2", "K")).toBe("You have no kings. Ask for something you do have.");
    expect(refusal(t, "p1", "p2", "1")).toBe("That didn't make sense to the game.");
  });

  it("takes only somebody else at the table", () => {
    const t = start();
    expect(refusal(t, "p1", "p1", "7")).toBe("You can't ask yourself. Pick somebody else.");
    expect(refusal(t, "p1", "p9", "7")).toBe("Pick somebody at the table.");
    expect(refusal(t, "p1", "__proto__", "7")).toBe("Pick somebody at the table.");
    expect(viewOf(t, "p2").mine!.targets.map((x) => x.id)).toEqual(["p3", "p4", "p1"]);
  });

  it("takes nobody without cards, and tells the phone why", () => {
    const t = position({ hands: ["7S 7H", "7D 7C 8S", "", "8H 8C 8D"], dry: "p3" });
    expect(viewOf(t, "p1").mine!.targets).toEqual([
      { id: "p2", cards: 3, ok: true, why: null },
      { id: "p3", cards: 0, ok: false, why: "{p3} has no cards left. Ask somebody else." },
      { id: "p4", cards: 3, ok: true, why: null },
    ]);
    expect(refusal(t, "p1", "p3", "7")).toBe("Cy has no cards left. Ask somebody else.");
  });

  it("goes in turns, one question at a time", () => {
    const t = start();
    expect(refusal(t, "p2", "p1", "7")).toBe("It's Ana's turn. Listen to who asks for what.");
    expect(viewOf(t, "p2").mine).toMatchObject({ turn: false, why: "It's {p1}'s turn. Listen to who asks for what." });
    expect(viewOf(t, "p1").mine).toMatchObject({ turn: true, why: null });
    expect(viewOf(t, "p1").prompt).toBe("Your turn. Pick a card, then who to ask.");
    ask(t, "p2", "7");
    expect(refusal(t, "p1", "p3", "7")).toBe("One question at a time. Watch what happens to this one.");
    expect(viewOf(t, "p1").mine).toMatchObject({ turn: false, why: "One question at a time. Watch what happens to this one." });
    expect(refusal(table(), "p1", "p2", "7")).toBe("The cards are still going round. One moment.");
  });

  it("lets the question hang in the air without giving the answer away", () => {
    const t = ask(start(), "p2", "7");
    expect(t.table.clock!.total).toBe(2100);
    expect(rules.waiting(stateOf(t))).toEqual([]);
    for (const me of [null, "p1", "p3", "p4"]) {
      const v = viewOf(t, me);
      expect(v).toMatchObject({ phase: "asked", turn: "p1", says: { id: "p1", text: "Got any sevens?" }, history: [] });
      expect(v.request).toEqual({ n: 1, asker: "p1", target: "p2", rank: "7", got: null, drew: null, refills: [], question: "Got any sevens?", reply: null, worked: null, cards: [] });
      expect(v.mine?.giving ?? null).toBeNull();
    }
    expect(viewOf(t).prompt).toBe("{p1} asks {p2} for sevens.");
    expect(viewOf(t, "p1").prompt).toBe("You ask {p2} for sevens.");
    // Only the one who is asked can look into their own hand.
    expect(viewOf(t, "p2")).toMatchObject({ prompt: "{p1} wants sevens. You have a seven, so over it goes.", mine: { giving: ["7D"] } });
  });

  it("tells somebody who has none that they will say go fish", () => {
    expect(viewOf(ask(start(), "p3", "7"), "p3")).toMatchObject({ prompt: "{p1} wants sevens. You have none. Go fish!", mine: { giving: [] } });
  });
});

describe("answers", () => {
  it("hands over every card of the rank, and the asker goes again", () => {
    const t = hear(position({ hands: ["7S 4C", "7D 7H KS", "9S 9H", "2S 3S"] }), "p2", "7");
    expect(t.table.clock!.total).toBe(2800);
    const v = viewOf(t);
    expect(v).toMatchObject({ phase: "answered", turn: "p1", says: { id: "p2", text: "Two. Here you go." }, prompt: "{p2} gives {p1} two sevens." });
    expect(v.request).toMatchObject({ got: 2, drew: null, worked: true, reply: "Two. Here you go." });
    expect(sorted(v.request!.cards)).toEqual(["7D", "7H"]);
    expect([v.players.p1.cards, v.players.p2.cards, v.pond]).toEqual([4, 1, 43]);
    expect(viewOf(t, "p1")).toMatchObject({ prompt: "{p2} gives you two sevens.", mine: { hand: ["4C", "7S", "7H", "7D"], fresh: ["7H", "7D"] } });
    expect(viewOf(t, "p2")).toMatchObject({ prompt: "You give {p1} two sevens.", mine: { hand: ["KS"], fresh: [] } });
    expect(lines(t).at(-1)).toBe("{p2} hands over two sevens.");
    t.pass();
    expect(viewOf(t)).toMatchObject({ phase: "turn", turn: "p1", streak: 1, prompt: "That worked, so {p1} goes again." });
    expect(viewOf(t, "p1").prompt).toBe("That worked, so you go again.");
  });

  it("hands over a seven, not one seven, and doesn't moan the same way every time", () => {
    const one = hear(position({ hands: ["7S 4C", "7D KS", "9S", "2S"] }), "p2", "7");
    expect(lines(one).at(-1)).toBe("{p2} hands over a seven.");
    // It is about whoever hands them over.
    expect(stateOf(one).news.at(-1)!.who).toBe("p2");
    expect(viewOf(one, "p1").prompt).toBe("{p2} gives you a seven.");
    const t = position({ hands: ["7S 8S 9S 4C", "7D 7H 7C 8D 8H 8C 9D 9H 9C KS", "TS", "2S"] });
    const said = (["7", "8", "9"] as const).map((rank) => {
      hear(settle(t), "p2", rank);
      return lines(t).at(-1);
    });
    expect(said).toEqual(["{p2} hands over three sevens. They were only one short.", "{p2} hands over three eights.", "{p2} hands over three nines. That one hurts."]);
  });

  it("sends the asker fishing if there is none, and nobody else learns which card it was", () => {
    const t = hear(position({ hands: ["7S 4C", "KS", "9S", "2S"], next: "QD" }), "p2", "7");
    for (const me of [null, "p2", "p3", "p4"]) {
      const v = viewOf(t, me);
      expect(v).toMatchObject({ phase: "answered", says: { id: "p2", text: "Go fish!" }, prompt: "Go fish! {p1} takes a card from the pond." });
      expect(v.request).toMatchObject({ got: 0, drew: "card", worked: false, cards: [] });
      expect(JSON.stringify(v)).not.toMatch(/QD|queen/);
    }
    expect(viewOf(t, "p1")).toMatchObject({ prompt: "Go fish! You pull out the queen of diamonds.", mine: { hand: ["4C", "7S", "QD"], fresh: ["QD"] } });
    t.pass();
    expect(viewOf(t)).toMatchObject({ phase: "turn", turn: "p2", streak: 0, pond: 46 });
    // It stays marked until the next question, so there is time to find it.
    expect(viewOf(t, "p1").mine!.fresh).toEqual(["QD"]);
    expect(viewOf(ask(t, "p3", "K"), "p1").mine!.fresh).toEqual([]);
  });

  it("shows a fish that is just what was asked for, and the asker goes again", () => {
    const t = hear(position({ hands: ["7S 4C", "KS", "9S", "2S"], next: "7C" }), "p2", "7");
    expect(viewOf(t)).toMatchObject({ prompt: "{p1} fishes up a seven. Just what they asked for.", request: { got: 0, drew: "match", worked: true, cards: ["7C"] } });
    expect(viewOf(t, "p1").prompt).toBe("You fish up a seven. Just what you asked for.");
    expect(lines(t).at(-1)).toBe("{p1} fishes up a seven, the very thing they asked for.");
    expect(viewOf(settle(t))).toMatchObject({ phase: "turn", turn: "p1", streak: 1 });
  });

  it("finds nothing in an empty pond, and the turn passes", () => {
    const t = hear(position({ hands: ["7S 7H", "7D 7C 8S", "8H 8C 8D"], dry: "p3" }), "p3", "7");
    expect(viewOf(t)).toMatchObject({ prompt: "Go fish! But the pond is empty.", pond: 0, request: { got: 0, drew: "none", worked: false, cards: [] } });
    expect(lines(t).at(-1)).toBe("{p3} has no sevens, and the pond is empty.");
    expect(viewOf(settle(t))).toMatchObject({ turn: "p2", players: { p1: { cards: 2 } } });
  });

  it("says so when the last card has been fished", () => {
    const t = hear(position({ hands: ["7S 7H", "7D 8S", "8H 8C 8D"], next: "7C", dry: "p3" }), "p3", "7");
    expect(lines(t).slice(-2)).toEqual(["{p1} fishes up a seven, the very thing they asked for.", "That was the last card. The pond is empty now."]);
  });

  it("counts how often it works in a row, and starts again with the next player", () => {
    const t = position({ hands: ["7S 4C KH", "7D KS", "4S 9S", "2S 3S"], next: "QD" });
    settle(hear(t, "p2", "7"));
    settle(hear(t, "p3", "4"));
    expect(viewOf(t).streak).toBe(2);
    settle(hear(t, "p4", "K"));
    expect(viewOf(t)).toMatchObject({ turn: "p2", streak: 0 });
    expect(viewOf(t).history.map((q) => [q.n, q.asker, q.target, q.rank, q.got, q.drew])).toEqual([
      [1, "p1", "p2", "7", 1, null],
      [2, "p1", "p3", "4", 1, null],
      [3, "p1", "p4", "K", 0, "card"],
    ]);
  });
});

describe("books", () => {
  it("lays four of a kind down once the answer has been seen, and goes on", () => {
    const t = hear(position({ hands: ["7S 7H 4C", "7D 7C KS", "9S", "2S"] }), "p2", "7");
    expect(viewOf(t)).toMatchObject({ phase: "answered", booksLeft: 13, players: { p1: { cards: 5, books: [] } } });
    t.pass();
    expect(t.table.clock!.total).toBe(3000);
    expect(viewOf(t)).toMatchObject({ phase: "book", turn: "p1", laid: [{ who: "p1", rank: "7" }], booksLeft: 12, says: null, prompt: "{p1} has all four sevens." });
    expect(viewOf(t).players.p1).toEqual({ cards: 1, books: ["7"], place: 1, out: false });
    // The hub shows them under each name.
    expect(t.view(null).seats.map((s) => s.score)).toEqual([1, 0, 0, 0]);
    expect(lines(t).at(-1)).toBe("Four sevens. {p1} has a book.");
    t.pass();
    expect(viewOf(t)).toMatchObject({ phase: "turn", turn: "p1", streak: 1, laid: [] });
  });

  it("can be finished by the fish that was asked for", () => {
    const t = hear(position({ hands: ["7S 7H 7D 4C", "KS", "9S", "2S"], next: "7C" }), "p2", "7");
    t.pass();
    expect(viewOf(t)).toMatchObject({ phase: "book", laid: [{ who: "p1", rank: "7" }] });
    expect(viewOf(settle(t))).toMatchObject({ turn: "p1", streak: 1 });
  });

  it("can be finished by another fish as well, but then the turn still passes", () => {
    const t = hear(position({ hands: ["7S 4H 4D 4C", "KS", "9S", "2S"], next: "4S" }), "p2", "7");
    expect(viewOf(t).request).toMatchObject({ drew: "card", cards: [] });
    t.pass();
    expect(viewOf(t)).toMatchObject({ phase: "book", laid: [{ who: "p1", rank: "4" }], players: { p1: { cards: 1 } } });
    expect(viewOf(settle(t))).toMatchObject({ turn: "p2", streak: 0 });
  });

  it("gives an empty hand a new card, and the turn goes on", () => {
    const t = hear(position({ hands: ["7S 7H 7D", "7C KS", "9S", "2S"], next: "QD" }), "p2", "7");
    settle(t);
    expect(viewOf(t)).toMatchObject({ phase: "turn", turn: "p1", streak: 1, players: { p1: { cards: 1, books: ["7"] } } });
    expect(viewOf(t).history.at(-1)!.refills).toEqual(["p1"]);
    expect(lines(t).at(-1)).toBe("{p1} has no cards left and takes a new one.");
    expect(viewOf(t, "p1").mine).toMatchObject({ hand: ["QD"], fresh: ["QD"], turn: true });
    expect(JSON.stringify(viewOf(t))).not.toContain("QD");
  });

  it("gives whoever handed over their last card a new one too", () => {
    const t = settle(hear(position({ hands: ["7S 4C", "7D", "9S", "2S"], next: "QD" }), "p2", "7"));
    expect(viewOf(t)).toMatchObject({ turn: "p1", players: { p2: { cards: 1 } } });
    expect(viewOf(t).history.at(-1)!.refills).toEqual(["p2"]);
    expect(viewOf(t, "p2").mine!.hand).toEqual(["QD"]);
  });

  it("gives the asker the last card in the pond if both hands are empty", () => {
    const t = settle(hear(position({ hands: ["7S 7H", "7D 7C", "8S 8H", "8C"], next: "8D", dry: "p3" }), "p2", "7"));
    expect(viewOf(t)).toMatchObject({ turn: "p1", pond: 0, players: { p1: { cards: 1 }, p2: { cards: 0 } } });
    expect(viewOf(t).history.at(-1)!.refills).toEqual(["p1"]);
    expect(lines(t).slice(-2)).toEqual(["That was the last card. The pond is empty now.", "{p2} has no cards left, and neither has the pond. They can put their feet up."]);
  });

  it("moves the turn on when somebody runs out and the pond is empty", () => {
    const t = settle(hear(position({ hands: ["7S 7H", "7D 7C", "8S 8H", "8C 8D"], dry: "p3" }), "p2", "7"));
    // p2 has no cards either, so they are passed over.
    expect(viewOf(t)).toMatchObject({ phase: "turn", turn: "p3", streak: 0, booksLeft: 1 });
    expect(lines(t).at(-1)).toBe("{p1} has run out of cards, so {p3} is next.");
  });

  it("says who is done for good, once, and tells their phone", () => {
    const t = hear(position({ hands: ["7S KS", "7D", "KH KD 8S 8H", "KC 7H 7C 8C 8D"], dry: "p3" }), "p2", "7");
    expect(viewOf(t).players).toMatchObject({ p1: { out: false }, p2: { cards: 0, out: true } });
    settle(t);
    const line = "{p2} has no cards left, and neither has the pond. They can put their feet up.";
    const why = "You have no cards left, and neither has the pond. Put your feet up and see who gets the most books.";
    expect(lines(t).at(-1)).toBe(line);
    expect(viewOf(t, "p2").mine!.why).toBe(why);
    expect(refusal(t, "p2", "p1", "7")).toBe(why);
    settle(hear(t, "p4", "K"));
    expect(lines(t).filter((x) => x === line)).toHaveLength(1);
    expect(viewOf(t, "p2").mine!.why).toBe(why);
    // While there is something to fish, nobody is done.
    expect(viewOf(hear(position({ hands: ["7S 4C", "7D", "9S", "2S"] }), "p2", "7")).players.p2).toMatchObject({ cards: 0, out: false });
  });

  it("knows that a question can work without leading to another", () => {
    const t = hear(position({ hands: ["7S 7H", "7D 7C 8S 9S", "8H 8C 8D 9H 9C 9D"], dry: "p3" }), "p2", "7");
    expect(viewOf(t).request).toMatchObject({ got: 2, worked: true });
    settle(t);
    expect(viewOf(t)).toMatchObject({ turn: "p2", streak: 0, request: { worked: true }, players: { p1: { cards: 0, out: true } } });
  });
});

describe("the end", () => {
  it("comes with the thirteenth book, and most books wins", () => {
    const t = position({ hands: ["7S 7H", "7D 7C", ""], books: { p1: ["2", "3", "4", "5"], p2: ["6", "8", "9"], p3: ["T", "J", "Q", "K", "A"] } });
    hear(t, "p2", "7").pass();
    expect(viewOf(t)).toMatchObject({ phase: "book", booksLeft: 0 });
    expect(t.over).toBe(false);
    t.pass();
    expect(t.over).toBe(true);
    expect(t.table.results).toEqual({
      places: [
        { id: "p1", place: 1, score: 5 },
        { id: "p3", place: 1, score: 5 },
        { id: "p2", place: 3, score: 3 },
      ],
      headline: "Ana and Cy share the win with 5 books each",
    });
    expect(viewOf(t)).toMatchObject({ phase: "over", turn: null, booksLeft: 0, summary: { line: "{p1} and {p3} share the win with 5 books each." } });
    expect(lines(t).at(-1)).toBe("That was the last book. Time to count them.");
  });

  it("counts for everybody how it went", () => {
    const questions: Asked[] = [
      { n: 1, asker: "p1", target: "p2", rank: "2", got: 3, drew: null, refills: [] },
      { n: 2, asker: "p1", target: "p2", rank: "3", got: 0, drew: "match", refills: [] },
      { n: 3, asker: "p1", target: "p3", rank: "4", got: 0, drew: "card", refills: [] },
      { n: 4, asker: "p2", target: "p1", rank: "5", got: 2, drew: null, refills: [] },
    ];
    const t = position({ hands: ["7S 7H", "7D 7C", ""], books: { p1: ["2", "3", "4", "5", "6"], p2: ["8", "9"], p3: ["T", "J", "Q", "K", "A"] }, questions });
    settle(hear(t, "p2", "7"));
    expect(viewOf(t).summary).toEqual({
      line: "{p1} wins with 6 books.",
      rows: [
        { id: "p1", place: 1, books: ["2", "3", "4", "5", "6", "7"], asked: 4, won: 5, lost: 2, lucky: 1 },
        { id: "p3", place: 2, books: ["T", "J", "Q", "K", "A"], asked: 0, won: 0, lost: 0, lucky: 0 },
        { id: "p2", place: 3, books: ["8", "9"], asked: 1, won: 2, lost: 5, lucky: 0 },
      ],
    });
    expect(t.table.results!.headline).toBe("Ana wins with 6 books");
  });
});

describe("without a TV", () => {
  it("is for two to six, and two people don't need a computer player", () => {
    expect(meta.pocket).toMatchObject({ players: { fillTo: 2 } });
    expect(meta.players.max).toBe(6);
  });

  it("tells a question and what came of it in one line, because that is what there is to remember", () => {
    const hands = ["7S KS QS 4S", "7D 7C 4H", "KD KH KC", "9S"];
    const last = (target: PlayerId, rank: Rank, next = "2S", pocket = true) => {
      const t = ask(position({ hands, next, pocket }), target, rank);
      expect(lines(t).at(-1)).toBe(`{p1} asks {${target}} for ${manyOf(rank)}.`);
      t.pass();
      // The question itself is gone: it is in the line that took its place.
      expect(lines(t).filter((x) => x.includes(" asks ")).length).toBe(pocket ? 0 : 1);
      return lines(t).at(-1);
    };
    expect(last("p2", "4")).toBe("{p1} asked {p2} for fours and got one.");
    expect(last("p2", "7")).toBe("{p1} asked {p2} for sevens and got two.");
    expect(last("p3", "K")).toBe("{p1} asked {p3} for kings and got all three.");
    expect(last("p2", "Q")).toBe("{p1} asked {p2} for queens. Go fish!");
    expect(last("p2", "Q", "QH")).toBe("{p1} asked {p2} for queens, went fishing and caught one!");
    // On the TV it stays the way it was.
    expect(last("p2", "4", "2S", false)).toBe("{p2} hands over a four.");
  });

  it("keeps that line on top when the pond runs dry, and says so when there is nothing to fish", () => {
    const last = hear(position({ hands: ["7S 9S 9H 9C", "7D 7H 7C", "9D KH KD KC"], next: "KS", dry: "p2", pocket: true }), "p3", "7");
    expect(viewOf(last).pond).toBe(0);
    expect(lines(last).at(-1)).toBe("{p1} asked {p3} for sevens. Go fish!");
    const t = hear(position({ hands: ["7S 7H", "7D 7C 8S 9S", "8H 8C 8D 9H 9C 9D"], dry: "p3", pocket: true }), "p3", "7");
    expect(lines(t).at(-1)).toBe("{p1} asked {p3} for sevens. None, and the pond is empty.");
  });

  it("gives every line a number of its own, so that the phones notice each of them", () => {
    const t = table({ people: 3, pocket: true, seed: 5 });
    let n = 0;
    while (!t.over) {
      if (t.answer() === 0) t.pass();
      const news = stateOf(t).news;
      expect(news.every((x, i) => !i || x.n > news[i - 1].n)).toBe(true);
      expect(news.length).toBeLessThanOrEqual(6);
      expect(news.at(-1)!.n).toBeGreaterThanOrEqual(n);
      n = news.at(-1)!.n;
    }
  });

  it("shows who collected what before the game is over", () => {
    const t = position({ hands: ["7S 7H", "7D 7C", ""], books: { p1: ["2", "3", "4", "5"], p2: ["6", "8", "9"], p3: ["T", "J", "Q", "K", "A"] }, pocket: true });
    hear(t, "p2", "7").pass();
    t.pass();
    expect(viewOf(t)).toMatchObject({ phase: "count", turn: null, booksLeft: 0, summary: { line: "{p1} and {p3} share the win with 5 books each." } });
    expect(t.over).toBe(false);
    expect(rules.waiting(stateOf(t))).toEqual([]);
    // Long enough for the hub to offer "Carry on".
    expect(t.view("p1").clock!.total).toBeGreaterThanOrEqual(7000);
    expect(refusal(t, "p1", "p2", "7")).toBe("All the books are made. The game is over.");
    t.pass();
    expect(t.over).toBe(true);
    expect(viewOf(t).phase).toBe("over");
  });
});

describe("time", () => {
  it("has no clock unless the host wants one", () => {
    expect(settle(table()).table.clock).toBeNull();
    expect(settle(table({ options: { clock: 25 } })).table.clock!.total).toBe(25_000);
  });

  it("asks something sensible for whoever is late", () => {
    const t = settle(table({ options: { clock: 25 }, seed: 3 }));
    const start = t.now;
    while (viewOf(t).phase === "turn") t.pass();
    expect(t.now - start).toBe(25_000);
    const q = viewOf(t).request!;
    expect(viewOf(t).phase).toBe("asked");
    expect(q.asker).toBe("p2");
    expect(stateOf(t).hands.p2.map(rankOf)).toContain(q.rank);
    // And it says that somebody else put the question.
    expect(lines(t).at(-1)).toBe(`{p2} is still thinking, so the table asks {${q.target}} for ${manyOf(q.rank)}.`);
  });

  it("lets a question ask itself when there is only one, which everybody can see", () => {
    const t = position({ hands: ["7S", "7D KS KH"], next: "2S" });
    expect(viewOf(t)).toMatchObject({ phase: "turn", forced: true, prompt: "{p1} has only one thing to ask." });
    expect(viewOf(t, "p1")).toMatchObject({ prompt: "One card and one person to ask, so this one asks itself.", mine: { turn: false, why: "There is only one thing to ask, so this one asks itself." } });
    expect(rules.waiting(stateOf(t))).toEqual([]);
    t.skip();
    expect(viewOf(t).request).toMatchObject({ asker: "p1", target: "p2", rank: "7" });
  });

  it("doesn't call two matching cards forced, because that would tell", () => {
    const same = position({ hands: ["7S 7H", "7D KS KH"] });
    const mixed = position({ hands: ["7S 8H", "7D KS KH"] });
    expect(viewOf(same)).toEqual(viewOf(mixed));
    expect(viewOf(same).forced).toBe(false);
  });

  it("asks itself after a moment, without a clock having been chosen", () => {
    let seen = 0;
    for (let seed = 1; seed <= 20 && !seen; seed++) {
      const t = table({ people: 2, seed });
      while (!t.over) {
        if (viewOf(t).forced) {
          seen++;
          expect(t.table.clock!.total).toBe(1600);
          expect(t.answer()).toBe(0);
        }
        if (t.answer() === 0) t.pass();
      }
    }
    expect(seen).toBeGreaterThan(0);
  });

  it("starts a new step for every moment", () => {
    const t = table({ seed: 9 }).play();
    expect(new Set(t.steps).size).toBe(t.steps.length);
  });
});

describe("the computer player", () => {
  const heard = (n: number, asker: PlayerId, target: PlayerId, rank: Rank, got = 0): Asked => ({ n, asker, target, rank, got, drew: got ? null : "card", refills: [] });
  /** What it does in this seat, whatever mood it is in. */
  function thinks(t: TestTable, me: PlayerId = "p1"): Set<string> {
    const said = new Set<string>();
    for (let seed = 1; seed <= 60; seed++) {
      const move = chooseMove(viewOf(t, me), me, seededRng(seed))!;
      said.add(`${move.target} ${move.rank}`);
    }
    return said;
  }

  const hands = ["7S 7H 4C KD", "2S 7D 9S JS", "3S 9H JH QH", "9C TC AS 2D"];

  it("listens: whoever asked for sevens has one", () => {
    expect(thinks(position({ hands, questions: [heard(1, "p2", "p3", "7")] }))).toEqual(new Set(["p2 7"]));
  });

  it("notices when they have been taken since", () => {
    const questions = [heard(1, "p2", "p4", "7"), heard(2, "p3", "p2", "7", 1)];
    expect(thinks(position({ hands: ["7S 7H 4C KD", "2S 9S JS", "3S 7D 9H JH", "9C TC AS 2D"], questions }))).toEqual(new Set(["p3 7"]));
  });

  it("doesn't ask somebody who has just said no", () => {
    const said = thinks(position({ hands, questions: [heard(1, "p1", "p3", "7"), heard(2, "p2", "p3", "K")] }));
    expect(said).not.toContain("p3 7");
    expect(said).not.toContain("p3 K");
    expect(said).toContain("p2 K");
  });

  it("forgets what was said a while ago", () => {
    const later = ["2", "3", "5", "6", "8"].map((rank, i) => heard(i + 2, "p3", "p4", rank as Rank));
    expect(thinks(position({ hands, questions: [heard(1, "p2", "p3", "7"), ...later] })).size).toBeGreaterThan(1);
  });

  it("never asks twice in one turn for what it has just been given", () => {
    const questions: Asked[] = [heard(1, "p1", "p2", "7", 1), ...(["4", "K", "J", "Q", "T"] as const).map((rank, i) => heard(i + 2, "p1", "p3", rank, 1))];
    const t = position({ hands: ["7S 7H 7D", "2S 9S JS", "3S 9H", "9C"], questions });
    stateOf(t).streak = questions.length;
    expect(thinks(t)).toEqual(new Set(["p3 7", "p4 7"]));
  });

  it("remembers everything once the pond is empty", () => {
    const dry = { hands: ["7S 7H 8S", "7D 8H 9S 9H", "7C 8C 9C", "8D 9D"], dry: "p4" };
    const later = ["2", "3", "5", "6", "T"].map((rank, i) => heard(i + 2, "p3", "p4", rank as Rank));
    // p4 has no sevens and hasn't fished since.
    const questions = [heard(1, "p1", "p4", "7"), ...later];
    expect([...thinks(position({ ...dry, questions }))].every((x) => x !== "p4 7")).toBe(true);
  });

  it("keeps quiet when it isn't its turn", () => {
    const t = position({ hands });
    expect(chooseMove(viewOf(t, "p2"), "p2", t.rng)).toBeNull();
    expect(chooseMove(viewOf(ask(t, "p2", "7"), "p1"), "p1", t.rng)).toBeNull();
  });
});

describe("whole games", () => {
  it("accounts for every card after every move, and keeps the turns right", () => {
    let games = 0;
    let thinking = 0;
    let moves = 0;
    for (const people of [2, 3, 4, 5, 6]) {
      for (let seed = 1; seed <= 30; seed++) {
        const t = table({ people, seed: seed * 17 + people, gameNo: seed });
        while (!t.over) {
          const s = stateOf(t);
          count(s);
          const [id] = rules.waiting(s);
          if (!id) {
            t.pass();
            continue;
          }
          // Nobody is ever stuck: whoever's turn it is has something to ask, and somebody to ask it.
          const view = viewOf(t, id);
          if (!view.mine!.ranks.length || !view.mine!.targets.some((x) => x.ok)) throw new Error(`${id} can't do anything at ${t.step}`);
          // Nobody sits there without cards while there are any to fish.
          if (s.pond.length && Object.values(s.hands).some((h) => !h.length)) throw new Error(`an empty hand at ${t.step}`);
          const start = performance.now();
          const move = chooseMove(view, id, t.rng);
          thinking += performance.now() - start;
          moves++;
          t.move(id, move);
        }
        const s = stateOf(t);
        count(s);
        expect(s.pond).toEqual([]);
        expect(Object.values(s.hands).flat()).toEqual([]);
        expect(t.table.results!.places.reduce((sum, p) => sum + p.score!, 0)).toBe(13);
        // Whoever got what they wanted asked again, unless they had nothing left to ask with.
        s.questions.slice(1).forEach((q, i) => {
          const before = s.questions[i];
          if (before.got === 0 && before.drew !== "match") expect(q.asker).not.toBe(before.asker);
        });
        games++;
      }
    }
    expect(games).toBe(150);
    expect(thinking / moves).toBeLessThan(5);
  }, 30_000);

  /** Every way a card can be written down: "QD", "queen of diamonds". */
  const CARDS = new RegExp(pack().flatMap((c) => [c, cardName(c)]).join("|"), "g");
  /** What `me` may not see: the other hands and the pond, except cards that were shown to everybody. */
  const hiddenFrom = (s: State, me: PlayerId | null) => [...s.pond, ...s.order.filter((id) => id !== me).flatMap((id) => s.hands[id])].filter((c) => !s.shown.includes(c));

  it("never shows a screen a card it shouldn't see", () => {
    for (let seed = 1; seed <= 12; seed++) {
      const t = table({ people: 2 + (seed % 5), seed });
      while (!t.over) {
        const s = stateOf(t);
        for (const me of [null, ...s.order]) {
          const view = viewOf(t, me);
          const text = JSON.stringify(view);
          const told = new Set(text.match(CARDS));
          for (const card of hiddenFrom(s, me)) if (told.has(card) || told.has(cardName(card))) throw new Error(`${me ?? "the TV"} can see ${card} at ${t.step}`);
          expect(view.mine === undefined).toBe(me === null);
        }
        if (t.answer() === 0) t.pass();
      }
    }
  }, 30_000);

  it("shows only what was handed over in the open, or fished up to order", () => {
    const t = table({ seed: 12 });
    while (!t.over) {
      const q = viewOf(t).request;
      if (q && q.got !== null) {
        expect(q.cards).toHaveLength(q.got || (q.drew === "match" ? 1 : 0));
        expect(q.cards.every((c) => rankOf(c) === q.rank)).toBe(true);
      }
      if (t.answer() === 0) t.pass();
    }
  });

  it("shows exactly the same when the hidden cards are swapped round", () => {
    for (let seed = 1; seed <= 6; seed++) {
      const t = table({ people: 4, seed });
      while (!t.over) {
        const s = stateOf(t);
        for (const me of [null, ...s.order]) {
          const pool = shuffle([...s.pond, ...s.order.filter((id) => id !== me).flatMap((id) => s.hands[id])], t.rng);
          const deal = (n: number) => pool.splice(0, n);
          const hands = Object.fromEntries(s.order.map((id) => [id, id === me ? s.hands[id] : deal(s.hands[id].length)]));
          const other: State = { ...s, hands, pond: deal(s.pond.length), fresh: me && s.fresh[me] ? { [me]: s.fresh[me] } : {} };
          expect(rules.view(other, me, t.info())).toEqual(rules.view(s, me, t.info()));
        }
        if (t.answer() === 0) t.pass();
      }
    }
  }, 30_000);
});
