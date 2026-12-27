import { describe, expect, it } from "vitest";
import { seededRng, type Rng } from "@/game/rng";
import {
  COUNT_IN,
  CROWD,
  dashesOn,
  dealStays,
  EACH,
  HOT_SECONDS,
  LAST_AT,
  LAST_EACH,
  lastNumber,
  leaders,
  numberAt,
  plan,
  QUIET_SECONDS,
  reachOf,
  reportTimes,
  ROUNDS,
  RUN_SECONDS,
  showTimes,
  SPOTS,
  stateAt,
  tallyUp,
  timesOf,
  type Runaway,
  type Tally,
} from "@/games/toast/engine";
import meta from "@/games/toast/meta";
import rules, { EMPTY_WAITS, LOCK_SECONDS, LONELY_WAITS, type Move, type State, type View } from "@/games/toast/rules";
import { roundLine, yourLine } from "@/games/toast/told";
import { ems } from "@/hub/kit/text";
import { TestTable } from "../hub/harness";

const table = (people: number, seed = 5) => new TestTable(meta, rules, { people, seed, pocket: true });
const state = (t: TestTable) => t.table.state as State;
const seen = (t: TestTable, me: string) => t.view(me).view as View;
const ids = (n: number) => Array.from({ length: n }, (_, i) => `p${i + 1}`);
const ready = (t: TestTable, ...who: string[]) => who.forEach((id) => t.move(id, { type: "ready" }));
/** Everybody ready, and the clock at the start of the round. */
const start = (people: number, seed?: number) => {
  const t = table(people, seed);
  ready(t, ...ids(people));
  return t;
};
const elapsed = (t: TestTable) => (t.table.clock!.total - (t.table.clock!.at - t.now)) / 1000;
const to = (t: TestTable, second: number) => void (t.now += (second - elapsed(t)) * 1000);
const pokes = (list: [number, number][], last = false): Move => ({ type: "pokes", pokes: list, last });
/** What a phone would report if everything on it had been poked so long after it opened. */
const all = (t: TestTable, me: string, wait: number): [number, number][] => seen(t, me).mine!.here.filter((r) => r.open + wait < r.leaves).map((r) => [r.n, r.open + wait]);
/** Everybody sends a last report, and the round is over. */
const finish = (t: TestTable, wait = 0.1) => {
  const lists = state(t).row.map((id) => [id, all(t, id, wait)] as const);
  to(t, RUN_SECONDS - 0.5);
  for (const [id, list] of lists) t.move(id, pokes(list, true));
};

describe("one runaway", () => {
  const r: Runaway = { n: 0, owner: "a", phone: "b", spot: 0, born: 10, open: 11, leaves: 15.5, times: 1 };

  it("starts at 2 and climbs by one a second, up to 5", () => {
    expect([11, 11.9, 12, 13, 14, 15.4].map((t) => numberAt(r, t))).toEqual([2, 2, 3, 4, 5, 5]);
  });

  it("has no number and is too hot to poke as long as only its head shows", () => {
    expect([9.9, 10, 10.99, 11, 15.4].map((t) => stateAt(r, t))).toEqual(["away", "hot", "hot", "out", "out"]);
    expect([9.9, 10, 10.99].map((t) => numberAt(r, t))).toEqual([0, 0, 0]);
  });

  it("shows double numbers in the last round, and the very last ones double that", () => {
    expect([timesOf(1), timesOf(2, true), timesOf(3), timesOf(3, true)]).toEqual([1, 1, 2, 4]);
    expect([11, 12, 13, 14].map((t) => numberAt({ ...r, times: 2 }, t))).toEqual([4, 6, 8, 10]);
    expect([11, 12, 13, 14].map((t) => numberAt({ ...r, times: 4 }, t))).toEqual([8, 12, 16, 20]);
    expect(lastNumber({ ...r, times: 4 })).toBe(20);
  });

  it("hops off for nothing", () => {
    expect(numberAt(r, 15.5)).toBe(0);
    expect(stateAt(r, 15.5)).toBe("away");
    expect(lastNumber(r)).toBe(5);
    expect(lastNumber({ ...r, leaves: 12 })).toBe(2);
  });
});

describe("who can reach what", () => {
  it("is your own phone and the ones beside it, and from the ends of the bar also the second one along", () => {
    const row = ["a", "b", "c", "d", "e"];
    expect(row.map((id) => reachOf(row, id).join(""))).toEqual(["abc", "abc", "bcd", "cde", "cde"]);
    expect(reachOf(["a", "b", "c"], "b")).toEqual(["a", "b", "c"]);
    expect(reachOf(["a", "b"], "a")).toEqual(["a", "b"]);
    expect(reachOf(["a", "b"], "z")).toEqual([]);
  });
});

