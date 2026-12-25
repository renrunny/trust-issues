import { describe, expect, it } from "vitest";
import { randInt, seededRng, type Rng } from "@/game/rng";
import { FACTS, PARTS, THINGS } from "@/games/forty-fingers/content";
import { deal, draw, type Deck } from "@/games/forty-fingers/draw";
import {
  addUp,
  askTimes,
  CANDLE,
  choices,
  countOf,
  countTimes,
  entries,
  FREEZE,
  GLUE_FROM,
  glueFor,
  INTRO,
  LAST_TIMES,
  MENDED,
  MOST_BROKEN,
  PLAN,
  PLATES_EACH,
  QUESTIONS,
  range,
  reach,
  remarks,
  SECRET,
  settle,
  stareTimes,
  stickiness,
  suits,
  TAKEN,
  truthTimes,
  type Entry,
  type Hands,
  type Rule,
  type SideResult,
  type Told,
  type Tower,
} from "@/games/forty-fingers/engine";
import { asideLine, closerLine, COUNT, endLine, gluedAgain, introLines, nobodySaid, nobodyTold, offBy, offTag, PHONE, platesLine, remarkLine, RUN, signOf, standsLine, title, TV, verdict, words } from "@/games/forty-fingers/lines";
import meta from "@/games/forty-fingers/meta";
import rules, { type State, type View } from "@/games/forty-fingers/rules";
import { lostOf, momentsOf } from "@/games/forty-fingers/show";
import { roomFor } from "@/games/forty-fingers/stage";
import { extendTable, moveAt, returnTable } from "@/hub/table";
import { TestTable } from "../hub/harness";

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const NAME: Record<string, string> = { a: "Ana", b: "Bo", c: "Cy", d: "Dee" };
const name = (id: string) => NAME[id] ?? id;
const tower = (plates = 12, patched = 0): Tower => ({ plates, patched });
/** One question for one family: "7" stayed at seven, "5>7" went from five to seven, null never told us. */
type Row = Record<string, number | string | null>;
const toldBy = (row: Row): Record<string, Told> =>
  Object.fromEntries(
    Object.entries(row).flatMap(([id, x]) => {
      if (x === null) return [];
      const [from, n = from] = String(x).split(">").map(Number);
      return [[id, { n, from }]];
    }),
  );
const ask = (row: Row, truth: number | null, more: Partial<Hands> = {}) => settle({ sides: [Object.keys(row)], told: toldBy(row), glued: [], rule: null, truth, times: 1, towers: [tower()], ...more });
const one = (row: Row, truth: number | null, more: Partial<Hands> = {}): SideResult => ask(row, truth, more).sides[0];
const versus = (a: Row, b: Row, truth: number | null, more: Partial<Hands> = {}) => settle({ sides: [Object.keys(a), Object.keys(b)], told: { ...toldBy(a), ...toldBy(b) }, glued: [], rule: null, truth, times: 1, towers: [tower(), tower()], ...more });

const table = (people: number, options?: Record<string, boolean>, seed = 5) => new TestTable(meta, rules, { people, bots: 0, seed, options });
const state = (t: TestTable) => t.table.state as State;
const view = (t: TestTable, me: string | null) => t.view(me).view as View;
/** Lets the clocks run until a phase begins. On the questions before that one, everybody answers. */
const until = (t: TestTable, phase: State["phase"], q?: number, busy = true) => {
  for (let i = 0; i < 600 && !(state(t).phase === phase && (q === undefined || state(t).q === q)); i++) {
    if (t.over) throw new Error(`over before ${phase}`);
    if (!busy || q === undefined || state(t).q === q || t.answer() === 0) t.pass();
  }
};
/** Everybody taps twice. */
const held = (t: TestTable, row: Row) => Object.entries(toldBy(row)).forEach(([id, x]) => t.move(id, { type: "held", ...x }));
/** Makes the current question worth this much, whatever was drawn. */
const answerIs = (t: TestTable, truth: number, rule: Rule | null = null) => Object.assign(state(t).question!, { truth, rule });
const secondsTo = (t: TestTable, go: () => void) => {
  const from = t.now;
  go();
  return (t.now - from) / 1000;
};

/** Simulations of whole evenings. They are quick, but not when the machine has other things to do. */
const LONG = 60_000;

const SIZES = [[2], [3], [4], [5], [3, 3], [4, 3], [4, 4], [5, 4], [5, 5], [3, 2], [2, 2]];
const RULES: (Rule | null)[] = [null, "zero", "eyes", "tens"];

/* ------------------------------------------------------------------ */

describe("adding up", () => {
  it("breaks a plate for every finger off, up to six, and glues one back for exactly right", () => {
    const off = (truth: number, plates = 12) => one({ a: 10, b: 10, c: 6 }, truth, { towers: [tower(plates)] });
    expect(off(26)).toMatchObject({ total: 26, off: 0, broke: 0, mended: MENDED, after: { plates: 13, patched: 1 } });
    expect(off(23)).toMatchObject({ off: 3, broke: 3, after: { plates: 9 } });
    expect(off(27)).toMatchObject({ off: -1, broke: 1, after: { plates: 11 } });
    expect(off(12)).toMatchObject({ off: 14, broke: MOST_BROKEN, after: { plates: 6 } });
    expect(off(23, 2)).toMatchObject({ off: 3, broke: 2, after: { plates: 0 } });
    expect(off(26, 0).after).toEqual({ plates: 1, patched: 1 });
  });

  it("counts double at the end, and breaks the patched plates first, because they are on top", () => {
    expect(one({ a: 7 }, 5, { times: LAST_TIMES, towers: [tower(10, 3)] })).toMatchObject({ broke: 4, after: { plates: 6, patched: 0 } });
    expect(one({ a: 7 }, 7, { times: LAST_TIMES, towers: [tower(0)] }).after).toEqual({ plates: 2, patched: 2 });
  });

  it("leaves the plates alone when nobody ever found out", () => {
    expect(one({ a: "5>6" }, null, { towers: [tower(9, 2)] })).toMatchObject({ off: null, broke: 0, mended: 0, worth: {}, story: { kind: "shrug" }, after: { plates: 9, patched: 2 } });
  });

  it("never calls silence exactly right", () => {
    expect(one({ a: null, b: null }, 0)).toMatchObject({ total: 0, unknown: ["a", "b"], mended: 0, broke: 1, story: { kind: "silent" } });
    expect(one({ a: 0, b: null }, 0).mended).toBe(MENDED);
  });

  it("takes all hands up for exactly right when the answer is more than the room has fingers", () => {
    expect(one({ a: 10, b: 10 }, 48)).toMatchObject({ goal: 20, off: 0, mended: MENDED });
    expect(one({ a: 10, b: 8 }, 48)).toMatchObject({ goal: 20, off: -2, broke: 2 });
    expect(verdict(one({ a: 10, b: 10 }, 48), 48, 5, name)).toContain("All of them was the right answer");
    expect(verdict(one({ a: 10, b: 8 }, 48), 48, 5, name)).toContain("All hands up would have done it");
  });

  it("takes the biggest hand away under the zero rule, unless somebody held up none", () => {
    expect(addUp({ a: 9, b: 7, c: 0 }, "zero")).toEqual({ total: 16, dropped: null });
    expect(addUp({ a: 9, b: 7, c: 1 }, "zero")).toEqual({ total: 8, dropped: "a" });
    expect(addUp({ a: 9, b: 7, c: 1 }, null).total).toBe(17);
    const s = one({ a: 9, b: 7, c: 1 }, 17, { rule: "zero" });
    expect(s).toMatchObject({ total: 8, off: -9, broke: 6, asides: [{ kind: "dropped", who: ["a"], n: 9, total: 8 }] });
    expect(asideLine(s.asides[0], name)).toBe("Nobody held up none. Ana's 9 count for nothing.");
    // Being right by losing a hand is still right.
    expect(one({ a: 9, b: 7, c: 1 }, 8, { rule: "zero" }).mended).toBe(1);
  });

  it("lets an open left hand be ten", () => {
    expect(choices("tens")).toEqual([0, 1, 2, 3, 4, 5, 10, 11, 12, 13, 14, 15]);
    expect(choices("zero")).toEqual(choices(null));
    expect(one({ a: 12, b: 10, c: 1 }, 23, { rule: "tens" }).off).toBe(0);
    expect(reach(3, "tens")).toBe(45);
  });
});

describe("glue", () => {
  it("counts what went up for whoever was glued, and says so if they moved anyway", () => {
    const s = one({ a: "6>9", b: 5, c: 8 }, 19, { glued: ["a"] });
    expect(s).toMatchObject({ total: 19, off: 0, changes: [], held: { a: 6 }, asides: [{ kind: "slipped", who: ["a"], n: 6 }], story: { kind: "still" } });
    expect(asideLine(s.asides[0], name)).toBe("Ana was glued and moved anyway. The 6 counts.");
  });

  it("never says that nobody else moved after somebody glued has tried", () => {
    const says = (row: Row, truth: number, glued = ["a"]) => [4, 5].map((q) => verdict(one(row, truth, { glued }), truth, q, name));
    expect(says({ a: "6>9", b: 5, c: 8 }, 19)).toEqual(Array(2).fill("Exactly, without Ana's help."));
    expect(says({ a: "6>9", b: "4>5", c: 8 }, 19)).toEqual(Array(2).fill("Exactly. Thank Bo, not Ana."));
    expect(says({ a: "6>9", b: 5, c: 8 }, 20)).toEqual(Array(2).fill("Everybody saw it. Only Ana tried."));
    expect(says({ a: "6>9", b: "5>6", c: 8 }, 19, ["a", "b"])[0]).toBe("Exactly, without Ana and Bo's help.");
    // Glued and sat still: that is what the other lines are for.
    expect(says({ a: 6, b: 5, c: 8 }, 20)[0]).toBe("Everybody saw it. Nobody moved. Ana couldn't.");
  });

  it("is given away with the count, whatever they did", () => {
    const s = one({ a: 6, b: 5, c: "8>7", d: 1 }, 19, { glued: ["a", "b"] });
    expect(s.asides).toEqual([{ kind: "glued", who: ["a", "b"] }]);
    expect(asideLine(s.asides[0], name)).toBe("Ana and Bo were glued.");
  });

  it("starts with question 3, never with two people, and never glues so many that the rest know", () => {
    for (const sizes of SIZES) {
      for (let q = 1; q <= QUESTIONS; q++) {
        const n = glueFor(q, sizes);
        if (q < GLUE_FROM || Math.min(...sizes) < 3) expect(n).toBe(0);
        else expect(n).toBeGreaterThan(0);
        // At least two people on every side are free, so nobody can be sure that it's up to them.
        if (n) expect(Math.min(...sizes) - n).toBeGreaterThanOrEqual(2);
      }
    }
    expect([3, 8].map((q) => glueFor(q, [4]))).toEqual([1, 2]);
    expect([3, 8].map((q) => glueFor(q, [5]))).toEqual([2, 2]);
    expect([3, 8].map((q) => glueFor(q, [5, 5]))).toEqual([1, 1]);
  });

  it("likes busy hands, but finds everybody", () => {
    expect(stickiness(0)).toBe(1);
    expect(stickiness(4)).toBeGreaterThan(stickiness(2));
    const found: Record<string, number> = { p1: 0, p2: 0, p3: 0, p4: 0 };
    for (let seed = 1; seed <= 200; seed++) {
      const t = table(4, undefined, seed);
      until(t, "stare", 3);
      // As if Ana had done all the moving.
      const e = (moved: boolean): Entry => ({ n: 5, moved, glued: false, saved: 0 });
      Object.assign(state(t), { phase: "truth", log: { p1: [e(true), e(true)], p2: [e(false), e(false)], p3: [e(false), e(false)], p4: [e(false), e(false)] }, round: ask({ p1: "4>5", p2: 5, p3: 5, p4: 5 }, 20) });
      t.pass();
      expect(state(t).glued).toHaveLength(1);
      found[state(t).glued[0]]++;
    }
    expect(found.p1).toBeGreaterThan(100);
    for (const id of ["p2", "p3", "p4"]) expect(found[id]).toBeGreaterThan(5);
  }, LONG);
});

