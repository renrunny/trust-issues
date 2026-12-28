/** Dominoes, rule by rule, and then a lot of whole matches. */

import { describe, expect, it, vi } from "vitest";
import { nextSeat } from "@/cards/tricks";
import { pickOne, seededRng, shuffle, type Rng } from "@/game/rng";
import type { Options, PlayerId } from "@/hub/contract";
import { chooseMove } from "@/games/dominoes/bot";
import { layOut } from "@/games/dominoes/layout";
import { endCounts, endMatters, endsTotal, fivesFor, lay, openNumbers, type Placed } from "@/games/dominoes/line";
import meta from "@/games/dominoes/meta";
import rules, { type Move, type MyTile, type State, type View } from "@/games/dominoes/rules";
import { ALL_TILES, anyOf, forHolding, noneOf, pipsIn, starter, tileName, TILES, type Tile } from "@/games/dominoes/tiles";
import { pocketMeta } from "@/hub/facts";
import { TestTable } from "../hub/harness";

// Whole matches take their time on a busy machine.
vi.setConfig({ testTimeout: 60_000 });

/** A table of people without computer players. */
function table(opts: { people?: number; options?: Options; seed?: number; gameNo?: number } = {}): TestTable {
  return new TestTable(meta, rules, { people: 4, bots: 0, ...opts });
}

/** The same on phones alone, where up to eight can play. */
const bar = (people: number, seed = 1, options: Options = {}) => new TestTable(pocketMeta(meta)!, rules, { people, bots: 0, seed, options, pocket: true });

const stateOf = (t: TestTable) => t.table.state as State;
const viewOf = (t: TestTable, me: PlayerId | null = null) => t.view(me).view as View;
const mineOf = (t: TestTable, me: PlayerId) => viewOf(t, me).mine!;
const tileOf = (t: TestTable, me: PlayerId, tile: Tile): MyTile => mineOf(t, me).hand.find((x) => x.tile === tile)!;
const newest = (t: TestTable) => stateOf(t).news.at(-1)!.text;
const lines = (t: TestTable) => stateOf(t).news.map((x) => x.text);
const seconds = (t: TestTable) => (t.table.clock ? t.table.clock.total / 1000 : null);

/** "56 66 62": tiles from left to right, as they lie. The first one named was the first one played. */
function lineOf(text: string): Placed[] {
  const halves = text ? text.split(" ") : [];
  return halves.map((x, i) => ({ tile: forHolding([x, `${x[1]}${x[0]}`])[0], left: Number(x[0]), right: Number(x[1]), who: "p1", n: i + 1 }));
}

interface Position {
  hands: Tile[][];
  line: string;
  /** What will be drawn, in that order. Nothing, unless it is said. */
  boneyard?: Tile[];
  turn?: PlayerId;
  scores?: number[];
  options?: Options;
}

/** A hand laid out on purpose. p1 is asked, unless it says otherwise. */
function position({ hands, line, boneyard = [], turn = "p1", scores, options }: Position): TestTable {
  const t = table({ people: hands.length, options });
  const s = stateOf(t);
  const each = <T,>(list: T[]) => Object.fromEntries(s.order.map((id, i) => [id, list[i]]));
  // As if a tile that didn't fit had just been looked at, so that the next thing is to ask whoever's turn it is.
  t.table.state = { ...s, phase: "drawn", turn, hands: each(hands), line: lineOf(line), boneyard: [...boneyard].reverse(), scores: scores ? each(scores) : s.scores } satisfies State;
  t.skip();
  return t;
}

const play = (tile: Tile, end?: "left" | "right"): Move => ({ type: "play", tile, ...(end ? { end } : {}) });
const DRAW: Move = { type: "draw" };

function refusal(t: TestTable, me: PlayerId, move: unknown): string {
  const before = JSON.stringify(t.table.state);
  const res = t.move(me, move, { quiet: true });
  expect(JSON.stringify(t.table.state)).toBe(before);
  return res.ok ? "it was allowed" : res.message;
}

/* ------------------------------------------------------------------ */

describe("the tiles", () => {
  it("are 28, every pair of numbers once, with 168 dots", () => {
    expect(ALL_TILES).toHaveLength(28);
    expect(new Set(ALL_TILES).size).toBe(28);
    expect(pipsIn(ALL_TILES)).toBe(168);
  });

  it("are called what people call them", () => {
    expect(["64", "33", "50", "00"].map(tileName)).toEqual(["six-four", "double three", "five-blank", "double blank"]);
  });

  it("start with the highest double, or the heaviest tile if there is none", () => {
    expect(starter(["65", "11", "33", "64"])).toBe("33");
    expect(starter(["00", "65"])).toBe("00");
    expect(starter(["61", "54", "20"])).toBe("54");
    // Both weigh nine. The one with the six goes first.
    expect(starter(["54", "63"])).toBe("63");
  });
});

describe("dealing", () => {
  it.each([[2, 7, 14], [3, 5, 13], [4, 5, 8]])("gives %i players %i tiles each", (people, each, rest) => {
    const v = viewOf(table({ people }));
    expect(Object.values(v.players).map((p) => p.tiles)).toEqual(Array(people).fill(each));
    expect(v).toMatchObject({ phase: "deal", boneyard: rest, turn: null, ends: null, total: null, wanted: "", first: -1, line: [] });
  });

  it("says how many tiles sleep, also when nobody may draw them", () => {
    expect(newest(table())).toBe("5 tiles each, and 8 in the boneyard.");
    expect(newest(table({ options: { draw: "block" } }))).toBe("5 tiles each. The other 8 sit this one out.");
  });

  it("plays the highest double by itself, and the player after that is next", () => {
    for (let seed = 1; seed <= 20; seed++) {
      const t = table({ seed });
      const { hands, order } = stateOf(t);
      const first = starter(Object.values(hands).flat());
      const who = order.find((id) => hands[id].includes(first))!;
      expect(rules.waiting(stateOf(t))).toEqual([]);
      t.pass();
      const v = viewOf(t);
      expect(v.line).toEqual([{ tile: first, left: Number(first[0]), right: Number(first[1]), who, n: 1 }]);
      expect(v.turn).toBe(nextSeat(order, who));
      expect(lines(t)).toContain(first[0] === first[1] ? `{${who}} has the ${tileName(first)} and starts with it.` : `Nobody has a double. {${who}} has the ${tileName(first)}, the heaviest tile, and starts.`);
    }
  });

  it("starts with the heaviest tile when nobody has a double", () => {
    const t = table({ people: 2 });
    Object.assign(stateOf(t), { hands: { p1: ["61", "20", "10"], p2: ["54", "30", "32"] } });
    t.pass();
    expect(viewOf(t).line).toMatchObject([{ tile: "54", left: 5, right: 4, who: "p2" }]);
    expect(newest(t)).toBe("Nobody has a double. {p2} has the five-four, the heaviest tile, and starts.");
  });
});

