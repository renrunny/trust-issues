import { describe, expect, it } from "vitest";
import { MEMBERS } from "@/components/cast/members";
import { seededRng, type Rng } from "@/game/rng";
import {
  AT_ONCE,
  COUNT_IN,
  CROUCH_SECONDS,
  CROWD,
  dashesOn,
  dealStays,
  eachOf,
  FIRST_BREATH,
  HEARD_ALL,
  HOLD_SECONDS,
  LAST_AT,
  lastLeave,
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
  WARM_UP_SECONDS,
  warmUp,
  WAVES,
  type Runaway,
  type Tally,
} from "@/games/toast/engine";
import meta from "@/games/toast/meta";
import rules, { LOCK_SECONDS, WAITS, type Move, type State, type View } from "@/games/toast/rules";
import { dashAt, fitOf, planOf, slotAt, touches, type Size } from "@/games/toast/stage";
import { BEFORE, CUT_LINE, paidTo, roundLine, SAY, yourLine } from "@/games/toast/told";
import { flagOf } from "@/games/toast/world";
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

  it("shows double numbers in the last round", () => {
    expect([timesOf(1), timesOf(2), timesOf(3)]).toEqual([1, 1, 2]);
    expect([11, 12, 13, 14].map((t) => numberAt({ ...r, times: 2 }, t))).toEqual([4, 6, 8, 10]);
    expect(lastNumber({ ...r, times: 2 })).toBe(10);
  });

  it("walks off for nothing", () => {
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
        expect(mine).toHaveLength(eachOf(round));
        for (const r of mine) expect(reachOf(row, id)).toContain(r.phone);
      }
      expect(all.map((r) => r.n)).toEqual(all.map((_, i) => i));
    });
  });

  it("sends most of them to somebody else's phone", () => {
    each((all, row) => {
      const home = all.filter((r) => r.owner === r.phone).length / all.length;
      expect(home).toBeLessThanOrEqual(row.length === 2 ? 0.5 : 0.36);
    });
  });

  it("has one of yours out at a time in round one, then two, and never both on one phone", () => {
    each((all, row, round) => {
      for (const id of row) {
        const mine = all.filter((r) => r.owner === id);
        for (const r of mine) {
          const out = mine.filter((o) => o.born <= r.born && o.leaves > r.born);
          expect(out.length).toBeLessThanOrEqual(AT_ONCE[round - 1]);
          // Not both under one hand.
          expect(new Set(out.map((o) => o.phone)).size).toBe(out.length);
        }
      }
    });
  });

  it("starts the game with a lesson: one each, on somebody else's phone, all alike, and nothing else until they are gone", () => {
    each((all, row, round) => {
      const first = all.filter((r) => r.born === COUNT_IN);
      expect(first.map((r) => r.owner).sort()).toEqual(row.flatMap((id) => Array(AT_ONCE[round - 1]).fill(id)));
      if (round > 1) return;
      for (const r of first) expect(r.phone).not.toBe(r.owner);
      // One on every phone: a stranger in front of everybody.
      expect(first.map((r) => r.phone).sort()).toEqual(row);
      expect(new Set(first.map((r) => r.leaves)).size).toBe(1);
      expect(lastNumber(first[0])).toBe(5);
      expect(Math.min(...all.filter((r) => r.born !== COUNT_IN).map((r) => r.born))).toBeGreaterThanOrEqual(first[0].leaves + FIRST_BREATH - 0.01);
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

  it("deals everybody the same luck: about one in five leaves before the 4, three in five before the 5", () => {
    for (let seed = 1; seed <= 50; seed++) {
      const stays = dealStays(12, seededRng(seed));
      expect(stays.filter((s) => s < 2.01).length).toBeGreaterThanOrEqual(2);
      expect(stays.filter((s) => s < 2.01).length).toBeLessThanOrEqual(3);
      expect(stays.filter((s) => s < 3.01).length).toBeGreaterThanOrEqual(7);
      expect(stays.filter((s) => s < 3.01).length).toBeLessThanOrEqual(8);
    }
  });

  it("goes quiet, then sends the last ones up in the same instant, and they all leave together", () => {
    each((all, row, round) => {
      const [last, before] = [all.filter((r) => r.last), all.filter((r) => !r.last)];
      expect(Math.max(...before.map((r) => r.leaves))).toBeLessThanOrEqual(COUNT_IN + LAST_AT - QUIET_SECONDS + 0.01);
      for (const key of ["born", "open", "leaves"] as const) expect(new Set(last.map((r) => r[key])).size).toBe(1);
      expect(last[0].leaves + HOLD_SECONDS).toBeLessThan(RUN_SECONDS);
      for (const id of row) expect(last.filter((r) => r.owner === id)).toHaveLength(AT_ONCE[round - 1]);
    });
  });

  it("has a practice runaway for a phone that is waiting: one's own, in full, one after the other", () => {
    for (let k = 0; k < 8; k++) {
      const [a, b] = [warmUp("p1", k), warmUp("p1", k + 1)];
      expect([a.owner, a.phone]).toEqual(["p1", "p1"]);
      expect(lastNumber(a)).toBe(5);
      expect(b.born).toBeCloseTo(a.born + WARM_UP_SECONDS);
      expect(b.born).toBeGreaterThan(a.leaves);
      expect(a.n).toBeLessThan(0);
      // The words hang over the top toaster.
      expect(a.spot).toBeGreaterThanOrEqual(2);
      expect(a.spot).toBeLessThan(SPOTS);
      expect(b.spot).not.toBe(a.spot);
    }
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

  it("never tells its owner that the one before it is about to leave", () => {
    for (let n = 2; n <= 8; n++)
      for (let round = 1; round <= ROUNDS; round++)
        for (let seed = 1; seed <= 20; seed++) {
          const all = plan(ids(n), round, seededRng(seed));
          for (const id of ids(n)) {
            const mine = all.filter((r) => r.owner === id);
            for (const d of dashesOn(mine, ids(n), id).filter((x) => x.from === "home")) {
              const { born } = mine.find((r) => r.n === d.n)!;
              const before = mine.filter((r) => r.born < born).map((r) => r.leaves);
              if (before.length) expect(d.start - CROUCH_SECONDS).toBeGreaterThanOrEqual(Math.max(...before) + 0.18);
            }
          }
        }
  });

  it("is on the clock from the count-in on", () => {
    for (const p of ids(8)) for (const d of dashesOn(plan(ids(8), 3, seededRng(1)), ids(8), p)) expect(d.start).toBeGreaterThan(0);
  });
});

describe("a jump", () => {
  it("goes up between the two columns, past the numbers of the others", () => {
    for (const h of [616, 525, 505]) {
      const place = planOf(h);
      for (const from of ["home", "left", "right"] as const)
        for (let spot = 0; spot < SPOTS; spot++)
          for (let k = 0; k <= 1; k += 0.01) {
            const p = dashAt(place, { from, to: "slot", spot, side: 1 }, k);
            // The middle of the body, and half of what trails behind it.
            const y = p.y - 46;
            for (let other = 0; other < SPOTS; other++) {
              const slot = slotAt(place, other);
              if (other === spot || y < slot.y - place.tall - place.flag || y > slot.y - place.tall) continue;
              // The widest flag is 96.
              expect(Math.abs(p.x - slot.x)).toBeGreaterThan(48 + 22);
            }
          }
    }
  });
});

describe("a runner", () => {
  it("is behind the lowest toaster, except for the hop over it: nobody runs over somebody who sits there", () => {
    for (const h of [616, 525, 505]) {
      const place = planOf(h);
      for (const to of ["left", "right", "slot"] as const)
        for (const side of [-1, 0, 1] as const)
          for (let k = 0; k <= 1; k += 0.01) {
            const p = dashAt(place, { from: "home", to, spot: to === "slot" ? 5 : null, side }, k);
            // In front only as long as the feet are below its edge.
            if (p.front) expect(p.y).toBeGreaterThan(place.rows[2]);
          }
      for (let k = 0; k <= 1; k += 0.01) expect(dashAt(place, { from: "left", to: "right", spot: null, side: 0 }, k).front).toBe(false);
    }
  });
});

describe("a finger", () => {
  it("counts on the number as well as on the face, for everybody in the cast, and for nobody one toaster up", () => {
    for (const h of [616, 505]) {
      const place = planOf(h);
      const digit = flagOf("Christopher", place.flag).y;
      for (let who = 0; who < MEMBERS.length; who++)
        for (const size of [1, 2, 3, 4] as Size[]) {
          const fit = fitOf(who, size, place.tall);
          for (let spot = 0; spot < SPOTS; spot++) {
            const slot = slotAt(place, spot);
            const [x, y] = [slot.x + fit.crown.x, slot.y + fit.crown.y + 7 + digit];
            const face = [slot.x + fit.face.x, slot.y + fit.face.y] as const;
            for (let other = 0; other < SPOTS; other++) {
              expect(touches(place, other, x, y, 1), `${who} at ${size}, digit`).toBe(other === spot);
              expect(touches(place, other, ...face, 1), `${who} at ${size}, face`).toBe(other === spot);
            }
          }
        }
    }
  });

  it("reaches farther towards the edge of the phone, and with a palm", () => {
    const place = planOf(616);
    const { x, y } = slotAt(place, 2);
    expect(touches(place, 2, 2, y - 60, 1)).toBe(true);
    expect(touches(place, 2, x + 90, y - 60, 12)).toBe(false);
    expect(touches(place, 2, x + 90, y - 60, 40)).toBe(true);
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

  it("waits about four minutes for a second phone, and then gives up without saying who was missing", () => {
    for (const who of [[], ["p2"]]) {
      const t = table(2);
      ready(t, ...who);
      const from = t.now;
      let n = 0;
      for (; !t.over; n++) t.pass();
      expect(n).toBe(WAITS + 1);
      expect((t.now - from) / 60_000).toBeGreaterThan(4);
      expect(t.table.results).toMatchObject({ together: "lost", headline: "It takes two. The toast went cold." });
    }
    const t = table(2);
    ready(t, "p2");
    t.pass();
    expect(seen(t, "p2")).toMatchObject({ phase: "ready", lonely: true, ready: ["p2"] });
    // Back from the restroom: it starts at once.
    ready(t, "p1");
    expect(state(t).phase).toBe("run");
  });

  it("asks those who have missed two rounds after all, once nobody else is left to ask", () => {
    const t = table(4);
    for (let round = 1; round <= 2; round++) {
      ready(t, "p1", "p2");
      if (state(t).phase === "ready") t.pass();
      finish(t);
    }
    t.leave("p1");
    t.leave("p2");
    // Otherwise the hub would take the picture for one to be read, and put its own button over ours.
    expect(rules.waiting(state(t))).toEqual(["p3", "p4"]);
    ready(t, "p3", "p4");
    expect(state(t).phase).toBe("run");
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
    const worth = eachOf(3) * 4;
    expect(tally!.won.p1).toBe(worth);
    expect(tally!.racks.p1.map((p) => p.paid)).toEqual(Array(eachOf(3)).fill(4));
    // The top of the screen keeps quiet until the racks are full.
    expect(scores).toEqual(before);
    expect(rules.scores!(state(t))).toEqual(before);
    t.pass();
    expect(t.table.results!.places[0].score).toBe(before.p1 + worth);
  });

  it("doesn't say the new score at the top of the screen before the racks have said it", () => {
    const t = start(2);
    expect(rules.scores!(state(t))).toEqual({ p1: 0, p2: 0 });
    finish(t);
    expect(state(t).scores.p1).toBeGreaterThan(0);
    expect(rules.scores!(state(t))).toEqual({});
    ready(t, "p1", "p2");
    expect(rules.scores!(state(t))).toEqual(state(t).scores);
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
    expect(tally!.line).toBe("Cy's phone went quiet. What was on it after that paid nothing.");
  });

  it("doesn't say that something got away on a phone that died halfway: nobody knows", () => {
    const t = start(3);
    const mine = seen(t, "p3").mine!.here;
    to(t, 20);
    t.move("p3", pokes([]));
    to(t, RUN_SECONDS - 0.2);
    t.move("p1", pokes([], true));
    t.move("p2", pokes([], true));
    t.pass();
    t.pass();
    const { tally } = state(t);
    const lost = ids(3).flatMap((id) => tally!.racks[id].filter((p) => p.lost));
    // What had left well before the phone was last heard from did get away. The rest is anybody's guess.
    expect(mine.filter((r) => r.leaves < 18).length).toBeGreaterThan(0);
    expect(lost).toHaveLength(mine.filter((r) => r.leaves > 18.3).length);
    for (const p of lost) expect(p.phone).toBe("p3");
    expect(tally!.line).toBe("Cy's phone went quiet. What was on it after that paid nothing.");
  });

  it("counts what got poked when somebody presses Skip, and doesn't pretend that the rest got away", () => {
    const t = start(3);
    to(t, 12);
    const list = seen(t, "p1").mine!.here.filter((r) => r.open < 11 && r.leaves > r.open + 0.5).map((r): [number, number] => [r.n, r.open + 0.3]);
    expect(list.length).toBeGreaterThan(0);
    t.skip();
    expect(state(t).phase).toBe("lock");
    // Every phone sends what it has as soon as it sees that.
    t.now += 600;
    t.move("p1", pokes(list, true));
    t.move("p2", pokes([], true));
    t.move("p3", pokes([], true));
    const { tally, phase, round } = state(t);
    expect([phase, round]).toEqual(["ready", 2]);
    expect(tally).toMatchObject({ cut: true, line: CUT_LINE, lines: {} });
    expect(Object.values(tally!.won).reduce((a, b) => a + b, 0)).toBe(list.length * 2);
    const settled = ids(3).flatMap((id) => tally!.racks[id]);
    expect(settled.length).toBeLessThan(3 * eachOf(1));
    // And with Skip on every step it is over in no time, with every sentence still true.
    for (let i = 0; i < 40 && !t.over; i++) t.skip();
    expect(t.over).toBe(true);
  });

  it("leaves the last picture up for a moment before anybody sends the last report", () => {
    for (let round = 1; round <= ROUNDS; round++) {
      const all = plan(ids(8), round, seededRng(round));
      const gone = Math.max(...all.map((r) => r.leaves));
      for (let i = 0; i < 8; i++) {
        const [, , last] = reportTimes(all, i);
        expect(last).toBeGreaterThanOrEqual(gone + HOLD_SECONDS - 0.01);
        expect(last).toBeLessThan(RUN_SECONDS);
        // The light comes on everywhere in the same frame, on a phone with none of the last ones too.
        expect(lastLeave(reportTimes(all, i), i)).toBeCloseTo(all.find((r) => r.last)!.leaves, 5);
      }
    }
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
    const all = plan(ids(8), 3, seededRng(2));
    const times = ids(8).map((_, i) => reportTimes(all, i));
    const early = times.flatMap((x) => x.slice(0, 2)).sort((a, b) => a - b);
    for (const x of early) expect(early.filter((y) => y >= x && y < x + 1).length).toBeLessThanOrEqual(2);
    const last = times.map((x) => x[2]).sort((a, b) => a - b);
    for (let i = 1; i < last.length; i++) expect(last[i] - last[i - 1]).toBeGreaterThan(0.08);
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
    // Theirs neither got away nor got poked. They went home.
    expect(state(t).tally!.racks.p2.length).toBeLessThan(eachOf(1));
    expect(state(t).tally).toMatchObject({ cut: true });
    ready(t, "p1", "p3");
    expect(state(t).phase).toBe("run");
  });

  it("says nothing about the runaways of somebody who left", () => {
    const t = start(3);
    to(t, 10);
    t.leave("p2");
    const lists = ["p1", "p3"].map((id) => [id, all(t, id, 0.1)] as const);
    to(t, RUN_SECONDS - 0.2);
    for (const [id, list] of lists) t.move(id, pokes(list, true));
    const tally = state(t).tally!;
    expect(tally.cut).toBe(false);
    expect(tally.racks.p1).toHaveLength(eachOf(1));
    expect(tally.racks.p2.filter((p) => !p.paid)).toHaveLength(0);
    expect(tally.lines.p2).toBeUndefined();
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
      expect(s.slices).toHaveLength(AT_ONCE[round - 1] * WAVES);
      expect(s.last).toHaveLength(AT_ONCE[round - 1]);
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
  const heard = Object.fromEntries(row.map((id) => [id, rng() < 0.95 ? HEARD_ALL : rng() < 0.5 ? 0 : 20]));
  return tallyUp({ all, row, round, pokes: Object.fromEntries(Object.entries(hit).filter(([k, at]) => at <= heard[all[+k].phone])), heard, end: RUN_SECONDS, scores: Object.fromEntries(row.map((id) => [id, round === 1 ? 0 : 50 + Math.floor(rng() * 12)])) });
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
      if (out.some((l) => l.kind === line.kind)) break;
      out.push(line);
      if (line.kind === "plain") break;
    }
    return out;
  };
  const yours = many.flatMap((t) => t.row.flatMap((id) => every((said) => yourLine(t, id, name, said)).map((l) => ({ ...l, t, id }))));
  const theirs = many.flatMap((t) => every((said) => roundLine(t, name, t.round === ROUNDS, said)).map((l) => ({ ...l, t })));

  const fixed = [...BEFORE.flat(), ...Object.values(SAY), CUT_LINE];

  it("is short enough for three lines on a phone, whatever the names", () => {
    for (const { text } of [...yours, ...theirs]) expect(ems(text), text).toBeLessThanOrEqual(56);
    for (const text of fixed) expect(ems(text), text).toBeLessThanOrEqual(40);
  });

  it("is dry", () => {
    for (const text of [...fixed, ...meta.howto, meta.tagline, ...yours.map((l) => l.text), ...theirs.map((l) => l.text)]) expect(text).not.toMatch(/[!\u2013\u2014]|\p{Extended_Pictographic}/u);
    expect(BEFORE).toHaveLength(ROUNDS);
  });

  it("names whoever is paid, because everybody around the phone reads it", () => {
    expect([paidTo(4, "Bo"), paidTo(0, "Bo")]).toEqual(["4 for Bo", "0 for Bo"]);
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
      if (kind === "last-gone") expect(mine.filter((p) => p.last && !p.paid), what).toHaveLength(2);
      if (kind === "last-good") expect(text, what).toContain(`paid ${mine.at(-2)!.paid} and ${mine.at(-1)!.paid}.`);
      if (kind === "best") for (const o of t.row) if (o !== id) expect(t.won[o], what).toBeLessThan(t.won[id]);
      if (kind === "least") for (const o of t.row) if (o !== id) expect(t.won[o], what).toBeGreaterThan(t.won[id]);
      if (kind === "lost") {
        const quiet = [...new Set(mine.filter((p) => p.lost).map((p) => p.phone))];
        const whose = quiet.length > 1 ? `${WORDS[quiet.length]} phones` : quiet[0] === id ? "your phone" : `${name(quiet[0]).toLowerCase()}'s phone`;
        const n = mine.filter((p) => p.lost).length;
        expect(text.toLowerCase(), what).toBe(`${whose} went quiet, and ${n === 1 ? "one of yours" : `${WORDS[n]} of yours`} went with ${quiet.length > 1 ? "them" : "it"}.`);
      } else expect(mine.some((p) => p.lost), what).toBe(false);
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
        const [, phone, n] = /spot: (.+)'s phone\. (.+) visitors/.exec(text)!;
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
 */
interface Habit {
  /** The number they wait for. With two of theirs up, some take the first one a number earlier. */
  target: number;
  sweeps?: false;
  /** Other people's: never, only if its owner isn't busy with another one, or whatever is there. */
  others: "never" | "sense" | "always";
  /** They don't look after their own. */
  careless?: true;
  /** They poke whatever they can get to first. */
  whack?: true;
  /** They take the 2 as soon as somebody else's hand comes near. */
  panics?: true;
  slow?: number;
}
const SENSE: Habit = { target: 4, others: "sense" };
/** People as they are: some sensible, some who only watch, some who can't help themselves. */
const TABLE: Habit[] = [SENSE, { target: 3, others: "always", slow: 0.3, panics: true }, { target: 4, others: "never", sweeps: false }, { target: 4, others: "sense", sweeps: false }, { target: 5, others: "never", sweeps: false }, { target: 2, others: "always", whack: true }, { target: 4, others: "sense", slow: 0.4, panics: true }];

interface Hand {
  phone: number;
  at: number;
  busy: number;
  think: number;
  on: Runaway | null;
  since: number;
  poke: number;
}

interface Played {
  all: Runaway[];
  pokes: Record<string, number>;
  /** Whose hand it was. */
  by: Record<string, number>;
  /** Where its owner's hand was when it showed its first number. */
  owner: Record<string, "near" | "busy">;
  /** Poked from under the owner's hand. */
  snatched: number;
  won: number[];
}

function playRound(habits: readonly Habit[], round: number, rng: Rng): Played {
  const row = ids(habits.length);
  const at = (id: string) => row.indexOf(id);
  const all = plan(row, round, rng);
  const [pokes, by, owner]: [Record<string, number>, Record<string, number>, Played["owner"]] = [{}, {}, {}];
  let snatched = 0;
  const out = (r: Runaway, t: number) => pokes[r.n] === undefined && stateAt(r, t) !== "away";
  const noticed = row.map((id, i) =>
    all.map((r) => (reachOf(row, id).includes(r.phone) ? r.born + (habits[i].slow ?? 0) + (r.owner === id ? 0.25 : 0.4) + rng() * 0.45 + (rng() < (r.owner === id ? 0.15 : 0.3) ? 0.6 + rng() * 1.6 : 0) : Infinity)),
  );
  const hands: Hand[] = row.map((_, i) => ({ phone: i, at: -1, busy: 0, think: 0, on: null, since: 0, poke: 0 }));
  const way = (from: number, r: Runaway) => [0.27, 0.55, 0.75][Math.abs(from - at(r.phone))];

  for (let t = COUNT_IN; t < RUN_SECONDS - HOLD_SECONDS; t += 0.05) {
    for (const r of all)
      if (!owner[r.n] && t >= r.open + 0.1 && t < r.leaves) {
        const on = hands[at(r.owner)].on;
        owner[r.n] = on && on !== r ? "busy" : "near";
      }
    for (let k = 0; k < row.length; k++) {
      const i = Math.floor(t * 20) % 2 ? k : row.length - 1 - k;
      const [h, me] = [hands[i], habits[i]];
      if (t < h.busy) continue;
      if (h.on && out(h.on, t) && t >= h.poke) {
        if (stateAt(h.on, t) === "out") {
          const o = hands[at(h.on.owner)];
          if (o !== h && o.on === h.on && o.busy <= t) snatched++;
          [pokes[h.on.n], by[h.on.n], h.on] = [t, i, null];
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
      const own = me.careless ? [] : known.filter((r) => r.owner === row[i]);
      const wants = known.flatMap((r) => {
        const when = (n: number) => Math.max(t + (h.on === r ? 0 : way(h.phone, r)), r.open + (n - 2) + 0.12);
        const keep = h.on === r ? 0.8 : 0;
        if (me.whack) return [{ r, u: 10 - when(2) + t + keep, at: when(2) }];
        if (r.owner === row[i]) {
          if (me.careless) return [];
          const threat = me.panics && hands.some((q, j) => j !== i && q.on === r && t - q.since > 0.3);
          return [{ r, u: 20 + t - r.open + keep, at: when(threat ? 2 : me.target - (me.sweeps !== false && own.length > 1 ? 1 : 0)) }];
        }
        if (me.others === "never" || when(2) - r.open > 2) return [];
        // First things first: nothing of mine is about to show a number.
        if (own.some((m) => m.open < when(2) + 0.35 + way(at(r.phone), m))) return [];
        const o = hands[at(r.owner)];
        if (me.others === "sense" && o.on && o.on !== r) return [];
        return [{ r, u: 20 + (o.on === r ? 2 : 0) + keep, at: when(2) }];
      });
      const best = wants.sort((a, b) => b.u - a.u)[0];
      if (!best) {
        h.on = null;
        continue;
      }
      if (h.on !== best.r) {
        if (h.at !== best.r.n) h.busy = t + way(h.phone, best.r) - 0.1 + rng() * 0.25;
        Object.assign(h, { on: best.r, since: t, phone: at(best.r.phone), at: best.r.n });
      }
      h.poke = Math.max(h.busy + 0.05, best.at + (rng() + rng() + rng() - 1.5) * 0.2);
    }
  }
  const { won } = tallyUp({ all, row, round, pokes, heard: Object.fromEntries(row.map((id) => [id, HEARD_ALL])), end: RUN_SECONDS, scores: {} });
  return { all, pokes, by, owner, snatched, won: row.map((id) => won[id]) };
}

const playGame = (habits: readonly Habit[], rng: Rng) => [1, 2, 3].map((r) => playRound(habits, r, rng));

describe("the balance, with hands like people have", () => {
  it("doesn't pay for any habit that needs no thinking, with two, four or eight", () => {
    const cheap: Record<string, Habit> = {
      "only guards": { target: 4, others: "never" },
      "waits for the 5": { target: 5, others: "never", sweeps: false },
      "only attacks": { target: 2, others: "always", careless: true },
      whacks: { target: 2, others: "always", whack: true },
    };
    for (const n of [2, 4, 8])
      for (const [what, habit] of Object.entries(cheap)) {
        const rng = seededRng(n * 100 + what.length);
        let share = 0;
        const games = what !== "only guards" ? 40 : n === 4 ? 400 : 120;
        for (let g = 0; g < games; g++) {
          const rounds = playGame(Array.from({ length: n }, (_, i) => (i === g % n ? habit : SENSE)), rng);
          const scores = Array.from({ length: n }, (_, i) => rounds.reduce((sum, r) => sum + r.won[i], 0));
          const best = Math.max(...scores);
          if (scores[g % n] === best) share += 1 / scores.filter((s) => s === best).length;
        }
        // Clearly less than one n-th of the games. Only guarding comes closest. Over a thousand games it wins 0.8 of its
        // share with two, and 0.9 with four and with eight, where what you take from one neighbor does little about the
        // other six. It must not become the thing to do.
        const most = what !== "only guards" ? 0.5 : n === 8 ? 1.6 : 1.15;
        expect(share / games, `${what} at a table of ${n}`).toBeLessThan(most / n);
      }
  }, 60_000);

  it("lets the average runaway pay between 2 and 3, about one in six get away, and hands meet all the time", () => {
    for (const n of [2, 4, 8])
      for (const crowd of [[SENSE], TABLE]) {
        const rng = seededRng(n);
        let [paid, away, total, snatched, rounds] = [0, 0, 0, 0, 0];
        for (let g = 0; g < 21; g++) {
          for (const r of playGame(Array.from({ length: n }, (_, i) => crowd[(g + i * 3) % crowd.length]), rng)) {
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
        // A few more at a table where not everybody pays attention.
        expect(away / total, `${n} people`).toBeGreaterThan(0.1);
        expect(away / total, `${n} people`).toBeLessThan(crowd === TABLE ? 0.25 : 0.2);
        // Poked from under the owner's hand, at the whole table in one round.
        expect(snatched / rounds, `${n} people`).toBeGreaterThan(n * 0.3);
      }
  }, 60_000);

  it("makes leaving a rival alone a real choice: in round one poke it, later look where its owner's hand is", () => {
    const worth = { first: [0, 0], near: [0, 0], busy: [0, 0] };
    const rng = seededRng(3);
    for (let g = 0; g < 100; g++)
      for (const [k, r] of playGame(Array.from({ length: 4 }, (_, i) => TABLE[(g + i * 3) % TABLE.length]), rng).entries())
        for (const x of r.all) {
          // Those that nobody but the owner ever touched. A poke at once would have paid the owner 2.
          if (x.last || !r.owner[x.n] || (r.by[x.n] !== undefined && x.owner !== `p${r.by[x.n] + 1}`)) continue;
          const sum = worth[k ? r.owner[x.n] : "first"];
          sum[0] += r.pokes[x.n] === undefined ? 0 : numberAt(x, r.pokes[x.n]) / x.times;
          sum[1]++;
        }
    const mean = ([sum, n]: number[]) => sum / n;
    expect(mean(worth.first)).toBeGreaterThan(2.5);
    expect(mean(worth.near)).toBeGreaterThan(mean(worth.busy) + 0.1);
    expect(mean(worth.busy)).toBeGreaterThan(1.7);
    // With stays up to 4.8 seconds this was 3.0, more than for the ones they looked after, and leaving anything alone was a mistake.
    expect(mean(worth.busy)).toBeLessThan(2.4);
  }, 60_000);
});