describe("what the TV says about it", () => {
  const says = (row: Row, truth: number, q = 1, more: Partial<Hands> = {}) => {
    const s = one(row, truth, more);
    return [s.story.kind, verdict(s, truth, q, name)];
  };

  it("finds the story", () => {
    // Exactly right.
    expect(says({ a: 5, b: 5, c: 9 }, 19, 2)).toEqual(["still", "Exactly. And nobody moved a finger."]);
    expect(says({ a: 5, b: "4>5", c: 9 }, 19, 2)).toEqual(["solo", "Bo moved. Nobody else did. Exactly."]);
    expect(says({ a: "6>5", b: "4>5", c: "8>9" }, 19, 2)).toEqual(["exact", "Exactly. It only took three of you."]);
    // Somebody had to help.
    expect(says({ a: 5, b: "5>6", c: 9 }, 19)).toEqual(["had", "You had it. Then Bo fixed it."]);
    expect(says({ a: "5>7", b: "5>6", c: 9 }, 19)).toEqual(["had", "You had it. Then two of you fixed it."]);
    expect(says({ a: "4>5", b: "4>5", c: 9 }, 18)).toEqual(["both", "Ana fixed it. So did Bo."]);
    expect(says({ a: "4>6", b: "4>5", c: 9 }, 19)).toEqual(["until", "Exactly right, until Bo helped."]);
    expect(says({ a: 4, b: "4>7", c: 9 }, 18)).toEqual(["worse", "It was closer before Bo helped."]);
    // Nobody did.
    expect(says({ a: 4, b: 4, c: 9 }, 18)).toEqual(["stared", "Everybody saw it. Nobody moved."]);
    expect(says({ a: 4, b: 4, c: 9 }, 18, 1, { glued: ["c"] })).toEqual(["stared", "Everybody saw it. Nobody moved. Cy couldn't."]);
    expect(says({ a: 4, b: 4, c: 9 }, 24)).toEqual(["off", "Seven short."]);
    expect(says({ a: 4, b: "4>8", c: 9 }, 20)).toEqual(["off", "One too many. We all saw who."]);
  });

  it("only blames somebody for what was at least half their doing", () => {
    expect(says({ a: 10, b: "7>8", c: 9 }, 19)).toEqual(["off", "Eight too many."]);
    expect(says({ a: 10, b: "4>8", c: 9 }, 19)).toEqual(["worse", "It was closer before Bo helped."]);
    expect(says({ a: 2, b: "9>6", c: 3 }, 19)).toEqual(["off", "Eight short."]);
  });

  it("never says that everybody saw it when nobody could know the answer", () => {
    const guess = { guess: true };
    expect(says({ a: 4, b: 4, c: 9 }, 18, 5, guess)).toEqual(["close", "One short. Not bad for a guess."]);
    expect(says({ a: 4, b: 4, c: 9 }, 15, 5, guess)).toEqual(["close", "Two too many. Not bad for a guess."]);
    expect(says({ a: 4, b: 4, c: 9 }, 24, 5, guess)[0]).toBe("off");
    // Nor when somebody moved.
    expect(says({ a: "3>4", b: 4, c: 9 }, 18, 5, guess)).toEqual(["close", "One short. Not bad for a guess."]);
    expect(says({ a: "2>4", b: 4, c: 9 }, 16, 5, guess)).toEqual(["close", "One too many. Not bad for a guess."]);
    expect(says({ a: "3>4", b: 4, c: 9 }, 18, 5)).toEqual(["off", "One short. It was right there."]);
    expect(says({ a: 4, b: 4, c: 9 }, 17, 5, guess)[0]).toBe("still");
  });

  it("blames somebody else the next time there is a choice, and shows that change last", () => {
    // Three moved. Without Ana, or without Bo, it would have been right.
    const row = { a: "4>6", b: "3>5", c: "9>8" };
    const s = one(row, 17, { blamed: ["b"] });
    expect(s.story).toEqual({ kind: "until", who: "a" });
    expect(s.changes.at(-1)!.who).toBe("a");
    expect(one(row, 17, { blamed: ["a"] }).story).toEqual({ kind: "until", who: "b" });
    // The total before the last change is the answer. That is the joke.
    expect(s.changes.at(-2)!.total).toBe(17);
  });

  it("goes from the hands that went up to the hands at the gong, one change at a time", () => {
    for (let seed = 1; seed <= 300; seed++) {
      const rng = seededRng(seed);
      const rule = RULES[seed % 4];
      const can = choices(rule);
      const any = () => can[randInt(rng, can.length)];
      const ids = ["a", "b", "c", "d"];
      const row = Object.fromEntries(ids.map((id) => [id, rng() < 0.5 ? any() : `${any()}>${any()}`]));
      const s = one(row, 5 + randInt(rng, 30), { rule, glued: [ids[randInt(rng, 4)]] });
      const last = s.changes.at(-1)?.total ?? s.start;
      const dropped = s.asides.find((x) => x.kind === "dropped");
      expect(dropped ? dropped.total : last).toBe(s.total);
      expect(s.start).toBe(ids.reduce((n, id) => n + s.first[id], 0));
      expect(s.broke === 0).toBe(s.off === 0);
      if (s.story.kind === "until") expect(s.changes.at(-1)!.who).toBe(s.story.who);
    }
  });

  it("knows what a change was worth", () => {
    expect(one({ a: "4>8", b: 5, c: 9 }, 22).worth).toEqual({ a: 4 });
    expect(one({ a: "8>4", b: 5, c: 9 }, 22).worth).toEqual({ a: -4 });
    expect(entries(ask({ a: "4>8", b: 5, c: null }, 13))).toEqual({ a: { n: 8, moved: true, glued: false, saved: 4 }, b: { n: 5, moved: false, glued: false, saved: 0 }, c: null });
  });

  it("never says that somebody saved more plates than there were", () => {
    const saved = (row: Row, truth: number, plates: number) => entries(ask(row, truth, { towers: [tower(plates)], times: LAST_TIMES })).a!.saved;
    // On an endless tower it would be ten.
    expect(saved({ a: "4>9", b: 5, c: 9 }, 24, 20)).toBe(10);
    // All three would have gone, and one did, or two did.
    expect(saved({ a: "4>9", b: 5, c: 9 }, 23, 3)).toBe(3);
    expect(saved({ a: "4>9", b: 5, c: 9 }, 24, 3)).toBe(1);
    // It made things better, and that counts as having worked, also when there is nothing left to save.
    expect(saved({ a: "4>9", b: 5, c: 9 }, 24, 0)).toBe(1);
    expect(saved({ a: "9>4", b: 5, c: 9 }, 24, 3)).toBeLessThan(0);
  });

  it("mentions a number that was changed on the phone", () => {
    const s = settle({ sides: [["a"]], told: { a: { n: 7, from: 7, was: 8 } }, glued: [], rule: null, truth: 7, times: 1, towers: [tower()] }).sides[0];
    expect(asideLine(s.asides[0], name)).toBe("Ana said 8. Now Ana says 7.");
  });

  it("says what happened to the plates", () => {
    const side = (off: number, plates = 12, times = 1) => one({ a: 10, b: 10, c: 10, d: 5 }, 35 - off, { towers: [tower(plates)], times });
    expect(platesLine(side(4), 1)).toBe("Four plates gone.");
    expect(platesLine(side(9), 1)).toBe("Six plates gone. We stopped counting there.");
    expect(platesLine(side(6), 1)).toBe("Six plates gone.");
    expect(platesLine(side(9, 20, 2), 2)).toBe("Twelve plates gone. We stopped counting there.");
    expect(platesLine(side(0), 1)).toBe("One plate back on. The glue shows.");
    expect(platesLine(side(0, 0, 2), 2)).toBe("Two plates, back from the dead.");
    expect(platesLine(side(1, 1), 1)).toBe("That was the last plate.");
    expect(platesLine(side(4, 3), 1)).toBe("Three plates gone. Those were the last ones.");
    expect(platesLine(side(4, 0), 1)).toBe("Nothing left to break.");
    // After the last question, when the light goes on again.
    expect(standsLine(side(3, 12, 2), 2)).toBe("Six plates gone. It still stands.");
    expect(standsLine(side(0, 5, 2), 2)).toBe("Two plates back on. The glue shows.");
    expect([-1, 3].map(offTag)).toEqual(["1 short", "3 too many"]);
  });
});

describe("two teams", () => {
  it("lets the closer team take a plate from the other, five at the end, and none that aren't there", () => {
    const play = (plates: [number, number], times: number) => versus({ a: 9 }, { b: 4 }, 8, { times, towers: plates.map((p) => tower(p)) });
    const r = play([12, 12], 1);
    expect(r.closer).toBe(0);
    expect(r.sides.map((s) => s.after.plates)).toEqual([12 - 1 + TAKEN.plates, 12 - 4 - TAKEN.plates]);
    expect(play([15, 15], LAST_TIMES).sides.map((s) => s.after.plates)).toEqual([15 - 2 + TAKEN.last, 15 - 8 - TAKEN.last]);
    expect(play([12, 10], LAST_TIMES).sides.map((s) => s.took)).toEqual([2, -2]);
    expect(play([5, 3], 1).sides.map((s) => s.after.plates)).toEqual([4, 0]);
    expect(closerLine(0, 1)).toBe("Salt was closer and takes a plate.");
  });

  it("never lets a team that says nothing be the closer one", () => {
    for (const truth of [0, 5]) {
      const r = versus({ a: null, b: null }, { c: 6, d: 6 }, truth);
      expect(r.closer).toBe(1);
      expect(r.sides[0].took).toBe(-1);
      expect(versus({ a: null }, { b: null }, truth).closer).toBeNull();
    }
  });

  it("doesn't call it the last plate while the other team is still reaching for it", () => {
    const r = versus({ a: 10 }, { b: 8 }, 8, { towers: [tower(3), tower(3)] });
    expect(r.sides[0].after.plates).toBe(0);
    expect(platesLine(r.sides[0], 1)).toBe("Two plates gone.");
  });

  it("measures both by what the room really has", () => {
    // Four against three, and 48 forks: all hands up is right for both.
    const all = (ids: string) => Object.fromEntries([...ids].map((id) => [id, 10]));
    const r = versus(all("abcd"), all("efg"), 48);
    expect(r.sides.map((s) => s.off)).toEqual([0, 0]);
    expect(r.closer).toBeNull();
  });
});

