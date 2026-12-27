import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MEMBERS } from "@/components/cast/members";
import { seededRng, type Rng } from "@/game/rng";
import { draw, fill, LONGEST, shuffleDeck, TOLD, topicOf, type Case } from "@/games/fix-is-in/commentary";
import { LINES, RACE_TOPICS, SAY_TOPICS, type Topic } from "@/games/fix-is-in/content/lines";
import { COMMENTATORS, RACERS } from "@/games/fix-is-in/content/racers";
import { COURSES, crossing, fieldSize, owned, payout, plots, posAt, PRIZE, raceTimes, RACES, replayTimes, runRace, SHOW, TRICKS, TUNE, type Fix, type Starter } from "@/games/fix-is-in/engine";
import { bubbleOver, EDGE, lineup, paperOf } from "@/games/fix-is-in/lineup";
import meta from "@/games/fix-is-in/meta";
import { Phone } from "@/games/fix-is-in/Phone";
import { Pocket } from "@/games/fix-is-in/Pocket";
import { cells, columnsFor, directPhone, phoneLanes, phoneShot, raceGround, shuffledFor, tapeStage, W, wayTo } from "@/games/fix-is-in/pocket-stage";
import { ownedBy, people as named, sizeFor } from "@/games/fix-is-in/pocket-words";
import rules, { type Move, type State, type View } from "@/games/fix-is-in/rules";
import { BELL, watchThumbs } from "@/games/fix-is-in/thumbs";
import { direct, GLOVE, PER, punchAfter, PUNCH, PUNCH_SECONDS, reachAt, TAPE, tapeAt } from "@/games/fix-is-in/track";
import { cut } from "@/games/fix-is-in/words";
import { pocketMeta } from "@/hub/facts";
import { ems } from "@/hub/kit";
import { isRefusal, type PlayerId, type Seat, type Table, type TableView } from "@/hub/contract";
import { returnTable } from "@/hub/table";
import { TestTable } from "../hub/harness";

const table = (people: number, seed = 5) => new TestTable(meta, rules, { people, bots: 0, seed });
const state = (t: TestTable) => t.table.state as State;
const view = (t: TestTable, who: string | null) => t.view(who).view as View;
/** Lets the clocks run until a phase comes up. */
const to = (t: TestTable, phase: State["phase"]) => {
  for (let i = 0; i < 40 && state(t).phase !== phase; i++) t.pass();
  expect(state(t).phase).toBe(phase);
};
/** What is written on somebody's phone. */
const phone = (t: TestTable, me: string): string => {
  const wire = t.view(me);
  const who = (id: string) => wire.seats.find((s) => s.id === id)!;
  const table = { ...wire, code: "ABCD", who, gameNo: 1, over: false, serverNow: () => t.now, calm: false } as unknown as TableView;
  return renderToStaticMarkup(createElement(Phone, { view: wire.view as View, table, me: who(me), send: async () => ({ ok: true as const }), busy: false }));
};
/** p1 picks the first racer in the field, and so on. */
const pick = (t: TestTable, lanes: Record<string, number>) => Object.entries(lanes).forEach(([id, lane]) => t.move(id, { type: "pick", racer: state(t).field[lane].id }));
const trip = (t: TestTable, lanes: Record<string, number | "nobody">) => Object.entries(lanes).forEach(([id, lane]) => t.move(id, { type: "trip", racer: lane === "nobody" ? "nobody" : state(t).field[lane].id }));

const field = (n: number, favorite = -1, backed = n): Starter[] => Array.from({ length: n }, (_, i) => ({ id: `c${i}`, backed: i < backed, favorite: i === favorite }));

describe("what a race pays", () => {
  const order = ["c1", "c2", "c3", "c4"];

  it("pays first and second, in full to everybody on the same racer", () => {
    const { points } = payout(order, { a: "c1", b: "c1", c: "c2", d: "c3" }, { a: "c2", b: "c3", c: "c1", d: "c1" }, 1);
    expect(points).toEqual({ a: PRIZE.first, b: PRIZE.first, c: PRIZE.second, d: 0 });
  });

  it("pays 2 extra for a win with clean hands, and only for a win", () => {
    const { points, clean } = payout(order, { a: "c1", b: "c2", c: "c3" }, { a: "nobody", b: "nobody", c: "nobody" }, 1);
    expect(points).toEqual({ a: 7, b: 2, c: 0 });
    expect(clean).toEqual(["a", "b", "c"]);
  });

  it("pays triple in the last race, but not for clean hands", () => {
    expect(payout(order, { a: "c1", b: "c2" }, { a: "nobody", b: "c1" }, 3).points).toEqual({ a: 17, b: 6 });
  });

  it("pays nothing to somebody without a racer, and doesn't call silence clean", () => {
    const { points, clean } = payout(order, { a: "c1" }, { b: "c1" }, 1);
    expect(points).toEqual({ a: 5 });
    expect(clean).toEqual([]);
  });
});

describe("two with the same idea", () => {
  it("trip a racer once, and are both on the tape", () => {
    const fixes: Record<PlayerId, Fix> = { a: "c1", b: "c1", c: "c2", d: "nobody" };
    const out = plots(fixes, { a: "nap", b: "banana", c: "wrong" }, seededRng(3));
    expect(out).toHaveLength(2);
    const both = out.find((p) => p.runner === "c1")!;
    expect([...both.culprits].sort()).toEqual(["a", "b"]);
    expect(both.trick).toBe(both.culprits[0] === "a" ? "nap" : "banana");
  });
});

describe("a race", () => {
  const rng = seededRng(11);
  const runs = Array.from({ length: 400 }, (_, i) => {
    const n = 4 + (i % 3);
    const trips = field(n).slice(0, i % (n + 1)).map((r, k) => ({ runner: r.id, trick: TRICKS[k % 3] }));
    return { n, trips, course: COURSES[i % 3], run: runRace(field(n, 0, n - 1), trips, COURSES[i % 3], rng) };
  });

  it("stops soon after second place, and takes 21 to 33 seconds", () => {
    for (const { run } of runs) {
      expect(run.first).toBeLessThanOrEqual(run.second);
      const { end } = raceTimes(run);
      expect(end).toBeGreaterThan(20.5);
      expect(end).toBeLessThan(33);
      expect(run.pos[run.order[0]].length).toBeLessThanOrEqual(33);
    }
  });

  it("is won by whoever the picture shows in front", () => {
    for (const { run, n } of runs) {
      expect(run.order).toHaveLength(n);
      expect(crossing(run.pos[run.order[0]])).toBeCloseTo(run.first, 1);
      expect(crossing(run.pos[run.order[1]])).toBeCloseTo(run.second, 1);
      for (const id of run.order.slice(2)) expect(posAt(run.pos[id], run.second - 0.02)).toBeLessThanOrEqual(100.1);
      for (const pos of Object.values(run.pos)) for (let b = 1; b < pos.length; b++) expect(pos[b]).toBeGreaterThanOrEqual(pos[b - 1]);
    }
  });

  it("puts every trip where it can be seen, one glove after the other, with the victim standing still", () => {
    for (const { run, trips } of runs) {
      const done = run.falls.filter((f) => f.kind !== "slip");
      expect(done.map((f) => f.runner).sort()).toEqual(trips.map((t) => t.runner).sort());
      done.forEach((f, i) => {
        expect(f.hideout).not.toBeNull();
        expect(f.at).toBeGreaterThanOrEqual(3);
        expect(run.pos[f.runner][f.until]).toBe(f.spot);
        if (i) expect(f.at - done[i - 1].at).toBeGreaterThanOrEqual(done.length > 5 ? 2 : done.length > 4 ? 3 : TUNE.down);
      });
    }
  });

  it("only blames the mud where there is mud", () => {
    const slips = runs.flatMap(({ run, course }) => run.falls.filter((f) => f.kind === "slip").map((f) => ({ ...f, course })));
    expect(slips.length).toBeGreaterThan(20);
    for (const f of slips) {
      expect(f.course.id).toBe("mud");
      expect(f.hideout).toBeNull();
    }
  });

  it("lets nobody slip by themselves while the room is looking at a trip or a rocket", () => {
    const wet = Array.from({ length: 300 }, (_, i) => {
      const n = 4 + (i % 3);
      return runRace(field(n, 0), field(n).slice(0, 1 + (i % 3)).map((r) => ({ runner: r.id, trick: "banana" as const })), COURSES[1], rng);
    });
    const slips = wet.flatMap((run) => run.falls.filter((f) => f.kind === "slip").map((slip) => ({ run, slip })));
    expect(slips.length).toBeGreaterThan(40);
    for (const { run, slip } of slips) {
      for (const f of run.falls) if (f.kind !== "slip") expect(slip.at > f.at - 3 && slip.at < f.until, `slip at ${slip.at}, trip at ${f.at}`).toBe(false);
      if (run.rocket?.runner === slip.runner) expect(slip.at >= run.rocket.at && slip.at < run.rocket.until).toBe(false);
    }
  });

  it("gives the rocket to somebody's racer, never while they are on the ground", () => {
    const rockets = runs.filter(({ run }) => run.rocket);
    expect(rockets.length).toBeGreaterThan(350);
    for (const { run, n } of rockets) {
      const r = run.rocket!;
      expect(r.runner).not.toBe(`c${n - 1}`);
      expect(run.falls.some((f) => f.runner === r.runner && f.kind !== "slip" && f.at < r.until && f.until > r.at)).toBe(false);
    }
  });

  it("hands it to whoever is last at that moment, and keeps it out of everybody else's trip", () => {
    let near = 0;
    let all = 0;
    for (const { run, trips } of runs) {
      const r = run.rocket;
      if (!r) continue;
      const fans = Object.keys(run.pos).slice(0, -1);
      expect(run.pos[r.runner][r.at]).toBe(Math.min(...fans.map((id) => run.pos[id][r.at])));
      // With five or six trips there is no quiet moment.
      if (!trips.length || trips.length > 4) continue;
      all++;
      if (run.falls.some((f) => f.kind !== "slip" && Math.abs(f.at - r.at) < TUNE.rocketApart)) near++;
    }
    expect(all).toBeGreaterThan(200);
    expect(near / all).toBeLessThan(0.05);
  });

  it("looks like a race: the lead changes hands, and one in two needs a photo", () => {
    const leads = runs.reduce((n, { run }) => n + run.leads.length - 1, 0) / runs.length;
    const photos = runs.filter(({ run }) => run.photo).length / runs.length;
    expect(leads).toBeGreaterThan(3);
    expect(photos).toBeGreaterThan(0.38);
    expect(photos).toBeLessThan(0.62);
    expect(TUNE.photoGap).toBeLessThan(0.5);
  });

  it("makes a trip hurt, and makes it even again once everybody has been tripped", () => {
    const wins = (trips: number[]) => {
      let n = 0;
      for (let i = 0; i < 700; i++) n += runRace(field(4), trips.map((t) => ({ runner: `c${t}`, trick: "nap" })), COURSES[i % 3], rng).order[0] === "c0" ? 1 : 0;
      return n / 700;
    };
    const free = wins([]);
    const hit = wins([0]);
    expect(free).toBeGreaterThan(0.19);
    expect(free).toBeLessThan(0.31);
    const all = wins([0, 1, 2, 3]);
    expect(hit).toBeGreaterThan(0.01);
    expect(hit).toBeLessThan(0.12);
    expect(all).toBeGreaterThan(0.19);
    expect(all).toBeLessThan(0.31);
  });

  it("shows the whole replay in under 27 seconds: a face, then a name, then a line with time to read it", () => {
    for (let n = 0; n <= 6; n++) {
      const t = replayTimes(n);
      expect(t.clips).toHaveLength(n);
      expect(t.end).toBeLessThan(27);
      t.names.forEach((at, i) => {
        const end = t.clips[i + 1] ?? t.coda;
        expect(end - at).toBeGreaterThan(n <= 3 ? 3 : 2);
        expect(t.signs[i] - at).toBeGreaterThan(0.2);
        expect(t.lines[i] - t.signs[i]).toBeGreaterThan(0.2);
        expect(end - t.lines[i]).toBeGreaterThan(n <= 3 ? 2.4 : 1.5);
      });
    }
  });
});

