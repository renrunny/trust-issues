import { describe, expect, it } from "vitest";
import { seededRng, type Rng } from "@/game/rng";
import {
  DODGE,
  flightsFrom,
  HIT,
  inHand,
  isLast,
  KINDS,
  LAST_TIMES,
  over,
  ROUNDS,
  settle,
  showTimes,
  SNACK,
  stillLands,
  worth,
  type Act,
  type Kind,
  type Pie,
  type Round,
  type Settled,
} from "@/games/pie/engine";
import meta from "@/games/pie/meta";
import rules, { CLOSING_SECONDS, pickSeconds, type State, type View } from "@/games/pie/rules";
import { near, onPhone, planOf, WIDE } from "@/games/pie/stage";
import { comingLine, duckNote, HANDS_OFF, headline, leftLabel, lookLine, pieNote, roundLine, showLines, throwNote, thrownLook } from "@/games/pie/told";
import type { Seat } from "@/hub/contract";
import { ems } from "@/hub/kit/text";
import { returnTable } from "@/hub/table";
import { TestTable } from "../hub/harness";

const table = (people: number, seed = 5) => new TestTable(meta, rules, { people, seed, pocket: true });
const state = (t: TestTable) => t.table.state as State;
const mine = (t: TestTable, id: string) => t.view(id).view as View;
const snack: Act = { type: "snack" };
const duck: Act = { type: "duck" };
const cream = (at: string): Act => ({ type: "throw", pie: "cream", at });
const frozen = (at: string): Act => ({ type: "throw", pie: "frozen", at });
/** What is left of the clock, in seconds. */
const left = (t: TestTable) => (t.table.clock!.at - t.now) / 1000;
const pie = (by: string, at: string, kind: Kind, lands: number, from = lands - (kind === "cream" ? 1 : 3)): Pie => ({ by, at, kind, from, lands });
const total = (n: Record<string, number>) => Object.values(n).reduce((a, b) => a + b, 0);

/** Everybody answers, hands go off, and the show has begun. */
function toShow(t: TestTable, acts: Record<string, Act>): void {
  for (const [id, act] of Object.entries(acts)) t.move(id, act);
  while (state(t).phase !== "show") t.pass();
}
/** The same, and on to the next round (or the end). */
function play(t: TestTable, acts: Record<string, Act>): void {
  toShow(t, acts);
  t.pass();
}
/** One round on its own. */
const round = (r: Partial<Round> & Pick<Round, "acts">, seed = 1): Settled =>
  settle({ round: 4, pies: [], here: ["a", "b", "c", "d"], away: [], ...r }, seededRng(seed));

describe("one round", () => {
  it("pays 3 for a snack eaten in peace", () => {
    expect(round({ acts: { a: snack } }).won).toEqual({ a: SNACK, b: 0, c: 0, d: 0 });
  });

  it("pays 4 for a cream pie that hits and 7 for a frozen one, and the victim loses only that snack", () => {
    const r = round({ acts: { a: snack, b: snack, c: snack, d: snack }, pies: [pie("b", "a", "cream", 4), pie("d", "c", "frozen", 4)] });
    expect(r.won).toEqual({ a: 0, b: SNACK + HIT.cream, c: 0, d: SNACK + HIT.frozen });
  });

  it("pays a good duck once, however many pies go over", () => {
    const r = round({ acts: { a: duck }, pies: [pie("b", "a", "cream", 4), pie("c", "a", "frozen", 4)] });
    expect(r.won).toEqual({ a: DODGE, b: 0, c: 0, d: 0 });
    expect(r.landings).toMatchObject([{ at: "a", how: "ducked", pies: [{ by: "b", points: 0 }, { by: "c", points: 0 }] }]);
    expect(r.flinched).toEqual([]);
  });

  it("pays nothing for ducking at nothing, and remembers it", () => {
    const r = round({ acts: { a: duck }, pies: [pie("b", "a", "frozen", 6)] });
    expect(r.won.a).toBe(0);
    expect(r.flinched).toEqual(["a"]);
    expect(r.landings).toEqual([]);
  });

  it("lands a cream pie next round, and a frozen one two, three or four rounds later", () => {
    const seen = new Set<number>();
    for (let seed = 1; seed <= 60; seed++) {
      expect(round({ round: 2, acts: { a: cream("b") } }, seed).pies).toMatchObject([{ by: "a", at: "b", kind: "cream", from: 2, lands: 3 }]);
      seen.add(round({ round: 2, acts: { a: frozen("b") } }, seed).pies[0].lands - 2);
    }
    expect([...seen].sort()).toEqual([2, 3, 4]);
  });

  it("only lets a pie go up that still lands", () => {
    for (let r = 1; r <= ROUNDS; r++)
      for (const kind of KINDS) for (const f of flightsFrom(kind, r)) expect(r + f).toBeLessThanOrEqual(ROUNDS);
    expect(KINDS.map((k) => stillLands(k, 6))).toEqual([true, true]);
    expect(KINDS.map((k) => stillLands(k, 7))).toEqual([true, false]);
    expect(KINDS.map((k) => stillLands(k, 8))).toEqual([false, false]);
  });

  it("still throws the pie of somebody who gets hit while throwing", () => {
    const r = round({ acts: { a: cream("c") }, pies: [pie("b", "a", "cream", 4)] });
    expect(r.won).toEqual({ a: 0, b: HIT.cream, c: 0, d: 0 });
    expect(r.pies).toMatchObject([{ by: "a", at: "c" }]);
  });

  it("lets everybody throw at the same head, and one duck is good for all of it", () => {
    const seven = ["b", "c", "d", "e", "f", "g", "h"];
    const here = ["a", ...seven];
    const up = round({ here, acts: Object.fromEntries(seven.map((id) => [id, cream("a")])) }).pies;
    expect(over(up, "a")).toHaveLength(7);
    const hit = round({ round: 5, here, acts: { a: snack }, pies: up });
    expect(hit.landings).toMatchObject([{ at: "a", how: "hit" }]);
    expect(hit.won).toEqual({ a: 0, ...Object.fromEntries(seven.map((id) => [id, HIT.cream])) });
    expect(round({ round: 5, here, acts: { a: duck }, pies: up }).won).toEqual({ a: DODGE, ...Object.fromEntries(seven.map((id) => [id, 0])) });
  });

  it("counts everything double in the last round", () => {
    const r = round({ round: ROUNDS, acts: { a: snack, b: snack, c: duck, d: snack }, pies: [pie("a", "b", "frozen", ROUNDS), pie("d", "c", "cream", ROUNDS)] });
    expect(r.won).toEqual({ a: (SNACK + HIT.frozen) * LAST_TIMES, b: 0, c: DODGE * LAST_TIMES, d: SNACK * LAST_TIMES });
  });

  it("hits whoever forgets to answer, but only the stool of somebody who has been away", () => {
    const pies = [pie("b", "a", "frozen", 4)];
    expect(round({ acts: {}, pies }).landings[0]).toMatchObject({ how: "hit" });
    const gone = round({ acts: {}, pies, away: ["a"] });
    expect(gone.landings[0].how).toBe("stool");
    // A pie that hits nobody pays nobody, so nobody can live off the restroom.
    expect(gone.won).toEqual({ a: 0, b: 0, c: 0, d: 0 });
    expect(round({ acts: { a: snack }, pies, away: ["a"] }).landings[0].how).toBe("hit");
  });

  it("shows the misses first, then the hits, and the biggest one last", () => {
    const r = round({
      acts: { a: snack, b: duck, c: snack, d: snack },
      pies: [pie("b", "a", "frozen", 4), pie("d", "a", "cream", 4), pie("a", "b", "frozen", 4), pie("a", "c", "cream", 4), pie("b", "d", "cream", 4)],
      flinches: { c: 2 },
    });
    // c and d get the same pie, but c has been ducking at nothing.
    expect(r.landings.map((l) => l.at)).toEqual(["b", "d", "c", "a"]);
    expect(r.landings.map(worth)).toEqual([0, 4, 4, 11]);
  });
});