describe("the clock", () => {
  it("has everything in order and is over in good time, for two people and for ten", () => {
    for (const sizes of SIZES) {
      for (const last of [false, true]) {
        for (const moving of [0, 1, 9]) {
          const ids = sizes.map((n, s) => Array.from({ length: n }, (_, i) => `${s}${i}`));
          const told = Object.fromEntries(ids.flat().map((id, i) => [id, i < moving ? { n: 4, from: 9 } : { n: 7, from: 7 }]));
          const r = settle({ sides: ids, told, glued: [ids[0][0]], rule: "zero", truth: 40, times: last ? 2 : 1, towers: sizes.map((n) => tower(3 * n)) });
          const t = countTimes(r, { room: false, last, eyes: false });
          const truth = t.truth!;
          // Two teams hear theirs one after the other, never both at once.
          const all = [...t.people, t.opening, ...t.changes, ...t.asides, t.total, truth.truth, ...truth.sides.flatMap((x) => [x.turn, x.meet ?? x.turn, x.words, ...x.plates, x.done]), ...truth.take, truth.tail, t.end];
          expect(all).toEqual([...all].sort((a, b) => a - b));
          expect(t.people).toHaveLength(Math.max(...sizes));
          expect(t.changes.length).toBe(Math.max(1, ...r.sides.map((s) => s.changes.length)));
          expect(t.asides.length).toBe(Math.max(...r.sides.map((s) => s.asides.length)));
          expect(truth.sides.map((x) => x.plates.length)).toEqual(r.sides.map((s) => s.broke + s.mended));
          // The total stands alone for a moment, and everybody holds their breath.
          expect(truth.truth - t.total).toBeCloseTo(1.4);
          // Everything at once: glue that slipped, a dropped hand, six plates and a theft.
          expect(t.end).toBeLessThan(sizes.length > 1 ? (last ? 34 : 29) : last ? 27 : 24);
        }
      }
    }
  });

  it("counts an ordinary question in about twelve seconds", () => {
    const r = ask({ a: 5, b: "4>6", c: 7, d: 3 }, 20, { glued: ["c"] });
    expect(countTimes(r, countOf("fact", null, 3)).end).toBeLessThan(14);
  });

  it("lets a family believe it was right before it says who helped", () => {
    const r = ask({ a: "4>6", b: "4>5", c: 9 }, 19);
    expect(r.sides[0].story.kind).toBe("until");
    const { truth, sides } = truthTimes(r);
    const [{ meet, words, plates }] = sides;
    expect(meet! - truth).toBeGreaterThan(0.4);
    expect(words - meet!).toBeGreaterThan(0.9);
    // Then nothing falls for almost two seconds: that is the culprit's moment.
    expect(plates[0] - words).toBeCloseTo(1.9);
    // The same moment for exactly right, and none for being wrong all along.
    expect(truthTimes(ask({ a: 5, b: 5, c: 9 }, 19)).sides[0].meet).not.toBeNull();
    expect(truthTimes(ask({ a: 5, b: 5, c: 9 }, 24)).sides[0].meet).toBeNull();
    expect(truthTimes(ask({ a: null, b: null }, 0)).sides[0].meet).toBeNull();
  });

  it("stops at the total when the room still has to count, and picks up from there", () => {
    expect(countTimes(ask({ a: 5, b: 6 }, null), countOf("room", null, 5)).truth).toBeNull();
    expect(truthTimes(ask({ a: 5, b: 6 }, 13)).sides[0].plates).toHaveLength(2);
  });

  it("keeps the stare as long as it is, and gives you eight seconds to look after eyes shut", () => {
    expect(stareTimes({ rule: null, secret: false, teams: false })).toEqual({ drums: [0, 1, 2], up: 3, look: null, gong: 3 + CANDLE, end: 3 + CANDLE + FREEZE.one });
    const eyes = stareTimes({ rule: "eyes", secret: false, teams: true });
    expect(eyes.gong! - eyes.look!).toBe(8);
    expect(eyes.end - eyes.gong!).toBe(FREEZE.teams);
    expect(stareTimes({ rule: null, secret: true, teams: false })).toMatchObject({ gong: null, end: 3 + SECRET.least });
  });

  it("puts the sign first and the question after it", () => {
    expect(askTimes(1, false)).toEqual({ sign: null, question: 0, end: 7 });
    for (const q of [3, 4, 8]) {
      const t = askTimes(q, true);
      expect(t.sign).toBe(0);
      expect(t.end - t.question).toBe(5);
    }
  });

  it("has the hands up within twenty seconds and the first number on the TV within a minute", () => {
    const t = table(4);
    expect(secondsTo(t, () => until(t, "stare")) + 3).toBeLessThan(20);
    expect(
      secondsTo(t, () => {
        while (state(t).phase !== "count") if (t.answer() === 0) t.pass();
      }),
    ).toBeLessThan(30);
  });

  it("never lets the couch wait long between the last tap and the next hands up", () => {
    const t = table(4);
    let longest = 0;
    for (const q of [1, 2, 3, 6, 7]) {
      until(t, "report", q);
      held(t, { p1: 5, p2: 5, p3: "4>5", p4: 5 });
      longest = Math.max(longest, secondsTo(t, () => until(t, "stare", q + 1)) + 3);
    }
    // Three seconds to put a number right, the count, a sign with a question, three drums.
    expect(longest).toBeLessThan(31);
  });
});

describe("questions that fit the hands in the room", () => {
  const through = (sizes: number[], seeds: number, opts = { rules: true, hard: false }, each: (q: number, x: ReturnType<typeof draw>["question"], used: string[], deck: Deck) => void) => {
    for (let seed = 1; seed <= seeds; seed++) {
      const rng = seededRng(seed);
      const deck = deal(rng, {}, sizes, opts.hard);
      for (let q = 1; q <= QUESTIONS; q++) {
        const { question, used } = draw(deck, q, sizes, opts, rng);
        each(q, question, used, deck);
      }
    }
  };

  it("never asks for more than the room can show, and never for something to share out evenly", () => {
    for (const sizes of SIZES) {
      for (const on of [true, false]) {
        through(sizes, 25, { rules: on, hard: on }, (q, x, used) => {
          expect(used.length).toBeGreaterThan(0);
          expect(x.kind === "sum" ? "fact sum" : x.kind).toContain(PLAN[q - 1].kind);
          expect(x.rule).toBe(on ? PLAN[q - 1].rule : null);
          expect(x.secret).toBe(on && q === QUESTIONS);
          if (x.truth === null) return;
          const { low, high } = range(sizes, x.rule);
          expect(x.truth, `${sizes}: ${x.text}`).toBeGreaterThanOrEqual(low);
          expect(x.truth, `${sizes}: ${x.text}`).toBeLessThanOrEqual(high);
          expect(suits(x.truth, sizes, x.rule), `${sizes} ${x.rule}: ${x.text}`).toBe(true);
          for (const n of sizes) expect(reach(n, x.rule)).toBeGreaterThan(x.truth);
          if (q === 2 && sizes[0] < 5) expect(x.lines, x.text).toHaveLength(2);
          if (x.kind === "sum") {
            expect(x.worth.reduce((a, b) => a + b, 0)).toBe(x.truth);
            expect(x.lines).toHaveLength(x.worth.length);
          }
        });
      }
    }
  }, LONG);

  it("can't be learned by heart: no question has an answer that comes up every other time", () => {
    for (const sizes of [[2], [3], [4], [5], [3, 3], [4, 4], [5, 5]]) {
      const all: Record<number, number[]> = {};
      through(sizes, 200, undefined, (q, x) => x.truth !== null && (all[q] ??= []).push(x.truth));
      for (const [q, answers] of Object.entries(all)) {
        const most = Math.max(...[...new Set(answers)].map((n) => answers.filter((a) => a === n).length)) / answers.length;
        expect(most, `${sizes}, question ${q}`).toBeLessThan(0.36);
      }
    }
  }, LONG);

  it("doesn't repeat an answer in one evening of eight", () => {
    for (const sizes of [[3], [4], [5]]) {
      let twice = 0;
      const met: number[] = [];
      through(sizes, 60, undefined, (q, x) => {
        if (q === 1) met.length = 0;
        if (x.truth !== null && met.includes(x.truth)) twice++;
        if (x.truth !== null) met.push(x.truth);
      });
      expect(twice).toBeLessThan(6);
    }
  }, LONG);

  it("asks what everybody knows, and two hard ones at most, only if you want them", () => {
    const LEVEL = new Map([...FACTS, ...PARTS].map((x) => [x.id, x.level]));
    let hard = 0;
    through([4], 60, { rules: true, hard: false }, (q, x, used) => x.kind !== "room" && used.forEach((id) => expect(LEVEL.get(id)).toBe(1)));
    through([4], 60, { rules: true, hard: true }, (q, x, used) => {
      if (x.kind !== "fact" || LEVEL.get(used[0]) === 1) return;
      hard++;
      expect(PLAN[q - 1].hard).toBe(true);
    });
    expect(hard).toBeGreaterThan(100);
  }, LONG);

  it("still finds something for whoever is left when a team shrinks to one", () => {
    const rng = seededRng(3);
    const deck = deal(rng, {}, [3, 3], false);
    for (let q = 1; q <= QUESTIONS; q++) {
      const { question: x } = draw(deck, q, [2, 1], { rules: true, hard: false }, rng);
      expect(x.rule).toBeNull();
      if (x.truth !== null) expect(x.truth).toBeLessThanOrEqual(10);
    }
  });

  it("goes on asking facts after sixty games", () => {
    for (const sizes of [[2], [3], [4], [5], [3, 3]]) {
      const seen: Record<string, number> = {};
      const rng = seededRng(9);
      const facts: Record<number, number> = {};
      let again = 0;
      for (let game = 1; game <= 60; game++) {
        const deck = deal(rng, seen, sizes, false);
        for (let q = 1; q <= QUESTIONS; q++) {
          const { question, used } = draw(deck, q, sizes, { rules: true, hard: false }, rng);
          if (question.kind === "fact") facts[q] = (facts[q] ?? 0) + 1;
          if (game <= 10 && question.kind === "fact") again += used.filter((id) => seen[id]).length;
          for (const id of used) seen[id] = game * 100 + q;
        }
      }
      // Two people can show so few answers that facts and sums take turns.
      const least = sizes[0] === 2 ? 0 : 50;
      for (const q of [1, 3, 6]) expect(facts[q] ?? 0, `${sizes}, question ${q}`).toBeGreaterThanOrEqual(least);
      if (sizes[0] > 3) expect(again, `${sizes}`).toBeLessThan(4);
    }
  }, LONG);

  it("sends somebody out of the room two times out of three", () => {
    let away = 0;
    through([4], 300, undefined, (q, x) => (away += Number(x.away)));
    expect(away).toBeGreaterThan(170);
    expect(away).toBeLessThan(230);
  }, LONG);
});

