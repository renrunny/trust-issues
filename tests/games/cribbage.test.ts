import { describe, expect, it, vi } from "vitest";
import { lowValue, pack, rankOf, shuffled, suitOf, without, type Card } from "@/cards/cards";
import { pickOne, seededRng } from "@/game/rng";
import { worthOfLaying } from "@/games/cribbage/bot";
import { boardOf, holeAt, leans, run } from "@/games/cribbage/holes";
import meta from "@/games/cribbage/meta";
import rules, { type Move, type State, type View } from "@/games/cribbage/rules";
import { countAloud, countOf, handPoints, handReasons, inWords, playReasons, pointsIn, reasonsText } from "@/games/cribbage/scoring";
import { lineEvery, showSeconds, verdictAt } from "@/games/cribbage/timing";
import { isRefusal, type Options, type PlayerId, type Table } from "@/hub/contract";
import { TestTable } from "../hub/harness";

// Whole matches take a while on a busy machine.
vi.setConfig({ testTimeout: 60_000 });

/** A table of people without computer players. p1 deals the first hand. */
function table(opts: { people?: number; options?: Options; seed?: number; gameNo?: number } = {}): TestTable {
  return new TestTable(meta, rules, { people: 2, bots: 0, pocket: true, ...opts });
}

const stateOf = (t: TestTable) => t.table.state as State;
const viewOf = (t: TestTable, me: PlayerId | null = null) => t.view(me).view as View;
const mineOf = (t: TestTable, me: PlayerId) => viewOf(t, me).mine!;
const waitingFor = (t: TestTable) => rules.waiting(stateOf(t));
const lines = (t: TestTable) => stateOf(t).news.map((x) => x.text);
const lastLine = (t: TestTable) => lines(t).at(-1);
const scoresOf = (t: TestTable) => Object.values(stateOf(t).scores);
const seconds = (t: TestTable) => t.table.clock!.total / 1000;

/** Lets the pacing run until this phase, or until somebody has to do something. */
function until(t: TestTable, phase?: State["phase"]): TestTable {
  while (!t.over && (phase ? stateOf(t).phase !== phase : !waitingFor(t).length)) if (!t.pass()) throw new Error(`stuck at ${t.step}`);
  return t;
}

/** Everything in play, wherever it is. */
const everyCard = (s: State): Card[] => [...s.stock, ...Object.values(s.hands).flat(), ...s.crib, ...(s.starter ? [s.starter] : []), ...[...s.pile, ...s.before].map((p) => p.card)];

/** A hand laid out on purpose, about to be played, with nobody ahead. The last player deals, so p1 leads, unless it says otherwise. */
function position(o: { hands: Card[][]; starter: Card; crib: Card[] } & Partial<Omit<State, "hands" | "starter" | "crib">>, options: Options = {}): TestTable {
  const people = o.hands.length;
  const t = table({ people, options });
  const { hands, ...rest } = o;
  const order = stateOf(t).order;
  const used = [...hands.flat(), o.starter, ...o.crib, ...(o.pile ?? []).map((p) => p.card), ...(o.before ?? []).map((p) => p.card)];
  t.table.state = {
    ...stateOf(t),
    phase: "play",
    dealer: order.at(-1)!,
    turn: "p1",
    stock: without(pack(), used),
    hands: Object.fromEntries(order.map((id, i) => [id, hands[i]])),
    away: {},
    scores: Object.fromEntries(order.map((id) => [id, 0])),
    ...rest,
  } satisfies State;
  // Whatever plays itself needs a clock to do so.
  t.table.clock = waitingFor(t).length ? null : { at: t.now + 1000, total: 1000 };
  return t;
}

/** Plays these cards, whoever's turn it is, and lets whatever happens by itself happen before each. */
function lay(t: TestTable, ...cards: Card[]): TestTable {
  for (const card of cards) t.move(until(t) && stateOf(t).turn, { type: "play", card });
  return t;
}

function refusal(t: TestTable, me: PlayerId, move: unknown): string {
  const before = JSON.stringify(t.table.state);
  const res = t.move(me, move, { quiet: true });
  expect(JSON.stringify(t.table.state)).toBe(before);
  return res.ok ? "it was allowed" : res.message;
}

/* ------------------------------------------------------------------ */

