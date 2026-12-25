import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { pickOne, seededRng, shuffle } from "@/game/rng";
import { rem } from "@/games/potato/bits";
import { CONTESTS, contest, NOTES, type Wants } from "@/games/potato/content";
import { demo, FAMILIES } from "@/games/potato/demos";
import { drawContests } from "@/games/potato/draw";
import { BRIEF, callTimes, doSeconds, judge, juryOf, makeSides, MAX_TURNS, NAME_SECONDS, PLAQUE, RAISE, RAISE_SWAP, resultTimes, REVEAL, ring, ROUNDS, seated, SWAP, voteAfter, type Outcome, type Poll } from "@/games/potato/engine";
import { plateLines, type Slot } from "@/games/potato/Gallery";
import meta from "@/games/potato/meta";
import { KINDS, NAME_MAX, pictureOf } from "@/games/potato/museum";
import { Phone } from "@/games/potato/Phone";
import rules, { type Move, type State, type View } from "@/games/potato/rules";
import { momentsOf } from "@/games/potato/show";
import { acrossRug, BELOW, faceOf, isWide, onPlinth, onRug, overhead, places, PLINTH, stand, type Standing } from "@/games/potato/stage";
import { Tv } from "@/games/potato/Tv";
import { gossipLine, headline, nameLine, oneOrTwo, resultLine, turnLine, whole, type Talk } from "@/games/potato/words";
import { isRefusal, type Seat, type Table, type TableView } from "@/hub/contract";
import { ems } from "@/hub/kit/text";
import { returnTable } from "@/hub/table";
import { TestTable } from "../hub/harness";

/** How far the show on the screens is, in seconds. Nobody counts the beats without a browser. */
const show = vi.hoisted(() => ({ at: 0 }));
vi.mock("@/party", async (original) => ({ ...(await original<typeof import("@/party")>()), useBeats: (_: unknown, moments: readonly number[]) => moments.filter((m) => m <= show.at).length }));

const table = (people = 4, opts: { seed?: number; options?: Record<string, number> } = {}) => new TestTable(meta, rules, { people, seed: opts.seed ?? 5, options: opts.options });
const state = (t: TestTable) => t.table.state as State;
const view = (t: TestTable, me: string | null = null) => t.view(me).view as View;
/** Runs the clocks until this moment. */
const until = (t: TestTable, phase: State["phase"], round = 1) => {
  for (let i = 0; i < 400 && !(state(t).phase === phase && state(t).round === round); i++) if (!t.pass()) throw new Error("the clock has stopped");
};
const all = (t: TestTable, move: (id: string) => Move) => t.people.forEach((p) => t.move(p.id, move(p.id)));

const four = ["a", "b", "c", "d"];
const poll = (p: Partial<Poll>): Poll => ({ sides: four.map((id) => ({ id, who: [id] })), among: four, jury: four, backs: {}, votes: {}, tapped: four, rematch: false, times: 1, standing: {}, ...p });

describe("the verdict", () => {
  it("pays three for the win and one for having backed it", () => {
    const o = judge(poll({ backs: { a: "a", b: "a", c: "c", d: "b" }, votes: { a: "a", b: "a", c: "a", d: "b" } }));
    expect(o.kind).toBe("win");
    expect(o.points).toEqual({ a: 4, b: 1 });
    expect(o.right).toEqual(["a", "b"]);
    expect(o.ballots[0]).toEqual({ by: "d", on: "b" });
  });

  it("pays double at the end", () => {
    expect(judge(poll({ times: 2, backs: { b: "a" }, votes: { a: "a", b: "a" } })).points).toEqual({ a: 6, b: 2 });
  });

  it("needs two taps, and takes a tie as a reason to go again", () => {
    expect(judge(poll({ votes: {} })).kind).toBe("void");
    const one = judge(poll({ backs: { b: "a" }, votes: { a: "a" } }));
    expect(one).toMatchObject({ kind: "void", top: [], points: {} });
    const tie = judge(poll({ backs: { c: "a" }, votes: { a: "a", b: "b", c: "a", d: "b" } }));
    expect(tie).toMatchObject({ kind: "tie", top: ["a", "b"], points: {} });
  });

  it("sides with whoever is behind after a second tie, and shares the points if nobody is", () => {
    const again = { among: ["a", "b"], jury: ["c", "d"], rematch: true };
    const level = { ...again, backs: { d: "b" }, votes: { c: "a", d: "b" } };
    expect(judge(poll({ ...level, standing: { a: 5, b: 3 } }))).toMatchObject({ kind: "win", top: ["b"], behind: true, points: { b: 3, d: 1 } });
    expect(judge(poll({ ...level, standing: { a: 3, b: 3 } }))).toMatchObject({ kind: "split", behind: false, points: { a: 2, b: 2, d: 1 } });
    // Nobody could be bothered to vote again.
    expect(judge(poll({ ...again, votes: {} }))).toMatchObject({ kind: "split", top: ["a", "b"], points: { a: 2, b: 2 } });
    expect(judge(poll({ among: four, rematch: true, votes: { a: "b", b: "a", c: "d", d: "c" } })).points).toEqual({ a: 1, b: 1, c: 1, d: 1 });
  });

  it("takes a single vote for an answer once it is only about the ones who were level", () => {
    const again = { among: ["a", "b"], jury: ["c", "d"], rematch: true, standing: { a: 5 } };
    expect(judge(poll({ ...again, votes: { c: "a" } }))).toMatchObject({ kind: "win", top: ["a"], behind: false, points: { a: 3 } });
  });

  it("doesn't repeat what can only end the same way", () => {
    const two = ["a", "b"].map((id) => ({ id, who: [id] }));
    const each = { sides: two, among: ["a", "b"], jury: ["a", "b"], votes: { a: "a", b: "b" } };
    expect(judge(poll(each)).kind).toBe("split");
    expect(judge(poll({ ...each, standing: { a: 3 } }))).toMatchObject({ kind: "win", top: ["b"], behind: true });
    // Three who all like somebody else best can still change their minds.
    expect(judge(poll({ sides: four.slice(0, 3).map((id) => ({ id, who: [id] })), among: ["a", "b", "c"], jury: ["a", "b", "c"], votes: { a: "b", b: "c", c: "a" } })).kind).toBe("tie");
  });

  it("gives the rematch to whoever is left of it", () => {
    expect(judge(poll({ among: ["b"], jury: ["c", "d"], rematch: true, votes: {} }))).toMatchObject({ kind: "win", top: ["b"], behind: false });
    expect(judge(poll({ among: [], jury: ["c", "d"], rematch: true, votes: {} }))).toMatchObject({ kind: "void", points: {} });
  });

  it("lets the only person who wasn't in it decide alone", () => {
    const sides = ["a", "b", "c"].map((id) => ({ id, who: [id] }));
    expect(juryOf(["a", "b", "c"], sides, ["a", "b"], true)).toEqual(["c"]);
    expect(juryOf(["a", "b"], sides.slice(0, 2), ["a", "b"], true)).toEqual(["a", "b"]);
    expect(judge(poll({ sides, among: ["a", "b"], jury: ["c"], rematch: true, votes: { c: "b" } }))).toMatchObject({ kind: "win", top: ["b"] });
  });

  it("notices the favorite failing and the winner nobody believed in", () => {
    const o = judge(poll({ backs: { a: "a", b: "a", c: "a", d: "d" }, votes: { a: "d", b: "d", c: "d", d: "d" } }));
    expect(o).toMatchObject({ favorite: "a", flop: true, upset: true });
    expect(judge(poll({ backs: { a: "b", b: "c", c: "d", d: "a" }, votes: { a: "a", b: "a" } }))).toMatchObject({ favorite: null, flop: false, upset: false });
  });

  it("pays nothing to a phone that was never touched, until it is", () => {
    const o = judge(poll({ tapped: ["b", "c"], votes: { b: "a", c: "a" } }));
    expect(o).toMatchObject({ kind: "win", top: ["a"], asleep: ["a"], claim: 3, points: {} });
  });

  it("pays both of a pair, also if only one of them had a hand free for the phone", () => {
    const sides = [{ id: "a", who: ["a", "b"] }, { id: "c", who: ["c", "d"] }];
    const votes = { b: "a", c: "a", d: "c" };
    expect(judge(poll({ sides, among: ["a", "c"], votes: { a: "a", ...votes } })).points).toEqual({ a: 3, b: 3 });
    expect(judge(poll({ sides, among: ["a", "c"], votes, tapped: ["b", "c", "d"] }))).toMatchObject({ points: { a: 3, b: 3 }, asleep: [], claim: 0 });
    expect(judge(poll({ sides, among: ["a", "c"], votes: { c: "a", d: "a" }, tapped: ["c", "d"] }))).toMatchObject({ points: {}, asleep: ["a", "b"], claim: 3 });
  });
});