describe("without a TV", () => {
  it.each([[2, 7, 14, 6], [4, 5, 8, 6], [5, 5, 30, 9], [6, 5, 25, 9], [8, 5, 15, 9]])("gives %i players %i tiles each and leaves %i, up to double %i", (people, each, rest, highest) => {
    const v = viewOf(bar(people));
    expect(Object.values(v.players).map((p) => p.tiles)).toEqual(Array(people).fill(each));
    expect(v).toMatchObject({ boneyard: rest, highest });
  });

  it("seats eight, and the TV still four", () => {
    expect(pocketMeta(meta)!.players).toMatchObject({ min: 1, max: 8, fillTo: 2 });
    expect(meta.players.max).toBe(4);
  });

  it("plays five and more with a set of 55 tiles, every pair of numbers up to nine once", () => {
    expect(TILES[9]).toHaveLength(55);
    expect(new Set(TILES[9]).size).toBe(55);
    expect(TILES[9]).toEqual(expect.arrayContaining([...ALL_TILES]));
    expect(["87", "99", "90"].map(tileName)).toEqual(["eight-seven", "double nine", "nine-blank"]);
    expect(anyOf([8, 7])).toBe("an eight or a seven");
    expect([noneOf([8, 9]), noneOf([8, 1])]).toEqual(["no eight and no nine", "no eights or ones"]);
  });

  it("lets the computer reckon with the tiles of that set", () => {
    // Nobody can follow on eights but the player itself, and the next one is known to have no nines.
    const t = bar(5);
    const s = stateOf(t);
    const hands = { p1: ["98", "80", "10"], p2: ["31", "42"], p3: ["65"], p4: ["77", "66"], p5: ["55", "54"] };
    t.table.state = { ...s, phase: "drawn", turn: "p1", hands, line: lineOf("80 01 18"), boneyard: ["99"] } satisfies State;
    t.skip();
    expect(t.view("p1").view).toMatchObject({ phase: "play", wanted: "an eight" });
    expect(chooseMove(viewOf(t, "p1"), "p1")).toMatchObject({ type: "play", tile: "98" });
  });

  it("sends nobody to a TV in a refusal", () => {
    const said = new Set<string>();
    for (let seed = 1; seed <= 3; seed++) {
      const t = bar(6, seed);
      while (!t.over) {
        for (const p of t.people) if (stateOf(t).turn !== p.id || !rules.waiting(stateOf(t)).length) said.add(refusal(t, p.id, DRAW));
        if (t.answer() === 0) t.pass();
      }
    }
    expect(said).toContain("This hand is over. The dots are being counted.");
    expect([...said].join()).not.toMatch(/\bTV\b|look up/i);
  });

  it("folds a line of any length into any room without one tile on another", () => {
    const rng = seededRng(3);
    for (let round = 0; round < 120; round++) {
      // As long a line as can be made by putting down whatever fits.
      let line: Placed[] = [];
      for (const tile of shuffle(TILES[9], rng).flatMap((x, _, all) => [x, ...all.slice(0, 4)])) {
        if (line.some((x) => x.tile === tile)) continue;
        const open = openNumbers(line);
        const end = !line.length || tile.includes(`${open[1]}`) ? "right" : tile.includes(`${open[0]}`) ? "left" : null;
        if (end) line = lay(line, tile, end, "p1");
      }
      const reach = 2.4 + (round % 24) * 0.4;
      const mark = 1.2 + (round % 7) * 0.4;
      const flat = round % 2 === 1;
      const { spots, marks, x, y, w, h } = layOut(line, line.findIndex((p) => p.n === 1), { reach, mark, flat });
      const boxes = [...spots.map((s) => ({ x: s.x, y: s.y, w: s.lying ? 2 : 1, h: s.lying ? 1 : 2 })), ...Object.values(marks).map((m) => ({ ...m, w: mark, h: mark }))];
      expect(boxes).toHaveLength(line.length + 2);
      boxes.forEach((a, i) => {
        for (const b of boxes.slice(i + 1)) if (Math.abs(a.x - b.x) < (a.w + b.w) / 2 - 0.001 && Math.abs(a.y - b.y) < (a.h + b.h) / 2 - 0.001) throw new Error(`two things lie on each other, ${line.length} tiles, reach ${reach}, mark ${mark}, ${flat ? "flat" : "across"}`);
        if (Math.abs(a.x - x) + a.w / 2 > w / 2 + 0.001 || Math.abs(a.y - y) + a.h / 2 > h / 2 + 0.001) throw new Error("something sticks out");
      });
    }
  });
});