describe("counting a hand", () => {
  const hand = (cards: string, starter: string, crib = false) => handPoints(cards.split(" "), starter, crib);

  it("knows the famous hands", () => {
    // The best there is: three fives and the jack of the suit of the fourth.
    expect(hand("5S 5H 5D JC", "5C")).toBe(29);
    expect(hand("5S 5H 5D 5C", "JD")).toBe(28);
    expect(hand("5S 5H 5D KC", "5C")).toBe(28);
    expect(hand("4S 4H 5D 5C", "6D")).toBe(24);
    expect(hand("7S 7H 8D 8C", "9D")).toBe(24);
    expect(hand("4S 5H 6D 6C", "5D")).toBe(24);
    expect(hand("3S 3H 3D 4C", "5D")).toBe(21);
    expect(hand("7S 7H 7D AC", "7C")).toBe(24);
    expect(hand("6S 7H 8D 8C", "9D")).toBe(16);
    expect(hand("TS JH QD KC", "9D")).toBe(5);
    expect(hand("2S 4H 6D 8C", "TD")).toBe(0);
  });

  it("counts fifteens, pairs and runs, each way they can be made", () => {
    const kinds = (cards: string, starter: string) => handReasons(cards.split(" "), starter).map((r) => `${r.kind} ${r.points}`);
    expect(kinds("5S TH JC QC", "KD")).toEqual(["fifteen 2", "fifteen 2", "fifteen 2", "fifteen 2", "run 4"]);
    expect(kinds("3S 4H 4D 5C", "KD")).toEqual(["fifteen 2", "pair 2", "run 3", "run 3"]);
    expect(kinds("9S 9H 9D 2C", "KD")).toEqual(["pair 6"]);
    expect(kinds("9S 9H 9D 9C", "KD")).toEqual(["pair 12"]);
    // An ace is a one: it goes before the two and not after the king.
    expect(kinds("AS 2H 3D KC", "QD")).toEqual(["fifteen 2", "fifteen 2", "run 3"]);
    expect(kinds("QS KH AD 7C", "2D")).toEqual([]);
  });

  it("counts a flush of four in a hand, of five with the starter, and in the crib only all five", () => {
    expect(hand("2S 4S 6S 8S", "TD")).toBe(4);
    expect(hand("2S 4S 6S 8S", "TS")).toBe(5);
    expect(hand("2S 4S 6S 8S", "TD", true)).toBe(0);
    expect(hand("2S 4S 6S 8S", "TS", true)).toBe(5);
    // Three in the hand and the starter are no flush.
    expect(hand("2S 4S 6S 8D", "TS")).toBe(0);
  });

  it("gives one for his nobs, for the jack in the hand and not for the one turned up", () => {
    expect(hand("JS 2H 4D 8C", "6S")).toBe(1);
    expect(hand("JS 2H 4D 8C", "6H")).toBe(0);
    expect(hand("6S 2H 4D 8C", "JS")).toBe(0);
  });

  it("says it the way people count aloud", () => {
    const aloud = (cards: string, starter: string) => countAloud(handReasons(cards.split(" "), starter)).map((x) => x.text);
    expect(aloud("7S 8H 9D 8C", "KD")).toEqual(["Fifteen two", "Fifteen four", "A pair is six", "A run of three is nine", "A run of three is twelve"]);
    expect(aloud("JS 4S 6S TS", "5S")).toEqual(["Fifteen two", "Fifteen four", "Fifteen six", "A run of three is nine", "A flush of five is fourteen", "One for his nobs is fifteen"]);
    expect(aloud("9S 9H 9D 2C", "KD")).toEqual(["Three of a kind is six"]);
    expect(aloud("2S 4H 6D 8C", "TD")).toEqual([]);
    expect([0, 12, 20, 24, 29].map(inWords)).toEqual(["nothing", "twelve", "twenty", "twenty-four", "twenty-nine"]);
  });

  it("agrees with the slow way over thousands of hands, and never finds the numbers that don't exist", () => {
    const rng = seededRng(5);
    let sum = 0;
    for (let i = 0; i < 12_000; i++) {
      const [starter, ...four] = shuffled(pack(), rng).slice(0, 5);
      const crib = i % 4 === 0;
      const points = handPoints(four, starter, crib);
      expect(points, `${four.join(" ")} and ${starter}`).toBe(slowly(four, starter, crib));
      expect([19, 25, 26, 27]).not.toContain(points);
      if (!crib) sum += points;
    }
    // Four random cards and a starter are known to be worth 4.77 on average.
    expect(sum / 9000).toBeGreaterThan(4.6);
    expect(sum / 9000).toBeLessThan(4.95);
  });

  it("shows every hand for less than seven seconds, however many lines it has", () => {
    for (let n = 0; n <= 14; n++) expect(showSeconds(n)).toBeLessThan(7);
    expect(lineEvery(3)).toBe(0.7);
    // The last line has been up for a beat when the verdict comes, and that stays long enough to be read.
    for (let n = 0; n <= 14; n++) expect(showSeconds(n) - verdictAt(n)).toBeCloseTo(2.1, 5);
    expect(showSeconds(4)).toBeGreaterThan(5);
  });
});

/** A second opinion: every group of cards, one after the other, with no cleverness. */
function slowly(four: Card[], starter: Card, crib: boolean): number {
  const all = [...four, starter];
  let points = 0;
  const groups: Card[][] = [];
  for (let mask = 1; mask < 32; mask++) groups.push(all.filter((_, i) => mask & (1 << i)));
  for (const g of groups) if (g.reduce((s, c) => s + countOf(c), 0) === 15) points += 2;
  for (const g of groups) if (g.length === 2 && rankOf(g[0]) === rankOf(g[1])) points += 2;
  const isRun = (g: Card[]) => {
    const v = g.map(lowValue).sort((a, b) => a - b);
    return g.length >= 3 && v.every((x, i) => x === v[0] + i);
  };
  const longest = Math.max(0, ...groups.filter(isRun).map((g) => g.length));
  points += groups.filter((g) => isRun(g) && g.length === longest).length * longest;
  const suits = new Set(four.map(suitOf));
  if (suits.size === 1) points += suitOf(starter) === suitOf(four[0]) ? 5 : crib ? 0 : 4;
  if (four.some((c) => c === `J${suitOf(starter)}`)) points++;
  return points;
}

describe("points while the cards are played", () => {
  const earns = (cards: string) => pointsIn(playReasons(cards.split(" ")));

  it("pays two for 15 and for 31", () => {
    expect(earns("7S 8H")).toBe(2);
    expect(earns("KS QH")).toBe(0);
    expect(earns("KS QH TD AC")).toBe(2);
    expect(earns("5S")).toBe(0);
  });

  it("pays two, six and twelve for cards of a kind that follow each other", () => {
    expect(earns("7S 7H")).toBe(2);
    expect(earns("6S 6H 6D")).toBe(6);
    expect(earns("7S 7H 7D 7C")).toBe(12);
    // Three fives make 15 as well.
    expect(earns("5S 5H 5D")).toBe(8);
    expect(earns("7S 9H 7D")).toBe(0);
    // A ten and a king both count ten, and are no pair.
    expect(earns("TS KH")).toBe(0);
  });

  it("pays for runs in any order, and the longest one only", () => {
    expect(earns("4S 6H 5D")).toBe(5);
    expect(earns("2S 4H 3D")).toBe(3);
    expect(earns("2S 4H 3D AC")).toBe(4);
    expect(earns("2S 4H 3D 5C 6S")).toBe(5);
    // The run goes on as long as the last cards make one, whatever lies before them.
    expect(earns("9S 2S 4H 3D")).toBe(3);
    expect(earns("3S 4H 5D 3C")).toBe(5);
    // A card in the way breaks it.
    expect(earns("8S 7H 7D 6C")).toBe(0);
    expect(earns("QS KH AD")).toBe(0);
  });

  it("puts it into words", () => {
    expect(reasonsText(playReasons(["4S", "6H", "5D"]))).toBe("fifteen and a run of three, for five");
    expect(reasonsText(playReasons(["7S", "7H"]))).toBe("a pair, for two");
    expect(reasonsText(playReasons(["7S", "7H", "7D", "7C"]))).toBe("four of a kind, for twelve");
  });
});