describe("the sides", () => {
  it("is everybody for themselves up to six, and pairs from seven", () => {
    for (let n = 2; n <= 10; n++) {
      const ids = Array.from({ length: n }, (_, i) => `p${i + 1}`);
      const sides = makeSides(ids, seededRng(n));
      expect(sides.flatMap((s) => s.who).sort()).toEqual([...ids].sort());
      expect(sides.length).toBe(n < 7 ? n : Math.floor(n / 2));
      expect(Math.max(...sides.map((s) => s.who.length))).toBeLessThanOrEqual(3);
      // From left to right like the names under the stage, whoever ended up with whom.
      const first = sides.map((s) => ids.indexOf(s.id));
      expect(first).toEqual([...first].sort((a, b) => a - b));
      expect(seated(sides, sides.map((s) => s.id).reverse())).toEqual(sides.map((s) => s.id));
    }
  });

  it("form a ring in the swap: everybody gives one and gets one, never from themselves", () => {
    for (let n = 2; n <= 6; n++) {
      const ids = Array.from({ length: n }, (_, i) => `p${i + 1}`);
      const givers = ring(ids);
      expect(Object.keys(givers).sort()).toEqual(ids);
      expect(Object.values(givers).sort()).toEqual(ids);
      for (const [to, from] of Object.entries(givers)) expect(to).not.toBe(from);
    }
    expect(ring(["p1"])).toEqual({});
  });
});

describe("one contest", () => {
  it("goes from the dash to the museum", () => {
    const t = table();
    expect(view(t).row.map((c) => c !== null)).toEqual([true, true, true, true, false, false]);
    until(t, "dash", 0);
    all(t, () => ({ type: "home" }));
    until(t, "back");
    const [first, second] = view(t).lineup;
    all(t, () => ({ type: "back", on: first }));
    expect(view(t).backs).toBeNull();
    until(t, "do");
    expect(view(t).backs).toEqual({ p1: first, p2: first, p3: first, p4: first });
    // The question is open while they are still at it, and the last answer closes it.
    expect(view(t)).toMatchObject({ question: "Who won?", jury: ["p1", "p2", "p3", "p4"], in: [] });
    const before = t.now;
    all(t, () => ({ type: "won", on: second }));
    expect(view(t).line).toBe("All votes are in.");
    until(t, "result");
    expect(t.now - before).toBeLessThan(3000);
    expect(t.steps).not.toContain("judge:1");
    expect(view(t).outcome).toMatchObject({ kind: "win", top: [second], flop: true, upset: true });
    expect(view(t).line).toMatch(/crowd|So much for|had the fans/);
    // The points arrive when the TV has shown them.
    expect(state(t).scores[second]).toBe(0);
    until(t, "name");
    expect(state(t).scores[second]).toBe(3);
    expect(state(t).left[second]).toBe(2);
    expect(view(t, first).mine!.naming).toBe(false);
    expect(t.move(first, { type: "name", kind: "toy" }, { quiet: true }).ok).toBe(false);
    t.move(second, { type: "name", kind: "food", text: "  potato <b> " });
    expect(state(t).phase).toBe("plaque");
    expect(view(t).shelf).toMatchObject([{ name: "Potato b", kind: "food", picture: "food", side: second, by: second, owner: expect.stringMatching(/^On loan from /), title: view(t).contest!.title }]);
    until(t, "think", 2);
  });

  it("counts taps that arrive during the lock", () => {
    const t = table();
    until(t, "back");
    const on = view(t).lineup[0];
    const step = t.step;
    until(t, "lock");
    expect(view(t).locked).toBe(true);
    t.move("p1", { type: "back", on }, { step });
    until(t, "do");
    expect(state(t).backs).toEqual({ p1: on });
    expect(t.move("p2", { type: "back", on }, { step, quiet: true }).ok).toBe(false);
    const vote = t.step;
    until(t, "lock");
    expect(view(t)).toMatchObject({ phase: "do", locked: true, opens: 0, calls: [] });
    t.move("p1", { type: "won", on }, { step: vote });
    t.move("p2", { type: "won", on }, { step: vote });
    until(t, "result");
    expect(state(t).outcome).toMatchObject({ kind: "win", top: [on] });
  });

  it("lets a winner who slept through the questions claim the points by naming the object", () => {
    for (const awake of [true, false]) {
      const t = table();
      until(t, "do");
      for (const id of ["p2", "p3", "p4"]) t.move(id, { type: "won", on: "p1" });
      until(t, "result");
      expect(view(t).line).toBe("Ana wins, without one tap on the phone. Name it to claim the points.");
      until(t, "name");
      expect(state(t).scores.p1).toBe(0);
      expect(view(t, "p1").mine).toMatchObject({ naming: true, claim: 3 });
      if (awake) t.move("p1", { type: "name", kind: "food" });
      until(t, "think", 2);
      expect(state(t).scores.p1).toBe(awake ? 3 : 0);
    }
  });

  it("hurries the last ones along as soon as more than half have voted, whatever they voted", () => {
    const left = (on: string[]) => {
      const t = table();
      until(t, "do");
      t.move("p1", { type: "won", on: on[0] });
      t.move("p2", { type: "won", on: on[1] });
      expect(view(t).line).toBe("");
      expect(view(t).opens).toBeGreaterThanOrEqual(4);
      t.move("p3", { type: "won", on: on[2] });
      // The playhead starts again with every clock, so nothing may go by it any more.
      expect(view(t)).toMatchObject({ line: "Last votes.", opens: 0, calls: [] });
      return t.table.clock!.at - t.now;
    };
    expect(left(["p1", "p1", "p1"])).toBe(4000);
    // A shorter clock for a clear case would tell everybody what the votes are.
    expect(left(["p1", "p2", "p3"])).toBe(4000);
  });

  it("asks once more if hardly anybody has voted, and keeps the vote that was there", () => {
    const t = table();
    until(t, "do");
    t.move("p1", { type: "won", on: "p2" });
    until(t, "judge");
    expect(view(t).line).toMatch(/^Time's up\. Who /);
    expect(view(t, "p1").mine!.vote).toBe("p2");
    expect(rules.waiting(state(t)).sort()).toEqual(["p2", "p3", "p4"]);
    t.move("p3", { type: "won", on: "p2" });
    until(t, "result");
    expect(state(t).outcome).toMatchObject({ kind: "win", top: ["p2"] });
  });

  it("repeats a tie once, with the others as judges, and then the museum decides", () => {
    const t = table();
    until(t, "do");
    t.move("p1", { type: "won", on: "p1" });
    t.move("p2", { type: "won", on: "p2" });
    until(t, "result");
    expect(state(t).outcome!.kind).toBe("tie");
    // The TV has just shown that both are level; make one of them the poorer.
    state(t).scores.p1 = 4;
    t.pass();
    expect(t.step).toBe("do:1:again");
    expect(view(t).among.toSorted()).toEqual(["p1", "p2"]);
    expect(view(t).line).toMatch(/^One more time, just .* and .*\. The others decide\.$/);
    expect(rules.waiting(state(t)).sort()).toEqual(["p3", "p4"]);
    expect(view(t, "p1").mine!.can).toEqual([]);
    expect(t.move("p1", { type: "won", on: "p2" }, { quiet: true }).ok).toBe(false);
    expect(t.move("p3", { type: "won", on: "p4" }, { quiet: true }).ok).toBe(false);
    t.move("p3", { type: "won", on: "p1" });
    t.move("p4", { type: "won", on: "p2" });
    until(t, "result");
    expect(view(t).line).toBe("It's a tie, so the museum sides with whoever is behind: Bo.");
    until(t, "name");
    expect(state(t).scores).toEqual({ p1: 4, p2: 3, p3: 0, p4: 0 });
    expect(state(t).left).toMatchObject({ p1: 3, p2: 2 });
  });

  it("lets one judge decide if the others can't be bothered, and doesn't wait for them all over again", () => {
    const t = table();
    until(t, "do");
    t.move("p1", { type: "won", on: "p1" });
    t.move("p2", { type: "won", on: "p2" });
    until(t, "result");
    state(t).scores.p1 = 4;
    t.pass();
    const start = t.now;
    t.move("p3", { type: "won", on: "p1" });
    until(t, "result");
    expect(state(t).outcome).toMatchObject({ kind: "win", top: ["p1"], behind: false });
    expect(t.now - start).toBeLessThan(22_000);
    expect(view(t).line).not.toMatch(/tie/);
  });

  it("starts the count at three again after a pause, but never repeats SHOW IT", () => {
    for (const round of [1, SWAP]) {
      for (const at of [0.3, 1.6, 3.2]) {
        const t = table();
        until(t, "raise", round);
        t.now += at * 1000;
        t.pause();
        expect(t.info().clock!.elapsed).toBe(0);
        expect(t.table.clock!.at - t.now).toBe(t.table.clock!.total);
      }
      const t = table();
      until(t, "raise", round);
      t.now += (RAISE.up + 0.5) * 1000;
      t.pause();
      expect(t.info().clock!.elapsed).toBeCloseTo(RAISE.up + 0.5);
    }
    const t = table();
    until(t, "think");
    t.now += 3000;
    t.pause();
    expect(t.info().clock!.elapsed).toBeCloseTo(3);
  });

  it("shares the points if even the museum can't tell them apart, and hangs nothing", () => {
    const t = table();
    until(t, "do");
    t.move("p1", { type: "won", on: "p1" });
    t.move("p2", { type: "won", on: "p2" });
    until(t, "think", 2);
    // Neither of the two had backed anybody, but they did vote.
    expect(state(t).scores).toEqual({ p1: 2, p2: 2, p3: 0, p4: 0 });
    expect(state(t).left.p1).toBe(3);
    expect(state(t).shelf).toEqual([]);
  });

  it("names the one judge there is", () => {
    const t = table(3);
    until(t, "do");
    t.move("p1", { type: "won", on: "p1" });
    t.move("p2", { type: "won", on: "p2" });
    until(t, "result");
    t.pass();
    expect(view(t).line).toMatch(/^One more time, just .*\. Cy decides\.$/);
    expect(view(t, "p1").question).toBe("Who won? Cy decides.");
    t.move("p3", { type: "won", on: "p2" });
    until(t, "name");
    expect(state(t).outcome).toMatchObject({ kind: "win", top: ["p2"], behind: false });
  });

  it("names the thing itself if the winner doesn't", () => {
    const t = table();
    until(t, "do");
    t.move("p1", { type: "won", on: "p1" });
    t.move("p2", { type: "won", on: "p1" });
    until(t, "plaque");
    expect(view(t).shelf[0]).toMatchObject({ kind: "secret", name: "Unidentified Object" });
  });

  it("keeps the surprises to itself until their time has come", () => {
    const t = table();
    const { row } = state(t);
    const leaked = (i: number) => [null, "p1"].some((me) => JSON.stringify(t.view(me)).includes(contest(row[i]).title));
    until(t, "think", 4);
    expect([leaked(3), leaked(4), leaked(5)]).toEqual([true, false, false]);
    until(t, "think", 5);
    expect([leaked(4), leaked(5)]).toEqual([true, false]);
    until(t, "think", 6);
    expect(view(t).line).toBe("Last one, double points. Pick up everything you have left.");
    for (const phase of ["think", "raise"] as const) {
      until(t, phase, 6);
      expect(leaked(5), phase).toBe(false);
      expect(view(t).contest).toBeNull();
    }
    until(t, "reveal", 6);
    expect(view(t)).toMatchObject({ times: 2, contest: { title: contest(row[5]).title } });
  });

  it("makes it harder while it goes on, but doesn't say so before", () => {
    for (let seed = 1; seed < 60; seed++) {
      const t = table(4, { seed });
      const round = 1 + state(t).row.findIndex((id) => contest(id).calls);
      if (!round) continue;
      const calls = contest(state(t).row[round - 1]).calls!;
      until(t, "back", round);
      expect(JSON.stringify(t.view("p1"))).not.toContain(calls[2]);
      until(t, "do", round);
      expect(view(t).calls).toEqual(callTimes(false).map((at, i) => ({ at, say: calls[i] })));
      return;
    }
    throw new Error("no such contest in sixty games");
  });

  it("doesn't tick while the room listens to an object", () => {
    let heard = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const t = table(4, { seed });
      for (let round = 1; round < 5; round++) {
        until(t, "do", round);
        const listening = contest(state(t).row[round - 1]).family === "sound";
        const quiet = () => t.view(null).clock?.quiet ?? false;
        expect(quiet()).toBe(listening);
        // The shorter clock for the last vote neither.
        for (const id of ["p1", "p2", "p3"]) t.move(id, { type: "won", on: id === "p1" ? "p2" : "p1" });
        expect(state(t)).toMatchObject({ phase: "do", calling: true });
        expect(quiet()).toBe(listening);
        if (listening) heard++;
      }
    }
    expect(heard).toBeGreaterThan(1);
  });
});