describe("The Fix Is In at the table", () => {
  it("runs four racers nobody at the table is playing, and more for a crowd", () => {
    for (const n of [2, 4, 7, 10]) {
      const t = table(n);
      const mine = t.people.map((p) => p.avatar);
      expect(state(t).field).toHaveLength(fieldSize(n));
      for (const r of view(t, null).field) {
        expect(mine).not.toContain(r.cast);
        expect(r.cast).not.toBe(view(t, null).voice);
        expect(r.name).toBe(MEMBERS[r.cast].name);
      }
    }
    expect([fieldSize(3), fieldSize(4), fieldSize(5), fieldSize(8)]).toEqual([4, 4, 5, 6]);
  });

  it("keeps the picks to itself until everybody has picked, then shows them all", () => {
    const t = table(4);
    pick(t, { p1: 0, p2: 1, p3: 1 });
    expect(view(t, null).backers).toBeUndefined();
    expect(view(t, "p4").mine?.pick).toBeNull();
    expect(view(t, null).in).toEqual(["p1", "p2", "p3"]);
    pick(t, { p4: 3 });
    to(t, "deal");
    const v = view(t, null);
    expect(Object.values(v.backers!)).toEqual([["p1"], ["p2", "p3"], [], ["p4"]]);
    expect(v.backers![v.favorite!].length).toBeGreaterThan(0);
    expect(v.mine).toBeUndefined();
  });

  it("gives everybody something to say to somebody else, on their own phone only", () => {
    const t = table(4);
    pick(t, { p1: 0, p2: 1, p3: 1, p4: 2 });
    to(t, "deal");
    for (const id of ["p1", "p2", "p3", "p4"]) {
      const { say, trick } = view(t, id).mine!;
      expect(TRICKS).toContain(trick);
      expect(say!.line).not.toMatch(/[{}]/);
      expect(say!.to).not.toBe(id);
      expect(say!.promise).toBe(state(t).say[id].promise);
      for (const other of ["p1", "p2", "p3", "p4", null]) if (other !== id) expect(JSON.stringify(view(t, other))).not.toContain(JSON.stringify(say!.line));
    }
  });

  it("turns away your own racer, strangers, and bad timing", () => {
    const t = table(4);
    expect(t.move("p1", { type: "pick", racer: "c99" }, { quiet: true }).ok).toBe(false);
    expect(t.move("p1", { type: "trip", racer: "nobody" }, { quiet: true }).ok).toBe(false);
    pick(t, { p1: 0, p2: 1 });
    to(t, "deal");
    expect(t.move("p3", { type: "pick", racer: state(t).field[0].id }, { quiet: true }).ok).toBe(false);
    to(t, "fix");
    expect(t.move("p1", { type: "trip", racer: state(t).field[0].id }, { quiet: true }).ok).toBe(false);
    trip(t, { p1: 1, p2: 0 });
  });

  it("still takes a tap that was on its way when the time ran out, for both questions", () => {
    const t = table(3);
    pick(t, { p1: 0, p2: 1 });
    let { step } = t;
    t.pass();
    expect(state(t).phase).toBe("lock");
    t.move("p3", { type: "pick", racer: state(t).field[2].id }, { step });
    t.pass();
    expect(state(t).picks.p3).toBe(state(t).field[2].id);
    to(t, "fix");
    trip(t, { p1: 1, p2: "nobody" });
    ({ step } = t);
    t.pass();
    expect(state(t).phase).toBe("lock");
    t.move("p3", { type: "trip", racer: state(t).field[1].id }, { step });
    t.pass();
    expect(state(t).deeds).toHaveLength(1);
    expect(state(t).deeds[0].culprits.sort()).toEqual(["p1", "p3"]);
    expect(t.move("p3", { type: "trip", racer: "nobody" }, { quiet: true }).ok).toBe(false);
  });

  it("doesn't name anybody on the TV while the race is on, and names everybody in the replay", () => {
    const t = table(4);
    pick(t, { p1: 0, p2: 1, p3: 2, p4: 2 });
    to(t, "fix");
    trip(t, { p1: 1, p2: 0, p3: 0, p4: "nobody" });
    to(t, "race");
    const v = view(t, null);
    expect(v.run!.falls.filter((f) => f.kind !== "slip")).toHaveLength(2);
    expect(v.replay).toBeUndefined();
    expect(v.gained).toBeUndefined();
    expect(JSON.stringify(v)).not.toContain("culprits");
    to(t, "replay");
    const { clips, clean } = view(t, null).replay!;
    expect(clips.flatMap((c) => c.culprits).sort()).toEqual(["p1", "p2", "p3"]);
    // Two behind one hedge go last.
    expect(clips.at(-1)!.culprits).toHaveLength(2);
    expect(clean).toEqual(["p4"]);
    for (const c of clips) expect(c.line).not.toMatch(/[{}]/);
  });

  it("tells a phone nothing the TV hasn't shown yet, except when its own racer goes down", () => {
    const t = table(4);
    pick(t, { p1: 0, p2: 1, p3: 2, p4: 2 });
    to(t, "fix");
    trip(t, { p1: 1, p2: 0, p3: 0, p4: "nobody" });
    to(t, "race");
    const run = state(t).run!;
    for (const id of ["p1", "p2", "p3", "p4"]) {
      const v = view(t, id);
      expect(v.run).toBeUndefined();
      const text = JSON.stringify(v);
      for (const word of ["order", "said", "photo", "rocket", "culprits", "clips"]) expect(text, `${id} is sent "${word}"`).not.toContain(`"${word}"`);
      for (const x of state(t).said) expect(text).not.toContain(JSON.stringify(x.text));
      expect(v.mine!.down).toEqual(run.falls.filter((f) => f.runner === state(t).picks[id]).map((f) => ({ at: raceTimes(run).at(f.at), kind: f.kind })));
    }
    // Everybody who chose something, except the people on the same racer.
    expect(view(t, "p1").mine!.suspects.sort()).toEqual(["p2", "p3", "p4"]);
    expect(view(t, "p3").mine!.suspects.sort()).toEqual(["p1", "p2"]);
    to(t, "replay");
    for (const id of ["p1", "p3"]) {
      const text = JSON.stringify(view(t, id));
      for (const word of ["order", "said", "culprits", "clips", "coda"]) expect(text, `${id} is sent "${word}"`).not.toContain(`"${word}"`);
      expect(view(t, id).mine).toMatchObject({ down: [], suspects: [], say: null });
    }
    to(t, "points");
    expect(view(t, "p1").run!.order).toHaveLength(4);
    expect(view(t, "p1").replay!.clips).toHaveLength(2);
  });

  it("only hands out points when the replay is over", () => {
    const t = table(4);
    pick(t, { p1: 0, p2: 1, p3: 2, p4: 3 });
    to(t, "fix");
    trip(t, { p1: "nobody", p2: "nobody", p3: "nobody", p4: "nobody" });
    to(t, "replay");
    expect(LINES.allclean).toContain(view(t, null).replay!.coda);
    expect(state(t).scores).toEqual({ p1: 0, p2: 0, p3: 0, p4: 0 });
    to(t, "points");
    expect(Object.values(state(t).scores).sort()).toEqual([0, 0, 2, 7]);
    expect(view(t, null).gained).toEqual(state(t).scores);
  });

  it("lets you blame somebody once your racer is down, and puts it on the tape", () => {
    const t = table(4);
    pick(t, { p1: 0, p2: 1, p3: 1, p4: 2 });
    to(t, "fix");
    trip(t, { p1: "nobody", p2: "nobody", p3: "nobody", p4: 1 });
    to(t, "race");
    expect(t.move("p2", { type: "blame", who: "p1" }, { quiet: true }).ok, "nothing has happened yet").toBe(false);
    const fall = state(t).run!.falls.find((f) => f.kind !== "slip")!;
    t.now += raceTimes(state(t).run!).at(fall.at) * 1000 + 200;
    t.move("p2", { type: "blame", who: "p1" });
    // Not yourself, not the person on your own racer, not a stranger.
    for (const who of ["p2", "p3", "p9"]) expect(t.move("p2", { type: "blame", who }, { quiet: true }).ok, who).toBe(false);
    expect(t.move("p1", { type: "blame", who: "p2" }, { quiet: true }).ok, "p1 was never tripped").toBe(false);
    expect(view(t, "p2").mine!.blame).toBe("p1");
    expect(view(t, "p1").mine!.blame).toBeNull();
    to(t, "replay");
    expect(view(t, null).replay!.clips[0]).toMatchObject({ culprits: ["p4"], blames: [{ by: "p2", who: "p1" }] });
  });

  it("doesn't ask who it was when it can only have been one person", () => {
    const t = table(4);
    pick(t, { p1: 0, p2: 0, p3: 0, p4: 1 });
    to(t, "fix");
    trip(t, { p1: "nobody", p2: "nobody", p3: 1, p4: 0 });
    to(t, "race");
    expect(view(t, "p1").mine!.suspects).toEqual(["p4"]);
    expect(view(t, "p4").mine!.suspects.sort()).toEqual(["p1", "p2", "p3"]);
    t.now += 25_000;
    expect(t.move("p1", { type: "blame", who: "p4" }, { quiet: true }).ok).toBe(false);
    t.move("p4", { type: "blame", who: "p2" });
  });

  it("remembers a promise, and reads it out if it was broken", () => {
    let broken = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const t = table(4, seed);
      pick(t, { p1: 0, p2: 1, p3: 2, p4: 3 });
      to(t, "deal");
      const { say, picks } = state(t);
      const called = (racer: string) => view(t, null).field.find((r) => r.id === racer)!.name;
      const liars = Object.keys(say).filter((id) => say[id].promise);
      for (const id of liars) expect(LINES.promise.map((l) => fill(l, { their: called(picks[say[id].to]), mine: called(picks[id]) })), say[id].line).toContain(say[id].line);
      to(t, "fix");
      const [liar] = liars;
      if (!liar) continue;
      expect(view(t, liar).mine!.say).toEqual(say[liar]);
      for (const id of ["p1", "p2", "p3", "p4"]) t.move(id, { type: "trip", racer: id === liar ? picks[say[id].to] : "nobody" });
      to(t, "replay");
      const [clip] = view(t, null).replay!.clips;
      expect(clip.promise).toEqual({ to: say[liar].to, line: say[liar].line });
      expect(clip.line).toContain(t.people.find((p) => p.id === liar)!.name);
      broken++;
    }
    expect(broken).toBeGreaterThan(5);
  });

  it("only calls everybody guilty if everybody is", () => {
    for (const [last, topic] of [[1, "guilty"], [null, "late"]] as const) {
      const t = table(4);
      pick(t, { p1: 0, p2: 1, p3: 2, p4: 3 });
      to(t, "fix");
      trip(t, { p1: 1, p2: 0, p3: 0, ...(last === null ? {} : { p4: last }) });
      to(t, "replay");
      expect(LINES[topic]).toContain(view(t, null).replay!.coda);
    }
  });

  it("has nobody talk to a computer, or stay silent because of one", () => {
    for (let seed = 1; seed <= 10; seed++) {
      const t = new TestTable(meta, rules, { people: 2, bots: 1, seed });
      while (state(t).phase !== "deal") if (t.answer() === 0) t.pass();
      expect(Object.keys(state(t).say).sort()).toEqual(["p1", "p2"]);
      expect(state(t).say.p1.to).toBe("p2");
      expect(state(t).say.p2.to).toBe("p1");
    }
  });

  it("carries on without waiting when the last undecided person leaves", () => {
    const t = table(4);
    pick(t, { p1: 0, p2: 1, p3: 2 });
    expect(state(t).settling).toBe(false);
    t.leave("p4");
    expect(state(t).settling).toBe(true);
    to(t, "fix");
    trip(t, { p1: 1, p2: "nobody" });
    t.leave("p3");
    expect(state(t).settling).toBe(true);
    // Their racer runs on for them.
    to(t, "race");
    expect(view(t, null).backers![state(t).field[2].id]).toEqual(["p3"]);
    t.play();
    expect(t.table.results!.places).toHaveLength(4);
  });

  it("waits for nobody who has left, not in the next race either, and again for whoever comes back", () => {
    for (const when of ["pick", "fix"] as const) {
      const t = table(4);
      if (when === "fix") {
        pick(t, { p1: 0, p2: 1, p3: 2, p4: 3 });
        to(t, "fix");
      }
      expect(rules.waiting(state(t))).toContain("p4");
      t.leave("p4");
      expect(rules.waiting(state(t))).toEqual(["p1", "p2", "p3"]);
      if (when === "pick") pick(t, { p1: 0, p2: 1, p3: 2 });
      to(t, "fix");
      trip(t, { p1: "nobody", p2: "nobody", p3: "nobody" });
      expect(rules.waiting(state(t))).toEqual([]);
      to(t, "points");
      to(t, "pick");
      expect(rules.waiting(state(t))).toEqual(["p1", "p2", "p3"]);
      t.people.find((p) => p.id === "p4")!.gone = false;
      t.table = returnTable(t.table, rules, "p4", t.ctx()).table;
      expect(rules.waiting(state(t))).toContain("p4");
    }
  });

  it("lets somebody without a racer trip others, for nothing", () => {
    const t = table(3);
    pick(t, { p1: 0, p2: 1 });
    to(t, "fix");
    trip(t, { p3: 0 });
    to(t, "points");
    expect(state(t).scores.p3).toBe(0);
    expect(state(t).deeds[0].culprits).toEqual(["p3"]);
  });

  it("offers 2 extra for clean hands only to people who have a racer to win with", () => {
    const t = table(3);
    pick(t, { p1: 0, p2: 1 });
    to(t, "fix");
    expect(phone(t, "p1")).toContain("get 2 extra");
    expect(phone(t, "p3")).toContain("Clean hands");
    expect(phone(t, "p3")).not.toContain("2 extra");
  });

  it("calls the race off when nobody picks, and pays a silent phone nothing at all", () => {
    const t = table(3);
    to(t, "points");
    expect(view(t, null)).toMatchObject({ off: true, scores: { p1: 0, p2: 0, p3: 0 } });
    expect(view(t, null).run).toBeUndefined();
    to(t, "pick");
    expect(state(t).race).toBe(2);
    while (!t.over) {
      if (state(t).phase === "pick" && !state(t).picks.p1) pick(t, { p1: 0 });
      t.pass();
    }
    expect(state(t).scores.p2).toBe(0);
    expect(state(t).scores.p3).toBe(0);
  });

  it("works with two people on one racer, and with ten", () => {
    const two = table(2);
    pick(two, { p1: 0, p2: 0 });
    to(two, "fix");
    trip(two, { p1: 1, p2: 1 });
    to(two, "points");
    expect(state(two).scores.p1).toBe(state(two).scores.p2);

    const ten = table(10);
    pick(ten, Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`p${i + 1}`, i % 6])));
    to(ten, "fix");
    // Everybody goes for the first racer, except the two people who picked it.
    trip(ten, Object.fromEntries(ten.people.filter((p) => !["p1", "p7"].includes(p.id)).map((p) => [p.id, 0])));
    to(ten, "replay");
    const last = view(ten, null).replay!.clips.at(-1)!;
    expect(last.culprits).toHaveLength(8);
    expect(last.line).toContain("and 7 others");
  });

  it("deals the tricks afresh every race, so that the last tape gives nothing away", () => {
    const pairs = new Set<string>();
    for (let seed = 1; seed <= 25; seed++) {
      const t = table(4, seed);
      const dealt = () => {
        pick(t, { p1: 0, p2: 1, p3: 2, p4: 3 });
        to(t, "deal");
        return { ...state(t).tricks };
      };
      const one = dealt();
      to(t, "pick");
      const two = dealt();
      for (const id of Object.keys(one)) pairs.add(`${one[id]} then ${two[id]}`);
    }
    expect(pairs.size).toBe(9);
  });

  it("brings the winner back for the next race", () => {
    const t = table(4);
    let champion: string | null = null;
    for (let race = 1; race <= RACES; race++) {
      if (champion) expect(view(t, null).field.filter((r) => r.champion).map((r) => r.id)).toEqual([champion]);
      expect(new Set(state(t).field.map((r) => r.id)).size).toBe(4);
      pick(t, { p1: 0, p2: 1, p3: 2, p4: 3 });
      to(t, "points");
      champion = state(t).run!.order[0];
      t.pass();
    }
    expect(t.over).toBe(true);
  });

  it("has nobody on the couch and on the track at once, whoever people turn into between two races", () => {
    const turns: Record<string, (s: State, i: number) => number | null> = {
      "the winner": (s, i) => (i === 0 ? Number(s.run!.order[0].slice(1)) : null),
      "the commentator": (s, i) => (i === 0 ? s.voice : null),
      "four who were up next": (s, i) => (i < 4 ? s.bench[i].cast : null),
    };
    for (const [whom, turn] of Object.entries(turns))
      for (const n of [2, 4, 10])
        for (let seed = 1; seed <= 6; seed++) {
          const t = table(n, seed);
          for (let race = 1; race <= RACES; race++) {
            const { field, voice } = view(t, null);
            const note = `${n} people, race ${race}, turned into ${whom}`;
            const couch = t.people.map((p) => p.avatar);
            expect(new Set([...couch, voice, ...field.map((r) => r.cast)]).size, note).toBe(n + 1 + fieldSize(n));
            pick(t, { p1: 0, p2: 1 });
            to(t, "points");
            t.people.forEach((p, i) => (p.avatar = turn(state(t), i) ?? p.avatar));
            t.pass();
          }
        }
  });

  it("always has a full field, also for people who join late and all turn into whoever was up next", () => {
    const t = table(4);
    for (let i = 5; i <= 10; i++) t.arrive(`p${i}`);
    for (const n of [4, 6, 6]) {
      expect(state(t).field).toHaveLength(n);
      pick(t, { p1: 0, p2: 1 });
      to(t, "points");
      t.people.forEach((p, i) => (p.avatar = state(t).bench[i].cast));
      t.pass();
    }
  });
});