describe("dealing and the crib", () => {
  it.each([
    [2, 6, 2],
    [3, 5, 1],
    [4, 5, 1],
  ])("with %i players deals %i cards each, and %i of them go in the crib", (people, each, away) => {
    const t = table({ people });
    const s = stateOf(t);
    expect(Object.values(s.hands).map((h) => h.length)).toEqual(Array(people).fill(each));
    expect(viewOf(t)).toMatchObject({ phase: "deal", dealer: "p1", leader: "p2", toLay: away, target: 61, starter: null, count: 0, crib: { owner: "p1", count: 0, cards: null } });
    expect(refusal(t, "p1", { type: "lay", cards: s.hands.p1.slice(0, away) })).toBe("The cards are still going round. One moment.");
    until(t);
    expect(waitingFor(t)).toEqual(s.order);
    for (const id of s.order) t.move(id, { type: "lay", cards: s.hands[id].slice(0, away) });
    const now = stateOf(t);
    expect(now.crib).toHaveLength(4);
    expect(now.crib).toEqual(expect.arrayContaining(s.order.flatMap((id) => s.hands[id].slice(0, away))));
    expect(Object.values(now.hands).map((h) => h.length)).toEqual(Array(people).fill(4));
    // With three players the fourth card of the crib comes from the pack, and nobody has seen it.
    expect(now.stock).toHaveLength(52 - people * each - 1 - (people === 3 ? 1 : 0));
    expect(now.starter).not.toBeNull();
    expect(viewOf(t).crib).toEqual({ owner: "p1", count: 4, cards: null });
  });

  it("asks everybody at once, and keeps every choice to its owner until the last one has chosen", () => {
    const t = until(table({ people: 4, seed: 4 }));
    expect(viewOf(t).prompt).toBe("Everybody puts one card in {p1}'s crib.");
    expect(viewOf(t, "p1").prompt).toBe("Lay one away in your crib.");
    expect(viewOf(t, "p3").prompt).toBe("Lay one away in {p1}'s crib.");
    const step = t.step;
    const news = lines(t);
    const { hands } = stateOf(t);
    t.move("p3", { type: "lay", cards: [hands.p3[0]] });
    t.move("p1", { type: "lay", cards: [hands.p1[2]] });
    expect([t.step, lines(t)]).toEqual([step, news]);
    for (const me of [null, "p2", "p4"]) {
      const v = viewOf(t, me);
      expect(v).toMatchObject({ phase: "lay", answered: ["p1", "p3"], crib: { count: 0, cards: null }, starter: null });
      expect(Object.values(v.players).map((p) => p.cards)).toEqual([5, 5, 5, 5]);
      expect(JSON.stringify(v)).not.toContain(hands.p3[0]);
    }
    expect(mineOf(t, "p3")).toMatchObject({ away: [hands.p3[0]], lay: { need: 1, done: true } });
    // They may think again.
    t.move("p3", { type: "lay", cards: [hands.p3[1]] });
    expect(mineOf(t, "p3").away).toEqual([hands.p3[1]]);
    t.move("p2", { type: "lay", cards: [hands.p2[0]] });
    expect(viewOf(t).prompt).toBe("Only {p4} is still thinking.");
    expect(viewOf(t, "p1").prompt).toBe("In the crib. Tap to change it.");
    t.move("p4", { type: "lay", cards: [hands.p4[0]] });
    expect(stateOf(t).phase).not.toBe("lay");
    expect(stateOf(t).hands.p3).toEqual(without(hands.p3, [hands.p3[1]]));
  });

  it("refuses the wrong number of cards, and cards of somebody else", () => {
    const t = until(table());
    const { hands } = stateOf(t);
    expect(refusal(t, "p1", { type: "lay", cards: [hands.p1[0]] })).toBe("Pick 2 cards for the crib.");
    expect(refusal(t, "p1", { type: "lay", cards: [hands.p1[0], hands.p1[0]] })).toBe("Pick cards from your own hand.");
    expect(refusal(t, "p1", { type: "lay", cards: hands.p2.slice(0, 2) })).toBe("Pick cards from your own hand.");
    expect(refusal(t, "p1", { type: "play", card: hands.p1[0] })).toBe("First everybody puts something in the crib.");
  });

  it("works out what every choice would leave, best first", () => {
    const t = position({ hands: [["5S", "5H", "TC", "JC", "2D", "9H"], ["AS", "AH", "2S", "2H", "3S", "3H"]], starter: "KD", crib: [] });
    Object.assign(stateOf(t), { phase: "lay", starter: null });
    const { hand, lay } = mineOf(t, "p1");
    expect(hand).toEqual(["2D", "5S", "5H", "9H", "TC", "JC"]);
    expect(lay!.choices).toHaveLength(15);
    // Two fives with a ten and a jack: four fifteens and a pair.
    expect(lay!.choices[0]).toEqual({ cards: ["2D", "9H"], keeps: 10 });
    expect(lay!.choices.map((c) => c.keeps)).toEqual([...lay!.choices.map((c) => c.keeps)].sort((a, b) => b - a));
  });

  it("gives the dealer two for a jack that is turned up, which can win the match", () => {
    const jack = (score: number) => {
      const t = until(table());
      const s = stateOf(t);
      const at = s.stock.findIndex((c) => rankOf(c) === "J");
      s.stock.push(...s.stock.splice(at, 1));
      s.scores.p1 = score;
      for (const id of s.order) t.move(id, { type: "lay", cards: s.hands[id].slice(0, 2) });
      return t;
    };
    const t = jack(0);
    expect(viewOf(t)).toMatchObject({ phase: "starter", gain: { who: "p1", points: 2, from: "play", text: "the jack, for two" }, prompt: "A jack! Two for {p1}." });
    expect(scoresOf(t)).toEqual([2, 0]);
    expect(lastLine(t)).toMatch(/^The jack of \w+ is turned up, and a jack gives \{p1\} two\.$/);
    const won = jack(59);
    expect(viewOf(won)).toMatchObject({ phase: "won", won: { who: "p1", skunked: ["p2"] } });
  });

  it("starts everybody but the first dealer three up the board when there are more than two", () => {
    for (const people of [3, 4]) {
      const t = table({ people });
      expect(scoresOf(t)).toEqual([0, ...Array(people - 1).fill(3)]);
      expect(lines(t)).toEqual(["{p1} deals 5 cards each.", "The first crib is worth a lot, so everybody but {p1} starts with three."]);
      expect(viewOf(t, "p1").prompt).toBe("This crib is yours.");
      expect(viewOf(t, "p2").prompt).toBe("This crib is {p1}'s.");
      expect(viewOf(t).players.p2).toMatchObject({ score: 3, back: 0, toGo: 58, made: 0 });
    }
    // The first deal goes round from match to match, and the three points with it.
    expect(scoresOf(table({ people: 3, gameNo: 2 }))).toEqual([3, 0, 3]);
    // With two there are six cards each, and nobody ever did that.
    const two = table();
    expect(scoresOf(two)).toEqual([0, 0]);
    expect(viewOf(two, "p2").prompt).toBe("This crib is {p1}'s.");
  });

  it("moves the deal round, within a match and from one game to the next", () => {
    const t = table({ people: 3, options: { target: 121 } });
    const dealers: string[] = [];
    while (!t.over) {
      const s = stateOf(t);
      if (s.phase === "deal") dealers.push(s.dealer);
      if (t.answer() === 0) t.pass();
    }
    expect(dealers.slice(0, 5)).toEqual(["p1", "p2", "p3", "p1", "p2"]);
    expect(viewOf(table({ gameNo: 2 })).dealer).toBe("p2");
  });
});

