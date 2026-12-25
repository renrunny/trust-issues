/**
 * What the show remembers and what it does with it: The Lie Detector, the
 * finale's envelope, secrets told in the lobby, twists, reactions, and the
 * clock that hurries along when only one phone is left.
 */

import { describe, expect, it } from "vitest";
import { CHEER_LIMIT, DETECTOR, DOORS, EXTEND_SECONDS, HOT, LAST_CALL, NOBODY, SECRETS_MAX, TIMERS } from "@/game/constants";
import { drawStatements, isAnswer, SECRETS, secretsFor, secretText } from "@/game/detector";
import { momentSeconds } from "@/game/engine";
import { reportFor, showResult, standings } from "@/game/finale";
import { bondsOf, quoteOfTheNight, tellingBonds } from "@/game/night";
import { seededRng } from "@/game/rng";
import { judge } from "@/game/scoring";
import { countWords, twistsFor, TWISTS, TWIST_IDS } from "@/game/twists";
import type { Beat, DetectorRound, DetectorView, FibRound, MemoRound, PlayerId, RoundKind, Settings, TwistId } from "@/game/types";
import { buildView, type Viewer } from "@/game/view";
import { as, HOST, PLAIN, Sim } from "./sim";

const view = (sim: Sim, viewer: Viewer = { kind: "host" }) => buildView(sim.state, viewer, { version: 1, now: sim.now, presence: sim.allPresent() });
const player = (id: PlayerId): Viewer => ({ kind: "player", id });

/** Plays until the first statement of The Lie Detector is up. */
function atDetector(players = 4, seed = 1, settings: Partial<Settings> = {}): { sim: Sim; r: () => DetectorRound } {
  const sim = new Sim(players, { seed, settings: { mode: "pick", amounts: { fib: 1, read: 1 }, prophecy: false, ...settings } });
  sim.toFirstIntro();
  while (sim.state.round?.kind !== "detector") {
    if (sim.state.stage === "board") sim.next();
    else sim.playRound();
  }
  sim.next();
  return { sim, r: () => sim.state.round as DetectorRound };
}

/** Everyone calls it, and the chair swears. */
function settle(sim: Sim, r: DetectorRound, swear: boolean | null, call: (id: PlayerId) => boolean | null): void {
  const { who } = r.statements[r.no];
  const seq = sim.state.seq;
  if (swear !== null) sim.do(as(who), { type: "swear", seq, truth: swear });
  for (const id of sim.ids()) {
    const truth = id === who ? null : call(id);
    if (truth !== null) sim.do(as(id), { type: "call", seq, truth });
  }
  if (sim.state.seq === seq) sim.timeout();
}