describe("what's in the box", () => {
  it("has enough for every size of family", () => {
    expect(FACTS.length).toBeGreaterThanOrEqual(240);
    const easy = FACTS.filter((f) => f.level === 1);
    expect(easy.length).toBeGreaterThanOrEqual(160);
    const fit = (n: number, rule: Rule | null) => easy.filter((f) => f.n >= range([n], rule).low && f.n <= range([n], rule).high && suits(f.n, [n], rule)).length;
    expect([3, 4, 5].map((n) => fit(n, null) > 60)).toEqual([true, true, true]);
    expect([4, 5].map((n) => fit(n, "zero") > 40)).toEqual([true, true]);
    expect([3, 4, 5].map((n) => fit(n, "tens") > 70)).toEqual([true, true, true]);
    expect(FACTS.filter((f) => f.n >= 16 && f.n <= 37).length / FACTS.length).toBeGreaterThan(0.6);
    expect(PARTS.length).toBeGreaterThanOrEqual(80);
    expect(PARTS.filter((p) => p.level === 1).length).toBeGreaterThanOrEqual(75);
    expect(THINGS.filter((t) => !t.away).length).toBeGreaterThanOrEqual(18);
    expect(THINGS.filter((t) => t.away).length).toBeGreaterThanOrEqual(18);
  });

  it("has no doubles, and fits on the TV", () => {
    const all = [...FACTS, ...PARTS, ...THINGS];
    expect(new Set(all.map((x) => x.id)).size).toBe(all.length);
    expect(new Set(all.map((x) => x.text.toLowerCase())).size).toBe(all.length);
    for (const f of FACTS) {
      expect(f.text.length, f.text).toBeLessThanOrEqual(80);
      expect(f.n, f.text).toBeGreaterThanOrEqual(12);
      expect(f.n, f.text).toBeLessThanOrEqual(47);
      if (f.note) expect(f.note.length, f.note).toBeLessThanOrEqual(64);
    }
    for (const p of PARTS) {
      expect(p.text.length, p.text).toBeLessThanOrEqual(46);
      expect(p.n, p.text).toBeLessThanOrEqual(12);
      expect(p.text, p.text).not.toContain(",");
    }
    for (const r of THINGS) {
      expect(r.text.length, r.text).toBeLessThanOrEqual(64);
      expect(r.rule.length, r.rule).toBeLessThanOrEqual(76);
    }
  });

  it("never gives the answer away in the question, and never has you count letters", () => {
    for (const f of FACTS) {
      const said = [...f.text.matchAll(/\d+/g)].map((m) => Number(m[0]));
      expect(said, f.text).not.toContain(f.n);
      expect(` ${f.text.toLowerCase()} `, f.text).not.toMatch(new RegExp(`[^a-z-]${words(f.n)}[^a-z-]`));
      expect(f.text, f.text).not.toMatch(/^Letters in “|digits of|Roman/);
    }
  });

  /** Every fact that is a small sum, worked out a second time. */
  const WORKED: Record<string, number> = {
    "g-bears": 3 * 4 + 2, "g-snakes": 7 * 2, "g-milking": 3 * 4 + 3, "g-pigs": 4 * 4, "g-dwarfs": 8 * 2, "g-zoo": 4 + 8 + 6, "g-muffet": 2 + 2 * 8, "g-stool": 4 * 4 + 3, "g-soccer": 11 * 2, "g-spiders": 3 * 8,
    "g-ladybugs": 4 * 6, "g-walker": 6 * 4 + 2, "g-ducks": 13 * 2, "g-cats": 7 * 4 + 2, "g-catstool": 7 * 4 + 3, "g-ants": 5 * 6 + 4, "g-sleigh": 8 * 4 + 2, "g-reindeer": 9 * 4, "g-football": 22 * 2,
    "w-training": 6 * 2 + 2, "w-unicycle": 4 * 4 + 1, "w-fourcars": 4 * 4 + 3, "w-fivecars": 5 * 4 + 3, "w-spares": 5 * 5, "w-motorcycle": 6 * 4 + 2, "w-tricycles": 9 * 3, "w-flat": 8 * 4 - 3, "w-wagons": 8 * 4 + 1, "w-carts": 9 * 4 - 1,
    "b-ears": 7 * 2, "b-thumbs": 9 * 2, "b-toes": 10 + 10, "b-elbows": 11 * 2, "b-ribs": 12 * 2, "b-handful": 2 * 10 + 5, "b-sock": 3 * 10 - 5, "b-dance": 17 * 2, "b-cyclops": 18 * 2 + 1,
    "a-starfish": 3 * 5, "a-metdog": 2 * 9 - 1, "a-cattoes": 2 * 5 + 2 * 4, "a-dogyears": 3 * 7, "a-lives": 3 * 9, "a-olddog": 5 * 7, "a-arms": 4 * 8 + 5,
    "s-fifth": 5 + 4 + 3 + 2 + 1, "s-sixth": 6 + 5 + 4 + 3 + 2 + 1, "s-birthday": "happy birthday to you happy birthday to you happy birthday dear bob happy birthday to you".split(" ").length, "s-quartet": 4 * 4, "s-drumsticks": 9 * 2 - 1,
    "s-row": "row row row your boat gently down the stream merrily merrily merrily merrily life is but a dream".split(" ").length,
    "s-jacques": "are you sleeping are you sleeping brother john brother john morning bells are ringing morning bells are ringing ding dang dong ding dang dong".split(" ").length,
    "s-guitars": 3 * 6 + 4, "s-drummers": 12 + 11 + 10, "s-chicago": 25 + 6 + 4,
    "v-jury": 12 + 1, "v-ninetofive": 9 + 5, "v-brides": 7 + 7, "v-seven": 7 + 8, "v-mouse": 2 * 2 * 4, "v-grow": 16 + 1, "v-houston": 13 + 10, "v-turtles": 4 * 2 * 3, "v-jeopardy": 6 * 5, "v-sixteen": 16 + 17, "v-ocean": 11 + 12 + 13, "v-simpsons": 5 * 2 * 4, "v-thirteen": 13 + 30,
    "k-tales": 7 + 3 + 3, "k-quidditch": 2 * 7, "k-caterpillar": 1 + 2 + 3 + 4 + 5, "k-haiku": 5 + 7 + 5, "k-rings": 3 + 7 + 9 + 1, "k-potter": 3 * 7, "k-consonants": 26 - 5, "k-noabc": 26 - 3,
    "p-hockey": 2 * 6, "p-quit": 18 - 5, "p-referees": 2 * 5 + 3, "p-pins": 2 * 10 - 3, "p-touchdowns": 3 * 7, "p-redcard": 2 * 11 - 1, "p-field": 2 * 11, "p-set": 6 * 4, "p-laps": 10_000 / 400, "p-threes": 8 * 3 + 1, "p-perfect": 9 * 3, "p-ninyards": 9 * 3, "p-firstdown": 10 * 3, "p-lengths": 1500 / 50, "p-strikeouts": 11 * 3, "p-rings": 7 * 5, "p-half": 90 / 2,
    "m-racks": 2 * 7, "m-chess": 8 + 8, "m-battleship": 5 + 4 + 3 + 3 + 2, "m-threedice": 3 * 6, "m-qz": 10 + 10, "m-die": 1 + 2 + 3 + 4 + 5 + 6, "m-clue": 6 + 6 + 9, "m-domino": 12 + 10, "m-checkers": 2 * 12, "m-twister": 4 * 6, "m-backgammon": 4 * 6, "m-bingo": 5 * 5, "m-rubik": 3 ** 3 - 1, "m-stickers": 3 * 9, "m-dominoes": (7 * 8) / 2, "m-tetris": 7 * 4, "m-fivedice": 5 * 6, "m-squares": 64 / 2, "m-uno": 5 * 7, "m-spaces": 4 * 10, "m-connect": 7 * 6, "m-dice": 2 * 21,
    "c-faces": 4 * 3, "c-suit": 52 / 4, "c-busted": 10 + 10 + 3, "c-euchre": 4 * 6, "c-dogate": 52 / 2 - 1, "c-red": 52 / 2, "c-hearts": 13 + 13, "c-solitaire": 1 + 2 + 3 + 4 + 5 + 6 + 7, "c-heartless": 52 - 13,
    "t-fortnight": 2 * 7, "t-weekends": 7 * 2, "t-army": 12 + 5, "t-yearandhalf": 12 + 6, "t-early": 24 - 5, "t-elevenpm": 12 + 11, "t-bigfive": 5 * 5, "t-halfyear": 52 / 2, "t-halfminute": 60 / 2, "t-allday": 24 + 7, "t-bighand": 7 * 5, "t-dayandhalf": 24 + 12, "t-week": 5 * 8, "t-ninehand": 9 * 5,
    "f-baker": 12 + 1, "f-sandwiches": 7 * 2, "f-candles": 7 + 8, "f-gallon": 4 * 4, "f-dozenhalf": 12 + 6, "f-omelet": 24 - 3, "f-donuts": 24 - 1, "f-cans": 4 * 6 + 1, "f-chopsticks": 13 * 2, "f-table": 9 * 3, "f-cookies": 36 - 7, "f-pizza": 4 * 8 - 1, "f-quart": 4 * 8, "f-cones": 11 * 3, "f-eggs": 3 * 12,
    "n-nickels": 100 / 5, "n-quarter": 100 / 4, "n-laundry": 8 * 4 - 1, "n-each": 1 + 5 + 10 + 25,
    "x-buddy": 10 + 4, "x-motels": 6 + 8, "x-sodas": 7 + 8, "x-eleven": 7 + 11, "x-slots": 3 * 7,
    "h-moon": 6 * 2, "h-rushmore": 4 + 13, "h-flags": 3 * 13,
    "o-gloves": 7 * 2 - 1, "o-rainbows": 2 * 7, "o-phone": 10 + 5, "o-signs": 8 + 8 + 3, "o-scissors": 11 * 2, "o-socks": 12 * 2 - 1, "o-rulers": 2 * 12, "o-lego": 3 * 8, "o-cube": 8 + 12 + 6, "o-monocle": 14 * 2 + 1, "o-snowmen": 17 * 2, "o-yard": 3 * 12, "o-shoes": 19 * 2 - 1,
  };

  it("adds up right wherever a fact is a small sum", () => {
    const by = new Map(FACTS.map((f) => [f.id, f.n]));
    for (const [id, n] of Object.entries(WORKED)) expect([id, by.get(id)]).toEqual([id, n]);
    expect("mississippi").toHaveLength(PARTS.find((p) => p.id === "plus-mississippi")!.n);
  });

  it("doesn't shout, and has no dashes it shouldn't have", () => {
    const signs = [false, true].flatMap((teams) => PLAN.flatMap((p, i) => [0, 1, 2].map((glue) => signOf({ ...p, glue, times: i + 1 === QUESTIONS ? 2 : 1, secret: !!p.secret }, i + 1, teams))));
    const rows: Row[] = [{ a: 5, b: 5 }, { a: 5, b: "4>5" }, { a: "4>5", b: "6>5" }, { a: "5>6", b: 5 }, { a: "4>5", b: "4>5" }, { a: "4>8", b: 5 }, { a: null, b: null }, { a: "9>8", b: "9>8" }];
    const said = [
      ...FACTS.flatMap((f) => [f.text, f.note ?? ""]),
      ...PARTS.map((p) => p.text),
      ...THINGS.flatMap((r) => [r.text, r.rule]),
      meta.tagline,
      ...meta.howto,
      ...meta.options!.flatMap((o) => [o.label, "hint" in o ? (o.hint ?? "") : ""]),
      ...signs.flatMap((s) => (s ? [s.title, s.line] : [])),
      ...[false, true].flatMap((teams) => Object.values(introLines(teams ? 8 : 4, teams))),
      ...Object.values(PHONE).flatMap((x) => (typeof x === "string" ? [x] : Object.values(x).map((y) => (typeof y === "function" ? (y as (...n: number[]) => string)(3, 2) : String(y))))),
      ...Object.values(TV).flat(),
      ...[RUN.go("Ana"), RUN.late, RUN.says("Ana", 3), RUN.again("Ana", "Bo"), RUN.again("Ana", "Ana"), RUN.twice("Ana", 3), COUNT.start(4), COUNT.moved("Ana", 5), COUNT.nobody, nobodyTold(["Ana"], 4), nobodyTold(["Ana", "Bo"], 4), nobodyTold(["Ana", "Bo", "Cy"], 4), nobodyTold(["Ana", "Bo"], 2), nobodySaid()],
      ...rows.flatMap((row) => [0, 1].flatMap((q) => [9, 10, 11, 40].map((truth) => verdict(one(row, truth), truth, q, name)))),
      verdict(one({ a: 1 }, null), null, 1, name),
      ...remarks({ a: Array(8).fill({ n: 5, moved: true, glued: true, saved: 4 }), b: Array(8).fill({ n: 5, moved: false, glued: false, saved: 0 }) }).map((r) => remarkLine(r, name)),
    ];
    for (const line of said) {
      expect(line).not.toMatch(/[—–]/);
      expect(line).not.toMatch(/\p{Extended_Pictographic}/u);
      expect(line).not.toMatch(/undefined|NaN/);
      // Titles of quizzes may.
      expect(line.replace(/“[^”]*”/g, ""), line).not.toContain("!");
    }
  });
});