describe("playing the cards out", () => {
  /** p1 leads, p2 deals. */
  const TWO = { hands: [["KS", "8D", "4C", "2H"], ["7S", "9D", "TC", "QH"]], starter: "3S", crib: ["AS", "6H", "6D", "JC"] };

  it("counts up, and says what a card makes", () => {
    const t = position(TWO);
    expect(viewOf(t, "p1")).toMatchObject({ turn: "p1", count: 0, prompt: "You start. Any card fits.", mine: { legal: ["2H", "4C", "8D", "KS"], why: null } });
    lay(t, "8D");
    expect(lastLine(t)).toBe("{p1} plays an eight. The count is 8.");
    expect(viewOf(t, "p2").prompt).toBe("Make 15, 31, a pair or a run.");
    expect(mineOf(t, "p2").plays).toEqual([
      { card: "7S", count: 15, points: 2, text: "fifteen, for two" },
      { card: "9D", count: 17, points: 0, text: null },
      { card: "TC", count: 18, points: 0, text: null },
      { card: "QH", count: 18, points: 0, text: null },
    ]);
    expect(refusal(t, "p1", { type: "play", card: "KS" })).toBe("It isn't your turn yet.");
    expect(refusal(t, "p2", { type: "play", card: "KS" })).toBe("You don't have that card. Pick one from your hand.");
    lay(t, "7S");
    expect(lastLine(t)).toBe("{p2} plays a seven: fifteen, for two.");
    expect(viewOf(t)).toMatchObject({ count: 15, turn: "p1", gain: { who: "p2", points: 2, from: "play", cards: ["8D", "7S"] }, pile: [{ seat: "p1", card: "8D" }, { seat: "p2", card: "7S" }] });
    expect(viewOf(t).players.p2).toMatchObject({ score: 2, back: 0, toGo: 59, place: 1, made: 2 });
    // Fifteen has gone by, and after the first hand everybody knows.
    expect(viewOf(t, "p1").prompt).toBe("Make 31, a pair or a run.");
    stateOf(t).handNo = 2;
    expect(viewOf(t, "p1").prompt).toBe("Your turn.");
  });

  it("doesn't let anybody go past 31, and says why", () => {
    const t = lay(position(TWO), "KS", "QH", "8D");
    // 28 on the table: only cards up to three fit, and p2 has none.
    expect(viewOf(t)).toMatchObject({ count: 28, turn: "p2", forced: "go", prompt: "{p2} can't play." });
    expect(waitingFor(t)).toEqual([]);
    expect(seconds(t)).toBe(1.3);
    expect(viewOf(t, "p2")).toMatchObject({ prompt: "Nothing fits, so you say go.", mine: { legal: [], why: "That would go past 31." } });
    t.pass();
    expect(lastLine(t)).toBe("{p2} says go, so {p1} plays on.");
    expect(viewOf(t)).toMatchObject({ turn: "p1", forced: null });
    expect(viewOf(t, "p1").prompt).toBe("Your turn. 3 or less fits.");
    expect(viewOf(t).players.p2.go).toBe(true);
    expect(refusal(t, "p1", { type: "play", card: "4C" })).toBe("That would go past 31.");
    expect(waitingFor(t)).toEqual(["p1"]);
  });

  it("gives one for the go to whoever played last, and the next count to the one after them", () => {
    const t = lay(position(TWO), "KS", "QH", "8D", "2H");
    expect(lastLine(t)).toBe("{p1} plays a two: the go, for one.");
    expect(scoresOf(t)).toEqual([1, 0]);
    expect(viewOf(t)).toMatchObject({ phase: "sweep", count: 30, prompt: "Nobody can go on from 30." });
    expect(refusal(t, "p2", { type: "play", card: "7S" })).toBe("One moment, the count starts again.");
    t.pass();
    expect(viewOf(t)).toMatchObject({ phase: "play", turn: "p2", count: 0, pile: [], prompt: "{p2} starts from 0." });
    expect(viewOf(t, "p2").prompt).toBe("You start a new count.");
    expect(viewOf(t).before.map((p) => p.card)).toEqual(["KS", "QH", "8D", "2H"]);
    expect(viewOf(t).players.p2.go).toBe(false);
  });

  it("gives the point when nobody can answer, without asking whoever played last", () => {
    const t = position({ ...TWO, hands: [["KS", "8D", "4C", "5H"], ["7S", "9D", "TC", "QH"]] });
    lay(t, "KS", "QH", "8D");
    // p1 has nothing under four either.
    t.pass();
    expect(lastLine(t)).toBe("{p2} says go, and {p1} takes one.");
    expect(viewOf(t)).toMatchObject({ phase: "sweep", gain: { who: "p1", points: 1, text: "the go, for one", cards: [] } });
  });

  it("pays two for exactly 31 and nothing more, and starts again at once", () => {
    const t = position({ ...TWO, hands: [["KS", "8D", "4C", "2H"], ["3D", "9D", "TC", "QH"]] });
    lay(t, "KS", "QH", "8D", "3D");
    expect(lastLine(t)).toBe("{p2} plays a three: 31, for two.");
    expect(scoresOf(t)).toEqual([0, 2]);
    expect(viewOf(t)).toMatchObject({ phase: "sweep", count: 31, prompt: "31. The count starts again." });
    t.pass();
    expect(stateOf(t).turn).toBe("p1");
  });

  it("plays everybody's last card for them, and pays one for the very last", () => {
    const t = lay(position(TWO), "KS", "QH", "8D", "2H", "TC", "9D");
    // The four was p1's last card and played itself. 23 on the table, and p2 has a single seven left.
    expect(viewOf(t)).toMatchObject({ turn: "p2", forced: "last", count: 23, prompt: "{p2} has one card left." });
    expect(viewOf(t, "p2").prompt).toBe("Your last card plays itself.");
    expect(waitingFor(t)).toEqual([]);
    t.pass();
    expect(lastLine(t)).toBe("{p2} plays a seven: the last card, for one.");
    expect(viewOf(t)).toMatchObject({ phase: "sweep", prompt: "Now the hands are counted." });
    t.pass();
    expect(viewOf(t).phase).toBe("show");
  });

  it("asks a player who has several cards even if only one fits, so that nobody learns of the others", () => {
    const t = lay(position(TWO), "KS", "QH", "8D");
    t.pass();
    expect(mineOf(t, "p1").legal).toEqual(["2H"]);
    expect(viewOf(t).forced).toBeNull();
    expect(waitingFor(t)).toEqual(["p1"]);
  });

  it("goes round four players, who say go together if they are next to each other", () => {
    const t = position({
      hands: [["KS", "QD", "4C", "2H"], ["7S", "9D", "TC", "QH"], ["8S", "9H", "TD", "QC"], ["7H", "9C", "TH", "KD"]],
      starter: "3S",
      crib: ["AS", "6H", "6D", "JC"],
    });
    lay(t, "KS", "QH", "9H");
    // 29, and nobody after p3 has a two or less until it is p1's turn.
    expect(viewOf(t)).toMatchObject({ turn: "p4", forced: "go" });
    t.pass();
    expect(lastLine(t)).toBe("{p4} says go.");
    expect(viewOf(t).turn).toBe("p1");
    lay(t, "2H");
    expect(lastLine(t)).toBe("{p1} plays a two: 31, for two.");
    t.pass();
    expect(viewOf(t).turn).toBe("p2");
    lay(t, "TC", "TD", "9C");
    // 29 again: now all of the others are stuck, and they say so in one breath.
    t.pass();
    expect(lastLine(t)).toBe("{p1}, {p2} and {p3} say go, and {p4} takes one.");
    t.pass();
    expect(viewOf(t).turn).toBe("p1");
  });

  it("says which card still fits when only an ace does", () => {
    const t = lay(position({ ...TWO, hands: [["KS", "TD", "4C", "2H"], ["TS", "9D", "AC", "QH"]] }), "KS", "QH", "TD");
    expect(viewOf(t, "p2").prompt).toBe("Your turn. Only an ace fits.");
  });

  it("pays two and not three when 31 is made with the very last card", () => {
    const t = position({ hands: [["TS", "9S", "9C", "2S"], ["TH", "QD", "9D", "3H"]], starter: "KS", crib: ["AS", "6H", "6D", "JC"] });
    // The other nine was p1's last card, and plays itself. So does the three.
    lay(t, "TS", "TH", "9S", "2S", "9D", "QD");
    until(t, "show");
    expect(lines(t).at(-2)).toBe("{p2} plays a three: 31, for two.");
    // Ten and ten, 31 with the two, nine and nine, 31 with the three.
    expect(scoresOf(t)).toEqual([4, 4]);
  });

  it("gets a long hand with four players right, points for a go included", () => {
    const t = position({
      hands: [["7S", "KH", "QH", "JH"], ["7H", "KC", "QC", "JC"], ["7D", "TH", "TC", "TD"], ["7C", "9H", "9C", "9D"]],
      starter: "KS",
      crib: ["AS", "6H", "6D", "2C"],
    });
    // From the jack of hearts on everybody plays their last card.
    lay(t, "7S", "7H", "7D", "7C", "KH", "KC", "TH", "9H", "QH", "QC", "TC", "9C");
    until(t, "show");
    // By hand: a run and a go; three pairs and a go; three of a kind and a go; four of a kind, a go, a run and the last card.
    expect(scoresOf(t)).toEqual([3 + 1, 2 + 2 + 2 + 1, 6 + 1, 12 + 1 + 3 + 1]);
  });

  it("pays for the same run again when a card on the other end closes it", () => {
    const t = position({ hands: [["3S", "5D", "3H", "KC"], ["4H", "4C", "QH", "JD"]], starter: "KS", crib: ["AS", "2H", "2D", "2C"] });
    lay(t, "3S", "4H", "5D", "4C", "3H");
    // 3 4 5 is a run, the other 4 makes none after it, and 5 4 3 is one again.
    expect(scoresOf(t)).toEqual([6, 0]);
    expect(lines(t).slice(-3)).toEqual(["{p1} plays a five: a run of three, for three.", "{p2} plays a four. The count is 16.", "{p1} plays a three: a run of three, for three."]);
  });

  it("says so when the table plays for somebody", () => {
    const t = position(TWO, { clock: 25 });
    stateOf(t).news = [];
    t.now += 5000;
    t.skip();
    expect(lines(t)[0]).toBe("The table plays for {p1}.");
    expect(stateOf(t).pile).toHaveLength(1);
    const late = until(table({ options: { clock: 25 } }));
    late.move("p2", { type: "lay", cards: stateOf(late).hands.p2.slice(0, 2) });
    late.now += 5000;
    late.skip();
    // Only for the one who hadn't chosen.
    expect(lines(late).filter((x) => x.startsWith("The table"))).toEqual(["The table plays for {p1}."]);
    expect(stateOf(late).phase).not.toBe("lay");
  });

  it("leaves out players without cards", () => {
    const t = position({ ...TWO, hands: [["KS", "8D"], []], before: [], pile: [] });
    lay(t, "KS");
    // p2 has none left, so p1 goes on, and with one card it plays itself.
    expect(viewOf(t)).toMatchObject({ turn: "p1", forced: "last" });
    t.pass();
    expect(lastLine(t)).toBe("{p1} plays an eight: the last card, for one.");
  });
});