describe("the show", () => {
  it("lands everything in order, says so afterwards, and is over in ten seconds", () => {
    const heads = (hits: number, misses: number) => [...Array(misses).fill("ducked"), ...Array(hits).fill("hit")].map((how, i) => ({ at: `p${i}`, how, before: null, flinches: 0, pies: [{ by: "x", kind: "cream" as const, points: 4 }] }));
    for (let hits = 0; hits <= 8; hits++)
      for (let misses = 0; hits + misses <= 8; misses++)
        for (const last of [false, true]) {
          const t = showTimes({ landings: heads(hits, misses), flinched: hits + misses ? [] : ["p1"] }, last);
          expect(t.lands).toHaveLength(hits + misses);
          const all = [t.acts, t.hush, ...t.lands, t.peek, t.line, t.points, t.end];
          expect(all, JSON.stringify(t)).toEqual([...all].sort((a, b) => a - b));
          expect(new Set(t.lands.slice(0, misses)).size).toBeLessThanOrEqual(1);
          // The biggest one gets a breath of its own.
          if (hits > 1) expect(t.lands.at(-1)! - t.lands.at(-2)!).toBeGreaterThan(0.89);
          expect(t.end).toBeLessThan(last ? 11.5 : 10);
        }
  });

  it("is short when nothing happens, and a little longer when somebody comes up from under the counter", () => {
    const quiet = showTimes({ landings: [], flinched: [] }).end;
    const giggle = showTimes({ landings: [], flinched: ["a"] }).end;
    expect(quiet).toBeLessThan(4);
    expect(giggle).toBeGreaterThan(quiet);
    expect(giggle).toBeLessThan(7);
  });
});

describe("the picture", () => {
  const plans = [2, 3, 4, 5, 6, 7, 8].flatMap((n) => [505, 600, 660, 760].map((h) => planOf(h, Array.from({ length: n }, (_, i) => `p${i}`))));

  it("has everybody's whole card in it for the show, and over the words", () => {
    for (const plan of plans) {
      const { show } = plan.shots;
      for (const c of plan.cards) {
        expect(onPhone(show, c.x - c.wide / 2, 0).x, `${plan.n} at ${plan.h}`).toBeGreaterThanOrEqual(0);
        expect(onPhone(show, c.x + c.wide / 2, 0).x, `${plan.n} at ${plan.h}`).toBeLessThanOrEqual(WIDE);
        expect(onPhone(show, 0, c.y + c.high).y, `${plan.n} at ${plan.h}`).toBeLessThanOrEqual(plan.floor);
      }
    }
  });

  it("never loses a face when it goes close, wherever they sit", () => {
    for (const plan of plans)
      for (const s of plan.spots) {
        const shot = near(plan, [s.id]);
        const top = onPhone(shot, s.x, s.y - 130 * plan.k);
        const table = onPhone(shot, s.x, s.y);
        expect(top.y, `${s.id} of ${plan.n} at ${plan.h}`).toBeGreaterThan(20);
        expect(table.y, `${s.id} of ${plan.n} at ${plan.h}`).toBeLessThan(plan.floor);
        expect(top.x - 60 * plan.k * shot.z, `${s.id} of ${plan.n} at ${plan.h}`).toBeGreaterThan(-20);
        expect(top.x + 60 * plan.k * shot.z, `${s.id} of ${plan.n} at ${plan.h}`).toBeLessThan(WIDE + 20);
      }
  });

  it("has pies over people that are large enough to have a face", () => {
    for (const plan of plans) {
      const wide = plan.rafters.map((r) => r.k * 108);
      expect(wide).toEqual([...wide].sort((a, b) => b - a));
      if (plan.n <= 4) expect(Math.min(...wide), `${plan.n} at ${plan.h}`).toBeGreaterThan(45);
    }
  });
});

