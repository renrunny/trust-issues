/** Thirty-One: the rules in docs/TABLES.md, one by one, and then a few hundred games. */

import { describe, expect, it } from "vitest";
import { pack, type Card } from "@/cards/cards";
import { pickOne, seededRng, shuffle } from "@/game/rng";
import { knockLevel } from "@/games/thirty-one/bot";
import { MOST_ROUNDS } from "@/games/thirty-one/engine";
import meta from "@/games/thirty-one/meta";
import rules, { type Move, type State, type View } from "@/games/thirty-one/rules";
import { pointsOf, valueOf, worthOf, worthWith } from "@/games/thirty-one/worth";
import type { Options, PlayerId } from "@/hub/contract";
import { pocketMeta } from "@/hub/facts";
import { TestTable } from "../hub/harness";

const cards = (text: string): Card[] => text.split(" ").filter(Boolean);
const table = (people = 4, options: Options = {}, seed = 1, gameNo = 1) => new TestTable(meta, rules, { people, bots: 0, seed, options, gameNo });
const stateOf = (t: TestTable) => t.table.state as State;
const viewOf = (t: TestTable, me: PlayerId | null) => t.view(me).view as View;
const mineOf = (t: TestTable, me: PlayerId) => viewOf(t, me).mine!;
const newsOf = (t: TestTable) => stateOf(t).news.map((x) => x.text);
const allCards = (s: State) => [...Object.values(s.hands).flat(), ...s.stock, ...s.pile];
const wholePack = pack().sort().join(" ");
const refusal = (t: TestTable, me: PlayerId, move: Move) => {
  const before = JSON.stringify(t.table.state);
  const res = t.move(me, move, { quiet: true });
  if (!res.ok) expect(JSON.stringify(t.table.state)).toBe(before);
  return res.ok ? null : res.message;
};

interface Spot {
  /** The turned-up card. */
  top?: Card;
  /** The next cards from the stock, first one first. */
  next?: string;
  options?: Options;
  change?: Partial<State>;
}

/** A table in the middle of a hand with these cards. The last player deals, so Ana starts unless `change` says otherwise. */
function spot(hands: string[], { top = "2C", next = "", options = {}, change = {} }: Spot = {}): TestTable {
  const t = table(hands.length, options);
  const s = stateOf(t);
  const held = Object.fromEntries(hands.map((h, i) => [`p${i + 1}`, cards(h)]));
  const first = cards(next);
  const used = [...Object.values(held).flat(), top, ...first];
  expect(new Set(used).size, "a card is used twice in this test").toBe(used.length);
  Object.assign(s, {
    phase: "draw",
    beat: 100,
    dealer: `p${hands.length}`,
    turn: "p1",
    turns: hands.length,
    hands: held,
    pile: [top],
    stock: [...pack().filter((c) => !used.includes(c)), ...first.reverse()],
    ...change,
  } satisfies Partial<State>);
  t.table.clock = null;
  return t;
}

const stock = (t: TestTable, me: PlayerId) => t.move(me, { type: "draw", from: "stock" });
const take = (t: TestTable, me: PlayerId) => t.move(me, { type: "draw", from: "pile" });
const toss = (t: TestTable, me: PlayerId, card: Card) => t.move(me, { type: "discard", card });
const knock = (t: TestTable, me: PlayerId) => t.move(me, { type: "knock" });

/** Draws from the stock and throws the same card away, so that the hand stays what it was. */
function idle(t: TestTable, me: PlayerId): void {
  stock(t, me);
  toss(t, me, mineOf(t, me).drawn!);
}

/** `who` knocks, and everybody else keeps what they have. */
function knockAndShow(t: TestTable, who: PlayerId): View {
  knock(t, who);
  t.pass();
  while (stateOf(t).phase === "draw") idle(t, stateOf(t).turn);
  expect(stateOf(t).phase).toBe("show");
  return viewOf(t, null);
}

/** The same for hands and lives of your choice. Ana knocks. */
function knockTable(hands: string[], lives: number[]): TestTable {
  const t = spot(hands, { change: { lives: Object.fromEntries(lives.map((n, i) => [`p${i + 1}`, n])) } });
  knockAndShow(t, "p1");
  return t;
}

const lostIn = (view: View) => Object.fromEntries(view.summary!.rows.map((r) => [r.id, r.lost]));

/* ------------------------------------------------------------------ */

describe("what a hand is worth", () => {
  it("counts aces 11, court cards 10 and the rest their number", () => {
    expect(cards("AS KS QS JS TS 9S 5S 2S").map(pointsOf)).toEqual([11, 10, 10, 10, 10, 9, 5, 2]);
  });

  it.each([
    ["AS KS QS", 31],
    ["AH TH JH", 31],
    ["2S 3S 4S", 9],
    ["AS KH QD", 11],
    ["KS QH 9H", 19],
    ["5S 5H KD", 10],
    ["7S 7H 7D", 30.5],
    ["AS AH AD", 30.5],
    ["2S 2H 2D", 30.5],
    ["2S 3H 4D", 4],
  ])("%s is worth %d", (hand, value) => {
    expect(valueOf(cards(hand))).toBe(value);
    expect(worthOf(cards(hand)).value).toBe(value);
  });

  it("says why, and which cards count", () => {
    expect(worthOf(cards("KS QH 9H"))).toEqual({ value: 19, short: "19", text: "19 in hearts", suit: "H", cards: ["QH", "9H"] });
    expect(worthOf(cards("6S 6H 6D"))).toEqual({ value: 30.5, short: "30½", text: "30½ with three sixes", suit: null, cards: cards("6S 6H 6D") });
    expect(worthOf(cards("KH KD 2C"))).toMatchObject({ text: "10 in hearts", cards: ["KH"] });
  });

  it("knows the best that can be made with one more card", () => {
    expect(worthWith(cards("KS QS 3H"), "AS").text).toBe("31 in spades");
    expect(worthWith(cards("8S 8H 3C"), "8D").value).toBe(30.5);
    // The new card has to stay, so one of the three spades has to go.
    expect(worthWith(cards("9S 8S 7S"), "2H").value).toBe(17);
  });
});

