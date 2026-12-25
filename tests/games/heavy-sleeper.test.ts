/** Heavy Sleeper (src/games/heavy-sleeper): the gap, the bear, the awkward moments, the calls, and whether anybody can win. */

import { createElement, useLayoutEffect, type FC } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import { seededRng, type Rng } from "@/game/rng";
import { CALLS, callOf, COUNT, drawCalls, drawTwist, kindsFor, TWISTS } from "@/games/heavy-sleeper/calls";
import { useMoments, useNow } from "@/games/heavy-sleeper/clock";
import * as E from "@/games/heavy-sleeper/engine";
import meta from "@/games/heavy-sleeper/meta";
import rules, { type State, type View } from "@/games/heavy-sleeper/rules";
import { crew, floating, heaved, hideout, leftover, LIFTED, onHead, onRaft, pawOn, pegs, RAFT, TAG, tagsFor, type Spot } from "@/games/heavy-sleeper/stage";
import * as W from "@/games/heavy-sleeper/words";
import { pauseTable, resumeTable, returnTable } from "@/hub/table";
import { TestTable } from "../hub/harness";

// Whole evenings are played in here, on a machine that others are using too.
vi.setConfig({ testTimeout: 60_000 });

/** What the hub remembers from earlier games. Empty for a first game. */
let SEEN: Record<string, number> = {};
class Night extends TestTable {
  ctx() {
    return { ...super.ctx(), seen: SEEN };
  }
}
const table = (people = 4, seed = 1, gameNo = 1) => new Night(meta, rules, { people, seed, gameNo });
const NOW = 1_700_000_000_000;
/** A table where these characters have carried him an hour ago. */
function encore(people = 4, seed = 1, avatars = [0, 1, 2, 3], seen: Record<string, number> = {}) {
  SEEN = { ...Object.fromEntries(avatars.map((a) => [`carried-${a}`, NOW - 3600e3])), ...seen };
  const t = table(people, seed, 2);
  SEEN = {};
  return t;
}
const state = (t: TestTable) => t.table.state as State;
const see = (t: TestTable, me: string | null = null) => t.view(me).view as View;
const ids = (t: TestTable) => t.people.filter((p) => !p.gone).map((p) => p.id);
const lines = (t: TestTable) => see(t).result!;

/** Turns pages until this phase is on, or gives up at the end of the game. */
function until(t: TestTable, phase: State["phase"]) {
  while (state(t).phase !== phase) if (t.over || !t.pass()) throw new Error(`never got to ${phase}`);
}
/** Whether there is another heave to come. Turns the page if a show is on. */
function more(t: TestTable): boolean {
  if (state(t).phase === "show") t.pass();
  return !["signs", "over"].includes(state(t).phase);
}
function toSet(t: TestTable) {
  if (state(t).phase === "grab") for (const id of ids(t)) if (!state(t).grabbed.includes(id) && !t.asleep.has(id)) t.move(id, { type: "grab" });
  until(t, "set");
}
/** Runs the clocks until the buttons are about to light up. */
function toLift(t: TestTable) {
  if (state(t).phase === "grab") toSet(t);
  until(t, "lift");
  const start = t.now;
  return {
    /** Lifts at `at` seconds; the message arrives `late` seconds after that. */
    lift: (id: string, at: number, late = 0.4) => {
      const arrives = start + (at + late) * 1000;
      while (state(t).phase === "lift" && t.table.clock!.at <= arrives) t.pass();
      t.now = Math.max(t.now, arrives);
      return t.move(id, { type: "lift", at }, { quiet: true });
    },
  };
}
/** One whole heave: everybody lifts at these times, in this order of arrival. */
function heave(t: TestTable, at: Record<string, number>) {
  const go = toLift(t);
  for (const [id, s] of Object.entries(at).sort((a, b) => a[1] - b[1])) go.lift(id, s);
  while (state(t).phase === "lift") t.pass();
  return state(t).result!;
}
const together = (t: TestTable, off: Record<string, number> = {}) => heave(t, Object.fromEntries(ids(t).map((id, i) => [id, 4 + i * 0.02 + (off[id] ?? 0)])));

const judge = (lifts: Record<string, number>, more: Partial<E.HeaveInput> = {}) =>
  E.heave({ lifts, here: ["mom", "josh", "ella", "dad"], playing: 4, caller: "mom", heavy: [], stretch: 2, sleep: { stir: 0, wakes: 0 }, best: null, named: {}, ...more });
const SEATS = ["mom", "josh", "ella", "dad"].map((id) => ({ id, name: id[0].toUpperCase() + id.slice(1) }));
const say = (h: E.Heave, more: Partial<W.About> = {}) => W.verdictLine(h, { kind: "list", twist: null, caller: "mom", seats: SEATS, turn: () => 0, ...more });
const first = (lifts: Record<string, number>, twist: E.Twist | null = null) => say(judge(lifts, { stretch: 1 }), { kind: "count", twist });
const growl = (h: E.Heave, wakes = 0, stretch = 2) => W.bearLine(h, { wakes, stretch, seats: SEATS, turn: () => 0 });