describe("a thumb that rings the bell, and faces that turn up under it", () => {
  /** Taps every `gap` ms. The bell is under all of them until the faces come after three seconds. Who gets blamed? */
  const blamed = (taps: number, gap: number, spot: (i: number) => { x: number; y: number; face: string }) => {
    const thumbs = watchThumbs();
    const out: string[] = [];
    for (let i = 0; i < taps; i++) {
      const { x, y, face } = spot(i);
      const on = i * gap < 3000 ? BELL : face;
      thumbs.land(on, x, y, 50_000 + i * gap);
      if (on && on !== BELL && !thumbs.blind(on)) out.push(on);
    }
    return out;
  };
  const shaky = (i: number) => ((i * 37) % 41) - 20;

  it("blames nobody as long as it goes on ringing, fast or slow, also when it wanders", () => {
    for (const gap of [120, 250, 700, 950]) expect(blamed(60, gap, (i) => ({ x: 190 + shaky(i) + i, y: 330 + shaky(i + 9), face: "pick-p2" }))).toEqual([]);
  });

  it("blames nobody with two thumbs in turn, on two faces or on a face and the bell", () => {
    for (const other of ["pick-p3", BELL]) expect(blamed(60, 400, (i) => (i % 2 ? { x: 95, y: 330, face: "pick-p2" } : { x: 280, y: 330 + shaky(i), face: other }))).toEqual([]);
  });

  it("isn't fooled by two fingers that are down at once", () => {
    const thumbs = watchThumbs();
    thumbs.land(BELL, 100, 300, 1000);
    thumbs.land("pick-p2", 100, 300, 1500);
    thumbs.land(BELL, 200, 600, 1520);
    expect(thumbs.blind("pick-p2")).toBe(true);
  });

  it("lets a face be tapped straight after ringing, and changed at once", () => {
    const thumbs = watchThumbs();
    const tap = (on: string, x: number, y: number, at: number) => (thumbs.land(on, x, y, at), !thumbs.blind(on));
    for (let at = 1000; at <= 3000; at += 250) tap(BELL, 187, 420, at);
    expect(tap("pick-p2", 69, 200, 3300)).toBe(true);
    expect(tap("pick-p3", 187, 200, 3500)).toBe(true);
    expect(tap("pick-p2", 69, 200, 3600)).toBe(true);
    expect(tap("pick-p2", 69, 200, 3700)).toBe(true);
  });

  it("lets the face under the ringing thumb be tapped after a second's rest", () => {
    const thumbs = watchThumbs();
    thumbs.land(BELL, 187, 330, 1000);
    thumbs.land("pick-p2", 187, 330, 1600);
    expect(thumbs.blind("pick-p2")).toBe(true);
    thumbs.land("pick-p2", 187, 330, 2700);
    expect(thumbs.blind("pick-p2")).toBe(false);
  });
});

