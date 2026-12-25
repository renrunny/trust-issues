import { describe, expect, it } from "vitest";
import { MAX_PLAYERS, POINTS, RECLAIM_MS, TIMERS } from "@/game/constants";
import { joinRoom } from "@/game/engine";
import { standings } from "@/game/finale";
import { ALL_STYLES } from "@/game/pacing";
import { playlistContentIds } from "@/game/playlist";
import type { FibRound, TrustRound } from "@/game/types";
import { as, HOST, PLAIN, Sim } from "./sim";

describe("lobby and joining", () => {
  it("gives every player a unique id and avatar", () => {
    const sim = new Sim(10);
    expect(new Set(sim.state.players.map((p) => p.id)).size).toBe(10);
    expect(new Set(sim.state.players.map((p) => p.avatar)).size).toBe(10);
  });

  it("numbers duplicate names when the first holder is still connected", () => {
    const sim = new Sim(["Sam"]);
    sim.join("sam");
    sim.join("SAM ");
    expect(sim.state.players.map((p) => p.name)).toEqual(["Sam", "sam 2", "SAM 3"]);
  });

  it("hands the seat back when the same name returns after its phone went quiet", () => {
    const sim = new Sim(["Sam", "Kim", "Lee"]);
    const sam = sim.state.players[0];
    const oldHash = sam.tokenHash;
    sim.wait(RECLAIM_MS + 1000);
    const res = joinRoom(sim.state, { name: "Sam", tokenHash: "new-hash", now: sim.now, presence: { [sam.id]: sim.now - RECLAIM_MS - 500 } });
    expect(res.ok && res.how).toBe("reclaimed");
    if (!res.ok) return;
    expect(res.playerId).toBe(sam.id);
    expect(res.state.players).toHaveLength(3);
    expect(res.state.players[0].tokenHash).toBe("new-hash");
    expect(res.state.players[0].tokenHash).not.toBe(oldHash);
  });

  it("rejects empty names", () => {
    const sim = new Sim(3);
    const res = joinRoom(sim.state, { name: "   ", tokenHash: "x", now: sim.now, presence: {} });
    expect(res.ok).toBe(false);
  });

  it("seats extra players in the audience once the room is full", () => {
    const sim = new Sim(MAX_PLAYERS);
    const id = sim.join("Late");
    expect(sim.state.players.find((p) => p.id === id)!.role).toBe("audience");
    expect(sim.ids()).toHaveLength(MAX_PLAYERS);
  });

  it("needs three players to start, and only the host may start", () => {
    const two = new Sim(2);
    expect(two.try(HOST, { type: "start" })).toMatchObject({ ok: false, code: "need_players" });
    const three = new Sim(3);
    expect(three.try(as("p1"), { type: "start" })).toMatchObject({ ok: false, code: "forbidden" });
    expect(three.try(HOST, { type: "start" }).ok).toBe(true);
  });

  it("only lets the host change settings, and only in the lobby", () => {
    const sim = new Sim(3);
    expect(sim.try(as("p1"), { type: "settings", patch: { length: "short" } })).toMatchObject({ ok: false, code: "forbidden" });
    sim.host({ type: "settings", patch: { length: "short", pace: "relaxed", prophecy: false } });
    expect(sim.state.settings).toMatchObject({ length: "short", pace: "relaxed", prophecy: false });
    sim.start();
    expect(sim.try(HOST, { type: "settings", patch: { length: "full" } })).toMatchObject({ ok: false, code: "not_now" });
  });

  it("removes a kicked player from the lobby entirely", () => {
    const sim = new Sim(4);
    sim.host({ type: "kick", pid: "p2" });
    expect(sim.state.players.map((p) => p.id)).toEqual(["p1", "p3", "p4"]);
  });
});