describe("the swap", () => {
  it("has everybody pick for the next one in line, and nobody vote for themselves", () => {
    const t = table();
    until(t, "think", 4);
    expect(view(t).givers).toBeNull();
    expect(view(t, "p1").mine!.picksFor).toBeNull();
    until(t, "think", SWAP);
    const { givers, lineup, contest: c } = view(t);
    expect(c!.silly).toBe(true);
    // The arrows on the TV run from neighbor to neighbor.
    expect(lineup).toEqual(["p1", "p2", "p3", "p4"]);
    expect(view(t).line).toBe("This time you pick for somebody else. Check your phone.");
    expect(view(t, lineup[0]).mine!.picksFor).toBe(lineup[1]);
    expect(givers![lineup[0]]).toBe(lineup[3]);
    until(t, "raise", SWAP);
    expect(t.table.clock!.total).toBe(RAISE_SWAP.end * 1000);
    until(t, "back", SWAP);
    expect(view(t, "p1").mine!.can).toContain("p1");
    until(t, "do", SWAP);
    expect(view(t, "p1").mine!.can.toSorted()).toEqual(["p2", "p3", "p4"]);
    expect(t.move("p1", { type: "won", on: "p1" }, { quiet: true })).toMatchObject({ ok: false, message: "Not yourself this time." });
  });

  it("pays the one who performed, and takes the object from the one who picked it", () => {
    const t = table();
    until(t, "do", SWAP);
    const giver = state(t).givers.p1;
    const before = { ...state(t).left };
    const points = { ...state(t).scores };
    for (const id of ["p2", "p3", "p4"]) t.move(id, { type: "won", on: "p1" });
    t.move("p1", { type: "won", on: "p2" });
    until(t, "name", SWAP);
    expect(state(t).scores.p1).toBe(points.p1 + 3);
    expect(state(t).left).toEqual({ ...before, [giver]: before[giver] - 1 });
    expect(view(t, "p1").mine!.naming).toBe(true);
    expect(view(t).line).toMatch(/^The museum is taking it\. Ana, what did \w+ give you\?$/);
    t.move("p1", { type: "name", kind: "clothing", text: "his sock" });
    expect(view(t).shelf.at(-1)).toMatchObject({ side: giver, by: "p1", name: "His sock" });
    until(t, "think", ROUNDS);
    expect(view(t).givers).toBeNull();
  });

  it("closes the ring again when somebody leaves before anything was picked", () => {
    const t = table();
    until(t, "think", SWAP);
    t.leave("p2");
    const { givers, lineup } = view(t);
    expect(lineup).toHaveLength(3);
    expect(Object.keys(givers!).sort()).toEqual(["p1", "p3", "p4"]);
    expect(Object.values(givers!)).not.toContain("p2");
    t.play();
  });

  it("works for two, with something that can be settled by looking", () => {
    for (let seed = 1; seed <= 20; seed++) {
      const t = table(2, { seed });
      expect(state(t).row.some((id) => contest(id).silly)).toBe(false);
      until(t, "think", SWAP);
      expect(view(t).givers).toEqual({ p1: "p2", p2: "p1" });
    }
  });
});