describe("the game", () => {
  it("has eight rounds, and nothing can land in the first", () => {
    const t = table(3);
    expect(mine(t, "p1")).toMatchObject({ round: 1, mine: { coming: 0, can: { duck: true, pies: { cream: "yes", frozen: "yes" }, at: ["p2", "p3"] } } });
    t.play();
    expect(t.steps.filter((s) => s.startsWith("pick"))).toEqual(Array.from({ length: 8 }, (_, i) => `pick:${i + 1}`));
  });

  it("tells the head how many pies, and everybody else which and when", () => {
    const t = table(3);
    play(t, { p1: cream("p2"), p2: snack, p3: frozen("p2") });
    expect(mine(t, "p2").mine!.coming).toBe(2);
    expect(mine(t, "p2").look).toEqual({ p1: [], p3: [] });
    const lands = state(t).pies.find((p) => p.kind === "frozen")!.lands;
    expect(mine(t, "p1").look).toEqual({ p2: [{ kind: "cream", left: 0, mine: true }, { kind: "frozen", left: lands - 2, mine: false }], p3: [] });
    expect(mine(t, "p3").look!.p2.map((p) => p.mine)).toEqual([false, true]);
  });

  it("doesn't let knees duck twice in a row", () => {
    const t = table(2);
    play(t, { p1: frozen("p2"), p2: snack });
    play(t, { p1: snack, p2: duck });
    expect(mine(t, "p2").mine!.can.duck).toBe(false);
    expect(mine(t, "p1").knees).toEqual(["p2"]);
    expect(t.move("p2", duck, { quiet: true })).toMatchObject({ ok: false, message: "You ducked last round. Your knees say no." });
    play(t, { p1: snack, p2: snack });
    expect(state(t).knees).toEqual([]);
  });

  it("lets anybody duck at nothing at all, and that counts", () => {
    const t = table(2);
    toShow(t, { p1: duck, p2: cream("p1") });
    expect(state(t).show).toMatchObject({ flinched: [{ id: "p1", times: 1 }], won: { p1: 0, p2: 0 } });
    t.pass();
    // And now the knees are gone, and here it is.
    toShow(t, { p1: snack, p2: snack });
    expect(state(t).show!.landings).toMatchObject([{ at: "p1", how: "hit", before: "nothing" }]);
    expect(showLines(state(t).show!, 2, (id) => id).main).toBe("p1 ducked one round too early.");
  });

  it("gives everybody one cream and one frozen pie, and gives them back when they land", () => {
    const t = table(3);
    play(t, { p1: cream("p2"), p2: snack, p3: snack });
    expect(mine(t, "p1").mine!.can.pies).toEqual({ cream: "up", frozen: "yes" });
    expect(t.move("p1", cream("p3"), { quiet: true })).toMatchObject({ ok: false, message: "Your cream pie is still up there." });
    play(t, { p1: frozen("p3"), p2: snack, p3: snack });
    expect(mine(t, "p1").mine!.can.pies).toEqual({ cream: "yes", frozen: "up" });
  });

  it("doesn't let anybody throw at themselves, or at nobody", () => {
    const t = table(4);
    play(t, { p1: frozen("p4"), p2: frozen("p4"), p3: snack, p4: snack });
    // However many there are over it already, there is room for one more.
    expect(mine(t, "p3").mine!.can.at).toEqual(["p1", "p2", "p4"]);
    t.move("p3", cream("p4"));
    expect(t.move("p3", cream("p3"), { quiet: true })).toMatchObject({ ok: false, message: "Not at yourself. That's called a snack." });
    expect(t.move("p3", cream("p9"), { quiet: true })).toMatchObject({ ok: false, message: "Nobody's on that stool." });
  });

  it("only takes cream in round seven, and nothing any more in round eight", () => {
    const t = table(2);
    for (let i = 1; i < 7; i++) play(t, { p1: snack, p2: snack });
    expect(mine(t, "p1").mine!.can.pies).toEqual({ cream: "yes", frozen: "late" });
    expect(t.move("p1", frozen("p2"), { quiet: true })).toMatchObject({ ok: false, message: "Too late for a frozen one. It wouldn't land in time." });
    play(t, { p1: cream("p2"), p2: snack });
    expect(mine(t, "p1").mine!.can.pies).toEqual({ cream: "late", frozen: "late" });
    expect(t.move("p1", cream("p2"), { quiet: true })).toMatchObject({ ok: false, message: "Too late to throw. Nothing lands after this." });
  });

  it("turns the lights out for the last round: nobody is told, and anybody may duck", () => {
    const t = table(2);
    for (let i = 1; i < 7; i++) play(t, { p1: snack, p2: snack });
    play(t, { p1: cream("p2"), p2: snack });
    for (const id of ["p1", "p2"]) expect(mine(t, id)).toMatchObject({ round: 8, last: true, times: 2, mine: { coming: null, can: { duck: true } } });
    // The others can still look up.
    expect(mine(t, "p1").look!.p2).toEqual([{ kind: "cream", left: 0, mine: true }]);
    play(t, { p1: duck, p2: snack });
    expect(state(t).scores).toEqual({ p1: 6 * SNACK + 2 * HIT.cream, p2: 7 * SNACK });
    expect(t.table.results!.headline).toBe("Ana wins with 26");
  });

  it("knows whether the duck before a hit was for a pie or for nothing", () => {
    const t = table(3);
    play(t, { p1: frozen("p2"), p2: snack, p3: cream("p2") });
    // Whatever the die said about the frozen one: it lands in round 3, when p2 has just ducked the cream one.
    state(t).pies.find((p) => p.kind === "frozen")!.lands = 3;
    play(t, { p1: snack, p2: duck, p3: snack });
    toShow(t, { p1: snack, p2: snack, p3: snack });
    expect(state(t).show!.landings).toMatchObject([{ at: "p2", how: "hit", before: "pie" }]);
    const u = table(2);
    play(u, { p1: frozen("p2"), p2: snack });
    state(u).pies[0].lands = 3;
    play(u, { p1: snack, p2: duck });
    toShow(u, { p1: snack, p2: snack });
    expect(state(u).show!.landings).toMatchObject([{ at: "p2", how: "hit", before: "nothing", flinches: 1 }]);
  });

  it("counts the points and the flinches when everybody has seen them, not before", () => {
    const t = table(2);
    play(t, { p1: frozen("p2"), p2: snack });
    toShow(t, { p1: snack, p2: duck });
    expect(state(t).show!.flinched).toEqual([{ id: "p2", times: 1 }]);
    expect(state(t).scores).toEqual({ p1: 0, p2: SNACK });
    expect(state(t).flinches.p2).toBe(0);
    t.pass();
    expect(state(t).scores).toEqual({ p1: SNACK, p2: SNACK });
    expect(state(t).flinches.p2).toBe(1);
  });

  it("leaves every pie that missed on the wall behind that head, once everybody has seen it miss", () => {
    const t = table(3);
    play(t, { p1: cream("p2"), p2: snack, p3: cream("p1") });
    toShow(t, { p1: snack, p2: duck, p3: snack });
    expect(mine(t, "p3").wall).toEqual([]);
    t.pass();
    // The one that hit isn't on the wall. It is on p1.
    expect(mine(t, "p3").wall).toEqual([{ at: "p2", kind: "cream" }]);
    play(t, { p1: snack, p2: snack, p3: snack });
    expect(mine(t, "p3").wall).toHaveLength(1);
  });

  it("leaves a pie on the face it hit for one more round, and everybody can see it", () => {
    const t = table(3);
    play(t, { p1: cream("p2"), p2: snack, p3: cream("p1") });
    toShow(t, { p1: snack, p2: duck, p3: snack });
    // While it lands the show says so itself.
    expect(mine(t, "p3").worn).toEqual({});
    t.pass();
    // Only who was hit. p2 had a good duck.
    expect(mine(t, "p1").worn).toEqual({ p1: ["cream"] });
    expect((t.view(null).view as View).worn).toEqual({ p1: ["cream"] });
    toShow(t, { p1: duck, p2: snack, p3: snack });
    // It is still on while the next one comes, and then they have wiped it off.
    expect(mine(t, "p1").worn).toEqual({ p1: ["cream"] });
    t.pass();
    expect(mine(t, "p1").worn).toEqual({});
  });

  it("shares the win between equals, and knows who ducked at nothing the most", () => {
    const seats = ["Ana", "Bo", "Cy"].map((name, i) => ({ id: `p${i + 1}`, name, avatar: i, bot: false, connected: true, gone: false })) as Seat[];
    const end = (s: number[], f: number[]) => {
      const st = { ...state(table(3)), phase: "over" as const, scores: { p1: s[0], p2: s[1], p3: s[2] }, flinches: { p1: f[0], p2: f[1], p3: f[2] } };
      return rules.results(st, seats)!;
    };
    expect(end([20, 20, 9], [0, 0, 0])).toMatchObject({ headline: "Ana and Bo share it with 20", places: [{ id: "p1", place: 1 }, { id: "p2", place: 1 }, { id: "p3", place: 3 }] });
    expect(end([20, 12, 9], [0, 0, 3]).headline).toBe("Ana wins with 20. Cy ducked at nothing 3 times.");
    expect(end([20, 12, 9], [2, 0, 0]).headline).toBe("Ana wins with 20, after ducking at nothing twice");
    expect(end([20, 20, 9], [2, 0, 0]).headline).toBe("Ana and Bo share it with 20. Ana ducked at nothing twice.");
    // Two people with as many, or once: that isn't worth a word.
    expect(end([20, 12, 9], [0, 3, 3]).headline).toBe("Ana wins with 20");
    expect(end([20, 12, 9], [0, 1, 0]).headline).toBe("Ana wins with 20");
    expect(end([0, 0, 0], [0, 0, 0])).toMatchObject({ together: "lost" });
  });
});