/* ------------------------------------------------------------------ */
/* Words                                                               */
/* ------------------------------------------------------------------ */

describe("the lines", () => {
  const topics = Object.keys(LINES) as Topic[];
  const all = topics.flatMap((t) => LINES[t].map((line) => ({ t, line: line as string })));
  const KNOWN = ["a", "b", "who", "one", "owner", "owner1", "blamer", "wrong", "trick", "spot", "mine", "their", "fav"];

  it("has twice the 150 it needs for the race alone, and none of them twice", () => {
    expect(RACE_TOPICS.reduce((n, t) => n + LINES[t].length, 0)).toBeGreaterThanOrEqual(290);
    expect(new Set(all.map((x) => x.line)).size).toBe(all.length);
    for (const t of TRICKS) expect(LINES[t].length).toBeGreaterThanOrEqual(20);
  });

  it("keeps them short, plain and quiet", () => {
    for (const { t, line } of all) {
      expect(line.length, line).toBeLessThanOrEqual(t === "champion" ? 46 : (SAY_TOPICS as readonly string[]).includes(t) ? 76 : 60);
      expect(line, line).not.toMatch(/[!–—;]|\.\.\.|\s\s/);
      expect(line, line).toMatch(/[.?'"]$/);
      for (const m of line.matchAll(/\{(\w*)\}/g)) expect(KNOWN, line).toContain(m[1]);
    }
  });

  it("never needs more than 90 letters, whatever people are called", () => {
    const name = "W".repeat(14);
    const two = `${name} and ${name}`;
    const words = { a: "The Big Cheese", b: "Squid Pro Quo", who: two, one: name, owner: two, owner1: name, blamer: name, wrong: name, trick: "a wrong-way sign", spot: "popcorn stand", mine: "The Big Cheese", their: "Squid Pro Quo", fav: "Cold Shoulder" };
    for (const { line } of all) expect(fill(line, words).length, line).toBeLessThanOrEqual(90);
  });

  it("leaves the numbers to the board", () => {
    for (const { line } of all) expect(line).not.toMatch(/\d+ extra/);
  });

  it("has enough promises for a whole evening, most of them for people without a racer too", () => {
    expect(LINES.promise.length).toBeGreaterThanOrEqual(24);
    expect(LINES.promise.filter((l) => !l.replace("{their}", "").includes("{")).length).toBeGreaterThanOrEqual(20);
    expect(LINES.broke.length).toBeGreaterThanOrEqual(10);
  });

  it("says whose racer it is, once, and only where there is room", () => {
    expect(owned("Lefty", ["Gran"])).toBe("Gran's Lefty");
    expect(owned("The Big Cheese", ["Mom", "Gran"])).toBe("Mom and Gran's Big Cheese");
    expect(owned("Lefty", [])).toBe("Lefty");
    expect(owned("Lefty", ["Mom", "Gran", "Bo"])).toBe("Lefty");
    expect(fill("{a} looks at the banana. The banana looks at {a}.", { a: "Lefty" }, { a: "Gran's Lefty" })).toBe("Gran's Lefty looks at the banana. The banana looks at Lefty.");
    const deck = shuffleDeck({}, seededRng(4));
    for (let i = 0; i < 40; i++) {
      const long = draw(deck, "nap", { a: "Lefty", who: "Gran", one: "Gran" }, [], { owned: { a: "Gran's Lefty" } })!;
      expect(long).toContain("Gran");
      expect(long.length).toBeLessThanOrEqual(LONGEST);
    }
    // In a hurry, something short.
    const quick = draw(shuffleDeck({}, seededRng(4)), "nap", { a: "Lefty" }, [], { most: 40, owned: { a: "Gran's Lefty" } })!;
    expect(quick).toContain("Gran's Lefty");
    expect(quick.length).toBeLessThanOrEqual(40);
  });

  it("always has a line that fits, whoever picked what", () => {
    // Topics that may come up for a racer with no fans, or with two of them.
    for (const t of RACE_TOPICS) expect(LINES[t].filter((l) => !/[{}]/.test(l.replace(/\{[ab]\}/g, ""))).length, t).toBeGreaterThanOrEqual(4);
    const deck = shuffleDeck({}, seededRng(1));
    const used: string[] = [];
    for (let i = 0; i < 60; i++) for (const t of ["pair", "stray", "caught"] as const) expect(draw(deck, t, { a: "Spike", who: "Ana and Bo", one: t === "pair" ? undefined : "Ana", trick: "a wrong-way sign", spot: "tent" }, used)).not.toMatch(/[{}]/);
  });

  it("has a bio for the whole cast, under the right names", () => {
    expect(RACERS.map((r) => r.name)).toEqual(MEMBERS.map((m) => m.name));
    expect(RACERS.map((r) => r.cast)).toEqual(MEMBERS.map((_, i) => i));
    const bios = RACERS.flatMap((r) => r.bios);
    expect(new Set(bios).size).toBe(bios.length);
    expect(bios.length).toBe(96);
    for (const b of bios) {
      expect(b.length, b).toBeLessThanOrEqual(46);
      expect(b, b).toMatch(/\.$/);
      expect(b, b).not.toMatch(/[!–—]/);
    }
    for (const c of COMMENTATORS) expect(MEMBERS[c]).toBeDefined();
  });

  it("finds the most personal thing to say", () => {
    const base: Case = { plot: { runner: "c1", trick: "nap", culprits: ["a"] }, owners: ["b"], favorite: false, won: false, gained: false, leader: null, grudges: [], blames: [], promised: null };
    const low = () => 0;
    expect(topicOf({ ...base, plot: { ...base.plot, culprits: ["a", "c"] } }, low)).toBe("pair");
    expect(topicOf({ ...base, owners: [] }, low)).toBe("stray");
    expect(topicOf({ ...base, blames: [{ by: "b", who: "c" }] }, low)).toBe("wronged");
    expect(topicOf({ ...base, blames: [{ by: "b", who: "a" }] }, low)).toBe("nailed");
    expect(topicOf({ ...base, blames: [{ by: "b", who: "a" }], promised: "b" }, low)).toBe("nailed");
    expect(topicOf({ ...base, grudges: [{ by: "a", hit: ["b"] }], won: true, promised: "b" }, low)).toBe("broke");
    expect(topicOf({ ...base, grudges: [{ by: "a", hit: ["b"] }] }, low)).toBe("again");
    expect(topicOf({ ...base, grudges: [{ by: "b", hit: ["a"] }] }, low)).toBe("revenge");
    expect(topicOf({ ...base, won: true }, low)).toBe("useless");
    expect(topicOf({ ...base, gained: true }, low)).toBe("profit");
    expect(topicOf(base, low)).toBe("caught");
  });
});

/* ------------------------------------------------------------------ */
/* Whole evenings, straight through the rules                          */
/* ------------------------------------------------------------------ */

type Style = (v: View, me: PlayerId, rng: Rng) => Fix;
const rivals = (v: View) => v.field.map((r) => r.id).filter((id) => id !== v.mine!.pick && v.backers![id].length);
const anyRival: Style = (v, _, rng) => rivals(v)[Math.floor(rng() * rivals(v).length)] ?? "nobody";
const STYLES: Record<string, Style> = {
  clean: () => "nobody",
  favorite: (v, me, rng) => (v.favorite && v.favorite !== v.mine!.pick ? v.favorite : anyRival(v, me, rng)),
  leader: (v, me, rng) => rivals(v).sort((p, q) => Math.max(...v.backers![q].map((x) => v.scores[x])) - Math.max(...v.backers![p].map((x) => v.scores[x])) || rng() - 0.5)[0] ?? "nobody",
  random: (v, me, rng) => (rng() < 0.25 ? "nobody" : anyRival(v, me, rng)),
  cautious: (v, me, rng) => (v.favorite === v.mine!.pick ? "nobody" : anyRival(v, me, rng)),
};

const FAMILY = ["Mom", "Gran", "Christopher", "Uncle Bobby", "Max", "Aunt Sue", "Dad", "Ivy", "Grandpa Joe", "Bo"];

/** One whole game without the hub, which is about a hundred times as fast. */
function quick(styles: Style[], rng: Rng, seen: Record<string, number> = {}, now = 1, look: (s: State) => void = () => undefined) {
  const seats: Seat[] = styles.map((_, i) => ({ id: `p${i}`, name: FAMILY[i], avatar: i, bot: false, connected: true, gone: false }));
  const heard: string[] = [];
  const t: Table = { now, rng, seats, options: {}, gameNo: 1, seen, clock: null, timer: () => undefined, markSeen: (ids) => void heard.push(...ids) };
  let s = rules.start(t);
  const send = (id: PlayerId, move: Move) => {
    const next = rules.move(s, id, move, t);
    if (isRefusal(next)) throw new Error(next.refused);
    s = next;
  };
  let before: number[] = [];
  for (let i = 0; i < 60 && s.phase !== "over"; i++) {
    if (s.phase === "pick") for (const p of seats) send(p.id, { type: "pick", racer: s.field[Math.floor(rng() * s.field.length)].id });
    if (s.phase === "fix") seats.forEach((p, k) => send(p.id, { type: "trip", racer: styles[k](rules.view(s, p.id, t), p.id, rng) }));
    if (s.phase === "race" && s.race === RACES) before = seats.map((p) => s.scores[p.id]);
    s = rules.timeout(s, t);
    look(s);
  }
  return { scores: seats.map((p) => s.scores[p.id]), before, heard };
}

describe("balance", () => {
  it("has no style that always wins, and leaves the last race open", () => {
    const rng = seededRng(2024);
    const names = Object.keys(STYLES);
    const wins = Object.fromEntries(names.map((n) => [n, { won: 0, played: 0 }]));
    let comeback = 0;
    let ahead = 0;
    const N = 380;
    for (let g = 0; g < N; g++) {
      const at = [0, 1, 2, 3].map(() => names[Math.floor(rng() * names.length)]);
      const { scores, before } = quick(at.map((n) => STYLES[n]), rng);
      const top = Math.max(...scores);
      const first = scores.filter((x) => x === top).length;
      at.forEach((n, i) => {
        wins[n].played++;
        if (scores[i] === top) wins[n].won += 1 / first;
      });
      if (before.some((b, i) => b === Math.min(...before) && scores[i] === top)) comeback++;
      if (before.some((b, i) => b === Math.max(...before) && scores[i] === top)) ahead++;
    }
    for (const n of names) {
      const share = wins[n].won / wins[n].played;
      expect(share, `${n} wins ${Math.round(share * 100)}%`).toBeGreaterThan(0.18);
      expect(share, `${n} wins ${Math.round(share * 100)}%`).toBeLessThan(0.32);
    }
    expect(comeback / N).toBeGreaterThan(0.14);
    expect(ahead / N).toBeLessThan(0.65);
  }, 60_000);

  it("pays about the same for behaving among cheats as for cheating among saints", () => {
    const rng = seededRng(77);
    for (const n of [4, 8]) {
      const share = (one: Style, rest: Style[], games: number) => {
        let won = 0;
        for (let g = 0; g < games; g++) {
          const { scores } = quick(Array.from({ length: n }, (_, i) => (i === g % n ? one : rest[i % rest.length])), rng);
          const top = Math.max(...scores);
          if (scores[g % n] === top) won += 1 / scores.filter((x) => x === top).length;
        }
        return (won / games) * n;
      };
      // 1 is a fair share.
      const saint = share(STYLES.clean, [anyRival, STYLES.favorite, STYLES.leader], 500);
      const cheat = share(anyRival, [STYLES.clean], 500);
      for (const [who, x] of [["saint", saint], ["cheat", cheat]] as const) {
        expect(x, `a lone ${who} among ${n}`).toBeGreaterThan(0.72);
        expect(x, `a lone ${who} among ${n}`).toBeLessThan(1.45);
      }
    }
  }, 60_000);

  it("names people when something happens to their racer, and leaves time to read it", () => {
    const rng = seededRng(8);
    let trips = 0;
    let named = 0;
    let lines = 0;
    let quick20 = 0;
    for (let g = 0; g < 60; g++) {
      quick([STYLES.favorite, STYLES.random, STYLES.cautious, STYLES.leader], rng, {}, 1, (s) => {
        if (s.phase === "race" && s.run) {
          const T = raceTimes(s.run);
          for (const f of s.run.falls) {
            if (f.kind === "slip") continue;
            trips++;
            const line = s.said.find((x) => Math.abs(x.at - T.at(f.at + TOLD)) < 0.02);
            if (line && FAMILY.slice(0, 4).some((name) => line.text.includes(name))) named++;
          }
          s.said.forEach((x, i) => {
            lines++;
            expect(x.text.length, x.text).toBeLessThanOrEqual(LONGEST);
            if (x.text.length / ((s.said[i + 1]?.at ?? T.end) - x.at) > 20.5) quick20++;
          });
        }
        if (s.phase === "replay" && s.replay) {
          const { length, lines: from, clips } = replayTimes(s.replay.clips.length);
          s.replay.clips.forEach((c, i) => expect(c.line.length / (clips[i] + length - from[i]), c.line).toBeLessThan(28));
        }
      });
    }
    expect(trips).toBeGreaterThan(200);
    expect(named / trips).toBeGreaterThan(0.75);
    expect(quick20 / lines).toBeLessThan(0.05);
  });

  it("doesn't say the same thing twice over the races of a whole evening", () => {
    for (let evening = 1; evening <= 5; evening++) {
      const rng = seededRng(evening);
      const seen: Record<string, number> = {};
      const said: string[] = [];
      for (let game = 1; game <= 4; game++) {
        const { heard } = quick([STYLES.favorite, STYLES.random, STYLES.cautious, STYLES.leader], rng, seen, game);
        for (const id of heard) seen[id] = game;
        said.push(...heard.filter((id) => (RACE_TOPICS as readonly string[]).includes(id.split(".")[0])));
      }
      const twice = said.filter((id, i) => said.indexOf(id) !== i);
      expect(said.length).toBeGreaterThan(60);
      expect(twice).toEqual([]);
    }
  });
});

describe("the picture of a race", () => {
  const races = Array.from({ length: 60 }, (_, i) => {
    const n = 4 + (i % 3);
    const trips = field(n)
      .slice(0, i % 4)
      .map((r, k) => ({ runner: r.id, trick: TRICKS[(i + k) % 3] }));
    const course = COURSES[i % 3];
    const run = runRace(field(n, 0, n - 1), trips, course, seededRng(i + 1));
    const ids = field(n).map((r) => r.id);
    return { run, ids, stage: direct(ids, run, course, 4 + (i % 7)) };
  });
  const STEP = 1 / 30;

  it("never has anybody or the camera jump", () => {
    for (const { stage, ids } of races.slice(0, 24)) {
      const far = { cam: 0, x: 0, y: 0 };
      let was = { cam: stage.cam(0), places: ids.map((id) => stage.place(id, 0)) };
      for (let t = STEP; t < stage.times.end; t += STEP) {
        const is = { cam: stage.cam(t), places: ids.map((id) => stage.place(id, t)) };
        far.cam = Math.max(far.cam, Math.abs(is.cam - was.cam));
        is.places.forEach((p, i) => {
          far.x = Math.max(far.x, Math.abs(p.x - was.places[i].x));
          far.y = Math.max(far.y, Math.abs(p.y - was.places[i].y));
        });
        was = is;
      }
      expect(far.cam).toBeLessThan(22);
      expect(far.x).toBeLessThan(50);
      expect(far.y).toBeLessThan(24);
    }
  });

  it("goes downhill at night, and is level again when the owners' faces count", () => {
    for (const { run, stage } of races.filter((_, i) => COURSES[i % 3].hill)) {
      const steepest = Math.max(...Array.from({ length: Math.ceil(stage.times.end * 10) }, (_, i) => stage.slope(i / 10)));
      expect(steepest).toBeGreaterThan(2.9);
      expect(stage.slope(stage.times.at(run.second))).toBeLessThan(0.1);
    }
  });

  it("keeps somebody who gets lost near the finish off the owners' planks", () => {
    let late = 0;
    for (let i = 0; i < 200; i++) {
      const run = runRace(field(4, 0), field(4).slice(0, 3).map((r) => ({ runner: r.id, trick: "wrong" })), COURSES[0], seededRng(i + 1));
      const { stand, place, times } = direct(["c0", "c1", "c2", "c3"], run, COURSES[0], 4);
      for (const f of run.falls)
        for (let t = times.at(f.at); t < times.at(f.until); t += STEP) {
          const p = place(f.runner, t);
          if (!p.strayed) continue;
          expect(p.x).toBeLessThan(stand.x - stand.half - 60);
          if (f.spot > 85) late++;
        }
    }
    expect(late).toBeGreaterThan(0);
  });

  it("keeps whoever is in front in the picture, and shows who won before anybody says so", () => {
    for (const { run, stage, ids } of races) {
      const { times } = stage;
      const along = (id: string, t: number) => stage.place(id, t, true).x - stage.lanes[id].dx;
      for (let t = 0; t < times.end; t += 0.25) {
        const front = Math.max(...ids.map((id) => stage.place(id, t, true).x)) - stage.cam(t);
        expect(front).toBeGreaterThan(200);
        expect(front).toBeLessThan(1216);
      }
      for (const id of ids) if (id !== run.order[0]) expect(along(run.order[0], times.called)).toBeGreaterThan(along(id, times.called));
    }
  });

  it("stops every piece of tape just before the fall, with the glove still out, and then runs on to the end of it", () => {
    expect(reachAt(TAPE.to)).toBeGreaterThan(0.95);
    for (const { run, stage } of races) {
      const clips = run.falls.flatMap((f) => (f.kind === "slip" ? [] : [{ at: f.at, trick: f.kind }]));
      const { names, length, clips: starts, coda } = replayTimes(clips.length);
      const after = punchAfter(clips.length);
      clips.forEach((c, i) => {
        const fell = stage.times.at(c.at);
        for (const calm of [false, true]) expect(tapeAt(stage.times, clips, names[i], calm)).toBeCloseTo(fell + TAPE.to, 5);
        if (after === null) return;
        expect(tapeAt(stage.times, clips, names[i] + after)).toBeCloseTo(fell + TAPE.to, 5);
        expect(tapeAt(stage.times, clips, names[i] + after + PUNCH_SECONDS)).toBeCloseTo(fell + PUNCH[c.trick], 5);
        // And everybody gets to look at it.
        expect(starts[i] + length - names[i] - after - PUNCH_SECONDS).toBeGreaterThan(0.35);
      });
      // Calm mode doesn't rewind. It stays with the finish and then fades to the first piece.
      for (let t = 0; t < (starts[0] ?? coda); t += 0.2) expect(tapeAt(stage.times, clips, t, true)).toBe(stage.times.end);
    }
    expect([1, 2, 3, 4, 5, 6].map((n) => punchAfter(n) !== null)).toEqual([true, true, true, true, false, false]);
  });

  it("takes everybody else's flag down for a trip, and leaves only the winner's in the end", () => {
    for (const { run, ids, stage } of races) {
      const { times } = stage;
      for (const f of run.falls) {
        if (f.kind === "slip") continue;
        // The glove is there and hasn't let go yet.
        const t = times.at(f.at) + GLOVE.there;
        const star = stage.star(t);
        if (run.falls.every((x) => x === f || x.kind === "slip" || Math.abs(times.at(x.at) - times.at(f.at)) > 3)) expect(star).toBe(f.runner);
        for (const id of ids) if (star) expect(stage.flag(id, t), `${id} while ${star} is tripped`).toBe(id === star ? 1 : 0);
      }
      expect(ids.filter((id) => stage.flag(id, times.end) > 0)).toEqual([run.order[0]]);
      expect(ids.every((id) => stage.flag(id, 0) === 1)).toBe(true);
    }
  });

  it("puts scenery with nothing to hide at the back, and none of it near the start", () => {
    for (const { stage } of races) {
      const innocent = stage.traps.filter((t) => !t.plot);
      expect(innocent.length).toBeGreaterThan(0);
      for (const t of innocent) {
        expect(t.lane.i).toBe(0);
        expect((t.x - t.lane.dx) / PER).toBeGreaterThanOrEqual(30);
      }
    }
  });

  it("is a row of still pictures in calm mode, with every glove, every fall and the finish among them", () => {
    for (const { run, stage } of races) {
      const { times } = stage;
      const shown: { show: number; from: number; to: number }[] = [];
      for (let t = 0; t < times.end; t += STEP) {
        const { show, seen } = stage.still(t);
        expect(seen).toBeGreaterThanOrEqual(0);
        const was = shown.at(-1);
        if (was?.show === show) was.to = t;
        else {
          // One only makes room for the next when nobody can see it.
          if (was) expect(seen).toBeLessThan(0.35);
          shown.push({ show, from: t, to: t });
        }
      }
      for (const p of shown) expect(p.to - p.from, `picture at ${p.from}`).toBeGreaterThan(0.7);
      for (const p of shown.slice(0, -1)) expect(p.to - p.from).toBeLessThan(4.2);
      expect(shown.at(-1)!.show).toBe(times.end);
      const pictures = (from: number, to: number) => shown.some((p) => p.show >= from && p.show <= to);
      for (const f of run.falls) {
        if (f.kind === "slip") continue;
        const at = times.at(f.at);
        expect(pictures(at + GLOVE.there, at + GLOVE.back), "the glove").toBe(true);
        expect(pictures(at + 0.8, times.at(f.until)), "the fall").toBe(true);
      }
    }
  });
});

describe("the picture on the tape", () => {
  const people = Array.from({ length: 10 }, (_, i) => `p${i + 1}`);
  const promises = LINES.promise.map((l) => fill(l, { their: "Grandma Jo's Paige Turner", mine: "Christopher's Bad Apple" }));

  it("has room for every culprit, every owner and every sign", () => {
    for (let culprits = 1; culprits <= 9; culprits++)
      for (let owners = 1; owners + culprits <= 10; owners++)
        for (let wrong = 0; wrong <= Math.min(2, owners); wrong++)
          for (const right of [false, true]) {
            if (wrong + Number(right) > owners) continue;
            const bad = people.slice(0, culprits);
            const own = people.slice(culprits, culprits + owners);
            const innocent = people.slice(culprits + owners).slice(0, wrong);
            const who = [...(right ? [bad[0]] : []), ...innocent];
            const cast = lineup({ culprits: bad, blames: who.map((w, i) => ({ by: own[i], who: w })), promise: null }, own);
            const note = `${culprits} culprits, ${owners} owners, blamed ${who.join(" and ") || "nobody"}`;
            expect(cast.owners.map((o) => o.id), note).toEqual(own);
            if (who.length) expect(cast.accused.length, note).toBeGreaterThan(0);
            // If only one of them fits, it is somebody who didn't do it.
            if (innocent.length) expect(cast.accused[0].right, note).toBe(false);
            const crowd = [...cast.owners, ...cast.accused];
            for (const a of cast.accused) {
              expect(a.x + paperOf(a.size) / 2, note).toBeLessThan(EDGE);
              for (const other of crowd) if (other.id !== a.id) expect(Math.abs(other.x - a.x), note).toBeGreaterThan(other.size * 0.3 + paperOf(a.size) / 2);
            }
            for (const o of crowd) expect(o.x + o.size * 0.36, note).toBeLessThanOrEqual(EDGE + 1);
            const last = cast.culprits.at(-1)!;
            if (culprits < 5) expect(crowd[0].x - last.x, note).toBeGreaterThan(crowd[0].size * 0.3 + last.size * 0.35);
            // The usual table: two on one racer who don't agree about it.
            if (culprits === 1 && owners === 2 && who.length === 2) {
              expect(cast.accused).toHaveLength(2);
              expect(crowd[0].size).toBeGreaterThan(140);
            }
          }
  });

  it("keeps a promise inside the frame, with its point over whoever was given it", () => {
    for (const line of promises)
      for (let owners = 1; owners <= 5; owners++) {
        const own = people.slice(1, 1 + owners);
        const cast = lineup({ culprits: ["p1"], blames: [], promise: { to: own.at(-1)!, line } }, own);
        for (const o of cast.owners) {
          const { x, half, tail } = bubbleOver(line, o);
          expect(x + half, line).toBeLessThanOrEqual(EDGE + 0.01);
          expect(x + tail, line).toBeCloseTo(o.x, 5);
          expect(tail).toBeLessThan(half - 20);
        }
      }
  });
});

describe("a line on two rows", () => {
  const plain = (rows: string[]) => rows.map((r) => r.replaceAll("\u00a0", " "));
  const known = ["The Big Cheese", "Grandma Jo", "Grandpa Bill", "Big Cheese", "Christopher", "Bad Apple"];

  it("breaks between two sentences if it can", () => {
    expect(plain(cut("Excuse me. Excuse me. Sorry."))[0]).toMatch(/\.$/);
    expect(plain(cut("Grandma Jo said it was Grandpa Bill. It was Grandpa Bill.", known))).toEqual(["Grandma Jo said it was Grandpa Bill.", "It was Grandpa Bill."]);
  });

  it("never breaks a name in two", () => {
    const line = "Grandma Jo and Christopher's Bad Apple is the favorite.";
    for (const row of plain(cut(line, known))) expect(row).not.toMatch(/(Bad|Grandma|^Apple.*)$/);
    expect(plain(cut(line, known)).join(" ")).toBe(line);
    // Unless there is no other way to get it on the screen.
    expect(cut("Hello there", ["Hello there"])).toHaveLength(2);
  });
});

/* ------------------------------------------------------------------ */
/* Without a TV                                                        */
/* ------------------------------------------------------------------ */

const bar = (people: number, seed = 5) => new TestTable(pocketMeta(meta)!, rules, { people, bots: 0, seed, pocket: true });
/** What somebody's phone shows when it is all there is. */
const pocket = (t: TestTable, me: string, calm = false): string => {
  const wire = t.view(me);
  const who = (id: string) => wire.seats.find((s) => s.id === id)!;
  const table = { ...wire, code: "ABCD", who, gameNo: 1, over: t.over, serverNow: () => t.now, calm } as unknown as TableView;
  return renderToStaticMarkup(createElement(Pocket, { view: wire.view as View, tv: view(t, null), table, me: who(me), send: async () => ({ ok: true as const }), busy: false }));
};
/** The words on it, without the ones in drawings. */
const wordsOn = (html: string): string => html.replace(/<svg[\s\S]*?<\/svg>/g, " ").replace(/<[^>]+>/g, " ").replaceAll("&#x27;", "'").replace(/\s+/g, " ");
const seconds = (t: TestTable) => t.table.clock && t.table.clock.total / 1000;

describe("at a bar, without a TV", () => {
  it("is for up to eight, and never speaks of a TV", () => {
    const alone = pocketMeta(meta)!;
    expect(alone.players).toMatchObject({ min: 2, max: 8 });
    expect(alone.howto.length).toBeLessThanOrEqual(5);
    for (const line of [alone.tagline, ...alone.howto]) {
      expect(line).not.toMatch(/\bTV\b|screen/i);
      expect(line.length).toBeLessThanOrEqual(90);
    }
  });

  it("shows who picked whom first, and then gives people time to talk", () => {
    const t = bar(4);
    pick(t, { p1: 0, p2: 1, p3: 1, p4: 2 });
    to(t, "deal");
    expect(t.table.clock).toMatchObject({ total: 6200, steady: true });
    t.pass();
    expect(state(t).phase).toBe("talk");
    // A picture to read: the hub leaves it up for longer and asks everybody to carry on.
    expect(t.table.clock).toMatchObject({ reading: true });
    expect(rules.waiting(state(t))).toEqual([]);
    for (const id of ["p1", "p2", "p3", "p4"]) {
      const { to: whom, line } = view(t, id).mine!.say!;
      const words = wordsOn(pocket(t, id));
      expect(words).toContain(line);
      expect(words).toContain(t.view(id).seats.find((x) => x.id === whom)!.name);
      expect(JSON.stringify(view(t, null))).not.toContain(line);
    }
    t.pass();
    expect(state(t).phase).toBe("fix");
  });

  it("goes straight on if nobody has anybody to talk to", () => {
    const t = new TestTable(pocketMeta(meta)!, rules, { people: 1, bots: 2, seed: 4, pocket: true });
    pick(t, { p1: 0 });
    to(t, "deal");
    expect(state(t).say).toEqual({});
    t.pass();
    expect(state(t).phase).toBe("fix");
  });

  it("leaves everything as it was for a room with a TV", () => {
    const t = table(4);
    const clocks: Record<string, number | null> = {};
    for (let i = 0; i < 200 && !t.over; i++) {
      clocks[`${state(t).phase}${state(t).race === 1 ? "" : "+"}`] ??= seconds(t);
      expect(state(t).phase).not.toBe("talk");
      if (!t.answer()) t.pass();
    }
    expect(clocks).toMatchObject({ pick: 22, "pick+": 14, deal: 10, lock: 1, fix: 20, "fix+": 14, points: SHOW.points });
    const short = bar(4);
    const alone: Record<string, number | null> = {};
    for (let i = 0; i < 200 && !short.over; i++) {
      alone[`${state(short).phase}${state(short).race === 1 ? "" : "+"}`] ??= seconds(short);
      if (!short.answer()) short.pass();
    }
    // The show itself is the same on both: the race and the tape take as long as they take.
    expect(alone).toMatchObject({ pick: 25, "pick+": 18, deal: 6.2, talk: 16, lock: 1.5, fix: 25, "fix+": 18, points: 16 });
    expect(Object.keys(alone).filter((k) => !k.startsWith("talk")).sort()).toEqual(Object.keys(clocks).sort());
  });

  it("has nobody shout past the people next to them", () => {
    for (let seed = 1; seed <= 40; seed++) {
      const t = bar(8, seed);
      t.answer();
      to(t, "deal");
      const row = t.view(null).seats.map((s) => s.id);
      expect(Object.keys(state(t).say)).toHaveLength(8);
      for (const [me, { to: whom }] of Object.entries(state(t).say)) expect([1, 2]).toContain(Math.abs(row.indexOf(me) - row.indexOf(whom)));
    }
  });

  it("shows nothing of a trip once it is chosen, and has the windows elsewhere on every phone", () => {
    const t = bar(6);
    pick(t, { p1: 0, p2: 1, p3: 2, p4: 2, p5: 3, p6: 1 });
    to(t, "fix");
    const order = (id: string) => [...pocket(t, id).matchAll(/data-testid="trip-([^"]+)"/g)].map((m) => m[1]);
    const before = order("p5");
    expect(new Set(["p1", "p2", "p3", "p4", "p5", "p6"].map((id) => order(id).indexOf("nobody"))).size).toBeGreaterThan(1);
    expect(before).not.toContain(state(t).picks.p5);
    const [target] = before.filter((id) => id !== "nobody");
    t.move("p5", { type: "trip", racer: target });
    expect(order("p5")).toEqual(before);
    const html = pocket(t, "p5");
    // It takes a thumb on the wood to see it again, and then it is small.
    expect(html).toContain('data-testid="peek"');
    expect(html).not.toContain('data-testid="secret"');
    expect(html).not.toMatch(/class="fix-p-holes"[^>]*data-open/);
    for (const id of ["p1", "p2", "p3", "p4", "p6"]) expect(JSON.stringify(view(t, id))).toBe(JSON.stringify(view(t, id)).replaceAll(`"trip":"${target}"`, ""));
  });

  it("draws every moment of a whole game for everybody, also in calm mode, and says YOU to whoever did it", () => {
    for (const people of [2, 3, 5, 8]) {
      const t = bar(people, people);
      const seen = new Set<string>();
      let you = 0;
      for (let i = 0; i < 300 && !t.over; i++) {
        seen.add(state(t).phase);
        for (const id of ["p1", `p${people}`]) for (const calm of [false, true]) expect(pocket(t, id, calm).length).toBeGreaterThan(200);
        if (state(t).phase === "replay")
          for (const clip of view(t, null).replay!.clips) {
            you += clip.culprits.length;
            expect(clip.culprits.length).toBeGreaterThan(0);
          }
        if (!t.answer()) t.pass();
      }
      expect(t.over).toBe(true);
      expect([...seen].sort()).toEqual(["deal", "fix", "lock", "pick", "points", "race", "replay", "talk"]);
      expect(you).toBeGreaterThan(0);
      const last = wordsOn(pocket(t, "p1"));
      const top = t.table.results!.places.find((p) => p.place === 1)!;
      if (t.table.results!.places.filter((p) => p.place === 1).length === 1) expect(last).toContain(top.id === "p1" ? "You" : t.view(null).seats.find((s) => s.id === top.id)!.name);
      expect(last).not.toMatch(/undefined|NaN|\[object/);
    }
  });

  it("has a picture for a race that nobody wanted", () => {
    const t = bar(3);
    t.pass();
    t.pass();
    expect(state(t).phase).toBe("points");
    expect(t.table.clock).toMatchObject({ steady: true });
    expect(wordsOn(pocket(t, "p1"))).toContain("No race");
  });
});

describe("the signs on the phones", () => {
  const seat = (id: string, more: Partial<Seat> = {}): Seat => ({ id, name: id, avatar: 0, bot: false, connected: true, gone: false, ...more }) as Seat;
  const row = [seat("a"), seat("b"), seat("c", { gone: true }), seat("d"), seat("e", { bot: true })];

  it("point to the stool where somebody sits, and nowhere for whoever sits nowhere", () => {
    expect(wayTo(row, "b", "a")).toBe("left");
    expect(wayTo(row, "b", "d")).toBe("right");
    expect(wayTo(row, "a", "a")).toBeNull();
    expect(wayTo(row, "a", "c")).toBeNull();
    expect(wayTo(row, "a", "e")).toBeNull();
  });

  it("say whose racer it is from where I sit", () => {
    const names: Record<string, string> = { a: "Grandma Jo", b: "Aunt Theresa", d: "Christopher", f: "Maximilian" };
    const table = { seats: Object.entries(names).map(([id, name]) => seat(id, { name })), who: (id: string) => seat(id, { name: names[id] }) } as unknown as TableView;
    expect(ownedBy(table, "a", "The Big Cheese", [])).toEqual({ name: "The Big Cheese" });
    expect(ownedBy(table, "a", "The Big Cheese", ["a"])).toEqual({ over: "Your", name: "Big Cheese" });
    expect(ownedBy(table, "a", "Lefty", ["b"])).toEqual({ over: "Aunt Theresa's", name: "Lefty" });
    expect(ownedBy(table, "a", "Lefty", ["b", "a"])).toEqual({ over: "Yours and Theresa's", name: "Lefty" });
    expect(ownedBy(table, "a", "Lefty", ["b", "d", "f"])).toEqual({ name: "Lefty" });
    expect(named(table, "a", ["b", "a"])).toBe("You and Aunt Theresa");
    expect(named(table, "a", ["b", "d", "f"], true)).toBe("Theresa and 2 others");
  });

  it("keep their order for as long as they are up, and differ from phone to phone", () => {
    const list = ["r1", "r2", "r3", "r4", "r5", "nobody"];
    expect(shuffledFor(list, "p1:1")).toEqual(shuffledFor(list, "p1:1"));
    expect([...shuffledFor(list, "p1:1")].sort()).toEqual([...list].sort());
    const first = Array.from({ length: 200 }, (_, i) => shuffledFor(list, `p${i % 8}:${i}`).indexOf("nobody"));
    for (let place = 0; place < 6; place++) expect(first.filter((x) => x === place).length).toBeGreaterThan(12);
  });

  it("are as large as fits, and never larger", () => {
    for (const text of ["Lefty", "Grandma Jo and Christopher's Squid Pro Quo is the favorite.", "Who tripped Wilhelmina's Banana Split?"])
      for (const width of [120, 250, 366]) {
        const size = sizeFor(text, width, 2, 0.2, 2);
        expect(size).toBeLessThanOrEqual(2);
        expect(sizeFor(text, width, 1, 0.2, 2)).toBeLessThanOrEqual(size);
        expect(ems(text) * size * 16).toBeLessThanOrEqual(width * 2);
      }
  });

  it("stand in rows inside the phone, with an unfinished row in the middle", () => {
    for (const h of [440, 500, 607, 700])
      for (let n = 1; n <= 8; n++) {
        const columns = columnsFor(n, h - 120, 60);
        const spots = cells(n, 100, h - 14, columns);
        expect(spots).toHaveLength(n);
        for (const c of spots) {
          expect(c.x - c.w / 2).toBeGreaterThanOrEqual(0);
          expect(c.x + c.w / 2).toBeLessThanOrEqual(W);
          expect(c.y + c.h / 2).toBeLessThanOrEqual(h - 14 + 0.01);
          expect(Math.min(c.w, c.h)).toBeGreaterThan(48);
        }
        const rest = n % columns;
        if (rest) expect(spots.slice(-rest).reduce((sum, c) => sum + c.x, 0) / rest).toBeCloseTo(W / 2, 5);
      }
  });
});

describe("the race on an upright phone", () => {
  const races = Array.from({ length: 48 }, (_, i) => {
    const n = 4 + (i % 3);
    const trips = field(n)
      .slice(0, i % 5)
      .map((r, k) => ({ runner: r.id, trick: TRICKS[(i + k) % 3] }));
    const course = COURSES[i % 3];
    const run = runRace(field(n, 0, n - 1), trips, course, seededRng(i + 1));
    const ids = field(n).map((r) => r.id);
    const h = [500, 607, 700][Math.floor(i / 3) % 3];
    return { run, ids, h, course, stage: directPhone(ids, run, course, h) };
  });
  const STEP = 1 / 30;
  /** Where on the glass something along the track is. */
  const onGlass = (stage: (typeof races)[number]["stage"], x: number, y: number, t: number) => {
    const [k, eye] = [stage.zoom(t), stage.eye(t)];
    return { x: eye.x + (x - stage.cam(t) - eye.x) * k, y: eye.y + (y - eye.y) * k };
  };

  it("is the race the others see: same times, same looks, same winner", () => {
    for (const { stage, run, ids, course } of races) {
      const tv = direct(ids, run, course, 4);
      expect(JSON.stringify(stage.times)).toBe(JSON.stringify(tv.times));
      expect(stage.changes).toEqual(tv.changes);
      for (let t = 0; t < stage.times.end; t += 0.7) for (const id of ids) expect([stage.look(id, t), stage.flag(id, t)]).toEqual([tv.look(id, t), tv.flag(id, t)]);
    }
  });

  it("has every lane on the dirt, and whoever is nearer in front and larger", () => {
    for (const h of [440, 500, 607, 700])
      for (let n = 4; n <= 6; n++) {
        const ground = raceGround(h);
        const lanes = phoneLanes(n, h);
        lanes.forEach((l, i) => {
          expect(l.y).toBeGreaterThan(ground.far);
          expect(l.y).toBeLessThan(ground.near);
          if (i) expect(l.size).toBeGreaterThan(lanes[i - 1].size);
          // A face, not a marker.
          expect(l.size).toBeGreaterThan(80);
        });
        expect(phoneShot(n, h).lanes).toEqual(lanes);
      }
  });

  it("never has the camera jump", () => {
    for (const { stage } of races.slice(0, 30)) {
      let was = { x: stage.cam(0), k: stage.zoom(0) };
      for (let t = STEP; t < stage.times.end; t += STEP) {
        const is = { x: stage.cam(t), k: stage.zoom(t) };
        expect(Math.abs(is.x - was.x)).toBeLessThan(26);
        expect(Math.abs(is.k - was.k)).toBeLessThan(0.03);
        expect(is.k).toBeGreaterThanOrEqual(0.999);
        was = is;
      }
    }
  });

  it("has every victim and the hedge with the glove in the picture when it happens", () => {
    let trips = 0;
    for (const { stage, run } of races)
      for (const f of run.falls) {
        if (f.kind === "slip") continue;
        trips++;
        const t = stage.times.at(f.at);
        const lane = stage.lanes[f.runner];
        const them = onGlass(stage, stage.along(f.runner, t) + lane.dx, lane.y, t);
        const hedge = onGlass(stage, stage.along(f.runner, t) + lane.dx + 1.35 * lane.size, lane.y, t);
        expect(them.x - lane.size * 0.3, `${f.kind} at ${f.at}`).toBeGreaterThan(-20);
        expect(hedge.x, `${f.kind} at ${f.at}`).toBeLessThan(W);
        expect(them.y).toBeLessThan(stage.ground.near + 6);
      }
    expect(trips).toBeGreaterThan(60);
  });

  it("ends on whoever won, close up, below what is said about it", () => {
    for (const { stage, run } of races) {
      const t = stage.times.end - 0.1;
      const lane = stage.lanes[run.order[0]];
      const feet = onGlass(stage, stage.along(run.order[0], t) + lane.dx, lane.y, t);
      expect(feet.x).toBeGreaterThan(W * 0.35);
      expect(feet.x).toBeLessThan(W * 0.7);
      expect(feet.y - lane.size * 1.1 * stage.zoom(t)).toBeGreaterThan(70);
      expect(feet.y).toBeLessThan(stage.ground.near);
      expect(stage.zoom(t)).toBeGreaterThan(1.25);
    }
  });
});

describe("the tape on an upright phone", () => {
  const people = Array.from({ length: 8 }, (_, i) => `p${i + 1}`);

  it("has room for every crowd of up to eight", () => {
    for (const h of [440, 500, 607, 700])
      for (const trick of TRICKS)
        for (let culprits = 1; culprits <= 8; culprits++)
          for (let owners = 0; owners + culprits <= 8; owners++)
            for (const blamed of [null, people[0], people[7]]) {
              if (blamed && !owners) continue;
              const bad = people.slice(0, culprits);
              const own = people.slice(culprits, culprits + owners);
              const set = tapeStage({ trick, culprits: bad, blames: blamed ? [{ by: own[0], who: blamed }] : [], promise: null }, own, h);
              const note = `${culprits} culprits, ${owners} owners, ${blamed} blamed, ${trick}, ${h} high`;
              expect(set.culprits.map((c) => c.id), note).toEqual(bad);
              expect(set.owners.map((c) => c.id), note).toEqual(own);
              for (const o of [...set.owners, ...set.accused]) {
                expect(o.x - o.size * 0.32, note).toBeGreaterThanOrEqual(0);
                expect(o.x + o.size * 0.32, note).toBeLessThanOrEqual(W);
              }
              for (const c of set.culprits) {
                expect(c.x + c.size * 0.42, note).toBeLessThanOrEqual(W);
                // In the close picture all of them are on the phone, faces and feet.
                const [x, y] = [set.close.x + c.x * set.close.k, set.close.y + c.y * set.close.k];
                expect(x - c.size * 0.36 * set.close.k, note).toBeGreaterThan(-1);
                expect(x + c.size * 0.36 * set.close.k, note).toBeLessThan(W + 1);
                expect(y, note).toBeLessThan(h);
                expect(y - c.size * set.close.k, note).toBeGreaterThan(90);
              }
              expect(set.close.k, note).toBeGreaterThan(0.9);
              if (set.accused.length) expect(set.accused[0].right, note).toBe(bad.includes(blamed!));
            }
  });

  it("leaves room for the fall between the names and the heads in front, on every phone", () => {
    for (const h of [500, 607, 700])
      for (let n = 1; n <= 4; n++) {
        const own = people.slice(n, 8).slice(0, 2);
        const set = (trick: (typeof TRICKS)[number]) => tapeStage({ trick, culprits: people.slice(0, n), blames: [], promise: null }, own, h);
        const { rest, floor, size, victim, owners } = set("banana");
        const feet = rest.y + floor * rest.k;
        // At the top of the jump, 0.63 of their height above the ground, the face is still below the signs.
        const signs = [0, 129, 176, 222, 166][n];
        expect(feet - size * rest.k * 1.25, `${n} on ${h}`).toBeGreaterThan(signs);
        expect(feet, `${n} on ${h}`).toBeLessThanOrEqual(owners[0].y - owners[0].size * 0.9);
        // Whoever lies down ends up on the phone too, head and pillow and all.
        const nap = set("nap");
        expect(nap.rest.x + (victim - size * 1.2) * nap.rest.k).toBeGreaterThanOrEqual(-0.01);
        for (const c of nap.culprits) expect(nap.rest.x + (c.x + c.size * 0.5) * nap.rest.k).toBeLessThanOrEqual(W);
      }
  });
});