describe("putting a tile down", () => {
  const two = (opts: Partial<Position> = {}) => position({ hands: [["65", "52", "31"], ["20", "43", "30"]], line: "54 42", ...opts });

  it("goes to either end, turned so that the numbers meet", () => {
    const t = two();
    expect(viewOf(t)).toMatchObject({ phase: "play", turn: "p1", next: "p2", wanted: "a five or a two", first: 0 });
    expect(viewOf(t).ends).toEqual({ left: { number: 5, double: false, counts: 5 }, right: { number: 2, double: false, counts: 2 } });
    t.move("p1", play("65", "left"));
    t.move("p2", play("20", "right"));
    expect(viewOf(t).line.map((x) => `${x.left}${x.right}`)).toEqual(["65", "54", "42", "20"]);
    expect(viewOf(t).line.map((x) => x.n)).toEqual([3, 1, 2, 4]);
    expect(viewOf(t)).toMatchObject({ wanted: "a six or a blank", first: 1, last: { type: "play", who: "p2", tile: "20", end: "right", scored: 0 } });
    expect(lines(t).slice(-2)).toEqual(["{p1} plays the six-five.", "{p2} plays the two-blank."]);
  });

  it("tells the phone which ends each tile fits, and why the others don't", () => {
    const t = two();
    expect(mineOf(t, "p1").hand.map((x) => x.tile)).toEqual(["65", "52", "31"]);
    expect(tileOf(t, "p1", "65")).toEqual({ tile: "65", a: 6, b: 5, name: "six-five", fits: [{ end: "left", leaves: 6, scores: 0 }], playable: true, choose: false, why: null });
    expect(tileOf(t, "p1", "52")).toMatchObject({ fits: [{ end: "left", leaves: 2 }, { end: "right", leaves: 5 }], playable: true, choose: true });
    expect(tileOf(t, "p1", "31")).toMatchObject({ fits: [], playable: false, choose: false, why: "The three-one has no five and no two." });
    // Whoever is waiting can plan ahead.
    expect(tileOf(t, "p2", "20")).toMatchObject({ fits: [{ end: "right", leaves: 0 }], playable: false, why: "It isn't your turn yet." });
    expect(viewOf(t).mine).toBeUndefined();
  });

  it("turns away what isn't allowed, and says what to do instead", () => {
    const t = two();
    expect(refusal(t, "p2", play("20"))).toBe("It isn't your turn yet.");
    expect(refusal(t, "p1", play("20"))).toBe("You don't have that tile. Pick one from your hand.");
    expect(refusal(t, "p1", play("31"))).toBe("The three-one doesn't fit. You need a five or a two.");
    expect(refusal(t, "p1", play("65", "right"))).toBe("The six-five doesn't fit there. Put it at the other end.");
    expect(refusal(t, "p1", play("52"))).toBe("The five-two fits both ends. Choose one.");
    expect(refusal(t, "p1", DRAW)).toBe("You have a tile that fits. Play it instead of drawing.");
    expect(refusal(t, "p1", play("56"))).toBe("You don't have that tile. Pick one from your hand.");
    expect(refusal(table(), "p1", DRAW)).toBe("The tiles are still going round. One moment.");
  });

  it("needs no end when the tile fits only one, or when it makes no difference", () => {
    const one = two();
    one.move("p1", play("65"));
    expect(openNumbers(stateOf(one).line)).toEqual([6, 2]);
    const same = position({ hands: [["65", "31"], ["20", "43"]], line: "54 42 25" });
    expect(viewOf(same).wanted).toBe("a five");
    expect(tileOf(same, "p1", "65")).toMatchObject({ fits: [{ end: "left" }, { end: "right" }], choose: false });
    same.move("p1", play("65"));
    expect(openNumbers(stateOf(same).line)).toEqual([6, 5]);
  });

  it("asks for the end after all when a double makes the ends count differently", () => {
    const line = lineOf("55 54 42 25");
    expect(endMatters(line, "65", false)).toBe(false);
    expect(endMatters(line, "65", true)).toBe(true);
    expect(endsTotal(lay(line, "65", "left", "p1"))).toBe(11);
    expect(endsTotal(lay(line, "65", "right", "p1"))).toBe(16);
  });

  it("knocks when somebody has one tile left", () => {
    const t = position({ hands: [["65", "31"], ["20", "43"]], line: "54 42" });
    t.move("p1", play("65"));
    expect(stateOf(t).news.at(-1)).toMatchObject({ text: "{p1} plays the six-five and has one tile left.", sound: "knock", who: "p1" });
  });

  it("never plays somebody's last tile, or their only one that fits, for them", () => {
    const last = position({ hands: [["65"], ["20", "43"]], line: "54 42" });
    expect(viewOf(last)).toMatchObject({ phase: "play", forced: false });
    expect(rules.waiting(stateOf(last))).toEqual(["p1"]);
    const only = position({ hands: [["65", "31"], ["20", "43"]], line: "54 42" });
    expect(rules.waiting(stateOf(only))).toEqual(["p1"]);
  });
});

describe("drawing", () => {
  const stumped = (boneyard: Tile[], opts: Partial<Position> = {}) => position({ hands: [["31", "00"], ["20", "43"]], line: "54 42", boneyard, ...opts });

  it("goes one tile at a time until one fits, and that one plays itself", () => {
    const t = stumped(["33", "66", "65", "11"]);
    expect(viewOf(t)).toMatchObject({ phase: "draw", turn: "p1", prompt: "{p1} can't play and has to draw." });
    expect(viewOf(t, "p1")).toMatchObject({ prompt: "You have no five and no two. Draw a tile.", mine: { draw: true, drawn: null } });
    expect(refusal(t, "p1", play("31"))).toBe("Nothing in your hand fits. Draw a tile.");

    t.move("p1", DRAW);
    expect(newest(t)).toBe("{p1} can't play and draws a tile.");
    expect(viewOf(t, "p1")).toMatchObject({ phase: "drawn", prompt: "That one doesn't fit.", boneyard: 3, mine: { draw: false, drawn: "33" } });
    expect(viewOf(t).players.p1).toMatchObject({ tiles: 3, drew: 1 });
    expect(rules.waiting(stateOf(t))).toEqual([]);
    expect(seconds(t)).toBeLessThan(1);
    expect(refusal(t, "p1", DRAW)).toBe("That one doesn't fit. You can draw again in a moment.");

    t.pass();
    expect(viewOf(t, "p1")).toMatchObject({ phase: "draw", prompt: "Still nothing. Draw another tile.", mine: { drawn: "33" } });
    t.move("p1", DRAW);
    expect(newest(t)).toBe("{p1} draws another. That makes 2.");
    t.pass();
    t.move("p1", DRAW);
    expect(newest(t)).toBe("{p1} draws another, and this one fits.");
    expect(viewOf(t, "p1")).toMatchObject({ phase: "play", forced: true, prompt: "It fits, so it plays itself.", boneyard: 1, mine: { drawn: "65" } });
    expect(viewOf(t).prompt).toBe("{p1} drew a tile that fits.");
    expect(rules.waiting(stateOf(t))).toEqual([]);

    t.pass();
    expect(newest(t)).toBe("{p1} plays the six-five.");
    expect(viewOf(t)).toMatchObject({ turn: "p2", phase: "play" });
    expect(viewOf(t).players.p1).toMatchObject({ tiles: 4, drew: 0 });
    expect(mineOf(t, "p1").drawn).toBeNull();
  });

  it("leaves the choice to the player when the new tile fits both ends", () => {
    const t = stumped(["52"]);
    t.move("p1", DRAW);
    expect(viewOf(t, "p1")).toMatchObject({ phase: "play", forced: false, prompt: "It fits both ends. Choose one.", mine: { drawn: "52" } });
    expect(rules.waiting(stateOf(t))).toEqual(["p1"]);
    expect(tileOf(t, "p1", "52").choose).toBe(true);
    t.move("p1", play("52", "right"));
    expect(openNumbers(stateOf(t).line)).toEqual([5, 5]);
  });

  it("keeps what was drawn between the player and the boneyard", () => {
    const t = stumped(["33", "66", "65"]);
    t.move("p1", DRAW);
    for (const me of [null, "p2"]) expect(JSON.stringify(viewOf(t, me))).not.toContain('"33"');
    expect(viewOf(t).last).toEqual({ type: "draw", who: "p1" });
    expect(lines(t).join()).not.toContain("three");
  });

  it("ends in a pass when the boneyard runs out first", () => {
    const t = stumped(["33"]);
    t.move("p1", DRAW);
    expect(newest(t)).toBe("{p1} draws the last tile in the boneyard, and it doesn't fit either.");
    expect(viewOf(t)).toMatchObject({ phase: "pass", turn: "p1", boneyard: 0 });
    t.pass();
    expect(viewOf(t)).toMatchObject({ phase: "play", turn: "p2" });
  });
});