describe("prophecy and opening", () => {
  it("names the most-picked player as doomed, without touching scores", () => {
    const sim = new Sim(5);
    sim.start();
    expect(sim.state.stage).toBe("prophecy");
    for (const id of sim.ids()) sim.do(as(id), { type: "prophecy", seq: sim.state.seq, target: "p3" });
    expect(sim.state.stage).toBe("opening");
    expect(sim.state.prophecy!.doomed).toEqual(["p3"]);
    expect(sim.state.stageBeats.map((b) => b.t)).toEqual(["doomed", "howto"]);
    expect(sim.state.players.every((p) => p.score === 0)).toBe(true);
  });

  it("dooms nobody on a wide tie", () => {
    const sim = new Sim(4);
    sim.start();
    for (const id of sim.ids()) sim.do(as(id), { type: "prophecy", seq: sim.state.seq, target: id });
    expect(sim.state.prophecy!.doomed).toEqual([]);
  });

  it("moves on when the prophecy clock runs out, counting the votes it has", () => {
    const sim = new Sim(4);
    sim.start();
    sim.do(as("p1"), { type: "prophecy", seq: sim.state.seq, target: "p2" });
    sim.timeout();
    expect(sim.state.stage).toBe("opening");
    expect(sim.state.prophecy!.doomed).toEqual(["p2"]);
  });

  it("skips straight to the how-to when the prophecy is switched off", () => {
    const sim = new Sim(3, { settings: { prophecy: false } });
    sim.start();
    expect(sim.state.stage).toBe("opening");
    expect(sim.state.stageBeats.map((b) => b.t)).toEqual(["howto"]);
  });

  it("gives the doomed player exactly the same scoring as everyone else", () => {
    // Two identical games, except that in one of them p1 is doomed.
    const play = (target: string) => {
      const sim = new Sim(4, { seed: 7 });
      sim.toFirstIntro(target);
      sim.playToEnd();
      return sim.state.players.map((p) => p.score);
    };
    expect(play("p1")).toEqual(play("p4"));
  });
});

