/**
 * Wrong Memo, Straight Face, One More Door, Sort Yourself Out, the borrowed
 * lie, and the show running itself.
 */

import { describe, expect, it } from "vitest";
import { DOORS, POINTS, RELAXED_FACTOR, SORT_COUNT, TIMERS } from "@/game/constants";
import { momentSeconds } from "@/game/engine";
import { ALL_STYLES, beatSeconds } from "@/game/pacing";
import { dealSort, planShow } from "@/game/playlist";
import { DEFAULT_SETTINGS } from "@/game/settings";
import { seededRng } from "@/game/rng";
import { doorRisk, scoreFace, scoreMemo, scoreSort } from "@/game/scoring";
import type { Actor, DoorsRound, FaceRound, FibRound, MemoRound, RoundKind, SortRound } from "@/game/types";
import { buildView } from "@/game/view";
import { hostMove, makePick, playerMove } from "./bot";
import { as, HOST, PLAIN, Sim } from "./sim";

function at(kind: RoundKind, players = 5, seed = 3): Sim {
  const sim = new Sim(players, { seed });
  sim.openOnly(kind);
  return sim;
}

/* ------------------------------------------------------------------ */

describe("Wrong Memo", () => {
  const round = (sim: Sim) => sim.state.round as MemoRound;

  it("gives exactly one player the other question", () => {
    const sim = at("memo");
    const r = round(sim);
    expect(sim.ids()).toContain(r.oddId);
    expect(r.question).not.toBe(r.oddQuestion);
    expect(sim.state.deadline).toBe(sim.now + TIMERS.memoWrite * 1000);
  });

  it("pays the people who spot the odd one out, and the odd one out for the people they fool", () => {
    const sim = at("memo");
    const odd = round(sim).oddId!;
    const others = sim.ids().filter((id) => id !== odd);
    sim.answerAll();
    expect(round(sim).step).toBe("vote");
    // One of the four gets it right.
    sim.answerAll((id) => ({ target: id === others[0] ? odd : others.find((o) => o !== id) }));
    const r = round(sim);
    expect(r.beats.map((b) => b.t)).toEqual(["memoVotes", "memoReveal", "scores"]);
    expect(r.beats[1]).toMatchObject({ oddId: odd, spotted: [others[0]], question: r.oddQuestion });
    expect(r.deltas![others[0]].total).toBe(POINTS.memoSpot);
    expect(r.deltas![others[1]].total).toBe(0);
    expect(r.deltas![odd].total).toBe(Math.round((POINTS.memoBlend * 3) / 4 / 10) * 10);
  });

  it("pays the odd one out nothing if they said nothing", () => {
    const res = scoreMemo({ mult: 1, participants: ["a", "b", "c"], oddId: "a", answered: (id) => id !== "a", votes: { b: "c", c: "b" } });
    expect(res.deltas.a.total).toBe(0);
    expect(res.fooled).toEqual(["b", "c"]);
  });

  it("refuses a vote for yourself, and survives the odd one out leaving", () => {
    const sim = at("memo");
    const odd = round(sim).oddId!;
    sim.answerAll();
    const other = sim.ids().find((id) => id !== odd)!;
    expect(sim.try(as(other), { type: "memoVote", seq: sim.state.seq, target: other })).toMatchObject({ ok: false, code: "invalid" });
    sim.host({ type: "kick", pid: odd });
    sim.answerAll((id) => ({ target: sim.ids().find((x) => x !== id) }));
    expect(round(sim).beats[1]).toMatchObject({ t: "memoReveal", oddId: null });
    expect(Object.values(round(sim).deltas!).every((d) => d.total === 0)).toBe(true);
  });
});

/* ------------------------------------------------------------------ */