describe("passing", () => {
  it("happens by itself when there is nothing to draw, and the table says why", () => {
    const t = position({ hands: [["31", "00"], ["20", "43"], ["11", "10"]], line: "54 42" });
    expect(viewOf(t)).toMatchObject({ phase: "pass", turn: "p1", prompt: "{p1} can't play." });
    expect(viewOf(t, "p1").prompt).toBe("You have no five and no two, so you pass.");
    expect(viewOf(t).players.p1.passed).toBe(true);
    expect(rules.waiting(stateOf(t))).toEqual([]);
    expect(refusal(t, "p1", DRAW)).toBe("You can't play this time, so you pass.");
    t.pass();
    expect(newest(t)).toBe("{p1} has no five and no two, and passes.");
    expect(viewOf(t)).toMatchObject({ turn: "p2", last: { type: "pass", who: "p1" } });
    expect(viewOf(t).players.p1.passed).toBe(true);
  });

  it("is all there is in the game without drawing, however many tiles are left over", () => {
    const t = position({ hands: [["31", "00"], ["20", "43"]], line: "54 42", boneyard: ["65", "55"], options: { draw: "block" } });
    expect(viewOf(t)).toMatchObject({ phase: "pass", turn: "p1", boneyard: 2, drawing: false });
    t.pass();
    expect(viewOf(t)).toMatchObject({ phase: "play", turn: "p2", boneyard: 2 });
  });

  it("remembers what a player is known not to have", () => {
    const t = position({ hands: [["31", "43"], ["20", "50", "61"]], line: "54 42", options: { draw: "block" } });
    expect(viewOf(t).players.p1.lacks).toEqual([2, 5]);
    t.pass();
    t.move("p2", play("20"));
    expect(viewOf(t).players.p1.lacks).toEqual([0, 2, 5]);
    expect(viewOf(t).players.p2.lacks).toEqual([]);
  });

  it("forgets the older numbers when an unknown tile comes in", () => {
    const drawing = (boneyard: Tile[]) => {
      const t = position({ hands: [["31", "11"], ["20", "43"]], line: "54 42", boneyard });
      stateOf(t).lacks.p1 = [0, 6, 5, 2];
      t.move("p1", DRAW);
      return viewOf(t).players.p1.lacks;
    };
    // It could be the six-blank, for all they know. But it is no five and no two.
    expect(drawing(["60", "65"])).toEqual([2, 5]);
    // A tile that fits goes straight onto the table, so the hand is what it was.
    expect(drawing(["65"])).toEqual([0, 2, 5, 6]);
  });
});