describe("The Lie Detector", () => {
  it("puts everybody in the chair twice with four, once with more, leader first and last place last", () => {
    for (const [n, turns] of [[3, 2], [4, 2], [5, 1], [8, 1]] as const) {
      const { sim, r } = atDetector(n, n);
      const chairs = r().statements.map((st) => st.who);
      expect(chairs).toHaveLength(n * turns);
      for (const id of sim.ids()) expect(chairs.filter((x) => x === id)).toHaveLength(turns);
      const scores = chairs.map((id) => sim.score(id));
      expect(scores[0]).toBe(Math.max(...scores));
      expect(scores.at(-1)).toBe(Math.min(...scores));
      for (const [i, st] of r().statements.entries()) {
        const double = i >= (turns === 2 ? n : n - 2);
        expect(st).toMatchObject({ double, pts: r().statements[0].pts * (double ? 2 : 1) });
      }
      const truths = r().statements.filter((st) => st.truth).length;
      expect(truths).toBeGreaterThan(0);
      expect(truths).toBeLessThan(chairs.length);
    }
  });

  it("pays for a right call, and pays the chair for every wrong one", () => {
    const base = { participants: ["a", "b", "c", "d"], chair: "a", truth: false, calls: { b: false, c: true, d: true }, pts: 200 };
    expect(judge({ ...base, swore: true })).toEqual({ right: ["b"], wrong: ["c", "d"], earned: { b: 200, a: 400 } });
    // The same, in a room with six to fool: a call pays the same, a fool pays half.
    const crowd = { ...base, participants: ["a", "b", "c", "d", "e", "f", "g"], swore: true };
    expect(judge(crowd).earned).toEqual({ b: 200, a: 200 });
    // A chair that never swore to anything hasn't fooled anybody.
    expect(judge({ ...base, swore: null }).earned).toEqual({ b: 200 });
    // Saying nothing is neither right nor wrong.
    expect(judge({ ...base, swore: true, calls: {} })).toEqual({ right: [], wrong: [], earned: {} });
  });

  it("tells the chair the truth, moves on when everyone is in, and keeps the last scores dark", () => {
    const { sim, r } = atDetector();
    const total = r().statements.length;
    expect(total).toBe(8);
    const before = Object.fromEntries(sim.ids().map((id) => [id, sim.score(id)]));
    for (let i = 0; i < total; i++) {
      const st = r().statements[r().no];
      expect(r().step).toBe("call");
      expect(view(sim, player(st.who)).round).toMatchObject({ kind: "detector", no: i + 1, my: { chair: true, truth: st.truth } });
      expect(sim.try(as(st.who), { type: "call", seq: sim.state.seq, truth: true })).toMatchObject({ ok: false });
      const other = sim.ids().find((id) => id !== st.who)!;
      expect(sim.try(as(other), { type: "swear", seq: sim.state.seq, truth: true })).toMatchObject({ ok: false });
      settle(sim, r(), !st.truth, () => st.truth);
      const beat = r().beats[sim.state.beat];
      expect(beat).toMatchObject({ t: "detectorResult", no: i + 1, of: total, who: st.who, truth: st.truth, swore: !st.truth, wrong: [], over: i === total - 1 });
      expect("totals" in beat).toBe(i < total - 2);
      sim.next();
    }
    // Straight into the envelope: nobody's score has moved yet.
    expect(r().beats.at(-1)).toEqual({ t: "sealed" });
    for (const id of sim.ids()) expect(sim.score(id)).toBe(before[id]);
    sim.next();
    expect(sim.state.stage).toBe("finale");
    const mult = sim.state.playlist.at(-1)!.mult;
    // Everybody called everything right: three statements at single weight, three at double.
    for (const id of sim.ids()) expect(sim.score(id)).toBe(before[id] + 9 * DETECTOR.stakes[mult] * mult);
  });

  it("skips the turn of anybody who has gone home", () => {
    const { sim, r } = atDetector();
    const leaving = r().statements[2].who;
    sim.host({ type: "kick", pid: leaving });
    const chairs: PlayerId[] = [];
    while (sim.state.stage === "play") {
      if (r().step === "call") {
        chairs.push(r().statements[r().no].who);
        settle(sim, r(), true, () => true);
      } else sim.next();
    }
    expect(chairs).not.toContain(leaving);
    expect(chairs).toHaveLength(6);
    expect(sim.state.stage).toBe("finale");
  });

  it("survives the person in the chair walking out in the middle of it", () => {
    const { sim, r } = atDetector();
    sim.do(as(r().statements[0].who), { type: "leave" });
    sim.playToEnd();
    expect(sim.state.stage).toBe("done");
  });

  it("goes on at once when the chair empties, with the calls that were made", () => {
    const { sim, r } = atDetector();
    const { who, truth } = r().statements[0];
    const [first] = sim.ids().filter((id) => id !== who);
    sim.do(as(first), { type: "call", seq: sim.state.seq, truth });
    sim.do(as(who), { type: "leave" });
    expect(r().step).toBe("reveal");
    expect(r().beats[sim.state.beat]).toMatchObject({ t: "detectorResult", who, right: [first], wrong: [], swore: null });
  });

  it("lets the room hear the oath, even if everybody had made the call before it", () => {
    const { sim, r } = atDetector();
    const { who } = r().statements[0];
    const { seq } = sim.state;
    const callers = sim.ids().filter((id) => id !== who);
    for (const id of callers) sim.do(as(id), { type: "call", seq, truth: true });
    sim.wait(1000);
    sim.do(as(who), { type: "swear", seq, truth: true });
    expect(sim.state).toMatchObject({ seq, deadline: sim.now + LAST_CALL.oath * 1000 });
    expect(view(sim).round).toMatchObject({ step: "call", swore: true });
    sim.timeout();
    expect(r().step).toBe("reveal");
    // The other way round, nobody waits for anything.
    sim.next();
    const next = r().statements[r().no].who;
    sim.do(as(next), { type: "swear", seq: sim.state.seq, truth: true });
    sim.wait(LAST_CALL.oath * 1000);
    for (const id of sim.ids().filter((id) => id !== next)) sim.do(as(id), { type: "call", seq: sim.state.seq, truth: true });
    expect(r().step).toBe("reveal");
  });

  it("remembers which secrets the room has heard, so that no phone asks for one again", () => {
    const { sim } = atDetector(4, 1);
    const [q] = secretsFor("teens");
    sim.state.players[0].secrets = [{ id: q.id, value: 1 }];
    drawStatements(sim.state, sim.ids(), [], 4, seededRng(1));
    expect(sim.state.players[0]).toMatchObject({ secrets: [], asked: [q.id] });
    sim.host({ type: "abort" });
    expect(view(sim, player(sim.state.players[0].id)).me).toMatchObject({ secrets: [], asked: [q.id] });
  });

  it("uses what people told their phones, once, and never says anything false that is true", () => {
    const { sim, r } = atDetector(4, 1);
    expect(r().statements.every((st) => st.from !== "secret")).toBe(true);
    const qs = secretsFor("teens");
    for (let seed = 1; seed <= 40; seed++) {
      const rng = seededRng(seed);
      sim.state.players.forEach((p) => (p.secrets = qs.slice(0, 2).map((q) => ({ id: q.id, value: q.kind === "yesno" ? seed % 2 : 1 }))));
      const drawn = drawStatements(sim.state, sim.ids(), [], 4, rng);
      expect(drawn.filter((st) => st.from === "secret").length).toBeGreaterThanOrEqual(4);
      for (const st of drawn) {
        expect(st.text).not.toMatch(/\{|\}/);
        if (st.truth) expect(st.really).toBeUndefined();
        else expect(st.really).not.toBe(st.text);
      }
    }
    for (const q of qs) {
      const last = q.kind === "yesno" ? 1 : q.kind === "count" ? q.max : q.options.length - 1;
      for (let value = 0; value <= last; value++) {
        expect(isAnswer(q, value)).toBe(true);
        for (let seed = 1; seed <= 12; seed++) {
          const truth = secretText(q, value, "Ann", true, seededRng(seed));
          expect(secretText(q, value, "Ann", false, seededRng(seed))).not.toBe(truth);
        }
      }
      for (const bad of [-1, last + 1, 0.5]) expect(isAnswer(q, bad)).toBe(false);
    }
  });

  it("says only things that happened when it says something true", () => {
    const { sim, r } = atDetector(4, 3);
    const fib = sim.state.playlist.find((it) => it.kind === "fib");
    if (fib?.kind !== "fib") throw new Error("no fib");
    const tonight = r().statements.filter((st) => st.from === "tonight");
    expect(tonight.length).toBeGreaterThan(3);
    for (const st of tonight) {
      const name = sim.state.players.find((p) => p.id === st.who)!.name;
      expect(st.text).toContain(name);
      expect(st.text === st.really).toBe(false);
      if (/came up with the lie/.test(st.text)) expect(st.text.toUpperCase().includes(`LIE FROM ${st.who.toUpperCase()}`)).toBe(st.truth);
    }
  });

  it("leaves a silent phone on nothing, in the chair and out of it", () => {
    const { sim, r } = atDetector();
    const idle = sim.ids()[0];
    sim.state.players.find((p) => p.id === idle)!.score = 0;
    while (sim.state.stage === "play") {
      if (r().step === "reveal") sim.next();
      else settle(sim, r(), r().statements[r().no].who === idle ? null : true, (id) => (id === idle ? null : sim.rng() < 0.5));
    }
    expect(sim.score(idle)).toBe(0);
  });
});