describe("Straight Face", () => {
  const round = (sim: Sim) => sim.state.round as FaceRound;
  const jokeOf = (sim: Sim, id: string) => round(sim).options.find((o) => o.authors.includes(id))!.id;

  it("shows the winner unsigned, takes guesses, then unmasks them", () => {
    const sim = at("face");
    sim.answerAll();
    expect(round(sim).step).toBe("vote");
    // Everyone but p1 votes for p1; p1 votes for p2.
    sim.answerAll((id) => ({ option: jokeOf(sim, id === "p1" ? "p2" : "p1") }));
    expect(round(sim).step).toBe("reveal");
    expect(round(sim).beats).toEqual([{ t: "faceTop", text: "Joke from p1", voters: ["p2", "p3", "p4", "p5"] }]);
    sim.next();
    expect(round(sim).step).toBe("guess");
    expect(sim.state.deadline).toBe(sim.now + TIMERS.faceGuess * 1000);
    // Two get it right, two don't.
    sim.answerAll((id) => ({ target: id === "p2" || id === "p3" ? "p1" : id === "p1" ? "p2" : "p3" }));
    const r = round(sim);
    expect(r.beats[sim.state.beat]).toMatchObject({ t: "faceUnmask", authors: ["p1"], right: ["p2", "p3"] });
    // The winner had to point at someone too, but their bluff is not reported as a guess.
    expect(r.beats[sim.state.beat]).not.toHaveProperty("guesses.p1");
    expect(r.deltas!.p1.total).toBe(4 * POINTS.faceVote + POINTS.faceWin + 2 * POINTS.faceHide);
    expect(r.deltas!.p2.total).toBe(POINTS.faceVote + POINTS.faceSpot);
    expect(r.deltas!.p5.total).toBe(0);
    sim.next();
    sim.next();
    expect(sim.score("p1")).toBe(r.deltas!.p1.total);
  });

  it("does not pay for your own joke if you refused to vote for anyone else's", () => {
    const res = scoreFace({
      mult: 1,
      participants: ["a", "b", "c"],
      options: [
        { id: "x", text: "X", authors: ["a"] },
        { id: "y", text: "Y", authors: ["b"] },
      ],
      votes: { b: "x", c: "x" },
      topId: "x",
      guesses: {},
    });
    expect(res.deltas.a.total).toBe(0);
  });

  it("refuses a vote for your own joke", () => {
    const sim = at("face");
    sim.answerAll();
    expect(sim.try(as("p1"), { type: "faceVote", seq: sim.state.seq, option: jokeOf(sim, "p1") })).toMatchObject({ ok: false, code: "invalid" });
  });

  it("skips the vote for a single joke, and shrugs at silence", () => {
    const one = at("face");
    one.do(as("p2"), { type: "joke", seq: one.state.seq, text: "Only me" });
    one.timeout();
    expect(round(one).beats[0]).toMatchObject({ t: "faceTop", text: "Only me" });
    const none = at("face");
    none.timeout();
    expect(round(none).beats.map((b) => b.t)).toEqual(["faceSilence", "scores"]);
    none.next();
    none.next();
    expect(none.state.stage).toBe("intro");
  });
});

/* ------------------------------------------------------------------ */