describe("a Fib question", () => {
  function atFib(n = 4, seed = 3) {
    const sim = new Sim(n, { seed });
    sim.openOnly("fib");
    return sim;
  }

  it("opens the writing step with a clock after the title card", () => {
    const sim = atFib();
    const r = sim.state.round as FibRound;
    expect(sim.state.stage).toBe("play");
    expect(r.step).toBe("write");
    expect(sim.state.deadline).toBe(sim.now + TIMERS.write * 1000);
  });

  it("rejects the truth as a lie, in any spelling", () => {
    const sim = atFib();
    const r = sim.state.round as FibRound;
    const seq = sim.state.seq;
    expect(sim.try(as("p1"), { type: "lie", seq, text: r.q.truth.toLowerCase() + "!" })).toMatchObject({ ok: false, code: "too_close" });
    expect(sim.try(as("p1"), { type: "lie", seq, text: r.q.accept![0] })).toMatchObject({ ok: false, code: "too_close" });
    expect(sim.try(as("p1"), { type: "lie", seq, text: "   " })).toMatchObject({ ok: false, code: "invalid" });
    expect(sim.try(as("p1"), { type: "lie", seq, text: "a proper lie" }).ok).toBe(true);
  });

  it("keeps the first lie if the same request arrives twice", () => {
    const sim = atFib();
    const seq = sim.state.seq;
    sim.do(as("p1"), { type: "lie", seq, text: "first" });
    const again = sim.try(as("p1"), { type: "lie", seq, text: "second" });
    expect(again).toMatchObject({ ok: true, changed: false });
    expect((sim.state.round as FibRound).lies.p1).toBe("FIRST");
  });

  it("moves to picking as soon as everyone has written, and pads small rooms with house lies", () => {
    const sim = atFib(3);
    sim.answerAll();
    const r = sim.state.round as FibRound;
    expect(r.step).toBe("pick");
    expect(r.options).toHaveLength(5);
    expect(r.options.filter((o) => o.truth)).toHaveLength(1);
    expect(r.options.filter((o) => o.house)).toHaveLength(1);
    expect(r.options.map((o) => o.id).sort()).toEqual(["a", "b", "c", "d", "e"]);
  });

  it("merges identical lies into one option with both authors", () => {
    const sim = atFib(4);
    sim.answerAll((id) => ({ text: id === "p1" || id === "p2" ? "Same Lie" : `Lie ${id}` }));
    const r = sim.state.round as FibRound;
    const merged = r.options.find((o) => o.text === "SAME LIE")!;
    expect(merged.authors.sort()).toEqual(["p1", "p2"]);
  });

  it("uses house lies when the clock runs out with nothing written", () => {
    const sim = atFib(4);
    sim.timeout();
    const r = sim.state.round as FibRound;
    expect(r.step).toBe("pick");
    expect(r.options.filter((o) => o.house).length).toBeGreaterThanOrEqual(4);
  });

  it("refuses a pick of your own lie and a heart for your own lie", () => {
    const sim = atFib(4);
    sim.answerAll();
    const r = sim.state.round as FibRound;
    const mine = r.options.find((o) => o.authors.includes("p1"))!;
    const other = r.options.find((o) => !o.authors.includes("p1") && !o.truth)!;
    const seq = sim.state.seq;
    expect(sim.try(as("p1"), { type: "pick", seq, option: mine.id })).toMatchObject({ ok: false, code: "invalid" });
    expect(sim.try(as("p1"), { type: "like", seq, option: other.id })).toMatchObject({ ok: false, code: "not_now" });
    sim.do(as("p1"), { type: "pick", seq, option: other.id });
    expect(sim.try(as("p1"), { type: "like", seq, option: mine.id })).toMatchObject({ ok: false, code: "invalid" });
    expect(sim.try(as("p1"), { type: "like", seq, option: other.id }).ok).toBe(true);
  });

  it("reveals picked lies first, then the truth, then the scores, and only then changes scores", () => {
    const sim = atFib(4);
    sim.answerAll();
    const truth = (sim.state.round as FibRound).options.find((o) => o.truth)!.id;
    const lieOf = (id: string) => (sim.state.round as FibRound).options.find((o) => o.authors.includes(id))!.id;
    // p1 and p2 find the truth, p3 and p4 both fall for p1's lie; p2 hearts p1's lie.
    sim.answerAll((id) => ({ option: id === "p1" || id === "p2" ? truth : lieOf("p1"), like: id === "p2" ? lieOf("p1") : "" }));
    const r = sim.state.round as FibRound;
    expect(r.step).toBe("reveal");
    expect(r.beats.map((b) => b.t)).toEqual(["fibLie", "fibTruth", "fibLeft", "scores"]);
    expect(sim.state.players.every((p) => p.score === 0)).toBe(true);
    sim.next();
    sim.next();
    expect(sim.state.players.every((p) => p.score === 0)).toBe(true);
    sim.next();
    expect(sim.score("p1")).toBe(POINTS.fibTruth + 2 * POINTS.fibFool + POINTS.fibLike);
    expect(sim.score("p2")).toBe(POINTS.fibTruth);
    expect(sim.score("p3")).toBe(0);
  });

  it("is safe against double-tapped Next: the same seq never advances twice", () => {
    const sim = atFib(4);
    sim.answerAll();
    sim.answerAll();
    const seq = sim.state.seq;
    sim.host({ type: "next", seq });
    const beat = sim.state.beat;
    const replay = sim.try(HOST, { type: "next", seq });
    expect(replay).toMatchObject({ ok: true, changed: false });
    expect(sim.state.beat).toBe(beat);
  });

  it("turns away answers aimed at a step that has passed", () => {
    const sim = atFib(4);
    const oldSeq = sim.state.seq;
    sim.answerAll();
    expect(sim.try(as("p1"), { type: "lie", seq: oldSeq, text: "late" })).toMatchObject({ ok: false, code: "stale" });
  });

  it("ignores a tick before the deadline and honours it after", () => {
    const sim = atFib(4);
    const seq = sim.state.seq;
    expect(sim.try(as("p2"), { type: "tick", seq })).toMatchObject({ ok: true, changed: false });
    sim.wait(TIMERS.write * 1000 + 5);
    expect(sim.try(as("p2"), { type: "tick", seq })).toMatchObject({ ok: true, changed: true });
    expect((sim.state.round as FibRound).step).toBe("pick");
    // A second tick for the old step does nothing.
    expect(sim.try(as("p3"), { type: "tick", seq })).toMatchObject({ ok: true, changed: false });
  });
});