describe("a heave", () => {
  it("proves that Dad lifts after three", () => {
    const h = judge({ mom: 5, josh: 5.05, ella: 5.12, dad: 5.88 }, { stretch: 1 });
    expect(h.tier).toBe("loose");
    expect(h.gap).toBeCloseTo(0.88);
    expect(h.verdict).toMatchObject({ kind: "late", who: ["dad"] });
    expect(say(h, { kind: "count" })).toBe("Dad is an AFTER THREE.");
    expect(h.points).toEqual({ mom: 3, josh: 3, ella: 3, dad: 0 });
    expect(W.mineText(h, "dad")).toBe("0.8 s behind the middle.");
    expect(W.mineText(h, "josh")).toBe("Right in the middle.");
  });

  it("pays everybody in a perfect one the same, 2 for calling it and 1 for the heavy end", () => {
    const h = judge({ mom: 5, josh: 5.05, ella: 5.1, dad: 5.22 }, { heavy: ["dad"] });
    expect(h.tier).toBe("perfect");
    expect(h.bonus).toBe("mom");
    expect(h.points).toEqual({ mom: 5, josh: 3, ella: 3, dad: 4 });
    expect(W.mineText(h, "dad")).toBe("That was one heave.");
    const extra = (id: string, heavy = ["dad"], times = 1) => W.extraText(h, id, { heavy, times });
    expect(["mom", "josh", "dad"].map((id) => extra(id))).toEqual(["2 of them for your call.", "", "1 of them for the heavy end."]);
    expect([extra("mom", ["mom"]), extra("dad", ["dad"], 2)]).toEqual(["3 of them for your call and the heavy end.", "2 of them for the heavy end."]);
    expect(judge({ mom: 5, josh: 5.05, ella: 5.1, dad: 5.22 }, { heavy: ["dad"], stretch: 8, caller: null }).points).toEqual({ mom: 6, josh: 6, ella: 6, dad: 8 });
  });

  it("pays 3 in the middle and 1 close to it when it wasn't", () => {
    const h = judge({ mom: 5, josh: 5.05, ella: 5.1, dad: 5.36 }, { heavy: ["dad"] });
    expect(h.tier).toBe("close");
    expect(h).toMatchObject({ bonus: null, points: { mom: 3, josh: 3, ella: 3, dad: 2 } });
    // The heavy end is no reward for a bad lift.
    expect(judge({ mom: 5, josh: 5.05, ella: 5.1, dad: 5.9 }, { heavy: ["dad"] }).points.dad).toBe(0);
  });

  it("sees when half of them lift on three and half after", () => {
    const h = judge({ mom: 5, josh: 5.05, ella: 5.7, dad: 5.8 }, { stretch: 1 });
    expect(h.verdict).toMatchObject({ kind: "split", who: ["mom", "josh"], then: ["ella", "dad"] });
    expect(say(h, { kind: "count" })).toBe("Mom and Josh: ON THREE. Ella and Dad: AFTER THREE. Discuss.");
  });

  it("knows that whoever counts decides when three is", () => {
    expect(first({ mom: 5, josh: 5.6, ella: 5.65, dad: 5.7 })).toBe("Mom lifts ON three. Nobody else does. Discuss.");
    expect(first({ josh: 5, mom: 5.6, ella: 5.65, dad: 5.7 })).toBe("Josh is a TWO AND A HALF.");
  });

  it("has other words for the first count of a later game", () => {
    const late = { mom: 5, josh: 5.05, ella: 5.1, dad: 5.8 };
    const early = { dad: 5, mom: 5.7, josh: 5.75, ella: 5.8 };
    const split = { mom: 5, josh: 5.05, ella: 5.7, dad: 5.8 };
    const perfect = { mom: 5, josh: 5, ella: 5, dad: 5 };
    expect([late, early, split, perfect].map((x) => first(x, "after"))).toEqual([
      "Dad has a longer AFTER than the rest of you.",
      "Dad is still ON THREE.",
      "Two kinds of AFTER THREE. Discuss.",
      "So AFTER three does mean something.",
    ]);
    expect([late, early, split, perfect].map((x) => first(x, "two"))).toEqual([
      "Dad is still ON THREE.",
      "Dad is a ONE AND A HALF.",
      "Mom and Josh: ON TWO. Ella and Dad: still ON THREE. Discuss.",
      "Nobody needed the three.",
    ]);
    expect([late, early].map((x) => first(x, "four"))).toEqual(["Dad waited for somebody to say four.", "Dad is still ON THREE."]);
  });

  it("names nobody for less than the clocks can prove", () => {
    const rng = seededRng(4);
    for (let i = 0; i < 4000; i++) {
      const lifts = Object.fromEntries(["mom", "josh", "ella", "dad"].map((id) => [id, 5 + rng() * (0.2 + (i % 10) / 5)]));
      const h = judge(lifts);
      if (!["late", "early"].includes(h.verdict.kind)) continue;
      const [who] = h.verdict.who;
      const nearest = Math.min(...Object.entries(lifts).flatMap(([id, at]) => (id === who ? [] : [Math.abs(at - lifts[who])])));
      expect(nearest).toBeGreaterThanOrEqual(E.NAME_FROM - 0.002);
      expect(h.tier).not.toBe("perfect");
    }
  });

  it("calls it a record only when the clocks can tell", () => {
    const h = (gap: number) => judge({ mom: 5, josh: 5, ella: 5, dad: 5 + gap }, { best: 0.2 });
    expect(h(0.17).record).toBe(false);
    expect(h(0.14).record).toBe(true);
    expect(say(h(0.14))).toBe("Your tightest one yet.");
    // Lifting without a word is the better story.
    expect(say(h(0.14), { kind: "silent", caller: null })).toBe("Nobody said a word. How did you do that?");
  });

  it("has a ranger take over from somebody who goes much too early, and doesn't hold it against the rest", () => {
    const h = judge({ dad: 2, mom: 5, josh: 5.05, ella: 5.1 });
    expect(h.strays).toEqual(["dad"]);
    expect(h.strip.map((s) => s.id)).toEqual(["mom", "josh", "ella"]);
    expect(h.tier).toBe("perfect");
    expect(h.points).toEqual({ mom: 5, josh: 3, ella: 3, dad: 0 });
    expect(W.mineText(h, "dad")).toBe("Much too early. A ranger took over.");
    // Even when half the table can't keep its thumbs still.
    expect(judge({ dad: 2, ella: 2.2, mom: 5, josh: 5.05 }).points).toEqual({ mom: 5, josh: 3, ella: 0, dad: 0 });
  });

  it("gives nothing for lifting alone, or in a group that isn't half the family", () => {
    const alone = judge({ dad: 2 });
    expect(alone).toMatchObject({ tier: "few", gap: null, missing: ["mom", "josh", "ella"], verdict: { kind: "alone" } });
    expect(Object.values(alone.points)).toEqual([0, 0, 0, 0]);
    expect(W.mineText(alone, "dad")).toBe("You lifted. Nobody else did.");
    expect(W.mineText(alone, "mom")).toBe("A ranger had your corner.");
    expect(Object.values(judge({ dad: 2, mom: 2.01 }).points)).toEqual([0, 0, 0, 0]);
    // Two are enough when the other two have been asleep for a while.
    expect(judge({ dad: 2, mom: 2.01 }, { playing: 2 }).points).toMatchObject({ dad: 3, mom: 5 });
    expect(judge({}).verdict.kind).toBe("nobody");
  });

  it("doesn't say that hands were missing when everybody lifted, only not together", () => {
    const h = judge({ mom: 2, josh: 4, ella: 6, dad: 8 });
    expect(h).toMatchObject({ tier: "few", missing: [], verdict: { kind: "loose" } });
    expect(say(h)).toBe("That was four separate heaves.");
    expect(W.mineText(h, "josh")).toBe("Not enough hands at once.");
    expect(judge({ mom: 2, josh: 4 }).verdict.kind).toBe("few");
  });

  it("gives a crowd a little more room, and never less than the clocks need", () => {
    expect(E.windowsFor(2).perfect).toBe(0.25);
    expect(E.windowsFor(4).perfect).toBe(0.25);
    expect(E.windowsFor(8).perfect).toBeCloseTo(0.37);
  });
});

describe("the bear", () => {
  const apart = (gap: number) => ({ mom: 5, josh: 5 + gap / 3, ella: 5 + gap / 2, dad: 5 + gap });
  it("is never calmed down, and stirs more the further they are apart", () => {
    const from = { stir: 2, wakes: 0 };
    expect([0.2, 0.4, 0.7, 1.2].map((gap) => judge(apart(gap), { sleep: from }).to)).toEqual([2, 3, 4, 5]);
    expect(judge({}, { sleep: from }).to).toBe(2);
  });

  it("feels everything twice on the last stretch", () => {
    expect([0.2, 0.4, 0.7].map((gap) => judge(apart(gap), { stretch: 8 }).to)).toEqual([0, 2, 4]);
    expect(judge(apart(0.4), { stretch: 8, sleep: { stir: 4, wakes: 0 } }).awake).toBe(true);
  });

  it("wakes up when it gets too much, and then nobody scores", () => {
    const h = judge(apart(0.7), { sleep: { stir: 5, wakes: 0 } });
    expect(h).toMatchObject({ awake: true, to: 0 });
    expect(Object.values(h.points)).toEqual([0, 0, 0, 0]);
    expect(growl(h, 1)).toBe("He is awake. He is offended. That stretch again.");
    expect(growl(h, 1, 8)).toBe("Awake, with the woods in sight. That stretch again.");
    expect(growl(h, 2)).toBe("Awake again. Same stretch, and now he watches.");
    expect(W.mineText(h, "mom")).toBe("He woke up. That stretch again.");
  });

  it("can't be woken twice by the same stretch, nor a third time at all", () => {
    for (const stretch of [1, 8]) expect(judge(apart(1.5), { stretch, sleep: { stir: 0, wakes: 1 } })).toMatchObject({ awake: false, to: stretch === 8 ? 5 : 3 });
    const h = judge(apart(1.5), { sleep: { stir: 0, wakes: 2 } });
    expect(h).toMatchObject({ awake: false, watched: true });
    expect(growl(h, 2)).toBe("He is shaking his head.");
  });

  it("puts his paw on whoever it was", () => {
    const h = judge({ mom: 5, josh: 5.05, ella: 5.1, dad: 5.8 }, { sleep: { stir: 2, wakes: 0 } });
    expect(E.STIRS[h.to]).toBe("paw");
    expect(growl(h)).toBe("He has put a paw on Dad.");
  });

  it("is described at the end the way he is lying there", () => {
    const end = (wakes: number, stir: number) => W.endLine({ wakes, stir, helped: true });
    expect([0, 1, 2, 3, 4, 5].map((stir) => end(0, stir))).toEqual([
      "He never noticed.",
      "He never noticed.",
      "He suspects something.",
      "He suspects something.",
      "He is pretending to be asleep.",
      "He is pretending to be asleep.",
    ]);
    expect([end(1, 5), end(2, 0)]).toEqual(["He noticed once.", "He saw everything."]);
    expect(W.endLine({ wakes: 0, stir: 0, helped: false })).toBe("The rangers carried him.");
  });
});

describe("the heavy end", () => {
  it("goes to whoever is last, unless that is nearly everybody", () => {
    expect(E.heavyEnd({ a: 3, b: 3, c: 3, d: 0 }, ["a", "b", "c", "d"])).toEqual(["d"]);
    expect(E.heavyEnd({ a: 3, b: 3, c: 0, d: 0 }, ["a", "b", "c", "d"])).toEqual(["c", "d"]);
    expect(E.heavyEnd({ a: 3, b: 0, c: 0, d: 0 }, ["a", "b", "c", "d"])).toEqual([]);
    expect(E.heavyEnd({ a: 3, b: 0 }, ["a", "b"])).toEqual([]);
  });

  it("doesn't get stuck on a phone that nobody is holding", () => {
    const t = table();
    t.asleep.add("p4");
    t.now += 20_000;
    const p3 = { p1: 4, p2: 4.02, p3: 4.4 };
    heave(t, p3);
    t.pass();
    expect(see(t).heavy).toEqual(["p3"]);
  });
});