describe("One More Door", () => {
  const round = (sim: Sim) => sim.state.round as DoorsRound;
  /** Runs one door with a loaded dice: roll is 0..1. */
  function door(sim: Sim, roll: number, choices: Record<string, "stay" | "run" | undefined>) {
    const real = sim.rng;
    sim.rng = () => roll;
    for (const id of round(sim).inside.slice()) {
      const choice = choices[id];
      if (choice && round(sim).step === "choose") sim.do(as(id), { type: "door", seq: sim.state.seq, choice });
    }
    if (round(sim).step === "choose") sim.timeout();
    sim.rng = real;
  }

  it("gets riskier with every person who stays", () => {
    for (let d = 0; d < DOORS.loot.length; d++) {
      expect(doorRisk(d, 5, 5)).toBe(DOORS.crowd[d]);
      expect(doorRisk(d, 1, 10)).toBe(DOORS.solo[d]);
      expect(doorRisk(d, 3, 5)).toBeLessThanOrEqual(doorRisk(d, 4, 5));
      expect(doorRisk(d, 0, 5)).toBe(0);
    }
  });

  it("lets runners keep their bags while the rest go deeper, until the alarm", () => {
    const sim = at("doors", 4);
    door(sim, 0.99, { p1: "run", p2: "stay", p3: "stay", p4: "stay" });
    let r = round(sim);
    expect(r.beats[0]).toMatchObject({ t: "doorsTurn", door: 0, ran: ["p1"], stayed: ["p2", "p3", "p4"], alarm: false, over: false });
    expect(r.bags).toEqual({ p1: 100, p2: 200, p3: 200, p4: 200 });
    sim.next();
    expect(round(sim)).toMatchObject({ step: "choose", door: 1, inside: ["p2", "p3", "p4"] });
    expect(sim.try(as("p1"), { type: "door", seq: sim.state.seq, choice: "stay" })).toMatchObject({ ok: false, code: "not_now" });
    door(sim, 0, { p2: "run", p3: "stay", p4: "stay" });
    r = round(sim);
    expect(r.beats[1]).toMatchObject({ alarm: true, over: true, ran: ["p2"] });
    expect(r.caught).toEqual(["p3", "p4"]);
    expect([r.deltas!.p1.total, r.deltas!.p2.total, r.deltas!.p3.total, r.deltas!.p4.total]).toEqual([100, 200, 0, 0]);
  });

  it("drops the bag of anyone who freezes", () => {
    const sim = at("doors", 4);
    door(sim, 0.99, { p1: "stay", p2: "stay", p3: "stay" });
    expect(round(sim).beats[0]).toMatchObject({ froze: ["p4"] });
    expect(round(sim).bags.p4).toBe(0);
    expect(round(sim).inside).toEqual(["p1", "p2", "p3"]);
  });

  it("ends after the last door with everyone still inside getting out rich", () => {
    const sim = at("doors", 3);
    for (let d = 0; d < DOORS.loot.length; d++) {
      door(sim, 0.999, { p1: "stay", p2: "stay", p3: "stay" });
      if (d < DOORS.loot.length - 1) sim.next();
    }
    const total = DOORS.start + DOORS.loot.reduce((a, b) => a + b, 0);
    expect(round(sim).beats.at(-1)!.t).toBe("scores");
    expect(round(sim).deltas!.p1.total).toBe(total);
  });
});

/* ------------------------------------------------------------------ */

describe("Sort Yourself Out", () => {
  const round = (sim: Sim) => sim.state.round as SortRound;

  it("deals the right number, with both piles in it", () => {
    const deck = new Sim(3).content.sorts[0];
    for (let seed = 1; seed < 40; seed++) {
      const items = dealSort(deck, seededRng(seed)).items;
      expect(items).toHaveLength(SORT_COUNT);
      expect(new Set(items.map((i) => i.text)).size).toBe(SORT_COUNT);
      const left = items.filter((i) => i.side === 0).length;
      expect(left).toBeGreaterThanOrEqual(SORT_COUNT / 2 - 1);
      expect(left).toBeLessThanOrEqual(SORT_COUNT / 2 + 1);
    }
  });

  it("takes answers in batches, and never lets an old one be rewritten", () => {
    const sim = at("sort");
    const seq = sim.state.seq;
    const good = round(sim).q.items.map((i) => i.side);
    const bad = good.map((x) => 1 - x);
    sim.do(as("p1"), { type: "sort", seq, answers: good.slice(0, 4) });
    expect(sim.try(as("p1"), { type: "sort", seq, answers: good.slice(0, 4) })).toMatchObject({ ok: true, changed: false });
    sim.do(as("p1"), { type: "sort", seq, answers: bad.slice(0, 8) });
    expect(round(sim).answers.p1).toEqual([...good.slice(0, 4), ...bad.slice(4, 8)]);
    expect(sim.try(as("p1"), { type: "sort", seq, answers: [2] })).toMatchObject({ ok: false, code: "invalid" });
  });

  it("ends early when everyone is through the pile, and shows the ones that fooled people", () => {
    const sim = at("sort", 3);
    const good = round(sim).q.items.map((i) => i.side);
    sim.answerAll((id) => ({ answers: id === "p1" ? good : [1 - good[0], ...good.slice(1)] }));
    const r = round(sim);
    expect(r.step).toBe("reveal");
    expect(r.beats.map((b) => b.t)).toEqual(["sortResult", "sortTricky", "scores"]);
    expect(r.beats[1]).toMatchObject({ items: [{ text: r.q.items[0].text, wrong: 2, of: 3 }] });
    expect(r.deltas!.p1.total).toBe(SORT_COUNT * POINTS.sortRight);
    expect(r.deltas!.p2.total).toBe((SORT_COUNT - 1) * POINTS.sortRight - POINTS.sortWrong);
  });

  it("makes mashing one button worthless", () => {
    const items = dealSort(new Sim(3).content.sorts[0], seededRng(4)).items;
    const res = scoreSort({ mult: 1, participants: ["a"], items, answers: { a: items.map(() => 0) } });
    expect(res.deltas.a.total).toBeLessThanOrEqual(2 * POINTS.sortRight);
  });
});