describe("the end of a hand", () => {
  it("pays the first one out for the dots in all the other hands", () => {
    const t = position({ hands: [["53"], ["61", "33"], ["00"], ["64", "10"]], line: "54 42" });
    t.move("p1", play("53"));
    expect(stateOf(t).news.at(-1)).toMatchObject({ text: "{p1} plays the five-three and is out.", sound: "win" });
    expect(viewOf(t)).toMatchObject({ phase: "end", turn: null, ended: { how: "out", who: "p1" }, summary: null, prompt: "{p1} is out." });
    expect(viewOf(t, "p1").prompt).toBe("You're out.");
    expect(JSON.stringify(viewOf(t))).not.toContain('"61"');
    expect(refusal(t, "p2", DRAW)).toBe("This hand is over. Look up, the dots are being counted.");

    t.pass();
    // 7 + 6, nothing for the double blank, 10 + 1.
    expect(newest(t)).toBe("{p1} takes 24 points for the dots in the other hands.");
    expect(seconds(t)).toBe(7);
    expect([null, "p1", "p2", "p3"].map((me) => viewOf(t, me).prompt)).toEqual([newest(t), "You take 24 points.", "You had 13 dots left.", "You had 0 dots left."]);
    const { summary } = viewOf(t);
    expect(summary).toMatchObject({ how: "out", winners: ["p1"], final: false });
    expect(summary!.rows).toEqual([
      { id: "p1", tiles: [], pips: 0, pays: 0, won: true, fives: 0, points: 24, total: 24, place: 1 },
      { id: "p2", tiles: ["61", "33"], pips: 13, pays: 13, won: false, fives: 0, points: 0, total: 0, place: 2 },
      { id: "p3", tiles: ["00"], pips: 0, pays: 0, won: false, fives: 0, points: 0, total: 0, place: 2 },
      { id: "p4", tiles: ["64", "10"], pips: 11, pays: 11, won: false, fives: 0, points: 0, total: 0, place: 2 },
    ]);
  });

  it("copes with a hand that is worth nothing", () => {
    const t = position({ hands: [["53"], ["00"]], line: "54 42" });
    t.move("p1", play("53"));
    t.pass();
    expect(newest(t)).toBe("{p1} is out, but there isn't a dot left to be paid for.");
    expect(viewOf(t).summary!.winners).toEqual(["p1"]);
    expect(viewOf(t, "p1").prompt).toBe("You win the hand, but it isn't worth anything.");
  });

  it("gives the lightest hand the difference when nobody can play", () => {
    const t = position({ hands: [["53", "61"], ["64", "10"], ["66"]], line: "54 42" });
    t.move("p1", play("53"));
    expect(newest(t)).toBe("Nobody has a three or a two, so the line is stuck.");
    expect(viewOf(t)).toMatchObject({ phase: "end", ended: { how: "stuck", who: null }, prompt: "Nobody can play any more. The lightest hand wins." });
    t.pass();
    // 7 against 11 and 12: four more, and five more.
    expect(newest(t)).toBe("{p1} has the lightest hand and wins the difference, 9 points.");
    expect(viewOf(t).summary).toMatchObject({ how: "stuck", winners: ["p1"] });
    expect(viewOf(t).summary!.rows.map((row) => [row.id, row.pips, row.pays])).toEqual([["p1", 7, 0], ["p2", 11, 4], ["p3", 12, 5]]);
    expect(viewOf(t).sheet).toEqual([{ how: "stuck", winners: ["p1"], won: 9, pips: { p1: 7, p2: 11, p3: 12 }, pays: { p1: 0, p2: 4, p3: 5 }, fives: { p1: 0, p2: 0, p3: 0 }, points: { p1: 9, p2: 0, p3: 0 } }]);
  });

  it("lets equally light hands share it, without halves", () => {
    const t = position({ hands: [["53", "61"], ["60", "10"], ["66"]], line: "54 42" });
    t.move("p1", play("53"));
    t.pass();
    expect(newest(t)).toBe("{p1} and {p2} are equally light and share the difference, 2 points each.");
    expect(stateOf(t).scores).toEqual({ p1: 2, p2: 2, p3: 0 });
    const even = position({ hands: [["53", "61"], ["60", "10"]], line: "54 42" });
    even.move("p1", play("53"));
    even.pass();
    expect(newest(even)).toBe("{p1} and {p2} are equally light, and there is nothing to share.");
  });

  it("gets stuck without drawing too, whatever is asleep in the boneyard", () => {
    const t = position({ hands: [["53", "61"], ["64", "10"]], line: "54 42", boneyard: ["32"], options: { draw: "block" } });
    t.move("p1", play("53"));
    expect(viewOf(t).phase).toBe("end");
  });

  it("doesn't make anybody empty the boneyard for a number that is used up", () => {
    const t = position({ hands: [["65", "00"], ["33"]], line: "50 01 15 55 52 23 35 54 46", boneyard: ["11", "22"] });
    t.move("p1", play("65", "right"));
    expect(newest(t)).toBe("That was the last tile with a five, so nobody can play any more.");
    expect(viewOf(t)).toMatchObject({ phase: "end", boneyard: 2 });
    t.pass();
    expect(stateOf(t).scores).toEqual({ p1: 6, p2: 0 });
  });

  it("can come with the last tile of the boneyard", () => {
    const t = position({ hands: [["31", "11"], ["43", "61"]], line: "54 42", boneyard: ["33"] });
    t.move("p1", DRAW);
    expect(viewOf(t)).toMatchObject({ phase: "end", ended: { how: "stuck" } });
  });
});

describe("all fives", () => {
  const fives = { fives: true };

  it.each([
    // The first tile is both ends at once.
    ["55", 10, 10],
    ["64", 10, 10],
    ["63", 9, 0],
    // Nothing is a multiple of five as well, but it doesn't pay.
    ["00", 0, 0],
    // A double at an end counts both halves: 10 + 2, 10 + 0, 8 + 12.
    ["55 52", 12, 0],
    ["55 50", 10, 10],
    ["44 46 66", 20, 20],
    // In the middle it counts nothing: 4 + 1.
    ["45 55 51", 5, 5],
  ])("adds up the ends of %s to %i, which pays %i", (text, total, pays) => {
    expect(endsTotal(lineOf(text))).toBe(total);
    expect(fivesFor(lineOf(text))).toBe(pays);
  });

  it("says what each end counts for", () => {
    expect(endCounts(lineOf("55 52"))).toEqual({ left: 10, right: 2 });
    const t = position({ hands: [["32", "31"], ["20", "43"]], line: "55 52", options: fives });
    expect(viewOf(t)).toMatchObject({ total: 12, ends: { left: { number: 5, double: true, counts: 10 }, right: { number: 2, double: false, counts: 2 } } });
  });

  it("pays at once, and warns the phone beforehand", () => {
    const t = position({ hands: [["52", "31", "11"], ["53", "43"]], line: "54 42", options: fives });
    expect(tileOf(t, "p1", "52").fits).toEqual([{ end: "left", leaves: 2, scores: 0 }, { end: "right", leaves: 5, scores: 10 }]);
    t.move("p1", play("52", "right"));
    expect(stateOf(t).news.at(-1)).toMatchObject({ text: "{p1} plays the five-two for 10 points.", sound: "chips" });
    expect(viewOf(t)).toMatchObject({ total: 10, last: { scored: 10 } });
    expect(viewOf(t).players.p1).toMatchObject({ score: 10, fives: 10, place: 1 });
    expect(t.view(null).seats[0].score).toBe(10);
  });

  it("pays for the first tile of a hand", () => {
    const t = table({ people: 2, options: fives });
    Object.assign(stateOf(t), { hands: { p1: ["55", "20", "10"], p2: ["54", "30", "32"] } });
    t.pass();
    expect(newest(t)).toBe("{p1} has the double five and starts with it for 10 points.");
    expect(stateOf(t).scores).toEqual({ p1: 10, p2: 0 });
  });

  it("is added to what the hand brings", () => {
    const t = position({ hands: [["52"], ["61", "33"]], line: "54 42", options: fives });
    t.move("p1", play("52", "right"));
    expect(newest(t)).toBe("{p1} plays the five-two for 10 points and is out.");
    t.pass();
    expect(viewOf(t).summary!.rows[0]).toMatchObject({ id: "p1", fives: 10, points: 23, total: 23 });
    expect(stateOf(t).sheet[0]).toMatchObject({ won: 13, fives: { p1: 10, p2: 0 }, points: { p1: 23, p2: 0 } });
  });

  it("ends the match on the spot when somebody gets to the target", () => {
    const t = position({ hands: [["52", "31", "11"], ["53", "43"]], line: "54 42", scores: [95, 98], options: fives });
    t.move("p1", play("52", "right"));
    expect(stateOf(t).news.at(-1)).toMatchObject({ text: "{p1} plays the five-two for 10 points. That makes 105, and wins the match.", sound: "win" });
    expect(viewOf(t)).toMatchObject({ phase: "end", turn: null, ended: { how: "target", who: "p1" }, prompt: "{p1} has 105 points, and that wins the match." });
    expect(viewOf(t, "p1").prompt).toBe("You have 105 points, and that wins the match.");
    t.pass();
    // The six dots p1 still holds and the fifteen of p2 are shown, and pay nothing.
    expect(newest(t)).toBe("{p1} has all the points it takes, so the dots that are left don't count.");
    expect(viewOf(t).summary).toMatchObject({ how: "target", winners: ["p1"], final: true });
    expect(viewOf(t).summary!.rows.map((row) => [row.id, row.pips, row.pays, row.points, row.total])).toEqual([["p1", 6, 0, 10, 105], ["p2", 15, 0, 0, 98]]);
    t.pass();
    expect(newest(t)).toBe("{p1} wins.");
    expect(t.table.results!.headline).toBe("Ana wins with 105 points");
  });

  it("still counts the dots if the tile that gets there is also the last one", () => {
    const t = position({ hands: [["52"], ["61", "33"]], line: "54 42", scores: [95, 98], options: fives });
    t.move("p1", play("52", "right"));
    expect(viewOf(t).ended).toEqual({ how: "out", who: "p1" });
    t.pass();
    expect(stateOf(t).scores).toEqual({ p1: 118, p2: 98 });
  });

  it("doesn't end a single hand, which has no target", () => {
    const t = position({ hands: [["52", "31", "11"], ["53", "43"]], line: "54 42", options: { fives: true, target: 1 } });
    t.move("p1", play("52", "right"));
    expect(viewOf(t)).toMatchObject({ phase: "play", turn: "p2", ended: null });
  });

  it("pays nothing when it is switched off", () => {
    const t = position({ hands: [["52", "31"], ["20", "43"]], line: "54 42" });
    t.move("p1", play("52", "right"));
    expect(stateOf(t).scores.p1).toBe(0);
    expect(viewOf(t).total).toBeNull();
  });
});