describe("people who come and go around the last act", () => {
  it("still pays everybody when the last one due in the chair leaves while a verdict is up", () => {
    for (const players of [3, 4, 5]) {
      const { sim, r } = atDetector(players);
      const last = r().statements.at(-1)!.who;
      while (r().statements.slice(r().no + 1).some((st) => st.who !== last)) {
        settle(sim, r(), true, () => true);
        sim.next();
      }
      settle(sim, r(), true, () => true);
      const banked = { ...r().banked };
      const before = Object.fromEntries(sim.state.players.map((p) => [p.id, p.score]));
      const mult = r().mult;
      sim.do(as(last), { type: "leave" });
      if (sim.state.round?.step === "reveal" && r().beats[sim.state.beat].t !== "sealed") sim.next();
      expect(r().beats[sim.state.beat].t).toBe("sealed");
      while (sim.state.stage === "play") sim.next();
      for (const p of sim.state.players.filter((x) => !x.gone)) expect(p.score - before[p.id], `${players} players, ${p.id}`).toBe((banked[p.id] ?? 0) * mult);
    }
  });

  it("never shows the final scores on the way, and says who has been in the chair before", () => {
    const { sim, r } = atDetector(6);
    const gone = r().statements.slice(-2).map((st) => st.who);
    for (const id of gone) sim.do(as(id), { type: "leave" });
    while (sim.state.stage === "play") {
      if (r().step === "call") {
        expect((view(sim).round as DetectorView).again).toBe(false);
        settle(sim, r(), true, () => true);
      }
      const beat = r().beats[sim.state.beat];
      if (beat.t === "detectorResult") {
        expect(view(sim).moreBeats).toBe(true);
        if (beat.over) expect(beat.totals).toBeUndefined();
      }
      sim.next();
    }
    expect(sim.state.stage).toBe("finale");
  });

  it("goes straight to the finale if there is nobody left to talk about", () => {
    const sim = new Sim(3, { settings: { mode: "pick", amounts: { read: 1 }, prophecy: false } });
    sim.toFirstIntro();
    for (const id of sim.ids()) sim.do(as(id), { type: "leave" });
    for (let i = 0; i < 50 && sim.state.stage !== "done"; i++) {
      expect(() => view(sim)).not.toThrow();
      if (sim.state.deadline !== null && sim.state.stage === "play" && sim.state.round?.step !== "reveal") sim.timeout();
      else sim.next();
    }
    expect(sim.state.stage).toBe("done");
  });

  it("keeps the places as they were read out, whoever goes home", () => {
    const sim = new Sim(4, { settings: { mode: "pick", amounts: { read: 1 }, prophecy: false, ...PLAIN } });
    const finish = (champ: PlayerId) => {
      sim.host({ type: "start" });
      while (sim.state.stage !== "finale") {
        sim.state.players.forEach((p) => (p.score = p.id === champ ? 9000 : 100 * Number(p.id.slice(1))));
        if (sim.state.stage === "play" && sim.state.round?.step !== "reveal") sim.timeout();
        else sim.next();
      }
    };
    finish("p2");
    while (sim.state.stageBeats[sim.state.beat].t !== "winner") sim.next();
    sim.next();
    const before = reportFor(sim.state, "p4");
    sim.do(as("p2"), { type: "leave" });
    expect(reportFor(sim.state, "p4")).toEqual(before);
    // The TV can still say who it is talking about.
    expect(view(sim).players.map((p) => p.id)).not.toContain("p2");
    expect(view(sim).left).toEqual([{ id: "p2", name: "P2", avatar: expect.any(Number) }]);
    expect(showResult(sim.state)!.players[0]).toMatchObject({ id: "p2", place: 1 });
    expect(sim.state.streaks).toEqual({ p2: 1 });
    // Two in a row counts up. Somebody else in between starts it again.
    sim.join("P5");
    for (const [champ, streak] of [["p4", 1], ["p4", 2], ["p1", 1], ["p4", 1]] as const) {
      sim.host({ type: "again" });
      finish(champ);
      while (sim.state.stage !== "done") sim.next();
      expect(view(sim).players.find((p) => p.id === champ)).toMatchObject({ champion: true, streak });
    }
  });

  it("gives nobody a better score for leaving and coming back", () => {
    const sim = new Sim(4, { settings: { prophecy: false } });
    sim.toFirstIntro();
    sim.state.players.forEach((p, i) => (p.score = [200, 4000, 4500, 5000][i]));
    sim.do(as("p1"), { type: "leave" });
    const back = sim.join("P1");
    expect(sim.state.players.find((p) => p.id === back)!.score).toBe(200);
    const fresh = sim.join("Somebody else");
    expect(sim.state.players.find((p) => p.id === fresh)!.score).toBe(200);
  });
});