describe("a whole game", () => {
  it("pays nobody if nobody touches a phone, and is over in ten minutes", () => {
    const t = table();
    const start = t.now;
    while (!t.over) t.pass();
    expect(Object.values(state(t).scores)).toEqual([0, 0, 0, 0]);
    expect(state(t).shelf).toEqual([]);
    expect((t.now - start) / 60_000).toBeLessThan(10);
    expect(t.table.results!.headline).toMatch(/^Nobody scored/);
  });

  it("goes on when somebody leaves in the middle of a vote", () => {
    const t = table();
    until(t, "do");
    for (const id of ["p1", "p2", "p3", "p4"]) t.move(id, { type: "won", on: "p1" });
    t.leave("p1");
    // Their votes were for somebody who has gone, so they are asked again, and get the time for it.
    expect(t.table.clock!.at - t.now).toBe(6000);
    expect(view(t)).toMatchObject({ line: "", opens: 0, in: [] });
    expect(rules.waiting(state(t)).sort()).toEqual(["p2", "p3", "p4"]);
    expect(view(t, "p2").mine!.can).not.toContain("p1");
    for (const id of ["p2", "p3", "p4"]) if (view(t, id).mine!.can.includes("p2")) t.move(id, { type: "won", on: "p2" });
    until(t, "think", 2);
    expect(view(t).lineup).not.toContain("p1");
    expect(state(t).scores.p2).toBe(3);
    t.play();
  });

  it("ends the contest when the last one it waited for walks out", () => {
    const t = table();
    until(t, "do");
    for (const id of ["p1", "p2", "p3"]) t.move(id, { type: "won", on: "p1" });
    t.leave("p4");
    expect(view(t).line).toBe("All votes are in.");
    until(t, "result");
    expect(state(t).outcome).toMatchObject({ kind: "win", top: ["p1"] });
  });

  it("doesn't wait for a name from a winner who has left", () => {
    const t = table();
    until(t, "do");
    all(t, () => ({ type: "won", on: "p1" }));
    until(t, "name");
    t.leave("p1");
    expect(state(t).phase).toBe("plaque");
    expect(view(t).shelf).toMatchObject([{ side: "p1", name: "Unidentified Object" }]);
  });

  it("gives a latecomer nothing but the clothes they came in", () => {
    const t = table(3);
    until(t, "back");
    t.arrive("p50");
    expect(state(t).left.p50).toBe(0);
    expect(view(t).lineup).not.toContain("p50");
    t.move("p50", { type: "back", on: "p1" });
    until(t, "think", 2);
    expect(view(t).lineup).toContain("p50");
  });

  it("lets somebody run along who arrives before the dash is over", () => {
    for (const phase of ["brief", "dash"] as const) {
      const t = table(3);
      until(t, phase, 0);
      t.arrive("p50");
      expect(state(t).left.p50, phase).toBe(3);
      until(t, "think");
      expect(view(t).lineup).toContain("p50");
    }
  });

  it("lets somebody who has just come in decide a tie between all the others", () => {
    const t = table(3);
    until(t, "do");
    t.arrive("p50");
    for (const id of ["p1", "p2", "p3"]) t.move(id, { type: "won", on: id });
    until(t, "result");
    expect(state(t).outcome!.kind).toBe("tie");
    expect(state(t).outcome!.top.toSorted()).toEqual(["p1", "p2", "p3"]);
    t.pass();
    const v = view(t);
    expect(v.jury).toEqual(["p50"]);
    // The judge is on the stage as well, although they aren't in the line-up.
    expect(Object.keys(stand(v, ["p1", "p2", "p3", "p50"], () => false)).sort()).toEqual(["p1", "p2", "p3", "p50"]);
  });

  it("puts a latecomer with whoever has been left alone", () => {
    const t = table(10);
    until(t, "back");
    const [first, second] = state(t).sides;
    // Five pairs and one more make six, and that is a full rug.
    t.arrive("p50");
    expect(state(t).sides).toHaveLength(6);
    t.leave(second.who[1]);
    for (const id of first.who) t.leave(id);
    t.arrive("p51");
    t.arrive("p52");
    const home = (id: string) => state(t).sides.find((s) => s.who.includes(id))!;
    // Nobody is put with a pair that has gone home.
    for (const id of ["p51", "p52"]) expect(home(id).id).not.toBe(first.id);
    t.play();
  });

  it("works for two, who can't outvote each other for long", () => {
    const t = table(2);
    until(t, "do");
    all(t, () => ({ type: "won", on: "p2" }));
    until(t, "name");
    expect(state(t).scores.p2).toBe(3);
    until(t, "do", 2);
    all(t, (id) => ({ type: "won", on: id }));
    until(t, "name", 2);
    // One all, and nobody else to ask: no rematch, and it goes to the one who is behind.
    expect(t.steps).not.toContain("do:2:again");
    expect(state(t).scores).toEqual({ p1: 3, p2: 3 });
  });

  it("puts ten people in five pairs, who win together", () => {
    const t = table(10);
    expect(state(t).sides.map((s) => s.who.length)).toEqual([2, 2, 2, 2, 2]);
    until(t, "do");
    const side = state(t).sides[1];
    all(t, () => ({ type: "won", on: side.id }));
    until(t, "name");
    expect(rules.waiting(state(t)).sort()).toEqual([...side.who].sort());
    expect(side.who.map((id) => state(t).scores[id])).toEqual([3, 3]);
    t.move(side.who[1], { type: "name", kind: "gadget", text: "Remote" });
    expect(view(t).shelf[0].picture).toBe("remote");
  });

  it("wakes both of a pair when one of them names the object", () => {
    const t = table(8);
    until(t, "do");
    const [first, second] = state(t).sides;
    for (const id of second.who) t.move(id, { type: "won", on: first.id });
    until(t, "name");
    expect(first.who.map((id) => view(t, id).mine!.claim)).toEqual([3, 3]);
    t.move(first.who[0], { type: "name", kind: "toy" });
    expect(first.who.map((id) => state(t).scores[id])).toEqual([3, 3]);
  });

  it("pays nobody for what their partner wins once they have gone home", () => {
    const t = table(8);
    until(t, "do");
    const side = state(t).sides[1];
    all(t, () => ({ type: "won", on: side.id }));
    t.leave(side.who[0]);
    until(t, "name");
    expect(side.who.map((id) => state(t).scores[id])).toEqual([0, 3]);
  });

  it("fetches four things if the host wants that", () => {
    const t = table(4, { options: { things: 4 } });
    expect(view(t).things).toBe(4);
    expect(state(t).left.p1).toBe(4);
  });

  it("remembers who kept voting for somebody who hadn't won", () => {
    const t = table(4, { seed: 11 });
    while (!t.over) {
      if (state(t).phase === "do" && !Object.keys(state(t).votes).length) {
        for (const p of t.people) {
          const { can } = view(t, p.id).mine!;
          if (can.length) t.move(p.id, { type: "won", on: p.id === "p4" ? (can.includes("p2") ? "p2" : can[0]) : can.includes("p1") ? "p1" : can[0] });
        }
      }
      t.pass();
    }
    // Six contests, but one of them was a matter of taste, and taste can't be wrong.
    expect(view(t).gossip).toBe("Dee voted for Bo five times. All wrong.");
    expect(t.table.results!.headline).toMatch(/^Ana wins with \d+ and \w+ exhibits$/);
  });
});

describe("the last line", () => {
  it("counts the exhibits with the winner's face on them, also the one somebody else had picked", () => {
    const t = table(4);
    until(t, "do", SWAP);
    all(t, (id) => ({ type: "won", on: id === "p1" ? "p2" : "p1" }));
    until(t, "over", ROUNDS);
    const { shelf } = view(t);
    expect(shelf.map((p) => p.by)).toEqual(["p1"]);
    expect(shelf[0].side).not.toBe("p1");
    expect(t.table.results!.headline).toBe("Ana wins with 3 and one exhibit");
  });
});