describe("the match", () => {
  const nearly = (scores: number[], options?: Options) => {
    const t = position({ hands: [["53"], ["61", "33"], ["00"], ["64", "10"]], line: "54 42", scores, options });
    t.move("p1", play("53"));
    t.pass();
    return t;
  };

  it("goes on with a new hand until somebody has a hundred", () => {
    const t = nearly([75, 90, 0, 0]);
    expect(viewOf(t).summary!.final).toBe(false);
    t.pass();
    expect(viewOf(t)).toMatchObject({ phase: "deal", handNo: 2, line: [], boneyard: 8, summary: null, ended: null });
    expect(stateOf(t).scores).toEqual({ p1: 99, p2: 90, p3: 0, p4: 0 });
    expect(viewOf(t).sheet).toHaveLength(1);
  });

  it("ends after the hand in which somebody gets there", () => {
    const t = nearly([80, 90, 0, 90]);
    expect(viewOf(t).summary!.final).toBe(true);
    expect(t.over).toBe(false);
    t.pass();
    expect(t.table.results).toEqual({
      places: [
        { id: "p1", score: 104, place: 1 },
        { id: "p2", score: 90, place: 2 },
        { id: "p4", score: 90, place: 2 },
        { id: "p3", score: 0, place: 4 },
      ],
      headline: "Ana wins with 104 points",
    });
  });

  it("can be won by two at once, if equally light hands get there together", () => {
    const t = position({ hands: [["53", "61"], ["60", "10"], ["66"]], line: "54 42", scores: [98, 98, 50] });
    t.move("p1", play("53"));
    t.pass();
    t.pass();
    expect(newest(t)).toBe("{p1} and {p2} share the win.");
    expect(t.table.results!.headline).toBe("Ana and Bo share the win with 100 points");
  });

  it("goes to two hundred, or is a single hand", () => {
    expect(nearly([80, 0, 0, 0], { target: 200 }).table.state).toMatchObject({ target: 200 });
    expect(viewOf(nearly([80, 0, 0, 0], { target: 200 })).summary!.final).toBe(false);
    const single = nearly([0, 0, 0, 0], { target: 1 });
    expect(viewOf(single)).toMatchObject({ target: null, summary: { final: true } });
    single.pass();
    expect(single.over).toBe(true);
  });

  it("gives a single hand to whoever went out, even if it paid nothing", () => {
    const t = position({ hands: [["31", "00"], ["53"]], line: "54 42", turn: "p2", options: { target: 1 } });
    t.move("p2", play("53"));
    // The three-one was worth something. Without it there is only the double blank.
    stateOf(t).hands.p1 = ["00"];
    t.pass();
    expect(viewOf(t).summary!.rows.map((row) => [row.id, row.total, row.place])).toEqual([["p2", 0, 1], ["p1", 0, 2]]);
    t.pass();
    expect(newest(t)).toBe("{p2} wins.");
    expect(t.table.results).toEqual({ places: [{ id: "p2", score: 0, place: 1 }, { id: "p1", score: 0, place: 2 }], headline: "Bo wins" });
  });
});