describe("the signs", () => {
  it("say what kind of lifter you are", () => {
    const l = E.labelsOf({ mom: [0, 0.01, -0.02, 0, 0.01], dad: [0.8, 0.3, 0.4, 0.2], ella: [-0.2, -0.3, -0.1, -0.2], josh: [0.5, 0.05, 0, 0.02], gus: [0.7], fay: [0.05, 0.1, -0.1, 0.1] }, { dad: 0.8, josh: 0.5 });
    expect(Object.fromEntries(Object.entries(l).map(([id, x]) => [id, x.type]))).toEqual({ mom: "metronome", dad: "after", ella: "before", josh: "cured", gus: "elsewhere", fay: "on" });
    expect(E.labelOrder(l).at(-1)).toBe("mom");
    expect(W.signNote(l.dad, 0)).toBe("0.3 s behind, as a rule.");
    expect(W.signNote(l.mom, 0)).toContain(`${E.METRONOME_BONUS} point`);
  });

  it("don't make somebody the metronome for sitting out the hard ones, or by a rounding error", () => {
    const l = E.labelsOf({ a: [0, 0, 0], b: Array(8).fill(0.02), c: Array(8).fill(-0.03) }, {});
    expect([l.a.type, l.b.type]).toEqual(["on", "metronome"]);
    // Two people are always equally far from the middle, so neither is the steady one.
    expect(Object.values(E.labelsOf({ a: Array(8).fill(0.101), b: Array(8).fill(-0.1) }, {})).map((x) => x.type)).toEqual(["on", "on"]);
    // Also when one of them came late to the very first count and has another sign for it.
    const two = E.labelsOf({ a: [-0.35, ...Array(7).fill(0.01)], b: [0.35, ...Array(7).fill(-0.01)] }, { a: -0.35, b: 0.35 });
    expect([two.a.type, two.b.type]).toEqual(["on", "cured"]);
  });

  it("give everybody a sign of their own where they can", () => {
    const steady = [0.01, 0.02, 0.03];
    const l = E.labelsOf(
      { a: [0, 0, 0, 0, 0], b: steady, c: steady, d: steady },
      {},
      { b: { voice: 2, backbone: 0, pillow: 0 }, c: { voice: 1, backbone: 3, pillow: 0 }, d: { voice: 0, backbone: 0, pillow: 1 } },
    );
    expect(Object.values(l).map((x) => x.type)).toEqual(["metronome", "voice", "backbone", "pillow"]);
  });
});

describe("the pad", () => {
  it("lights up one by one, the caller's last, and a thumb that follows the light does no harm", () => {
    const o = E.openings(["a", "b", "c"], "caller");
    expect(o).toEqual({ a: E.OPEN.from, b: 0.9, c: E.OPEN.others, caller: E.OPEN.all });
    // Nobody taps later than 0.45 s after a light that surprised them.
    expect(E.OPEN.others + 0.45).toBeLessThan(E.LIVE);
    // And counting in your head from your own light never makes a perfect heave, also not in silence.
    const s = Object.values(E.openings(["a", "b", "c", "d"], null));
    expect(Math.max(...s) - Math.min(...s)).toBeGreaterThan(E.windowsFor(10).perfect);
  });

  it("lets an early tap bounce off, and the same thumb can still lift", () => {
    expect(E.touch(0.9, Infinity)).toBe("early");
    expect(E.touch(E.LIVE, Infinity)).toBe("lift");
    expect(E.touch(4, 3.1)).toBe("lift");
  });

  it("is no use for drumming: otherwise everybody would lift together when it goes live", () => {
    for (const every of [0.1, 0.25, 0.5, 0.75]) {
      for (let at = 0, last = -Infinity; at < 12; last = at, at += every) expect(E.touch(at, at - last)).not.toBe("lift");
    }
  });

  it("counts letting go for people who rest their thumb on it", () => {
    expect(E.letGo(4.2, 3.5)).toBe("lift");
    // Not yet live, a quick tap across the line, or a finger that landed after it: that one has lifted already.
    expect([E.letGo(1.2, 1), E.letGo(1.75, 0.1), E.letGo(4.2, 1)]).toEqual([null, null, null]);
  });
});

describe("the timing of it all", () => {
  it("keeps every show in order and short", () => {
    for (const gap of [0, 0.01, 0.2, 0.5, 1, 1.6])
      for (const stretch of [1, 2, 3, 8])
        for (const sleep of [{ stir: 0, wakes: 0 }, { stir: 5, wakes: 0 }, { stir: 0, wakes: 2 }]) {
          const h = judge({ mom: 5, josh: 5 + gap / 2, ella: 5 + gap / 1.5, dad: 5 + gap }, { sleep, stretch });
          const s = E.showTimes(h, stretch);
          expect(s.ticks).toHaveLength(4);
          const all = [s.strain, ...s.ticks, s.line, s.bear, s.says, s.points, s.end];
          for (let i = 1; i < all.length; i++) expect(all[i]).toBeGreaterThanOrEqual(all[i - 1]);
          expect(s.end).toBeLessThan(stretch === 1 ? 12.5 : stretch === 2 ? 11 : 9.3);
        }
    expect(E.showTimes(judge({}), 2).end).toBeGreaterThan(4);
    expect(E.signTimes(10).end).toBeLessThan(12);
  });

  it("never says what he does before he has done it", () => {
    for (const stir of [0, 1, 2, 3, 4, 5])
      for (const wakes of [0, 1, 2])
        for (const stretch of [1, 3, 8]) {
          const h = judge({ mom: 5, josh: 5.1, ella: 5.2, dad: 5.9 }, { sleep: { stir, wakes }, stretch });
          const s = E.showTimes(h, stretch);
          if (h.awake) {
            // First he sits up and looks at everybody.
            expect(s.says).toBeGreaterThan(s.bear + E.AWAKE.stares + 0.5);
            expect(s.points - s.says).toBeGreaterThan(2);
          } else if (h.watched) expect(s.says).toBeGreaterThan(s.bear + 0.5);
          else expect(s.says).toBeGreaterThan(s.bear + (h.to - h.from - 1) * E.STIR_SECONDS + 0.2);
          expect(s.end - s.says).toBeGreaterThan(2);
        }
  });

  it("leaves time to read every announcement before the picture stands still, and after it", () => {
    for (const kind of kindsFor(seededRng(1), false)) expect(E.setSeconds(kind, true)).toBeGreaterThan(E.STILL);
    expect(E.HAND_SECONDS).toBeGreaterThan(E.STILL);
    expect(W.storyOf(true)).toHaveLength(E.GRAB.story.length);
    expect(W.storyOf(false)).toHaveLength(E.GRAB.story.length);
    expect(E.GRAB.shortest - E.GRAB.story.at(-1)!).toBeGreaterThan(1.5);
  });
});

