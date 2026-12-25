import { describe, expect, it } from "vitest";
import { MEMBERS } from "@/components/cast/members";
import { seededRng, type Rng } from "@/game/rng";
import { draw, fill, LONGEST, shuffleDeck, topicOf, type Case } from "@/games/fix-is-in/commentary";
import { LINES, RACE_TOPICS, SAY_TOPICS, type Topic } from "@/games/fix-is-in/content/lines";
import { COMMENTATORS, RACERS } from "@/games/fix-is-in/content/racers";
import { COURSES, crossing, fieldSize, owned, payout, plots, posAt, PRIZE, raceTimes, RACES, replayTimes, runRace, TRICKS, TUNE, type Fix, type Starter } from "@/games/fix-is-in/engine";
import meta from "@/games/fix-is-in/meta";
import rules, { type Move, type State, type View } from "@/games/fix-is-in/rules";
import { isRefusal, type PlayerId, type Seat, type Table } from "@/hub/contract";
import { TestTable } from "../hub/harness";

const table = (people: number, seed = 5) => new TestTable(meta, rules, { people, bots: 0, seed });
const state = (t: TestTable) => t.table.state as State;
const view = (t: TestTable, who: string | null) => t.view(who).view as View;
/** Lets the clocks run until a phase comes up. */
const to = (t: TestTable, phase: State["phase"]) => {
  for (let i = 0; i < 40 && state(t).phase !== phase; i++) t.pass();
  expect(state(t).phase).toBe(phase);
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

  it("shows the whole replay in under 27 seconds, and every name long enough to read what's under it", () => {
    for (let n = 0; n <= 6; n++) {
      const t = replayTimes(n);
      expect(t.clips).toHaveLength(n);
      expect(t.end).toBeLessThan(27);
      t.names.forEach((at, i) => expect((t.clips[i + 1] ?? t.coda) - at).toBeGreaterThan(n <= 3 ? 3 : 2));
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

  it("lets somebody without a racer trip others, for nothing", () => {
    const t = table(3);
    pick(t, { p1: 0, p2: 1 });
    to(t, "fix");
    trip(t, { p3: 0 });
    to(t, "points");
    expect(state(t).scores.p3).toBe(0);
    expect(state(t).deeds[0].culprits).toEqual(["p3"]);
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
  }, 20_000);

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
  }, 30_000);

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
            const line = s.said.find((x) => Math.abs(x.at - T.at(f.at + 0.35)) < 0.02);
            if (line && FAMILY.slice(0, 4).some((name) => line.text.includes(name))) named++;
          }
          s.said.forEach((x, i) => {
            lines++;
            expect(x.text.length, x.text).toBeLessThanOrEqual(LONGEST);
            if (x.text.length / ((s.said[i + 1]?.at ?? T.end) - x.at) > 20.5) quick20++;
          });
        }
        if (s.phase === "replay" && s.replay) {
          const { length, names, clips } = replayTimes(s.replay.clips.length);
          s.replay.clips.forEach((c, i) => expect(c.line.length / (clips[i] + length - names[i]), c.line).toBeLessThan(25));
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