describe("the Rat", () => {
  /** Finds a seed whose show has a Rat, then plays up to that Fib and opens it. */
  function atRatFib() {
    for (let seed = 1; seed < 60; seed++) {
      const sim = new Sim(5, { seed, settings: { prophecy: false } });
      sim.toFirstIntro();
      const at = sim.state.playlist.findIndex((it) => it.kind === "fib" && it.rat);
      if (at < 0) continue;
      sim.playUpTo(at);
      sim.next();
      return sim;
    }
    throw new Error("no seed produced a Rat");
  }

  it("never appears in the first Fib and at most once per game", () => {
    for (let seed = 1; seed < 40; seed++) {
      const sim = new Sim(6, { seed });
      sim.start();
      const fibs = sim.state.playlist.filter((it) => it.kind === "fib");
      expect(fibs[0].kind === "fib" && fibs[0].rat).toBe(false);
      expect(fibs.filter((f) => f.kind === "fib" && f.rat).length).toBeLessThanOrEqual(1);
    }
  });

  it("never appears with fewer than four players", () => {
    for (let seed = 1; seed < 30; seed++) {
      const sim = new Sim(3, { seed });
      sim.start();
      expect(sim.state.playlist.some((it) => it.kind === "fib" && it.rat)).toBe(false);
    }
  });

  it("runs the accusation vote after the truth, and pays out correctly", () => {
    const sim = atRatFib();
    const r = sim.state.round as FibRound;
    const rat = r.ratId!;
    expect(rat).toBeTruthy();
    const before = Object.fromEntries(sim.ids().map((id) => [id, sim.score(id)]));
    sim.answerAll();
    sim.answerAll();
    expect(r.kind).toBe("fib");
    const round = () => sim.state.round as FibRound;
    expect(round().beats[round().beats.length - 1].t).toBe("ratAlert");
    while (round().beats[sim.state.beat].t !== "ratAlert") sim.next();
    sim.next();
    expect(round().step).toBe("ratVote");
    expect(sim.state.deadline).not.toBeNull();
    const others = sim.ids().filter((id) => id !== rat);
    // Exactly one accuser out of four: the Rat escapes.
    sim.answerAll((id) => ({ target: id === others[0] ? rat : others.find((o) => o !== id)! }));
    expect(round().step).toBe("reveal");
    expect(round().beats[sim.state.beat]).toMatchObject({ t: "ratReveal", ratId: rat, caught: false, accusers: [others[0]] });
    sim.next();
    expect(round().beats[sim.state.beat].t).toBe("scores");
    const mult = round().mult;
    const d = round().deltas!;
    expect(d[rat].parts.some((p) => p.label === "Escaped as the Rat" && p.pts === POINTS.ratEscape * mult)).toBe(true);
    expect(d[others[0]].parts.some((p) => p.label === "Caught the Rat" && p.pts === POINTS.ratCatch * mult)).toBe(true);
    expect(d[rat].parts.some((p) => p.label === "Found the truth")).toBe(false);
    for (const id of sim.ids()) expect(sim.score(id)).toBe(Math.max(0, before[id] + d[id].total));
  });

  it("drops the twist if the Rat leaves mid-question", () => {
    const sim = atRatFib();
    const rat = (sim.state.round as FibRound).ratId!;
    sim.host({ type: "kick", pid: rat });
    sim.answerAll();
    sim.answerAll();
    const r = sim.state.round as FibRound;
    expect(r.beats.some((b) => b.t === "ratAlert")).toBe(false);
    expect(r.beats[r.beats.length - 1].t).toBe("scores");
  });
});