describe("Heavy Sleeper at the table", () => {
  it("tells the story to its end, even when everybody is quick", () => {
    const t = table();
    for (const id of ids(t)) t.move(id, { type: "grab" });
    const start = t.now;
    t.pass();
    expect(state(t)).toMatchObject({ phase: "set", stretch: 1, encore: false, sleep: { stir: 0 } });
    expect((t.now - start) / 1000).toBeGreaterThan(E.GRAB.story.at(-1)!);
    expect(see(t).line).toContain("counts to three. Everybody lifts. No questions.");
  });

  it("changes nothing on the TV when the lifting starts, nor when somebody lifts", () => {
    const t = table();
    toSet(t);
    const wire = () => {
      const { view, step, seats } = t.view(null);
      const { phase, ...rest } = view as View;
      expect(["set", "lift"]).toContain(phase);
      return JSON.stringify([rest, step, seats.map((s) => [s.waiting, s.score])]);
    };
    const before = wire();
    const go = toLift(t);
    expect(wire()).toBe(before);
    expect(t.view(null).clock!.steady).toBe(true);
    go.lift("p2", 3);
    expect(wire()).toBe(before);
    expect(see(t, "p1").mine).toMatchObject({ lifted: null });
    expect(JSON.stringify(see(t, "p1"))).not.toContain('"lifts"');
    expect(see(t, "p2").mine!.lifted).toBe(3);
  });

  it("goes on counting the same seconds when the short clock starts", () => {
    const t = table();
    const go = toLift(t);
    go.lift("p1", 4, 0.5);
    go.lift("p2", 4.1, 0.6);
    expect(see(t, "p4").base).toBe(0);
    go.lift("p3", 4.05, 0.8);
    // Three of four are a pack: from here on, time is base plus the new clock.
    expect(state(t).closing).toBe(true);
    expect(see(t, "p4").base).toBeCloseTo(4.85, 2);
    expect(t.table.clock!.total / 1000).toBeCloseTo(4 + E.PACK_SECONDS + E.LATE_SECONDS - 4.85, 2);
    // Dad's phone is a second and a half behind, and still counts.
    go.lift("p4", 4.9, 1.5);
    expect(state(t).result!.strip.map((s) => s.id)).toEqual(["p1", "p3", "p2", "p4"]);
    expect(state(t).result!.gap).toBeCloseTo(0.9);
  });

  it("is over as soon as everybody has lifted, and only the first tap counts", () => {
    const t = table();
    const go = toLift(t);
    go.lift("p1", 3);
    go.lift("p1", 5);
    expect(state(t).lifts.p1).toBe(3);
    for (const id of ["p2", "p3", "p4"]) go.lift(id, 3.1);
    expect(state(t).phase).toBe("show");
    expect(t.move("p1", { type: "lift", at: 3 }, { quiet: true }).ok).toBe(false);
  });

  it("turns away what comes before the last button is live, and nobody is the worse for it", () => {
    const t = table();
    toSet(t);
    const caller = see(t).call!.who;
    const others = ids(t).filter((id) => id !== caller);
    const name = t.people.find((p) => p.id === caller)!.name;
    expect(t.move(others[0], { type: "lift", at: 0 }, { quiet: true })).toMatchObject({ ok: false, message: `Wait for ${name}.` });
    const go = toLift(t);
    // Three thumbs follow the light. The heave neither ends nor begins with that.
    for (const id of others) expect(go.lift(id, state(t).opens[id] + 0.35, 0.3)).toMatchObject({ ok: false, message: `Wait for ${name}.` });
    expect(go.lift(caller, 1.1, 0.2)).toMatchObject({ ok: false, message: "Your button comes last." });
    expect(state(t)).toMatchObject({ phase: "lift", lifts: {}, closing: false });
    for (const id of ids(t)) go.lift(id, 5);
    expect(state(t).result).toMatchObject({ tier: "perfect", strays: [] });
  });

  it("says something else about it when nobody calls", () => {
    const t = table();
    for (let i = 0; i < 3; i++) together(t);
    const go = toLift(t);
    expect(go.lift("p1", state(t).opens.p1 + 0.3, 0.1)).toMatchObject({ ok: false, message: "That was only the light. You still get one tap." });
    expect(see(t).line).toBe("Nobody calls this one. No talking, no nodding, no counting.");
  });

  it("waits for a caller who takes their time, and for the others when the first of them lifts at the last moment", () => {
    // An opera, by somebody who has to stop laughing first.
    expect(heave(table(), { p1: 13, p2: 13.02, p3: 13.05, p4: 13.1 })).toMatchObject({ tier: "perfect", missing: [] });
    const end = E.LIFT_SECONDS + E.LATE_SECONDS;
    const h = heave(table(), { p1: end - 0.6, p2: end - 0.5, p3: end - 0.45, p4: end - 0.4 });
    expect(h).toMatchObject({ tier: "perfect", missing: [], to: 0 });
    // It doesn't go on for ever: one hand, and nobody behind it.
    const t = table();
    const go = toLift(t);
    const start = t.now;
    go.lift("p1", E.LIFT_SECONDS, 0.5);
    until(t, "show");
    expect((t.now - start) / 1000).toBeCloseTo(E.LIFT_SECONDS + E.PACK_SECONDS + E.LATE_SECONDS, 2);
  });

  it("lets the caller begin again after a pause, unless somebody has lifted", () => {
    const t = table();
    toLift(t);
    t.now += 9000;
    t.pause();
    expect(see(t).phase).toBe("lift");
    expect(t.info().clock!.elapsed).toBe(0);
    // The buttons are dark once more, and what counts is the time since then.
    const go = toLift(t);
    expect(go.lift("p1", 1, 0.1).ok).toBe(false);
    go.lift("p1", 6);
    const { elapsed } = t.info().clock!;
    t.pause();
    expect(t.info().clock!.elapsed).toBe(elapsed);
    for (const id of ["p2", "p3", "p4"]) go.lift(id, 6.1, 60.4);
    expect(state(t).lifts).toMatchObject({ p1: 6 });
  });

  it("isn't over for the ones who wait for the call when two who missed the story tap at once", () => {
    const t = table();
    t.move("p1", { type: "grab" });
    t.move("p2", { type: "grab" });
    until(t, "set");
    expect(["p1", "p2"]).toContain(state(t).caller);
    expect(heave(t, { p3: 1.9, p4: 2.05, p1: 5, p2: 5.05 })).toMatchObject({ tier: "perfect", strays: ["p3", "p4"], missing: [], points: { p3: 0, p4: 0 } });
    // Nobody had the time to take hold when the host skips the story.
    const skipped = table();
    skipped.now += 2000;
    skipped.skip();
    expect(heave(skipped, { p3: 1.9, p4: 2, p1: 5, p2: 5.05 })).toMatchObject({ tier: "perfect", missing: [] });
    // Nor later on, when two have let a few heaves go by.
    const back = table();
    for (let i = 0; i < 2; i++) {
      heave(back, { p1: 4, p2: 4.02 });
      until(back, "set");
    }
    expect(state(back).idle).toMatchObject({ p1: 0, p3: 2, p4: 2 });
    // Until then they are not waited for.
    expect(heave(back, { p1: 4, p2: 4.02 }).tier).toBe("perfect");
    until(back, "set");
    expect(heave(back, { p3: 1.9, p4: 2, p1: 5, p2: 5.05 })).toMatchObject({ strays: ["p3", "p4"], missing: [] });
  });

  it("doesn't keep those who have taken hold waiting for the ones who are in the kitchen with their phones on", () => {
    const took = (people: number, n: number) => {
      const t = table(people);
      for (let i = 1; i <= n; i++) t.move(`p${i}`, { type: "grab" });
      until(t, "set");
      return t;
    };
    expect(heave(took(4, 2), { p1: 5, p2: 5.05 })).toMatchObject({ tier: "perfect", missing: ["p3", "p4"] });
    // Five of the six, at a table of ten.
    expect(heave(took(10, 6), { p1: 5, p2: 5.02, p3: 5.04, p4: 5.06, p5: 5.08 }).tier).toBe("perfect");
    // If hardly anybody has, they were all watching the story: it still takes most of them, but only once.
    const one = took(4, 1);
    expect(state(one).caller).toBe("p1");
    expect(heave(one, { p1: 5, p2: 5.05 }).tier).toBe("few");
    until(one, "set");
    expect(heave(one, { p1: 5, p2: 5.05 }).tier).toBe("perfect");
  });

  it("doesn't take a tap from the future, or after the show has begun", () => {
    const t = table();
    const go = toLift(t);
    const { step } = t;
    go.lift("p1", 2, 0);
    t.move("p2", { type: "lift", at: 50 });
    expect(state(t).lifts.p2).toBeLessThan(2.2);
    until(t, "show");
    expect(t.move("p3", { type: "lift", at: 2 }, { step, quiet: true }).ok).toBe(false);
  });

  it("closes without a phone that is asleep, and lets a ranger have the corner", () => {
    const t = table();
    t.asleep.add("p4");
    t.now += 20_000;
    const h = heave(t, { p1: 4, p2: 4.05, p3: 4.1 });
    expect(h.tier).toBe("perfect");
    expect(h.missing).toEqual(["p4"]);
    expect(h.points).toMatchObject({ p4: 0 });
  });

  it("lets a host off who presses Skip twice because nothing seemed to happen", () => {
    const t = table();
    toSet(t);
    t.now += 1500;
    t.skip();
    expect(state(t).phase).toBe("lift");
    const start = t.now;
    t.now += 500;
    t.skip();
    expect(state(t)).toMatchObject({ phase: "lift", nudged: true, base: 0.5 });
    // Time goes on where it was: two seconds in are two seconds in.
    t.now = start + 4200;
    for (const id of ids(t)) t.move(id, { type: "lift", at: 4 });
    expect(state(t).result!.tier).toBe("perfect");
    t.pass();
    // The third press means it, and it isn't held against anybody.
    t.skip();
    t.skip();
    t.skip();
    expect(state(t).result!.tier).toBe("nobody");
    t.pass();
    expect(Object.values(state(t).idle)).toEqual([0, 0, 0, 0]);
  });

  it("goes back to the start of the stretch when he wakes up: same caller, another call", () => {
    const t = table();
    while (!state(t).result?.awake) together(t, { p4: 0.8 });
    const { stretch, caller, call, scores } = state(t);
    expect(state(t).kinds[stretch - 1]).not.toBe("silent");
    t.pass();
    expect(state(t)).toMatchObject({ phase: "set", stretch, caller, again: true, sleep: { stir: 0, wakes: 1 } });
    expect(state(t).call).not.toBe(call);
    expect(state(t).scores).toEqual(scores);
    expect(see(t).line).toMatch(/^Same stretch\. .+ calls it again\.$/);
  });

  it("asks somebody else when the caller leaves while he is waking up", () => {
    const t = table();
    while (!state(t).result?.awake) together(t, { p4: 0.8 });
    const caller = state(t).caller!;
    t.leave(caller);
    t.pass();
    expect(see(t).call!.who).not.toBe(caller);
    expect(see(t).here).not.toContain(caller);
    expect(see(t).line).toMatch(/^Same stretch\. .+ calls it\.$/);
    expect(see(t).heavy).not.toContain(caller);
  });

  it("never takes more than ten heaves, however bad they are", () => {
    for (const off of [{ p1: -0.6, p4: 0.9 }, { p4: 0.4 }] as Record<string, number>[]) {
      const t = table();
      while (more(t)) together(t, off);
      t.pass();
      expect(state(t).heaves).toBeLessThanOrEqual(10);
      expect(t.over).toBe(true);
    }
  });

  it("hands out points when the TV has shown them, and the metronome's at the very end", () => {
    const t = table();
    const h = together(t);
    expect(state(t).scores).toEqual({ p1: 0, p2: 0, p3: 0, p4: 0 });
    t.pass();
    expect(state(t).scores).toEqual(h.points);
    while (more(t)) together(t, state(t).stretch % 2 ? { p1: 0.03 } : { p4: 0.02 });
    const before = { ...state(t).scores };
    const steady = see(t).signs!.find((s) => s.type === "metronome")!.id;
    t.pass();
    expect(state(t).scores[steady]).toBe(before[steady] + E.METRONOME_BONUS);
    expect(t.over).toBe(true);
    expect(see(t).line).toBe("He never noticed.");
    expect(t.table.results!.headline).toMatch(/^He never noticed\. .+ lifted best, with \d+\.$/);
  });

  it("learns nothing from a hand on its own", () => {
    const t = table();
    while (more(t)) {
      const h = heave(t, { p1: 4 });
      expect(h.points.p1).toBe(0);
    }
    expect(state(t).offs).toEqual({});
    expect(see(t).signs!.map((s) => s.type)).toEqual(["elsewhere", "elsewhere", "elsewhere", "elsewhere"]);
    t.pass();
    expect(t.table.results!.headline).toBe("The rangers carried him. Nobody scored a thing.");
  });

  it("asks somebody else when the caller leaves, and carries on when anybody does", () => {
    const t = table();
    toLift(t);
    const caller = state(t).caller!;
    t.leave(caller);
    // Whoever takes over gets a moment to read it.
    expect(state(t)).toMatchObject({ phase: "set", lifts: {} });
    expect(state(t).caller).not.toBe(caller);
    expect(see(t).here).toHaveLength(3);
    expect(see(t).here).not.toContain(caller);
    expect(together(t).strip).toHaveLength(3);
    // The last one everybody was waiting for leaves mid-heave.
    t.pass();
    const go = toLift(t);
    const [a, b, c] = ids(t);
    go.lift(a, 4);
    go.lift(b, 4.1);
    t.leave(c);
    expect(state(t).phase).toBe("show");
    t.play();
    expect(t.table.results!.places).toHaveLength(4);
  });

  it("takes the hands off the mattress when somebody leaves during the story, and puts them back", () => {
    const t = table();
    const [a, b] = ids(t);
    t.move(a, { type: "grab" });
    t.move(b, { type: "grab" });
    expect(see(t).grabbed).toEqual([a, b]);
    t.leave(b);
    expect(see(t).grabbed).toEqual([a]);
    t.people.find((p) => p.id === b)!.gone = false;
    t.table = returnTable(t.table, rules, b, t.ctx()).table;
    expect(see(t).grabbed).toEqual([a, b]);
  });

  it("finds a corner for somebody who arrives late", () => {
    const t = table(3);
    together(t);
    t.arrive("p9");
    t.pass();
    expect(see(t, "p9").mine!.opens).toBeGreaterThan(0);
    expect(together(t).strip.map((s) => s.id)).toContain("p9");
  });

  it("shares out the calls fairly, starting with anybody", () => {
    expect(new Set(Array.from({ length: 40 }, (_, i) => state(table(4, i + 1)).opener)).size).toBe(4);
    for (const people of [2, 3, 4, 7, 10]) {
      for (let seed = 1; seed <= 8; seed++) {
        const t = table(people, seed);
        toSet(t);
        expect(state(t).caller).toBe(ids(t)[state(t).opener]);
        while (more(t)) together(t);
        const calls = ids(t).map((id) => state(t).calls[id] ?? 0);
        expect(calls.reduce((a, b) => a + b, 0)).toBe(6);
        expect(Math.max(...calls) - Math.min(...calls)).toBeLessThanOrEqual(1);
      }
    }
  });

  it("works for two and for ten", () => {
    const two = table(2);
    expect(Object.values(together(two).points).sort()).toEqual([3, 5]);
    expect(two.table.state).toMatchObject({ heavy: [] });
    const ten = together(table(10), { p10: 0.6 });
    expect(ten.verdict).toMatchObject({ kind: "late", who: ["p10"] });
    expect(ten.strip).toHaveLength(10);
  });

  it("lets the rangers do it all if nobody lifts a finger", () => {
    const t = table();
    for (const id of ids(t)) t.asleep.add(id);
    const start = t.now;
    while (!t.over) t.pass();
    expect(state(t)).toMatchObject({ heaves: 8, sleep: { wakes: 0 } });
    expect(t.table.results!.headline).toBe("The rangers carried him. Nobody scored a thing.");
    expect((t.now - start) / 1000).toBeLessThan(240);
  });
});