describe("the plan of a round", () => {
  const each = (check: (all: Runaway[], row: string[], round: number) => void) => {
    for (let n = 2; n <= 8; n++) for (let round = 1; round <= ROUNDS; round++) for (let seed = 1; seed <= 6; seed++) check(plan(ids(n), round, seededRng(seed)), ids(n), round);
  };

  it("gives everybody equally many, always within reach", () => {
    each((all, row, round) => {
      for (const id of row) {
        const mine = all.filter((r) => r.owner === id);
        expect(mine).toHaveLength(EACH[round - 1]);
        for (const r of mine) expect(reachOf(row, id)).toContain(r.phone);
      }
      expect(all.map((r) => r.n)).toEqual(all.map((_, i) => i));
    });
  });

  it("sends most of them to somebody else's phone", () => {
    each((all, row) => {
      const home = all.filter((r) => r.owner === r.phone).length / all.length;
      expect(home).toBeLessThan(row.length === 2 ? 0.5 : 0.36);
    });
  });

  it("starts every round on somebody else's phone, for everybody at once", () => {
    each((all, row) => {
      const first = all.filter((r) => r.born === COUNT_IN);
      expect(first.map((r) => r.owner).sort()).toEqual(row);
      for (const r of first) expect(r.phone).not.toBe(r.owner);
    });
  });

  it("never has two in one slot, nor more on a phone than fit", () => {
    each((all) => {
      for (const r of all) {
        expect(r.spot).toBeLessThan(SPOTS);
        const there = all.filter((o) => o !== r && o.phone === r.phone && o.born <= r.born && o.leaves > r.born);
        expect(there.length).toBeLessThan(CROWD);
        for (const o of there) expect(o.spot).not.toBe(r.spot);
      }
    });
  });

  it("lets nobody lose a 2 to bad luck", () => {
    each((all) => {
      for (const r of all) expect(r.leaves - r.open).toBeGreaterThan(1.25);
    });
  });

  it("deals everybody the same luck: about one in seven leaves before the 4, one in three before the 5", () => {
    for (let seed = 1; seed <= 50; seed++) {
      const stays = dealStays(13, seededRng(seed));
      expect(stays.filter((s) => s < 2).length).toBeGreaterThanOrEqual(1);
      expect(stays.filter((s) => s < 2).length).toBeLessThanOrEqual(2);
      expect(stays.filter((s) => s < 3).length).toBeGreaterThanOrEqual(3);
      expect(stays.filter((s) => s < 3).length).toBeLessThanOrEqual(5);
    }
  });

  it("goes quiet, then sends the last ones up in the same instant, and they all leave together", () => {
    each((all, row) => {
      const [last, before] = [all.filter((r) => r.last), all.filter((r) => !r.last)];
      expect(Math.max(...before.map((r) => r.leaves))).toBeLessThanOrEqual(COUNT_IN + LAST_AT - QUIET_SECONDS + 0.01);
      for (const key of ["born", "open", "leaves"] as const) expect(new Set(last.map((r) => r[key])).size).toBe(1);
      expect(last[0].leaves).toBeLessThanOrEqual(RUN_SECONDS);
      for (const id of row) {
        const mine = last.filter((r) => r.owner === id);
        expect(mine).toHaveLength(LAST_EACH);
        // Not both under one hand.
        expect(new Set(mine.map((r) => r.phone)).size).toBe(LAST_EACH);
      }
    });
  });

  it("begins with one of yours at a time, and has two out later on", () => {
    const out = (round: number) => {
      const all = plan(ids(4), round, seededRng(3));
      return all.reduce((sum, r) => sum + r.leaves - r.born, 0) / 4 / LAST_AT;
    };
    expect(out(1)).toBeLessThan(1.7);
    expect(out(3)).toBeGreaterThan(2);
  });
});

describe("a dash", () => {
  const row = ["a", "b", "c"];
  const one = (owner: string, phone: string): Runaway => ({ n: 7, owner, phone, spot: 4, born: 10, open: 11, leaves: 14, times: 1 });
  const legs = (r: Runaway) => row.map((p) => dashesOn([r], row, p).map((d) => `${d.from}>${d.to}@${d.start}-${d.end}`).join());

  it("leaves its owner's phone on the side where it is going, and arrives as it pops up", () => {
    expect(legs(one("a", "b"))).toEqual(["home>right@9.1-9.55", "left>slot@9.55-10", ""]);
    expect(legs(one("c", "b"))).toEqual(["", "right>slot@9.55-10", "home>left@9.1-9.55"]);
  });

  it("crosses the phone in between, or stays at home", () => {
    expect(legs(one("a", "c"))).toEqual(["home>right@9.1-9.4", "left>right@9.4-9.7", "left>slot@9.7-10"]);
    expect(legs(one("b", "b"))).toEqual(["", "home>slot@9.1-10", ""]);
  });

  it("is on the clock from the count-in on", () => {
    for (const p of ids(8)) for (const d of dashesOn(plan(ids(8), 3, seededRng(1)), ids(8), p)) expect(d.start).toBeGreaterThan(0);
  });
});