describe("words", () => {
  it("names the game after the hands in the room", () => {
    expect([20, 30, 40, 50, 100].map(title)).toEqual(["TWENTY FINGERS", "THIRTY FINGERS", "FORTY FINGERS", "FIFTY FINGERS", "ONE HUNDRED FINGERS"]);
    expect(words(36)).toBe("thirty-six");
    // The one rule of the game, in the first picture of the evening.
    expect(introLines(4, false).over).toBe("One too many. Somebody has to move, and nobody may say who.");
    expect([offBy(null), offBy("Salt")]).toEqual(["Off by", "Salt, off by"]);
  });

  it("hangs up one sign at a time, and only the first glue gets its own", () => {
    const sign = (q: number, people = 4) => signOf({ ...PLAN[q - 1], glue: glueFor(q, [people]), times: q === QUESTIONS ? 2 : 1, secret: !!PLAN[q - 1].secret }, q, false);
    expect([1, 2, 3, 4, 5, 6, 7, 8].map((q) => sign(q)?.title ?? null)).toEqual([null, null, "Somebody is glued", "One of you holds up none", "Biggest hand runs", "Eyes shut", "Left hand is ten", "Last one"]);
    expect(sign(3, 2)).toBeNull();
    expect(sign(3, 5)?.title).toBe("Two of you are glued");
    expect(sign(8)?.line).toBe("Two of you are glued. Nobody knows when the gong comes. Plates count double.");
    expect(sign(8, 2)?.line).toBe("Nobody knows when the gong comes. Plates count double.");
  });

  it("says on every question with glue that there is some, and where to look", () => {
    expect(gluedAgain(1, false, false)).toBe("Somebody is glued again. Check your phone, then put it down.");
    expect(gluedAgain(2, false, false)).toBe("Two of you are glued again. Check your phone, then put it down.");
    expect(gluedAgain(1, true, false)).toBe("One on each team is glued again. Check your phone, then put it down.");
    // The last sign says the rest.
    expect(gluedAgain(2, false, true)).toBe("Check your phone, then put it down.");
  });

  it("ends with one line that is true", () => {
    expect(endLine([1], null)).toBe("The tower stands: 1 plate");
    expect(endLine([0], null)).toBe("No plates left. Crowns out of pity");
    expect(endLine([14, 9], { team: "Salt", by: "plates" })).toBe("Salt wins, 14 plates to 9");
    expect(endLine([4, 4], { team: "Pepper", by: "last" })).toBe("Pepper wins, closer on the last question");
    expect(endLine([0, 0], { team: "Salt", by: "evening" })).toBe("Salt wins, closer all evening");
    expect(endLine([4, 4], null)).toBe("A tie, 4 plates each");
    // The hub has room for so much.
    for (const line of [endLine([0], null), endLine([24, 12], { team: "Pepper", by: "plates" }), endLine([12, 12], { team: "Pepper", by: "last" }), endLine([0, 0], null), nobodySaid()]) expect(line.length).toBeLessThanOrEqual(42);
  });

  it("remembers who helped, who never did, and who suffered", () => {
    const e = (n: number, moved = false, glued = false, saved = 0): Entry => ({ n, moved, glued, saved });
    const log = {
      a: [e(5, true, false, -2), e(4, true, false, 1), e(3, true, false, -1), e(5), e(8, true, false, -1), e(5), e(2), e(1)],
      b: [e(6), e(7), e(2, false, true), e(6), e(9), e(1), e(7), e(3)],
      c: [e(6), e(7), e(8, true, false, 5), e(6), e(1, false, true), e(0, false, true), e(3, false, true), e(9)],
      d: [null, null, null, null, null, null, null, e(9)],
    };
    expect(remarks(log).map((r) => remarkLine(r, name))).toEqual(["Ana helped four times. It worked once.", "Bo never moved. Not once in eight.", "Cy moved in question 3. That saved five plates."]);
    expect(remarks({ a: [], b: [] })).toEqual([]);
    // Whoever was glued all evening isn't teased for sitting still.
    expect(remarks({ a: Array(8).fill(e(5, false, true)) }).map((r) => r.kind)).toEqual(["glued"]);
  });
});

/* ------------------------------------------------------------------ */

