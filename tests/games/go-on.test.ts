import { describe, expect, it } from "vitest";
import { seededRng, type Rng } from "@/game/rng";
import { SUBJECTS, textOf } from "@/games/go-on/content";
import { COMPLIMENTS, cue, LATE_FROM, QUESTIONS } from "@/games/go-on/cues";
import { drawDeck } from "@/games/go-on/deck";
import * as E from "@/games/go-on/engine";
import { createGrip, createKnob } from "@/games/go-on/knob";
import meta from "@/games/go-on/meta";
import rules, { type Move, type State, type View } from "@/games/go-on/rules";
import { script } from "@/games/go-on/show";
import { at, couch as sofa, creepCalm, flagSize, plant, takenOff, WINGS } from "@/games/go-on/stage";
import { createThumb, type Moment } from "@/games/go-on/thumb";
import { breakLine, idleLine, LOCKED_LINE, pickLine, RULE, stageLine, verdictLine, type Turn } from "@/games/go-on/words";
import { extendTable, pauseTable, resumeTable, returnTable } from "@/hub/table";
import { TestTable } from "../hub/harness";

const table = (people: number, seed = 5, options = {}) => new TestTable(meta, rules, { people, seed, options });
const state = (t: TestTable) => t.table.state as State;
const view = (t: TestTable, who: string | null) => t.view(who).view as View;
const couch = (t: TestTable) => t.people.filter((p) => !p.gone && p.id !== state(t).talker).map((p) => p.id);

/** Lets time go by, clocks that run out on the way included. */
function wait(t: TestTable, seconds: number) {
  const until = t.now + seconds * 1000;
  while (t.table.pausedAt === null && t.table.clock && t.table.clock.at <= until && !t.over) t.pass();
  t.now = until;
}

/** Runs the clocks until this phase has come. */
function to(t: TestTable, phase: State["phase"]) {
  for (let i = 0; i < 40 && state(t).phase !== phase && !t.over; i++) t.pass();
  expect(state(t).phase).toBe(phase);
}

/** Somebody who has left the room sits down in their old chair. */
function back(t: TestTable, who: string) {
  t.people.find((p) => p.id === who)!.gone = false;
  t.table = returnTable(t.table, rules, who, t.ctx()).table;
}

/** Up to the moment the talker may begin, with these bets in the order of the couch. */
function toStage(t: TestTable, bets: (number | null)[] = []) {
  to(t, "bet");
  couch(t).forEach((id, i) => bets[i] && t.move(id, { type: "bet", n: bets[i] }));
  to(t, "stage");
}

/** Thumb down. The hook comes at `hook`: at the very end, unless the test is about something else. */
function down(t: TestTable, hook = E.LIMIT) {
  t.move(state(t).talker, { type: "down", at: t.info().clock!.elapsed });
  const s = state(t);
  expect(t.table.clock!.total).toBeCloseTo((E.firstStretch(s.hook) - s.lead) * 1000, -1);
  s.hook = hook;
  const total = (E.firstStretch(hook) - s.lead) * 1000;
  t.table.clock = { at: t.now + total, total, steady: true };
}

function talk(t: TestTable, seconds: number) {
  const who = state(t).talker;
  down(t);
  wait(t, seconds + 0.9);
  t.move(who, { type: "up", at: seconds });
}

/** One whole turn, up to the reveal. */
function turn(t: TestTable, bets: (number | null)[], seconds: number) {
  toStage(t, bets);
  talk(t, seconds);
  return state(t).result!;
}

describe("what a talk is worth", () => {
  const talk = (seconds: number, bets: Record<string, number>, more: Partial<Parameters<typeof E.outcome>[0]> = {}) =>
    E.outcome({ talker: "gp", seconds, end: "lift", bets, couch: 3, ...more });

  it("plays Grandpa and the dishwasher as in the brief", () => {
    const o = talk(31, { squid: 12, toast: 28, pickle: 45 });
    expect(o.points).toEqual({ gp: 3 + 4, squid: 0, toast: 5, pickle: 0 });
    expect(o.best).toEqual(["toast"]);
    expect(o.bets.map((b) => b.id)).toEqual(["squid", "pickle", "toast"]);
  });

  it("pays 5 up to three seconds off, 3 up to seven, and then the talker", () => {
    const pays = (bet: number) => talk(30, { a: bet, sure: 30 }).bets.find((b) => b.id === "a")!.pays;
    expect([30, 27, 33, 26, 34, 23, 37, 22, 38].map(pays)).toEqual([5, 5, 5, 3, 3, 3, 3, 0, 0]);
    expect(talk(30, { a: 22, b: 38, c: 23 })).toMatchObject({ time: 3, fooled: 4 });
  });

  it("pays a point for ten full seconds, and nothing if the hook came, however late", () => {
    expect([2, 9, 10, 29, 59, 60].map((s) => talk(s, {}).time)).toEqual([0, 0, 1, 2, 5, 6]);
    expect([35, 41, 60].map((s) => talk(s, {}, { end: "hook" }).time)).toEqual([0, 0, 0]);
    expect(talk(41, { a: 5, b: 38, c: 20 }, { end: "hook" }).points).toEqual({ gp: 4, a: 0, b: 5, c: 0 });
  });

  it("pays 2 to whoever was the least wrong if nobody was close, and the talker all the same", () => {
    const o = talk(39, { mom: 28, toast: 12, bo: 57 });
    expect(o.points).toEqual({ gp: 3 + 6, mom: 2, toast: 0, bo: 0 });
    expect(o.best).toEqual(["mom"]);
    expect(o.bets.at(-1)!).toMatchObject({ id: "mom", how: "miss", pays: 2 });
    expect(talk(30, { a: 20, b: 40, c: 58 }).points).toEqual({ gp: 9, a: 2, b: 2, c: 0 });
    expect(talk(30, { a: 20, b: 58 }, { times: 2 }).points.a).toBe(4);
    // One good bet, and there is nothing to console.
    expect(talk(30, { a: 20, b: 37 }).points).toMatchObject({ a: 0, b: 3 });
  });

  it("doesn't pay the talker for people who didn't bet", () => {
    expect(talk(2, { a: 40 }).fooled).toBe(2);
    expect(talk(2, {}).points).toEqual({ gp: 0 });
  });

  it("pays less for each miss the more people bet, and never nothing", () => {
    // Nobody is left on the couch if the only other person has gone home in the middle of the talk.
    expect([0, 1, 2, 3, 4, 5, 9].map(E.missPays)).toEqual([2, 2, 3, 2, 1, 1, 1]);
  });

  it("doubles everything for the last word", () => {
    expect(talk(31, { a: 12, b: 28, c: 36 }, { times: 2 }).points).toEqual({ gp: 6 + 4, a: 0, b: 10, c: 6 });
  });

  it("pays the talker for every bet when the couch ends it, so that nobody ends it to save a bet", () => {
    const o = talk(25, { a: 10, b: 24, c: 50 }, { end: "couch" });
    expect(o.points).toEqual({ gp: 2 + 6, a: 0, b: 0, c: 0 });
    expect(o.best).toEqual([]);
  });

  it("counts only what was already lost when the line is gone or the host skips", () => {
    for (const end of ["line", "skip"] as const) {
      const o = talk(25, { a: 10, b: 24, c: 50 }, { end });
      expect(o.points).toEqual({ gp: 2 + 2, a: 0, b: 0, c: 0 });
      expect(o.bets.map((b) => [b.id, b.how])).toEqual([["c", "void"], ["a", "miss"], ["b", "void"]]);
    }
  });

  it("tells each phone where it stands", () => {
    expect([10, 20.9, 21.4, 25, 31.9, 32, 35.9, 36].map((t) => E.standing(28, t))).toEqual(["early", "early", "near", "close", "close", "near", "near", "gone"]);
  });

  it("keeps the show short, also with nine flags", () => {
    const show = (n: number, end: E.End = "lift") => {
      const o = E.outcome({ talker: "a", bets: {}, seconds: 21, end, couch: n });
      o.bets = Array.from({ length: n }, (_, i): E.Bet => ({ id: `p${i}`, bet: 9, off: -12, how: "miss", pays: 0 }));
      return { ...E.revealTimes(o), acts: script(o) };
    };
    expect(show(3).end).toBeLessThan(8);
    expect(show(9, "hook").end).toBeLessThan(11);
    for (const end of ["lift", "hook", "couch", "line", "skip"] as const)
      for (const n of [0, 1, 3, 9]) {
        const { flags, misses, acts, end: over } = show(n, end);
        expect([flags.length, misses.length]).toEqual([n, n]);
        const times = [...acts.map((a) => a.at), over];
        expect(times).toEqual([...times].sort((a, b) => a - b));
      }
    // The last flag keeps everybody waiting, and nothing lands before the talker is back from behind the curtain.
    const { flags } = show(3, "hook");
    expect(flags[2] - flags[1]).toBeGreaterThan(flags[1] - flags[0] + 0.4);
    expect(flags[0]).toBeGreaterThan(E.HOOKED.home);
    expect(show(3, "silent").points).toBeNull();
  });
});