describe("time", () => {
  const options = { clock: 25 };
  /** Until the clock runs out. A phone that is awake is looked in on before that, and left alone. */
  const wait = (t: TestTable) => {
    for (const before = t.step; t.step === before; ) t.pass();
  };

  it("has no clock unless the host wants one, and drawing gets less of it", () => {
    const hands = [["65", "31"], ["20", "43"]];
    expect(seconds(position({ hands, line: "54 42" }))).toBeNull();
    expect(seconds(position({ hands, line: "54 42", options }))).toBe(25);
    expect(seconds(position({ hands: [["31", "00"], ["20", "43"]], line: "54 42", boneyard: ["65"], options }))).toBe(10);
  });

  it("plays something sensible for whoever is late", () => {
    const t = position({ hands: [["65", "31"], ["20", "43"]], line: "54 42", options });
    wait(t);
    expect(lines(t).slice(-2)).toEqual(["The table plays for {p1}.", "{p1} plays the six-five and has one tile left."]);
    const drawing = position({ hands: [["31", "00"], ["20", "43"]], line: "54 42", boneyard: ["65", "66"], options });
    wait(drawing);
    expect(newest(drawing)).toBe("{p1} draws a tile, and it fits.");
    // A tile that plays itself was never late.
    wait(drawing);
    expect(newest(drawing)).toBe("{p1} plays the six-five.");
    expect(lines(drawing).filter((x) => x.startsWith("The table"))).toHaveLength(1);
  });

  it("finishes the drawing for whoever is late, and says so once", () => {
    const t = position({ hands: [["31", "00"], ["20", "43"]], line: "54 42", boneyard: ["33", "66", "52", "11"] });
    const before = stateOf(t).news.length;
    t.skip();
    // From here on nobody has to press anything, until there is something to choose.
    while (!rules.waiting(stateOf(t)).length) t.pass();
    expect(viewOf(t)).toMatchObject({ phase: "play", turn: "p1", forced: false });
    t.skip();
    expect(lines(t).slice(before)).toEqual([
      "The table plays for {p1}.",
      "{p1} can't play and draws a tile.",
      "{p1} draws another. That makes 2.",
      "{p1} draws another, and this one fits.",
      expect.stringMatching(/^\{p1\} plays the five-two/),
    ]);
    // The next time they are late is a new story.
    expect(stateOf(t)).toMatchObject({ turn: "p2", late: false });
  });

  it("doesn't make the family wait while a computer draws tile after tile", () => {
    const t = new TestTable(meta, rules, { people: 1, bots: 1 });
    const s = stateOf(t);
    t.table.state = { ...s, phase: "draw", turn: "b1", hands: { p1: ["20", "43"], b1: ["31", "00"] }, line: lineOf("54 42"), boneyard: ["11", "65", "66", "33"] } satisfies State;
    t.table.clock = null;
    t.pass();
    expect(viewOf(t)).toMatchObject({ phase: "drawn", turn: "b1", boneyard: 3 });
    t.pass();
    expect(viewOf(t)).toMatchObject({ phase: "drawn", boneyard: 2 });
    t.pass();
    expect(viewOf(t)).toMatchObject({ phase: "play", forced: true, boneyard: 1 });
  });

  it("starts a new step for every moment", () => {
    const t = table({ seed: 9 }).play();
    expect(new Set(t.steps).size).toBe(t.steps.length);
  });

  it("finishes a match in which every phone has gone to sleep", () => {
    const t = new TestTable(meta, rules, { people: 1, bots: 2, seed: 4 });
    t.asleep.add("p1");
    for (let i = 0; i < 3000 && !t.over; i++) t.pass();
    expect(t.over).toBe(true);
  });
});

describe("the computer player", () => {
  const thinks = (t: TestTable, me: PlayerId = "p1") => chooseMove(viewOf(t, me), me);

  it("does nothing while it isn't its turn", () => {
    const t = position({ hands: [["65", "31"], ["20", "43"]], line: "54 42" });
    expect(thinks(t, "p2")).toBeNull();
    expect(chooseMove(viewOf(t), "p1")).toBeNull();
  });

  it("gets rid of heavy tiles and doubles first", () => {
    expect(thinks(position({ hands: [["65", "50", "31"], ["20", "43", "11", "30"]], line: "54 42" }))).toEqual(play("65", "left"));
    expect(thinks(position({ hands: [["55", "53", "10"], ["20", "43", "11", "30"]], line: "54 42" }))).toEqual(play("55", "left"));
  });

  it("leaves the next player with numbers they are known not to have", () => {
    const t = position({ hands: [["53", "54", "00"], ["66", "64", "60"]], line: "51 12" });
    expect(thinks(t)).toEqual(play("54", "left"));
    stateOf(t).lacks.p2 = [2, 3];
    expect(thinks(t)).toEqual(play("53", "left"));
  });

  it("closes the line when its own hand is light, and not when it is heavy", () => {
    const line = "50 01 15 55 52 23 35 54 46";
    const boneyard = ["11", "22"];
    const closing = play("65", "right");
    expect(thinks(position({ hands: [["65", "60", "00"], ["66", "63", "62", "44"]], line, boneyard }))).toEqual(closing);
    expect(thinks(position({ hands: [["65", "66", "63", "62"], ["00"]], line, boneyard }))).not.toEqual(closing);
  });

  it("takes the points when there are any", () => {
    const hands = [["52", "65", "31"], ["20", "43", "11"]];
    expect(thinks(position({ hands, line: "54 42", options: { fives: true } }))).toEqual(play("52", "right"));
  });

  it("wins the match when it can", () => {
    // The five-one makes the ends four and one. That is five points, and usually the heavy six-four is worth more.
    const at = (score: number) =>
      thinks(position({ hands: [["64", "60", "51"], ["11", "10", "44"]], line: "40 05 52 26 66 63 33 35", scores: [score, 65], options: { fives: true } }));
    expect(at(50)).toEqual(play("64", "left"));
    expect(at(95)).toEqual(play("51", "right"));
  });

  const heaviest = (v: View): Move => {
    const [best] = v.mine!.hand.filter((x) => x.playable).sort((a, b) => b.a + b.b - a.a - a.b);
    return best ? play(best.tile, best.fits[0].end) : DRAW;
  };
  const anything = (v: View, rng: Rng): Move => {
    const ways = v.mine!.hand.filter((x) => x.playable).flatMap((x) => x.fits.map((fit) => play(x.tile, fit.end)));
    return ways.length ? pickOne(ways, rng) : DRAW;
  };

  /** One computer against one other player. Returns how many points it is ahead, and whether it won. */
  function duel(seed: number, target: number, other: (v: View) => Move): { ahead: number; won: boolean } {
    const t = table({ people: 2, seed, options: { target } });
    const computer = seed % 2 ? "p1" : "p2";
    while (!t.over) {
      const [id] = rules.waiting(stateOf(t));
      if (id) t.move(id, id === computer ? thinks(t, id) : other(viewOf(t, id)));
      else t.pass();
    }
    const { p1, p2 } = stateOf(t).scores;
    return { ahead: computer === "p1" ? p1 - p2 : p2 - p1, won: t.table.results!.places[0].id === computer };
  }
  const seeds = (n: number) => Array.from({ length: n }, (_, i) => i + 1);

  it("beats somebody who puts down anything that fits", () => {
    const rng = seededRng(5);
    const won = seeds(15).filter((seed) => duel(seed, 100, (v) => anything(v, rng)).won).length;
    expect(won).toBeGreaterThanOrEqual(12);
  });

  it("beats somebody who always plays their heaviest tile", () => {
    const ahead = seeds(150).reduce((sum, seed) => sum + duel(seed, 1, heaviest).ahead, 0);
    expect(ahead / 150).toBeGreaterThan(3);
  });

  it("is quick about it", () => {
    const view = viewOf(position({ hands: [["64", "60", "51", "11", "10", "44", "54"], ["31", "21"]], line: "40 05 52 26 66 63 33 35" }), "p1");
    const start = performance.now();
    for (let i = 0; i < 200; i++) chooseMove(view, "p1");
    expect((performance.now() - start) / 200).toBeLessThan(5);
  });
});