describe("getting ready", () => {
  it("starts as soon as everybody's phone is down, and not before", () => {
    const t = table(3);
    ready(t, "p1", "p3");
    expect(state(t).phase).toBe("ready");
    ready(t, "p2");
    expect(state(t).phase).toBe("run");
    // The order of the stools and not of the taps.
    expect(state(t).row).toEqual(["p1", "p2", "p3"]);
  });

  it("gives the others a little longer once most are ready, and then goes without them", () => {
    const t = table(4);
    ready(t, "p1", "p2");
    const before = t.table.clock!.at;
    ready(t, "p4");
    expect(t.table.clock!.at).toBeLessThan(before);
    t.pass();
    expect(state(t).row).toEqual(["p1", "p2", "p4"]);
    expect(seen(t, "p3").mine).toMatchObject({ in: false, here: [], dashes: [], reports: [] });
    // Nobody's pops up on a phone that isn't there, and nobody chases somebody who isn't.
    for (const r of state(t).all) expect([r.owner, r.phone]).not.toContain("p3");
  });

  it("doesn't wait for a phone that is asleep", () => {
    const t = table(3);
    t.asleep.add("p3");
    t.now += 20_000;
    ready(t, "p1", "p2");
    expect(state(t).row).toEqual(["p1", "p2"]);
  });

  it("leaves out a phone that was ready and has gone dark since", () => {
    const t = table(4);
    ready(t, "p1", "p2");
    t.asleep.add("p2");
    t.now += 19_000;
    ready(t, "p3", "p4");
    expect(state(t).row).toEqual(["p1", "p3", "p4"]);
    expect(seen(t, "p2").mine!.in).toBe(false);
  });

  it("stops waiting for somebody who has missed two rounds, until they are back", () => {
    const t = table(4);
    for (let round = 1; round <= 2; round++) {
      ready(t, "p1", "p2", "p3");
      if (state(t).phase === "ready") t.pass();
      finish(t);
    }
    expect(state(t).missed.p4).toBe(2);
    expect(rules.waiting(state(t))).toEqual(["p1", "p2", "p3"]);
    const copy = structuredClone(t.table);
    ready(t, "p1", "p2", "p3");
    expect(state(t).phase).toBe("run");
    t.table = copy;
    ready(t, "p4", "p1", "p2", "p3");
    expect(state(t).row).toEqual(ids(4));
  });

  it("waits longer for a friend than for nobody, and then gives up", () => {
    const [empty, lonely] = [table(2), table(2)];
    let n = 0;
    for (; !empty.over; n++) empty.pass();
    expect(n).toBe(EMPTY_WAITS + 1);
    expect(empty.table.results).toMatchObject({ together: "lost", headline: "Nobody put a phone down. The toast went cold." });
    ready(lonely, "p2");
    lonely.pass();
    expect(seen(lonely, "p2")).toMatchObject({ phase: "ready", lonely: true, ready: ["p2"] });
    // Back from the restroom: it starts at once.
    ready(lonely, "p1");
    expect(state(lonely).phase).toBe("run");
    const alone = table(2);
    ready(alone, "p2");
    for (n = 0; !alone.over; n++) alone.pass();
    expect(n).toBe(LONELY_WAITS + 1);
  });
});