describe("the subject", () => {
  it("is the one most of the couch wants, and says who is to blame", () => {
    const t = table(4);
    const [a, b, c] = couch(t);
    const offer = view(t, a).mine!.offer!;
    expect(offer).toHaveLength(3);
    expect(view(t, b).mine!.offer).toEqual(offer);
    t.move(a, { type: "pick", n: 2 });
    t.move(b, { type: "pick", n: 0 });
    t.move(c, { type: "pick", n: 2 });
    expect(state(t).locked).toBe(true);
    to(t, "bet");
    expect(view(t, null).subject).toMatchObject({ text: offer[2], by: [a, c] });
  });

  it("comes from the ones most wanted if it's a tie, and from nowhere if nobody chooses", () => {
    for (let seed = 1; seed < 12; seed++) {
      const t = table(3, seed);
      const [a, b] = couch(t);
      const offer = view(t, a).mine!.offer!;
      t.move(a, { type: "pick", n: 0 });
      t.move(b, { type: "pick", n: 1 });
      to(t, "bet");
      expect(offer.slice(0, 2)).toContain(view(t, null).subject!.text);
    }
    const t = table(4);
    for (let i = 0; i < 9 && !state(t).locked; i++) t.pass();
    expect(view(t, null).line).toBe(LOCKED_LINE.nobody);
    to(t, "bet");
    expect(view(t, null).subject!.text).toMatch(/\?/);
    expect(view(t, null).subject!.by).toEqual([]);
    const u = table(3);
    couch(u).forEach((id) => u.move(id, { type: "pick", n: 0 }));
    expect(view(u, null).line).toBe(LOCKED_LINE.pick);
  });

  it("is a secret from the talker and the TV until it goes up", () => {
    const t = table(4);
    const [a] = couch(t);
    const offer = view(t, a).mine!.offer!;
    for (const who of [null, state(t).talker]) for (const text of offer) expect(JSON.stringify(view(t, who))).not.toContain(text);
  });

  it("is about somebody on the couch only in round two, and only if wanted", () => {
    const about = (options: object) => {
      const t = table(4, 3, options);
      const seen: boolean[] = [];
      while (!t.over) {
        if (state(t).phase === "pick" && !state(t).locked) {
          const personal = state(t).offer.filter((r) => r.who);
          for (const r of personal) expect(couch(t)).toContain(r.who);
          seen.push(personal.length === 1);
        }
        t.pass();
      }
      return seen;
    };
    expect(about({})).toEqual([false, false, false, false, true, true, true, true]);
    expect(about({ about: false })).not.toContain(true);
  });

  it("is about everybody in turn, not about the same person all evening", () => {
    for (let seed = 1; seed <= 20; seed++) {
      const t = table(4, seed);
      while (!t.over) t.pass();
      const times = Object.values(state(t).about);
      expect(times.reduce((a, b) => a + b, 0)).toBe(4);
      expect(Math.max(...times)).toBeLessThanOrEqual(2);
    }
  });

  it("never runs out, however often somebody walks out on their turn", () => {
    const t = table(4);
    for (let i = 0; i < 30; i++) {
      const who = state(t).talker;
      if (t.over) break;
      t.leave(who);
      expect(state(t).offer.every((x) => textOf(x.id).length > 0)).toBe(true);
      back(t, who);
    }
    expect(state(t).offer).toHaveLength(3);
    t.play();
  });
});

describe("the bets", () => {
  it("are never on the TV, on the talker's phone or on anybody else's before the end", () => {
    const t = table(4);
    toStage(t, [17, 23, 41]);
    const [a, b] = couch(t);
    const talker = state(t).talker;
    down(t);
    wait(t, 12);
    t.move(b, { type: "over" });
    for (const who of [null, talker, a]) {
      const v = view(t, who);
      expect(v.result).toBeNull();
      expect(JSON.stringify(v)).not.toContain('"bets"');
      expect(v.mine?.bet ?? null).toBe(who === a ? 17 : null);
      expect(v.in).toEqual([]);
    }
    expect(view(t, null).stopped).toEqual({ who: [b], need: 3 });
    expect(view(t, talker).stopped).toBeNull();
  });

  it("still take a tap that was on its way when the time ran out", () => {
    const t = table(4);
    to(t, "bet");
    const [a, b] = couch(t);
    const step = t.step;
    t.pass();
    expect(state(t).locked).toBe(true);
    t.move(a, { type: "bet", n: 30 }, { step });
    t.pass();
    expect(state(t).phase).toBe("stage");
    expect(state(t).bets).toEqual({ [a]: 30 });
    expect(t.move(b, { type: "bet", n: 30 }, { step, quiet: true }).ok).toBe(false);
  });

  it("can be changed until everybody is in, and can't be placed by the talker or off the dial", () => {
    const t = table(4);
    to(t, "bet");
    const [a, b, c] = couch(t);
    t.move(a, { type: "bet", n: 10 });
    t.move(a, { type: "bet", n: 12 });
    for (const n of [0, 61, 7.5]) expect(t.move(b, { type: "bet", n }, { quiet: true }).ok, `${n}`).toBe(false);
    expect(t.move(state(t).talker, { type: "bet", n: 5 }, { quiet: true }).ok).toBe(false);
    t.move(b, { type: "bet", n: 60 });
    expect(state(t).locked).toBe(false);
    t.move(c, { type: "bet", n: 1 });
    expect(state(t).locked).toBe(true);
    expect(state(t).bets).toEqual({ [a]: 12, [b]: 60, [c]: 1 });
  });

  it("don't wait long for the last one, except in the very first turn", () => {
    const t = table(4);
    const left = () => t.table.clock!.at - t.now;
    const allButOne = (move: object, seconds: number) => {
      const [a, b] = couch(t);
      wait(t, seconds);
      t.move(a, move);
      t.move(b, move);
    };
    allButOne({ type: "pick", n: 1 }, 4);
    expect(left()).toBe(11_000);
    turn(t, [12, 28, 45], 20);
    to(t, "pick");
    expect(left()).toBe(8000);
    // Everybody has at least five seconds to choose, and three after the others.
    allButOne({ type: "pick", n: 1 }, 1);
    expect(left()).toBe(4000);
    to(t, "bet");
    allButOne({ type: "bet", n: 30 }, 6);
    expect(left()).toBe(3000);
    wait(t, 1);
    t.move(couch(t)[0], { type: "bet", n: 31 });
    expect(left()).toBe(2000);
    expect(state(t).locked).toBe(false);
  });

  it("keep the fifteen seconds that somebody has given them, also when the next one answers", () => {
    for (const phase of ["pick", "bet"] as const)
      for (const pace of [1, 1.5]) {
        const t = table(4);
        const ctx = t.ctx.bind(t);
        t.ctx = () => ({ ...ctx(), pace });
        const left = () => (t.table.clock!.at - t.now) / 1000;
        const soon = (more: boolean) => {
          while (state(t).phase !== phase || state(t).locked) t.pass();
          const [a, b] = couch(t);
          wait(t, 4);
          t.move(a, { type: phase, n: 2 });
          if (more) t.table = extendTable(t.table, 15);
          wait(t, 1);
          t.move(b, { type: phase, n: 2 });
          return left();
        };
        turn(t, [12, 28, 45], 20);
        t.pass();
        expect(soon(true), `${phase} ${pace}`).toBeGreaterThan(17);
        // The next time nobody has asked for more.
        to(t, "stage");
        to(t, "pick");
        expect(soon(false), `${phase} ${pace}`).toBeLessThan(5);
      }
  });
});