describe("the envelope", () => {
  it("opens from the bottom up, whichever game was last", () => {
    for (const ending of ["detector", "last"] as const) {
      const sim = new Sim(5, { seed: 4, settings: { length: "short", ending } });
      while (sim.state.stage !== "finale") {
        if (sim.state.stage === "lobby") sim.toFirstIntro();
        else if (sim.state.stage === "intro" || sim.state.stage === "play") sim.playRound();
        else sim.next();
      }
      expect(sim.state.sealed).toBeDefined();
      expect(view(sim).sealed).toBe(true);
      const sealed = sim.state.sealed!;
      const rows = sim.state.stageBeats.flatMap((b) => (b.t === "places" || b.t === "podium" || b.t === "winner" ? b.rows : []));
      for (const row of rows) expect(row.was).toBe(1 + rows.filter((r) => sealed[r.id] > sealed[row.id]).length);
      const seen: string[] = [];
      while (sim.state.stage === "finale") {
        seen.push(sim.state.stageBeats[sim.state.beat].t);
        sim.next();
      }
      const order = ["quote", "bonds", "award", "prophecyVotes", "places", "podium", "winner"];
      expect(seen.map((t) => order.indexOf(t))).toEqual(seen.map((t) => order.indexOf(t)).sort((a, b) => a - b));
      expect(seen.at(-1)).toBe("winner");
      const after = view(sim);
      expect(after.sealed).toBeUndefined();
      for (const p of after.players) expect(p.score).toBe(sim.score(p.id));
    }
  });

  it("takes up the story where the room last saw the scores", () => {
    const { sim, r } = atDetector(5);
    let lit: Record<PlayerId, number> = {};
    while (sim.state.stage === "play") {
      if (r().step === "call") settle(sim, r(), true, () => true);
      const round = view(sim).round as DetectorView;
      if (!round.dark) lit = round.totals;
      sim.next();
    }
    expect(sim.state.stage).toBe("finale");
    expect(sim.state.sealed).toEqual(lit);
    // The first card out of the envelope is another matter.
    expect(view(sim).players.map((p) => p.score)).toEqual(view(sim).players.map((p) => lit[p.id]));
  });

  it("counts shows won in the same room, once each, and crowns the winner of the last one", () => {
    const sim = new Sim(3, { seed: 2, settings: { mode: "pick", amounts: { hot: 1 } } });
    for (let show = 1; show <= 3; show++) {
      sim.playToEnd();
      const first = standings(sim.state).filter((row) => row.place === 1).map((row) => row.id);
      expect(sim.state.champions).toEqual(first);
      expect(Object.values(sim.state.wins!).reduce((a, b) => a + b, 0)).toBeGreaterThanOrEqual(show);
      expect(view(sim).players.filter((p) => p.champion).map((p) => p.id).sort()).toEqual(first.slice().sort());
      const wins = { ...sim.state.wins };
      sim.host({ type: "again" });
      expect(sim.state.wins).toEqual(wins);
      expect(sim.state.champions).toEqual(first);
    }
  });
});