describe("time", () => {
  it("lets everybody change their mind until hands are off, also when all are in", () => {
    const t = table(2);
    t.move("p1", snack);
    t.move("p2", snack);
    expect(mine(t, "p1").closing).toBe(true);
    expect(left(t)).toBeCloseTo(CLOSING_SECONDS, 1);
    t.now += 1000;
    t.move("p1", cream("p2"));
    // Changing it doesn't start the wait again.
    expect(left(t)).toBeCloseTo(CLOSING_SECONDS - 1, 1);
    while (state(t).phase !== "show") t.pass();
    expect(state(t).show!.did).toEqual({ p1: "throw", p2: "snack" });
  });

  it("still counts a tap that was on its way when the time ran out, and none after that", () => {
    const t = table(2);
    t.move("p1", snack);
    t.pass();
    expect(state(t).phase).toBe("lock");
    expect(t.step).toBe("pick:1");
    t.move("p2", frozen("p1"));
    t.pass();
    expect(state(t).show!.did.p2).toBe("throw");
    const res = t.move("p2", snack, { quiet: true, step: "pick:1" });
    expect(res).toMatchObject({ ok: false, code: "stale" });
    expect(t.move("p2", snack, { quiet: true })).toMatchObject({ ok: false, message: HANDS_OFF });
  });

  it("scores nothing for a phone that does nothing", () => {
    const t = table(2);
    while (!t.over) {
      if (rules.waiting(state(t)).includes("p1")) t.move("p1", snack);
      t.pass();
    }
    expect(state(t).scores.p2).toBe(0);
    expect(state(t).scores.p1).toBe(9 * SNACK);
  });

  it("stops waiting for somebody after two rounds without an answer, and nobody can throw at them", () => {
    const t = table(3);
    t.asleep.add("p3");
    for (let i = 0; i < 2; i++) {
      expect(rules.waiting(state(t))).toContain("p3");
      play(t, { p1: snack, p2: snack });
    }
    expect(mine(t, "p1").away).toEqual(["p3"]);
    expect(rules.waiting(state(t))).toEqual(["p1", "p2"]);
    expect(t.move("p1", cream("p3"), { quiet: true })).toMatchObject({ ok: false, message: "Nobody's on that stool." });
    t.move("p1", snack);
    t.move("p2", snack);
    expect(mine(t, "p1").closing).toBe(true);
  });

  it("takes somebody back at once, with everything they had", () => {
    const t = table(3);
    play(t, { p1: snack, p2: snack, p3: snack });
    for (let i = 0; i < 3; i++) play(t, { p1: snack, p2: snack });
    expect(state(t).scores.p3).toBe(SNACK);
    t.move("p3", snack);
    expect(mine(t, "p1").away).toEqual([]);
    expect(mine(t, "p1").mine!.can.at).toEqual(["p2", "p3"]);
    play(t, { p1: cream("p3"), p2: snack });
    expect(rules.waiting(state(t))).toEqual(["p1", "p2", "p3"]);
  });

  it("waits as before when all of them are talking, and takes them all back with the first tap", () => {
    const t = table(3);
    play(t, { p1: snack, p2: snack, p3: snack });
    const from = t.now;
    while (t.now - from < 75_000) t.pass();
    // A minute and a quarter with the phones on the bar, and there is a game left to come back to.
    expect(state(t).round).toBeLessThan(ROUNDS - 1);
    expect(mine(t, "p1").away).toEqual([]);
    while (state(t).phase !== "pick") t.pass();
    expect(rules.waiting(state(t))).toEqual(["p1", "p2", "p3"]);
    expect(left(t)).toBeCloseTo(pickSeconds(5), 1);
    t.move("p1", snack);
    expect(rules.waiting(state(t))).toEqual(["p2", "p3"]);
    expect(mine(t, "p1")).toMatchObject({ closing: false, away: [], mine: { can: { at: ["p2", "p3"] } } });
    t.play();
  });

  it("gives more time to the two rounds that explain the game, and to the dark one", () => {
    expect([1, 2, 3, 7, 8].map(pickSeconds)).toEqual([24, 18, 14, 14, 18]);
    const t = table(2);
    for (let r = 1; r <= ROUNDS; r++) {
      expect(left(t)).toBeCloseTo(pickSeconds(r), 1);
      play(t, { p1: snack, p2: snack });
    }
    expect(t.over).toBe(true);
  });

  it("stands still while it is paused, whatever it is doing", () => {
    for (const phase of ["pick", "lock", "show"] as const) {
      const t = table(2);
      while (state(t).phase !== phase) t.pass();
      const before = [left(t), JSON.stringify(state(t))];
      t.pause(300_000);
      expect([left(t), JSON.stringify(state(t))], phase).toEqual(before);
      t.play();
    }
  });

  it("is over in about three minutes, with two and with eight", () => {
    for (const n of [2, 8])
      for (let seed = 1; seed <= 10; seed++) {
        const t = table(n, seed);
        const start = t.now;
        t.play();
        expect((t.now - start) / 60_000).toBeLessThan(4);
      }
  });
});