/* ------------------------------------------------------------------ */

describe("borrowing a lie", () => {
  it("offers three house lies to choose from, and only on the phone that asked", () => {
    const sim = at("fib", 4);
    const seq = sim.state.seq;
    const r = () => sim.state.round as FibRound;
    expect(sim.try(as("p1"), { type: "borrow", seq, choice: 0 })).toMatchObject({ ok: true });
    // Asking comes first, whatever was sent along with it.
    expect(r().lies.p1).toBeUndefined();
    expect(r().offers!.p1).toHaveLength(3);
    expect(new Set(r().offers!.p1).size).toBe(3);
    expect(sim.try(as("p1"), { type: "borrow", seq })).toMatchObject({ ok: true, changed: false });
    expect(sim.try(as("p1"), { type: "borrow", seq, choice: 7 })).toMatchObject({ ok: false, code: "invalid" });
    const seen = (id: string) => JSON.stringify(buildView(sim.state, id === "host" ? HOST : as(id), { version: 1, now: sim.now, presence: {} }));
    for (const lie of r().offers!.p1) {
      expect(seen("p1")).toContain(lie);
      expect(seen("p2")).not.toContain(lie);
      expect(seen("host")).not.toContain(lie);
    }
    // Having looked is no reason not to write one after all.
    sim.do(as("p1"), { type: "lie", seq, text: "My own" });
    expect(r().borrowed?.p1).toBeUndefined();
    expect(seen("p1")).not.toContain("offers");
  });

  it("hands over a house lie nobody else has, worth half when it fools someone", () => {
    const sim = at("fib", 4);
    const seq = sim.state.seq;
    const r = () => sim.state.round as FibRound;
    for (const [i, id] of ["p1", "p2"].entries()) {
      sim.do(as(id), { type: "borrow", seq });
      sim.do(as(id), { type: "borrow", seq, choice: r().offers![id].findIndex((lie) => i === 0 || lie !== r().lies.p1) });
    }
    expect(r().lies.p1).toBeTruthy();
    expect(r().lies.p1).not.toBe(r().lies.p2);
    expect(sim.try(as("p1"), { type: "borrow", seq })).toMatchObject({ ok: true, changed: false });
    sim.answerAll((id) => (id === "p1" || id === "p2" ? undefined : { text: `Own ${id}` }));
    // p1 and p2 already answered, so only the last two were needed.
    expect(r().step).toBe("pick");
    const borrowed = r().options.find((o) => o.authors.includes("p1"))!;
    const own = r().options.find((o) => o.authors.includes("p3"))!;
    sim.answerAll((id) => ({ option: id === "p1" || id === "p3" ? r().options.find((o) => o.truth)!.id : id === "p2" ? borrowed.id : own.id }));
    expect(r().deltas!.p1.total).toBe(POINTS.fibTruth + POINTS.fibFool * POINTS.borrowedShare);
    expect(r().deltas!.p3.total).toBe(POINTS.fibTruth + POINTS.fibFool);
    // The TV says whose lie was borrowed, so half pay never looks like a mistake.
    const shown = r().beats.filter((b) => b.t === "fibLie");
    expect(shown.find((b) => b.authors.includes("p1"))).toMatchObject({ borrowed: ["p1"] });
    expect(shown.find((b) => b.authors.includes("p3"))?.borrowed ?? []).toEqual([]);
  });
});