describe("the shows", () => {
  it("are short, and in order", () => {
    for (const n of [0, 2, 4, 10]) {
      for (const kind of ["win", "tie", "split", "void"] as const) {
        for (const flop of [false, true]) {
          for (const behind of [false, true]) {
            const r = resultTimes({ kind, flop, behind, ballots: Array.from({ length: n }, (_, i) => ({ by: "a", on: i ? "b" : "c" })) });
            const beats = [...r.votes, r.verdict, ...(r.points === null ? [] : [r.points]), r.end];
            expect(beats).toEqual([...beats].sort((a, b) => a - b));
            expect(r.end).toBeLessThan(8);
          }
        }
      }
    }
    // All of one mind: no counting.
    const agreed = resultTimes({ kind: "win", flop: false, behind: false, ballots: four.map((by) => ({ by, on: "a" })) });
    expect(agreed.votes).toEqual([0.5, 0.5, 0.5, 0.5]);
    expect(agreed.verdict).toBeLessThan(1);
    expect(BRIEF.end).toBeLessThan(12);
    for (const r of [RAISE, RAISE_SWAP]) expect(r.up).toBeLessThan(r.end);
    expect(RAISE_SWAP.hand).toBeGreaterThan(RAISE_SWAP.up + 1);
    expect(REVEAL.keep).toBeLessThan(REVEAL.end - 3);
    expect(PLAQUE.note).toBeLessThan(PLAQUE.end - 2);
  });

  it("leave time for the last turn and the last call", () => {
    for (const again of [false, true]) {
      expect(callTimes(again)[2]).toBeLessThan(doSeconds(false, 2, again) - 6);
      for (let n = 2; n <= MAX_TURNS; n++) expect(voteAfter(true, n)).toBeLessThan(doSeconds(true, n, again) - 10);
    }
    expect(doSeconds(true, MAX_TURNS, false)).toBeLessThanOrEqual(40);
  });
});

describe("the stage", () => {
  it("has a demonstration for every kind of contest, and nobody ends up nowhere", () => {
    expect([...FAMILIES].sort()).toEqual([...new Set(CONTESTS.map((c) => c.family))].sort());
    for (const family of FAMILIES) {
      for (let t = 0; t < 7.5; t += 0.05) {
        const { p, r, props } = demo(family, t, false);
        // There is a line of text right above them.
        for (const { y, hide } of [p, r]) if (!hide) expect(y, `${family} at ${t.toFixed(2)}`).toBeGreaterThan(-135);
        for (const { x, y, turn, sx, sy, hide } of [p, r, ...props]) {
          for (const n of [x, y, turn, sx, sy]) expect(Number.isFinite(n), `${family} at ${t.toFixed(2)}`).toBe(true);
          if (!hide) expect(Math.abs(x), `${family} at ${t.toFixed(2)}`).toBeLessThan(960);
          expect(sy).toBeGreaterThan(0);
        }
      }
      // Two pictures instead of a film.
      expect(new Set([0, 1, 2.4, 2.6, 4.9, 5.1].map((t) => JSON.stringify(demo(family, t, true)))).size, family).toBe(2);
    }
  });

  it("has room for everybody", () => {
    for (let n = 2; n <= 12; n++) {
      const sides = makeSides(Array.from({ length: n }, (_, i) => `p${i}`), seededRng(n));
      const order = sides.map((s) => s.id);
      const rug = onRug(sides, order);
      const people = Object.values(rug).flatMap((g) => Object.values(g.who));
      expect(people).toHaveLength(n);
      const xs = people.map((p) => p.x);
      expect(xs, `${n} people from left to right`).toEqual([...xs].sort((a, b) => a - b));
      for (const p of people) {
        expect(p.x - p.size * 0.3).toBeGreaterThan(0);
        expect(p.x + p.size * 0.3).toBeLessThan(1216);
        // Beside the plinth, not in front of it.
        expect(Math.abs(p.x - PLINTH.x)).toBeGreaterThan(PLINTH.w / 2);
      }
      for (const p of Object.values(onPlinth(sides, order.slice(0, 4))).flatMap((g) => Object.values(g.who))) expect(Math.abs(p.x - PLINTH.x)).toBeLessThan(PLINTH.w / 2);
    }
  });

  it("gives the whole rug to the people when they raise what they have", () => {
    const x = (n: number) => {
      const sides = makeSides(Array.from({ length: n }, (_, i) => `p${i}`), seededRng(n));
      return Object.values(acrossRug(sides, sides.map((s) => s.id)));
    };
    // Four: each right above their own name.
    expect(x(4).map((g) => [g.x, g.size])).toEqual([152, 456, 760, 1064].map((at) => [at, 210]));
    for (let n = 2; n <= 12; n++) {
      const all = x(n).flatMap((g) => Object.values(g.who));
      expect(all).toHaveLength(n);
      for (const p of all) expect(Math.min(p.x, 1216 - p.x)).toBeGreaterThan(p.size * 0.3);
      // Nobody stands in front of the neighbors.
      const groups = x(n).map((g) => Object.values(g.who).map((p) => p.x));
      for (let i = 1; i < groups.length; i++) expect(Math.min(...groups[i]) - Math.max(...groups[i - 1])).toBeGreaterThan(x(n)[0].size * 0.6);
    }
    expect(isWide({ phase: "back", locked: false, round: 2, rounds: ROUNDS })).toBe(true);
    expect(isWide({ phase: "back", locked: true, round: 2, rounds: ROUNDS })).toBe(false);
  });

  it("has a place for everybody, however late they came or early they left", () => {
    const four = ["a", "b", "c", "d"];
    const sides = four.map((id) => ({ id, who: [id] }));
    const v = (p: Partial<Standing>): Standing => ({ phase: "think", round: 1, rounds: ROUNDS, locked: false, sides, lineup: ["c", "a", "b"], among: ["a", "b", "c"], rematch: false, outcome: null, ...p });
    const at = (s: Standing, here = four) => stand(s, here, () => false);
    // In the order of the names, whatever the order of play. The latecomer waits below the stage, above their own name.
    expect(Object.keys(at(v({})))).toEqual(["a", "b", "c"]);
    expect(places(at(v({})), four, []).d).toEqual({ x: 1064, y: BELOW, size: 100 });
    // Before the first contest they are simply one of them, and after the last one too.
    expect(Object.keys(at(v({ phase: "dash", round: 0 })))).toEqual(four);
    expect(Object.keys(at(v({ phase: "over", round: ROUNDS })))).toEqual(four);
    // In a rematch they judge from the plinth.
    const again = at(v({ phase: "do", rematch: true }));
    expect(again.d.y).toBe(PLINTH.top);
    expect(Object.keys(at(v({ phase: "do", rematch: true }), ["a", "b", "c"])).sort()).toEqual(["a", "b", "c"]);
    // Whoever has won stands on the plinth at the end, even if they had to leave.
    expect(places(at(v({ phase: "over", round: ROUNDS }), ["a", "b", "c"]), four, ["d"]).d).toEqual({ x: PLINTH.x, y: PLINTH.top, size: 160 });
  });

  it("lines up the faces of the backers where all of them can be seen", () => {
    for (const people of [4, 10]) {
      const sides = makeSides(Array.from({ length: people }, (_, i) => `p${i}`), seededRng(1));
      for (const g of Object.values(onRug(sides, sides.map((s) => s.id)))) {
        const faces = Array.from({ length: people }, (_, i) => overhead(g, i, people));
        for (const [i, f] of faces.entries()) {
          expect(Math.min(f.x, 1216 - f.x)).toBeGreaterThan(faceOf(g) / 2);
          for (const other of faces.slice(i + 1)) expect(Math.hypot(f.x - other.x, f.y - other.y)).toBeGreaterThan(faceOf(g));
        }
      }
    }
  });

  it("gets through every show before the clock does", () => {
    for (const people of [3, 4, 10]) {
      const t = table(people, { seed: people });
      while (!t.over) {
        const v = view(t);
        const end = (t.table.clock?.total ?? 0) / 1000;
        for (const calm of [false, true]) {
          const beats = momentsOf(v, calm).map((m) => m.at);
          expect(beats, `${v.phase} in contest ${v.round}`).toEqual([...beats].sort((a, b) => a - b));
          if (beats.length) expect(beats.at(-1), `${v.phase} in contest ${v.round}`).toBeLessThan(end - 0.3);
        }
        t.answer();
        t.pass();
      }
    }
  });
});