describe("counting the hands", () => {
  /** Everything but one card of p2, the dealer, is played. */
  const END = {
    hands: [[], [], ["9D"]] as Card[][],
    before: [["p1", "5S"], ["p2", "7S"], ["p3", "2D"], ["p1", "5H"], ["p2", "8S"], ["p3", "4D"], ["p1", "KD"], ["p2", "8H"], ["p3", "6D"], ["p1", "QC"], ["p2", "9C"]].map(([seat, card]) => ({ seat, card })),
    starter: "TD",
    crib: ["2S", "4S", "6S", "8C"],
    turn: "p3",
  };

  it("counts from the dealer's left, the dealer after everybody, and the crib last", () => {
    const t = until(position(END), "show");
    const seen: unknown[] = [];
    while (stateOf(t).phase === "show") {
      const { who, what, points, no, of } = viewOf(t).show!;
      seen.push([who, what, points, `${no} of ${of}`]);
      t.pass();
    }
    // The last card gave p3 one point, and then: two fives with three tens and a pair; 7 8 8 9 T; a flush with two fifteens.
    expect(seen).toEqual([
      ["p1", "hand", 14, "1 of 4"],
      ["p2", "hand", 14, "2 of 4"],
      ["p3", "hand", 9, "3 of 4"],
      ["p3", "crib", 0, "4 of 4"],
    ]);
    expect(viewOf(t)).toMatchObject({ phase: "score", summary: { line: "{p1} and {p2} are level at 14.", nextDealer: "p1" } });
    expect(viewOf(t).summary!.rows.map((r) => [r.id, r.play, r.hand, r.crib, r.points, r.total, r.toGo, r.place])).toEqual([
      ["p1", 0, 14, null, 14, 14, 47, 1],
      ["p2", 0, 14, null, 14, 14, 47, 1],
      ["p3", 1, 9, 0, 10, 10, 51, 3],
    ]);
    expect(viewOf(t).summary!.rows[1].cards).toEqual(["7S", "8S", "8H", "9C"]);
    // Time to read it. The hub doubles this, and adds a button.
    expect(seconds(t)).toBe(16);
    t.pass();
    expect(viewOf(t)).toMatchObject({ phase: "deal", handNo: 2, dealer: "p1", starter: null, pile: [], before: [], crib: { count: 0 } });
  });

  it("shows a hand line by line, and the crib to nobody before its turn", () => {
    const t = until(position(END), "show");
    const v = viewOf(t);
    expect(v.show!.cards).toEqual(["5S", "5H", "QC", "KD"]);
    expect(v.show!.lines.map((x) => x.text)).toEqual(["Fifteen two", "Fifteen four", "Fifteen six", "Fifteen eight", "Fifteen ten", "Fifteen twelve", "A pair is fourteen"]);
    expect(v.show!.lines[0].cards.map(countOf).reduce((a, b) => a + b)).toBe(15);
    expect(v.prompt).toBe("{p1}'s hand.");
    expect(viewOf(t, "p1").prompt).toBe("Your hand.");
    expect(v.crib.cards).toBeNull();
    expect(t.table.clock!.total / 1000).toBeCloseTo(showSeconds(7), 1);
    // The points come when they have been counted, and only then does anything outside of `show` speak of them.
    expect(v.show).toMatchObject({ before: 0, after: 14 });
    expect(v.players.p1.score).toBe(0);
    expect(t.view("p2").seats.map((x) => x.score)).toEqual([0, 0, 1]);
    expect(lastLine(t)).toBe("{p1} counts first.");
    t.pass();
    expect(lastLine(t)).toBe("{p1} has fourteen. Now {p2} counts.");
    expect(viewOf(t)).toMatchObject({ gain: { who: "p1", points: 14, from: "hand", text: "fourteen for the hand" }, players: { p1: { score: 14, back: 0 } } });
    t.pass();
    t.pass();
    expect(viewOf(t)).toMatchObject({ prompt: "{p3}'s crib.", crib: { cards: ["2S", "4S", "6S", "8C"] }, show: { lines: [], points: 0, verdict: "The crib has nothing. Players call that a nineteen.", before: 10, after: 10 } });
    expect(lastLine(t)).toBe("{p3} has nine. Now the crib, for {p3}.");
    t.pass();
    expect(lastLine(t)).toBe("The crib has nothing. Players call that a nineteen.");
  });

  it("has a word for the best hand there is", () => {
    const before = [["p1", "5S"], ["p2", "9H"], ["p1", "5H"], ["p2", "8H"], ["p1", "5D"], ["p2", "3C"]].map(([seat, card]) => ({ seat, card }));
    const t = until(position({ hands: [["JC"], ["2D"]], before, starter: "5C", crib: ["2S", "4S", "6S", "8C"] }), "show");
    // Whoever draws this doesn't have to wait for the next hand to say it.
    expect(viewOf(t).show).toMatchObject({ who: "p1", points: 29, verdict: "{p1} has twenty-nine, the best hand there is!" });
    t.pass();
    expect(lastLine(t)).toBe("{p1} has twenty-nine, the best hand there is! Now {p2} counts.");
  });

  it("ends the match with whoever gets there first, even if the next one would have had more", () => {
    const t = until(position({ ...END, scores: { p1: 50, p2: 50, p3: 0 } }), "won");
    const v = viewOf(t);
    expect(v.players.p1).toMatchObject({ score: 61, toGo: 0, place: 1 });
    expect(v.show).toMatchObject({ who: "p1", points: 14, before: 50, after: 61 });
    // p2 had fourteen as well, but counts second.
    expect(v.won).toMatchObject({ who: "p1", skunked: ["p3"], groan: "{p2} needed 11 and had 14 still to count." });
    expect(v.won!.left.map((x) => [x.id, x.uncounted, x.toGo])).toEqual([["p2", 14, 11], ["p3", 9, 60]]);
    expect(lines(t).slice(-2)).toEqual(["{p1} has fourteen.", "{p1} gets to 61 and wins. {p3} is skunked."]);
    expect(waitingFor(t)).toEqual([]);
    // The last picture stays for people to see before the hub takes over.
    expect(t.over).toBe(false);
    expect(seconds(t)).toBe(18);
    t.pass();
    expect(t.table.results).toMatchObject({ headline: "Ana wins with 61. Cy is skunked", places: [{ id: "p1", place: 1, score: 61 }, { id: "p2", place: 2, score: 50 }, { id: "p3", place: 3, score: 1 }] });
  });

  it("ends it in the middle of the cards too", () => {
    const t = position({ hands: [["8D", "4C", "2H", "KS"], ["7S", "9D", "TC", "QH"]], starter: "3S", crib: ["AS", "6H", "6D", "JC"], scores: { p1: 58, p2: 59 } });
    lay(t, "8D", "7S");
    expect(viewOf(t)).toMatchObject({ phase: "won", count: 15, show: null, won: { who: "p2", text: "fifteen, for two", skunked: [], groan: "{p1} needed 3 and had 7 still to count." } });
    expect(viewOf(t).won!.left[0].cards).toEqual(["2H", "4C", "8D", "KS"]);
    expect(refusal(t, "p1", { type: "play", card: "KS" })).toBe("Wait for the next hand.");
    t.pass();
    expect(t.table.results!.headline).toBe("Bo wins, 61 to 58");
  });

  it("draws the skunk line half way in a short game and at 91 in a long one", () => {
    expect(viewOf(table()).skunkLine).toBe(31);
    const long = table({ options: { target: 121 } });
    expect(viewOf(long)).toMatchObject({ target: 121, skunkLine: 91 });
    const t = until(position({ ...END, scores: { p1: 110, p2: 91, p3: 90 }, target: 121 }), "won");
    // The point for the last card had just taken p3 to 91.
    expect(viewOf(t).won!.skunked).toEqual([]);
    const lower = until(position({ ...END, scores: { p1: 110, p2: 91, p3: 89 }, target: 121 }), "won");
    expect(viewOf(lower).won!.skunked).toEqual(["p3"]);
  });
});