describe("the memory of the night", () => {
  it("remembers who fooled whom, the best lie, and hands everyone a report", () => {
    const sim = new Sim(4, { seed: 5, settings: { mode: "pick", amounts: { fib: 3 }, ending: "last", prophecy: false, twists: false } });
    sim.toFirstIntro();
    while (sim.state.stage !== "finale") {
      if (sim.state.stage === "intro" || sim.state.stage === "board") sim.next();
      else {
        const r = sim.state.round as FibRound;
        if (r.step === "reveal") sim.next();
        // Everybody falls for p1, every time.
        else if (r.step === "pick") sim.answerAll((id) => ({ option: r.options.find((o) => (id === "p1" ? o.truth : o.authors.includes("p1")))!.id }));
        else sim.answerAll();
      }
    }
    expect(bondsOf(sim.state.night)).toContainEqual({ kind: "fooled", from: "p1", to: "p2", n: 3 });
    expect(tellingBonds(sim.state)[0]).toMatchObject({ kind: "fooled", from: "p1", n: 3 });
    expect(quoteOfTheNight(sim.state)).toMatchObject({ kind: "lie", text: "LIE FROM P1", by: ["p1"], n: 3, of: 3 });
    expect(sim.state.stageBeats[0].t).toBe("quote");
    const early = showResult(sim.state);
    expect(early).toMatchObject({ gameNo: 1, quote: { names: ["P1"] } });
    expect(early!.players[0]).toMatchObject({ id: "p1", place: 1 });
    sim.playToEnd();
    expect(showResult(sim.state)).toEqual(early);
    expect(reportFor(sim.state, "p1")).toMatchObject({ place: 1, of: 4, victim: { n: 3 } });
    expect(reportFor(sim.state, "p2")).toMatchObject({ nemesis: { id: "p1", n: 3 } });
    expect(view(sim, player("p2")).me.report).toEqual(reportFor(sim.state, "p2"));
    expect(view(sim).me.report).toBeUndefined();
  });

  it("gives nothing away before the show is over", () => {
    const sim = new Sim(4);
    sim.toFirstIntro();
    expect(showResult(sim.state)).toBeNull();
    expect(reportFor(sim.state, "p1")).toBeNull();
  });
});

describe("what is said about people", () => {
  it("never calls something a lie that they did at some point in the evening", () => {
    let said = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const sim = new Sim(4, { seed, settings: { mode: "pick", amounts: { trust: 4, doors: 3, hide: 3, hot: 2 }, prophecy: false } });
      // Every question comes from the same category, so that everything can happen twice.
      sim.library.teens.trivia.forEach((q) => (q.category = "Animals"));
      const did = new Set<string>();
      sim.host({ type: "start" });
      let last = -1;
      while (sim.state.stage !== "finale") {
        const r = sim.state.round;
        if (r?.kind === "trust" && r.step === "reveal" && last !== sim.state.index) {
          last = sim.state.index;
          for (const [p, bet] of Object.entries(r.trusts)) if (r.answers[p] !== undefined) did.add(`${p}>${bet}`);
        }
        if (sim.state.stage === "intro" || sim.state.stage === "play") sim.playRound();
        else sim.next();
        for (const c of sim.state.night?.claims ?? []) {
          const m = /^When the category was Animals, P(\d) bet on (?:P(\d)'s|(their own)) brain/.exec(c.no);
          if (!m) continue;
          said++;
          expect(did.has(`p${m[1]}>p${m[2] ?? m[1]}`), c.no).toBe(false);
        }
      }
    }
    expect(said).toBeGreaterThan(0);
  });

  it("puts names in as they are, and makes up numbers as round as the real ones", () => {
    const [yesno, count] = [SECRETS.find((q) => q.kind === "yesno")!, SECRETS.find((q) => q.kind === "count" && q.max >= 100)!];
    const rng = seededRng(4);
    for (const name of ["Ca$$h", "$& Co", "Rob$'"]) {
      expect(secretText(yesno, 1, name, true, rng)).toContain(name);
      expect(secretText(count, 30, name, false, rng)).toContain(name);
    }
    for (let i = 0; i < 60; i++) {
      const n = (value: number) => Number(/\d+/.exec(secretText(count, value, "Ann", false, rng))![0]);
      expect(n(30) % 10).toBe(0);
      expect(n(35) % 5).toBe(0);
      expect(n(30)).not.toBe(30);
      expect(n(5) % 5).toBe(0);
    }
  });

  it("has more than one believable lie for any number", () => {
    const rng = seededRng(9);
    for (const q of SECRETS) {
      if (q.kind !== "count") continue;
      for (let value = 0; value <= q.max; value++) {
        const lies = new Set(Array.from({ length: 60 }, () => secretText({ ...q, say: "{n}" }, value, "Ann", false, rng)).map(Number));
        expect(lies.size, `${q.id}, ${value}`).toBeGreaterThan(1);
        for (const n of lies) {
          expect(n).not.toBe(value);
          expect(n).toBeGreaterThanOrEqual(value < 3 ? 0 : 1);
          expect(n).toBeLessThanOrEqual(q.max);
        }
      }
    }
  });

  it("counts a house lie that was copied out as borrowed", () => {
    const sim = new Sim(4, { settings: { mode: "pick", amounts: { fib: 1 }, prophecy: false, ...PLAIN } });
    sim.toFirstIntro();
    sim.next();
    sim.do(as("p1"), { type: "borrow", seq: sim.state.seq });
    const r = sim.state.round as FibRound;
    sim.do(as("p1"), { type: "lie", seq: sim.state.seq, text: r.offers!.p1[0].toLowerCase() });
    expect((sim.state.round as FibRound).borrowed).toEqual({ p1: true });
  });
});