describe("whole matches", () => {
  const everyTile = (s: State): Tile[] => [...Object.values(s.hands).flat(), ...s.boneyard, ...s.line.map((x) => x.tile)];

  /** Every tile is in exactly one place, the line joins up, and the scores are the sum of the hands. */
  function check(s: State): void {
    const tiles = everyTile(s);
    const all = s.order.length > 4 ? 55 : 28;
    if (tiles.length !== all || new Set(tiles).size !== all) throw new Error(`the tiles don't add up at ${rules.step(s)}`);
    s.line.forEach((x, i) => {
      if (forHolding([`${x.left}${x.right}`, `${x.right}${x.left}`])[0] !== x.tile) throw new Error(`${x.tile} is not lying as it should`);
      if (i && s.line[i - 1].right !== x.left) throw new Error(`the line is broken before ${x.tile}`);
    });
    if ([...s.line].map((x) => x.n).sort((a, b) => a - b).some((n, i) => n !== i + 1)) throw new Error("the order of play is lost");
    const counted = s.phase === "score" || s.phase === "over";
    for (const id of s.order) {
      const sum = s.sheet.reduce((total, hand) => total + hand.points[id], 0) + (counted ? 0 : s.fivesNow[id]);
      if (sum !== s.scores[id]) throw new Error(`${id} has ${s.scores[id]} points and should have ${sum}`);
      if (s.lacks[id].some((n) => s.phase !== "score" && s.hands[id].some((tile) => tile.includes(`${n}`) && tile !== s.drawn))) throw new Error(`${id} has a number they are said to lack`);
    }
  }

  it("account for every tile after every move", () => {
    let games = 0;
    for (const people of [2, 3, 4]) {
      for (const draw of ["draw", "block"]) {
        for (const fives of [false, true]) {
          for (let seed = 1; seed <= 20; seed++) {
            const t = table({ people, seed: seed * 31 + people, options: { draw, fives, target: seed % 2 ? 100 : 1 } });
            while (!t.over) {
              check(stateOf(t));
              if (t.answer() === 0) t.pass();
            }
            check(stateOf(t));
            if (seed % 2) expect(Math.max(...Object.values(stateOf(t).scores))).toBeGreaterThanOrEqual(100);
            else expect(stateOf(t).sheet).toHaveLength(1);
            games++;
          }
        }
      }
    }
    expect(games).toBe(240);
  });

  it("do so with the double-nine set as well", () => {
    for (const people of [5, 6, 7, 8]) {
      for (let seed = 1; seed <= 6; seed++) {
        const t = bar(people, seed * 17 + people, { draw: seed % 3 ? "draw" : "block", fives: seed % 2 === 0, target: seed % 2 ? 100 : 200 });
        while (!t.over) {
          check(stateOf(t));
          // The last hand is a picture of its own before the game is over, for as long as people like to look.
          if (stateOf(t).phase === "score") expect(t.table.clock).toMatchObject({ reading: true });
          if (t.answer() === 0) t.pass();
        }
        check(stateOf(t));
      }
    }
  });

  /** What `me` may not see: the boneyard always, and the other hands until they are turned over. */
  function hiddenFrom(s: State, me: PlayerId | null): Tile[] {
    const shown = s.phase === "score" || s.phase === "over";
    return [...s.boneyard, ...(shown ? [] : s.order.filter((id) => id !== me).flatMap((id) => s.hands[id]))];
  }

  it("never show a screen a tile it shouldn't see", () => {
    for (let seed = 1; seed <= 9; seed++) {
      const t = table({ people: 2 + (seed % 3), seed, options: { draw: seed % 2 ? "draw" : "block", fives: seed % 4 < 2 } });
      while (!t.over) {
        const s = stateOf(t);
        // Lines from before the deal are about the same tiles in another hand.
        const deal = s.news.findLastIndex((x) => x.sound === "shuffle");
        const said = s.news.slice(deal + 1).map((x) => x.text).join(" ");
        for (const me of [null, ...s.order]) {
          const text = JSON.stringify(viewOf(t, me));
          for (const tile of hiddenFrom(s, me)) if (text.includes(`"${tile}"`)) throw new Error(`${me ?? "the TV"} can see ${tile} at ${t.step}`);
        }
        for (const tile of hiddenFrom(s, null)) if (said.includes(` ${tileName(tile)}`)) throw new Error(`the news names the ${tileName(tile)} at ${t.step}`);
        if (t.answer() === 0) t.pass();
      }
    }
  });

  it("look exactly the same when the hidden tiles are swapped round", () => {
    const rng = seededRng(7);
    for (let seed = 1; seed <= 9; seed++) {
      const t = table({ people: 2 + (seed % 3), seed, options: { fives: seed % 2 === 0 } });
      while (!t.over) {
        const s = stateOf(t);
        const shown = s.phase === "score";
        for (const me of [null, ...s.order]) {
          const hidden = shuffle(hiddenFrom(s, me), rng);
          const deal = (tiles: Tile[]) => hidden.splice(0, tiles.length);
          const hands = Object.fromEntries(s.order.map((id) => [id, id === me || shown ? s.hands[id] : deal(s.hands[id])]));
          const other: State = { ...s, hands, boneyard: deal(s.boneyard) };
          expect(rules.view(other, me, t.info())).toEqual(rules.view(s, me, t.info()));
        }
        if (t.answer() === 0) t.pass();
      }
    }
  });

  it("take about a quarter of an hour with four people", () => {
    let total = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const t = table({ seed });
      while (!t.over) {
        const { phase } = stateOf(t);
        // Six and a half seconds to choose a tile, two to press Draw, and whatever the table takes for itself.
        if (rules.waiting(stateOf(t)).length) total += phase === "draw" ? 2 : 6.5;
        else total += seconds(t)!;
        if (t.answer() === 0) t.pass();
      }
    }
    const minutes = total / 40 / 60;
    expect(minutes).toBeGreaterThan(meta.minutes - 4);
    expect(minutes).toBeLessThan(meta.minutes + 4);
  });
});