/** A table without the hub around it: quick enough for thousands of games. */
function bare(people: number, seed: number) {
  const rng = seededRng(seed);
  const seats = Array.from({ length: people }, (_, i) => ({ id: `p${i + 1}`, name: `p${i + 1}`, avatar: i, bot: false, connected: true, gone: false }));
  const at: Table = { now: 0, rng, seats, options: { target: seed % 5 ? 61 : 121, clock: 0 }, gameNo: seed, pocket: true, seen: {}, markSeen() {}, timer() {}, clock: null };
  return { rng, table: at };
}

describe("a whole match", () => {
  it("counts every card after every move, over two thousand games", () => {
    for (let seed = 1; seed <= 2000; seed++) {
      const { rng, table: at } = bare(2 + (seed % 3), seed);
      let s = rules.start(at);
      let hands = 0;
      let seen = false;
      while (!rules.results(s, at.seats)) {
        const all = everyCard(s);
        if (all.length !== 52 || new Set(all).size !== 52) throw new Error(`${all.length} cards at ${rules.step(s)}`);
        if (s.pile.reduce((sum, p) => sum + countOf(p.card), 0) > 31) throw new Error("past 31");
        // Nobody goes further than the last hole, the back peg stays behind, and once somebody is home nothing moves any more.
        const top = Math.max(...Object.values(s.scores));
        if (top > s.target || s.order.some((id) => s.backs[id] > s.scores[id]) || (top === s.target && s.phase !== "won")) throw new Error(`the pegs are wrong at ${rules.step(s)}`);
        if (s.phase === "won") seen = true;
        hands = s.handNo;
        const [who] = rules.waiting(s);
        const open = who && s.phase === "play" ? s.hands[who].filter((c) => s.pile.reduce((sum, p) => sum + countOf(p.card), 0) + countOf(c) <= 31) : [];
        const next = !who ? rules.timeout(s, at) : rules.move(s, who, s.phase === "lay" ? { type: "lay", cards: shuffled(s.hands[who], rng).slice(0, s.order.length === 2 ? 2 : 1) } : { type: "play", card: pickOne(open, rng) }, at);
        if (isRefusal(next)) throw new Error(next.refused);
        s = next;
      }
      expect(seen).toBe(true);
      expect(hands).toBeGreaterThan(1);
      expect(rules.results(s, at.seats)!.places.filter((p) => p.place === 1)).toHaveLength(1);
    }
  });

  it("shows nobody a card they shouldn't see", () => {
    for (let seed = 1; seed <= 12; seed++) {
      const t = table({ people: 2 + (seed % 3), seed });
      for (let i = 0; i < 400 && !t.over; i++) {
        const s = stateOf(t);
        if (s.phase !== "won" && s.phase !== "over")
          for (const me of [null, ...s.order]) {
            const text = JSON.stringify(viewOf(t, me));
            const hidden = [...s.stock, ...s.order.filter((id) => id !== me).flatMap((id) => s.hands[id])];
            // The crib is a secret until its turn comes, but everybody knows what they put in themselves.
            if (s.phase !== "score" && s.shown < s.order.length) hidden.push(...s.crib.filter((c) => !me || !s.away[me].includes(c)));
            for (const c of hidden) expect(text.includes(`"${c}"`), `${me} can see ${c} in ${s.phase}`).toBe(false);
          }
        if (t.answer() === 0) t.pass();
      }
    }
  });
});