describe("somebody leaves", () => {
  it("leaves what they threw in the air, and it still lands", () => {
    const t = table(3);
    play(t, { p1: snack, p2: snack, p3: cream("p1") });
    t.leave("p3");
    expect(mine(t, "p1").mine!.coming).toBe(1);
    toShow(t, { p1: snack, p2: snack });
    expect(state(t).show!.landings).toMatchObject([{ at: "p1", how: "hit", pies: [{ by: "p3", points: HIT.cream }] }]);
    t.pass();
    expect(state(t).scores).toEqual({ p1: SNACK, p2: 2 * SNACK, p3: HIT.cream });
    t.play();
  });

  it("asks again whoever was going to throw at them, also somebody who has only just come back", () => {
    const t = table(4);
    for (let i = 0; i < 2; i++) play(t, { p1: snack, p2: snack, p4: snack });
    expect(mine(t, "p1").away).toEqual(["p3"]);
    t.move("p3", cream("p4"));
    t.move("p1", snack);
    t.move("p2", snack);
    t.leave("p4");
    expect(Object.keys(state(t).acts)).toEqual(["p1", "p2"]);
    expect(rules.waiting(state(t))).toEqual(["p3"]);
    expect(mine(t, "p1").away).toEqual([]);
    expect(left(t)).toBeGreaterThanOrEqual(7);
    t.play();
  });

  it("lets a pie for somebody who has left come down on nobody, and it is back in the hand", () => {
    const t = table(3);
    play(t, { p1: cream("p3"), p2: snack, p3: snack });
    t.leave("p3");
    expect(mine(t, "p1").look).toEqual({ p2: [] });
    toShow(t, { p1: snack, p2: snack });
    expect(state(t).show!.landings).toEqual([]);
    t.pass();
    expect(mine(t, "p1").mine!.can.pies.cream).toBe("yes");
  });

  it("makes it a snack when it is too late to ask again", () => {
    const t = table(3);
    t.move("p1", cream("p3"));
    t.move("p2", snack);
    t.pass();
    t.leave("p3");
    t.pass();
    expect(state(t).show!.did).toEqual({ p1: "snack", p2: "snack" });
  });

  it("ends the game when only one is left, and pays what is on the screen", () => {
    const t = table(2);
    toShow(t, { p1: snack, p2: snack });
    t.leave("p2");
    expect(t.over).toBe(true);
    expect(state(t).scores).toEqual({ p1: SNACK, p2: SNACK });
  });

  it("gives somebody who comes back their seat, their points and their pies", () => {
    const t = table(3);
    play(t, { p1: frozen("p2"), p2: snack, p3: snack });
    t.leave("p1");
    play(t, { p2: snack, p3: snack });
    t.people.find((p) => p.id === "p1")!.gone = false;
    t.table = returnTable(t.table, rules, "p1", t.ctx()).table;
    expect(rules.waiting(state(t))).toEqual(["p1", "p2", "p3"]);
    // Going out by the back door and in by the front takes no pie off anybody's head.
    expect(mine(t, "p2").mine!.coming).toBe(state(t).pies.length);
    t.play();
  });
});

describe("secrets", () => {
  /** Everything a phone is sent. */
  const wire = (t: TestTable, id: string | null) => JSON.stringify(t.view(id));

  it("doesn't let the head find out which pie it is, whose it is, or when it lands", () => {
    const after = (acts: Record<string, Act>, lands?: number) => {
      const t = table(4);
      play(t, acts);
      if (lands) state(t).pies[0].lands = lands;
      return t;
    };
    const all = [
      after({ p1: cream("p4"), p2: snack, p3: snack, p4: snack }),
      after({ p1: frozen("p4"), p2: snack, p3: snack, p4: snack }, 3),
      after({ p1: frozen("p4"), p2: snack, p3: snack, p4: snack }, 5),
    ];
    expect(new Set(all.map((t) => wire(t, "p4"))).size).toBe(1);
    expect(new Set(all.map((t) => wire(t, null))).size).toBe(1);
    expect(new Set(all.map((t) => t.step + JSON.stringify([rules.waiting(state(t)), rules.scores!(state(t)), t.table.clock]))).size).toBe(1);
    // Two threw, and it could be either.
    const either = [after({ p1: frozen("p4"), p2: frozen("p3"), p3: snack, p4: snack }), after({ p1: frozen("p3"), p2: frozen("p4"), p3: snack, p4: snack })];
    for (const t of either) expect(mine(t, "p4").mine!.coming).toBe(1);
    const own = (t: TestTable) => JSON.stringify([mine(t, "p4").mine, mine(t, "p4").show, wire(t, null)]);
    expect(own(either[0])).toBe(own(either[1]));
  });

  it("doesn't tell whoever reads along on an open screen that a cream pie lands now", () => {
    // What is on p1's screen without a thumb on it, with a cream pie of theirs coming down on p2 this round, and without one.
    const open = (second: Act) => {
      const t = table(3);
      play(t, { p1: frozen("p2"), p2: snack, p3: snack });
      state(t).pies[0].lands = 5;
      play(t, { p1: second, p2: snack, p3: snack });
      const { mine: m, round: r, knees, in: done } = mine(t, "p1");
      return [throwNote(m!.can, r), duckNote(m!.can, DODGE), comingLine(m!.coming, r), knees, done];
    };
    expect(open(cream("p2"))).toEqual(open(snack));
    expect(open(cream("p2"))[0]).toBe("Cream or frozen");
  });

  it("doesn't put pies in the air where everybody can read them, not even how many", () => {
    for (let seed = 1; seed <= 20; seed++) {
      const t = table(4, seed);
      while (!t.over) {
        const pub = t.view(null).view as View;
        expect(pub.mine).toBeUndefined();
        expect(pub.look).toBeUndefined();
        for (const p of t.people) {
          const v = mine(t, p.id);
          expect(Object.keys(v.look ?? {})).not.toContain(p.id);
          if (v.phase === "show") expect(v.mine).toBeUndefined();
        }
        if (t.answer() === 0) t.pass();
      }
    }
  });

  it("doesn't show in the last round that there is anything at all", () => {
    const last = (throws: boolean) => {
      const t = table(2);
      for (let i = 1; i < 8; i++) play(t, { p1: snack, p2: snack });
      if (throws) state(t).pies = [pie("p1", "p2", "cream", 8)];
      return t;
    };
    expect(wire(last(true), "p2")).toBe(wire(last(false), "p2"));
  });

  it("doesn't say by the length of the show what is still up there", () => {
    const end = (act: Act) => {
      const t = table(3);
      toShow(t, { p1: act, p2: snack, p3: snack });
      return [t.table.clock!.total, wire(t, "p2")];
    };
    expect(end(cream("p2"))).toEqual(end(frozen("p2")));
    expect(end(cream("p2"))).toEqual(end(cream("p3")));
  });

  it("keeps an answer to itself while the others are still choosing", () => {
    const seen = [snack, cream("p2"), frozen("p3")].map((act) => {
      const t = table(3);
      t.move("p1", act);
      return [wire(t, "p2"), wire(t, "p3"), wire(t, null)];
    });
    expect(seen[1]).toEqual(seen[0]);
    expect(seen[2]).toEqual(seen[0]);
  });
});