describe("handing on a call", () => {
  it("gives the same card to somebody else, once per person and game", () => {
    const t = table();
    toSet(t);
    const a = state(t).caller!;
    const card = see(t).call!.say;
    const b = see(t, a).mine!.handTo!;
    expect(ids(t)).toContain(b);
    expect(see(t, b).mine!.handTo).toBeNull();
    t.now += 2000;
    t.move(a, { type: "hand", to: b });
    const nameOf = (id: string) => t.people.find((p) => p.id === id)!.name;
    expect(see(t).call).toEqual({ who: b, say: card });
    expect(see(t).line).toBe(`${nameOf(b)} counts for ${nameOf(a)}. Everybody lifts. No questions.`);
    expect(state(t)).toMatchObject({ phase: "set", base: 0 });
    expect(t.table.clock!.at - t.now).toBe(E.HAND_SECONDS * 1000);
    expect(see(t, b).mine).toMatchObject({ caller: true, opens: E.OPEN.all });
    expect(see(t, a).mine).toMatchObject({ caller: false, handTo: null });
    // A second tap on the same button is nothing to complain about.
    expect(t.move(a, { type: "hand", to: b }).ok).toBe(true);
    expect(state(t).caller).toBe(b);
    // It can go on, but not back.
    expect(see(t, b).mine!.handTo).not.toBe(a);
    expect(t.move(b, { type: "hand", to: a }, { quiet: true }).ok).toBe(false);
    const h = together(t);
    expect(h.bonus).toBe(b);
    while (more(t)) {
      toSet(t);
      if (state(t).caller === a) expect(see(t, a).mine!.handTo).toBeNull();
      together(t);
    }
  });

  it("still works while the phone is only just finding out that the lift has begun, but not after somebody has lifted", () => {
    const t = table();
    toLift(t);
    const a = state(t).caller!;
    const b = see(t, a).mine!.handTo!;
    t.now += 1000;
    t.move(a, { type: "hand", to: b });
    expect(state(t).phase).toBe("set");
    const go = toLift(t);
    const c = see(t, b).mine!.handTo!;
    go.lift(c, 1.9, 0.1);
    expect(t.move(b, { type: "hand", to: c }, { quiet: true })).toMatchObject({ ok: false, message: "Too late. This one is yours." });
    expect(t.move(c, { type: "hand", to: b }, { quiet: true }).ok).toBe(false);
  });

  it("can't go to somebody who isn't there, and can't keep a game from ending", () => {
    const t = table();
    t.asleep.add("p4");
    t.now += 20_000;
    let passes = 0;
    while (more(t)) {
      toSet(t);
      for (let i = 0; i < 9; i++) {
        const caller = state(t).caller;
        const to = caller && see(t, caller).mine!.handTo;
        if (!to) break;
        expect(to).not.toBe("p4");
        t.move(caller, { type: "hand", to });
        passes++;
      }
      heave(t, { p1: 4, p2: 4, p3: 4 });
    }
    expect(passes).toBe(3);
    const two = table(2);
    two.asleep.add("p2");
    two.now += 20_000;
    until(two, "set");
    expect(see(two, state(two).caller).mine!.handTo).toBeNull();
  });
});