describe("secrets told in the lobby", () => {
  it("start again when the ages change, and come back when they change back", () => {
    const sim = new Sim(3);
    const [teens, kids] = [secretsFor("teens").filter((q) => q.ages === "teens"), secretsFor("kids").filter((q) => q.ages === "kids")];
    const told = () => view(sim, player("p1")).me.secrets;
    for (const q of teens.slice(0, 3)) sim.do(as("p1"), { type: "secret", id: q.id, value: 1 });
    expect(told()).toHaveLength(3);
    sim.host({ type: "settings", patch: { ages: "kids" } });
    expect(told()).toEqual([]);
    sim.do(as("p1"), { type: "secret", id: kids[0].id, value: 1 });
    expect(told()).toEqual([kids[0].id]);
    sim.host({ type: "settings", patch: { ages: "teens" } });
    expect(told()).toHaveLength(3);
    sim.host({ type: "start" });
    // Whose turn in the chair will be about what they told their phone is nobody's business.
    expect(view(sim).players.every((p) => p.secrets === 0)).toBe(true);
  });

  it("takes three answers, only from players, only before the show, and only real ones", () => {
    const sim = new Sim(3);
    const qs = secretsFor("teens");
    const tell = (i: number, value = 1) => sim.try(as("p1"), { type: "secret", id: qs[i].id, value });
    expect(tell(0)).toMatchObject({ ok: true, changed: true });
    expect(tell(0, 0)).toMatchObject({ ok: true, changed: false });
    expect(tell(1, 999)).toMatchObject({ ok: false });
    expect(sim.try(as("p1"), { type: "secret", id: "nope", value: 1 })).toMatchObject({ ok: false });
    expect(sim.try(HOST, { type: "secret", id: qs[0].id, value: 1 })).toMatchObject({ ok: false });
    expect(view(sim, player("p1")).me.secrets).toEqual([qs[0].id]);
    expect(view(sim).players.map((p) => p.secrets)).toEqual([1, 0, 0]);
    for (let i = 1; i < Math.min(qs.length, SECRETS_MAX + 2); i++) tell(i);
    expect(sim.state.players[0].secrets!.length).toBeLessThanOrEqual(SECRETS_MAX);
    sim.start();
    expect(tell(1)).toMatchObject({ ok: false, code: "not_now" });
  });
});