describe("Trust Fall", () => {
  function atTrust() {
    const sim = new Sim(4, { seed: 5 });
    sim.openOnly("trust");
    return sim;
  }

  it("collects bets first, then opens the question", () => {
    const sim = atTrust();
    expect((sim.state.round as TrustRound).step).toBe("trust");
    sim.answerAll((id) => ({ target: id === "p4" ? "p4" : "p1" }));
    const r = sim.state.round as TrustRound;
    expect(r.step).toBe("answer");
    expect(r.trusts).toEqual({ p1: "p1", p2: "p1", p3: "p1", p4: "p4" });
  });

  it("defaults silent players to backing themselves when the clock runs out", () => {
    const sim = atTrust();
    sim.do(as("p2"), { type: "trust", seq: sim.state.seq, target: "p1" });
    sim.timeout();
    expect((sim.state.round as TrustRound).trusts).toEqual({ p1: "p1", p2: "p1", p3: "p3", p4: "p4" });
  });

  it("scores the answers and applies them on the scores beat", () => {
    const sim = atTrust();
    const before = sim.ids().map((id) => sim.score(id));
    sim.answerAll(() => ({ target: "p1" }));
    const correct = (sim.state.round as TrustRound).q.answer;
    sim.answerAll((id) => ({ choice: id === "p1" || id === "p2" ? correct : (correct + 1) % 4 }));
    sim.next();
    const after = sim.ids().map((id) => sim.score(id));
    const gain = after.map((s, i) => s - before[i]);
    expect(gain).toEqual([
      POINTS.trustRight + POINTS.trustPaid + 3 * POINTS.trustCarry,
      POINTS.trustRight + POINTS.trustPaid,
      POINTS.trustPaid,
      POINTS.trustPaid,
    ]);
  });
});

describe("timers and host controls", () => {
  function atWrite() {
    const sim = new Sim(4);
    sim.openOnly("fib");
    return sim;
  }

  it("pauses and resumes the clock without losing time", () => {
    const sim = atWrite();
    sim.wait(10_000);
    sim.host({ type: "pause", seq: sim.state.seq });
    expect(sim.state.deadline).toBeNull();
    expect(sim.state.pausedLeft).toBe(TIMERS.write * 1000 - 10_000);
    sim.wait(60_000);
    expect(sim.try(as("p1"), { type: "tick", seq: sim.state.seq })).toMatchObject({ changed: false });
    sim.host({ type: "resume", seq: sim.state.seq });
    expect(sim.state.deadline).toBe(sim.now + TIMERS.write * 1000 - 10_000);
  });

  it("adds time on request", () => {
    const sim = atWrite();
    const before = sim.state.deadline!;
    sim.host({ type: "extend", seq: sim.state.seq });
    expect(sim.state.deadline).toBe(before + 15_000);
  });

  it("gives relaxed pace 50% more time", () => {
    const sim = new Sim(4, { settings: { pace: "relaxed" } });
    sim.openOnly("fib");
    expect(sim.state.deadline).toBe(sim.now + TIMERS.write * 1500);
  });

  it("lets the host skip a slow step, and a player with the remote too", () => {
    const sim = atWrite();
    expect(sim.try(as("p2"), { type: "skip", seq: sim.state.seq })).toMatchObject({ ok: false, code: "forbidden" });
    sim.host({ type: "remote", pid: "p2", on: true });
    sim.do(as("p2"), { type: "skip", seq: sim.state.seq });
    expect((sim.state.round as FibRound).step).toBe("pick");
    sim.do(as("p2"), { type: "skip", seq: sim.state.seq });
    expect((sim.state.round as FibRound).step).toBe("reveal");
    sim.do(as("p2"), { type: "next", seq: sim.state.seq });
  });

  it("refuses Next while answers are still coming in", () => {
    const sim = atWrite();
    expect(sim.try(HOST, { type: "next", seq: sim.state.seq })).toMatchObject({ ok: false, code: "not_now" });
  });

  it("drives by hand when hands-free is off: only repeat title cards move by themselves", () => {
    const sim = new Sim(4, { settings: { prophecy: false, auto: false } });
    sim.toFirstIntro();
    expect(sim.state.deadline).toBeNull();
    const seenKinds = new Set<string>();
    let autoIntros = 0;
    while (sim.state.stage !== "finale") {
      if (sim.state.stage === "intro") {
        const kind = sim.state.round!.kind;
        if (seenKinds.has(kind) && kind !== "dilemma") {
          expect(sim.state.deadline).toBe(sim.now + TIMERS.introAuto * 1000);
          autoIntros++;
          sim.timeout();
        } else {
          expect(sim.state.deadline).toBeNull();
          seenKinds.add(kind);
          sim.next();
        }
      } else if (sim.state.stage === "play") {
        if (sim.state.round!.step === "reveal") {
          expect(sim.state.deadline).toBeNull();
          sim.next();
        } else sim.answerAll();
      } else {
        expect(sim.state.deadline).toBeNull();
        sim.next();
      }
    }
    expect(autoIntros).toBeGreaterThan(1);
  });
});