describe("the computer", () => {
  const thinks = (t: TestTable, me: PlayerId) => rules.bot(viewOf(t, me), me, t.rng, t.info()) as Move;

  it("lays away what is worth least, and thinks of whose crib it is", () => {
    const hand = ["5S", "5H", "TC", "JC", "2D", "9H"];
    expect(worthOfLaying(hand, ["2D", "9H"], 1)).toBeGreaterThan(worthOfLaying(hand, ["5S", "5H"], 1));
    // Two fives are a present that only the dealer likes to give.
    expect(worthOfLaying(hand, ["5S", "5H"], 1) - worthOfLaying(hand, ["5S", "5H"], -1)).toBeCloseTo(17.6, 5);
    const t = position({ hands: [hand, ["AS", "AH", "2S", "2H", "3S", "3H"]], starter: "KD", crib: [] });
    Object.assign(stateOf(t), { phase: "lay", starter: null });
    expect(thinks(t, "p1")).toEqual({ type: "lay", cards: ["2D", "9H"] });
  });

  it("takes points that lie there, and doesn't lead a five", () => {
    const t = position({ hands: [["5S", "4C", "KD", "9H"], ["7S", "9D", "TC", "QH"]], starter: "3S", crib: ["AS", "6H", "6D", "JC"] });
    for (let i = 0; i < 20; i++) expect(thinks(t, "p1")).not.toEqual({ type: "play", card: "5S" });
    lay(t, "KD");
    stateOf(t).hands.p2 = ["5D", "9D", "TC", "QH"];
    expect(thinks(t, "p2")).toMatchObject({ type: "play" });
    lay(t, "9D");
    // 19 on the table. Nothing to earn, and nothing silly either.
    expect(mineOf(t, "p1").legal).toContain((thinks(t, "p1") as { card: Card }).card);
  });

  it("beats somebody who plays at random", () => {
    const rng = seededRng(3);
    let won = 0;
    for (let seed = 1; seed <= 30; seed++) {
      const t = table({ seed, gameNo: seed });
      while (!t.over) {
        const [who] = waitingFor(t);
        if (!who) t.pass();
        else if (who === "p1") t.move(who, thinks(t, who));
        else {
          const { lay: choice, legal } = mineOf(t, who);
          t.move(who, choice ? { type: "lay", cards: pickOne(choice.choices, rng).cards } : { type: "play", card: pickOne(legal!, rng) });
        }
      }
      if (t.table.results!.places.find((p) => p.id === "p1")!.place === 1) won++;
    }
    expect(won).toBeGreaterThanOrEqual(24);
  });
});