describe("twists", () => {
  /** Opens a round of this game with this twist, however long it takes to draw one. */
  function twisted(kind: RoundKind, twist: TwistId, players = 4): Sim {
    for (let seed = 1; seed < 400; seed++) {
      const sim = new Sim(players, { seed, settings: { styles: [kind], length: "short", prophecy: false } });
      sim.toFirstIntro();
      // Everybody answers alike in here, so somebody has to be given a lead.
      sim.state.players.forEach((p, i) => (p.score = 1000 * i));
      while (sim.state.stage !== "done") {
        if (sim.state.stage === "intro" && sim.state.round?.kind === kind && sim.state.round.twist === twist) return sim;
        if (sim.state.stage === "intro") sim.playRound();
        else sim.next();
      }
    }
    throw new Error(`no ${twist} ${kind}`);
  }

  it("announce themselves on the title card and stay on screen", () => {
    for (const id of TWIST_IDS) {
      const kind = TWISTS[id].kinds?.[0] ?? "read";
      const sim = twisted(kind, id);
      expect(view(sim).intro!.twist).toBe(id);
      expect(view(sim).intro!.first).toBe(false);
      sim.next();
      expect(view(sim).round!.twist).toBe(id);
    }
  });

  it("change the numbers they say they change", () => {
    const golden = twisted("read", "golden");
    expect(golden.state.round!.mult).toBe(golden.state.playlist[golden.state.index].mult * 2);
    const vault = twisted("doors", "vault");
    vault.next();
    expect(Object.values((vault.state.round as { bags: Record<string, number> }).bags)).toEqual(vault.ids().map(() => DOORS.start * 2));
    const noself = twisted("trust", "noself");
    noself.next();
    expect(noself.try(as("p1"), { type: "trust", seq: noself.state.seq, target: "p1" })).toMatchObject({ ok: false });
    noself.timeout();
    // Whoever forgot to bet has no bet, rather than the one thing that isn't allowed.
    expect((noself.state.round as { trusts: object }).trusts).toEqual({});
    noself.playRound();
    const three = twisted("face", "three");
    three.next();
    expect(three.try(as("p1"), { type: "joke", seq: three.state.seq, text: "one two three four" })).toMatchObject({ ok: false });
    expect(three.try(as("p1"), { type: "joke", seq: three.state.seq, text: " one  two three " })).toMatchObject({ ok: true });
    expect(countWords(" one  two three ")).toBe(3);
    const fuses = twisted("hot", "fuses");
    fuses.next();
    let longest = 0;
    let lots = 0;
    while (fuses.state.stage === "play") {
      const r = fuses.state.round!;
      if (r.step === "reveal") {
        fuses.next();
        continue;
      }
      lots++;
      longest = Math.max(longest, fuses.state.deadline! - fuses.now);
      fuses.answerAll();
    }
    expect(lots).toBe(HOT.short.length);
    expect(longest).toBeLessThanOrEqual(Math.max(...HOT.short.flat()) * 1000);
  });

  it("let the room accuse nobody, and be right about it half of the time", () => {
    const seen = new Set<boolean>();
    for (let i = 0; i < 40 && seen.size < 2; i++) {
      const sim = twisted("memo", "clean");
      sim.rng = seededRng(i + 1);
      sim.next();
      const r = () => sim.state.round as MemoRound;
      const clean = r().clean === true;
      if (seen.has(clean)) continue;
      seen.add(clean);
      expect(r().oddId === null).toBe(clean);
      for (const id of sim.ids()) {
        // No phone may hint at whether there is an odd one out.
        expect(JSON.stringify(view(sim, player(id)))).not.toContain("clean\":");
        sim.do(as(id), { type: "memo", seq: sim.state.seq, text: `answer ${id}` });
      }
      const [a, b, c, d] = sim.ids().sort((x, y) => Number(y === r().oddId) - Number(x === r().oddId));
      sim.do(as(a), { type: "memoVote", seq: sim.state.seq, target: b });
      sim.do(as(b), { type: "memoVote", seq: sim.state.seq, target: NOBODY });
      sim.do(as(c), { type: "memoVote", seq: sim.state.seq, target: NOBODY });
      sim.do(as(d), { type: "memoVote", seq: sim.state.seq, target: a });
      const beats = r().beats;
      const reveal = beats.find((x) => x.t === "memoReveal") as Extract<Beat, { t: "memoReveal" }>;
      expect(reveal.clean === true).toBe(clean);
      expect([...reveal.spotted].sort()).toEqual((clean ? [b, c] : [d]).sort());
      const paid = (beats.find((x) => x.t === "scores") as Extract<Beat, { t: "scores" }>).deltas;
      expect(paid[b].total).toBe(clean ? 400 * r().mult : 0);
      if (!clean) expect(paid[a].total).toBeGreaterThan(0);
    }
    expect(seen.size).toBe(2);
    // Without the twist there is always somebody to find.
    const plain = new Sim(4, { settings: { mode: "pick", amounts: { memo: 1 }, ...PLAIN, prophecy: false } });
    plain.host({ type: "start" });
    while (!(plain.state.stage === "play" && plain.state.round?.step === "write")) plain.next();
    for (const id of plain.ids()) plain.do(as(id), { type: "memo", seq: plain.state.seq, text: `answer ${id}` });
    expect(plain.try(as(plain.ids()[0]), { type: "memoVote", seq: plain.state.seq, target: NOBODY }).ok).toBe(false);
  });

  it("keep away from the Rat, and wait for a second go even when nobody wants things explained", () => {
    for (let seed = 1; seed <= 30; seed++) {
      const sim = new Sim(5, { seed, settings: { length: "full", howto: false, prophecy: false } });
      const played = new Set<string>();
      sim.host({ type: "start" });
      while (sim.state.stage !== "finale") {
        if (sim.state.stage === "intro") {
          const item = sim.state.playlist[sim.state.index];
          const twist = view(sim).intro!.twist;
          if (twist) expect(item.kind === "fib" && item.rat).toBe(false);
          if (twist) expect(played).toContain(item.kind);
          played.add(item.kind);
        }
        if (sim.state.stage === "play" && sim.state.round?.step !== "reveal") sim.timeout();
        else sim.next();
      }
    }
  });

  it("pay the underdogs double, and only them", () => {
    const sim = twisted("read", "underdog");
    const dogs = sim.state.round!.underdogs!;
    const least = Math.min(...sim.ids().map((id) => sim.score(id)));
    expect(dogs).toEqual(sim.ids().filter((id) => sim.score(id) === least));
    sim.next();
    sim.answerAll();
    const { deltas } = sim.state.round!;
    const plain = deltas![sim.ids().find((id) => !dogs.includes(id))!].total;
    for (const id of dogs) expect(deltas![id].total).toBe(plain * 2);
  });

  it("never change the last round, a round somebody is learning, or a kids' word count", () => {
    expect(twistsFor("detector", "teens")).toEqual([]);
    expect(twistsFor("face", "kids")).not.toContain("three");
    for (let seed = 1; seed <= 25; seed++) {
      const sim = new Sim(4, { seed, settings: { length: "full" } });
      sim.toFirstIntro();
      const drawn: TwistId[] = [];
      while (sim.state.stage !== "done") {
        if (sim.state.stage === "intro" && view(sim).intro!.twist) {
          drawn.push(view(sim).intro!.twist!);
          expect(view(sim).intro!.newTo).toEqual([]);
          expect(sim.state.index).toBeLessThan(sim.state.playlist.length - 1);
        }
        if (sim.state.stage === "intro") sim.playRound();
        else sim.next();
      }
      expect(new Set(drawn).size).toBe(drawn.length);
    }
  });
});