describe("later the same evening", () => {
  it("knows its people by their characters, not by what other families have played", () => {
    expect(state(encore()).encore).toBe(true);
    expect(state(encore(4, 1, [0, 1, 3])).encore).toBe(true);
    // Half the table has to be told what this is about.
    expect(state(encore(4, 1, [0, 1])).encore).toBe(false);
    expect(state(encore(4, 1, [], { cheeses: NOW - 60_000, "carried-20": NOW })).encore).toBe(false);
    expect(state(encore(4, 1, [], Object.fromEntries([0, 1, 2, 3].map((a) => [`carried-${a}`, NOW - 20 * 3600e3])))).encore).toBe(false);
  });

  it("leaves a mark for everybody who lifted in the first heave", () => {
    const t = table();
    const marks: string[] = [];
    const { timeout, move } = rules;
    const spy = Object.assign(Object.create(rules), {
      move: (...a: Parameters<typeof move>) => (Object.assign(a[3], { markSeen: (x: string[]) => void marks.push(...x) }), move(...a)),
      timeout: (...a: Parameters<typeof timeout>) => (Object.assign(a[1], { markSeen: (x: string[]) => void marks.push(...x) }), timeout(...a)),
    });
    t.rules = spy;
    heave(t, { p1: 4, p2: 4, p3: 4.1 });
    expect(marks.filter((m) => m.startsWith("carried-")).sort()).toEqual(["carried-0", "carried-1", "carried-2"]);
    t.pass();
    together(t);
    expect(marks.filter((m) => m.startsWith("carried-"))).toHaveLength(3);
    expect(marks).toContain(state(t).call);
  });

  it("starts with a lighter sleeper, another story and a changed rule", () => {
    const t = encore();
    expect(state(t).sleep.stir).toBe(1);
    expect(see(t).story[0]).toBe("The bear is back in the living room.");
    toSet(t);
    expect(see(t).call!.say).toBe(TWISTS[state(t).twist!].say);
    expect(see(t).line).toMatch(/ counts\. One small change\.$/);
    const h = together(t, { p4: 0.8 });
    expect(lines(t).line).toBe(W.verdictLine(h, { kind: "count", twist: state(t).twist, caller: state(t).caller, seats: SEATS.map((s, i) => ({ ...s, id: `p${i + 1}`, name: t.people[i].name })), turn: () => 0 }));
    t.pass();
    // That wasn't the plain count, so nobody can be cured of it.
    expect(state(t).first).toEqual({});
  });

  it("changes the rule that hasn't been changed for longest, and mixes the order", () => {
    expect(drawTwist(seededRng(3), { after: 5, two: 9 })).toBe("four");
    expect(drawTwist(seededRng(3), { after: 5, two: 9, four: 12 })).toBe("after");
    const orders = new Set<string>();
    for (let seed = 1; seed <= 60; seed++) {
      const kinds = kindsFor(seededRng(seed), true);
      expect([kinds[0], kinds[3], kinds[7]]).toEqual(["count", "silent", "silent"]);
      expect([...kinds].sort()).toEqual([...kindsFor(seededRng(seed), false)].sort());
      expect(kinds.slice(0, 4)).not.toContain("blind");
      orders.add(kinds.join());
    }
    expect(orders.size).toBeGreaterThan(20);
    expect(kindsFor(seededRng(5), false).join()).toBe("count,list,once,silent,voice,body,blind,silent");
  });
});

describe("the calls", () => {
  const all = Object.values(CALLS).flat();
  it("are at least seventy, short, and all different", () => {
    expect(all.length).toBeGreaterThanOrEqual(76);
    for (const [kind, list] of Object.entries(CALLS)) expect(list.length, kind).toBeGreaterThanOrEqual(12);
    const everything = [...all, COUNT, ...Object.values(TWISTS)];
    expect(new Set(everything.map((c) => c.id)).size).toBe(everything.length);
    expect(new Set(everything.map((c) => c.say.toLowerCase())).size).toBe(everything.length);
    for (const c of everything) {
      expect(c.id).toMatch(/^[a-z-]+$/);
      expect(c.say.split(/\s+/).length, c.say).toBeLessThanOrEqual(8);
      expect(c.say, c.id).toMatch(/^[A-Z][^!—–]*\.$/);
    }
    for (const kind of Object.keys(CALLS) as (keyof typeof CALLS)[]) for (const c of CALLS[kind]) expect(callOf(kind, c.id)).toBe(c);
    expect(callOf("count", "two")).toBe(TWISTS.two);
    expect(callOf("count", "count")).toBe(COUNT);
  });

  it("never take the caller's eyes or both hands", () => {
    for (const c of all) expect(c.say).not.toMatch(/\bclap\b|all eyes|everybody looks/i);
    for (const c of CALLS.blind) if (/eyes|looks|behind|on your head/.test(c.say)) expect(c.say).toMatch(/^Everybody else/);
  });

  it("come up again only when all others have been", () => {
    const seen: Record<string, number> = {};
    const met = new Set<string>();
    for (let game = 1; game <= 4; game++) {
      const deck = drawCalls(seededRng(game), seen, 3);
      for (const id of Object.values(deck).flat()) {
        expect(met.has(id), id).toBe(false);
        met.add(id);
        seen[id] = game;
      }
    }
  });
});

describe("the words", () => {
  const seats = [...SEATS, { id: "gus", name: "Uncle Gustavo" }];
  it("always have a finished line, whatever happened", () => {
    const rng = seededRng(9);
    const lines = new Set<string>();
    for (let i = 0; i < 6000; i++) {
      const wide = [0.1, 0.3, 0.8, 2, 6][i % 5];
      const lifts = Object.fromEntries(seats.filter(() => rng() < 0.85).map((s) => [s.id, 2 + rng() * wide]));
      const stretch = 1 + (i % 8);
      const kind = kindsFor(rng, i % 2 === 0)[stretch - 1];
      const twist = i % 2 === 0 && kind === "count" ? (["after", "two", "four"] as const)[Math.floor(rng() * 3)] : null;
      const caller = kind === "silent" ? null : seats[Math.floor(rng() * 5)].id;
      const named = Object.fromEntries(seats.map((s) => [s.id, { late: i % 3, early: i % 2 }]));
      const h = E.heave({ lifts, here: seats.map((s) => s.id), playing: 5, caller, heavy: [], stretch, sleep: { stir: i % 6, wakes: i % 3 }, best: i % 2 ? 0.2 : null, named });
      const turn = (pool: W.Pool) => i + pool.length;
      const verdict = W.verdictLine(h, { kind, twist, caller, seats, turn });
      for (const line of [verdict, W.bearLine(h, { wakes: 1, stretch, seats, turn }), ...seats.map((s) => W.mineText(h, s.id))]) {
        expect(line).not.toMatch(/[{}!—–]|undefined|NaN|Nobody and/);
        expect(line.length, line).toBeLessThanOrEqual(82);
        lines.add(line.replace(/Mom|Josh|Ella|Dad|Uncle Gustavo/g, "X"));
      }
      expect(verdict).toMatch(/^[A-Z].*[.?]$/);
      // A phone never congratulates anybody on a heave that pays nothing.
      for (const s of seats) if (!h.points[s.id]) expect(W.mineText(h, s.id)).not.toBe("Right in the middle.");
    }
    expect(lines.size).toBeGreaterThan(100);
  });

  it("don't repeat a line in one game until all of its kind have been said", () => {
    for (let seed = 1; seed <= 25; seed++) {
      const t = table(4, seed);
      const perfect: string[] = [];
      while (more(t)) {
        const h = together(t);
        if (h.verdict.kind === "perfect" && state(t).heaves > 1) perfect.push(lines(t).line);
      }
      expect(perfect).toHaveLength(7);
      expect(new Set(perfect).size).toBe(7);
    }
  });

  it("introduce every heave", () => {
    for (const kind of ["count", "list", "once", "voice", "body", "blind", "silent"] as const)
      for (const again of [true, false])
        for (const from of [null, "Dad"])
          for (const night of [true, false]) {
            expect(W.setLine({ kind, caller: "Mom", from, again, same: !from, last: again, encore: night }).length).toBeLessThanOrEqual(62);
            expect(W.phoneLine({ kind, caller: "Mom", mine: false }).length).toBeLessThanOrEqual(40);
          }
    expect(W.setLine({ kind: "list", caller: "Mom", from: "Dad", again: true, same: false, last: false, encore: false })).toBe("Same stretch. Mom calls it for Dad.");
    expect(W.setLine({ kind: "silent", caller: "", from: null, again: false, same: false, last: true, encore: false })).toBe("Last one. Everything counts double. No caller, no nodding.");
    expect(W.showsCall({ kind: "count", mine: false, encore: true })).toBe(true);
    expect(W.showsCall({ kind: "list", mine: false, encore: true })).toBe(false);
  });
});

/** Everything a room full of people and one laptop can do to a game, in any order. */
describe("a chaotic evening", () => {
  it("always comes to an end, with a caller who is there and sentences that are finished", () => {
    for (let seed = 1; seed <= Number(process.env.EVENINGS ?? 50); seed++) {
      const r = seededRng(seed);
      const t = seed % 3 ? table(2 + (seed % 9), seed, 1 + (seed % 6)) : encore(4, seed);
      const start = t.now;
      let paused = 0;
      for (let i = 0; i < 4000 && !t.over; i++) {
        const x = r();
        const p = t.people[Math.floor(r() * t.people.length)];
        const elapsed = () => t.info().clock?.elapsed ?? 0;
        if (x < 0.01 && !p.gone && ids(t).length > 1) t.leave(p.id);
        else if (x < 0.03 && p.gone) {
          p.gone = false;
          t.table = JSON.parse(JSON.stringify(returnTable(t.table, rules, p.id, t.ctx()).table));
        } else if (x < 0.035 && t.people.length < 10) t.arrive(`n${i}`);
        else if (x < 0.05) {
          const before = elapsed();
          const waiting = state(t).phase === "lift" && !Object.keys(state(t).lifts).length;
          t.pause(90_000);
          expect(elapsed()).toBe(waiting ? 0 : before);
          paused += 90 + before - elapsed();
        } else if (x < 0.08) t.skip();
        else if (x < 0.1) {
          if (!t.asleep.delete(p.id)) t.asleep.add(p.id);
        } else if (x < 0.75 && !p.gone && !t.asleep.has(p.id)) {
          const what = r();
          const to = see(t, p.id).mine?.handTo ?? "p1";
          t.move(p.id, what < 0.25 ? { type: "grab" } : what < 0.4 ? { type: "hand", to } : { type: "lift", at: [0, 60, r() * 12, elapsed() + state(t).base][Math.floor(r() * 4)] }, { quiet: true });
        } else if (x < 0.85) t.now = Math.min(t.now + r() * 900, (t.table.clock?.at ?? t.now) - 1);
        else t.pass();
        const s = state(t);
        const v = see(t);
        if (s.phase === "set" || s.phase === "lift") {
          expect(v.call === null).toBe(v.kind === "silent");
          if (v.call) expect(v.here).toContain(v.call.who);
          for (const id of v.heavy) expect(v.here).toContain(id);
        }
        for (const line of [v.line, v.result?.line ?? "", v.result?.bearLine ?? ""]) expect(line).not.toMatch(/[{}]|undefined|NaN/);
        for (const n of Object.values(s.scores)) expect(Number.isInteger(n)).toBe(true);
      }
      expect(t.over, `seed ${seed} at ${t.step}`).toBe(true);
      expect(state(t).heaves).toBeLessThanOrEqual(10);
      expect((t.now - start) / 1000 - paused).toBeLessThan(300);
      expect(JSON.stringify(state(t)).length).toBeLessThan(5000);
    }
  });
});