describe("the board on the phones", () => {
  for (const target of [61, 121])
    for (const lanes of [2, 3, 4])
      it(`has ${target} holes in ${lanes} lanes, all on the wood and none in the same place`, () => {
        const board = boardOf(target, lanes);
        const seen = new Set<string>();
        for (let lane = 0; lane < lanes; lane++) {
          let behind = -1;
          for (let n = -1; n < target; n++) {
            const p = holeAt(board, lane, n);
            expect(p.x).toBeGreaterThan(4);
            expect(p.x).toBeLessThan(board.w - 4);
            expect(p.y).toBeGreaterThan(4);
            expect(p.y).toBeLessThan(board.h - 4);
            seen.add(`${p.x.toFixed(1)} ${p.y.toFixed(1)}`);
            const { done, all } = run(board, lane, n);
            expect(done).toBeGreaterThan(behind);
            expect(done).toBeLessThan(all);
            behind = done;
          }
          expect(holeAt(board, lane, target)).toEqual(board.finish);
          // Whoever scores more than they need goes no further.
          expect(holeAt(board, lane, target + 9)).toEqual(board.finish);
        }
        expect(seen.size).toBe(lanes * (target + 1));
      });

  it.each([2, 3, 4])("keeps the faces of %i pegs in sight, side by side in the same hole", (lanes) => {
    const board = boardOf(61, lanes);
    for (let n = 0; n <= 25; n++) {
      const spots = Array.from({ length: lanes }, (_, lane) => holeAt(board, lane, n));
      const lean = leans(spots);
      for (let a = 0; a < lanes; a++) for (let b = 0; b < a; b++) expect(Math.hypot(spots[a].x + lean[a] - spots[b].x - lean[b], spots[a].y - spots[b].y)).toBeGreaterThan(18);
    }
    // Nobody leans for nothing.
    expect(leans(Array.from({ length: lanes }, (_, lane) => holeAt(board, lane, lane * 5)))).toEqual(Array(lanes).fill(0));
  });
});