describe("players coming and going mid-game", () => {
  it("moves on when the last missing answer belongs to someone who was removed", () => {
    const sim = new Sim(4);
    sim.openOnly("fib");
    for (const id of ["p1", "p2", "p3"]) sim.do(as(id), { type: "lie", seq: sim.state.seq, text: `lie ${id}` });
    expect((sim.state.round as FibRound).step).toBe("write");
    sim.host({ type: "kick", pid: "p4" });
    expect((sim.state.round as FibRound).step).toBe("pick");
    expect(sim.try(as("p4"), { type: "pick", seq: sim.state.seq, option: "a" })).toMatchObject({ ok: false, code: "forbidden" });
  });

  it("lets a player leave by themselves", () => {
    const sim = new Sim(4, { settings: { prophecy: false } });
    sim.toFirstIntro();
    sim.do(as("p3"), { type: "leave" });
    expect(sim.ids()).toEqual(["p1", "p2", "p4"]);
  });

  it("starts a late joiner at the next question, level with last place", () => {
    const sim = new Sim(4, { seed: 2 });
    sim.openOnly("fib");
    sim.answerAll();
    const late = sim.join("Late");
    const p = sim.state.players.find((x) => x.id === late)!;
    expect(p.role).toBe("player");
    expect(p.activeFrom).toBe(sim.state.index + 1);
    // Not part of the question in progress.
    expect(sim.try(as(late), { type: "pick", seq: sim.state.seq, option: "a" })).toMatchObject({ ok: false, code: "not_now" });
    sim.playRound();
    const floor = Math.min(...sim.ids().filter((id) => id !== late).map((id) => sim.score(id)));
    expect(sim.score(late)).toBeLessThanOrEqual(floor);
    // Takes part in the next one.
    expect(sim.state.stage).toBe("intro");
    expect(sim.state.round!.participants).toContain(late);
  });

  it("gives a mid-game joiner the current lowest score", () => {
    const sim = new Sim(4, { seed: 2, settings: { prophecy: false } });
    sim.toFirstIntro();
    sim.playRound();
    sim.playRound();
    const floor = Math.min(...sim.ids().map((id) => sim.score(id)));
    const late = sim.join("Late");
    expect(sim.score(late)).toBe(floor);
  });
});

