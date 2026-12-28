import { createElement } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { seededRng, shuffle, type Rng } from "@/game/rng";
import { useClock, useNow } from "@/games/next-hat/clock";
import {
  ANSWER,
  BOARD,
  claim,
  answer,
  COASTERS,
  deckOf,
  HIT,
  HIT_LEAD,
  HUSH,
  inHand,
  LAST,
  LAST_BEFORE,
  LULL,
  onRow,
  openBar,
  pileOf,
  priceOf,
  put,
  risesOf,
  roomFor,
  shareOf,
  shownScores,
  SPIN,
  standing,
  startOf,
  sweep,
  tabTimes,
  waitOf,
  guessWait,
  type Bar,
  type Busy,
  type Row,
} from "@/games/next-hat/engine";
import { canWrite, fitText, widthOf } from "@/games/next-hat/letters";
import meta from "@/games/next-hat/meta";
import rules, { type Move, type RowView, type State, type View } from "@/games/next-hat/rules";
import { COLUMN, facesOf, fanOf, mineOf, numeralWide, planOf, ROWS, slipOf, takersOf, WIDE } from "@/games/next-hat/stage";
import { THINGS, type Thing } from "@/games/next-hat/things";
import { busyWord, handLine, hitLine, lateLine, missLine, newsLine, offerLine, OPENING, rowLine, ruleLine, stakeLine, TAB_LINES, tabOf, troubleLine, waitLine } from "@/games/next-hat/told";
import type { TableView } from "@/hub/contract";
import { ems } from "@/hub/kit/text";
import { TestTable } from "../hub/harness";

const byId = Object.fromEntries(THINGS.map((t) => [t.id, t]));
const look = (id: string): Thing => byId[id];
const state = (t: TestTable) => t.table.state as State;
const view = (t: TestTable, me: string | null = null) => t.view(me).view as View;

/** Bar time right now. */
const barTime = (t: TestTable) => state(t).base + (t.info().clock?.elapsed ?? 0);
/** Lets bar time pass until second `s`, with every phone asleep as far as the hub is concerned: nothing is asked and nothing is sent. */
const until = (t: TestTable, s: number) => (t.now += (s - barTime(t)) * 1000);