describe("a round", () => {
  it("pays the owner the number shown, whoever's phone it is on", () => {
    const t = start(2);
    const [r] = seen(t, "p1").mine!.here;
    expect(r.phone).toBe("p1");
    to(t, r.open + 2);
    t.move("p1", pokes([[r.n, r.open + 1.5]]));
    finish(t, 9);
    const tally = state(t).tally!;
    expect(tally.won[r.owner]).toBe(3);
    expect(state(t).scores[r.owner]).toBe(3);
    expect(tally.racks[r.owner].filter((p) => p.paid)).toEqual([{ phone: "p1", paid: 3, shown: 3, times: 1 }]);
  });

  it("counts double in the last round, and keeps the result to itself until the racks are full", () => {
    const t = start(2);
    finish(t);
    ready(t, "p1", "p2");
    finish(t);
    ready(t, "p1", "p2");
    expect(seen(t, "p1").times).toBe(2);
    const before = { ...state(t).scores };
    finish(t);
    const { tally, scores, phase } = state(t);
    expect(phase).toBe("final");
    const worth = (EACH[2] - LAST_EACH) * 4 + LAST_EACH * 8;
    expect(tally!.won.p1).toBe(worth);
    expect(tally!.racks.p1.map((p) => p.paid)).toEqual(Array.from({ length: EACH[2] }, (_, i) => (i < EACH[2] - LAST_EACH ? 4 : 8)));
    // The top of the screen keeps quiet until the racks are full.
    expect(scores).toEqual(before);
    t.pass();
    expect(t.table.results!.places[0].score).toBe(before.p1 + worth);
  });

  it("ignores a poke that was too early, too late, in the future, or on somebody else's phone", () => {
    const t = start(3);
    const mine = seen(t, "p1").mine!.here;
    const other = seen(t, "p2").mine!.here[0];
    const [a, b, c] = mine;
    const now = Math.max(a.leaves, b.leaves) + 0.5;
    to(t, now);
    const last = mine.at(-1)!;
    t.move("p1", pokes([[a.n, a.open - 0.01], [b.n, b.leaves], [last.n, last.open + 0.1], [other.n, other.open + 0.1], [499, 5]]));
    expect(state(t).pokes).toEqual({});
    t.move("p1", pokes([[c.n, c.open]]));
    expect(Object.keys(state(t).pokes).length).toBe(c.open <= now ? 1 : 0);
  });

  it("counts the first time something was poked, however often it is reported", () => {
    const t = start(2);
    const [r] = seen(t, "p2").mine!.here;
    to(t, r.open + 3);
    t.move("p2", pokes([[r.n, r.open + 1.2]]));
    t.move("p2", pokes([[r.n, r.open + 1.2]]));
    t.move("p2", pokes([[r.n, r.open + 0.1]]));
    expect(state(t).pokes).toEqual({ [r.n]: r.open + 1.2 });
    // A phone that has been reloaded knows what is gone.
    expect(seen(t, "p2").mine!.poked).toEqual([r.n]);
  });

  it("is over as soon as every phone has sent its last report", () => {
    const t = start(3);
    to(t, 34);
    t.move("p1", pokes([], true));
    t.move("p2", pokes([], true));
    expect(state(t).phase).toBe("run");
    t.move("p3", pokes([], true));
    expect(state(t)).toMatchObject({ phase: "ready", round: 2 });
  });

  it("still takes a report that was on its way when the time ran out", () => {
    const t = start(3);
    const step = t.step;
    const list = all(t, "p3", 2.1);
    t.pass();
    expect(state(t).phase).toBe("lock");
    expect(t.step).toBe(step);
    expect(rules.waiting(state(t))).toEqual(ids(3));
    t.now += 1500;
    t.move("p3", pokes(list, true));
    expect(Object.keys(state(t).pokes)).toHaveLength(list.length);
    t.pass();
    expect(state(t)).toMatchObject({ phase: "ready", round: 2 });
    expect(t.move("p1", pokes([], true), { step, quiet: true }).ok).toBe(false);
  });

  it("doesn't wait for a phone that has died, and says that it did", () => {
    const t = start(3);
    to(t, RUN_SECONDS - 0.2);
    t.move("p1", pokes([], true));
    t.move("p2", pokes([], true));
    t.pass();
    const before = t.now;
    t.pass();
    expect(t.now - before).toBeLessThanOrEqual(LOCK_SECONDS * 1000);
    const { tally } = state(t);
    for (const id of ids(3)) for (const p of tally!.racks[id]) expect(!!p.lost).toBe(p.phone === "p3");
    expect(tally!.line).toBe("Cy's phone was never heard from. What popped up there paid nothing.");
  });

  it("asks nobody for anything while hands are busy, and never lets the hub stretch the clock", () => {
    const t = start(4);
    expect(rules.waiting(state(t))).toEqual([]);
    expect(t.table.clock).toMatchObject({ steady: true, total: RUN_SECONDS * 1000 });
  });

  it("counts in again after a pause during the count-in, and goes on where it was after one later", () => {
    const t = start(2);
    to(t, 2);
    t.pause();
    expect(elapsed(t)).toBeCloseTo(0, 1);
    to(t, 12);
    t.pause();
    expect(elapsed(t)).toBeCloseTo(12, 1);
  });

  it("keeps eight phones from talking all at once", () => {
    const times = ids(8).flatMap((_, i) => reportTimes(i)).sort((a, b) => a - b);
    for (const second of times) expect(times.filter((x) => x >= second && x < second + 1).length).toBeLessThanOrEqual(8);
    expect(times.filter((x) => x < RUN_SECONDS)).toHaveLength(16);
    for (const x of times.slice(0, -8)) expect(times.filter((y) => y < RUN_SECONDS && y >= x && y < x + 1).length).toBeLessThanOrEqual(2);
    expect(times.at(-1)! - RUN_SECONDS).toBeLessThan(1);
  });
});