describe("the thumb", () => {
  it("measures the talk on the phone, not by when the news arrives", () => {
    const t = table(4);
    toStage(t, [12, 28, 45]);
    const who = state(t).talker;
    wait(t, 3);
    // The tap took 0.8 seconds to get here, and the lift takes 2.
    t.move(who, { type: "down", at: 2.2 });
    expect(view(t, null).lead).toBeCloseTo(0.8);
    wait(t, 32.5);
    t.move(who, { type: "up", at: 31.3 });
    expect(state(t).result).toMatchObject({ seconds: 31, end: "lift" });
  });

  it("doesn't believe a phone that claims the future", () => {
    const t = table(4);
    toStage(t, [12, 28, 45]);
    down(t);
    wait(t, 10);
    t.move(state(t).talker, { type: "up", at: 1e6 });
    expect(state(t).result!.seconds).toBe(10);
  });

  it("goes on for as long as it likes until the hook comes, and the clock never jumps", () => {
    const t = table(4);
    toStage(t, [12, 28, 45]);
    const who = state(t).talker;
    down(t, 58);
    const spoken = () => view(t, null).lead! + t.info().clock!.elapsed;
    for (let s = 1; s <= 55; s++) {
      wait(t, 1);
      expect(spoken()).toBeCloseTo(s, 5);
    }
    t.move(who, { type: "up", at: 54.6 });
    expect(state(t).result).toMatchObject({ seconds: 54, end: "lift", time: 5 });
  });

  it("loses no time when the clock is started again a little late", () => {
    const t = table(4);
    toStage(t, [12, 28, 45]);
    const began = t.now;
    down(t, 60);
    for (let i = 0; i < 4; i++) {
      t.now = t.table.clock!.at + 700;
      t.pass();
      expect(view(t, null).lead).toBeCloseTo((t.now - began) / 1000, 1);
    }
    wait(t, 1);
    t.move(state(t).talker, { type: "up", at: (t.now - began) / 1000 });
    expect(state(t).result).toMatchObject({ seconds: Math.floor((t.now - began) / 1000), end: "lift" });
    expect(state(t).result!.seconds).toBeGreaterThanOrEqual(53);
  });

  it("is taken off the stage by the hook, unless it went up just before", () => {
    for (const hook of [35, 41, 60]) {
      const t = table(4);
      toStage(t, [12, 28, hook - 1]);
      const who = state(t).talker;
      down(t, hook);
      wait(t, hook + 0.7);
      expect(state(t).phase).toBe("talk");
      t.move(who, { type: "up", at: hook - 0.6 });
      expect(state(t).result).toMatchObject({ seconds: hook - 1, end: "lift", time: Math.floor((hook - 1) / 10) });

      const u = table(4);
      toStage(u, [12, 28, 12]);
      down(u, hook);
      const at = u.now;
      to(u, "reveal");
      expect(state(u).result).toMatchObject({ seconds: hook, end: "hook", time: 0 });
      expect((u.now - at) / 1000).toBeCloseTo(hook + E.BREATH);
    }
  });

  it("comes up too late when the hook has been", () => {
    const t = table(4);
    toStage(t, [12, 28, 45]);
    down(t, 41);
    wait(t, 42);
    t.move(state(t).talker, { type: "up", at: 41.8 });
    expect(state(t).result).toMatchObject({ seconds: 41, end: "hook", time: 0 });
  });

  it("is hooked at any second between 35 and 60, and only the TV knows which", () => {
    const seen = new Set<number>();
    for (let seed = 1; seed <= 400; seed++) seen.add(E.drawHook(seededRng(seed)));
    expect(Math.min(...seen)).toBe(35);
    expect(Math.max(...seen)).toBe(60);
    expect(seen.size).toBe(26);
    for (const hook of seen) expect((hook + E.BREATH - E.firstStretch(hook)) % E.HOOK_STEP).toBe(0);
    expect(Math.max(...[...seen].map(E.firstStretch))).toBeLessThan(E.HOOK_FROM + E.HOOK_STEP + E.BREATH);

    // Two talks that differ in nothing but the hook look the same on every phone until it comes.
    const wires = (hook: number) => {
      const t = table(4);
      toStage(t, [12, 28, 45]);
      down(t, hook);
      const out: string[] = [];
      for (let s = 0; s < 42; s++) {
        wait(t, 1);
        expect(view(t, null).hook).toBe(hook);
        out.push(JSON.stringify(t.people.map((p) => t.view(p.id))));
      }
      return out;
    };
    expect(wires(43)).toEqual(wires(58));
  });

  it("may tap twice, and the third time they had nothing to say", () => {
    const t = table(4);
    toStage(t, [2, 28, 58]);
    const who = state(t).talker;
    const step = t.step;
    for (const n of [1, 2]) {
      down(t);
      wait(t, 2);
      t.move(who, { type: "up", at: 0.3 });
      expect(state(t).phase).toBe("stage");
      expect(view(t, who).taps).toBe(n);
      expect(view(t, null).line).toMatch(/^Don't tap/);
      expect(t.step).toBe(step);
    }
    down(t);
    t.move(who, { type: "up", at: 0.4 });
    expect(state(t).result).toMatchObject({ seconds: 0, end: "silent", time: 0, fooled: 0 });
    expect(Object.values(state(t).result!.points).every((n) => n === 0)).toBe(true);
  });

  it("counts even if the news of it going down got lost, but not for longer than there was time", () => {
    const t = table(4);
    toStage(t, [12, 28, 45]);
    wait(t, 15);
    t.move(state(t).talker, { type: "up", at: 14.2 });
    expect(state(t).result!.seconds).toBe(14);

    const u = table(4);
    toStage(u, [12, 28, 45]);
    wait(u, 0.5);
    u.move(state(u).talker, { type: "up", at: 59 });
    expect(state(u).phase).toBe("stage");
    wait(u, 6);
    u.move(state(u).talker, { type: "up", at: 59 });
    expect(state(u).result!.seconds).toBe(6);
  });

  it("that never goes down is worth nothing to anybody", () => {
    const t = table(4);
    toStage(t, [12, 28, 45]);
    to(t, "reveal");
    expect(state(t).result).toMatchObject({ end: "silent", time: 0, fooled: 0 });
    t.pass();
    expect(Object.values(state(t).scores)).toEqual([0, 0, 0, 0]);
  });

  it("isn't hurried by a pause that is over at once either", () => {
    const t = table(4);
    toStage(t, [12, 28, 45]);
    down(t);
    wait(t, 20);
    t.table = pauseTable(t.table, t.now);
    t.now += 2000;
    t.table = resumeTable(t.table, t.now);
    // Far enough for the clock to have started again.
    wait(t, 19);
    expect(view(t, null).lead).toBeGreaterThan(30);
    expect(view(t, null).lead! + t.info().clock!.elapsed).toBeCloseTo(39, 5);
  });

  it("isn't hurried by a pause", () => {
    const t = table(4);
    toStage(t, [12, 28, 45]);
    const who = state(t).talker;
    down(t);
    wait(t, 10);
    t.table = pauseTable(t.table, t.now);
    wait(t, 130);
    t.table = resumeTable(t.table, t.now);
    wait(t, 5);
    // What the phone sends: the playhead, which stood still, plus the lead.
    t.move(who, { type: "up", at: t.info().clock!.elapsed + view(t, who).lead! });
    expect(state(t).result!.seconds).toBe(15);
  });
});

/** The rules above, with the talker's phone in front of them. */
describe("the thumb on the phone", () => {
  /** A phone that hears what the table says `lag` seconds late, and is heard as late. */
  const phone = (t: TestTable, lag = 0.4) => {
    const me = state(t).talker;
    const sent: Move[] = [];
    let post: { at: number; move: Move; step: string; answer: (res: { ok: boolean }) => void }[] = [];
    /** Put away: locked, or behind another page. */
    let hidden = false;
    let news: { at: number; now: Omit<Moment, "ms" | "playhead" | "paused" | "hidden">; from: number; paused: boolean }[] = [];
    const listen = () => {
      const v = view(t, me);
      const phase = v.phase === "stage" || v.phase === "talk" ? v.phase : null;
      news.push({ at: t.now + lag * 1000, now: { phase: v.talker === me ? phase : null, taps: v.taps, lead: v.lead }, from: t.now - (t.info().clock?.elapsed ?? 0) * 1000, paused: t.table.pausedAt !== null });
    };
    const read = (): Moment => {
      const n = news.filter((x) => x.at <= t.now).at(-1) ?? news[0];
      return { ...n.now, ms: t.now, paused: n.paused, hidden, playhead: Math.max(0, (t.now - n.from) / 1000) };
    };
    const send = (move: Move) =>
      new Promise<{ ok: boolean }>((answer) => {
        sent.push(move);
        post.push({ at: t.now + lag * 1000, move, step: t.step, answer });
      });
    let thumb = createThumb(read, send);
    listen();
    /** Everything happens in steps of a tenth of a second. */
    const run = async (seconds: number) => {
      let is = thumb.look();
      for (let i = 0; i < Math.round(seconds * 10); i++) {
        wait(t, 0.1);
        for (const m of post.filter((x) => x.at <= t.now)) m.answer(t.move(me, m.move, { step: m.step, quiet: true }));
        post = post.filter((x) => x.at > t.now);
        listen();
        news = news.slice(-40);
        is = thumb.look();
        await Promise.resolve().then(() => undefined);
        await new Promise((r) => setImmediate(r));
      }
      return is;
    };
    const reload = () => {
      thumb = createThumb(read, send);
    };
    const hide = (on: boolean) => {
      hidden = on;
      return thumb.look();
    };
    return { sent, run, reload, hide, press: (finger = 1, alone = false) => thumb.press(finger, alone), release: (finger = 1, lost = false) => thumb.release(finger, lost) };
  };
  const ready = (lag?: number) => {
    const t = table(4);
    toStage(t, [12, 28, 45]);
    return { t, ...phone(t, lag) };
  };
  /** Nobody is hooked while we are looking at something else. */
  const noHook = (t: TestTable) => void (state(t).hook = 60);

  it("measures from thumb down to thumb up, also on a slow phone", async () => {
    for (const lag of [0.1, 0.8, 1.5]) {
      const p = ready(lag);
      expect(await p.run(2)).toBe("ready");
      expect(p.press()).toBe("holding");
      await p.run(20.5);
      noHook(p.t);
      expect(p.release()).toBe("lifted");
      await p.run(4);
      expect(state(p.t).result, `${lag}`).toMatchObject({ seconds: 20, end: "lift" });
      expect(p.sent.map((m) => m.type)).toEqual(["down", "up"]);
    }
  });

  it("goes on through a slip, and through pointing at something early on", async () => {
    const p = ready();
    p.press();
    await p.run(3);
    p.release();
    expect(await p.run(1.2)).toBe("lifted");
    p.press();
    await p.run(9.8);
    p.release();
    expect(await p.run(0.3)).toBe("lifted");
    p.press();
    await p.run(5.5);
    p.release();
    expect(await p.run(0.6)).toBe("done");
    await p.run(1);
    expect(state(p.t).result!.seconds).toBe(19);
  });

  it("gives somebody who taps another try, also if they tap again at once", async () => {
    const p = ready();
    p.press();
    await p.run(0.2);
    p.release();
    await p.run(1.6);
    // The tap has just been reported. The next touch is a new beginning.
    p.press();
    await p.run(14);
    expect(state(p.t)).toMatchObject({ phase: "talk", taps: 1 });
    noHook(p.t);
    p.release();
    await p.run(2);
    expect(state(p.t).result!.end).toBe("lift");
    expect(state(p.t).result!.seconds).toBeGreaterThanOrEqual(12);
  });

  it("gets through a pause, thumb on or off", async () => {
    for (const how of ["on", "comes back", "stays off"]) {
      const p = ready();
      p.press();
      await p.run(10.5);
      noHook(p.t);
      p.t.table = pauseTable(p.t.table, p.t.now);
      await p.run(3);
      if (how !== "on") p.release();
      expect(await p.run(130), how).toBe(how === "on" ? "holding" : "back");
      p.t.table = resumeTable(p.t.table, p.t.now);
      await p.run(2);
      if (how === "comes back") p.press();
      await p.run(3);
      if (how === "stays off") {
        expect(state(p.t).result).toMatchObject({ seconds: 10, end: "lift" });
        continue;
      }
      expect(state(p.t).phase).toBe("talk");
      p.release();
      await p.run(2);
      expect(state(p.t).result).toMatchObject({ seconds: 15, end: "lift" });
    }
  });

  it("is whatever finger is on the pad", async () => {
    // A second one comes and goes.
    const p = ready();
    p.press(1, true);
    await p.run(8);
    noHook(p.t);
    p.press(2);
    await p.run(0.5);
    expect(p.release(2)).toBe("holding");
    await p.run(5);
    // The phone changes hands.
    p.press(3);
    expect(p.release(1)).toBe("holding");
    expect(await p.run(4)).toBe("holding");
    expect(p.release(3)).toBe("lifted");
    await p.run(2);
    expect(state(p.t).result).toMatchObject({ seconds: 17, end: "lift" });
    expect(p.sent.map((m) => m.type)).toEqual(["down", "up"]);

    // One that left without a word doesn't hold the pad for ever.
    const q = ready();
    q.press(1, true);
    await q.run(9.5);
    noHook(q.t);
    q.press(2, true);
    expect(q.release(2)).toBe("lifted");
    await q.run(2);
    expect(state(q.t).result).toMatchObject({ seconds: 9, end: "lift" });
  });

  it("may come back when the phone has taken it away", async () => {
    for (const comes of [true, false]) {
      const p = ready();
      p.press();
      await p.run(10.5);
      noHook(p.t);
      expect(p.release(1, true)).toBe("back");
      expect(await p.run(3)).toBe("back");
      if (comes) p.press();
      await p.run(3);
      expect(state(p.t).phase).toBe(comes ? "talk" : "reveal");
      if (comes) p.release();
      await p.run(2);
      expect(state(p.t).result).toMatchObject({ seconds: comes ? 16 : 10, end: "lift" });
    }
  });

  it("may come back when the phone has been away itself", async () => {
    const p = ready();
    p.press();
    await p.run(10.5);
    noHook(p.t);
    expect(p.hide(true)).toBe("back");
    // Many phones stand still for that long, and look at nothing.
    wait(p.t, 6);
    expect(p.hide(false)).toBe("back");
    expect(await p.run(3)).toBe("back");
    p.press();
    await p.run(2);
    p.release();
    await p.run(2);
    expect(state(p.t).result).toMatchObject({ seconds: 21, end: "lift" });

    // Others go on, and so nobody waits for one that stays away.
    const q = ready();
    q.press();
    await q.run(10.5);
    noHook(q.t);
    q.hide(true);
    await q.run(5);
    expect(state(q.t).result).toMatchObject({ seconds: 10, end: "lift" });

    // Finished, and straight into the pocket with it.
    const r = ready();
    r.press();
    await r.run(10.5);
    noHook(r.t);
    r.release();
    r.hide(true);
    await r.run(1.5);
    expect(state(r.t).result).toMatchObject({ seconds: 10, end: "lift" });
  });

  it("is nothing to a tab that somebody has forgotten", async () => {
    const p = ready();
    const tab = phone(p.t);
    tab.hide(true);
    p.press();
    for (let s = 0; s < 20; s++) {
      await p.run(0.5);
      await tab.run(0.5);
    }
    expect(state(p.t).phase).toBe("talk");
    expect(tab.sent).toEqual([]);
  });

  it("says so again if it came down in a pause the phone hadn't heard of", async () => {
    const p = ready();
    await p.run(2);
    p.t.table = pauseTable(p.t.table, p.t.now);
    await p.run(0.1);
    expect(p.press()).toBe("holding");
    // Nothing has begun, so nothing says "Keep holding".
    expect(await p.run(5)).toBe("ready");
    p.t.table = resumeTable(p.t.table, p.t.now);
    expect(await p.run(2)).toBe("holding");
    expect(state(p.t).phase).toBe("talk");
    noHook(p.t);
    await p.run(10);
    p.release();
    await p.run(2);
    expect(state(p.t).result!.end).toBe("lift");
    expect(state(p.t).result!.seconds).toBe(11);
  });

  it("may come back when it went up for a pause the phone hadn't heard of", async () => {
    for (const how of ["in the pause", "after it", "never"]) {
      const p = ready(0.8);
      p.press();
      await p.run(10.5);
      noHook(p.t);
      p.t.table = pauseTable(p.t.table, p.t.now);
      await p.run(0.1);
      expect(p.release()).toBe("lifted");
      // Reported, and turned away.
      expect(await p.run(5), how).toBe("back");
      expect(p.sent.map((m) => m.type)).toEqual(["down", "up"]);
      if (how === "in the pause") expect(p.press()).toBe("holding");
      await p.run(3);
      p.t.table = resumeTable(p.t.table, p.t.now);
      await p.run(2);
      if (how === "after it") expect(p.press()).toBe("holding");
      await p.run(8);
      if (how !== "never") {
        expect(state(p.t).phase, how).toBe("talk");
        p.release();
        await p.run(3);
      }
      expect(state(p.t).result, how).toMatchObject({ seconds: how === "never" ? 10 : 20, end: "lift" });
    }
  });

  it("has done nothing at all if it went down and up in such a pause", async () => {
    // Slow enough for the lift to be on its way before the phone hears that the thumb down didn't count.
    const p = ready(2);
    await p.run(3);
    p.t.table = pauseTable(p.t.table, p.t.now);
    p.press();
    await p.run(0.1);
    p.release();
    expect(await p.run(8)).toBe("ready");
    expect(p.sent.map((m) => m.type)).toEqual(["down", "up"]);
    p.t.table = resumeTable(p.t.table, p.t.now);
    await p.run(3);
    p.press();
    expect(await p.run(8)).toBe("holding");
    expect(state(p.t)).toMatchObject({ phase: "talk", taps: 0 });
  });

  it("finds its way back after a reload", async () => {
    const p = ready();
    p.press();
    await p.run(12);
    noHook(p.t);
    p.reload();
    expect(await p.run(1)).toBe("back");
    p.press();
    await p.run(7.5);
    p.release();
    await p.run(2);
    expect(state(p.t).result!.seconds).toBe(20);

    const q = ready();
    q.press();
    await q.run(12.5);
    noHook(q.t);
    q.reload();
    await q.run(6);
    expect(state(q.t).result).toMatchObject({ seconds: 12, end: "lift" });
  });

  it("starts from nothing when the hook has ended it", async () => {
    const p = ready();
    p.press();
    while (state(p.t).phase !== "reveal") await p.run(0.5);
    expect(state(p.t).result!.end).toBe("hook");
    expect(p.sent.map((m) => m.type)).toEqual(["down"]);
  });
});

describe("the dial", () => {
  /** The place on the ring for a number, `r` of the dial's width from the middle. */
  const place = (n: number, r = 0.36): [number, number] => [Math.sin((n * Math.PI) / 30) * r, -Math.cos((n * Math.PI) / 30) * r];
  const drag = (knob: ReturnType<typeof createKnob>, a: [number, number], b: [number, number], steps = 12) => {
    let last: number | null = null;
    for (let i = 1; i <= steps; i++) last = knob.slide(a[0] + ((b[0] - a[0]) * i) / steps, a[1] + ((b[1] - a[1]) * i) / steps);
    return last;
  };

  it("says what is under the thumb, wherever the thumb came from", () => {
    for (let to = 1; to < E.LIMIT; to++) {
      const out = createKnob();
      expect(out.press(0.01, 0.02, null)).toBeNull();
      expect(drag(out, [0.01, 0.02], place(to))).toBe(to);
      const across = createKnob();
      const from = (to + 32) % 60 || 1;
      expect(across.press(...place(from), null)).toBe(from);
      expect(drag(across, place(from), place(to))).toBe(to);
    }
  });

  it("stops at one second and at a minute when the thumb slides past the top", () => {
    const up = createKnob();
    up.press(...place(50), null);
    let n: number | null = null;
    for (const v of [54, 57, 59, 61, 64, 68]) n = up.slide(...place(v));
    expect(n).toBe(E.LIMIT);
    expect(up.slide(...place(58))).toBe(58);
    const back = createKnob();
    back.press(...place(9), null);
    for (const v of [5, 2, -1, -4, -9]) n = back.slide(...place(v));
    expect(n).toBe(1);
    expect(back.slide(...place(3))).toBe(3);
  });

  it("picks no number for a thumb that only rests in the middle", () => {
    expect(createKnob().press(0.05, -0.04, null)).toBeNull();
    expect(createKnob().press(0.05, -0.04, 24)).toBe(24);
  });

  it("stays with the thumb that turns it when another finger only touches it", () => {
    const grip = createGrip();
    expect(grip.land(1, ...place(12))).toBe("press");
    expect(grip.move(1, ...place(20))).toBe("slide");
    expect(grip.land(2, ...place(45))).toBeNull();
    expect(grip.move(2, ...place(45, 0.38))).toBeNull();
    expect(grip.move(1, ...place(22))).toBe("slide");
    grip.leave(2);
    expect(grip.move(1, ...place(24))).toBe("slide");
    grip.leave(1);
    expect(grip.move(1, ...place(30))).toBeNull();
  });

  it("goes to the thumb that slides when another one rests on it, and doesn't go back by itself", () => {
    const grip = createGrip();
    grip.land(1, ...place(45));
    expect(grip.land(2, ...place(12))).toBeNull();
    expect([13, 14, 15, 16].map((n) => grip.move(2, ...place(n)))).toEqual([null, "press", "slide", "slide"]);
    grip.leave(2);
    expect(grip.move(1, ...place(45, 0.38))).toBeNull();
    // Whoever lands next has it at once.
    expect(grip.land(3, ...place(30))).toBe("press");
  });

  it("isn't kept by a finger that left without a word", () => {
    const grip = createGrip();
    grip.land(1, ...place(45));
    grip.only([2]);
    expect(grip.land(2, ...place(12))).toBe("press");
  });
});

describe("the stage", () => {
  const bets = (...all: number[]) => all.map((bet, i): E.Bet => ({ id: `p${i}`, bet, off: 0, how: "close", pays: 5 }));

  it("keeps every flag on it, and no pole in front of another flag", () => {
    const some = [[12, 24, 45], [59, 60, 60], [1, 2, 3], [40, 40, 40], [43, 44, 45, 50, 12, 13, 14], [52, 53, 54, 55, 56, 57, 58, 59, 60]];
    for (const set of some) {
      const { w } = flagSize(set.length);
      const all = plant(bets(...set));
      expect(all.map((f) => f.bet)).toEqual(set);
      for (const f of all) {
        const [from, to] = f.way > 0 ? [f.x, f.x + w] : [f.x - w, f.x];
        expect(from).toBeGreaterThan(WINGS.left);
        expect(to).toBeLessThan(WINGS.right);
        expect(Math.abs(f.x - at(f.bet))).toBeLessThan(16);
        // Whatever stands inside its cloth is lower than it. With many on the same few seconds the levels start again.
        if (set.length < 5) for (const g of all) if (g !== f && g.x > from + 6 && g.x < to - 6) expect(g.level).toBeLessThan(f.level);
      }
    }
  });

  it("gives everybody a place to sit, and names enough room", () => {
    for (let n = 1; n <= 9; n++) {
      const { rows, spots } = sofa(n);
      expect(spots).toHaveLength(n);
      for (const s of spots) {
        expect(s.x - s.size * 0.3).toBeGreaterThan(rows[s.row].from);
        expect(s.x + s.size * 0.3).toBeLessThan(rows[s.row].to);
      }
    }
  });

  it("drags the talker behind the wing, and brings them back to where they were", () => {
    expect(takenOff(0)).toMatchObject({ x: 0, held: true });
    expect(takenOff(0.4).x).toBeGreaterThan(15);
    expect(takenOff(E.HOOKED.gone - 0.01).x).toBeLessThan(-400);
    expect(takenOff(1.7)).toMatchObject({ held: false, walks: false });
    expect(takenOff(E.HOOKED.home).x).toBeCloseTo(0);
    expect(takenOff(E.HOOKED.home).walks).toBe(false);
  });

  it("shows the hook as still pictures in calm mode, nearer each time", () => {
    const seen = [15, 13, 9, 5, 1].map((left) => creepCalm(41 - left, 41));
    expect(seen[0].see).toBe(0);
    expect(seen.slice(1).every((s) => s.see === 1)).toBe(true);
    const way = seen.map((s) => s.x);
    expect(way).toEqual([...way].sort((a, b) => a - b));
  });
});

describe("the couch's button", () => {
  const begin = (people = 4, bets = [10, 24, 50]) => {
    const t = table(people);
    toStage(t, bets);
    down(t);
    return t;
  };

  it("takes all three, and ends it when the first one noticed", () => {
    const t = begin();
    const [a, b, c] = couch(t);
    wait(t, 9);
    expect(t.move(a, { type: "over" }, { quiet: true }).ok).toBe(false);
    wait(t, 14);
    t.move(a, { type: "over" });
    wait(t, 4);
    t.move(b, { type: "over" });
    expect(state(t).phase).toBe("talk");
    t.move(c, { type: "over" });
    expect(state(t).result).toMatchObject({ seconds: 23, end: "couch", time: 2, fooled: 6, best: [] });
  });

  it("does with most of them when the talker's phone is gone, and then open bets don't count", () => {
    const t = begin();
    const [a, b] = couch(t);
    t.asleep.add(state(t).talker);
    wait(t, 25);
    expect(view(t, null)).toMatchObject({ stopped: { need: 2 }, line: "We lost the line. Couch, is it over?" });
    t.move(a, { type: "over" });
    t.move(b, { type: "over" });
    expect(state(t).result).toMatchObject({ seconds: 25, end: "line", time: 2, fooled: 2 });
  });

  it("doesn't wait for a phone that is asleep, or for somebody who leaves", () => {
    const t = begin();
    const [a, b, c] = couch(t);
    t.asleep.add(c);
    wait(t, 20);
    expect(view(t, a).stopped!.need).toBe(2);
    const u = begin(5);
    const [d, e, f, g] = couch(u);
    wait(u, 20);
    u.move(d, { type: "over" });
    u.move(e, { type: "over" });
    expect(view(u, null).stopped).toEqual({ who: [d, e], need: 3 });
    u.leave(f);
    expect(state(u).phase).toBe("talk");
    u.leave(g);
    expect(state(u).result).toMatchObject({ seconds: 20, end: "couch" });
    void b;
  });

  it("counts again when it takes fewer, because the talker's phone has gone quiet since", () => {
    /** The talker's phone checks in one last time. It counts as gone 15 seconds later. */
    const quiet = (t: TestTable) => (t.ctx(), t.asleep.add(state(t).talker));
    const t = begin();
    const [a, b] = couch(t);
    wait(t, 20);
    quiet(t);
    wait(t, 13);
    t.move(a, { type: "over" });
    t.move(b, { type: "over" });
    expect(view(t, null).stopped).toEqual({ who: [a, b], need: 3 });
    wait(t, 3);
    expect(view(t, null).stopped).toEqual({ who: [a, b], need: 2 });
    expect(state(t).phase).toBe("talk");
    // The next time the clock starts again.
    wait(t, 1.5);
    expect(state(t).result).toMatchObject({ seconds: 33, end: "line" });

    // Or somebody presses again. It still ended when the first one noticed.
    const u = begin();
    const [c, d] = couch(u);
    wait(u, 10);
    quiet(u);
    wait(u, 13);
    u.move(c, { type: "over" });
    wait(u, 1);
    u.move(d, { type: "over" });
    wait(u, 2);
    expect(state(u).phase).toBe("talk");
    u.move(c, { type: "over" });
    expect(state(u).result).toMatchObject({ seconds: 23, end: "line" });
  });

  it("forgets somebody who said so long ago", () => {
    const t = begin();
    const [a, b, c] = couch(t);
    wait(t, 11);
    t.move(a, { type: "over" });
    expect(view(t, a).mine!.stopped).toBe(true);
    wait(t, 20);
    expect(view(t, null).stopped!.who).toEqual([]);
    expect(view(t, a).mine!.stopped).toBe(false);
    t.move(b, { type: "over" });
    t.move(c, { type: "over" });
    expect(state(t).phase).toBe("talk");
  });

  it("is not for the talker, and Skip lets open bets go", () => {
    const t = begin();
    wait(t, 19);
    expect(t.move(state(t).talker, { type: "over" }, { quiet: true }).ok).toBe(false);
    t.skip();
    expect(state(t).result).toMatchObject({ seconds: 19, end: "skip", fooled: 2 });
  });

  it("doesn't take a turn away with a Skip that was meant for the waiting before it", () => {
    const t = begin();
    t.now += 300;
    t.skip();
    expect(state(t)).toMatchObject({ phase: "talk", result: null });
    t.now += 900;
    expect(view(t, null).stopped).toBeTruthy();
    t.skip();
    expect(state(t).result).toMatchObject({ end: "skip" });
  });

  it("takes everybody on a small couch, all but one on a big one, and half when the line is gone", () => {
    expect([1, 2, 3, 4, 5, 9].map((n) => E.couchNeeds(n))).toEqual([1, 2, 3, 3, 4, 8]);
    expect([1, 2, 3, 4, 5, 9].map((n) => E.couchNeeds(n, false))).toEqual([1, 2, 2, 3, 3, 5]);
  });
});

describe("who talks when", () => {
  /** Plays a whole game with everybody betting 20 and talking for `seconds`. Returns the talkers. */
  const game = (people: number, seconds: number, seed = 5) => {
    const t = table(people, seed);
    const talkers: { id: string; last: boolean; before: Record<string, number> }[] = [];
    while (!t.over) {
      if (state(t).phase === "break") t.pass();
      talkers.push({ id: state(t).talker, last: state(t).last, before: { ...state(t).scores } });
      turn(
        t,
        couch(t).map((id, i) => 3 + ((i * 17 + talkers.length * 11 + id.length) % 56)),
        seconds,
      );
      t.pass();
      if (state(t).phase === "break") t.pass();
    }
    return talkers;
  };

  it("lets everybody talk twice, the leader first and last place last", () => {
    const talks = game(4, 25);
    expect(talks).toHaveLength(8);
    expect(new Set(talks.slice(0, 4).map((x) => x.id)).size).toBe(4);
    expect(new Set(talks.slice(4).map((x) => x.id)).size).toBe(4);
    const { id, last, before } = talks[7];
    expect(last).toBe(true);
    expect(talks.slice(0, 7).some((x) => x.last)).toBe(false);
    expect(Object.keys(before)).toContain(id);
    const second = talks[4].before;
    expect(second[talks[4].id]).toBe(Math.max(...Object.values(second)));
    expect(E.leaderFirst(["a", "b", "c"], { a: 1, b: 9, c: 4 }, seededRng(1))).toEqual(["b", "c", "a"]);
  });

  it("lets the leaders off when the evening runs long, but never the last word", () => {
    const talks = game(4, 58);
    expect(talks.length).toBeLessThan(8);
    expect(talks.length).toBeGreaterThanOrEqual(5);
    expect(talks.at(-1)!.last).toBe(true);
    expect(E.roomFor(4, 4 * 58)).toBe(4);
    expect(E.roomFor(3, 2000)).toBe(1);
    expect(E.roomFor(0, 0)).toBe(0);
  });

  it("works for two, and lets a crowd of ten talk once each", () => {
    expect(game(2, 20).map((x) => x.last)).toEqual([false, false, false, true]);
    const ten = game(10, 15);
    expect(new Set(ten.map((x) => x.id)).size).toBe(10);
    expect(ten).toHaveLength(10);
    expect(ten.at(-1)!.last).toBe(true);
  });

  it("hands out points when the TV has shown them, and doubles the last word", () => {
    const t = table(4);
    const o = turn(t, [12, 20, 45], 20);
    expect(Object.values(state(t).scores)).toEqual([0, 0, 0, 0]);
    t.pass();
    expect(state(t).scores).toEqual(o.points);
    while (!state(t).last) t.pass();
    expect(turn(t, [12, 20, 45], 20).points[state(t).talker]).toBe(2 * (2 + 4));
  });

  it("lets somebody watch one first, once, in round one", () => {
    const t = table(4);
    const shy = state(t).talker;
    const [a] = couch(t);
    expect(view(t, shy).mine!.pass).toBe(true);
    expect(view(t, a).mine!.pass).toBe(false);
    expect(t.move(a, { type: "pass" }, { quiet: true }).ok).toBe(false);
    const step = t.step;
    t.move(shy, { type: "pass" });
    expect(t.step).not.toBe(step);
    expect(state(t).talker).not.toBe(shy);
    expect(view(t, null).line).toMatch(/would rather watch one first/);
    // Whoever is up now has as much time to understand it all as the first one had.
    expect(t.table.clock!.total).toBe(15_000);
    const talkers: string[] = [];
    while (state(t).round === 1) {
      talkers.push(state(t).talker);
      if (state(t).talker === shy) expect(view(t, shy).mine!.pass).toBe(false);
      turn(t, [12, 20, 45], 20);
      t.pass();
    }
    expect(talkers).toHaveLength(4);
    expect(talkers.at(-1)).toBe(shy);
    to(t, "pick");
    expect(view(t, state(t).talker).mine!.pass).toBe(false);
  });

  it("doesn't let everybody pass for ever, nor a crowd ask for the last word", () => {
    for (const people of [2, 4, 9]) {
      const t = table(people);
      let passed = 0;
      while (view(t, state(t).talker).mine!.pass) {
        t.move(state(t).talker, { type: "pass" });
        passed++;
      }
      expect(passed).toBe(people === 9 ? 7 : people - 1);
      const shy = [...state(t).passed];
      const talkers: string[] = [];
      while (!t.over) {
        if (state(t).last) expect(people < 9 || !shy.includes(state(t).talker)).toBe(true);
        talkers.push(state(t).talker);
        const turn = state(t).turn;
        while (!t.over && (state(t).turn === turn || state(t).phase === "break")) t.pass();
      }
      expect(talkers).toHaveLength(people === 9 ? 9 : people * 2);
    }
  });

  it("has a last word also when whoever was to have it leaves", () => {
    const t = table(4);
    while (!(state(t).round === 2 && state(t).queue.length === 1 && state(t).phase === "pick")) t.pass();
    t.leave(state(t).queue[0]);
    expect(state(t).last).toBe(false);
    turn(t, [12, 45], 20);
    t.pass();
    expect(state(t)).toMatchObject({ phase: "pick", last: true });
    // And also when they walk out in the middle of it.
    toStage(t, [12, 45]);
    down(t);
    const { talker } = state(t);
    t.leave(talker);
    expect(state(t)).toMatchObject({ phase: "pick", last: true });
    expect(state(t).talker).not.toBe(talker);
    t.play();
    expect(state(t).hadLast).toBe(true);
  });

  it("goes on to the next person when the talker walks out", () => {
    const t = table(4);
    toStage(t, [12, 20, 45]);
    const who = state(t).talker;
    down(t);
    t.leave(who);
    expect(state(t).phase).toBe("pick");
    expect(state(t).talker).not.toBe(who);
    expect(Object.values(state(t).scores)).toEqual([0, 0, 0, 0]);
    t.play();
    expect(state(t).log.some((l) => l.talker === who)).toBe(false);
  });

  it("keeps the turn of somebody who drops out and comes back, whoever is up", () => {
    /** Leaves when `when` comes true, is back when `again` does, and then the evening is played to its end. */
    const evening = (when: (s: State) => string | false | undefined, again: (s: State) => boolean) => {
      const t = table(4);
      let who: string | false | undefined = false;
      while (!(who = when(state(t)))) t.pass();
      t.leave(who);
      while (!again(state(t))) t.pass();
      back(t, who);
      while (!t.over) t.pass();
      expect(state(t).hadLast).toBe(true);
      return state(t).log.map((l) => l.talker).filter((id) => id === who).length;
    };
    const round = (n: number, phase: State["phase"]) => (s: State) => s.round === n && s.phase === phase;
    const last = (s: State) => s.round === 1 && s.queue.length === 0 && s.phase === "bet" && s.talker;
    // They were up at the end of round one, and are back in the break, or when round two is on.
    expect(evening(last, round(2, "break"))).toBe(1);
    expect(evening(last, round(2, "bet"))).toBe(1);
    // Somebody else was up, in either round.
    expect(evening((s) => s.phase === "bet" && s.queue[2], (s) => s.log.length === 2)).toBe(2);
    expect(evening((s) => round(2, "bet")(s) && s.queue[1], (s) => s.log.length === 5)).toBe(2);
    // They were up in round two.
    expect(evening((s) => round(2, "stage")(s) && s.talker, (s) => s.log.length === 5)).toBe(2);
  });

  it("doesn't count on somebody who has left", () => {
    const t = table(4);
    const [who] = state(t).queue;
    t.leave(who);
    to(t, "break");
    expect(view(t, null).encore).toHaveLength(3);
    expect(view(t, null).encore).not.toContain(who);
    expect(view(t, null).line).toMatch(/^Everybody talks once more/);
  });

  it("has one last word however people come and go, and nobody talks twice in a round", () => {
    for (let seed = 1; seed <= 60; seed++) {
      const r = seededRng(seed);
      const t = table(2 + (seed % 8), seed);
      const talks: { who: string; round: number; last: boolean }[] = [];
      while (!t.over) {
        const s = state(t);
        const here = t.people.filter((p) => !p.gone).map((p) => p.id);
        const away = t.people.filter((p) => p.gone).map((p) => p.id);
        expect(["break", "reveal"].includes(s.phase) || here.includes(s.talker), `${seed}`).toBe(true);
        const x = r();
        if (x < 0.08 && here.length > 2) t.leave(r() < 0.4 && here.includes(s.talker) ? s.talker : here[Math.floor(r() * here.length)]);
        else if (x < 0.2 && away.length) back(t, away[Math.floor(r() * away.length)]);
        else if (s.phase === "stage" && !s.locked) talk(t, 5 + Math.floor(r() * 50));
        else {
          if (s.phase === "reveal") talks.push({ who: s.talker, round: s.round, last: s.last });
          t.pass();
        }
      }
      expect(talks.map((x) => x.last).lastIndexOf(false), `${seed}`).toBe(talks.length - 2);
      expect(talks.at(-1)!.last, `${seed}`).toBe(true);
      // Only the last word can go to somebody for a second time: when whoever was to have it has left.
      const turns = talks.filter((x) => !x.last).map((x) => `${x.who} ${x.round}`);
      expect(new Set(turns).size, `${seed}`).toBe(turns.length);
    }
  });

  it("stops waiting for somebody on the couch who has left", () => {
    const t = table(4);
    to(t, "bet");
    const [a, b, c] = couch(t);
    t.move(a, { type: "bet", n: 9 });
    t.move(b, { type: "bet", n: 9 });
    t.leave(c);
    expect(state(t).locked).toBe(true);
  });

  it("finds a turn for somebody who arrives in round one", () => {
    const t = table(3);
    turn(t, [12, 20], 20);
    t.arrive("p50");
    t.play();
    expect(state(t).log.some((l) => l.talker === "p50")).toBe(true);
  });

  it("scores exactly nothing for phones that do nothing", () => {
    const t = table(4);
    while (!t.over) t.pass();
    expect(Object.values(state(t).scores)).toEqual([0, 0, 0, 0]);
    expect(state(t).log).toHaveLength(8);
  });
});

describe("the subjects", () => {
  const shelf = (name: string) => SUBJECTS.filter((s) => s.shelf === name);

  it("are many, all different, and fit on a screen", () => {
    expect(SUBJECTS.length).toBeGreaterThanOrEqual(110);
    for (const name of ["complain", "explain", "wonder"]) expect(shelf(name).length, name).toBeGreaterThanOrEqual(34);
    expect(shelf("person").length).toBeGreaterThanOrEqual(24);
    expect(new Set(SUBJECTS.map((s) => s.id)).size).toBe(SUBJECTS.length);
    expect(new Set(SUBJECTS.map((s) => s.text.toLowerCase())).size).toBe(SUBJECTS.length);
    for (const { id, text } of SUBJECTS) {
      const shown = textOf(id, "Bartholomewwww");
      expect(shown.length, shown).toBeLessThanOrEqual(84);
      expect(shown, id).toMatch(/^[A-Z].*\?/);
      expect(shown, id).toMatch(/[.?]$/);
      expect(shown, id).not.toMatch(/[—–!{}]|\s\s/);
      expect(text.includes("{name}"), id).toBe(id.startsWith("p-"));
    }
  });

  it("don't come back while there are others", () => {
    const seen: Record<string, number> = {};
    for (let game = 1; game <= 3; game++) {
      const deck = drawDeck(11, seededRng(game), seen);
      for (const id of Object.values(deck).flat()) {
        if (!id.startsWith("p-") || game < 3) expect(seen[id], id).toBeUndefined();
        seen[id] = game;
      }
    }
  });

  it("give the couch something to say that fits, without repeating itself", () => {
    expect(QUESTIONS.length).toBeGreaterThanOrEqual(30);
    expect(COMPLIMENTS.length).toBeGreaterThanOrEqual(30);
    for (const q of QUESTIONS) expect(q).toMatch(/^[^!—]{8,44}\?$/);
    for (const c of COMPLIMENTS) expect(c).toMatch(/^[^!—?]{8,44}\.$/);
    // "No 'stop', no numbers."
    for (const c of [...COMPLIMENTS, ...QUESTIONS]) expect(c).not.toMatch(/\bstop|\d|seconds|time's/i);
    expect(new Set([...QUESTIONS, ...COMPLIMENTS]).size).toBe(QUESTIONS.length + COMPLIMENTS.length);
    for (const kind of ["ask", "praise"] as const) {
      for (const t of [8, 30]) {
        const said = Array.from({ length: 12 }, (_, n) => cue(kind, 23, n, t));
        expect(new Set(said).size).toBe(said.length);
      }
    }
  });

  it("don't ask about the turning point before there has been one", () => {
    const early = new Set(Array.from({ length: 200 }, (_, i) => cue("ask", i, i % 5, LATE_FROM - 1)));
    const late = new Set(Array.from({ length: 200 }, (_, i) => cue("ask", i, i % 5, LATE_FROM)));
    expect(QUESTIONS.filter((q) => !early.has(q))).toHaveLength(4);
    expect(early).not.toContain("What was the turning point?");
    expect(late.size).toBe(QUESTIONS.length);
  });

  it("come with one short line for every moment, true in every case", () => {
    const seats = ["Bartholomewwww", "Alexandrinaaaa", "Maximilianooo", "Bernadetteeee", "Christopherrrr", "Wilhelminaaaaa", "Theodoreeeeeee"].map((name, i) => ({ id: `p${i}`, name }));
    const lines = [breakLine(4, 4), breakLine(2, 6), breakLine(1, 4), stageLine(seats, "p0", false), stageLine(seats, "p0", true), idleLine(seats, "p0"), RULE.later, RULE.only];
    const base: Turn = { seats, talker: "p0", first: false, round: 1, opens: false, last: false, handed: null, excused: [], best: [] };
    const pick = (more: Partial<Turn>) => pickLine({ ...base, ...more });
    for (const more of [{}, { first: true }, { last: true }, { handed: "p1" }, { excused: ["p1"] }, { excused: ["p1", "p2"] }, { excused: ["p1", "p2", "p3"] }, { last: true, excused: ["p1"] }, { last: true, excused: ["p1", "p2"] }, { best: ["p0"] }, { round: 2, opens: true }]) lines.push(pick(more));
    // The leader may just have been let off, so whoever opens round two isn't always the leader.
    expect(pick({ round: 2, opens: true })).not.toMatch(/leader/);
    expect(pick({ round: 2, last: true, excused: ["p1"] })).toMatch(/^No time for Alexandrinaaaa\. .*last word.*double/);
    for (const [seconds, end] of [[1, "lift"], [4, "lift"], [28, "lift"], [59, "lift"], [41, "hook"], [60, "hook"], [23, "couch"], [1, "skip"], [23, "line"], [0, "silent"]] as const)
      for (const bets of [{}, { p1: 28 }, { p1: 12, p2: 28, p3: 55 }, { p1: 12, p2: 12, p3: 55 }, { p1: 12, p2: 12, p3: 12, p4: 12, p5: 12 }, { p1: 1, p2: 2, p3: 3 }, { p1: 26, p2: 28, p3: 30 }, { p1: 28, p2: 28, p3: 28, p4: 28, p5: 28, p6: 50 }, { p1: 50, p2: 51, p3: 60 }] as Record<string, number>[])
        for (let n = 0; n < 6; n++) lines.push(verdictLine(E.outcome({ talker: "p0", seconds, end, bets, couch: 3 }), seats, n));
    for (const line of lines) {
      expect(line.length, line).toBeLessThanOrEqual(92);
      expect(line, line).not.toMatch(/[—!]|undefined|NaN|\b1 seconds/);
      expect(line, line).toMatch(/[.?]$/);
    }
    const say = (seconds: number, bets: Record<string, number>, end: E.End = "lift") => verdictLine(E.outcome({ talker: "p0", seconds, end, bets, couch: 3 }), seats, 0);
    expect(say(39, { p1: 28, p2: 12 })).toBe("39 seconds. Nobody was close. Alexandrinaaaa was the least wrong.");
    expect(say(23, { p1: 28 }, "couch")).toBe("The couch called it at 23 seconds. Every bet pays Bartholomewwww.");
    expect(say(23, { p1: 28 }, "line")).toBe("We lost the line at 23 seconds. Open bets don't count.");
    // After the hook the bets that missed still pay, so "for nothing" isn't always true.
    const hooked = (bets: Record<string, number>) => verdictLine(E.outcome({ talker: "p0", seconds: 41, end: "hook", bets, couch: 3 }), seats, 1);
    expect(hooked({ p1: 41 })).toMatch(/for nothing/);
    expect(hooked({ p1: 12 })).not.toMatch(/nothing/);
  });

  it("don't say anything that the flags beside them contradict", () => {
    const seats = ["Dad", "Ana", "Bo", "Cy", "Dee"].map((name, i) => ({ id: `p${i}`, name }));
    const all = (seconds: number, bets: Record<string, number>) => Array.from({ length: 12 }, (_, n) => verdictLine(E.outcome({ talker: "p0", seconds, end: "lift", bets, couch: 4 }), seats, n));
    for (let off = -E.NEAR; off <= E.NEAR; off++)
      for (const bets of [{ p1: 9 - off }, { p1: 9 - off, p2: 9 - off, p3: 40 }, { p1: 9 - off, p2: 40 }] as Record<string, number>[]) {
        const lines = all(9, bets).join(" ");
        expect(/saw it coming|about right/.test(lines), `${off}`).toBe(off !== 0 && Math.abs(off) <= E.CLOSE);
        expect(/close enough|got away with it/.test(lines), `${off}`).toBe(Math.abs(off) > E.CLOSE);
        expect(/^Exactly 9 seconds\. Ana/.test(lines), `${off}`).toBe(off === 0);
      }
    // Not the same sentence for every good bet of the evening.
    expect(new Set(all(9, { p1: 8, p2: 40 })).size).toBeGreaterThan(1);
    expect(new Set(all(9, { p1: 15, p2: 40 })).size).toBeGreaterThan(1);
    // Two of four have bet: that isn't everybody.
    for (const line of [...all(30, { p1: 20, p2: 40 }), ...all(30, { p1: 29, p2: 31 })]) expect(line).not.toMatch(/everybody|\ball\b/i);
  });
});

describe("balance", () => {
  /** How long different people talk. The mind reader has a fair idea of the bets, nobody has a clock or can see the hook. */
  const TALKS: Record<string, (r: Rng, bets: number[]) => number> = {
    ordinary: (r) => 10 + r() * 14 + r() * 14,
    minimalist: (r) => 1 + r() * 4,
    random: (r) => 2 + r() * 55,
    rambler: (r) => 38 + r() * 20,
    "mind reader": (r, bets) => {
      const seen = bets.map((b) => b + (r() - 0.5) * 24);
      const worth = (t: number) => Math.min(3, E.timePays(t)) + seen.filter((b) => Math.abs(b - t) > E.NEAR).length * E.missPays(bets.length);
      const best = Array.from({ length: 27 }, (_, i) => 2 + i * 2).reduce((a, b) => (worth(b) + r() > worth(a) + r() ? b : a));
      return best * (0.85 + r() * 0.3);
    },
    /** Never lets go. This is what the hook is for. */
    endless: () => 99,
  };
  const BETS: ((r: Rng, before: number | null) => number)[] = [(r, b) => (b ?? 22) + (r() - 0.5) * 10, (r) => 48 + r() * 10, (r) => 3 + r() * 12, (r) => 1 + r() * 59];

  const tournament = (kinds: string[], games: number) => {
    const r = seededRng(12);
    const won: Record<string, number> = Object.fromEntries(kinds.map((k) => [k, 0]));
    const played = { ...won };
    let lastWordWon = 0;
    let seconds = 0;
    for (let g = 1; g <= games; g++) {
      const t = table(4, g);
      const began = t.now;
      const kind = (id: string) => kinds[(Number(id.slice(1)) + g) % kinds.length];
      const how = Object.fromEntries(t.people.map((p) => [p.id, BETS[Math.floor(r() * BETS.length)]]));
      for (const p of t.people) played[kind(p.id)]++;
      let behind = "";
      while (!t.over) {
        const s = state(t);
        if (s.phase === "bet" && !s.locked) {
          const before = s.log.filter((l) => l.talker === s.talker).at(-1)?.seconds ?? null;
          wait(t, 7);
          for (const id of couch(t)) if (state(t).phase === "bet") t.move(id, { type: "bet", n: Math.min(60, Math.max(1, Math.round(how[id](r, before)))) });
        } else if (s.phase === "stage") {
          if (s.last && Object.values(s.scores).every((n) => n >= s.scores[s.talker])) behind = s.talker;
          wait(t, 2);
          const at = TALKS[kind(s.talker)](r, Object.values(s.bets));
          t.move(s.talker, { type: "down", at: 2 });
          const until = t.now + (at + 0.9) * 1000;
          while (state(t).phase === "talk" && t.table.clock!.at <= until) t.pass();
          if (state(t).phase !== "talk") continue;
          t.now = until;
          t.move(state(t).talker, { type: "up", at });
        } else if (s.phase === "pick" && !s.locked) {
          wait(t, 6);
          for (const id of couch(t)) t.move(id, { type: "pick", n: 0 });
        } else t.pass();
      }
      const first = t.table.results!.places.filter((p) => p.place === 1).map((p) => p.id);
      for (const id of first) won[kind(id)] += 1 / first.length;
      if (first.includes(behind)) lastWordWon++;
      seconds += (t.now - began) / 1000;
    }
    return { share: (k: string) => won[k] / played[k], lastWord: lastWordWon / games, minutes: seconds / games / 60 };
  };

  it("lets every kind of talker win sometimes, last place too, and is over in nine minutes", () => {
    const kinds = ["minimalist", "ordinary", "random", "rambler", "mind reader"];
    const all = tournament(kinds, 75);
    for (const kind of kinds) {
      expect(all.share(kind), kind).toBeGreaterThan(0.05);
      expect(all.share(kind), kind).toBeLessThan(0.55);
    }
    expect(all.lastWord).toBeGreaterThan(0.04);
    expect(all.minutes).toBeLessThan(9);
  });

  it("doesn't reward a thumb that never comes up", () => {
    expect(tournament(["endless", "random", "rambler", "ordinary"], 30).share("endless")).toBeLessThan(0.25);
  });
});