/** A table with the board up, at bar time 0. */
function open(people: number, opts: { seed?: number; options?: Record<string, string | number>; busy?: Busy[] } = {}): TestTable {
  const t = new TestTable(meta, rules, { people, seed: opts.seed ?? 3, options: opts.options, pocket: true });
  opts.busy?.forEach((how, i) => t.move(`p${i + 1}`, { type: "busy", how }));
  while (state(t).phase === "look") t.pass();
  return t;
}
const row = (t: TestTable, i: number): RowView => view(t).rows[i];
const lay = (t: TestTable, me: string, i: number, from?: number) => t.move(me, { type: "put", no: row(t, i).no, ...(from === undefined ? {} : { from: row(t, from).no }) } satisfies Move);
const happened = (t: TestTable, me: string, i: number) => t.move(me, { type: "happened", no: row(t, i).no } satisfies Move);
const saw = (t: TestTable, me: string, i: number, yes = true) => t.move(me, { type: "answer", no: row(t, i).no, saw: yes } satisfies Move);
/** What the phone is told when it is turned away. */
const refused = (run: () => unknown): string => {
  try {
    run();
  } catch (e) {
    return String((e as Error).message).replace(/^p\d+ was turned away: (.*) \(\{.*$/, "$1");
  }
  return "";
};

describe("the board", () => {
  it("has three things about us and two about the room, one of them rare, and never two of the same sort", () => {
    for (const where of ["bar", "restaurant", "home"]) {
      for (let seed = 1; seed <= 40; seed++) {
        const v = view(open(2 + (seed % 7), { seed, options: { where } }));
        expect(v.rows.map((r) => r.kind)).toEqual(BOARD.map((b) => b.kind));
        const likes = v.rows.map((r) => look(r.id).like).filter(Boolean);
        expect(new Set(likes).size, JSON.stringify(v.rows.map((r) => r.id))).toBe(likes.length);
        for (const r of v.rows) expect(look(r.id).where, r.id).toContain(where[0]);
      }
    }
  });

  it("always starts with the hat, or at home with the word for it", () => {
    for (let seed = 1; seed <= 20; seed++) {
      expect(view(open(3, { seed })).rows.map((r) => r.id)).toContain("hat");
      expect(view(open(3, { seed, options: { where: "home" } })).rows.map((r) => r.id)).toContain("the-word-hat");
    }
  });

  it("is dearer where it is quiet: there the next hat really pays nine", () => {
    const hat = (busy: Busy) => view(open(2, { busy: [busy, busy] })).rows.find((r) => r.id === "hat")!.start;
    expect(hat(0)).toBe(9);
    expect(hat(0)).toBeGreaterThan(hat(1));
    expect(hat(1)).toBeGreaterThan(hat(2));
  });

  it("asks everybody how busy it is, takes the middle, and doesn't show who said what", () => {
    const t = new TestTable(meta, rules, { people: 3, pocket: true });
    t.move("p1", { type: "busy", how: 0 });
    t.move("p2", { type: "busy", how: 2 });
    expect(view(t, "p1")).toMatchObject({ vote: 0, in: ["p1", "p2"], busy: null });
    expect(JSON.stringify([view(t, "p3"), view(t)])).not.toContain("vote");
    t.move("p3", { type: "busy", how: 1 });
    // Everybody has answered, so it starts almost at once.
    const before = t.now;
    t.pass();
    expect(t.now - before).toBeLessThan(1500);
    expect(view(t).busy).toBe(1);
    expect(refused(() => t.move("p1", { type: "busy", how: 0 }))).toBe("The board is up already.");
  });

  it("goes by normal if nobody says anything", () => {
    expect(view(open(4)).busy).toBe(1);
  });
});

describe("prices", () => {
  it("go up by one a minute for as long as it doesn't happen", () => {
    const t = open(2);
    const first = row(t, 0);
    const price = (s: number) => priceOf(first, s, view(t).last);
    expect([0, 59, 60, 119, 120, 600].map(price)).toEqual([0, 0, 1, 1, 2, 10].map((n) => first.start + n));
    expect(risesOf({ at: 30 }, 215)).toEqual([90, 150, 210]);
  });

  it("start between 1 for something that happens all the time and 9 for something rare", () => {
    const starts = [3, 5, 7, 10, 12, 15, 30].map(startOf);
    expect(starts).toEqual([...starts].sort((a, b) => a - b));
    expect([startOf(1), startOf(40)]).toEqual([1, 9]);
    for (let s = 1; s < 9; s++) expect(startOf(guessWait(s))).toBe(s);
  });

  it("double during the last call", () => {
    const t = open(2);
    const { last, rows } = view(t);
    expect(last).toBe(15 * 60 - LAST_BEFORE);
    expect(priceOf(rows[0], last, last)).toBe(2 * priceOf(rows[0], last - 1, last) + 2 * (last % 60 === 0 ? 1 : 0));
    expect(priceOf({ start: 3, at: last + 5 }, last + 5, last)).toBe(6);
  });
});

describe("coasters", () => {
  it("are two each, and count after thirty seconds", () => {
    const t = open(2);
    expect(inHand(state(t).bar!, "p1")).toBe(COASTERS);
    lay(t, "p1", 0);
    lay(t, "p1", 1);
    expect(inHand(state(t).bar!, "p1")).toBe(0);
    until(t, SPIN - 1);
    happened(t, "p2", 0);
    saw(t, "p1", 0);
    // Too early: the coaster was still spinning, so it is nobody's.
    expect(view(t).hits[0]).toMatchObject({ on: [], each: 1, by: "p2" });
    until(t, SPIN);
    happened(t, "p2", 1);
    saw(t, "p1", 1);
    expect(view(t).hits[1]).toMatchObject({ on: ["p1"], by: "p2", witness: "p1" });
  });

  it("can be moved, which costs another thirty seconds", () => {
    const t = open(2);
    lay(t, "p1", 0);
    lay(t, "p1", 1);
    until(t, 100);
    lay(t, "p1", 2, 1);
    expect(state(t).bar!.coasters).toEqual([
      { by: "p1", no: row(t, 0).no, at: expect.closeTo(0) },
      { by: "p1", no: row(t, 2).no, at: expect.closeTo(100) },
    ]);
    // Without saying which, the one that has been out for longest goes.
    lay(t, "p1", 3);
    expect(state(t).bar!.coasters.map((c) => c.no)).toEqual([row(t, 2).no, row(t, 3).no]);
  });

  it("fit on a thing for everybody but one, so with two it is one of them", () => {
    expect([2, 3, 4, 8].map(roomFor)).toEqual([1, 2, 3, 7]);
    const t = open(2);
    lay(t, "p1", 0);
    expect(refused(() => lay(t, "p2", 0))).toBe("Ana has that one. Only one of you fits.");
    const u = open(3);
    lay(u, "p1", 0);
    lay(u, "p2", 0);
    expect(refused(() => lay(u, "p3", 0))).toBe("Everybody else is on it. Somebody has to stay off.");
    expect(refused(() => lay(u, "p2", 0))).toBe("Your coaster is already there.");
  });

  it("can be laid on something new, but not on something that is gone or just being argued about", () => {
    const t = open(3);
    const old = row(t, 0).no;
    happened(t, "p1", 0);
    expect(refused(() => lay(t, "p2", 0))).toBe("Somebody says that just happened. Answer that first.");
    saw(t, "p2", 0);
    expect(refused(() => t.move("p3", { type: "put", no: old }))).toBe("Too late, that one is off the board.");
    lay(t, "p3", 0);
    expect(refused(() => happened(t, "p2", 0))).toBe("That one isn't even written yet.");
  });
});

describe("it happened", () => {
  it("counts once somebody else has seen it too", () => {
    const t = open(3);
    lay(t, "p1", 1);
    until(t, 200);
    const price = priceOf(row(t, 1), 200, view(t).last);
    happened(t, "p1", 1);
    expect(view(t).hits).toHaveLength(0);
    expect(row(t, 1).claim).toMatchObject({ by: "p1", price, on: ["p1"], until: expect.closeTo(200 + ANSWER) });
    expect(refused(() => happened(t, "p1", 1))).toBe("Somebody else has to say so too.");
    expect(refused(() => saw(t, "p1", 1))).toBe("Somebody else has to say so too.");
    saw(t, "p3", 1);
    expect(view(t).scores).toEqual({ p1: price, p2: 0, p3: 0 });
  });

  it("takes a second person who taps the same thing as the second pair of eyes", () => {
    const t = open(4);
    happened(t, "p1", 1);
    happened(t, "p4", 1);
    expect(view(t).hits[0]).toMatchObject({ by: "p1", witness: "p4" });
  });

  it("is shared by everybody on it, rounded up", () => {
    expect([shareOf(9, 1), shareOf(9, 2), shareOf(12, 5), shareOf(1, 3)]).toEqual([9, 5, 3, 1]);
    const t = open(4);
    for (const id of ["p3", "p1", "p2"]) lay(t, id, 4);
    until(t, 90);
    const { price, each } = (happened(t, "p4", 4), saw(t, "p1", 4), view(t).hits[0]);
    expect(each).toBe(Math.ceil(price / 3));
    // In the order they sit.
    expect(view(t).hits[0].on).toEqual(["p1", "p2", "p3"]);
    expect(view(t).scores).toEqual({ p1: each, p2: each, p3: each, p4: 0 });
  });

  it("pays 1 to whoever noticed, if nobody was on it", () => {
    const t = open(3);
    happened(t, "p2", 0);
    saw(t, "p3", 0);
    expect(view(t).scores).toEqual({ p1: 0, p2: 1, p3: 0 });
  });

  it("pays what it was worth when it was said, and to whoever was on it then", () => {
    const t = open(3);
    lay(t, "p1", 1);
    until(t, 59);
    const worth = row(t, 1).start;
    happened(t, "p2", 1);
    // Ana walks off to something else before anybody has answered, and the minute is full.
    lay(t, "p1", 2, 1);
    until(t, 70);
    saw(t, "p3", 1);
    expect(view(t).hits[0]).toMatchObject({ on: ["p1"], price: worth });
    expect(onRow(state(t).bar!, row(t, 2).no, ["p1"])).toEqual(["p1"]);
  });

  it("takes the thing off the board and gives the coasters back", () => {
    const t = open(2);
    lay(t, "p1", 1);
    until(t, 40);
    const old = row(t, 1);
    happened(t, "p1", 1);
    saw(t, "p2", 1);
    const now = row(t, 1);
    expect(now.no).toBeGreaterThan(old.no);
    expect(now.id).not.toBe(old.id);
    expect(now.kind).toBe(old.kind);
    expect(now.on).toEqual([]);
    // It is written during the show, which all phones start together.
    const { show } = view(t).hits[0];
    expect(show).toBeCloseTo(40 + HIT_LEAD);
    expect(now.at).toBeCloseTo(show + HIT.chalk);
    expect(inHand(state(t).bar!, "p1")).toBe(2);
  });

  it("shows one after the other when two things happen at once", () => {
    const t = open(4);
    happened(t, "p1", 0);
    happened(t, "p2", 1);
    expect(refused(() => happened(t, "p1", 2))).toBe("One thing at a time. Your last one isn't settled yet.");
    saw(t, "p3", 1);
    saw(t, "p3", 0);
    const [a, b] = view(t).hits;
    expect([a.row, b.row]).toEqual([1, 0]);
    expect(b.show).toBeCloseTo(a.show + HIT.end);
  });
});

describe("taps that cross each other on their way", () => {
  it("turns nobody away who says yes a moment after somebody else has", () => {
    const t = open(8);
    lay(t, "p1", 1);
    until(t, 100);
    const { no } = row(t, 1);
    happened(t, "p1", 1);
    // A hat, and the whole row taps at once: some on the card, some on the board.
    t.move("p2", { type: "answer", no, saw: true });
    const { scores } = view(t);
    for (const id of ["p3", "p4"]) t.move(id, { type: "answer", no, saw: true });
    t.move("p5", { type: "answer", no, saw: false });
    for (const id of ["p6", "p1"]) t.move(id, { type: "happened", no });
    expect(view(t).scores).toEqual(scores);
    expect(view(t).hits).toHaveLength(1);
    expect(state(t).bar!.nopes).toEqual({});
  });

  it("tells whoever answers too late what to do, and doesn't say that the thing is gone when it isn't", () => {
    const t = open(2);
    const { no } = row(t, 0);
    happened(t, "p1", 0);
    until(t, ANSWER + 1);
    t.move("p2", { type: "answer", no, saw: false });
    expect(refused(() => t.move("p2", { type: "answer", no, saw: true }))).toBe("Nobody is asking any more. If it happened, tap it.");
    // "Never mind", when it has already come to nothing.
    t.move("p1", { type: "back", no });
    expect(row(t, 0).no).toBe(no);
  });

  it("never says that nobody was on it when somebody's coaster is still spinning there", () => {
    const t = open(3);
    lay(t, "p1", 1);
    until(t, SPIN - 5);
    happened(t, "p2", 1);
    const name = (id: string) => t.info().seats.find((s) => s.id === id)!.name;
    expect(stakeLine(row(t, 1).claim!, name)).toBe("Ana's coaster was still spinning. Bo gets 1 for noticing.");
    saw(t, "p3", 1);
    expect(hitLine(view(t).hits[0], name)).toBe("Ana's coaster was still spinning. Bo gets 1 for noticing.");
  });

  it("doesn't show the points before the show has", () => {
    const t = open(2);
    lay(t, "p1", 1);
    until(t, 40);
    happened(t, "p1", 1);
    saw(t, "p2", 1);
    // The hub would put them at the top of the phone at once, three seconds before the pieces land.
    expect(t.view("p1").seats.map((s) => s.score)).toEqual([null, null]);
  });
});

describe("a thing that nobody wants", () => {
  it("stays on the board and goes on getting dearer, or the longest wait would never pay", () => {
    const t = open(2);
    const { no, start } = row(t, 4);
    until(t, 700);
    lay(t, "p1", 4);
    expect(row(t, 4)).toMatchObject({ no, start });
    expect(priceOf(row(t, 4), 700, view(t).last)).toBe(start + 11);
  });
});

describe("it didn't happen", () => {
  it("when the only other person says nope", () => {
    const t = open(2);
    happened(t, "p1", 0);
    expect(rules.waiting(state(t))).toEqual(["p2"]);
    saw(t, "p2", 0, false);
    expect(view(t)).toMatchObject({ hits: [], miss: { why: "nope", by: "p1", nope: ["p2"] } });
    expect(rules.waiting(state(t))).toEqual([]);
    // No nagging, and the board knows until when.
    expect(row(t, 0).hush).toEqual({ p1: expect.closeTo(HUSH) });
    expect(refused(() => happened(t, "p1", 0))).toBe("They just said nope. Give it half a minute.");
    until(t, HUSH + 1);
    expect(row(t, 0).hush).toEqual({});
    happened(t, "p1", 0);
  });

  it("only when all the others say so, and one pair of eyes beats them", () => {
    const t = open(4);
    happened(t, "p1", 0);
    saw(t, "p2", 0, false);
    saw(t, "p3", 0, false);
    expect(row(t, 0).claim).toMatchObject({ nope: ["p2", "p3"] });
    // Even somebody who has just said nope can come round.
    saw(t, "p2", 0);
    expect(view(t).hits).toHaveLength(1);
    happened(t, "p1", 1);
    for (const id of ["p2", "p3", "p4"]) saw(t, id, 1, false);
    expect(view(t).miss).toMatchObject({ why: "nope", nope: ["p2", "p3", "p4"] });
  });

  it("doesn't wait for the nope of a phone that is asleep", () => {
    const t = open(3);
    t.asleep.add("p3");
    until(t, 60);
    happened(t, "p1", 0);
    saw(t, "p2", 0, false);
    expect(row(t, 0).claim).toBeNull();
  });

  it("when nobody has answered after forty seconds, without anybody having to tap", () => {
    const t = open(2);
    until(t, 100);
    happened(t, "p1", 0);
    until(t, 100 + ANSWER - 1);
    expect(row(t, 0).claim).not.toBeNull();
    until(t, 100 + ANSWER);
    expect(row(t, 0).claim).toBeNull();
    expect(view(t).miss).toMatchObject({ why: "ignored", at: expect.closeTo(100 + ANSWER) });
    // The friend was in the restroom. Now they are back, and it can be said again at once.
    happened(t, "p1", 0);
    saw(t, "p2", 0);
    expect(view(t).hits).toHaveLength(1);
  });

  it("when whoever said it takes it back", () => {
    const t = open(2);
    happened(t, "p1", 0);
    // Nobody can do that for somebody else.
    t.move("p2", { type: "back", no: row(t, 0).no });
    expect(row(t, 0).claim).not.toBeNull();
    t.move("p1", { type: "back", no: row(t, 0).no });
    expect(view(t).miss).toMatchObject({ why: "back" });
    happened(t, "p1", 0);
  });
});

describe("the time in between", () => {
  it("comes to the same board whether a phone looks every second or once in ten minutes", () => {
    const [t, u] = [open(3), open(3)];
    for (const x of [t, u]) {
      lay(x, "p1", 0);
      lay(x, "p2", 4);
      happened(x, "p1", 2);
      saw(x, "p2", 2);
      happened(x, "p3", 0);
    }
    for (let s = 1; s <= 620; s++) {
      until(t, s);
      view(t);
      // Somebody taps now and then, so that it is written down as well.
      if (s === 310) {
        until(u, 310);
        lay(t, "p3", 1);
        lay(u, "p3", 1);
      }
    }
    until(u, 620);
    const all = (x: TestTable) => [view(x).rows.map((r) => [r.no, r.id, Math.round(r.at), r.claim, r.on.length]), view(x).miss?.why];
    expect(all(u)).toEqual(all(t));
    expect(view(u).miss?.why).toBe("ignored");
  });

  it("runs on one steady clock: nothing to carry on, nothing stretched, no countdown, and a pause holds everything still", () => {
    const t = open(2);
    expect(t.table.clock).toMatchObject({ steady: true, total: (15 * 60 - LAST_BEFORE + LAST) * 1000 });
    expect(t.table.clock!.reading).toBeUndefined();
    lay(t, "p1", 0);
    until(t, 20);
    happened(t, "p1", 1);
    t.pause(600_000);
    expect(barTime(t)).toBeCloseTo(20);
    expect(row(t, 1).claim).not.toBeNull();
    until(t, 31);
    happened(t, "p2", 0);
    saw(t, "p1", 0);
    expect(view(t).hits[0].on).toEqual(["p1"]);
  });

  it("asks nobody for anything while the board is up, unless one single person can answer", () => {
    const t = open(4);
    expect(rules.waiting(state(t))).toEqual([]);
    happened(t, "p1", 0);
    expect(rules.waiting(state(t))).toEqual([]);
    saw(t, "p2", 0, false);
    saw(t, "p3", 0, false);
    expect(rules.waiting(state(t))).toEqual(["p4"]);
  });

  it("keeps the deck to itself", () => {
    const t = open(4);
    const text = JSON.stringify([t.view(null), t.view("p1")]);
    const { deck } = state(t).bar!;
    for (const id of [...deck.us, ...deck.room].filter((x) => !view(t).rows.some((r) => r.id === x))) expect(text).not.toContain(`"${id}"`);
    expect(JSON.stringify(new TestTable(meta, rules, { people: 2, pocket: true }).view(null))).not.toContain('"hat"');
  });
});

describe("the last call", () => {
  const atLast = (people: number, opts = {}) => {
    const t = open(people, opts);
    lay(t, "p1", 1);
    until(t, 280);
    lay(t, "p2", 3);
    until(t, view(t).last + 10);
    return t;
  };

  it("pays double, and the first thing that pays closes the tab", () => {
    const t = atLast(2);
    const price = 2 * (row(t, 1).start + Math.floor(barTime(t) / 60));
    happened(t, "p2", 1);
    saw(t, "p1", 1);
    expect(view(t).hits[0]).toMatchObject({ last: true, closes: true, on: ["p1"], price });
    expect(view(t)).toMatchObject({ phase: "close", ended: "hit" });
    // The show is played to its end before the tab is printed.
    const left = (t.table.clock!.at - t.now) / 1000;
    expect(left).toBeGreaterThan(HIT_LEAD + HIT.end);
    expect(refused(() => lay(t, "p1", 0))).toBe("Too late. The tab is closed.");
    expect(refused(() => happened(t, "p1", 0))).toBe("Too late. The tab is closed.");
    t.pass();
    expect(view(t).phase).toBe("tab");
    t.pass();
    expect(t.over).toBe(true);
    expect(t.table.results!.headline).toBe(`Ana wins with ${price}`);
  });

  it("goes on after something that nobody was on", () => {
    const t = atLast(3);
    happened(t, "p3", 0);
    saw(t, "p1", 0);
    expect(view(t)).toMatchObject({ phase: "play", scores: { p1: 0, p2: 0, p3: 1 } });
  });

  it("isn't ended by something that was said before it began", () => {
    const t = open(2);
    lay(t, "p1", 1);
    until(t, view(t).last - 5);
    happened(t, "p1", 1);
    until(t, view(t).last + 5);
    saw(t, "p2", 1);
    expect(view(t).hits[0]).toMatchObject({ last: false, closes: false });
    expect(view(t).phase).toBe("play");
  });

  it("is over after five minutes if nothing happens", () => {
    const t = atLast(2);
    while (state(t).phase === "play") t.pass();
    expect(barTime(t)).toBeCloseTo(15 * 60 - LAST_BEFORE + LAST, 0);
    expect(view(t).ended).toBe("time");
  });

  it("still counts a tap that was on its way when the time ran out, and waits for its answer", () => {
    const t = atLast(2);
    const step = t.step;
    while (state(t).phase === "play") t.pass();
    t.now += 900;
    t.move("p1", { type: "happened", no: row(t, 1).no }, { step });
    until(t, view(t).end + 30);
    expect(state(t).phase).toBe("close");
    saw(t, "p2", 1);
    expect(view(t)).toMatchObject({ ended: "hit", hits: [{ on: ["p1"], closes: true }] });
    // But nothing that was only thought of afterwards.
    const u = atLast(2);
    while (state(u).phase === "play") u.pass();
    u.now += 1950;
    expect(state(u).phase).toBe("close");
    u.pass();
    expect(state(u).phase).toBe("tab");
  });

  it("lets a second claim have its answer after the first has closed the tab", () => {
    const t = atLast(4);
    happened(t, "p3", 1);
    happened(t, "p4", 3);
    saw(t, "p1", 1);
    expect(view(t).phase).toBe("close");
    saw(t, "p1", 3);
    expect(view(t).hits.map((h) => h.on)).toEqual([["p1"], ["p2"]]);
    t.pass();
    expect(view(t).phase).toBe("tab");
  });

  it("comes at once when somebody presses Skip, and a second Skip ends it", () => {
    const t = open(2);
    until(t, 125);
    lay(t, "p1", 0);
    const price = priceOf(row(t, 0), 125, view(t).last);
    const step = t.step;
    t.skip();
    expect(view(t)).toMatchObject({ phase: "play", hurried: true });
    expect(t.step).not.toBe(step);
    // Prices double, but nothing gets older than it is, and the coaster goes on spinning.
    expect(priceOf(row(t, 0), barTime(t), view(t).last)).toBe(2 * price);
    until(t, 125 + SPIN + 1);
    happened(t, "p2", 0);
    saw(t, "p1", 0);
    expect(view(t).hits[0]).toMatchObject({ on: ["p1"], closes: true });
    const u = open(2);
    u.skip();
    u.skip();
    expect(state(u).phase).toBe("close");
  });

  it("isn't ended by a Skip that was meant to start it", () => {
    const t = open(2);
    const { last } = view(t);
    until(t, last + 1);
    t.skip();
    expect(view(t)).toMatchObject({ phase: "play", last, hurried: true });
    t.skip();
    expect(view(t).phase).toBe("close");
  });

  it("isn't held up by somebody who leaves while it is ending", () => {
    for (const people of [2, 3]) {
      const t = atLast(people);
      happened(t, "p1", 0);
      happened(t, "p2", 1);
      saw(t, "p1", 1);
      expect(view(t).phase).toBe("close");
      t.leave("p2");
      const left = (t.table.clock!.at - t.now) / 1000;
      expect(left).toBeLessThanOrEqual(ANSWER);
      t.pass();
      expect(view(t).phase).toBe("tab");
      t.arrive("p9");
      t.play();
      expect(t.table.results!.places[0]).toMatchObject({ id: "p1", place: 1 });
    }
  });

  it("lasts as long as the table has said", () => {
    for (const minutes of [10, 15, 25]) expect(view(open(2, { options: { minutes } })).last).toBe(minutes * 60 - LAST_BEFORE);
  });
});

describe("people who come and go", () => {
  it("lose nothing in the restroom: the coasters go on working", () => {
    const t = open(3);
    lay(t, "p3", 1);
    t.asleep.add("p3");
    until(t, 260);
    happened(t, "p1", 1);
    saw(t, "p2", 1);
    expect(view(t).scores.p3).toBeGreaterThan(0);
  });

  it("can put a coaster down although every phone was dark for the whole evening", () => {
    const t = open(2);
    for (const p of t.people) t.asleep.add(p.id);
    // Nobody asks the server for anything, so the last call is over long before anybody hears of it.
    t.now += 40 * 60_000;
    expect(view(t).phase).toBe("play");
    expect(barTime(t)).toBe(view(t).end);
    t.pass();
    expect(view(t).phase).toBe("close");
    t.play();
    expect(t.table.results!.headline).toBe("Nobody scored a thing. Impressive.");
  });

  it("take their coasters along when they leave, and keep their points", () => {
    const t = open(3);
    lay(t, "p1", 0);
    lay(t, "p3", 0);
    until(t, 90);
    happened(t, "p3", 0);
    saw(t, "p1", 0);
    lay(t, "p3", 1);
    t.leave("p3");
    expect(row(t, 1).on).toEqual([]);
    expect(view(t).scores.p3).toBeGreaterThan(0);
    // Two are left, so there is room for one.
    expect(view(t).room).toBe(1);
  });

  it("don't keep a claim open by leaving", () => {
    const t = open(3);
    happened(t, "p1", 0);
    saw(t, "p2", 0, false);
    t.leave("p3");
    expect(row(t, 0).claim).toBeNull();
  });

  it("leave one behind, who gets the tab at once", () => {
    const t = open(2);
    lay(t, "p1", 0);
    until(t, 60);
    happened(t, "p1", 0);
    t.leave("p2");
    expect(view(t)).toMatchObject({ phase: "close", ended: "alone" });
    expect(t.play().table.results!.places).toHaveLength(2);
  });

  it("are level with whoever has least when they join, but only once they do something", () => {
    const t = open(2);
    for (const [who, i] of [["p1", 0], ["p2", 1]] as const) lay(t, who, i);
    until(t, 130);
    for (const i of [0, 1]) {
      happened(t, "p1", i);
      saw(t, "p2", i);
    }
    const least = Math.min(...Object.values(view(t).scores));
    expect(least).toBeGreaterThan(0);
    t.arrive("p9", "Zoe");
    expect(view(t)).toMatchObject({ late: ["p9"], scores: { p9: 0 }, room: 2 });
    lay(t, "p9", 2);
    expect(view(t)).toMatchObject({ late: [], scores: { p9: least } });
    lay(t, "p9", 3);
    expect(view(t).scores.p9).toBe(least);
  });
});

describe("the tab", () => {
  const hit = (n: number, over: Partial<Parameters<typeof tabOf>[0]["hits"][number]> = {}) => ({ n, no: n, id: "hat", tag: "hat", row: 1, price: n, on: ["p1"], early: [], each: n, by: "p1", witness: "p2", at: n * 60, age: 120, last: false, closes: false, show: 0, ...over });
  const name = (id: string) => ({ p1: "Ana", p2: "Bo" })[id] ?? id;

  it("lists what happened in order, and leaves out the cheapest if there is no room", () => {
    const hits = Array.from({ length: 10 }, (_, i) => hit(i + 1, i === 9 ? { closes: true, price: 1, last: true } : {}));
    const tab = tabOf({ hits, rows: [], nopes: {}, t: 800, last: 720, name });
    expect(tab.lines.map((l) => l.n)).toEqual([4, 5, 6, 7, 8, 9, 10]);
    expect(tab.lines).toHaveLength(TAB_LINES);
    expect(tab.more).toBe(3);
    expect(tab.lines[0]).toMatchObject({ what: "Hat", minute: 5, who: ["p1"], each: 4, noticed: false });
  });

  it("adds what took longest, what never came, and who said nope all evening", () => {
    const rows = [{ no: 7, id: "dog", tag: "dog", start: 9, at: 0 }];
    expect(tabOf({ hits: [hit(1, { age: 660 })], rows, nopes: { p1: 1, p2: 4 }, t: 700, last: 720, name }).notes).toEqual(["Longest wait: the hat, eleven minutes.", "Still waiting: the dog. It was at 20.", "Bo said nope four times. Noted."]);
    // Nothing is made up: no wait worth mentioning, nothing that has been up for long, and a tie for the nopes.
    expect(tabOf({ hits: [hit(1)], rows: [{ ...rows[0], at: 650 }], nopes: { p1: 2, p2: 2 }, t: 700, last: 720, name }).notes).toEqual([]);
    expect(tabOf({ hits: [hit(1, { on: [], each: 1, by: "p2" })], rows: [], nopes: {}, t: 700, last: 720, name }).lines[0]).toMatchObject({ who: ["p2"], price: 1, noticed: true });
  });

  it("is printed in the time that the clock gives it, and leaves time to read", () => {
    for (let n = 0; n <= TAB_LINES; n++)
      for (let notes = 0; notes <= 3; notes++) {
        const x = tabTimes(n, notes);
        const all = [...x.lines, ...x.notes, x.totals, x.end];
        expect(all).toEqual([...all].sort((a, b) => a - b));
        // Long enough for the hub to call it a picture to read, and short enough for the last bus.
        expect(x.end).toBeGreaterThanOrEqual(8);
        expect(x.end).toBeLessThan(16);
      }
  });
});

describe("what the phones say", () => {
  const name = (id: string) => ({ a: "Ana", b: "Bo", c: "Cy", d: "Dee" })[id] ?? id;
  const rows = [
    { no: 1, id: "hat", tag: "hat", start: 3, at: 0 },
    { no: 2, id: "yawn", tag: "yawn", start: 2, at: 0 },
  ];

  it("is quiet as long as there is nothing to say, and speaks up after four minutes of nothing", () => {
    const at = (t: number, hits: { at: number }[] = []) => newsLine({ t, last: 720, ended: null, rows, hits: hits.map((h) => ({ ...h, show: h.at + 5 })) });
    expect([at(0), at(OPENING - 1)]).toEqual(["The longer it takes, the more it pays.", "The longer it takes, the more it pays."]);
    expect(at(20, [{ at: 5 }])).toBeNull();
    expect([at(OPENING), at(LULL - 1)]).toEqual([null, null]);
    expect(at(LULL)).toBe("Nothing for four minutes. The hat is at 7.");
    expect(at(330, [{ at: 200 }])).toBeNull();
    expect(at(500, [{ at: 200 }])).toBe("Nothing for five minutes. The hat is at 11.");
    expect(at(660)).toBe("Last call in a minute. Pick your spots.");
    expect(at(720)).toBe("The next one that pays ends it.");
    // The one that ends it is a surprise until it has been seen.
    const end = (t: number) => newsLine({ t, last: 720, ended: "hit", rows, hits: [{ at: 790, show: 795 }] });
    expect([end(796), end(795 + HIT.wipe)]).toEqual(["The next one that pays ends it.", "That closes the tab."]);
    for (const ended of ["hit", "time", "alone"] as const) expect(newsLine({ t: 800, last: 720, ended, rows, hits: [] })).toMatch(/tab/);
  });

  it("is true with nobody, one, two, some and many", () => {
    const h = (on: string[], each = 5, early: string[] = []) => hitLine({ on, each, by: "d", early }, name);
    expect(h([])).toBe("Nobody was on it. Dee gets 1 for noticing.");
    expect(h(["a"], 9)).toBe("Ana gets all 9.");
    expect([h(["a"], 1), h(["a"], 3)]).toEqual(["Ana gets 1. It adds up.", "Ana gets 3."]);
    expect(h(["a", "b"])).toBe("Ana and Bo get 5 each.");
    expect(h(["a", "b", "c", "d"])).toBe("Four people get 5 each.");
    // Whoever sees their own coaster on it is told why it brought nothing.
    expect([h(["b"], 9, ["a"]), h([], 1, ["a", "b"]), h([], 1, ["a", "b", "c"])]).toEqual(["Bo gets all 9. Ana's coaster was still spinning.", "Ana's and Bo's coasters were still spinning. Dee gets 1 for noticing.", "Three coasters were still spinning. Dee gets 1 for noticing."]);
    const s = (on: string[]) => stakeLine({ on, price: 9, by: "d", early: [] }, name);
    expect([s([]), s(["a"]), s(["a", "b"]), s(["a", "b", "c"])]).toEqual(["Nobody was on it. Dee gets 1 for noticing.", "9 for Ana.", "5 each for Ana and Bo.", "3 each for three people."]);
    const m = (why: "nope" | "ignored" | "back", nope: string[]) => missLine({ why, by: "a", nope }, name);
    expect([m("nope", ["b"]), m("nope", ["b", "c"]), m("nope", ["b", "c", "d"]), m("ignored", []), m("back", [])]).toEqual(["Bo says nope.", "Bo and Cy say nope.", "Three people say nope.", "Nobody else saw it, so it didn't happen.", "Ana takes it back."]);
    const w = (age: number, on = ["a"]) => waitLine({ age, on });
    expect([w(20), w(100), w(660), w(20, [])]).toEqual(["That didn't take long.", null, "That took eleven minutes.", null]);
    expect([lateLine(0), lateLine(7)]).toEqual([null, "Put a coaster down and you start with 7, like whoever has least."]);
    expect(busyWord("home", 0)).toBe("Just us");
  });

  it("tells whoever is about to say yep the one rule there is, the same for everything on the board", () => {
    const r = (on: string[], id: string, people = 4) => ruleLine({ on, by: "d" }, look(id), people, name);
    expect(r(["a"], "yawn", 2)).toBe("Doesn't count if Ana did it.");
    expect(r(["a", "b"], "yawn")).toBe("Doesn't count if Ana or Bo did it. No favors.");
    expect(r(["a", "b", "c"], "yawn")).toBe("Doesn't count if one of them did it. No favors.");
    expect(r([], "yawn")).toBe("Doesn't count if Dee did it. No favors.");
    // Nobody at the table could do anybody a favor here.
    expect(r(["a"], "siren")).toBe("Doesn't count if Ana did it.");
    // What takes two or more can't be staged by those who are on it.
    expect([r(["a"], "same-word"), r([], "silence")]).toEqual(["Doesn't count if it was on purpose.", "Doesn't count if it was on purpose."]);
  });

  it("reads out a row with whose coasters lie on it", () => {
    expect(rowLine("One of us yawns", 4, [], [])).toBe("One of us yawns. Pays 4.");
    expect(rowLine("One of us yawns", 4, ["you", "Maya"], ["Ethan"])).toBe("One of us yawns. Pays 4. On it: you and Maya. Still spinning: Ethan.");
  });

  it("tells everybody what their hands are for", () => {
    const all = [handLine(2, 0, false), handLine(1, 0, false), handLine(1, 1, true), handLine(0, 2, true), handLine(0, 1, true), handLine(0, 0, true), handLine(0, 0, false)];
    expect(new Set(all).size).toBe(6);
    for (const line of all) expect(ems(line)).toBeLessThan(31);
  });

  it("says what a thing would bring before a coaster goes there, shared as it would be", () => {
    expect([offerLine(9, []), offerLine(9, ["Bo"]), offerLine(9, ["Bo", "Cy", "Dee"])]).toEqual(["Pays 9 right now.", "Pays 9. With Bo on it too, 5 each.", "Pays 9. Shared by four, 3 each."]);
  });

  it("explains every refusal in one short sentence or two", () => {
    for (const why of ["gone", "over", "new", "claimed", "full", "there", "busy", "hushed", "own"] as const) expect(troubleLine(why, ["Ana"]).length).toBeLessThan(62);
  });
});

describe("the things", () => {
  const texts = THINGS.map((t) => t.text);

  it("make a sentence: The hat is at 7, and never The lights is at 7", () => {
    for (const t of THINGS) expect(t.tag.replace(/ of .*/, ""), t.id).not.toMatch(/[^s]s$|^somebody/);
  });

  it("in the room are other people's doing, where one of us could do it with one hand", () => {
    const anybody = THINGS.filter((t) => t.kind === "room" && /^(A chair|A glass|A stool|Ice|Somebody (holds|carries|puts))/.test(t.text));
    expect(anybody.length).toBeGreaterThan(3);
    for (const t of anybody) expect(t.text, t.id).toMatch(/isn’t ours$|behind the bar/);
    // At home we own the speaker and the fridge.
    for (const id of ["pop", "song-we-know"]) expect(look(id).where, id).not.toContain("h");
  });

  it("that take all of us come sooner to two people than to eight", () => {
    for (const id of ["all-laugh", "silence"]) expect(waitOf(look(id), 1, 2), id).toBeLessThan(waitOf(look(id), 1, 8));
  });

  it("are at least ninety, all different, and short enough for two lines on a small phone", () => {
    expect(THINGS.length).toBeGreaterThanOrEqual(90);
    for (const key of ["id", "text", "tag"] as const) expect(new Set(THINGS.map((t) => t[key].toLowerCase())).size, key).toBe(THINGS.length);
    for (const t of THINGS) {
      expect(t.text.length, t.text).toBeLessThanOrEqual(48);
      expect(t.tag.length, t.tag).toBeLessThanOrEqual(18);
      expect(t.text, t.text).toMatch(/^[A-Z].*[^.!]$/);
      expect(t.tag, t.tag).not.toMatch(/^(a|an|the) /);
      expect(`${t.text}${t.tag}`, t.text).not.toMatch(/[—"']|\bTV\b/);
      expect(t.where, t.id).toMatch(/^b?r?h?$/);
    }
    expect(texts.filter((x) => /drunk|shot|ugly|fat|bald|ex-/i.test(x))).toEqual([]);
  });

  it("about us can't be done alone by whoever is on them, and the others are out of our hands", () => {
    for (const t of THINGS) {
      if (t.kind === "us") expect(t.text, t.id).toMatch(/\b(us|our)\b/);
      if (t.joint) expect(t.text, t.id).toMatch(/^(Two|All|None) of us/);
      if (t.kind === "room") expect(t.text, t.id).not.toMatch(/^(One|Two|All|None) of us/);
    }
  });

  it("fill the longest evening anywhere without coming round again", () => {
    for (const where of ["b", "r", "h"])
      for (const busy of [0, 1, 2] as Busy[])
        for (const people of [2, 4, 8]) {
          const deck = deckOf(pileOf(THINGS, where, {}, seededRng(1)), busy, people, look);
          const at = `${where} ${busy} ${people}`;
          expect(deck.us.length, at).toBeGreaterThan(40);
          expect(deck.room.length, at).toBeGreaterThan(14);
        }
  });

  it("come up first if this room hasn't had them for longest", () => {
    const seen = Object.fromEntries(THINGS.slice(0, 100).map((t, i) => [t.id, 1000 - i]));
    const pile = pileOf(THINGS, "b", seen, seededRng(2));
    const at = pile.map((id) => seen[id] ?? 0);
    expect(at).toEqual([...at].sort((a, b) => a - b));
  });
});

describe("what is on the screen while a show is on", () => {
  it("is the old thing until it has been wiped off, and the old score until the pieces have landed", () => {
    const t = open(2);
    lay(t, "p1", 1);
    until(t, 40);
    const old = row(t, 1);
    happened(t, "p1", 1);
    saw(t, "p2", 1);
    const { rows, hits, scores } = view(t);
    const { show, each } = hits[0];
    expect(standing(1, rows, hits, show + HIT.wipe - 0.1)).toMatchObject({ id: old.id, text: old.text, on: ["p1"] });
    expect(standing(1, rows, hits, show + HIT.wipe)).toBe(rows[1]);
    expect(standing(0, rows, hits, show)).toBe(rows[0]);
    expect(shownScores(scores, hits, show + HIT.land - 0.1)).toEqual({ p1: 0, p2: 0 });
    expect(shownScores(scores, hits, show + HIT.land)).toEqual({ p1: each, p2: 0 });
  });
});

describe("an evening with people who do as they please", () => {
  it("always adds up, for two to eight, with leaving, arriving, sleeping, pausing and skipping", () => {
    for (let seed = 1; seed <= 28; seed++) {
      const rng = seededRng(seed);
      const int = (n: number) => Math.floor(rng() * n);
      const t = new TestTable(meta, rules, { people: 2 + (seed % 7), seed, pocket: true, options: { where: ["bar", "restaurant", "home"][seed % 3], minutes: [10, 15, 25][int(3)] } });
      let came = 0;
      for (let i = 0; !t.over; i++) {
        const at = `seed ${seed}, ${i}, ${state(t).phase}`;
        expect(i, at).toBeLessThan(5000);
        const present = t.people.filter((p) => !p.gone).map((p) => p.id);
        const x = rng();
        if (x < 0.001 && present.length > 2) t.leave(present[int(present.length)]);
        else if (x < 0.004 && t.table.seats.length < 8 && came < 2) t.arrive(`p${50 + came++}`);
        else if (x < 0.005) t.skip();
        else if (x < 0.007) t.pause(int(200_000));
        else if (x < 0.03) {
          if (!t.asleep.delete("p1")) t.asleep.add("p1");
        }
        else if (x < 0.8) {
          const me = present[int(present.length)];
          const move = rules.bot(view(t, me), me, rng, t.info());
          if (move) t.move(me, move, { quiet: rng() < 0.5 && state(t).phase === "close" });
          // A tap that makes no sense changes nothing and breaks nothing.
          t.move(me, { type: ["put", "happened", "back"][int(3)], no: 1 + int(30) } as Move, { quiet: true });
        }
        t.now += 200 + int(9000);
        if (t.table.clock && t.now >= t.table.clock.at) t.pass();
        const s = state(t);
        if (!s.bar) continue;
        const v = view(t);
        const total = v.hits.reduce((sum, h) => sum + h.each * Math.max(1, h.on.length), 0);
        if (!came) expect(Object.values(v.scores).reduce((a, b) => a + b, 0), at).toBe(total);
        for (const id of v.rows.flatMap((r) => r.on.map((c) => c.by))) expect(v.rows.flatMap((r) => r.on).filter((c) => c.by === id).length, at).toBeLessThanOrEqual(COASTERS);
        for (const r of v.rows) {
          expect(new Set(r.on.map((c) => c.by)).size, at).toBe(r.on.length);
          expect(r.on.some((c) => s.gone.includes(c.by)), at).toBe(false);
          if (r.claim) expect(r.claim.until, at).toBeGreaterThan(barTime(t));
        }
        expect(v.rows, at).toHaveLength(BOARD.length);
        expect(rules.waiting(state(t)).length > 1 && s.phase !== "look", at).toBe(false);
      }
      expect(t.table.results!.places.map((p) => p.id).sort()).toEqual(t.table.seats.map((p) => p.id).sort());
    }
  });
});

/* ------------------------------------------------------------------ */
/* Balance                                                             */
/* ------------------------------------------------------------------ */

type Habit = "thinks" | "fattest" | "cheapest" | "stays";

/**
 * One evening in a real bar, roughly: things take longer or shorter here than
 * the list says and one in sixteen never happens, whoever is on something about
 * us can't do it, what nobody is on is often missed, and phones are looked at
 * about once a minute.
 */
function evening(habits: Habit[], rng: Rng): { won: number[]; paid: number; fat: boolean; led: number[]; closed: boolean } {
  const ids = habits.map((_, i) => `p${i}`);
  const n = ids.length;
  const bar: Bar = openBar({ pile: pileOf(THINGS, "b", {}, rng), people: ids, busy: 1, seconds: 900, first: "hat", look, scores: Object.fromEntries(ids.map((id) => [id, 0])) });
  const here: Record<string, number> = {};
  const real = (id: string) => (here[id] ??= rng() < 0.06 ? 1e9 : waitOf(look(id), 1, n) * Math.exp((rng() + rng() + rng() - 1.5) * 1.2));
  const next = ids.map(() => 3 + rng() * 15);
  const first = () => ids.flatMap((id, i) => (bar.scores[id] === Math.max(...Object.values(bar.scores)) ? [i] : []));
  let led: number[] = [];
  for (let t = 0; t < bar.end; t += 6) {
    sweep(bar, t);
    if (!led.length && t >= bar.last) led = first();
    for (const i of shuffle([...ids.keys()], rng)) {
      if (t < next[i]) continue;
      const mine = bar.rows.filter((r) => onRow(bar, r.no, [ids[i]]).length);
      const free = bar.rows.filter((r) => !mine.includes(r) && onRow(bar, r.no, ids).length < roomFor(n));
      const hand = inHand(bar, ids[i]) > 0;
      const worth = (r: Row): number => {
        const others = onRow(bar, r.no, ids).filter((x) => x !== ids[i]).length;
        if (habits[i] === "fattest") return priceOf(r, t, bar.last);
        if (habits[i] === "cheapest") return 10 - r.start;
        if (habits[i] === "stays") return hand ? rng() : 1;
        const left = Math.max(0.5, (bar.last + 90 - t) / 60);
        const wait = guessWait(r.start) + Math.max(0, t - r.at) / 180;
        const pays = priceOf(r, t, bar.last) / (others + 1);
        return t >= bar.last - 45 ? (1 + pays / 60) / wait : (pays * (1 - Math.exp(-left / wait))) / Math.min(left, wait);
      };
      const best = free.length ? free.reduce((a, r) => (worth(r) > worth(a) ? r : a)) : null;
      const worst = mine.length ? mine.reduce((a, r) => (worth(r) < worth(a) ? r : a)) : null;
      if (best && (hand || worth(best) > 1.4 * worth(worst!))) put(bar, ids[i], best.no, hand ? undefined : worst!.no, ids, t);
      next[i] = t + (inHand(bar, ids[i]) ? 8 : 40) + rng() * 40;
    }
    for (const r of bar.rows) {
      const on = onRow(bar, r.no, ids);
      const doers = look(r.id).kind === "us" && !look(r.id).joint && on.length ? (n - on.length) / (n - 1) : 1;
      if (t < r.at || rng() > (doers * 0.1) / real(r.id) || rng() > (on.length ? 0.92 : 0.6)) continue;
      if (claim(bar, ids[0], r.no, ids, t)) continue;
      answer(bar, ids[1], r.no, true, ids, t, look);
      if (bar.hits.at(-1)!.closes) return { won: first(), paid: bar.hits.filter((h) => h.on.length).length, fat: bar.hits.some((h) => h.on.length && h.price / (h.last ? 2 : 1) >= 12), led, closed: true };
      break;
    }
  }
  return { won: first(), paid: bar.hits.filter((h) => h.on.length).length, fat: bar.hits.some((h) => h.on.length && h.price / (h.last ? 2 : 1) >= 12), led, closed: false };
}

describe("balance", () => {
  it.each([2, 3, 4, 8])("holds with %i: thinking pays, fat prices come in, and the last call decides", (n) => {
    const habits: Habit[] = ["thinks", "fattest", "cheapest", "stays"];
    const rng = seededRng(n * 101);
    const won: Record<string, number> = {};
    const played: Record<string, number> = {};
    const games = n === 8 ? 120 : 240;
    let [paid, fat, closed, kept, leads] = [0, 0, 0, 0, 0];
    for (let g = 0; g < games; g++) {
      const table = Array.from({ length: n }, (_, i) => habits[(i + g) % habits.length]);
      const o = evening(table, rng);
      table.forEach((h) => (played[h] = (played[h] ?? 0) + 1));
      for (const i of o.won) won[table[i]] = (won[table[i]] ?? 0) + 1 / o.won.length;
      paid += o.paid / games;
      fat += Number(o.fat) / games;
      closed += Number(o.closed) / games;
      if (o.led.length !== 1) continue;
      leads++;
      if (o.won.includes(o.led[0])) kept += 1 / o.won.length;
    }
    /** 1 is a fair share of the wins. */
    const share = (h: Habit) => ((won[h] ?? 0) / played[h]) * n;
    const all = habits.map((h) => `${h} ${share(h).toFixed(2)}`).join(", ");
    for (const h of habits) expect(share(h), all).toBeLessThan(h === "thinks" ? 2.2 : 1.5);
    expect(share("thinks"), all).toBeGreaterThan(0.9);
    expect(share("fattest"), all).toBeLessThan(1.15);
    expect(paid, "paid things").toBeGreaterThan(3);
    expect(paid, "paid things").toBeLessThan(10);
    expect(fat, "evenings on which a 12 or more is paid").toBeGreaterThan(0.45);
    expect(closed, "closed by something that happened").toBeGreaterThan(0.6);
    expect(kept / leads, "whoever leads before the last call wins").toBeLessThan(0.78);
  });
});

describe("a phone that sleeps between two moments", () => {
  afterEach(() => void vi.useRealTimers());

  /** A phone that isn't there. It is drawn at bar time `from`, and only again when its own alarm goes off. */
  function phone(from: number, moments: number[]) {
    vi.useFakeTimers();
    const still = { addEventListener: () => {}, removeEventListener: () => {} };
    vi.stubGlobal("window", { ...still, HTMLIFrameElement: class {} });
    vi.stubGlobal("document", { ...still, hidden: false });
    const node = { nodeType: 1, tagName: "DIV", nodeName: "DIV", addEventListener: () => {} };
    const root = createRoot({ ...node, ownerDocument: { ...node, nodeType: 9 } } as unknown as HTMLElement);
    let now = from * 1000;
    let seen = -1;
    const table = { clock: { deadline: 1_200_000, total: 1_200_000 }, serverNow: () => now, paused: false } as unknown as TableView;
    const Phone = () => {
      seen = useNow(useClock(table, 0), moments);
      return null;
    };
    flushSync(() => root.render(createElement(Phone)));
    return {
      seen: () => seen,
      /** Its clock stands at `t` when the alarm goes off, which is never quite what was asked for. */
      wake: (t: number) => {
        now = t * 1000;
        flushSync(() => vi.runOnlyPendingTimers());
      },
    };
  }

  it("still sees a thing written up when the alarm goes off a hair too early", () => {
    const written = 28.073;
    const p = phone(20, [written, written + 60]);
    expect(p.seen()).toBeLessThan(written);
    p.wake(28.071);
    p.wake(28.08);
    expect(p.seen()).toBeGreaterThanOrEqual(written);
    // And then it sleeps until the price goes up.
    p.wake(88.09);
    expect(p.seen()).toBe(88.09);
  });

  it("is told of every rise of a price, also of those that have gone by", () => {
    expect(risesOf({ at: 28 }, 200)).toEqual([88, 148]);
    expect(risesOf({ at: 28 }, 60)).toEqual([]);
  });
});

describe("the board on a phone", () => {
  /** The stage on the smallest phone, on most, and on a long one, with one below all of them. */
  const plans = [500, 525, 616, 700, 760].map(planOf);

  it("has a letter in chalk for everything that can stand on it", () => {
    for (const t of THINGS) {
      expect(canWrite(t.text), t.id).toBe(true);
      for (const { row } of plans) {
        const { lines, size } = fitText(t.text, COLUMN.wide, { max: Math.min(24, row * 0.36), min: 17 });
        expect(lines.length, t.id).toBeLessThanOrEqual(2);
        expect(lines.join(" "), t.id).toBe(t.text);
        for (const line of lines) expect(widthOf(line, size), t.id).toBeLessThanOrEqual(COLUMN.wide + 0.5);
      }
    }
  });

  it("has rows that a thumb hits, and leaves room for two buttons under them", () => {
    for (const p of plans) {
      expect(p.row).toBeGreaterThanOrEqual(50);
      expect(p.first + p.row * ROWS).toBeLessThan(p.bar);
      expect(p.h - p.bar).toBeGreaterThanOrEqual(130);
    }
  });

  it("finds a place for eight people wherever they turn up", () => {
    for (const p of plans)
      for (let n = 1; n <= 8; n++) {
        const faces = facesOf(p, n);
        for (const [i, { x, d }] of faces.entries()) {
          expect(x - d / 2).toBeGreaterThanOrEqual(0);
          expect(x + d / 2).toBeLessThanOrEqual(WIDE);
          if (i) expect(x - faces[i - 1].x).toBeGreaterThanOrEqual(d);
        }
        for (const { x, y, d } of fanOf(n, p.row)) {
          expect(x - d / 2).toBeGreaterThanOrEqual(COLUMN.coasters - 0.5);
          expect(x + d / 2).toBeLessThanOrEqual(COLUMN.right + 0.5);
          expect(Math.abs(y) + d / 2).toBeLessThanOrEqual(p.row / 2);
        }
        // Somebody always stays off, so there are never eight who share.
        if (n < 8)
          for (const each of [3, 14]) {
            const takers = takersOf(p, n, each);
            for (const [i, { x, em, number }] of takers.entries()) {
              const half = Math.max(em * 0.34, (numeralWide(each) * number) / 2);
              expect(x - half).toBeGreaterThanOrEqual(0);
              expect(x + half).toBeLessThanOrEqual(WIDE);
              if (i) expect(x - takers[i - 1].x).toBeGreaterThanOrEqual(half * 2 - 0.5);
            }
          }
      }
  });

  it("never puts what the bar has to say on top of my coasters", () => {
    for (const p of plans) {
      const [, two] = mineOf(p);
      const slip = slipOf(p);
      expect(slip.x - slip.wide / 2).toBeGreaterThan(two.x + two.d / 2);
      expect(slip.wide).toBeGreaterThanOrEqual(150);
      expect(slip.y + slip.high / 2).toBeLessThan(p.h);
    }
  });
});