/* ------------------------------------------------------------------ */
/* People, roughly                                                     */
/* ------------------------------------------------------------------ */

type Style = "plain" | "careful" | "eager" | "clever" | "copycat" | "light";
const gauss = (r: Rng) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());

/**
 * Plays one game the way families do. Some are born AFTER THREE and mostly
 * learn; words are vaguer than numbers; in silence, everybody goes when the
 * first one goes. When the first count changes its rule, some forget. "light"
 * lifts a while after their own button lights up and listens to nobody.
 */
function family(styles: Style[], seed: number, later = false) {
  const r = seededRng(seed * 7919);
  // By the second game most of them mean the same three.
  const people = styles.map((style, i) => ({ id: `p${i + 1}`, style, after: [0, 0, 0, 0.65, -0.3][Math.floor(r() * 5)] * (later ? 0.2 : 1), bias: 0, clock: gauss(r) * 0.03 }));
  const t = later ? encore(styles.length, seed) : table(styles.length, seed, 1 + (seed % 4));
  const start = t.now;
  while (more(t)) {
    toLift(t);
    const now = state(t);
    const kind = now.kinds[now.stretch - 1];
    const cue = 4 + r() * 2;
    const vague = { count: 0.06, list: 0.1, once: 0.09, voice: 0.08, body: 0.11, blind: 0.08, silent: 0.12 }[kind];
    const at: Record<string, number> = {};
    for (const p of people) {
      const reacting = kind === "silent" || kind === "body" || kind === "once" ? 0.25 * r() : p.after;
      const forgot = kind === "count" && now.twist && r() < 0.18 ? 0.65 : 0;
      at[p.id] = cue + reacting + forgot + p.bias + p.clock + gauss(r) * vague + (p.style === "careful" ? 0.08 : p.style === "eager" ? -0.08 : 0);
      if (p.style === "light") at[p.id] = now.opens[p.id] + 1.5 + gauss(r) * 0.04;
    }
    const first = Math.min(...people.filter((p) => p.style !== "copycat").map((p) => at[p.id]));
    for (const p of people) if (p.style === "copycat") at[p.id] = first + 0.27 + gauss(r) * 0.06;
    const h = heave(t, at);
    for (const p of people) {
      const mine = h.strip.find((x) => x.id === p.id);
      if (r() < 0.65) p.after *= 0.3;
      if (p.style === "clever" && mine && Math.abs(mine.at) < 0.5) p.bias -= mine.at * 0.4;
    }
  }
  t.pass();
  const { places } = t.table.results!;
  return { styles: Object.fromEntries(people.map((p) => [p.id, p.style])), winners: places.filter((p) => p.place === 1).map((p) => p.id), wakes: state(t).sleep.wakes, seconds: (t.now - start) / 1000 };
}

describe("a family of four", () => {
  it("can win in every reasonable style, has to fear the bear in every game, and is done in under three minutes", () => {
    const styles: Style[] = ["careful", "eager", "clever", "plain"];
    for (const later of [false, true]) {
      const wins: Record<string, number> = Object.fromEntries(styles.map((s) => [s, 0]));
      const games = 90;
      let never = 0;
      let seconds = 0;
      for (let seed = 1; seed <= games; seed++) {
        const o = family(styles.map((_, i) => styles[(i + seed) % 4]), seed, later);
        for (const id of o.winners) wins[o.styles[id]] += 1 / o.winners.length / games;
        never += (o.wakes === 0 ? 1 : 0) / games;
        seconds += o.seconds / games;
        expect(o.seconds).toBeLessThan(240);
      }
      for (const [style, share] of Object.entries(wins)) {
        expect(share, style).toBeGreaterThan(0.08);
        expect(share, style).toBeLessThan(0.5);
      }
      expect(never).toBeGreaterThan(0.03);
      expect(never).toBeLessThan(0.55);
      expect(seconds).toBeGreaterThan(130);
      expect(seconds).toBeLessThan(200);
    }
  });

  it("gets nowhere by waiting for each other, or by going by the lights", () => {
    let copycat = 0;
    for (let seed = 1; seed <= 40; seed++) copycat += family(["plain", "plain", "plain", "copycat"], seed).winners.includes("p4") ? 1 / 40 : 0;
    expect(copycat).toBeLessThan(0.45);
    for (let seed = 1; seed <= 15; seed++) expect(family(["light", "light", "light", "light"], seed).wakes).toBe(2);
  });
});

describe("the paw", () => {
  it("stays on the same shoulder until he wakes up, also for a TV that is switched on later", () => {
    const t = table(4, 3);
    toSet(t);
    const [, , , dad] = ids(t);
    // Two bad ones: from asleep to the grunt, and from there to the paw.
    together(t, { [dad]: 0.6 });
    expect(see(t).bear.near).toBeNull();
    together(t, { [dad]: 0.6 });
    expect(E.STIRS[lines(t).to]).toBe("paw");
    expect(lines(t).near).toBe(dad);
    // The bear in the view is the one from before the heave.
    expect(see(t).bear.near).toBeNull();
    until(t, "set");
    expect(see(t).bear.near).toBe(dad);
    // A good one doesn't move him.
    together(t);
    until(t, "set");
    expect(see(t).bear.near).toBe(dad);
    t.leave(dad);
    expect(see(t).bear.near).toBeNull();
    together(t, { [ids(t)[0]]: 0.8 });
    expect(lines(t).awake || E.STIRS[lines(t).to] === "hug").toBe(true);
  });
});