describe("what the phones say", () => {
  const NAMES = ["Christopher", "Aunt Theresa", "Grandma Jo", "Dee", "Eli", "Fay", "Gus", "Hal"];
  const NUMBERS = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
  const id = (i: number) => `p${i}`;
  const name = (x: string) => NAMES[Number(x.slice(1))];

  /** Thousands of rounds, most of them silly. */
  function* rounds(): Generator<{ r: Settled; round: number; here: string[]; line: ReturnType<typeof showLines> }> {
    const rng = seededRng(3);
    for (let i = 0; i < 6000; i++) {
      const n = 2 + (i % 7);
      const here = Array.from({ length: n }, (_, k) => id(k));
      const now = 2 + Math.floor(rng() * 7);
      const pies: Pie[] = here.flatMap((at) => Array.from({ length: Math.floor(rng() * (i % 5 ? 3 : 9)) }, () => pie(here.filter((x) => x !== at)[Math.floor(rng() * (n - 1))], at, rng() < 0.5 ? "cream" : "frozen", now + (rng() < 0.6 ? 0 : 1))));
      const all = rng() < 0.15 ? Math.floor(rng() * 4) : null;
      const acts = Object.fromEntries(
        here.map((me, k) => {
          const x = all ?? Math.floor(rng() * 4);
          return [me, [snack, duck, isLast(now) ? snack : cream(here[(k + 1) % n]), undefined][x]];
        }),
      );
      const flinches = Object.fromEntries(here.map((h) => [h, Math.floor(rng() * 4)]));
      const few = rng() < 0.3 ? [] : pies;
      const knees = here.filter((h) => acts[h]?.type !== "duck" && rng() < 0.4);
      const r = settle({ round: now, pies: few, acts, here, away: here.filter(() => rng() < 0.3), knees, jumpy: knees.filter(() => rng() < 0.5), flinches }, rng);
      const show = { ...r, flinched: r.flinched.map((x) => ({ id: x, times: flinches[x] + 1 })) };
      yield { r, round: now, here, line: showLines(show, now, name) };
    }
  }

  it("is true, whoever did what", () => {
    const seen = new Set<string>();
    for (const { r, here, line } of rounds()) {
      const both = `${line.main} ${line.aside ?? ""}`;
      const what = `${both} ${JSON.stringify(r)}`;
      const how = (h: string) => r.landings.filter((l) => l.how === h).map((l) => l.at);
      const called = (part: string) => here.filter((x) => part.includes(name(x)));
      if (/Everybody got pied/.test(both)) expect(how("hit"), what).toHaveLength(here.length);
      if (/Everybody ducked in time/.test(both)) expect(how("ducked"), what).toHaveLength(here.length);
      if (/Everybody ducked\. Nothing/.test(both)) expect(r.flinched, what).toHaveLength(here.length);
      if (/Everybody had a snack/.test(both)) expect(Object.values(r.did).every((d) => d === "snack") && !r.landings.length, what).toBe(true);
      if (/Nobody did a thing/.test(both)) expect(Object.values(r.did).every((d) => d === "nothing"), what).toBe(true);
      if (/Nobody home/.test(both)) expect(how("stool").length && !how("hit").length, what).toBeTruthy();
      const parts = [line.main, line.aside ?? ""];
      for (const part of parts) {
        const who = called(part);
        if (/ducked just in time/.test(part) && who.length) expect(who.sort(), what).toEqual(how("ducked").sort());
        if (/Nothing came/.test(part) && who.length) expect(who.sort(), what).toEqual([...r.flinched].sort());
        if (/got pied at once/.test(part) && who.length) expect(who.sort(), what).toEqual(how("hit").sort());
        if (/ducked the last one/.test(part)) expect(r.landings.find((l) => l.at === who[0])?.before, what).toBe("pie");
        if (/one round too early/.test(part)) for (const x of who) expect(r.landings.find((l) => l.at === x)?.before, what).toBe("nothing");
        const number = /^(Two|Three|Four|Five|Six|Seven|Eight) people/.exec(part)?.[1];
        const n = ["", "", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight"].indexOf(number ?? "");
        if (n > 0) expect(n, what).toBe(/too early/.test(part) ? r.landings.filter((l) => l.before === "nothing").length : /just in time/.test(part) ? how("ducked").length : /Nothing came/.test(part) ? r.flinched.length : how("hit").length);
        const up = /^(One|Two|Three|Four|Five|Six|Seven|Eight) pies went up/.exec(part)?.[1];
        const heap = /^(\w+) pies got/.exec(part)?.[1] ?? /ducked (\w+) pies at once/.exec(part)?.[1];
        if (heap) expect(NUMBERS.indexOf(heap.toLowerCase()), what).toBe(r.landings.find((l) => l.at === who[0])!.pies.length);
        if (up) expect(["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight"].indexOf(up), what).toBe(Object.values(r.did).filter((d) => d === "throw").length);
      }
      // Somebody who was hit is never said to have ducked, except too early or at nothing before.
      if (how("hit").length === 1 && called(line.main).length) {
        const [l] = r.landings.filter((x) => x.how === "hit");
        expect(called(line.main), what).toContain(l.at);
        for (const x of called(line.main)) expect([l.at, ...l.pies.map((p) => p.by)], what).toContain(x);
      }
      for (const part of parts) seen.add(part.replace(new RegExp(NAMES.join("|"), "g"), "X").replace(/\d+/g, "9").replace(/^(One|Two|Three|Four|Five|Six|Seven|Eight) /, "N "));
    }
    // Every sentence came up.
    expect(seen.size).toBeGreaterThan(40);
  });

  it("fits in two lines of a phone, however long the names are, and shouts at nobody", () => {
    for (const { line } of rounds())
      for (const part of [line.main, line.aside ?? ""]) {
        expect(ems(part), part).toBeLessThanOrEqual(38);
        expect(part).not.toMatch(/[!—–]|undefined|NaN/);
      }
  });

  it("never tells my own head more than how many", () => {
    expect(comingLine(0, 1)).toBe("Nothing is in the air yet.");
    expect(comingLine(0, 3)).toBe("Nothing is in the air for you.");
    expect(comingLine(1, 3)).toBe("1 pie is in the air for you.");
    expect(comingLine(2, 3)).toBe("2 pies are in the air for you.");
    expect(comingLine(null, 8)).toMatch(/^Lights out/);
  });

  it("says why a button is no use", () => {
    expect(duckNote({ duck: true }, 3)).toBe("3 if a pie lands");
    expect(duckNote({ duck: false }, 3)).toBe("Your knees need a round off");
    expect([1, 6, 7, 8].map((r) => throwNote({ at: ["p2"] }, r))).toEqual(["Cream or frozen", "Cream or frozen", "Cream only", "Too late to throw"]);
    expect(throwNote({ at: [] }, 3)).toBe("Nobody to throw at");
    expect([1, 5, 6].map((r) => pieNote("frozen", "yes", r))).toEqual(["Lands in 2, 3 or 4 rounds", "Lands in 2 or 3 rounds", "Lands in 2 rounds"]);
    expect(pieNote("frozen", "late", 7)).toBe("Wouldn't land in time");
    expect(pieNote("cream", "up", 7)).toBe("Still up there");
    expect(pieNote("cream", "yes", 7)).toBe("Lands next round");
    expect([7, 8].map(roundLine)).toEqual(["Round 7 of 8", "Last round. Double."]);
  });

  it("tells whoever looks up who is about to get it", () => {
    const p = (left: number) => ({ kind: "cream" as const, left, mine: false });
    const line = (look: Parameters<typeof lookLine>[0], knees: string[] = []) => lookLine(look, knees, name);
    expect(line({ p3: [p(0)], p4: [p(2)] })).toBe("Dee. This round. Act natural.");
    expect(line({ p3: [p(0), p(1)], p4: [p(0)] })).toBe("Dee and Eli. This round. Act natural.");
    expect(line({ p3: [p(0)], p4: [p(0)], p5: [p(0)] })).toBe("Three of them. This round. Act natural.");
    expect(line({ p3: [p(1)], p4: [] })).toBe("Nothing lands on them this round.");
    expect(line({ p3: [], p4: [] })).toBe("Nothing is over anybody else.");
    // The best thing there is to see up there: somebody who can't do anything about it.
    expect(line({ p1: [p(0)], p4: [] }, ["p1", "p4"])).toBe("Aunt Theresa. This round. Can't even duck. Act natural.");
    expect(line({ p3: [p(0)], p4: [] }, ["p4"])).toBe("Dee. This round. Act natural.");
    expect(ems(line({ p1: [p(0)] }, ["p1"]))).toBeLessThanOrEqual(38);
    expect([0, 1, 3].map(leftLabel)).toEqual(["NOW", "1", "3"]);
    expect([null, snack, duck].map((act) => thrownLook(act, name))).toEqual([null, null, null]);
    expect([cream("p3"), frozen("p3")].map((act) => thrownLook(act, name))).toEqual(["You threw a cream pie at Dee.", "You threw a frozen pie at Dee."]);
  });

  it("keeps the last line of the night on two lines too", () => {
    const seats = NAMES.map((n, i) => ({ id: id(i), name: n }));
    const line = headline({ places: [{ id: "p1", place: 1 }], headline: "Aunt Theresa wins with 38" }, { p0: 4, p1: 1 }, seats);
    expect(line).toBe("Aunt Theresa wins with 38. Christopher ducked at nothing 4 times.");
    expect(ems(line)).toBeLessThanOrEqual(38);
  });
});

/* ------------------------------------------------------------------ */
/* Balance: simulated people with scatter, against habits.              */
/* ------------------------------------------------------------------ */

interface World { round: number; ids: string[]; pies: Pie[]; scores: Record<string, number>; knees: string[] }
type Habit = (w: World, me: string, rng: Rng) => Act;

const gauss = (rng: Rng) => Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(2 * Math.PI * rng());
const any = <T,>(a: readonly T[], rng: Rng) => a[Math.floor(rng() * a.length)];
const leader = (w: World, ids: string[], rng: Rng) => ids.map((x) => [w.scores[x] + rng(), x] as const).sort((a, b) => b[0] - a[0])[0][1];
/** Ducking at nothing is allowed, but nobody who wants to win does it. */
const mayDuck = (w: World, me: string) => !w.knees.includes(me) && (isLast(w.round) || over(w.pies, me).length > 0);
const has = (w: World, me: string, k: Kind) => stillLands(k, w.round) && inHand(w.pies, me, k);
const heads = (w: World, me: string) => w.ids.filter((x) => x !== me);

/** How likely somebody who knows the rules thinks it is that a pie lands now, after `age` rounds up there. */
function chance(age: number, now: number): number {
  const from = now - 1 - age;
  const ways = KINDS.flatMap((k) => flightsFrom(k, from).map((f, _, all) => ({ f, p: 0.5 / all.length }))).filter((x) => x.f > age);
  const sum = ways.reduce((n, x) => n + x.p, 0);
  return sum ? ways.filter((x) => x.f === age + 1).reduce((n, x) => n + x.p, 0) / sum : 0;
}

/** Weighs it up, and is off by a point or so every time. Neighbours sometimes give it away, and sometimes lie. */
const person: Habit = (w, me, rng) => {
  const up = over(w.pies, me);
  let h = 0;
  if (up.length || isLast(w.round)) {
    let safe = up.filter((p) => !isLast(w.round) || p.from < w.round - 1).reduce((s, p) => s * (1 - chance(w.round - 1 - p.from, w.round)), 1);
    if (isLast(w.round)) safe *= 0.6;
    h = 1 - safe + 0.15 * gauss(rng);
    const x = rng();
    const now = up.some((p) => p.lands === w.round);
    if (w.ids.length > 2 && x < 0.23) h = x < 0.15 === now ? 0.9 : 0.1;
    h = Math.min(1, Math.max(0, h));
  }
  const rival = (h * HIT.frozen) / w.ids.length;
  const eat = (1 - h) * SNACK - rival + 0.7 * gauss(rng);
  const down = mayDuck(w, me) ? h * DODGE - (isLast(w.round) ? 0 : 0.5 * (1 - h) * up.length) + 0.8 * gauss(rng) : -99;
  let best = -99;
  let act: Act = snack;
  const t = heads(w, me);
  for (let i = 0; i < Math.min(3, t.length); i++) {
    const at = rng() < 0.4 ? leader(w, t, rng) : any(t, rng);
    const busy = over(w.pies, at).length > 0 && !w.knees.includes(at);
    for (const k of KINDS) {
      if (!has(w, me, k)) continue;
      const v = (k === "cream" ? (busy ? 0.62 : 0.45) * HIT.cream * (w.round === ROUNDS - 1 ? 1.6 : 1) : 0.52 * HIT.frozen) - rival + gauss(rng);
      if (v > best) [best, act] = [v, k === "cream" ? cream(at) : frozen(at)];
    }
  }
  return down > eat && down > best ? duck : best > eat ? act : snack;
};

const throws = (w: World, me: string, rng: Rng, order: readonly Kind[]): Act => {
  const t = heads(w, me);
  const k = order.find((x) => has(w, me, x));
  return t.length && k ? { type: "throw", pie: k, at: leader(w, t, rng) } : snack;
};
const HABITS: Record<string, Habit> = {
  "always snacks": () => snack,
  "ducks whenever it can, and snacks": (w, me) => (mayDuck(w, me) ? duck : snack),
  "ducks whenever it can, and throws": (w, me, rng) => (mayDuck(w, me) ? duck : throws(w, me, rng, ["frozen", "cream"])),
  "throws cream and nothing else": (w, me, rng) => throws(w, me, rng, ["cream"]),
  "throws frozen and nothing else": (w, me, rng) => throws(w, me, rng, ["frozen"]),
  "throws everything and never ducks": (w, me, rng) => throws(w, me, rng, ["frozen", "cream"]),
};

interface Tally { acts: Record<string, number>; hits: Record<Kind, number>; lands: Record<Kind, number>; scared: number; leader: number }

function simulate(seats: Habit[], rng: Rng, t: Tally): number[] {
  const ids = seats.map((_, i) => id2(i));
  const w: World = { round: 1, ids, pies: [], scores: Object.fromEntries(ids.map((x) => [x, 0])), knees: [] };
  const nerves = new Set<string>();
  let ahead: string[] = [];
  const top = () => ids.filter((x) => w.scores[x] === Math.max(...Object.values(w.scores)));
  for (; w.round <= ROUNDS; w.round++) {
    if (isLast(w.round)) ahead = top();
    const acts = Object.fromEntries(ids.map((x, i) => [x, seats[i](w, x, rng)]));
    for (const a of Object.values(acts)) t.acts[a.type === "throw" ? a.pie : a.type]++;
    const o = settle({ round: w.round, pies: w.pies, acts, here: ids, away: [], knees: w.knees, scores: w.scores }, rng);
    for (const l of o.landings) {
      for (const p of l.pies) {
        t.lands[p.kind]++;
        if (l.how === "hit") t.hits[p.kind]++;
      }
      if (l.how === "hit" && nerves.has(l.at)) t.scared++;
      nerves.delete(l.at);
    }
    for (const x of o.flinched) nerves.add(x);
    for (const x of ids) w.scores[x] += o.won[x];
    w.pies = o.pies;
    w.knees = ids.filter((x) => acts[x].type === "duck");
  }
  const win = top();
  t.leader += ahead.filter((x) => win.includes(x)).length / ahead.length / win.length;
  return ids.map((x) => (win.includes(x) ? 1 / win.length : 0));
}
const id2 = (i: number) => `p${i}`;
const tally = (): Tally => ({ acts: { snack: 0, duck: 0, cream: 0, frozen: 0 }, hits: { cream: 0, frozen: 0 }, lands: { cream: 0, frozen: 0 }, scared: 0, leader: 0 });

describe("balance", () => {
  const GAMES = 250;

  it("pays a good duck as much as a snack, and a frozen pie much more than a cream one", () => {
    expect(DODGE).toBe(SNACK);
    expect(HIT.cream).toBeGreaterThan(SNACK);
    // In points above the snack it costs. More than twice a cream pie, and throwing everything starts to win at big tables.
    expect(HIT.frozen - SNACK).toBeGreaterThanOrEqual(3 * (HIT.cream - SNACK));
    expect(HIT.frozen).toBeLessThanOrEqual(2 * HIT.cream);
  });

  it.each([2, 3, 4, 8])("makes %i people use all four choices, and no habit beats thinking", (n) => {
    const rng = seededRng(40 + n);
    const t = tally();
    for (let i = 0; i < GAMES; i++) simulate(Array.from({ length: n }, () => person), rng, t);
    const sum = total(t.acts);
    for (const [what, k] of Object.entries(t.acts)) {
      expect(k / sum, what).toBeGreaterThan(0.13);
      expect(k / sum, what).toBeLessThan(0.42);
    }
    // Both pies hit about every other time, so that ducking is a question and throwing is one too.
    for (const k of KINDS) {
      expect(t.hits[k] / t.lands[k], k).toBeGreaterThan(0.38);
      expect(t.hits[k] / t.lands[k], k).toBeLessThan(0.75);
    }
    // The moment it is for: ducked at nothing, came up, and there it was. At least once in most games, and still special.
    expect(t.scared / GAMES).toBeGreaterThan(0.9);
    expect(t.scared / GAMES / n).toBeLessThan(1.2);
    // Whoever leads before the last round often wins, and often enough doesn't.
    expect(t.leader / GAMES).toBeLessThan(n === 2 ? 0.82 : 0.68);
    expect(t.leader / GAMES).toBeGreaterThan(1.3 / n);
    for (const [name, habit] of Object.entries(HABITS)) {
      let won = 0;
      for (let i = 0; i < GAMES; i++) won += simulate(Array.from({ length: n }, (_, k) => (k === i % n ? habit : person)), rng, tally())[i % n];
      expect((won / GAMES) * n, `${name} among ${n}`).toBeLessThan(1.12);
    }
  });
});