describe("whole games", () => {
  for (const length of ["short", "full"] as const) {
    for (const n of [3, 4, 6, 10]) {
      it(`plays a ${length} game with ${n} players from lobby to results`, () => {
        const sim = new Sim(n, { seed: n * 13 + (length === "short" ? 1 : 2), settings: { length } });
        sim.playToEnd();
        expect(sim.state.stage).toBe("done");
        const kinds = sim.state.playlist.filter((it) => it.kind !== "board").map((it) => it.kind);
        expect(kinds.length).toBe(length === "short" ? 6 : 14);
        // A full show has room for every game; a short one for six different ones.
        expect(new Set(kinds).size).toBe(length === "short" ? 6 : ALL_STYLES.length + 1);
        expect(kinds.at(-1)).toBe("detector");
        expect(kinds).toContain("fib");
        expect(sim.state.players.every((p) => p.score >= 0 && Number.isInteger(p.score))).toBe(true);
        const beats = sim.state.stageBeats.map((b) => b.t);
        expect(beats[beats.length - 1]).toBe("winner");
        // No question is used twice in one game.
        const ids = playlistContentIds(sim.state.playlist).filter((id) => !id.startsWith("dilemma:"));
        expect(new Set(ids).size).toBe(ids.length);
      });
    }
  }

  it("multiplies points by 1, 2 and 3 across the acts, and ends on something worth 4", () => {
    for (const ending of ["detector", "last"] as const) {
      const sim = new Sim(4, { settings: { length: "full", ending } });
      sim.start();
      const items = sim.state.playlist.filter((it) => it.kind !== "board");
      expect(items.map((it) => it.mult)).toEqual([1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 3, 3, 3, 4]);
      const last = items[items.length - 1];
      if (ending === "last") expect(last.kind === "fib" && last.final).toBe(true);
      else expect(last.kind).toBe("detector");
      expect(items.some((it) => it.kind === "fib" && it.final)).toBe(ending === "last");
    }
  });

  it("never lets a score go below zero, whatever happens in a dilemma", () => {
    for (let seed = 1; seed < 25; seed++) {
      const sim = new Sim(5, { seed, settings: { length: "short", prophecy: false } });
      sim.toFirstIntro();
      while (sim.state.stage !== "done") {
        if (sim.state.stage === "play" && sim.state.round!.kind === "dilemma" && sim.state.round!.step === "choose") {
          const sub = sim.state.round!.sub;
          // Everyone grabs, crashes or robs the same person: the worst case for points.
          sim.answerAll((id) => ({ choice: sub === "pot" ? "snatch" : sub === "unique" ? "1" : id === "p1" ? "p2" : "p1" }));
        } else if (sim.state.stage === "intro" || sim.state.stage === "play") sim.playRound();
        else sim.next();
        expect(sim.state.players.every((p) => p.score >= 0)).toBe(true);
      }
    }
  });

  it("brings different questions when the same room plays again", () => {
    const sim = new Sim(4, { settings: { length: "short" } });
    sim.playToEnd();
    const first = new Set(sim.state.used);
    sim.host({ type: "again" });
    expect(sim.state.stage).toBe("lobby");
    expect(sim.state.gameNo).toBe(2);
    expect(sim.state.players.every((p) => p.score === 0 && p.stats.fooled === 0)).toBe(true);
    sim.start();
    const second = playlistContentIds(sim.state.playlist).filter((id) => !id.startsWith("dilemma:"));
    expect(second.some((id) => first.has(id))).toBe(false);
  });

  it("asks questions nobody has played before those that have been", () => {
    const sim = new Sim(4, { settings: { length: "short", prophecy: false } });
    sim.host({ type: "settings", patch: { styles: ["fib", "read"] } });
    for (const q of sim.content.fib.slice(0, 5)) sim.seen[q.id] = 5000;
    sim.start();
    const fibs = sim.state.playlist.flatMap((it) => (it.kind === "fib" ? [it.q.id] : []));
    expect(fibs.sort()).toEqual(["fib-5", "fib-6", "fib-7"]);
  });

  it("brings back whatever was played longest ago once everything has been", () => {
    for (let seed = 1; seed < 10; seed++) {
      const sim = new Sim(4, { seed, settings: { length: "short", prophecy: false } });
      sim.host({ type: "settings", patch: { styles: ["fib", "read"] } });
      sim.content.fib.forEach((q, i) => (sim.seen[q.id] = 1000 + ((i * 5) % 8)));
      sim.start();
      const fibs = sim.state.playlist.flatMap((it) => (it.kind === "fib" ? [it.q.id] : []));
      const oldest = sim.content.fib.slice().sort((a, b) => sim.seen[a.id] - sim.seen[b.id]).slice(0, fibs.length).map((q) => q.id);
      expect(fibs.sort()).toEqual(oldest.sort());
    }
  });

  it("gives a short show the games that have waited longest", () => {
    const sim = new Sim(4, { seed: 3, settings: { ...PLAIN, length: "short", prophecy: false } });
    const rested = ["memo", "face", "sort", "hot", "gift"];
    for (const kind of ALL_STYLES) sim.seen[`game:${kind}`] = rested.includes(kind) ? 1000 : 9000;
    sim.start();
    const kinds = sim.state.playlist.flatMap((it) => (it.kind === "board" ? [] : [it.kind]));
    expect(kinds.slice(0, -1).sort()).toEqual(rested.slice().sort());
  });

  it("lets the host abandon a game and return everyone to the lobby", () => {
    const sim = new Sim(4);
    sim.toFirstIntro();
    sim.playRound();
    const items = sim.state.playlist;
    const idsOf = (list: typeof items) => list.flatMap((it) => ("q" in it ? [it.q.id] : []));
    const shown = idsOf(items.slice(0, sim.state.index + 1));
    const unseen = idsOf(items.slice(sim.state.index + 1));
    expect(shown.length).toBeGreaterThan(0);
    expect(unseen.length).toBeGreaterThan(0);
    sim.host({ type: "abort" });
    expect(sim.state.stage).toBe("lobby");
    expect(sim.ids()).toHaveLength(4);
    expect(sim.state.round).toBeNull();
    // Questions that were shown stay used. The ones nobody saw go back in the pool.
    for (const id of shown) expect(sim.state.used).toContain(id);
    for (const id of unseen) expect(sim.state.used).not.toContain(id);
  });
});