/* ------------------------------------------------------------------ */

describe("the show running itself", () => {
  it("puts a clock on everything after the lobby, and plays to the end with nobody pressing Next", () => {
    for (const players of [3, 6, 10]) {
      const sim = new Sim(players, { seed: players });
      sim.start();
      let guard = 0;
      while (sim.state.stage !== "done") {
        if (guard++ > 600) throw new Error("stuck");
        expect(sim.state.deadline, `${sim.state.stage}/${sim.state.round?.kind}/${sim.state.round?.step}`).not.toBeNull();
        sim.timeout();
      }
      expect(sim.state.deadline).toBeNull();
    }
  });

  it("still lets the host jump ahead, and gives the next moment a full clock of its own", () => {
    const sim = at("fib", 4);
    sim.answerAll();
    sim.answerAll();
    const first = momentSeconds(sim.state)!;
    expect(sim.state.deadline).toBe(sim.now + Math.round(first * 1000));
    sim.wait(1000);
    sim.next();
    expect(sim.state.deadline).toBe(sim.now + Math.round(momentSeconds(sim.state)! * 1000));
  });

  it("pauses a reveal, and picks up where it left off", () => {
    const sim = at("trust", 4);
    sim.answerAll();
    sim.answerAll();
    const total = sim.state.deadline! - sim.now;
    sim.wait(2000);
    sim.host({ type: "pause", seq: sim.state.seq });
    sim.wait(120_000);
    expect(sim.try(HOST, { type: "tick", seq: sim.state.seq })).toMatchObject({ changed: false });
    sim.host({ type: "resume", seq: sim.state.seq });
    expect(sim.state.deadline).toBe(sim.now + total - 2000);
  });

  it("only turns the page for the TV, and shows a moment again if the TV was asleep", () => {
    const sim = at("trust", 4);
    sim.answerAll();
    sim.answerAll();
    const { seq, beat } = sim.state;
    sim.now = sim.state.deadline! + 1;
    expect(sim.try(as("p1"), { type: "tick", seq })).toMatchObject({ changed: false });
    sim.wait(60_000);
    sim.host({ type: "tick", seq });
    expect(sim.state).toMatchObject({ seq, beat });
    expect(sim.state.deadline).toBeGreaterThan(sim.now);
    sim.timeout();
    expect(sim.state.seq).toBeGreaterThan(seq);
  });

  it("can be switched off and on in the middle of a reveal", () => {
    const sim = at("trust", 4);
    sim.answerAll();
    sim.answerAll();
    sim.host({ type: "settings", patch: { auto: false } });
    expect(sim.state.deadline).toBeNull();
    sim.host({ type: "settings", patch: { auto: true } });
    expect(sim.state.deadline).not.toBeNull();
    expect(sim.try(HOST, { type: "settings", patch: { styles: ["fib"] } })).toMatchObject({ ok: false, code: "not_now" });
  });

  it("gives a title card with rules on it time to be read, every Dilemma included", () => {
    const sim = new Sim(4, { settings: { prophecy: false, styles: ["dilemma"] } });
    sim.toFirstIntro();
    for (let game = 0; game < 2; game++) {
      expect(sim.state.stage).toBe("intro");
      expect(sim.state.deadline).toBe(sim.now + TIMERS.introFirst * 1000);
      sim.playRound();
      while (sim.state.stage !== "intro") sim.next();
    }
  });

  it("stretches reveals too at a relaxed pace", () => {
    const sim = new Sim(4, { settings: { pace: "relaxed" } });
    sim.openOnly("read");
    sim.answerAll();
    const beat = sim.state.round!.beats[0];
    expect(sim.state.deadline).toBe(sim.now + Math.round(beatSeconds(beat) * RELAXED_FACTOR * 1000));
  });
});

/* ------------------------------------------------------------------ */