describe("Forty Fingers at the table", () => {
  it("keeps the answer, and everybody's number, off every screen until it's time", () => {
    const t = table(4);
    until(t, "ask");
    answerIs(t, 31);
    for (const phase of ["ask", "stare", "report"] as const) {
      until(t, phase);
      for (const who of [null, "p1"]) {
        const v = view(t, who);
        expect(JSON.stringify(v)).not.toContain("31");
        expect(v).toMatchObject({ round: null, note: null, worth: [] });
      }
    }
    held(t, { p1: "6>7", p2: 9 });
    expect(view(t, "p3").in).toEqual(["p1", "p2"]);
    expect(view(t, "p3").mine).toBeUndefined();
    expect(view(t, "p1").mine).toEqual({ n: 7, from: 6 });
    held(t, { p3: 9, p4: 6 });
    // Everybody is in. The TV still shows no numbers, so there is nothing to adjust yours to.
    expect(state(t).phase).toBe("lock");
    expect(JSON.stringify(view(t, null))).not.toContain("31");
    until(t, "count");
    expect(view(t, null).round).toMatchObject({ truth: 31, sides: [{ start: 30, total: 31, off: 0, story: { kind: "solo", who: "p1" } }] });
    expect(view(t, null).sides[0].plates).toBe(12);
    t.pass();
    expect(view(t, null)).toMatchObject({ phase: "ask", q: 2, past: [[0]], sides: [{ plates: 12 + MENDED, patched: MENDED }] });
  });

  it("asks twice, and the first tap already counts", () => {
    const t = table(3);
    until(t, "report");
    answerIs(t, 20);
    t.move("p1", { type: "held", n: 8 });
    expect(view(t, "p1")).toMatchObject({ mine: { n: 8 }, in: [] });
    t.move("p1", { type: "held", n: 8, from: 6 });
    expect(view(t, "p1").in).toEqual(["p1"]);
    held(t, { p2: 7 });
    // Cy taps once and puts the phone down.
    t.move("p3", { type: "held", n: 5 });
    until(t, "count");
    expect(state(t).round!.sides[0]).toMatchObject({ unknown: [], total: 20, changes: [{ who: "p1", from: 6, to: 8, total: 20 }] });
  });

  it("only tells the glued ones, on their own phone, and only until the gong", () => {
    const t = table(5);
    until(t, "ask", 3);
    const { glued } = state(t);
    expect(glued).toHaveLength(2);
    for (const phase of ["ask", "stare"] as const) {
      until(t, phase, 3);
      for (const p of t.people) expect(view(t, p.id).glued).toBe(glued.includes(p.id));
      const free = t.people.map((p) => p.id).find((id) => !glued.includes(id))!;
      const strip = (id: string | null) => ({ ...view(t, id), mine: undefined, glued: undefined, playing: undefined, side: undefined });
      expect(strip(glued[0])).toEqual(strip(null));
      expect(strip(free)).toEqual(strip(null));
      expect(JSON.stringify([t.step, rules.waiting(state(t)), rules.scores!(state(t))])).not.toContain(glued[0]);
      expect(view(t, null).question!.glue).toBe(2);
    }
    until(t, "report", 3);
    expect(view(t, glued[0]).glued).toBe(false);
    held(t, { p1: "3>6", p2: "3>6", p3: "3>6", p4: "3>6", p5: "3>6" });
    until(t, "count", 3);
    expect(view(t, null).round!.sides[0]).toMatchObject({ total: 6 * 3 + 3 * 2, glued });
  });

  it("lets anybody answer for a silent phone, but the owner has the last word", () => {
    const t = table(4);
    until(t, "report");
    held(t, { p1: 5, p2: 5 });
    expect(t.move("p1", { type: "for", who: "p3", n: 9 }, { quiet: true }).ok).toBe(false);
    t.pass();
    expect(state(t).phase).toBe("fill");
    expect(view(t, "p1").missing).toEqual(["p3", "p4"]);
    t.move("p1", { type: "for", who: "p3", n: 9 });
    // How a phone knows that somebody else answered for it.
    expect(view(t, "p3")).toMatchObject({ mine: { n: 9 }, in: ["p1", "p2", "p3"] });
    expect(t.move("p2", { type: "for", who: "p3", n: 1 }, { quiet: true }).ok).toBe(false);
    expect(view(t, "p1").missing).toEqual(["p4"]);
    t.move("p3", { type: "held", n: 8, from: 8 });
    t.move("p2", { type: "for", who: "p4", n: 10 });
    expect(state(t).phase).toBe("lock");
    until(t, "count");
    // Being corrected isn't the same as correcting yourself.
    expect(state(t).round!.sides[0]).toMatchObject({ held: { p1: 5, p2: 5, p3: 8, p4: 10 }, asides: [] });
  });

  it("doesn't let the second half of a double Skip take away the chance to answer for a silent phone", () => {
    const t = table(4);
    until(t, "report");
    held(t, { p1: 5, p2: 5, p3: 5 });
    t.skip();
    expect(state(t).phase).toBe("fill");
    t.now += 300;
    t.skip();
    expect(state(t).phase).toBe("fill");
    t.move("p1", { type: "for", who: "p4", n: 9 });
    until(t, "count");
    expect(state(t).round!.sides[0].held.p4).toBe(9);

    // Somebody who goes on pressing means it.
    until(t, "report", 2);
    held(t, { p1: 5, p2: 5, p3: 5 });
    for (let i = 0; i < 3; i++) {
      t.skip();
      t.now += 300;
    }
    expect(state(t).phase).toBe("lock");
  });

  it("gives whoever is last the time to put a number right, as their phone says", () => {
    const left = (t: TestTable) => secondsTo(t, () => until(t, "count"));
    // Dee means six and hits nine, and there is no way back from the second question.
    const t = table(4);
    until(t, "report");
    held(t, { p1: 5, p2: 5, p3: 5 });
    t.move("p4", { type: "held", n: 9 });
    t.now += 1500;
    t.move("p4", { type: "held", n: 9, from: 9 });
    expect(PHONE.reported.line).toContain("Wrong number?");
    const { step } = t;
    t.now += 2000;
    t.move("p4", { type: "held", n: 6 }, { step });
    t.move("p4", { type: "held", n: 6, from: 6 }, { step });
    until(t, "count");
    expect(state(t).round!.sides[0].held.p4).toBe(6);

    // The same for somebody whom the others have just answered for.
    const s = table(4);
    until(s, "report");
    held(s, { p1: 5, p2: 5, p3: 5 });
    until(s, "fill");
    s.move("p1", { type: "for", who: "p4", n: 9 });
    expect(PHONE.toldFor.line(9)).toContain("If that's wrong");
    expect(left(s)).toBeGreaterThan(2);

    // When the time is up it is up.
    const u = table(4);
    until(u, "report");
    held(u, { p1: 5, p2: 5, p3: 5 });
    until(u, "lock");
    expect(left(u)).toBeLessThanOrEqual(1);
  });

  it("waits as long as ever when every phone has gone to sleep, because then there is nobody else to ask", () => {
    for (const people of [2, 4]) {
      const t = table(people);
      until(t, "stare");
      for (const p of t.people) t.asleep.add(p.id);
      t.now += 1;
      while (state(t).phase === "stare") t.pass();
      expect(state(t)).toMatchObject({ phase: "report", open: t.people.map((p) => p.id) });
      // Eight seconds to pick it up, to unlock it and to wait for the page.
      t.now += 8000;
      t.asleep.clear();
      t.move("p1", { type: "held", n: 7, from: 7 });
      // From here on there is somebody who can answer for the others.
      expect(state(t).phase).toBe("fill");
      until(t, "count");
      expect(state(t).round!.sides[0].held).toEqual({ p1: 7 });
    }
  });

  it("points at nobody on the TV before everybody has had their turn", () => {
    const t = table(4);
    t.asleep.add("p1");
    t.now += 60_000;
    until(t, "report");
    expect(view(t, "p2").missing).toEqual(["p1"]);
    expect(lostOf(view(t, null))).toEqual([]);
    held(t, { p2: 5, p3: 5, p4: 5 });
    expect(state(t).phase).toBe("fill");
    expect(lostOf(view(t, null))).toEqual(["p1"]);
  });

  it("counts the hands in again after a pause, unless the gong has been", () => {
    const after = (q: number, seconds: number) => {
      const t = table(4);
      until(t, "stare", q);
      t.now += seconds * 1000;
      t.pause(120_000);
      return secondsTo(t, () => {
        while (state(t).phase === "stare") t.pass();
      });
    };
    const { gong, end } = stareTimes({ rule: null, secret: false, teams: false });
    for (const seconds of [1, 12, gong! - 0.1]) expect(after(2, seconds)).toBeCloseTo(end, 0);
    expect(after(6, 8)).toBeCloseTo(end, 0);
    // Then they know what they held up.
    expect(after(2, gong! + 0.6)).toBeCloseTo(end - gong! - 0.6, 0);
    expect(after(8, 5)).toBeCloseTo(3 + SECRET.least, 0);
    // Nothing else is played twice.
    const t = table(4);
    until(t, "ask", 3);
    t.now += 4000;
    t.pause();
    expect(secondsTo(t, () => until(t, "stare", 3))).toBeLessThan(6);
  });

  it("doesn't wait the full time for one single phone", () => {
    const t = table(4);
    until(t, "report");
    held(t, { p1: 5, p2: 5, p3: 5 });
    expect(state(t).hurry).toBe(true);
    expect(secondsTo(t, () => until(t, "fill"))).toBeLessThanOrEqual(6);
  });

  it("lets the slowest person answer both questions, however late the first tap comes", () => {
    const slowest = (go: (t: TestTable) => void) => {
      const t = table(4);
      until(t, "report");
      answerIs(t, 20);
      held(t, { p1: 5, p2: 5, p3: 5 });
      go(t);
      // Four seconds to read "Did you change?" and to find the number.
      t.now += 4000;
      t.move("p4", { type: "held", n: 7, from: 3 });
      expect(state(t).phase).toBe("lock");
      until(t, "count");
      expect(state(t).round!.sides[0].changes).toMatchObject([{ who: "p4", from: 3, to: 7 }]);
    };
    // Three seconds into the hurry.
    slowest((t) => {
      t.now += 3000;
      t.move("p4", { type: "held", n: 7 });
      expect(state(t).phase).toBe("report");
    });
    // When the time is up and the others are being asked about them.
    slowest((t) => {
      until(t, "fill");
      t.move("p4", { type: "held", n: 7 });
      expect(state(t).phase).toBe("fill");
      expect(view(t, "p1").missing).toEqual([]);
    });
    // In the very last second.
    slowest((t) => {
      until(t, "fill");
      const { step } = t;
      until(t, "lock");
      t.move("p4", { type: "held", n: 7 }, { step });
      expect(state(t).phase).toBe("fill");
    });
  });

  it("gives that extra time once, and none at all if somebody else has answered", () => {
    const t = table(4);
    until(t, "report");
    held(t, { p1: 5, p2: 5, p3: 5 });
    until(t, "fill");
    t.move("p4", { type: "held", n: 7 });
    until(t, "lock");
    const { step } = t;
    // Another number, again without the second answer: that one counts, and the evening goes on.
    t.move("p4", { type: "held", n: 6 }, { step });
    expect(state(t).phase).toBe("lock");
    until(t, "count");
    expect(state(t).round!.sides[0].held.p4).toBe(6);

    const s = table(4);
    until(s, "report");
    held(s, { p1: 5, p2: 5, p3: 5 });
    until(s, "fill");
    s.move("p1", { type: "for", who: "p4", n: 7 });
    expect(state(s).phase).toBe("lock");
  });

  it("asks the others straight away about a phone that sleeps, or has been silent twice", () => {
    const t = table(4);
    until(t, "report", 1);
    held(t, { p1: 5, p2: 5, p3: 5 });
    until(t, "report", 2, false);
    expect(view(t, "p1").missing).toEqual([]);
    held(t, { p1: 5, p2: 5, p3: 5 });
    until(t, "report", 3, false);
    expect(view(t, "p1").missing).toEqual(["p4"]);
    held(t, { p1: 5, p2: 5, p3: 5 });
    expect(state(t).phase).toBe("fill");
    // Still theirs, as soon as they wake up. Then nothing is held against them.
    t.move("p4", { type: "held", n: 4, from: 4 });
    until(t, "report", 4, false);
    expect(view(t, "p1").missing).toEqual([]);

    const s = table(4);
    s.asleep.add("p2");
    s.now += 60_000;
    until(s, "report", 1);
    expect(view(s, "p1").missing).toEqual(["p2"]);
    s.move("p1", { type: "for", who: "p2", n: 6 });
    held(s, { p1: 5, p3: 5, p4: 5 });
    expect(state(s).phase).toBe("lock");
  });

  it("still takes a tap that was on its way when the time ran out", () => {
    const t = table(3);
    until(t, "report");
    const step = t.step;
    held(t, { p1: 5, p2: 5 });
    until(t, "lock");
    t.move("p3", { type: "held", n: 7 }, { step });
    until(t, "count");
    expect(state(t).round!.sides[0].total).toBe(17);
    expect(t.move("p3", { type: "held", n: 8 }, { quiet: true }).ok).toBe(false);
  });

  it("still takes a correction while the last one reports, and the TV mentions it", () => {
    const t = table(3);
    until(t, "report");
    const step = t.step;
    held(t, { p1: 5, p2: 5, p3: 5 });
    expect(state(t).phase).toBe("lock");
    t.move("p1", { type: "held", n: 6 }, { step });
    t.move("p1", { type: "held", n: 6, from: 6 }, { step });
    until(t, "count");
    const side = state(t).round!.sides[0];
    expect(side.total).toBe(16);
    expect(side.asides).toEqual([{ kind: "said", who: ["p1"], was: 5, n: 6 }]);
  });

  it("turns away numbers no hand can make", () => {
    const t = table(4);
    until(t, "report", 7);
    expect(view(t, "p1").question).toMatchObject({ rule: "tens", choices: [...choices("tens")] });
    for (const n of [6, 9]) expect(t.move("p1", { type: "held", n }, { quiet: true }).ok).toBe(false);
    expect(t.move("p1", { type: "held", n: 5, from: 7 }, { quiet: true }).ok).toBe(false);
    t.move("p1", { type: "held", n: 15, from: 5 });
    until(t, "report", 8);
    expect(t.move("p1", { type: "held", n: 11 }, { quiet: true }).ok).toBe(false);
  });

  it("hides the last gong, and nothing on any screen says when it comes", () => {
    const lengths = Array.from({ length: 40 }, (_, seed) => {
      const t = table(4, undefined, seed + 1);
      until(t, "stare", 8);
      expect(view(t, null).question!.secret).toBe(true);
      const up = t.now + 3000;
      until(t, "fuse", 8);
      expect(t.view(null).clock).toBeNull();
      expect(t.view(null).fuse).toBe(true);
      until(t, "gong", 8);
      const gong = (t.now - up) / 1000;
      until(t, "report", 8);
      return gong;
    });
    // The hub ends a clock a moment early, for the sake of slow phones.
    expect(Math.min(...lengths)).toBeGreaterThan(SECRET.least - 0.6);
    expect(Math.max(...lengths)).toBeLessThanOrEqual(SECRET.most + 0.1);
    expect(Math.max(...lengths) - Math.min(...lengths)).toBeGreaterThan(4);
  });

  /** Plays up to the moment somebody has to run. */
  const running = (row: Row = { p1: 2, p2: 3, p3: "8>9", p4: 3 }, seed = 5) => {
    const t = table(Object.keys(row).length, undefined, seed);
    until(t, "report", 5);
    state(t).glued = [];
    state(t).towers = [tower(9)];
    held(t, row);
    until(t, "tally", 5);
    return t;
  };

  it("sends the biggest hand, and nobody else can type while they run", () => {
    const t = table(4);
    until(t, "report", 5);
    state(t).towers = [tower(9)];
    held(t, { p1: 2, p2: 3, p3: 9, p4: 3 });
    until(t, "count", 5);
    expect(view(t, null).round).toMatchObject({ truth: null, sides: [{ total: 17, off: null, broke: 0 }] });
    expect(view(t, null).question!.counting).toBeNull();
    until(t, "tally", 5);
    expect(view(t, null).question!.counting).toBeTruthy();
    expect(view(t, null).run).toMatchObject({ runner: "p3", stage: "run", late: false });
    expect(rules.waiting(state(t))).toEqual(["p3"]);
    expect(t.move("p1", { type: "counted", n: 17 }, { quiet: true }).ok).toBe(false);
    t.move("p3", { type: "counted", n: 19 });
    expect(view(t, null).run).toMatchObject({ stage: "doubt", counted: { n: 19, by: "p3", twice: false } });
    expect(secondsTo(t, () => until(t, "truth", 5))).toBeLessThan(6.5);
    expect(view(t, null).round).toMatchObject({ truth: 19, sides: [{ off: -2, broke: 2 }] });
  });

  it("sends the biggest hand that counted, and not somebody glued who held up more later", () => {
    const t = table(4);
    until(t, "report", 5);
    state(t).glued = ["p1"];
    held(t, { p1: "3>10", p2: 8, p3: 4, p4: 5 });
    until(t, "tally", 5);
    expect(view(t, null).round!.sides[0].held.p1).toBe(3);
    expect(view(t, null).run!.runner).toBe("p2");
  });

  it("lets anybody send the counter back, once, and then the number stands", () => {
    const t = running();
    t.move("p3", { type: "counted", n: 12 });
    const step = t.step;
    t.move("p1", { type: "doubt" });
    // Two people doubting at once is one doubt.
    expect(t.move("p2", { type: "doubt" }, { step, quiet: true }).ok).toBe(false);
    expect(view(t, null).run).toMatchObject({ stage: "again", doubter: "p1" });
    expect(t.move("p1", { type: "counted", n: 17 }, { quiet: true }).ok).toBe(false);
    t.move("p3", { type: "counted", n: 14 });
    expect(state(t).phase).toBe("truth");
    expect(view(t, null)).toMatchObject({ run: { counted: { n: 14, twice: true } }, round: { truth: 14 } });
  });

  it("keeps the first number if the second count never comes", () => {
    const t = running();
    t.move("p3", { type: "counted", n: 12 });
    t.move("p3", { type: "doubt" });
    until(t, "truth", 5);
    expect(state(t).round!.truth).toBe(12);
  });

  it("asks every phone when the runner doesn't come back, and shrugs if nobody knows", () => {
    const t = running();
    t.pass();
    expect(view(t, null).run).toMatchObject({ stage: "run", late: true });
    // The runner's step hasn't changed, so whatever they were typing still arrives.
    t.move("p1", { type: "counted", n: 13 });
    until(t, "truth", 5);
    expect(state(t).round!.truth).toBe(13);

    const s = running();
    const before = state(s).towers[0].plates;
    expect(secondsTo(s, () => until(s, "truth", 5))).toBeLessThan(42);
    expect(view(s, null).round).toMatchObject({ truth: null, sides: [{ story: { kind: "shrug" } }] });
    until(s, "ask", 6);
    expect(state(s).towers[0].plates).toBe(before);
    expect(state(s).past[4]).toEqual([null]);
  });

  it("still takes a number, and a doubt, in the second after the time ran out", () => {
    const t = running();
    const step = t.step;
    while (!state(t).run!.closing) t.pass();
    t.move("p3", { type: "counted", n: 20 }, { step });
    const doubt = t.step;
    while (!state(t).run!.closing) t.pass();
    t.move("p2", { type: "doubt" }, { step: doubt });
    const again = t.step;
    while (!state(t).run!.closing) t.pass();
    t.move("p3", { type: "counted", n: 21 }, { step: again });
    expect(state(t).round!.truth).toBe(21);
  });

  it("doesn't wait for a runner who has left", () => {
    const t = running();
    t.leave("p3");
    expect(view(t, null).run!.late).toBe(true);
    t.move("p1", { type: "counted", n: 13 });
    t.move("p2", { type: "doubt" });
    t.leave("p1");
    expect(state(t)).toMatchObject({ phase: "truth", round: { truth: 13 } });

    // Gone after the number: nobody can send them back.
    const s = running();
    s.move("p3", { type: "counted", n: 12 });
    s.leave("p3");
    expect(s.move("p1", { type: "doubt" }, { quiet: true })).toMatchObject({ ok: false, message: "They've left. That number stands." });
    expect(secondsTo(s, () => until(s, "truth", 5))).toBeLessThan(6.5);
    expect(state(s).round!.truth).toBe(12);
  });

  it("picks a new number when somebody leaves before the hands are down", () => {
    const t = table(4);
    until(t, "stare", 1);
    const step = t.step;
    t.leave("p2");
    expect(state(t).phase).toBe("ask");
    expect(t.step).not.toBe(step);
    expect(state(t).hands).toEqual([["p1", "p3", "p4"]]);
    expect(state(t).question!.truth!).toBeLessThanOrEqual(range([3], null).high);
    expect(view(t, null).sides[0].fingers).toBe(30);
    until(t, "fuse", 8);
    t.leave("p1");
    expect(state(t)).toMatchObject({ phase: "ask", q: 8, glued: [] });
  });

  it("asks the others about somebody who left with their hands up", () => {
    const t = table(4);
    until(t, "report");
    held(t, { p1: 5, p2: 5 });
    t.leave("p4");
    expect(state(t).phase).toBe("report");
    held(t, { p3: 5 });
    expect(state(t).phase).toBe("fill");
    t.move("p1", { type: "for", who: "p4", n: 10 });
    until(t, "count");
    expect(state(t).round!.sides[0].total).toBe(25);
  });

  it("takes latecomers from the next question on", () => {
    const t = table(3);
    until(t, "report");
    t.arrive("p9");
    expect(view(t, "p9").playing).toBe(false);
    expect(t.move("p9", { type: "held", n: 3 }, { quiet: true }).ok).toBe(false);
    until(t, "stare", 2);
    expect(view(t, "p9").playing).toBe(true);
    expect(view(t, null).sides[0].fingers).toBe(40);
    t.play();
    expect(t.table.results!.places.map((p) => p.id)).toContain("p9");
  });

  it("starts with three plates for everybody, and gives a bigger team a bigger tower", () => {
    const plates = (people: number) => view(table(people), null).sides.map((s) => s.plates);
    expect([2, 3, 4, 5, 6, 7, 10].map(plates)).toEqual([[6], [9], [12], [15], [9, 9], [12, 9], [15, 15]]);
    expect(PLATES_EACH * 4).toBe(12);
  });

  it("plays one family up to five, and two even teams from six on", () => {
    expect(view(table(5), null).sides.map((s) => s.ids.length)).toEqual([5]);
    expect(view(table(6), null).sides.map((s) => s.ids.length)).toEqual([3, 3]);
    const t = table(10);
    expect(view(t, null).sides.map((s) => s.ids.length)).toEqual([5, 5]);
    for (const id of ["p1", "p3", "p5"]) t.leave(id);
    until(t, "ask");
    expect(view(t, null).sides.map((s) => s.ids.length).sort()).toEqual([3, 4]);
    expect(t.view(null).seats[0].score).toBe(15);
    expect(table(4).view(null).seats[0].score).toBeNull();
    // Everybody is asked about on their own side.
    const s = table(8);
    until(s, "ask", 3);
    expect(state(s).glued.map((id) => state(s).side[id]).sort()).toEqual([0, 1]);
  });

  it("plays without the house rules too", () => {
    const t = table(4, { rules: false });
    while (!t.over) {
      const s = state(t);
      if (s.phase === "ask") {
        expect(s.glued).toEqual([]);
        expect(s.question).toMatchObject({ rule: null, secret: false });
      }
      expect(s.phase).not.toBe("fuse");
      if (t.answer() === 0) t.pass();
    }
  });

  /** Ends an evening with these towers. */
  const endWith = (people: number, plates: number[], more: Partial<State> = {}) => {
    const t = table(people);
    until(t, "count", 8);
    const s = state(t);
    s.round = { ...s.round!, closer: null, sides: s.round!.sides.map((x, k) => ({ ...x, after: tower(plates[k]) })) };
    s.log = Object.fromEntries(Object.keys(s.log).map((id) => [id, [{ n: 3, moved: false, glued: false, saved: 0 }]]));
    Object.assign(s, more);
    t.pass();
    return t.table.results!;
  };

  it("is won by the whole family or by nobody", () => {
    expect(endWith(4, [3])).toMatchObject({ together: "won", headline: "The tower stands: 3 plates" });
    expect(endWith(4, [0])).toMatchObject({ together: "lost", headline: "No plates left. Crowns out of pity" });
  });

  it("has a loser when two teams run out of plates, unless they were equally bad all evening", () => {
    const past = (a: number, b: number) => ({ past: Array.from({ length: 7 }, () => [a, b]) });
    const lost = endWith(6, [0, 0], past(4, 1));
    expect(lost.together).toBeUndefined();
    expect(lost.headline).toBe("Pepper wins, closer all evening");
    const t = table(6);
    until(t, "count", 8);
    const s = state(t);
    s.round = { ...s.round!, closer: null, sides: s.round!.sides.map((x) => ({ ...x, off: 3, after: tower(0) })) };
    s.past = past(2, -2).past;
    s.log = Object.fromEntries(Object.keys(s.log).map((id) => [id, [{ n: 3, moved: false, glued: false, saved: 0 }]]));
    t.pass();
    expect(t.table.results).toMatchObject({ together: "lost", headline: "No plates left, on either side" });
  });

  it("has nothing for somebody nobody ever counted", () => {
    const t = table(4);
    t.asleep.add("p4");
    while (!t.over) if (state(t).phase === "fill" || t.answer() === 0) t.pass();
    const { places } = t.table.results!;
    expect(places.map((p) => (p.score ?? 0) > 0)).toEqual(places.map((p) => p.id !== "p4" && state(t).towers[0].plates > 0));
  });

  it("says so when nobody told a phone anything", () => {
    const t = table(4);
    while (!t.over) t.pass();
    expect(t.table.results).toMatchObject({ headline: nobodySaid(), together: "lost" });
    expect(view(t, null).sides[0].plates).toBe(0);
  });

  it("goes by the last question when two teams have as many plates", () => {
    const t = table(6);
    until(t, "count", 8);
    const s = state(t);
    s.round = { truth: 20, closer: 1, sides: s.round!.sides.map((x) => ({ ...x, after: tower(7) })) };
    const e: Entry = { n: 3, moved: false, glued: false, saved: 0 };
    s.log = Object.fromEntries(Object.keys(s.log).map((id) => [id, [e]]));
    t.pass();
    expect(t.table.results!.places.map((p) => [p.id, p.place])).toEqual([["p2", 1], ["p4", 1], ["p6", 1], ["p1", 2], ["p3", 2], ["p5", 2]]);
    expect(view(t, null).end!.winner).toBe(1);
    expect(t.table.results!.headline).toBe("Pepper wins, closer on the last question");
  });

  it("ends in about seven minutes, and in ten if every phone sleeps", () => {
    const minutes = (t: TestTable, asleep: boolean) => {
      if (asleep) for (const p of t.people) t.asleep.add(p.id);
      return secondsTo(t, () => {
        while (!t.over) if (t.answer() === 0) t.pass();
      }) / 60;
    };
    expect(minutes(table(4), false)).toBeLessThan(meta.minutes);
    expect(minutes(table(4), true)).toBeLessThan(10);
    expect(minutes(table(10), false)).toBeLessThan(9);
    expect(INTRO.end).toBeLessThan(10);
  }, LONG);
});