describe("people come and go", () => {
  it("takes nothing away from somebody who sits out a round, and has them back for the next", () => {
    const t = start(3);
    finish(t);
    const had = state(t).scores.p2;
    expect(had).toBeGreaterThan(0);
    ready(t, "p1", "p3");
    t.pass();
    expect(state(t).row).toEqual(["p1", "p3"]);
    expect(t.move("p2", { type: "ready" }, { quiet: true })).toMatchObject({ ok: false, message: "This round is already on. You're in the next one." });
    finish(t);
    expect(state(t).scores.p2).toBe(had);
    expect(state(t).tally!.lines.p2).toBeUndefined();
    ready(t, ...ids(3));
    expect(state(t).row).toEqual(ids(3));
  });

  it("lets the runaways of somebody who leaves disappear, and doesn't wait for their phone", () => {
    const t = start(3);
    to(t, 10);
    t.leave("p2");
    expect(seen(t, "p1").mine!.here.some((r) => r.owner === "p2")).toBe(false);
    expect(seen(t, "p1").mine!.dashes.some((r) => r.owner === "p2")).toBe(false);
    t.move("p1", pokes([], true));
    t.move("p3", pokes([], true));
    expect(state(t).round).toBe(2);
    ready(t, "p1", "p3");
    expect(state(t).phase).toBe("run");
  });

  it("ends when only one person is left, and they keep what they have", () => {
    const t = start(2);
    finish(t, 2.1);
    ready(t, "p1", "p2");
    const [r] = seen(t, "p1").mine!.here;
    to(t, r.open + 2);
    t.move("p1", pokes([[r.n, r.open + 0.5]]));
    const before = state(t).scores[r.owner];
    t.leave("p2");
    expect(t.over).toBe(true);
    expect(state(t).scores[r.owner]).toBe(before + 2);
  });

  it("goes on with the next round if the two who were playing it are down to one", () => {
    const t = table(3);
    ready(t, "p1", "p2");
    t.pass();
    expect(state(t).row).toEqual(["p1", "p2"]);
    t.leave("p1");
    expect(state(t)).toMatchObject({ phase: "ready", round: 2 });
    ready(t, "p2", "p3");
    expect(state(t).row).toEqual(["p2", "p3"]);
  });
});

describe("what a phone knows", () => {
  it("is when things leave on this phone, and on no other", () => {
    const t = start(4);
    for (const id of ids(4)) {
      const text = JSON.stringify(t.view(id));
      const own = state(t).all.filter((r) => r.phone === id);
      expect(text.match(/"leaves"/g)).toHaveLength(own.length);
      expect(seen(t, id).mine!.here.map((r) => r.n)).toEqual(own.map((r) => r.n));
    }
    expect(JSON.stringify(t.view(null))).not.toMatch(/leaves|born|spot/);
  });

  it("doesn't include what has been poked elsewhere, until the round is over", () => {
    const [a, b] = [start(3), start(3)];
    for (const t of [a, b]) to(t, 30);
    a.move("p1", pokes(all(a, "p1", 0.1)));
    b.move("p1", pokes([]));
    for (const who of [null, "p2", "p3"]) expect(a.view(who)).toEqual(b.view(who));
  });

  it("shows who is in front, but not when everybody is", () => {
    expect(leaders({ a: 3, b: 9, c: 9 }, ["a", "b", "c"])).toEqual(["b", "c"]);
    expect(leaders({ a: 9, b: 9 }, ["a", "b"])).toEqual([]);
    expect(leaders({ a: 0, b: 0 }, ["a", "b"])).toEqual([]);
  });
});

describe("the show after a round", () => {
  it("lands the slices one beat at a time, holds its breath, and lands the last ones last", () => {
    for (let round = 1; round <= ROUNDS; round++) {
      const s = showTimes(round);
      expect(s.slices).toHaveLength(EACH[round - 1] - LAST_EACH);
      const order = [...s.slices, s.hush, ...s.last, s.total, s.line, s.button];
      expect(order).toEqual([...order].sort((a, b) => a - b));
    }
    // Nobody waits long for the button, and the end isn't dragged out.
    expect(showTimes(2).button).toBeLessThan(5.5);
    expect(showTimes(ROUNDS).end).toBeLessThan(14);
  });
});

/** A round in which everything goes wrong or right at random. */
function anyTally(n: number, round: number, rng: Rng, how: number): Tally {
  const row = ids(n);
  const all = plan(row, round, rng);
  const hit: Record<string, number> = {};
  for (const r of all) if (rng() < how) hit[r.n] = r.open + rng() * (r.leaves - r.open) * (rng() < 0.4 ? 0.2 : 0.99);
  const heard = row.filter(() => rng() < 0.95);
  return tallyUp({ all, row, round, pokes: Object.fromEntries(Object.entries(hit).filter(([k]) => heard.includes(all[+k].phone))), heard, scores: Object.fromEntries(row.map((id) => [id, round === 1 ? 0 : 50 + Math.floor(rng() * 12)])) });
}