describe("the screens", () => {
  /** The real TV, or somebody's phone, `at` seconds into the show that is on. */
  const draw = (t: TestTable, at: number, me: string | null = null): string => {
    show.at = at;
    const wire = t.view(me);
    const table = { ...wire, code: "ABCD", who: (id: string) => wire.seats.find((s) => s.id === id)!, gameNo: wire.no, over: t.over, serverNow: () => t.now, calm: false } as unknown as TableView;
    if (!me) return renderToStaticMarkup(createElement(Tv, { view: wire.view as View, table }));
    return renderToStaticMarkup(createElement(Phone, { view: wire.view as View, table, me: table.who(me), send: async () => ({ ok: true as const }), busy: false }));
  };
  /** The objects somebody has beside them, from left to right, and what is written on them. */
  const parcels = (html: string) =>
    [...html.matchAll(/class="potato-thing"[^>]*translate\(([-\d.]+)rem[^>]*opacity:1"[\s\S]*?<\/svg>/g)].map((m) => ({ x: `${m[1]}rem`, mark: />([^<>]+)<\/text>/.exec(m[0])?.[1] })).sort((a, b) => parseFloat(a.x) - parseFloat(b.x));
  /** Where they are if everybody who is in it has one. */
  const expected = (t: TestTable) => {
    const v = view(t);
    const groups = stand(v, v.sides.flatMap((s) => s.who), () => false);
    const turns = !!v.contest!.turns;
    return v.among.map((id, i) => ({ x: rem(groups[id].x + groups[id].size * 0.4 + 14), mark: turns ? String(i + 1) : "?" })).sort((a, b) => parseFloat(a.x) - parseFloat(b.x));
  };

  it("give an object to everybody who goes again in the swap, and to nobody else", () => {
    const turns = new Set<boolean>();
    for (let seed = 1; seed <= 12; seed++) {
      const t = table(4, { seed });
      until(t, "do", SWAP);
      expect(parcels(draw(t, 1))).toEqual(expected(t));
      for (const [id, on] of [["p1", "p2"], ["p2", "p1"], ["p3", "p1"], ["p4", "p2"]]) t.move(id, { type: "won", on });
      until(t, "result", SWAP);
      t.pass();
      expect(t.step).toBe(`do:${SWAP}:again`);
      expect(parcels(draw(t, 1))).toEqual(expected(t));
      turns.add(!!view(t).contest!.turns);
    }
    expect(turns.size).toBe(2);
  });

  it("go on when somebody leaves with what they were given", () => {
    for (const phase of ["raise", "back", "do"] as const) {
      const t = table();
      until(t, phase, SWAP);
      t.leave("p2");
      until(t, "do", SWAP);
      // What Bo had picked is still in it.
      expect(parcels(draw(t, 1)), phase).toHaveLength(3);
      expect(parcels(draw(t, 1)), phase).toEqual(expected(t));
    }
  });

  it("go on when the crowd's favorite leaves before the rematch is over", () => {
    for (const early of [true, false]) {
      const t = table();
      until(t, "back");
      all(t, () => ({ type: "back", on: "p4" }));
      until(t, "do");
      for (const [id, on] of [["p1", "p1"], ["p2", "p2"], ["p3", "p1"], ["p4", "p2"]]) t.move(id, { type: "won", on });
      until(t, "result");
      if (early) t.leave("p4");
      t.pass();
      t.move("p3", { type: "won", on: "p1" });
      until(t, "result");
      if (!early) t.leave("p4");
      // Nobody turns round to stare at somebody who isn't there any more.
      expect(state(t).outcome!.flop).toBe(!early);
      for (const at of [0, 1, 2, 3, 4]) expect(() => draw(t, at)).not.toThrow();
    }
  });

  it("find room on a plate for a name without a single space", () => {
    const plate = (text: string) => plateLines([{ plate: text } as Slot]);
    expect(["Marshmallow", "Refrigerator Magne", "HAHAHAHAHAHAHAHAHA", "W".repeat(NAME_MAX)].map(plate)).toEqual([1, 2, 2, 3]);
    for (const c of CONTESTS) expect(plate(c.title), c.title).toBeLessThanOrEqual(3);
  });

  /**
   * People who answer when they feel like it, leave, come back, turn up late
   * and press Skip and Pause. Somebody else counts the votes and keeps score,
   * and on some of the evenings the TV and a phone are drawn at any moment.
   */
  it("survive evenings on which everybody does as they please", () => {
    for (let seed = 1; seed <= 45; seed++) {
      const rng = seededRng(seed * 7919);
      const t = table(2 + (seed % 9), { seed });
      const here = () => t.people.filter((p) => !p.gone).map((p) => p.id);
      let drawn = "";
      for (let i = 0; i < 3000 && !t.over; i++) {
        const was = { step: t.step, scores: { ...state(t).scores }, outcome: state(t).outcome };
        const waiting = rules.waiting(state(t));
        const r = rng();
        if (r < 0.03 && here().length) t.leave(pickOne(here(), rng));
        else if (r < 0.06 && here().length < t.people.length) {
          const p = pickOne(t.people.filter((x) => x.gone), rng);
          p.gone = false;
          t.table = returnTable(t.table, t.rules, p.id, t.ctx()).table;
        } else if (r < 0.07 && t.table.seats.length < 10) t.arrive(`p${50 + i}`);
        else if (r < 0.09) t.skip();
        else if (r < 0.1) t.pause();
        else if (r < 0.7 && waiting.length) {
          const id = pickOne(waiting, rng);
          t.now += rng() * 2000;
          t.move(id, rules.bot(view(t, id), id, rng, t.info()), { quiet: true });
        } else expect(t.pass()).toBe(true);

        const s = state(t);
        const where = `evening ${seed}, ${t.step}`;
        for (const id of rules.waiting(s)) expect(here(), where).toContain(id);
        const times = s.round === ROUNDS ? 2 : 1;
        if (s.phase === "result" && t.step !== was.step) {
          const votes = Object.values(s.votes);
          const count = s.among.map((id) => votes.filter((on) => on === id).length);
          const top = s.among.filter((_, k) => count[k] === Math.max(...count));
          if (top.length === 1 && votes.length >= (s.rematch ? 1 : 2)) expect(s.outcome, where).toMatchObject({ kind: "win", top, behind: false });
          if (s.outcome!.kind === "win") {
            const side = s.sides.find((x) => x.id === s.outcome!.top[0])!.who.filter((id) => here().includes(id));
            const awake = side.some((id) => s.tapped.includes(id));
            for (const id of side) expect(s.outcome!.points[id] ?? 0, `${where}, ${id}`).toBe((awake ? 3 * times : 0) + (s.outcome!.right.includes(id) ? times : 0));
          }
        }
        // The board changes when the result has been shown, by what it said.
        if (was.step.startsWith("result") && t.step !== was.step)
          for (const id of Object.keys(was.scores)) expect(s.scores[id] - was.scores[id], `${where}, ${id}`).toBe(was.outcome!.points[id] ?? 0);

        const now = `${t.step} ${s.phase} ${here()}`;
        if (seed > 5 || now === drawn) continue;
        drawn = now;
        const at = (rng() * (t.table.clock?.total ?? 0)) / 1000;
        expect(draw(t, at), `the TV, ${where} at ${at}`).not.toMatch(/NaN|undefined/);
        if (here().length) expect(draw(t, at, pickOne(here(), rng)), `a phone, ${where} at ${at}`).not.toMatch(/NaN|undefined/);
      }
      expect(t.over, `evening ${seed}`).toBe(true);
    }
  });
});

describe("the words", () => {
  const names = ["Ana", "Christopher", "Grandpa Bill", "Dee"];
  const seats = names.map((name, i) => ({ id: `p${i + 1}`, name }));
  const talk = (mood: number): Talk => ({ mood, seats, sides: seats.map((s) => ({ id: s.id, who: [s.id] })) });
  const won: Outcome = { ...judge(poll({ votes: { a: "a", b: "a" } })), kind: "win", top: ["p1"], favorite: null, flop: false, upset: false, right: [], asleep: [], behind: false };
  const ways = (o: Partial<Outcome>, giver: string | null = null) => new Set(Array.from({ length: 12 }, (_, mood) => resultLine(talk(mood), { ...won, ...o }, { silly: undefined }, giver)));

  it("talk about the favorite when the favorite fails, and don't repeat a joke all evening", () => {
    const flop = ways({ flop: true, upset: true, favorite: "p4" });
    expect(flop.size).toBe(3);
    for (const line of flop) expect(line).toContain("Dee");
    expect(ways({ upset: true }).size).toBe(3);
    const alone = ways({ upset: true, right: ["p1"] });
    expect(alone.size).toBe(3);
    for (const line of [...alone, ...ways({ upset: true })]) expect(line).not.toMatch(/Dee|Bill|Christopher/);
  });

  it("say who the favorite was before they say who has won", () => {
    // The TV shows the first sentence and keeps the rest back until the winner has come forward.
    for (const line of ways({ flop: true, favorite: "p4" })) {
      expect(line.split(". ")).toHaveLength(2);
      expect(line.split(". ")[0]).not.toContain("Ana");
    }
  });

  it("explain every contest in one line or two, and end the first one with a sentence", () => {
    const room = 66 / 2.15;
    const broken = CONTESTS.map((c) => ({ how: c.how, lines: oneOrTwo(c.how, room) })).filter((x) => x.lines.length > 1);
    for (const { how, lines } of broken) {
      expect(lines, how).toHaveLength(2);
      expect(lines.join(" ")).toBe(how);
      for (const line of lines) expect(ems(line), how).toBeLessThanOrEqual(room);
      expect(lines[0], how).toMatch(/[.!?,]$/);
    }
    expect(broken.filter((x) => x.lines[0].endsWith(",")).length).toBeLessThanOrEqual(2);
  });

  it("say who goes first, if it fits on the plate", () => {
    expect(turnLine(["Christopher"], true)).toBe("Christopher goes first");
    expect(turnLine(["Dad"], false)).toBe("Dad went first");
    expect(turnLine(["Ana", "Dad"], true)).toBe("One at a time");
    expect(turnLine(["WWWWWWWWWWWWWW"], true)).toBe("One at a time");
  });

  it("keep the gossip short enough for two lines", () => {
    expect(gossipLine(talk(0), { p2: { p3: 2 } })).toBe("Christopher voted for Grandpa Bill twice. Both wrong.");
    expect(gossipLine(talk(0), { p2: { p3: 1 }, p4: { p4: 3 } })).toBe("Dee voted for Dee three times. It didn't help.");
    expect(gossipLine(talk(0), { p1: { p2: 1 } })).toBeNull();
    expect(oneOrTwo("Dad voted for Bo twice. Both wrong.", 15)).toEqual(["Dad voted for Bo twice.", "Both wrong."]);
    // Never in the middle of a name.
    const long = gossipLine({ ...talk(0), seats: whole(seats) }, { p2: { p3: 3 } })!;
    expect(oneOrTwo(long, 15).map((line) => line.replaceAll("\u00a0", " "))).toEqual(["Christopher voted for Grandpa Bill", "three times. All wrong."]);
  });

  it("fit the last line into the hub's bar, whoever has won", () => {
    expect(headline(["p1"], 12, 3, seats)).toBe("Ana wins with 12 and three exhibits");
    expect(headline(["p1", "p4"], 9, 2, seats)).toBe("Ana and Dee share it with 9");
    expect(headline(["p2", "p3"], 9, 2, seats)).toBe("Christopher and Grandpa Bill share it");
    expect(headline(["p1", "p2", "p3"], 9, 2, seats)).toBe("Shared, with 9 each");
  });

  it("ask for the name in letters that can be read from the couch", () => {
    const pairs: Talk = { mood: 0, seats: whole([{ id: "p1", name: "Christopher" }, { id: "p2", name: "Aunt Theresa" }, { id: "p3", name: "Grandpa Bill" }, { id: "p4", name: "Uncle Walter" }]), sides: [{ id: "p1", who: ["p1", "p2"] }, { id: "p3", who: ["p3", "p4"] }] };
    expect(nameLine(talk(0), "p1", "p1")).toBe("The museum is taking it. Ana, what is it?");
    expect(nameLine(talk(0), "p3", "p2").replaceAll("\u00a0", " ")).toBe("The museum is taking it. Grandpa Bill, what did Christopher give you?");
    for (const owner of ["p1", "p3"]) expect(70 / (ems(nameLine(pairs, "p1", owner)) + 2)).toBeGreaterThan(1.45);
  });

  it("give the winner time to type a name", () => {
    expect(NAME_SECONDS).toBeGreaterThanOrEqual(14);
  });
});

describe("the contests", () => {
  it("are at least eighty, each different, each short enough to read out", () => {
    expect(CONTESTS.length).toBeGreaterThanOrEqual(80);
    for (const key of ["id", "title", "how"] as const) expect(new Set(CONTESTS.map((c) => c[key].toLowerCase())).size, key).toBe(CONTESTS.length);
    for (const c of CONTESTS) {
      expect(c.title.length, c.id).toBeLessThanOrEqual(26);
      expect(c.how.length, c.id).toBeLessThanOrEqual(86);
      expect(c.how, c.id).toMatch(/[.?]$/);
      expect(`${c.title} ${c.how}`, c.id).not.toMatch(/\b(throw|toss|fire|candle|water|glass|knife|furthest|favourite|colour)\b|[!\u2013\u2014;]/i);
      expect(c.id, c.id).toMatch(/^[a-z]{3,5}-[a-z]+$/);
      // Whatever can win a prize for charm is a matter of taste, and nothing else is.
      expect(!!c.silly, c.id).toBe(c.family === "silly");
      if (!c.silly) expect(c.how, c.id).toMatch(/wins\b/);
      // The last one has to work on the spot, and must not be over before it began.
      if (c.blind) expect([c.needs, c.quiet, c.silly], c.id).toEqual([undefined, undefined, undefined]);
      // "Hands off" somewhere on a person, or a tug of war: something has to end it.
      if (c.family === "balance") expect(c.calls, c.id).toBeDefined();
      for (const say of c.calls ?? []) {
        expect(say.length, c.id).toBeLessThanOrEqual(38);
        expect(say, c.id).toMatch(/^[A-Z].*\.$/);
      }
      expect(!!c.quiet, c.id).toBe(c.family === "look" || c.id === "stand-tall" || c.id === "stand-flip");
    }
  });

  it("announce whatever has to be fetched", () => {
    const props: [RegExp, RegExp][] = [
      [/\btable\b/i, /table/], [/\bcushion\b/i, /cushion/], [/\bblanket\b/i, /blanket/], [/\bbook\b/i, /book/], [/\btissue\b/i, /tissue/],
      [/\bpaper\b/i, /paper/], [/\bchair\b/i, /chair/], [/\bdoor\b/i, /door/], [/\bshoes?\b/i, /shoe/], [/\bsock\b/i, /sock/],
    ];
    for (const c of CONTESTS) for (const [says, needs] of props) if (says.test(c.how)) expect(c.needs ?? "nothing", `${c.id} mentions ${needs}`).toMatch(needs);
  });

  it("make a varied evening: six kinds, for six different objects, and always the swap", () => {
    for (const sides of [2, 3, 4, 5, 6]) {
      for (let seed = 1; seed <= 300; seed++) {
        const row = drawContests(seededRng(seed), {}, sides).map(contest);
        expect(row).toHaveLength(ROUNDS);
        expect(new Set(row.map((c) => c.family)).size).toBe(ROUNDS);
        expect(new Set(row.map((c) => c.wants)).size).toBe(ROUNDS);
        expect(row[0].opener).toBe(true);
        expect(row[5].blind).toBe(true);
        expect(row.map((c) => !!c.silly)).toEqual([false, false, false, false, sides > 2, false]);
        expect(row.filter((c) => c.needs).length).toBeLessThanOrEqual(2);
        expect(row.filter((c) => c.quiet).length).toBeLessThanOrEqual(1);
        expect(row.filter((c) => c.turns).length).toBeLessThanOrEqual(sides > MAX_TURNS ? 0 : 3);
      }
    }
  });

  it("don't come back for ten games, or eight in a big room", () => {
    for (const [sides, games] of [[4, 10], [6, 8]]) {
      const rng = seededRng(3);
      const seen: Record<string, number> = {};
      for (let game = 1; game <= games; game++) {
        for (const id of drawContests(rng, seen, sides)) {
          expect(seen[id], `${id} again in game ${game}`).toBeUndefined();
          seen[id] = game;
        }
      }
    }
  });

  it("have captions for everything a winner can own up to", () => {
    const every = Object.values(NOTES).flat();
    expect(new Set(every).size).toBe(every.length);
    for (const n of every) expect(n.length, n).toBeLessThanOrEqual(58);
    for (const k of KINDS) expect(NOTES[k.id].length, k.id).toBeGreaterThanOrEqual(6);
    expect(pictureOf("food", "Sweet potato")).toBe("potato");
    expect(pictureOf("gadget", "Dad's remote")).toBe("remote");
    expect(pictureOf("secret", "Two potatoes!")).toBe("potato");
    for (const name of ["Remotely a duck", "Remote control car", "Potato masher", "Mr. Potato Head"]) expect(pictureOf("toy", name), name).toBe("toy");
  });
});

/**
 * Whole evenings with imaginary objects that are each good at a few things,
 * and with people who play in different ways. What happens on the rug is a
 * matter of the object and luck.
 */
describe("the balance", () => {
  type Style = "planner" | "greedy" | "random" | "loyal" | "stubborn";
  const STYLES: Style[] = ["planner", "greedy", "random", "loyal", "stubborn"];
  const wants = [...new Set(CONTESTS.map((c) => c.wants))];
  type Thing = Record<Wants, number>;
  interface Evening {
    won: Style[];
    bang: number;
    seconds: number;
    /** The share of people who could still win when the last contest began. */
    open: number;
    /** How many things whoever won the last contest had to choose from. */
    armful: number | null;
  }

  function family(seed: number): Evening {
    const rng = seededRng(seed);
    const styles = shuffle(STYLES, rng).slice(0, 4);
    const seats: Seat[] = styles.map((_, i) => ({ id: `p${i + 1}`, name: `P${i + 1}`, avatar: i, bot: false, connected: true, gone: false }));
    let wait = 0;
    let seconds = 0;
    const t: Table = { now: 0, rng, seats, options: { things: 3 }, gameNo: 1, seen: {}, clock: null, markSeen: () => {}, timer: (n) => void (wait = n ?? 0) };
    let s = rules.start(t);
    const styleOf = (id: string) => styles[Number(id.slice(1)) - 1];
    const thing = (): Thing => Object.fromEntries(wants.map((w) => [w, rng() ** 1.6])) as Thing;
    const want = (round: number) => contest(s.row[round]).wants;
    const best = (from: Thing[], w: Wants) => [...from].sort((a, b) => b[w] - a[w])[0];
    const piles: Record<string, Thing[]> = {};
    for (const { id } of seats) {
      const house = Array.from({ length: 8 }, thing);
      const list = styleOf(id) === "random" ? [] : [0, 1, 2].map((i) => best(house, want(i)));
      piles[id] = [...new Set([...list, ...house])].slice(0, 3);
    }
    const hand = (id: string) => (piles[id].length ? piles[id] : [thing()]);
    const send = (id: string, move: Move) => {
      const next = rules.move(s, id, move, t);
      if (isRefusal(next)) throw new Error(next.refused);
      s = next;
    };
    const shown: Record<string, Thing> = {};
    let bang = 0;
    let open = 0;
    let armful: number | null = null;
    const top = (ids: string[], by: (id: string) => number) => {
      const rank = Object.fromEntries(ids.map((id) => [id, by(id)]));
      return [...ids].sort((a, b) => rank[b] - rank[a])[0];
    };
    while (s.phase !== "over") {
      const round = s.round - 1;
      if (s.phase === "think") {
        const points = Object.values(s.scores);
        if (s.round === ROUNDS) open = points.filter((n) => n + 8 >= Math.max(...points)).length / points.length;
        for (const { id } of seats) {
          const later = s.row.slice(s.round, 4).map((c) => contest(c).wants);
          const worth = (x: Thing) => x[want(round)] - 0.4 * Math.max(0, ...later.map((w) => x[w]));
          if (s.round === SWAP) {
            // Nobody hands over a good hat.
            const to = rules.view(s, id, t).mine!.picksFor!;
            shown[to] = styleOf(id) === "random" ? pickOne(hand(id), rng) : [...hand(id)].sort((a, b) => a[want(round)] - b[want(round)])[0];
          } else if (styleOf(id) === "random" && s.round < ROUNDS) shown[id] = pickOne(hand(id), rng);
          else if (styleOf(id) === "planner") shown[id] = [...hand(id)].sort((a, b) => worth(b) - worth(a))[0];
          else shown[id] = best(hand(id), want(round));
        }
      } else if (s.phase === "back") {
        for (const { id } of seats) {
          const style = styleOf(id);
          send(id, { type: "back", on: style === "random" ? pickOne(s.lineup, rng) : style === "loyal" ? top(s.lineup, (x) => s.scores[x]) : style === "planner" ? top(s.lineup, (x) => shown[x][want(round)] + rng() * 0.3) : id });
        }
      } else if (s.phase === "do") {
        const did = Object.fromEntries(s.among.map((id) => [id, shown[id][want(round)] + rng() * 0.4]));
        for (const id of rules.waiting(s)) {
          const { can } = rules.view(s, id, t).mine!;
          send(id, { type: "won", on: styleOf(id) === "stubborn" && can.includes(id) ? id : top(can, (x) => did[x] + rng() * 0.05) });
        }
        seconds += 18;
      } else if (s.phase === "result" && s.outcome) {
        const { flop, upset, kind, top: winners } = s.outcome;
        if (flop || upset) bang++;
        if (kind === "win") {
          const owner = s.givers[winners[0]] ?? winners[0];
          if (s.round === ROUNDS) armful = piles[owner].length;
          piles[owner] = piles[owner].filter((x) => x !== shown[winners[0]]);
        }
      }
      seconds += wait;
      s = rules.timeout(s, t);
      // The server trusts the family, and the family has counted right.
      for (const { id } of seats) if (s.phase === "think") expect(s.left[id]).toBe(piles[id].length);
    }
    const { places } = rules.results(s, seats)!;
    return { won: places.filter((p) => p.place === 1).map((p) => styleOf(p.id)), bang, seconds, open, armful };
  }

  const games = Array.from({ length: 400 }, (_, i) => family(i + 1));
  const share = (style: Style) => games.filter((g) => g.won.includes(style)).length / games.length;
  const mean = (of: (g: Evening) => number) => games.reduce((n, g) => n + of(g), 0) / games.length;

  it("lets every way of playing win sometimes, and none of them always", () => {
    for (const style of STYLES) {
      expect(share(style), style).toBeGreaterThan(0.06);
      expect(share(style), style).toBeLessThan(0.45);
    }
    // Voting for yourself no matter what brings you nothing.
    expect(share("stubborn")).toBeLessThan(share("planner"));
  });

  it("has something to shout about in most contests, and most people still in it at the end", () => {
    expect(mean((g) => g.bang)).toBeGreaterThan(1.5);
    expect(mean((g) => g.open)).toBeGreaterThan(0.75);
    expect(mean((g) => g.seconds) / 60).toBeLessThan(8.5);
  });

  it("makes it worth having something left for the last one", () => {
    const won = games.filter((g) => g.armful !== null);
    expect(won.filter((g) => g.armful! >= 2).length / won.length).toBeGreaterThan(0.6);
  });
});