describe("the deal", () => {
  it.each([2, 3, 4, 5, 6, 7, 8])("gives %i players three cards each and turns one up", (people) => {
    const s = stateOf(table(people));
    expect(Object.values(s.hands).map((h) => h.length)).toEqual(Array(people).fill(3));
    expect(s.pile).toHaveLength(1);
    expect(s.stock).toHaveLength(52 - 3 * people - 1);
    expect(allCards(s).sort().join(" ")).toBe(wholePack);
    expect(Object.values(s.lives)).toEqual(Array(people).fill(3));
  });

  it("is watched for two seconds, and then the player to the left of the dealer starts", () => {
    const t = table(4, {}, 1, 3);
    expect(viewOf(t, null)).toMatchObject({ phase: "deal", dealer: "p3", turn: null });
    expect(t.table.clock!.total).toBe(2000);
    expect(refusal(t, "p4", { type: "knock" })).toMatch(/still going round/);
    t.pass();
    expect(viewOf(t, null)).toMatchObject({ phase: "draw", turn: "p4", next: "p1", round: 1 });
    expect(t.table.clock).toBeNull();
  });

  it("moves on to the next dealer with every hand", () => {
    const t = spot(["KS QS 2H", "9H 8H 2D", "KD QD 2S", "3S 4H 5D"]);
    knockAndShow(t, "p1");
    expect(viewOf(t, null).summary!.nextDealer).toBe("p1");
    t.pass();
    expect(viewOf(t, null)).toMatchObject({ phase: "deal", handNo: 2, dealer: "p1", knock: null, summary: null });
    expect(allCards(stateOf(t)).sort().join(" ")).toBe(wholePack);
  });
});