describe("what the phones say", () => {
  const NAMES: Record<string, string> = { p1: "Ana", p2: "Christopher", p3: "Grandma Jo", p4: "Aunt Theresa", p5: "Eli", p6: "Fay", p7: "Gus", p8: "Hal" };
  const name = (id: string) => NAMES[id];
  const who = (text: string) => Object.keys(NAMES).find((id) => NAMES[id] === text)!;
  const WORDS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen"];
  const number = (text: string) => WORDS.indexOf(text.toLowerCase());
  const many: Tally[] = [];
  const rng = seededRng(11);
  for (let i = 0; i < 900; i++) many.push(anyTally(2 + (i % 7), 1 + (i % 3), rng, [0, 0.3, 0.8, 1][Math.floor(i / 7) % 4]));
  // Each kind of sentence, by asking again and again with the last answer crossed out.
  const every = (ask: (said: string[]) => { kind: string; text: string }) => {
    const out: { kind: string; text: string }[] = [];
    for (let i = 0; i < 20; i++) {
      const line = ask(out.map((l) => l.kind));
      out.push(line);
      if (line.kind === "plain") break;
    }
    return out;
  };
  const yours = many.flatMap((t) => t.row.flatMap((id) => every((said) => yourLine(t, id, name, said)).map((l) => ({ ...l, t, id }))));
  const theirs = many.flatMap((t) => every((said) => roundLine(t, name, t.round === ROUNDS, said)).map((l) => ({ ...l, t })));

  it("is short enough for three lines on a phone, whatever the names", () => {
    for (const { text } of [...yours, ...theirs]) expect(ems(text), text).toBeLessThanOrEqual(56);
  });

  it("uses every sentence there is", () => {
    expect([...new Set(yours.map((l) => l.kind))].sort()).toEqual(["all", "best", "last-gone", "last-good", "least", "lost", "many", "none", "nose", "plain", "rough", "slipped"]);
    expect([...new Set(theirs.map((l) => l.kind))].sort()).toEqual(["close", "early", "lost", "no-top", "none", "one-top", "plain", "rough", "slippery", "tie", "turned"]);
  });

  it("is true of everybody's own rack", () => {
    for (const { kind, text, t, id } of yours) {
      const times = timesOf(t.round);
      const mine = t.racks[id];
      const what = `${kind}: ${text}`;
      const gone = mine.filter((p) => !p.paid).length;
      const low = 2 * times;
      if (kind === "none") expect(gone, what).toBe(mine.length);
      if (kind === "all") expect(gone, what).toBe(0);
      if (kind === "many") expect(gone, what).toBe(number(text.split(" ")[0]));
      if (kind === "slipped") expect(mine.filter((p) => !p.paid && p.shown === 5 * times && !p.lost).length, what).toBe(number(text.split(" ")[0]));
      if (kind === "nose") expect(mine.filter((p) => p.phone === id && p.paid === low).length, what).toBe(number(text.split(" ")[0]));
      if (kind === "rough") {
        const [, phone, n, paid] = /^On (.+)'s phone, (\w+) of yours went for (\d+)\./.exec(text)!;
        expect(who(phone), what).not.toBe(id);
        expect(+paid, what).toBe(low);
        expect(mine.filter((p) => p.phone === who(phone) && p.paid === low).length, what).toBe(number(n));
      }
      if (kind === "last-gone") expect(mine.filter((p) => p.last && !p.paid), what).toHaveLength(LAST_EACH);
      if (kind === "last-good") expect(text, what).toContain(`paid ${mine.at(-2)!.paid} and ${mine.at(-1)!.paid}.`);
      if (kind === "best") for (const o of t.row) if (o !== id) expect(t.won[o], what).toBeLessThan(t.won[id]);
      if (kind === "least") for (const o of t.row) if (o !== id) expect(t.won[o], what).toBeGreaterThan(t.won[id]);
      if (kind === "lost") expect(mine.some((p) => p.lost && (text.startsWith("Your") ? p.phone === id : text.startsWith(`${name(p.phone)}'s`))), what).toBe(true);
      if (kind === "plain") expect(text.toLowerCase(), what).toBe(`${gone === mine.length ? "none" : WORDS[mine.length - gone]} of yours got poked, ${WORDS[gone]} got away.`);
      // Phones don't know whose finger it was.
      if (kind !== "lost" && kind !== "rough") for (const other of Object.values(NAMES)) expect(text, what).not.toContain(other);
    }
  });

  it("is true of the whole round", () => {
    for (const { kind, text, t } of theirs) {
      const paid = t.row.flatMap((id) => t.racks[id]);
      const got = paid.filter((p) => p.paid);
      const isTop = (p: { paid: number; times: number }) => p.paid === 5 * p.times;
      const low = 2 * timesOf(t.round);
      const what = `${kind}: ${text}`;
      const best = Math.max(...Object.values(t.after));
      const winners = t.row.filter((id) => t.after[id] === best);
      if (["turned", "tie", "close"].includes(kind)) expect(t.round, what).toBe(ROUNDS);
      if (kind === "none") expect(got, what).toHaveLength(0);
      if (kind === "no-top") expect(got.some(isTop), what).toBe(false);
      if (kind === "one-top") expect(text, what).toContain(`was ${name(t.row.find((id) => t.racks[id].some(isTop))!)}'s.`);
      if (kind === "slippery") expect(text.startsWith(`${paid.length - got.length} of ${paid.length} `), what).toBe(true);
      if (kind === "early") expect(got.filter((p) => p.paid === low).length * 2, what).toBeGreaterThan(got.length);
      if (kind === "tie") expect(winners.length, what).toBeGreaterThan(1);
      if (kind === "close") {
        expect(winners, what).toHaveLength(1);
        const next = Math.max(...t.row.filter((id) => id !== winners[0]).map((id) => t.after[id]));
        expect(number(/down to (\w+)/.exec(text)![1]), what).toBe(best - next);
      }
      if (kind === "turned") {
        const [, loser, winner] = /^(.+) was in front until the last ones\. Then came (.+)\.$/.exec(text)!;
        expect(winners, what).toEqual([who(winner)]);
        const early = (id: string) => t.after[id] - t.racks[id].filter((p) => p.last).reduce((sum, p) => sum + p.paid, 0);
        for (const o of t.row) if (o !== who(loser)) expect(early(o), what).toBeLessThan(early(who(loser)));
      }
      if (kind === "rough") {
        const [, phone, n] = /counter: (.+)'s phone\. (.+) visitors/.exec(text)!;
        const visits = t.row.filter((id) => id !== who(phone)).flatMap((id) => t.racks[id].filter((p) => p.phone === who(phone) && p.paid));
        const cheap = visits.filter((p) => p.paid === low).length;
        expect(n, what).toBe(cheap === visits.length ? `All ${cheap}` : `${cheap} of ${visits.length}`);
      }
    }
  });

  it("tells nobody the same thing in two rounds, unless there is nothing else to say", () => {
    for (let seed = 1; seed <= 20; seed++) {
      const t = table(4, seed);
      const heard: Record<string, string[]> = {};
      while (!t.over) {
        const before = state(t).said.length;
        if (t.answer() === 0) t.pass();
        for (const s of state(t).said.slice(before)) (heard[s.split(":")[0]] ??= []).push(s);
      }
      for (const list of Object.values(heard)) {
        const kinds = list.filter((k) => !k.endsWith(":plain"));
        expect(new Set(kinds).size).toBe(kinds.length);
      }
    }
  });
});