/* ------------------------------------------------------------------ */

describe("a family that does what it likes", () => {
  /** What a phone could send just now. Some of it is nonsense. */
  const something = (v: View, everybody: string[], rng: Rng) => {
    const n = randInt(rng, 16);
    if (v.phase === "tally") return rng() < 0.3 ? { type: "doubt" } : { type: "counted", n: randInt(rng, 60) };
    if (rng() < 0.25) return { type: "for", who: everybody[randInt(rng, everybody.length)], n };
    return { type: "held", n, ...(rng() < 0.5 ? { from: rng() < 0.5 ? n : randInt(rng, 6) } : {}) };
  };

  /** One evening in which people leave, come back, turn up late, fall asleep, pause, skip twice and ask for more time. */
  const evening = (seed: number) => {
    const rng = seededRng(seed * 7919 + 3);
    const t = table(2 + randInt(rng, 9), { rules: rng() < 0.85, hard: rng() < 0.4 }, seed);
    const chaos = rng() * 0.12;
    const here = () => t.people.filter((p) => !p.gone).map((p) => p.id);
    const anybody = (ids: string[]) => ids[randInt(rng, ids.length)];
    const seats = () => t.table.seats.map((s) => s.id);
    let came = 0;
    let step = t.step;

    const chance = () => {
      const x = rng();
      const gone = seats().filter((id) => !here().includes(id));
      if (x < 0.2 && here().length) return t.leave(anybody(here()));
      if (x < 0.4 && gone.length) {
        t.people.find((p) => p.id === gone[0])!.gone = false;
        t.table = returnTable(t.table, rules, gone[0], t.ctx()).table;
        return;
      }
      if (x < 0.5 && seats().length < meta.players.max) return t.arrive(`p${20 + ++came}`);
      if (x < 0.65) return t.asleep.has(seats()[0]) ? t.asleep.clear() : void t.asleep.add(anybody(seats()));
      if (x < 0.75) return t.pause(1000 + randInt(rng, 90_000));
      if (x < 0.9) for (let i = randInt(rng, 2); i >= 0 && !t.over; i--) t.skip();
      else t.table = extendTable(t.table, 15);
    };

    for (let i = 0; !t.over; i++) {
      if (i > 3000) throw new Error(`seed ${seed} never ends, at ${t.step}`);
      const at = `seed ${seed}, ${t.step} (${state(t).phase})`;
      expect(t.table.clock, `${at}: no clock is running`).not.toBeNull();
      for (const { plates, patched } of state(t).towers) expect(plates >= 0 && patched >= 0 && patched <= plates, `${at}: ${plates} plates, ${patched} patched`).toBe(true);
      // Whoever the evening waits for is in the room, and there is something they can do.
      for (const id of rules.waiting(state(t))) {
        expect(here(), `${at}: waits for somebody who has left`).toContain(id);
        const tries = [{ type: "held", n: 5, from: 5 }, { type: "counted", n: 5 }, ...view(t, id).missing.map((who) => ({ type: "for", who, n: 5 }))];
        expect(tries.some((move) => moveAt(t.table, rules, id, { step: t.step, move }, t.ctx()).ok), `${at}: waits for ${id}, who can do nothing`).toBe(true);
      }
      if (rng() < chaos) chance();
      else if (["report", "fill", "lock", "tally"].includes(state(t).phase) && here().length && rng() < 0.6) {
        const me = anybody(here());
        t.now += randInt(rng, 1500);
        if (t.now >= t.table.clock!.at) t.pass();
        else t.move(me, something(view(t, me), seats(), rng), { quiet: true, step: rng() < 0.08 ? step : undefined });
      } else {
        step = t.step;
        t.pass();
      }
    }
    expect(new Set(t.table.results!.places.map((p) => p.id)), `seed ${seed}`).toEqual(new Set(seats()));
  };

  it("never gets stuck, and never waits for somebody who has left", () => {
    for (let seed = 1; seed <= 45; seed++) evening(seed);
  }, LONG);
});