describe("the picture on the TV", () => {
  const people = (n: number) => Array.from({ length: n }, (_, i) => `p${i + 1}`);

  const corner = (s: Spot) => `${s.x},${s.y}`;

  it("pegs everybody at their true moment, with nobody in front of anybody", () => {
    const rng = seededRng(5);
    for (let round = 0; round < 400; round++) {
      const here = people(2 + (round % 9));
      const spread = [0.1, 0.4, 1.5][round % 3];
      const h = judge(Object.fromEntries(here.map((id) => [id, 4 + rng() * spread])), { here, playing: here.length, caller: null });
      const { at, scale, size } = pegs(h);
      h.strip.forEach((s, i) => {
        expect(at[i].x).toBeCloseTo(RAFT.x + s.at * scale);
        expect(at[i].to).toBeGreaterThan(size / 2);
        expect(at[i].to).toBeLessThan(2 * RAFT.x - size / 2);
      });
      for (const a of at) for (const b of at) if (a.id < b.id && a.drop === b.drop) expect(Math.abs(a.to - b.to)).toBeGreaterThanOrEqual(size);
      // Beside the last one there is room for the gap in figures.
      expect(at.at(-1)!.to + size / 2 + 80).toBeLessThan(2 * RAFT.x);
    }
  });

  it("lets him float after a perfect heave, dead level, and only then", () => {
    const all = people(4);
    const spots = crew(all, []);
    const look = (offs: number[]) => {
      const h = judge(Object.fromEntries(all.map((id, i) => [id, 4 + offs[i]])), { here: all, playing: 4, caller: null });
      const times = E.showTimes(h, 2);
      return { h, times, at: (t: number) => heaved(t, all, spots, h, times) };
    };
    const good = look([0, 0.01, 0.02, 0.01]);
    expect(good.h.tier).toBe("perfect");
    const high = good.at(good.times.bear - 0.2);
    expect(high.turn).toBeCloseTo(0);
    const bad = look([0, 0.1, 0.5, 0.2]);
    // Well above the hands that have let go of him. Otherwise he is always in them.
    expect(high.up).toBeGreaterThan(high.hands + 40);
    expect(high.hands).toBeCloseTo(LIFTED);
    const low = bad.at(bad.times.bear - 0.2);
    expect(low.up).toBe(low.hands);
    expect(floating(bad.times.bear, bad.h, bad.times)).toBe(0);
    // Back in their hands before anybody is paid.
    expect(floating(good.times.end, good.h, good.times)).toBe(0);
  });

  it("puts the heavy end on the right, leaves nobody without a place, and hands on the mattress", () => {
    for (let n = 2; n <= 10; n++) {
      const all = people(n);
      for (let k = 0; k < 2 ** Math.min(n, 5); k++) {
        const heavy = all.filter((_, i) => i < 5 && k & (1 << i)).slice(0, Math.floor(n / 2));
        const at = crew(all, heavy);
        expect(new Set(all.map((id) => `${at[id].x},${at[id].y}`)).size).toBe(n);
        if (heavy.length === 1) expect(at[heavy[0]].x).toBeGreaterThan(RAFT.x);
        // Four stay two and two, and only five to eight have room for one more on the right.
        const left = all.filter((id) => at[id].x < RAFT.x - 200).length;
        if (n === 4) expect(left).toBe(2);
        // Somebody always stays at his head.
        if (n > 2) expect(all.some((id) => at[id].x < RAFT.x - 200)).toBe(true);
        for (const id of all) for (const hand of at[id].grip) expect(Math.abs(onRaft(hand, { x: RAFT.x, up: 0, turn: 0 }).x - RAFT.x)).toBeLessThanOrEqual(310);
      }
    }
  });

  it("moves nobody who doesn't have to", () => {
    for (let n = 2; n <= 10; n++) {
      const all = people(n);
      const rng = seededRng(n);
      let at = crew(all, []);
      for (let round = 0; round < 60; round++) {
        const heavy = [all[Math.floor(rng() * n)]];
        const next = crew(all, heavy, at);
        expect(new Set(all.map((id) => corner(next[id]))).size).toBe(n);
        expect(next[heavy[0]].x).toBeGreaterThan(RAFT.x);
        const moved = all.filter((id) => corner(next[id]) !== corner(at[id]));
        expect(moved.length).toBeLessThanOrEqual(n >= 5 && n <= 8 ? 3 : 2);
        // Whoever has kept it stays where they are.
        expect(crew(all, heavy, next)).toEqual(next);
        at = next;
      }
    }
    // Somebody has left or arrived: everybody gets a place again.
    expect(Object.keys(crew(people(5), ["p1"], crew(people(4), [])))).toHaveLength(5);
  });

  it("finds room for every name in full", () => {
    // Twelve letters are about 180 units wide at the size for four, and 160 at the size for ten.
    for (let n = 3; n <= 10; n++) {
      const all = people(n);
      const wide = n > 5 ? 156 : 172;
      for (const heavy of [[], ...all.map((id) => [id])]) {
        const tags = tagsFor(all, crew(all, heavy), Object.fromEntries(all.map((id) => [id, wide])));
        for (const a of all) {
          expect(tags[a].x - wide / 2, `${a} of ${n}`).toBeGreaterThan(-32);
          expect(tags[a].x + wide / 2, `${a} of ${n}`).toBeLessThan(2 * RAFT.x + 32);
          for (const b of all) if (a < b && Math.abs(tags[a].y - tags[b].y) < TAG - 1) expect(Math.abs(tags[a].x - tags[b].x), `${a} and ${b} of ${n}, heavy ${heavy.join()}`).toBeGreaterThanOrEqual(wide);
        }
      }
    }
  });

  it("leaves the paw on somebody's head, however high he goes", () => {
    for (const spot of Object.values(crew(people(10), []))) {
      const head = onHead(spot, 30);
      for (const raft of [{ x: RAFT.x, up: LIFTED, turn: -8 }, { x: RAFT.x, up: 104, turn: 0 }]) {
        const paw = pawOn(head, raft);
        const now = onRaft([paw.x, paw.y], raft);
        expect(Math.hypot(now.x - head.x, now.y - head.y)).toBeLessThan(7);
      }
    }
  });

  it("leaves nobody where he is about to lie down", () => {
    for (let n = 2; n <= 10; n++) {
      const all = people(n);
      const spots = crew(all, []);
      const at = leftover(all, hideout(all, spots));
      for (const id of all) {
        expect(at[id].x).toBeGreaterThan(RAFT.x + 60);
        expect(at[id].x).toBeLessThan(2 * RAFT.x - 40);
      }
    }
  });
});

describe("time on the screens", () => {
  /** A screen that draws nothing, in a browser that isn't there. Its frames come when the test says so. This stays the last describe(): React may still ask for the window a moment later. */
  function open<P extends object>(screen: FC<P>) {
    let frames: (() => void)[] = [];
    vi.stubGlobal("window", { HTMLIFrameElement: class {} });
    vi.stubGlobal("requestAnimationFrame", (f: () => void) => frames.push(f));
    vi.stubGlobal("cancelAnimationFrame", (n: number) => void (frames[n - 1] = () => {}));
    const node = { nodeType: 1, tagName: "DIV", nodeName: "DIV", addEventListener: () => {} };
    const root = createRoot({ ...node, ownerDocument: { ...node, nodeType: 9 } } as unknown as HTMLElement);
    return {
      show: (props: P) => flushSync(() => root.render(createElement(screen, props))),
      frame: () => {
        const due = frames;
        frames = [];
        due.forEach((f) => f());
      },
    };
  }

  /** A reveal that this TV hears of `late` seconds after it began. `early`: a frame comes before React has tidied up after the last step. */
  function reveal(late: number, early: boolean) {
    const heard: string[] = [];
    const moments = { lift: [], show: [0, 1, 1.2, 2.5] };
    let t = 4;
    const now = () => t;
    const screen = open<{ step: keyof typeof moments }>(({ step }) => {
      useMoments(now, moments[step], (i) => heard.push(`${step}${i}`), step, (i) => (i ? undefined : 0.9));
      useLayoutEffect(() => {
        if (early && step === "show") screen.frame();
      }, [step]);
      return null;
    });
    screen.show({ step: "lift" });
    screen.frame();
    t = late;
    screen.show({ step: "show" });
    for (; t < 4; t += 0.05) screen.frame();
    return heard;
  }

  it("makes every sound of a reveal once, whenever the first frame comes", () => {
    for (const early of [false, true]) {
      expect(reveal(0.04, early), `${early}`).toEqual(["show0", "show1", "show2", "show3"]);
      // The one that tells people with their eyes closed that it's over may come late.
      expect(reveal(0.8, early), `${early}`).toEqual(["show0", "show1", "show2", "show3"]);
      // Nobody needs the rest all at once.
      expect(reveal(2, early), `${early}`).toEqual(["show3"]);
    }
  });

  /** What is heard of these moments on a screen whose clock stands at each of `at`, one frame after the other, and how many it says are over in the end. */
  function played(moments: number[], at: number[]) {
    const heard: number[] = [];
    let t = 0;
    let count = 0;
    const now = () => t;
    const screen = open<object>(() => {
      const n = useMoments(now, moments, (i) => heard.push(i));
      useLayoutEffect(() => void (count = n));
      return null;
    });
    screen.show({});
    for (t of at) screen.frame();
    screen.show({});
    return { heard, count };
  }

  it("keeps quiet about what it has missed while the laptop showed something else", () => {
    expect(played([1, 2, 3, 4, 5, 6, 7], [0.5, 1, 6.5, 7])).toEqual({ heard: [0, 5, 6], count: 7 });
  });

  it("doesn't take back what has happened when it hears of a pause a little late, but starts over with a new clock", () => {
    expect(played([1, 2, 3], [0.5, 1, 2.1, 1.7, 1.7, 1.9, 2, 2.5, 3])).toEqual({ heard: [0, 1, 2], count: 3 });
    expect(played([1, 2, 3], [0.5, 1, 2.1, 1.7])).toMatchObject({ count: 2 });
    expect(played([1, 2, 3], [0.5, 1, 2.1, 0])).toMatchObject({ count: 0 });
  });

  it("doesn't give a reveal away when the last one they waited for is sent home in a pause", () => {
    const t = table();
    let now = () => 0;
    const serverNow = () => t.now;
    const screen = open<{ wire: ReturnType<TestTable["view"]> }>(({ wire }) => {
      const read = useNow(wire.view as View, { ...wire, serverNow });
      useLayoutEffect(() => void (now = read));
      return null;
    });
    const look = () => {
      screen.show({ wire: t.view(null) });
      return now();
    };
    const go = toLift(t);
    const [a, b, c, d] = ids(t);
    go.lift(a, 4);
    go.lift(b, 4.1);
    t.leave(c);
    look();
    t.now += 200;
    expect(look()).toBeCloseTo(4.7);
    t.table = pauseTable(t.table, t.now);
    look();
    t.now += 5000;
    // Nothing moves in a pause, however slow the news is.
    screen.show({ wire: { ...t.view(null), clock: { ...t.view(null).clock!, deadline: t.view(null).clock!.deadline - 700 } } });
    expect(now()).toBeCloseTo(4.7);
    t.leave(d);
    expect(state(t).phase).toBe("show");
    expect(look()).toBeCloseTo(0);
    t.now += 5000;
    expect(look()).toBeCloseTo(0);
    t.table = resumeTable(t.table, t.now);
    t.now += 300;
    expect(look()).toBeCloseTo(0.3);
  });
});