describe("a turn", () => {
  const HANDS = ["KS QS 3H", "9H 8H 2D", "KD QD 2S"];

  it("takes a card from the stock, and doesn't end before one is thrown away", () => {
    const t = spot(HANDS, { next: "7S" });
    const before = t.step;
    stock(t, "p1");
    expect(t.step).not.toBe(before);
    expect(viewOf(t, null)).toMatchObject({ phase: "discard", turn: "p1", next: "p2", top: "2C" });
    expect(viewOf(t, null).players.p1.cards).toBe(4);
    expect(mineOf(t, "p1")).toMatchObject({ hand: cards("KS QS 7S 3H"), drawn: "7S", stuck: null, legal: cards("KS QS 7S 3H"), why: null });
    toss(t, "p1", "3H");
    expect(viewOf(t, null)).toMatchObject({ phase: "draw", turn: "p2", top: "3H", discards: 2 });
    expect(stateOf(t).hands.p1.sort()).toEqual(cards("7S KS QS"));
  });

  it("can throw the card from the stock straight away again", () => {
    const t = spot(HANDS, { next: "7D" });
    stock(t, "p1");
    toss(t, "p1", "7D");
    expect(viewOf(t, null).top).toBe("7D");
    expect(stateOf(t).hands.p1.sort()).toEqual(cards("3H KS QS"));
  });

  it("can take the turned-up card, but has to keep it", () => {
    const t = spot(HANDS, { top: "9S" });
    take(t, "p1");
    expect(viewOf(t, null)).toMatchObject({ top: null, discards: 0, last: { kind: "take", who: "p1", card: "9S" } });
    const mine = mineOf(t, "p1");
    expect(mine).toMatchObject({ drawn: "9S", stuck: "9S", legal: cards("KS QS 3H") });
    expect(mine.why).toMatch(/keep it/);
    expect(refusal(t, "p1", { type: "discard", card: "9S" })).toBe(mine.why);
    toss(t, "p1", "3H");
    expect(viewOf(t, null).players.p1.holds).toEqual(["9S"]);
  });

  it("lets a card go that was taken from the discards in an earlier turn", () => {
    const t = spot(["KS QS 3H", "9H 8H 2D"], { top: "4S" });
    take(t, "p1");
    toss(t, "p1", "3H");
    idle(t, "p2");
    stock(t, "p1");
    toss(t, "p1", "4S");
    expect(viewOf(t, null).players.p1.holds).toEqual([]);
    expect(viewOf(t, null).top).toBe("4S");
  });

  it("goes in the right order, and says what is wrong", () => {
    const t = spot(HANDS);
    expect(refusal(t, "p2", { type: "draw", from: "stock" })).toMatch(/isn't your turn/);
    expect(refusal(t, "p1", { type: "discard", card: "KS" })).toMatch(/Take a card first/);
    stock(t, "p1");
    expect(refusal(t, "p1", { type: "draw", from: "pile" })).toMatch(/already taken a card/);
    expect(refusal(t, "p1", { type: "knock" })).toMatch(/instead of taking a card/);
    expect(refusal(t, "p1", { type: "discard", card: "9H" })).toMatch(/don't have that card/);
    expect(refusal(t, "p2", { type: "discard", card: "9H" })).toMatch(/isn't your turn/);
  });

  it("says what everybody could see, and nothing about the card from the stock", () => {
    const t = spot(HANDS, { top: "9S", next: "7D" });
    take(t, "p1");
    toss(t, "p1", "3H");
    stock(t, "p2");
    expect(newsOf(t).slice(-3)).toEqual(["{p1} takes the nine of spades.", "{p1} lets go of the three of hearts.", "{p2} draws from the stock."]);
    expect(viewOf(t, "p1").last).toMatchObject({ kind: "draw", who: "p2", card: null });
    expect(viewOf(t, null).prompt).toBe("{p2} is throwing a card away.");
    expect(viewOf(t, "p2").prompt).toBe("Throw one card away.");
    expect(viewOf(t, "p3").prompt).toBe("{p2} is throwing a card away. You are next.");
  });

  it("shuffles the discards when the stock is used up, and leaves the top card", () => {
    const t = spot(["KS QS 3H", "9H 8H 2D"]);
    const s = stateOf(t);
    s.pile = [...s.stock.slice(1), "2C"];
    s.stock = s.stock.slice(0, 1);
    const [last] = s.stock;
    stock(t, "p1");
    expect(viewOf(t, null).stock).toBe(0);
    toss(t, "p1", last);
    expect(viewOf(t, null)).toMatchObject({ top: last, discards: 1, stock: 45 });
    expect(allCards(stateOf(t)).sort().join(" ")).toBe(wholePack);
    expect(newsOf(t).at(-1)).toMatch(/discards are shuffled/);
  });
});

describe("what a phone is told", () => {
  it("knows the hand's value, and whether the turned-up card would help", () => {
    const t = spot(["KS QS 3H", "9H 8H 2D"], { top: "5S" });
    expect(mineOf(t, "p1")).toMatchObject({
      worth: { value: 20, suit: "S", text: "20 in spades" },
      canDraw: true,
      canKnock: true,
      whyNoKnock: null,
      pile: { card: "5S", gain: 5, helps: true, text: "Makes 25 in spades.", worth: { value: 25 } },
      legal: null,
      after: null,
    });
    // Not my turn: nothing to take and nothing to press.
    expect(viewOf(t, "p2").prompt).toBe("It is {p1}'s turn. You are next.");
    expect(mineOf(t, "p2")).toMatchObject({ worth: { value: 17 }, canDraw: false, canKnock: false, pile: null });
    expect(mineOf(t, "p2").whyNoKnock).toMatch(/isn't your turn/);
  });

  it("says so when the turned-up card is no good", () => {
    const t = spot(["KS QS 9S", "9H 8H 2D"], { top: "5D" });
    expect(mineOf(t, "p1").pile).toMatchObject({ gain: -9, helps: false, text: "Doesn't help you." });
  });

  it("knows what is left after every throw", () => {
    const t = spot(["KS QS 3H", "9H 8H 2D"], { next: "AH" });
    stock(t, "p1");
    const { after, best, worth } = mineOf(t, "p1");
    expect(Object.fromEntries(Object.entries(after!).map(([card, w]) => [card, w.value]))).toEqual({ KS: 14, QS: 14, AH: 20, "3H": 20 });
    expect(best).toEqual(["AH", "3H"]);
    expect(worth.text).toBe("20 in spades");
  });

  it("shows nobody else's hand, and none at all on the TV", () => {
    const t = spot(["KS QS 3H", "9H 8H 2D"]);
    expect(viewOf(t, null).mine).toBeUndefined();
    expect(JSON.stringify(viewOf(t, "p2"))).not.toMatch(/KS|QS|3H/);
  });
});

describe("a knock", () => {
  const HANDS = ["KS QS 3H", "9H 8H 2D", "KD QD 2S", "3S 4H 5D"];

  it("gives everybody else exactly one more turn, and then all hands go up", () => {
    const t = spot(HANDS, { change: { turn: "p2" } });
    knock(t, "p2");
    expect(viewOf(t, null)).toMatchObject({ phase: "knock", turn: null, knock: { who: "p2", forced: false, left: ["p3", "p4", "p1"], turnsLeft: 3 } });
    expect(t.table.clock!.total).toBe(1600);
    expect(rules.waiting(stateOf(t))).toEqual([]);
    expect(newsOf(t).at(-1)).toBe("{p2} knocks. One last turn for everybody else.");
    t.pass();
    for (const [i, id] of ["p3", "p4", "p1"].entries()) {
      expect(viewOf(t, null)).toMatchObject({ phase: "draw", turn: id, next: ["p4", "p1", null][i], knock: { turnsLeft: 3 - i } });
      expect(viewOf(t, null).players[id].lastTurn).toBe("now");
      expect(mineOf(t, id).lastTurn).toBe(true);
      expect(viewOf(t, id).prompt).toBe("Your last turn. Take a card.");
      idle(t, id);
      if (i < 2) expect(viewOf(t, null).players[id].lastTurn).toBe("done");
    }
    expect(viewOf(t, null)).toMatchObject({ phase: "show", knock: { left: [], turnsLeft: 0 } });
    expect(t.table.clock!.total).toBe(8000);
  });

  it("is only possible once, and binds the one who knocked", () => {
    const t = spot(HANDS);
    knock(t, "p1");
    expect(refusal(t, "p2", { type: "draw", from: "stock" })).toMatch(/isn't your turn/);
    t.pass();
    expect(refusal(t, "p2", { type: "knock" })).toMatch(/already knocked/);
    expect(mineOf(t, "p2")).toMatchObject({ canKnock: false, canDraw: true });
    expect(refusal(t, "p1", { type: "draw", from: "stock" })).toMatch(/You have knocked/);
    idle(t, "p2");
    expect(refusal(t, "p2", { type: "draw", from: "stock" })).toMatch(/had your last turn/);
  });

  it("costs the lowest hand a life", () => {
    // 20, 17, 20 and 5: Dee pays.
    const view = knockAndShow(spot(HANDS), "p1");
    expect(view.summary).toMatchObject({ reason: "knock", line: "{p4} has the lowest hand, 5, and loses a life.", winners: [], knocker: "p1", counts: true });
    expect(lostIn(view)).toEqual({ p1: 0, p2: 0, p3: 0, p4: 1 });
    expect(view.players.p4).toMatchObject({ lives: 2, total: 5 });
    expect(view.summary!.rows.map((r) => [r.id, r.worth.value])).toEqual([["p1", 20], ["p3", 20], ["p2", 17], ["p4", 5]]);
    expect(view.summary!.rows[3]).toMatchObject({ cards: cards("3S 4H 5D"), lowest: true, knocked: false, lost: 1, lives: 2, out: false });
  });

  it("costs everybody who shares the lowest hand a life", () => {
    // 20, 9, 9 and 25.
    const view = knockAndShow(spot(["KS QS 3H", "9H 2D 3C", "9D 2S 4C", "KC QC 5C"]), "p1");
    expect(lostIn(view)).toEqual({ p1: 0, p2: 1, p3: 1, p4: 0 });
    expect(view.summary!.line).toBe("{p2} and {p3} share the lowest hand, 9, and lose a life each.");
  });

  it("costs the one who knocked two lives if they are the lowest", () => {
    const view = knockAndShow(spot(["3S 4H 5D", "9H 8H 2D", "KD QD 2S"]), "p1");
    expect(lostIn(view)).toEqual({ p1: 2, p2: 0, p3: 0 });
    expect(view.summary!.line).toBe("{p1} knocked with the lowest hand, 5. That costs two lives.");
    expect(view.players.p1.lives).toBe(1);
  });

  it("costs them two and the others one if they share it", () => {
    // 9, 9 and 20.
    const view = knockAndShow(spot(["9S 4H 5D", "9H 6D 2D", "KD QD 2S"]), "p1");
    expect(lostIn(view)).toEqual({ p1: 2, p2: 1, p3: 0 });
    expect(view.summary!.line).toBe("{p1} knocked, but shares the lowest hand, 9, with {p2}. Two lives for {p1}, one for {p2}.");
  });

  it("counts three of a kind between 30 and 31", () => {
    const view = knockAndShow(spot(["KS QS JS", "7S 7H 7D"]), "p1");
    expect(lostIn(view)).toEqual({ p1: 2, p2: 0 });
    expect(view.players.p2.total).toBe(30.5);
    expect(view.summary!.rows[0].worth.text).toBe("30½ with three sevens");
  });

  it("tells the other one of two players by name", () => {
    const t = spot(["KS QS 3H", "9H 8H 2D"]);
    knock(t, "p1");
    expect(newsOf(t).at(-1)).toBe("{p1} knocks. One last turn for {p2}.");
    expect(viewOf(t, "p1").prompt).toBe("You knocked. One last turn for {p2}.");
    expect(viewOf(t, "p2").prompt).toBe("{p1} knocked. You get one last turn.");
    expect(viewOf(t, null).prompt).toBe("{p1} knocked. One last turn for {p2}.");
  });

  it("is a bold one if nobody has taken a card yet", () => {
    const t = spot(HANDS, { change: { turns: 0 } });
    knock(t, "p1");
    expect(newsOf(t).at(-1)).toBe("{p1} knocks before anybody has taken a card. One last turn for everybody else.");
  });

  it("lets the other one of two players take back what they have just thrown", () => {
    const t = spot(["KS 5S 4H", "9H 8H 2D"], { next: "TD" });
    stock(t, "p1");
    toss(t, "p1", "5S");
    knock(t, "p2");
    t.pass();
    expect(mineOf(t, "p1").pile).toMatchObject({ card: "5S", helps: true });
    take(t, "p1");
    expect(mineOf(t, "p1").legal).not.toContain("5S");
  });

  it("tells every phone what it meant for its owner", () => {
    // 5 for the one who knocked, then 17 and 20.
    const alone = knockTable(["3S 4H 5D", "9H 8H 2D", "KD QD 2S"], [3, 3, 3]);
    expect(["p1", "p2", "p3"].map((id) => viewOf(alone, id).prompt)).toEqual(["You knocked, and you have the lowest hand, 5. You lose two lives.", "You are safe with 17.", "You are safe with 20."]);
    expect(viewOf(alone, null).prompt).toBe(viewOf(alone, null).summary!.line);
    // 9, 9 and 20, and the last life for Bo.
    const shared = knockTable(["9S 4H 5D", "9H 6D 2D", "KD QD 2S"], [3, 1, 3]);
    expect(viewOf(shared, "p1").prompt).toBe("You knocked, and you share the lowest hand, 9. You lose two lives.");
    expect(viewOf(shared, "p2").prompt).toBe("You share the lowest hand, 9. That was your last life.");
    const other = knockTable(["KS QS 3H", "9H 8H 2D"], [3, 3]);
    expect(viewOf(other, "p2").prompt).toBe("You have the lowest hand, 17. You lose a life.");
  });

  it("says who is down to one life", () => {
    const one = knockTable(["3S 4H 5D", "9H 8H 2D", "KD QD 2S"], [3, 1, 3]);
    // Bo had only one before, so that is no news.
    expect(viewOf(one, null).summary!.note).toBe("{p1} is down to one life.");
    expect(newsOf(one).at(-1)).toBe("{p1} is down to one life.");
    const two = knockTable(["9S 4H 5D", "9H 6D 2D", "KD QD 2S"], [3, 2, 3]);
    expect(viewOf(two, null).summary!.note).toBe("{p1} and {p2} are down to one life.");
    expect(viewOf(knockTable(HANDS, [3, 3, 3, 3]), null).summary!.note).toBeNull();
  });

  it("leaves more time to read more hands", () => {
    const hands = ["KS QS 3H", "9H 8H 2D", "KD QD 2S", "3S 4H 5D", "4S 5H 6D", "5S 6H 7D", "6S 7H 8D", "7S JH 9D"];
    const t = knockTable(hands, hands.map(() => 3));
    expect(t.table.clock!.total).toBe(10_000);
    expect(viewOf(t, null).summary!.rows).toHaveLength(8);
  });
});

describe("thirty-one", () => {
  it("ends the hand at once and costs everybody else a life", () => {
    const t = spot(["KS QS 3H", "9H 8H 2D", "KD QD 2S"], { top: "AS" });
    take(t, "p1");
    // Four cards are not a hand yet.
    expect(viewOf(t, null).phase).toBe("discard");
    expect(mineOf(t, "p1").after!["3H"].value).toBe(31);
    toss(t, "p1", "3H");
    const view = viewOf(t, null);
    expect(view).toMatchObject({ phase: "show", summary: { reason: "31", winners: ["p1"], dealt: false, knocker: null, line: "{p1} has 31. Everybody else loses a life." } });
    expect(lostIn(view)).toEqual({ p1: 0, p2: 1, p3: 1 });
    expect(view.summary!.rows.every((r) => !r.lowest)).toBe(true);
    expect(viewOf(t, "p1").prompt).toBe("You have 31, and nothing beats that.");
    expect(viewOf(t, "p2").prompt).toBe("{p1} has 31. You lose a life.");
    expect(stateOf(t).news.at(-1)!.sound).toBe("big");
  });

  it("doesn't win if the wrong card is thrown", () => {
    const t = spot(["KS QS 3H", "9H 8H 2D"], { next: "AS" });
    stock(t, "p1");
    toss(t, "p1", "QS");
    expect(viewOf(t, null)).toMatchObject({ phase: "draw", turn: "p2" });
  });

  it("cuts the last turns short, and the knock costs no extra", () => {
    const t = spot(["2S 4H 5D", "KS QS 3H", "KD QD 2H"], { top: "AS" });
    knock(t, "p1");
    t.pass();
    take(t, "p2");
    toss(t, "p2", "3H");
    const view = viewOf(t, null);
    expect(view).toMatchObject({ phase: "show", knock: { left: [] }, summary: { reason: "31", winners: ["p2"], knocker: "p1" } });
    expect(lostIn(view)).toEqual({ p1: 1, p2: 0, p3: 1 });
  });

  it("can be dealt", () => {
    const t = spot(["9H 8H 2D", "AS KS QS", "KD QD 2S"], { change: { phase: "deal", turns: 0 } });
    // The TV says nothing before everybody may see it.
    expect(JSON.stringify(viewOf(t, null))).not.toContain("31");
    t.skip();
    const view = viewOf(t, null);
    expect(view).toMatchObject({ phase: "show", summary: { reason: "31", winners: ["p2"], dealt: true } });
    expect(view.summary!.line).toMatch(/^{p2} has 31 straight from the deal/);
    expect(lostIn(view)).toEqual({ p1: 1, p2: 0, p3: 1 });
  });

  it("can be dealt to several people at once", () => {
    const two = spot(["AH KH QH", "AS KS QS", "KD QD 2S"], { change: { phase: "deal", turns: 0 } });
    two.skip();
    expect(lostIn(viewOf(two, null))).toEqual({ p1: 0, p2: 0, p3: 1 });
    expect(viewOf(two, null).summary!.line).toBe("{p1} and {p2} have 31 straight from the deal, without lifting a finger. {p3} loses a life.");
    const both = spot(["AH KH QH", "AS KS QS"], { change: { phase: "deal", turns: 0 } });
    both.skip();
    expect(lostIn(viewOf(both, null))).toEqual({ p1: 0, p2: 0 });
    both.pass();
    expect(viewOf(both, null)).toMatchObject({ phase: "deal", handNo: 2 });
  });
});

describe("nobody knocks", () => {
  /** Everybody draws and throws the same card away again until something else happens. */
  function idleUntil(t: TestTable, done: (s: State) => boolean): void {
    for (let i = 0; i < 1000 && !done(stateOf(t)); i++) idle(t, stateOf(t).turn);
    expect(done(stateOf(t))).toBe(true);
  }

  it("makes the next player knock after twelve rounds, and says so", () => {
    const t = spot(["KS QS 3H", "9H 8H 2D", "KD QD 2S"], { change: { turns: 0 } });
    idleUntil(t, (s) => s.turns === 3 * (MOST_ROUNDS - 1));
    expect(viewOf(t, null)).toMatchObject({ round: 12, maxRounds: 12, mustKnock: "p1", turn: "p1" });
    expect(newsOf(t).at(-1)).toBe("Last time round. If nobody knocks now, {p1} has to.");
    idleUntil(t, (s) => s.phase !== "draw");
    expect(viewOf(t, null)).toMatchObject({ phase: "knock", knock: { who: "p1", forced: true, left: ["p2", "p3"] }, round: 12 });
    expect(newsOf(t).at(-1)).toBe("12 times round and not one knock, so {p1} has to. One last turn for everybody else.");
    expect(viewOf(t, "p1").prompt).toBe("Nobody knocked, so you had to. One last turn for everybody else.");
    expect(viewOf(t, "p2").prompt).toBe("{p1} had to knock. You get one last turn.");
    expect(allCards(stateOf(t)).sort().join(" ")).toBe(wholePack);
    t.pass();
    idle(t, "p2");
    idle(t, "p3");
    expect(viewOf(t, null).phase).toBe("show");
  });

  it("leaves it at that if somebody knocks in the last round", () => {
    const t = spot(["KS QS 3H", "9H 8H 2D"], { change: { turns: 2 * (MOST_ROUNDS - 1) } });
    idle(t, "p1");
    knock(t, "p2");
    expect(viewOf(t, null).knock).toMatchObject({ who: "p2", forced: false, left: ["p1"] });
  });
});

describe("the end of the match", () => {
  const lives = (...n: number[]) => Object.fromEntries(n.map((x, i) => [`p${i + 1}`, x]));

  it("comes with the first player who is out, after everybody has seen the hands", () => {
    const t = spot(["KS QS 3H", "9H 8H 2D", "3S 4H 5D"], { change: { lives: lives(2, 3, 1) } });
    const view = knockAndShow(t, "p1");
    expect(view.summary).toMatchObject({ nextDealer: null, line: "{p3} has the lowest hand, 5, and loses a life." });
    expect(view.summary!.rows.at(-1)).toMatchObject({ id: "p3", lives: 0, out: true });
    expect(newsOf(t).at(-1)).toBe("{p3} has no lives left, so that was the last hand.");
    expect(view.summary!.note).toBe(newsOf(t).at(-1));
    expect(t.over).toBe(false);
    t.pass();
    expect(t.over).toBe(true);
    expect(t.table.results).toEqual({
      places: [
        { id: "p2", place: 1, score: 3 },
        { id: "p1", place: 2, score: 2 },
        { id: "p3", place: 3, score: 0 },
      ],
      headline: "Bo wins with 3 lives left",
    });
    expect(viewOf(t, null).summary).not.toBeNull();
  });

  it("is decided by all the hands shown if lives are equal", () => {
    // Before this hand 60 to 62, and now 20 against 17: Ana has 80, Bo has 79.
    const t = spot(["KS QS 3H", "9H 8H 2D", "3S 4H 5D"], { change: { lives: lives(2, 2, 1), totals: { p1: 60, p2: 62, p3: 90 } } });
    knockAndShow(t, "p1");
    t.pass();
    expect(t.table.results).toMatchObject({ headline: "Ana wins with 2 lives and the better hands", places: [{ id: "p1", place: 1 }, { id: "p2", place: 2 }, { id: "p3", place: 3 }] });
    expect(newsOf(t).at(-1)).toBe("{p1} wins with 2 lives and the better hands.");
  });

  it("is shared if those are equal too", () => {
    const t = spot(["KS QS 3H", "9H 8H 2D", "3S 4H 5D"], { change: { lives: lives(2, 2, 1), totals: { p1: 60, p2: 63, p3: 90 } } });
    knockAndShow(t, "p1");
    t.pass();
    expect(t.table.results).toMatchObject({ headline: "Ana and Bo share the win with 2 lives each", places: [{ place: 1 }, { place: 1 }, { place: 3 }] });
    expect(newsOf(t).at(-1)).toBe("{p1} and {p2} share the win with 2 lives each.");
  });

  it("never takes more lives than somebody has", () => {
    const view = knockAndShow(spot(["3S 4H 5D", "9H 8H 2D", "KD QD 2S"], { change: { lives: lives(1, 3, 3) } }), "p1");
    expect(lostIn(view)).toEqual({ p1: 1, p2: 0, p3: 0 });
    expect(view.players.p1.lives).toBe(0);
    expect(view.summary!.line).toBe("{p1} knocked with the lowest hand, 5. That costs the last life.");
  });

  it.each(["first", "last"])("doesn't count a hand that would put everybody out at once (%s)", (end) => {
    const t = spot(["9S 4H 5D", "9H 6D 2D"], { options: { end }, change: { lives: lives(2, 1), totals: { p1: 40, p2: 41 }, end: end as State["end"] } });
    const view = knockAndShow(t, "p1");
    expect(view.summary).toMatchObject({ counts: false, nextDealer: "p1" });
    expect(view.summary!.line).toMatch(/doesn't count/);
    expect(viewOf(t, "p2").prompt).toBe("Everybody has the same, so this hand doesn't count.");
    expect(view.summary!.note).toBeNull();
    expect(lostIn(view)).toEqual({ p1: 0, p2: 0 });
    expect(view.players).toMatchObject({ p1: { lives: 2, total: 40 }, p2: { lives: 1, total: 41 } });
    t.pass();
    expect(viewOf(t, null)).toMatchObject({ phase: "deal", handNo: 2 });
  });

  it("with one left standing: whoever is out watches the rest", () => {
    const t = spot(["KS QS 3H", "9H 8H 2D", "3S 4H 5D"], { options: { end: "last" }, change: { end: "last", lives: lives(2, 3, 1), dealer: "p2", turn: "p1" } });
    const view = knockAndShow(t, "p1");
    expect(newsOf(t).at(-1)).toBe("{p3} is out.");
    // Cy would have dealt next, but is out.
    expect(view.summary!.nextDealer).toBe("p1");
    t.pass();
    const s = stateOf(t);
    expect(viewOf(t, "p3").prompt).toBe("{p1} is dealing.");
    expect(s.hands.p3).toEqual([]);
    expect(allCards(s).sort().join(" ")).toBe(wholePack);
    expect(viewOf(t, "p3").mine).toBeUndefined();
    expect(viewOf(t, null).players.p3).toMatchObject({ cards: 0, out: true, lastTurn: null });
    expect(refusal(t, "p3", { type: "knock" })).toMatch(/no lives left/);
    t.pass();
    expect(viewOf(t, null)).toMatchObject({ turn: "p2", next: "p1" });
  });

  it("with one left standing: places follow how long people lasted", () => {
    const t = spot(["KS QS 3H", "3S 4H 5D", "", ""], {
      options: { end: "last" },
      change: { end: "last", handNo: 7, dealer: "p2", lives: lives(1, 1, 0, 0), outIn: { p3: 4, p4: 6 }, totals: { p1: 90, p2: 80, p3: 70, p4: 60 } },
    });
    knockAndShow(t, "p1");
    expect(newsOf(t).at(-1)).toBe("{p2} is out. Only {p1} is left.");
    t.pass();
    expect(t.table.results!.headline).toBe("Ana is the last one left");
    expect(t.table.results!.places.map((p) => [p.id, p.place])).toEqual([["p1", 1], ["p2", 2], ["p4", 3], ["p3", 4]]);
  });
});

describe("the clock", () => {
  it("doesn't run during turns unless the host chose one", () => {
    const t = table();
    t.pass();
    expect(t.table.clock).toBeNull();
    const timed = table(4, { clock: 25 });
    timed.pass();
    expect(timed.table.clock!.total).toBe(25_000);
    timed.now += 20_000;
    stock(timed, "p2");
    // Choosing what to throw gets a clock of its own.
    expect(timed.table.clock!.at - timed.now).toBe(25_000);
  });

  it("plays a whole turn for whoever is late, and never knocks for them", () => {
    const t = spot(["KS QS JS", "9H 8H 2D"], { next: "3D" });
    t.skip();
    expect(viewOf(t, null)).toMatchObject({ phase: "draw", turn: "p2", top: "3D", knock: null });
    expect(newsOf(t).slice(-3)).toEqual(["The table plays for {p1}.", "{p1} draws from the stock.", "{p1} throws away the three of diamonds."]);
    expect(stateOf(t).hands.p1.sort()).toEqual(cards("JS KS QS"));
  });

  it("throws the worst card for somebody who only got half way", () => {
    const t = spot(["KS QS 3H", "9H 8H 2D"], { next: "9S" });
    stock(t, "p1");
    t.skip();
    expect(viewOf(t, null)).toMatchObject({ turn: "p2", top: "3H" });
  });

  it("gives every moment a label of its own", () => {
    const t = table(3, { end: "last" }, 9).play();
    expect(new Set(t.steps).size).toBe(t.steps.length);
  });
});

describe("the computer", () => {
  const ask = (t: TestTable, me: PlayerId, rng = () => 0.5) => rules.bot(viewOf(t, me), me, rng, t.info());

  it("takes the turned-up card if it is a good one, and leaves it if it isn't", () => {
    expect(ask(spot(["KS 4H 5D", "9H 8H 2D"], { top: "QS" }), "p1")).toEqual({ type: "draw", from: "pile" });
    expect(ask(spot(["8S 8H 3D", "9H 7H 2D"], { top: "8C" }), "p1")).toEqual({ type: "draw", from: "pile" });
    expect(ask(spot(["KS 4H 5D", "9H 8H 2D"], { top: "2C" }), "p1")).toEqual({ type: "draw", from: "stock" });
    // It would make one point more, but the stock usually does better than that.
    expect(ask(spot(["4S 5H 6D", "9H 8H 2D"], { top: "7C" }), "p1")).toEqual({ type: "draw", from: "stock" });
  });

  it("throws what hurts least, and always finishes a 31", () => {
    const t = spot(["KS QS 3H", "9H 8H 2D"], { next: "9S" });
    stock(t, "p1");
    expect(ask(t, "p1")).toEqual({ type: "discard", card: "3H" });
    const won = spot(["KS QS 7S", "9H 8H 2D"], { top: "AS" });
    take(won, "p1");
    expect(ask(won, "p1")).toEqual({ type: "discard", card: "7S" });
  });

  it("doesn't feed the next player if it makes no difference to itself", () => {
    // Either red four can go. The table saw Bo take two hearts, and then two diamonds.
    const hearts = spot(["KS QS 4H", "9H 8H 2D"], { next: "4D", change: { seen: { p1: [], p2: ["9H", "8H"] } } });
    stock(hearts, "p1");
    expect(ask(hearts, "p1")).toEqual({ type: "discard", card: "4D" });
    const diamonds = spot(["KS QS 4H", "9D 8D 2H"], { next: "4D", change: { seen: { p1: [], p2: ["9D", "8D"] } } });
    stock(diamonds, "p1");
    expect(ask(diamonds, "p1")).toEqual({ type: "discard", card: "4H" });
  });

  it("knocks with a good hand and not with a poor one", () => {
    expect(ask(spot(["KS QS 9S", "9H 8H 2D"]), "p1")).toEqual({ type: "knock" });
    expect(ask(spot(["KS 4H 5D", "9H 8H 2D"]), "p1")).not.toEqual({ type: "knock" });
  });

  it("wants more for a knock as the hand goes on, less with more people, and less with one life left", () => {
    const level = (people: number, turns: number, left = 3) => {
      const hands = ["KS QS 3H", "9H 8H 2D", "KD QD 2S", "3S 4H 5D"].slice(0, people);
      const t = spot(hands, { change: { turns, lives: Object.fromEntries(hands.map((_, i) => [`p${i + 1}`, i ? 3 : left])) } });
      return knockLevel(viewOf(t, "p1"), "p1");
    };
    expect(level(4, 8)).toBeGreaterThan(level(4, 0));
    expect(level(4, 0)).toBeLessThan(level(2, 0));
    expect(level(4, 0, 1)).toBeLessThan(level(4, 0));
    expect(level(2, 22)).toBeLessThan(30);
  });

  it("never knocks with next to nothing, however many people there are", () => {
    const hands = ["TS 6S 3H", "9H 8H 2D", "KD QD 2S", "3S 4H 5D", "4S 5H 6D", "5S 6H 7D", "6C 7H 8D", "7S JH 9D"];
    const t = spot(hands, { change: { turns: 0, lives: Object.fromEntries(hands.map((_, i) => [`p${i + 1}`, i ? 3 : 1])) } });
    expect(ask(t, "p1", () => 0)).toMatchObject({ type: "draw" });
    stateOf(t).hands.p1 = cards("TS 7C AS");
    expect(ask(t, "p1", () => 0)).toEqual({ type: "knock" });
  });

  it("beats people who press just anything", () => {
    let won = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const t = table(4, {}, seed, seed);
      while (!t.over) {
        const [id] = rules.waiting(stateOf(t));
        if (!id) t.pass();
        else if (id === "p1") t.move(id, ask(t, id, t.rng));
        else t.move(id, pickOne(movesFor(mineOf(t, id)), t.rng));
      }
      if (t.table.results!.places.find((p) => p.id === "p1")!.place === 1) won++;
    }
    // One in four would be luck.
    expect(won).toBeGreaterThan(40);
  });

  it("has nothing to say when it isn't its turn", () => {
    const t = spot(["KS QS 3H", "9H 8H 2D"]);
    expect(ask(t, "p2")).toBeNull();
    knock(t, "p1");
    expect(ask(t, "p2")).toBeNull();
  });
});

/** Everything a phone offers its owner right now. */
const movesFor = (mine: View["mine"]): Move[] => [
  ...(mine?.canDraw ? [{ type: "draw", from: "stock" } as const, { type: "draw", from: "pile" } as const] : []),
  ...(mine?.canKnock ? [{ type: "knock" } as const] : []),
  ...(mine?.legal ?? []).map((card) => ({ type: "discard", card }) as const),
];

/* ------------------------------------------------------------------ */

/** Every card in what is sent to a screen, wherever it stands. */
const cardsIn = (x: unknown): Card[] => (JSON.stringify(x).match(/"[2-9TJQKA][SHCD]"/g) ?? []).map((c) => c.slice(1, 3));

/** Nobody is sent a card that they couldn't see at a real table. */
function checkSecrets(t: TestTable): void {
  const s = stateOf(t);
  const shown = s.phase === "show" || s.phase === "over";
  const open = [...s.pile.slice(-1), ...Object.values(s.seen).flat(), ...(shown ? Object.values(s.hands).flat() : []), ...(s.last.card ? [s.last.card] : [])];
  for (const me of [null, ...s.order]) {
    const known = new Set([...open, ...(me ? s.hands[me] : [])]);
    const view = viewOf(t, me);
    for (const card of cardsIn(view)) if (!known.has(card)) throw new Error(`${me ?? "the TV"} is sent ${card} at ${t.step}`);
    if (!!view.mine !== (me !== null && s.hands[me].length > 0)) throw new Error(`${me ?? "the TV"} has the wrong kind of view at ${t.step}`);
  }
}

/** Shuffles all the cards `me` can't see among the places where they could be. */
function dealUnseenAgain(s: State, me: PlayerId | null, seed: number): State {
  const next = structuredClone(s);
  const others = s.order.filter((id) => id !== me);
  const secret = (id: PlayerId) => s.hands[id].filter((c) => !s.seen[id].includes(c));
  let pool = shuffle([...others.flatMap(secret), ...s.stock, ...s.pile.slice(0, -1)], seededRng(seed));
  const deal = (n: number) => {
    const out = pool.slice(0, n);
    pool = pool.slice(n);
    return out;
  };
  for (const id of others) next.hands[id] = [...s.seen[id], ...deal(secret(id).length)];
  if (s.drawn && s.turn !== me) next.drawn = s.drawn.from === "pile" ? s.drawn : { from: "stock", card: next.hands[s.turn].at(-1)! };
  next.stock = deal(s.stock.length);
  next.pile = [...deal(s.pile.length - 1), ...s.pile.slice(-1)];
  return next;
}

describe("whole games", () => {
  /** Plays a game to the end, calling `look` after every single move. */
  function run(t: TestTable, look: (t: TestTable) => void): TestTable {
    look(t);
    for (let i = 0; i < 6000 && !t.over; i++) {
      const id = rules.waiting(stateOf(t))[0];
      if (id) {
        t.move(id, rules.bot(viewOf(t, id), id, t.rng, t.info()));
      } else if (!t.pass()) throw new Error(`stuck at ${t.step}`);
      look(t);
    }
    expect(t.over).toBe(true);
    return t;
  }

  it("never lose or double a card or a life", () => {
    let knocks = 0;
    let wins = 0;
    for (let seed = 1; seed <= 160; seed++) {
      const people = 2 + (seed % 7);
      const end = seed % 5 ? "first" : "last";
      let before: Record<PlayerId, number> = {};
      const t = run(table(people, { end }, seed, seed), (now) => {
        const s = stateOf(now);
        const all = allCards(s);
        if (all.length !== 52 || new Set(all).size !== 52) throw new Error(`the pack is wrong at ${now.step}`);
        for (const id of s.order) {
          const size = s.phase === "discard" && s.turn === id ? 4 : 3;
          if (s.hands[id].length !== size && !(s.hands[id].length === 0 && s.lives[id] === 0)) throw new Error(`${id} has ${s.hands[id].length} cards at ${now.step}`);
        }
        if (s.phase === "deal") before = { ...s.lives };
        if (s.phase !== "show") return;
        // The rules once more, from the cards alone.
        const e = s.ending!;
        const hands = s.order.filter((id) => s.hands[id].length).map((id) => ({ id, value: valueOf(s.hands[id]) }));
        const least = Math.min(...hands.map((h) => h.value));
        const has31 = hands.some((h) => h.value === 31);
        if (has31) wins++;
        else knocks++;
        for (const { id, value } of hands) {
          const price = has31 ? Number(value !== 31) : value > least ? 0 : e.knocker === id ? 2 : 1;
          if (s.lives[id] !== Math.max(0, before[id] - (e.counts ? price : 0))) throw new Error(`${id} has the wrong number of lives at ${now.step}`);
        }
      });
      const left = stateOf(t).order.filter((id) => stateOf(t).lives[id] > 0).length;
      if (end === "last") expect(left).toBe(1);
      else expect(left).toBeLessThan(people);
      expect(t.table.results!.places[0].score).toBe(Math.max(...Object.values(stateOf(t).lives)));
    }
    expect(knocks).toBeGreaterThan(400);
    expect(wins).toBeGreaterThan(40);
  }, 60_000);

  it("allow exactly what the phones offer, to everybody and at any time", () => {
    const every: Move[] = [{ type: "draw", from: "stock" }, { type: "draw", from: "pile" }, { type: "knock" }, ...pack().map((card) => ({ type: "discard", card }) as const)];
    const key = (moves: Move[]) => moves.map((m) => JSON.stringify(m)).sort();
    for (let seed = 1; seed <= 6; seed++) {
      let n = 0;
      run(table(2 + (seed % 4), { end: seed % 2 ? "first" : "last" }, seed), (t) => {
        // An odd number, so that both halves of a turn get their share.
        if (n++ % 5 || t.over) return;
        for (const id of stateOf(t).order) {
          const offered = key(movesFor(mineOf(t, id)));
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
  }, 60_000);

  it("never send a card to a screen that shouldn't have it", () => {
    for (let seed = 1; seed <= 24; seed++) run(table(2 + (seed % 7), { end: seed % 2 ? "first" : "last" }, seed), checkSecrets);
  }, 60_000);

  it("look exactly the same to everybody if the cards they can't see are dealt differently", () => {
    for (let seed = 1; seed <= 25; seed++) {
      let n = 0;
      run(table(2 + (seed % 5), {}, seed), (t) => {
        const s = stateOf(t);
        if (n++ % 5 || s.phase === "show" || s.phase === "over") return;
        for (const me of [null, ...s.order]) {
          const seen = JSON.stringify(viewOf(t, me));
          const saved = t.table.state;
          t.table.state = dealUnseenAgain(s, me, n);
          expect(JSON.stringify(viewOf(t, me))).toBe(seen);
          t.table.state = saved;
        }
      });
    }
  }, 60_000);
});

describe("without a TV", () => {
  const alone = pocketMeta(meta)!;
  const bar = (people: number, seed: number) => new TestTable(alone, rules, { people, bots: 0, seed, pocket: true });

  it("leaves a knock up a little longer, because nobody can look at anything else", () => {
    for (const [t, seconds] of [[bar(3, 1), 2.6], [table(3), 1.6]] as const) {
      while (stateOf(t).phase !== "draw") t.pass();
      t.move(stateOf(t).turn, { type: "knock" });
      expect(stateOf(t).phase).toBe("knock");
      expect(t.table.clock!.total).toBe(seconds * 1000);
    }
  });

  it("tells a long knock in one sentence, so that the cards below stay where they are", () => {
    const early = bar(3, 1);
    while (stateOf(early).phase !== "draw") early.pass();
    const bold = stateOf(early).turn;
    knock(early, bold);
    expect(newsOf(early).at(-1)).toBe(`{${bold}} knocks before anybody has taken a card.`);
    // Everybody else reads it above their own cards.
    for (const p of early.people) if (p.id !== bold) expect(viewOf(early, p.id).prompt).toBe(`{${bold}} knocked. You get one last turn.`);

    const usual = bar(3, 1);
    while (stateOf(usual).phase !== "draw") usual.pass();
    idle(usual, stateOf(usual).turn);
    const second = stateOf(usual).turn;
    knock(usual, second);
    expect(newsOf(usual).at(-1)).toBe(`{${second}} knocks. One last turn for everybody else.`);

    const forced = bar(3, 1);
    while (stateOf(forced).phase !== "draw") forced.pass();
    stateOf(forced).turns = 3 * MOST_ROUNDS - 1;
    for (let i = 0; i < 4 && stateOf(forced).phase === "draw"; i++) idle(forced, stateOf(forced).turn);
    expect(newsOf(forced).at(-1)).toBe(`12 times round and not one knock, so {${stateOf(forced).knock!.who}} has to.`);
  });

  it("shows the last hands to everybody before the game is over, for as long as they like to look", () => {
    for (const people of [2, 5, 8]) {
      const t = bar(people, people);
      let last: View | null = null;
      while (!t.over) {
        if (t.answer() === 0) {
          last = viewOf(t, "p1");
          t.pass();
        }
        if (stateOf(t).phase === "show") expect(t.table.clock).toMatchObject({ reading: true });
      }
      expect(last!.phase).toBe("show");
      expect(last!.summary!.rows.some((row) => row.out)).toBe(true);
    }
  });

  it("sends nobody to a TV in a refusal", () => {
    const said = new Set<string>();
    for (let seed = 1; seed <= 6; seed++) {
      const t = bar(4, seed);
      while (!t.over) {
        for (const p of t.people) for (const move of [{ type: "knock" }, { type: "draw", from: "stock" }] as const) if (stateOf(t).turn !== p.id || stateOf(t).phase !== "draw") said.add(refusal(t, p.id, move) ?? "");
        if (t.answer() === 0) t.pass();
      }
    }
    expect(said).toContain("This hand is over. All hands are up.");
    expect([...said].join()).not.toMatch(/\bTV\b|look up/i);
  });
});