describe("the show", () => {
  /** A count with this row, as the TV gets it. */
  const counted = (row: Row, truth: number, q = 1): View => {
    const t = table(Object.keys(row).length);
    until(t, "report", q);
    answerIs(t, truth);
    Object.assign(state(t), { glued: [] });
    held(t, row);
    until(t, "count", q);
    return view(t, null);
  };
  const at = (v: View, name: string) => momentsOf(v).find((m) => m.name === name)?.at ?? null;

  it("shows the number before anybody reacts, and the culprit before the first plate", () => {
    const v = counted({ p1: "4>6", p2: "4>5", p3: 9 }, 19);
    expect(v.round!.sides[0].story.kind).toBe("until");
    const order = ["total", "truth", "react", "meet:0", "joy:0", "words:0", "slip:0:0", "smash:0:0", "done:0", "shrug:0", "tail"].map((name) => at(v, name));
    expect(order).not.toContain(null);
    expect(order).toEqual([...order].sort((a, b) => a! - b!));
  });

  it("puts the light on somebody before their name is said", () => {
    const v = counted({ p1: "4>6", p2: "4>5", p3: 9 }, 30);
    for (const i of [0, 1]) expect(at(v, `light:${i}`)!).toBeLessThan(at(v, `change:${i}`)!);
    v.round!.sides[0].asides = [{ kind: "glued", who: ["p3"] }];
    expect(at(v, "lamp:0")!).toBeGreaterThan(at(v, "change:1")!);
    expect(at(v, "lamp:0")!).toBeLessThan(at(v, "aside:0")!);
  });

  it("tells the one rule there is on the TV: in the first picture, and in the first stare", () => {
    const t = table(4);
    expect(["number", "sum", "over", "help", "smash", "plates"].map((name) => at(view(t, null), name) !== null)).not.toContain(false);
    until(t, "stare", 1);
    expect(at(view(t, null), "taught")).not.toBeNull();
    until(t, "stare", 2);
    expect(at(view(t, null), "taught")).toBeNull();
  });

  it("takes a last look at the tower, in the time there is, and cheers only if it stands", () => {
    const end = (v: View) => countTimes(v.round!, countOf("fact", null, v.q)).end;
    const v = counted({ p1: 5, p2: "4>5", p3: 9 }, 18, QUESTIONS);
    const { after } = v.round!.sides[0];
    after.plates = 4;
    const [hush, stands] = ["hush", "stands"].map((name) => at(v, name)!);
    expect(hush).toBeGreaterThan(at(v, "done:0")!);
    expect(stands).toBeGreaterThan(hush);
    expect(end(v) - stands).toBeGreaterThan(1);
    after.plates = 0;
    expect(at(v, "hush")).not.toBeNull();
    expect(at(v, "stands")).toBeNull();
    // It is about the evening, so not before, and two teams have other things to look at.
    expect(at(counted({ p1: 5, p2: "4>5", p3: 9 }, 19, 2), "hush")).toBeNull();
    expect(at(counted({ p1: 5, p2: "4>5", p3: 9, p4: 1, p5: 1, p6: 1 }, 20, QUESTIONS), "hush")).toBeNull();
  });

  it("says nothing about the end of the last stare", () => {
    const t = table(4);
    until(t, "stare", 8);
    for (const name of ["late", "sweat", "gong"]) expect(at(view(t, null), name)).toBeNull();
    // Beats that a screen gets round to late are left out, and this one never may be. See Tv.tsx.
    until(t, "gong", 8);
    expect(at(view(t, null), "gong")).toBeNull();
  });
});

describe("the room", () => {
  it("has a place for everybody, on the TV and next to each other", () => {
    for (const sizes of SIZES) {
      const { spots, towers } = roomFor(sizes.map((n, s) => Array.from({ length: n }, (_, i) => `${s}${i}`)));
      for (const s of spots) {
        expect(s.x - 88 * s.k, `${sizes}`).toBeGreaterThan(-20);
        expect(s.x + 88 * s.k, `${sizes}`).toBeLessThan(1236);
        const { x, w } = s.card;
        // Nobody's card lies under the tower, or under somebody else's card.
        for (const t of towers) expect(Math.abs(t.x - x) - w / 2, `${sizes}`).toBeGreaterThan(30);
        for (const o of spots) if (o !== s && o.card.y === s.card.y) expect(Math.abs(o.card.x - x), `${sizes}`).toBeGreaterThanOrEqual((o.card.w + w) / 2);
      }
    }
  });
});

/* ------------------------------------------------------------------ */
/* Is it a game?                                                       */
/* ------------------------------------------------------------------ */

type Style = "sharer" | "hero" | "careful" | "ten" | "shy";

/**
 * A family with its hands up. Everybody has an idea of the answer (mostly the
 * right one), starts with a fair share of it, and mends the total once at a
 * moment of their own: heroes early, careful people at the last second.
 */
function stare(styles: Style[], truth: number, known: number, rule: Rule | null, glued: string[], rng: Rng): Record<string, Told> {
  const can = choices(rule);
  const size = styles.length;
  const nearest = (x: number) => can.reduce((a, b) => (Math.abs(b - x) < Math.abs(a - x) ? b : a));
  const ideas = styles.map(() => (rng() < known ? truth : truth + randInt(rng, 9) - 4));
  const start = (idea: number) => {
    if (rule === "tens") return (rng() < Math.min(0.9, idea / 10 / size + 0.1) ? 10 : 0) + Math.min(5, Math.round((idea % 10) / size) + randInt(rng, 2));
    if (rule === "zero" && rng() < 0.3) return 0;
    return nearest(idea / (rule === "zero" ? size - 1 : size) + randInt(rng, 5) - 2);
  };
  const now = styles.map((s, i) => (s === "ten" ? can[can.length - 1] : start(ideas[i])));
  const first = [...now];
  const total = (hands: number[]) => addUp(Object.fromEntries(hands.map((n, i) => [`${i}`, n])), rule).total;
  const when: Record<Style, number> = { hero: 0.1 + 0.4 * rng(), sharer: 0.3 + 0.6 * rng(), careful: 0.75 + 0.25 * rng(), ten: 9, shy: 9 };
  const moves = styles
    .map((s, i) => ({ i, at: CANDLE * (when[s] + 0.02 * i) }))
    .filter((m) => m.at <= CANDLE && !glued.includes(`${m.i}`))
    .sort((a, b) => a.at - b.at);
  const past = [{ at: -1, hands: [...now] }];
  for (const { i, at } of moves) {
    // Nobody sees what happened less than 0.7 seconds ago. That is the whole game.
    const seen = [...past.findLast((p) => p.at <= at - 0.7 || p.at < 0)!.hands];
    seen[i] = now[i];
    const aim = ideas[i] + (rng() < 0.2 ? (rng() < 0.5 ? 1 : -1) : 0);
    if (total(seen) === aim) continue;
    const miss = (n: number) => Math.abs(total(seen.map((h, k) => (k === i ? n : h))) - aim) + Math.abs(n - now[i]) / 100;
    now[i] = [...can].sort((a, b) => miss(a) - miss(b))[0];
    past.push({ at, hands: [...now] });
  }
  return Object.fromEntries(now.map((n, i) => [`${i}`, { n, from: first[i] }]));
}

/** One evening. Returns the plates left, and the plates before the last question. */
function evening(styles: Style[], rng: Rng): { end: number; before: number; exact: number; stories: string[] } {
  const size = [styles.length];
  const deck = deal(rng, {}, size, false);
  const ids = styles.map((_, i) => `${i}`);
  const moved: Record<string, number> = {};
  let towers = [tower(PLATES_EACH * styles.length)];
  let before = 0;
  let exact = 0;
  const stories: string[] = [];
  for (let q = 1; q <= QUESTIONS; q++) {
    const { question: x } = draw(deck, q, size, { rules: true, hard: false }, rng);
    const truth = x.truth ?? 5 + randInt(rng, 18);
    const glued = [...ids].sort((a, b) => rng() ** (1 / stickiness(moved[b] ?? 0)) - rng() ** (1 / stickiness(moved[a] ?? 0))).slice(0, glueFor(q, size));
    const round = settle({ sides: [ids], told: stare(styles, truth, x.kind === "room" ? 0.25 : 0.85, x.rule, glued, rng), glued, rule: x.rule, truth, times: x.times, towers });
    if (q === QUESTIONS) before = towers[0].plates;
    const [side] = round.sides;
    towers = [side.after];
    for (const c of side.changes) moved[c.who] = (moved[c.who] ?? 0) + 1;
    stories.push(side.story.kind);
    if (side.off === 0) exact++;
  }
  return { end: towers[0].plates, before, exact, stories };
}

describe("balance", () => {
  const evenings = (make: (rng: Rng) => Style[], n = 150) => Array.from({ length: n }, (_, seed) => (({ rng }) => evening(make(rng), rng))({ rng: seededRng(seed * 7 + 1) }));
  const share = (all: boolean[]) => all.filter(Boolean).length / all.length;
  const stands = (make: (rng: Rng) => Style[], n?: number) => share(evenings(make, n).map((e) => e.end > 0));
  const MIX: Style[] = ["sharer", "sharer", "hero", "careful", "careful", "ten", "shy"];
  const mixed = (size: number) => (rng: Rng) => Array.from({ length: size }, () => MIX[randInt(rng, MIX.length)]);

  it("leaves a normal family with something standing more often than not, but far from always", { timeout: LONG }, () => {
    for (const size of [3, 4, 5]) {
      const all = evenings(mixed(size));
      expect(share(all.map((e) => e.end > 0)), `${size} people`).toBeGreaterThan(0.45);
      expect(share(all.map((e) => e.end > 0)), `${size} people`).toBeLessThan(0.9);
      const exact = all.reduce((n, e) => n + e.exact, 0) / all.length;
      expect(exact, `${size} people`).toBeGreaterThan(1.5);
      expect(exact, `${size} people`).toBeLessThan(5);
      // The last question can still take everything, or bring it back.
      expect(share(all.map((e) => e.before <= MOST_BROKEN * LAST_TIMES)), `${size} people`).toBeGreaterThan(0.6);
    }
  });

  it("doesn't let one person do it all: somebody has glue, and it's often them", { timeout: LONG }, () => {
    const plan = stands(() => ["hero", "shy", "shy", "shy"], 300);
    const free = stands(() => ["sharer", "sharer", "hero", "careful"], 300);
    expect(plan).toBeLessThan(free + 0.1);
    // And nobody moving at all is worse still.
    expect(stands(() => ["shy", "shy", "shy", "shy"], 300)).toBeLessThan(plan - 0.05);
  });

  it("doesn't reward holding up ten and waiting for the others", { timeout: LONG }, () => {
    expect(stands(() => ["ten", "ten", "ten", "careful"])).toBeLessThan(0.1);
  });

  it("gives the TV something to say about somebody in most questions", { timeout: LONG }, () => {
    const all = evenings(mixed(4)).flatMap((e) => e.stories);
    expect(share(all.map((k) => k !== "off"))).toBeGreaterThan(0.6);
    expect(share(all.map((k) => ["until", "both", "had", "solo", "worse"].includes(k)))).toBeGreaterThan(0.35);
  });
});