describe("final standings and ties", () => {
  function finished(scores: number[], fooled: number[] = [], right: number[] = []) {
    const sim = new Sim(scores.length, { settings: { prophecy: false } });
    sim.state.players.forEach((p, i) => {
      p.score = scores[i];
      p.stats.fooled = fooled[i] ?? 0;
      p.stats.trivia = right[i] ?? 0;
    });
    return sim;
  }

  it("ranks by score", () => {
    const sim = finished([100, 300, 200]);
    expect(standings(sim.state).map((r) => [r.id, r.place])).toEqual([
      ["p2", 1],
      ["p3", 2],
      ["p1", 3],
    ]);
  });

  it("breaks a tie on score by players fooled, then by correct answers", () => {
    const byFooled = finished([500, 500, 100], [1, 4, 0]);
    expect(standings(byFooled.state).map((r) => [r.id, r.place])).toEqual([
      ["p2", 1],
      ["p1", 2],
      ["p3", 3],
    ]);
    const byRight = finished([500, 500, 100], [2, 2, 0], [1, 3, 0]);
    expect(standings(byRight.state)[0]).toMatchObject({ id: "p2", place: 1 });
  });

  it("shares the place when players are level on everything", () => {
    const sim = finished([500, 500, 100]);
    expect(standings(sim.state).map((r) => r.place)).toEqual([1, 1, 3]);
  });

  it("crowns co-champions and skips the empty second place", () => {
    // Force a dead heat just before the finale is built.
    const tie = new Sim(3, { settings: { length: "short", prophecy: false } });
    tie.toFirstIntro();
    tie.state.index = tie.state.playlist.length - 1;
    tie.state.stage = "board";
    tie.state.round = null;
    tie.state.players[0].score = 900;
    tie.state.players[1].score = 900;
    tie.state.players[2].score = 100;
    tie.next();
    expect(tie.state.stage).toBe("finale");
    const beats = tie.state.stageBeats;
    const winner = beats[beats.length - 1];
    expect(winner).toMatchObject({ t: "winner" });
    if (winner.t === "winner") expect(winner.rows.map((r) => r.id).sort()).toEqual(["p1", "p2"]);
    expect(beats.some((b) => b.t === "podium" && b.place === 2)).toBe(false);
    expect(beats.some((b) => b.t === "podium" && b.place === 3)).toBe(true);
  });

  it("reports the prophecy verdict: fulfilled, escaped or defied", () => {
    const verdictFor = (scores: number[]) => {
      const sim = new Sim(4);
      sim.toFirstIntro("p1");
      sim.state.index = sim.state.playlist.length - 1;
      sim.state.stage = "board";
      sim.state.round = null;
      sim.state.players.forEach((p, i) => (p.score = scores[i]));
      sim.next();
      const winner = sim.state.stageBeats[sim.state.stageBeats.length - 1];
      return winner.t === "winner" ? winner.verdicts[0] : null;
    };
    expect(verdictFor([0, 300, 200, 100])).toMatchObject({ id: "p1", outcome: "fulfilled", place: 4 });
    expect(verdictFor([250, 300, 200, 100])).toMatchObject({ id: "p1", outcome: "escaped", place: 2 });
    expect(verdictFor([900, 300, 200, 100])).toMatchObject({ id: "p1", outcome: "defied", place: 1 });
  });
});