/* ------------------------------------------------------------------ */
/* Hands                                                               */
/* ------------------------------------------------------------------ */

/**
 * People around a bar, with one hand each. They notice things late (0.25 to
 * 0.85 s, sometimes much later), need 0.4 to 0.9 s from one phone to another,
 * and aim within a tenth of a second or so.
 *
 * wait4, wait5: only look after their own and poke at that number.
 * attack: only pokes other people's, as soon as it can.
 * whack: pokes whatever it can get to first.
 * mix: looks after its own, pokes at once when a hand comes near, and spends
 *   the seconds in between on other people's. With two it takes whatever it can
 *   spare a hand for; in a crowd only the ones somebody is waiting for, since
 *   the rest will leave for nothing by themselves.
 */
type Habit = "wait4" | "wait5" | "attack" | "whack" | "mix";
interface Hand {
  phone: number;
  spot: number;
  busy: number;
  think: number;
  on: Runaway | null;
  since: number;
  poke: number;
}

function playRound(habits: readonly Habit[], round: number, rng: Rng): { won: number[]; all: Runaway[]; pokes: Record<string, number>; snatched: number } {
  const row = ids(habits.length);
  const at = (id: string) => row.indexOf(id);
  const all = plan(row, round, rng);
  const hit: Record<string, number> = {};
  let snatched = 0;
  const out = (r: Runaway, t: number) => hit[r.n] === undefined && stateAt(r, t) !== "away";
  const noticed = row.map((id) => all.map((r) => (reachOf(row, id).includes(r.phone) ? r.born + (r.owner === id ? 0.25 : 0.4) + rng() * 0.45 + (rng() < (r.owner === id ? 0.15 : 0.3) ? 0.6 + rng() * 1.6 : 0) : Infinity)));
  const hands: Hand[] = row.map((_, i) => ({ phone: i, spot: 0, busy: 0, think: 0, on: null, since: 0, poke: 0 }));
  const way = (from: number, r: Runaway) => [0.27, 0.55, 0.75][Math.abs(from - at(r.phone))];

  for (let t = COUNT_IN; t < RUN_SECONDS; t += 0.05) {
    for (let k = 0; k < row.length; k++) {
      const i = Math.floor(t * 20) % 2 ? k : row.length - 1 - k;
      const h = hands[i];
      if (t < h.busy) continue;
      if (h.on && out(h.on, t) && t >= h.poke) {
        if (stateAt(h.on, t) === "out") {
          const o = hands[at(h.on.owner)];
          if (o !== h && o.on === h.on && o.busy <= t) snatched++;
          hit[h.on.n] = t;
          h.on = null;
          h.busy = h.think = t + 0.35 + rng() * 0.25;
          continue;
        }
        h.poke = t + 0.12;
      } else if (h.on && !out(h.on, t)) {
        h.on = null;
        h.think = t + 0.25 + rng() * 0.2;
      }
      if (t < h.think) continue;
      h.think = t + 0.15 + rng() * 0.15;

      const known = all.filter((r) => out(r, t) && noticed[i][r.n] <= t);
      const own = known.filter((r) => r.owner === row[i]);
      const wants = known.flatMap((r) => {
        const mine = r.owner === row[i];
        const arrive = t + (h.on === r ? 0 : way(h.phone, r));
        const when = (n: number) => Math.max(arrive, r.open + (n - 2) + 0.12);
        const keep = h.on === r ? 0.8 : 0;
        const habit = habits[i];
        if (habit === "attack") return mine ? [] : [{ r, u: 10 - when(2) + t + keep, at: when(2) }];
        if (habit === "whack") return [{ r, u: 10 - when(2) + t + keep, at: when(2) }];
        if (habit !== "mix") return mine ? [{ r, u: 20 + t - r.open + keep, at: when(habit === "wait4" ? 4 : 5) }] : [];
        if (mine) {
          const threat = hands.some((q, j) => j !== i && q.on === r && t - q.since > 0.3);
          return [{ r, u: 20 + t - r.open + keep, at: when(threat ? 2 : 4) }];
        }
        const o = hands[at(r.owner)];
        const gain = (o.on === r ? 3.6 : o.on ? 1.4 : 2.6) - numberAt(r, when(2)) / r.times;
        // Home again before the next one of mine shows a 4?
        const free = own.every((m) => m.open + (row.length > 2 ? 1.9 : 2.35) - (m.phone === r.phone ? 0.3 : 0.6) > when(2) + 0.15);
        return free && gain > 0.2 && (row.length === 2 || o.on === r) ? [{ r, u: 21 + gain + keep, at: when(2) }] : [];
      });
      const best = wants.sort((a, b) => b.u - a.u)[0];
      if (!best) {
        h.on = null;
        continue;
      }
      if (h.on !== best.r) {
        if (h.phone !== at(best.r.phone) || h.spot !== best.r.spot) h.busy = t + way(h.phone, best.r) - 0.1 + rng() * 0.25;
        Object.assign(h, { on: best.r, since: t, phone: at(best.r.phone), spot: best.r.spot });
      }
      h.poke = Math.max(h.busy + 0.05, best.at + (rng() + rng() + rng() - 1.5) * 0.2);
    }
  }
  const tally = tallyUp({ all, row, round, pokes: hit, heard: row, scores: {} });
  return { won: row.map((id) => tally.won[id]), all, pokes: hit, snatched };
}