describe("reactions", () => {
  it("reach the TV only, count for nothing, and come in small doses", () => {
    const sim = new Sim(3);
    const cheer = (id: PlayerId, e = 0) => sim.try(as(id), { type: "cheer", e });
    for (let i = 0; i < CHEER_LIMIT.count; i++) expect(cheer("p1", i)).toMatchObject({ ok: true, changed: true });
    expect(cheer("p1")).toMatchObject({ ok: true, changed: false });
    expect(cheer("p2")).toMatchObject({ ok: true, changed: true });
    expect(cheer("p2", 99)).toMatchObject({ ok: false });
    expect(sim.try(HOST, { type: "cheer", e: 0 })).toMatchObject({ ok: false });
    expect(view(sim).cheers!.map((c) => c.no)).toEqual([1, 2, 3, 4]);
    expect(view(sim, player("p1")).cheers).toBeUndefined();
    sim.wait(CHEER_LIMIT.showMs + 1);
    expect(view(sim).cheers).toEqual([]);
    expect(cheer("p1")).toMatchObject({ changed: true });
    expect(view(sim).cheers!.map((c) => c.no)).toEqual([5]);
  });

  it("leave the clock and the step alone, and wait while there is something to answer", () => {
    const sim = new Sim(4, { settings: { prophecy: false } });
    sim.openOnly("read");
    expect(sim.try(as("p1"), { type: "cheer", e: 1 })).toMatchObject({ ok: true, changed: false });
    sim.answerAll();
    const { seq, deadline } = sim.state;
    expect(sim.try(as("p1"), { type: "cheer", e: 1 })).toMatchObject({ ok: true, changed: true });
    expect(sim.state).toMatchObject({ seq, deadline });
  });
});

describe("the last one to answer", () => {
  it("gets a shorter clock, and the room is told who it is", () => {
    const sim = new Sim(4, { settings: { prophecy: false } });
    sim.openOnly("read");
    const seq = sim.state.seq;
    const answer = (id: PlayerId) => sim.do(as(id), { type: "read", seq, own: 0, guess: 0 });
    const full = sim.state.deadline!;
    answer("p1");
    answer("p2");
    expect(sim.state.deadline).toBe(full);
    expect(view(sim).waitingFor).toBeUndefined();
    answer("p3");
    expect(sim.state.deadline).toBe(sim.now + LAST_CALL.tap * 1000);
    expect(view(sim).waitingFor).toEqual(["p4"]);
    sim.timeout();
    expect(view(sim).waitingFor).toBeUndefined();
    expect(sim.state.deadline).toBe(sim.now + momentSeconds(sim.state)! * 1000);
  });

  it("never makes a clock longer, and gives a writer more time than a tapper", () => {
    const sim = new Sim(4, { settings: { prophecy: false } });
    sim.openOnly("fib");
    const seq = sim.state.seq;
    sim.wait((TIMERS.write - 5) * 1000);
    const full = sim.state.deadline!;
    for (const id of ["p1", "p2", "p3"]) sim.do(as(id), { type: "lie", seq, text: `From ${id}` });
    expect(sim.state.deadline).toBe(full);
    expect(LAST_CALL.write).toBeGreaterThan(LAST_CALL.tap);
  });

  it("doesn't wait long for phones that have gone to sleep", () => {
    const sim = new Sim(4, { settings: { prophecy: false } });
    sim.openOnly("read");
    sim.asleep = new Set(["p3", "p4"]);
    for (const id of ["p1", "p2"]) sim.do(as(id), { type: "read", seq: sim.state.seq, own: 0, guess: 0 });
    expect(sim.state.deadline).toBe(sim.now + LAST_CALL.away * 1000);
  });

  it("keeps the time a host has given, whoever else answers", () => {
    const sim = new Sim(4, { settings: { prophecy: false } });
    sim.openOnly("read");
    const { seq } = sim.state;
    const full = sim.state.deadline!;
    sim.host({ type: "extend", seq });
    for (const id of ["p1", "p2", "p3"]) sim.do(as(id), { type: "read", seq, own: 0, guess: 0 });
    expect(sim.state.deadline).toBe(full + EXTEND_SECONDS * 1000);
    sim.timeout();
    expect(sim.state.stretched).toBeUndefined();
  });

  it("leaves two players to take their time", () => {
    const sim = new Sim(3, { settings: { prophecy: false } });
    sim.openOnly("dilemma");
    sim.do(as("p3"), { type: "leave" });
    const full = sim.state.deadline;
    sim.do(as("p1"), { type: "dilemma", seq: sim.state.seq, choice: (sim.state.round as { sub: string }).sub === "pot" ? "share" : (sim.state.round as { sub: string }).sub === "unique" ? "1" : "home" });
    expect(sim.state.deadline).toBe(full);
  });
});