describe("the running order", () => {
  const kinds = (styles: readonly RoundKind[], seed: number, ending: "detector" | "last" = "last") =>
    planShow({ ...DEFAULT_SETTINGS, ending, styles: styles.slice() }, seededRng(seed)).map((act) => act.map((block) => block.kind));

  it("closes with The Lie Detector, after two Fibs and one of everything else", () => {
    for (let seed = 1; seed <= 200; seed++) {
      const order = kinds(ALL_STYLES, seed, "detector").flat();
      expect(order).toHaveLength(14);
      expect(order.indexOf("detector")).toBe(13);
      expect(new Set(order).size).toBe(ALL_STYLES.length + 1);
      expect(order.filter((k) => k === "fib")).toHaveLength(2);
      for (let i = 1; i < order.length; i++) expect(order[i], order.join()).not.toBe(order[i - 1]);
    }
  });

  it("gives every game a turn, opens gently and never plays the same game twice in a row", () => {
    const orders = new Set<string>();
    for (let seed = 1; seed <= 200; seed++) {
      const acts = kinds(ALL_STYLES, seed);
      expect(acts.map((act) => act.length)).toEqual([5, 5, 4]);
      const order = acts.flat();
      orders.add(order.join());
      expect(order).toHaveLength(14);
      expect(new Set(order).size).toBe(ALL_STYLES.length);
      expect(order.at(-1)).toBe("fib");
      expect(["fib", "read", "memo", "sort", "gift"]).toContain(order[0]);
      for (let i = 1; i < order.length; i++) expect(order[i], order.join()).not.toBe(order[i - 1]);
      for (const kind of acts[0]) expect(["dilemma", "doors"]).not.toContain(kind);
    }
    // No two nights the same.
    expect(orders.size).toBeGreaterThan(150);
  });

  it("only plays the games the host left on, even if that is a single one", () => {
    for (const styles of [["doors"], ["memo", "face"], ["trust", "sort", "dilemma"]] as RoundKind[][]) {
      const order = kinds(styles, 9).flat();
      expect(order).toHaveLength(14);
      expect(new Set(order)).toEqual(new Set(styles));
    }
    const sim = new Sim(3);
    expect(sim.try(HOST, { type: "settings", patch: { styles: [] } })).toMatchObject({ ok: false, code: "invalid" });
  });

  it("can hide the Rat in the only Fib of a short show, but not every night", () => {
    let nights = 0;
    let rats = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const sim = new Sim(5, { seed, settings: { ...PLAIN, length: "short" } });
      sim.start();
      const fibs = sim.state.playlist.filter((it) => it.kind === "fib");
      if (fibs.length !== 1) continue;
      nights++;
      if (fibs[0].rat) rats++;
    }
    expect(nights).toBeGreaterThan(20);
    expect(rats).toBeGreaterThan(nights * 0.5);
    expect(rats).toBeLessThan(nights);
  });
});

/* ------------------------------------------------------------------ */

describe("a phone left face down on the table", () => {
  it("ends every show on nothing, whatever the others do around it", () => {
    for (let seed = 1; seed <= 40; seed++) {
      const sim = new Sim(4, { seed, settings: { length: seed % 2 ? "full" : "short" } });
      const [idle, ...others] = sim.ids();
      const pick = makePick(sim.ctx.rng);
      const view = (viewer: Actor) => buildView(sim.state, viewer, { version: 1, now: sim.now, presence: sim.allPresent() });
      sim.start();
      while (sim.state.stage !== "done") {
        sim.wait(500);
        const press = hostMove(view(HOST));
        if (press) {
          sim.host(press);
          continue;
        }
        let moved = false;
        for (const id of others) {
          const move = playerMove(view(as(id)), pick);
          // Hold on to a parcel for a moment, or it would never burn down.
          if (move && !(move.type === "throw" && sim.ctx.rng() > 0.2)) moved = sim.try(as(id), move).ok || moved;
        }
        const burning = sim.state.round?.kind === "hot" && sim.now < sim.state.deadline!;
        if (!moved && !burning) sim.timeout();
      }
      expect(sim.score(idle), `seed ${seed}`).toBe(0);
    }
  }, 30_000);
});