/** One game: the three rounds, and what everybody has in the end. */
const playGame = (habits: readonly Habit[], rng: Rng) => {
  const rounds = [1, 2, 3].map((r) => playRound(habits, r, rng));
  return { rounds, scores: habits.map((_, i) => rounds.reduce((sum, r) => sum + r.won[i], 0)) };
};

describe("the balance, with hands like people have", () => {
  it("doesn't pay for any habit that needs no thinking, with two, four or eight", () => {
    for (const n of [2, 4, 8])
      for (const habit of ["wait4", "wait5", "attack", "whack"] as const) {
        const rng = seededRng(n * 100 + habit.length);
        let share = 0;
        const games = n === 8 ? 16 : 32;
        for (let g = 0; g < games; g++) {
          const { scores } = playGame(Array.from({ length: n }, (_, i): Habit => (i === g % n ? habit : "mix")), rng);
          const best = Math.max(...scores);
          if (scores[g % n] === best) share += 1 / scores.filter((s) => s === best).length;
        }
        // Clearly less than one n-th of the games.
        expect(share / games, `${habit} at a table of ${n}`).toBeLessThan(0.7 / n);
      }
  });

  it("lets the average runaway pay between 2 and 3, about one in six get away, and hands meet all the time", () => {
    const crowd: Habit[] = ["mix", "wait5", "mix", "wait4", "whack", "mix", "attack", "mix"];
    for (const n of [2, 4, 8]) {
      const rng = seededRng(n);
      let [paid, away, total, snatched, rounds] = [0, 0, 0, 0, 0];
      for (let g = 0; g < 8; g++) {
        for (const r of playGame(Array.from({ length: n }, (_, i) => crowd[(g + i) % crowd.length]), rng).rounds) {
          rounds++;
          snatched += r.snatched;
          for (const x of r.all) {
            const p = r.pokes[x.n] === undefined ? 0 : numberAt(x, r.pokes[x.n]) / x.times;
            paid += p;
            total++;
            if (!p) away++;
          }
        }
      }
      expect(paid / total, `${n} people`).toBeGreaterThan(2);
      expect(paid / total, `${n} people`).toBeLessThan(3);
      expect(away / total, `${n} people`).toBeGreaterThan(0.09);
      expect(away / total, `${n} people`).toBeLessThan(0.25);
      // Poked from under the owner's hand, at the whole table in one round.
      expect(snatched / rounds, `${n} people`).toBeGreaterThan(1.5);
    }
  });
});

it("is hot for as long as an attack has to wait", () => {
  // Without this second, poking at birth beat everything (see the brief).
  expect(HOT_SECONDS).toBeGreaterThanOrEqual(1);
});
