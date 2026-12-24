/** Dominoes, rule by rule, and then a lot of whole matches. */

import { describe, expect, it } from "vitest";
import { nextSeat } from "@/cards/tricks";
import { seededRng, shuffle } from "@/game/rng";
import type { Options, PlayerId } from "@/hub/contract";
import { chooseMove } from "@/games/dominoes/bot";
import { endCounts, endMatters, endsTotal, fivesFor, lay, openNumbers, type Placed } from "@/games/dominoes/line";
import meta from "@/games/dominoes/meta";
import rules, { type Move, type MyTile, type State, type View } from "@/games/dominoes/rules";
import { ALL_TILES, forHolding, pipsIn, starter, tileName, type Tile } from "@/games/dominoes/tiles";
import { TestTable } from "../hub/harness";

/** A table of people without computer players. */
function table(opts: { people?: number; options?: Options; seed?: number; gameNo?: number } = {}): TestTable {
  return new TestTable(meta, rules, { people: 4, bots: 0, ...opts });
}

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
    expect(newest(table())).toBe("5 tiles each, and 8 in the boneyard. The highest double starts.");
    expect(newest(table({ options: { draw: "block" } }))).toBe("5 tiles each. The other 8 sit this one out. The highest double starts.");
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
    Object.assign(stateOf(t), { hands: { p1: ["61", "20"], p2: ["54", "30"] } });
    t.pass();
    expect(viewOf(t).line).toMatchObject([{ tile: "54", left: 5, right: 4, who: "p2" }]);
    expect(newest(t)).toBe("Nobody has a double. {p2} has the five-four, the heaviest tile, and starts and has one tile left.".replace(", and starts and", ", and starts, and"));
  });
});
