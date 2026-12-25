import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { pickOne, randInt, seededRng, type Rng } from "@/game/rng";
import { AMOUNTS, DISHES, NUMBERS, SIGNATURE, TOO_FEW, TOO_MANY, TWINS, type DishId, type Lips } from "@/games/eleven-pears/content";
import { drawMenus, newDeck } from "@/games/eleven-pears/deck";
import {
  BEAT,
  callTimes,
  courseTimes,
  dealRing,
  fansOf,
  guestOf,
  HALF,
  hasSecond,
  LID,
  matchOf,
  menuGroups,
  menusFor,
  needsHalves,
  opensCourse,
  ORDERS,
  PERFECT,
  pickSeconds,
  planOf,
  PLANS,
  plateOf,
  settle,
  showTimes,
  splitOf,
  takeTurns,
  waiterOf,
  worth,
  writeTickets,
  wrongness,
  type Beat,
  type Heard,
  type Helping,
  type Mode,
  type Served,
  type Ticket,
} from "@/games/eleven-pears/engine";
import meta from "@/games/eleven-pears/meta";
import { Phone } from "@/games/eleven-pears/Phone";
import rules, { type State, type View } from "@/games/eleven-pears/rules";
import { againLine, beatLine, broughtLine, courseCard, earVerb, EXCUSES, fanJob, INTRO, kitchenNote, LINES, readLine, slateLine, verb } from "@/games/eleven-pears/words";
import type { SeatView, TableView } from "@/hub/contract";
import { extendTable } from "@/hub/table";
import { TestTable } from "../hub/harness";

const four = ["p1", "p2", "p3", "p4"];
/** Plates: 0 seven bears, 1 eleven bears, 2 seven pears, 3 eleven pears. Seven bears are ordered. */
const BEARS: Ticket = { nums: ["7", "11"], dishes: ["bears", "pears"], is: 0 };
const all = (is = 0): Record<string, Ticket> => Object.fromEntries(four.map((id) => [id, { ...BEARS, is }]));
const serve = (plates: Record<string, number>, helping: Helping = 1): Record<string, Served> => Object.fromEntries(Object.entries(plates).map(([id, plate]) => [id, { plate, helping }]));
const score = (plates: Record<string, number>, helping: Helping = 1, times = 1) => settle(four, all(), serve(plates, helping), [], times, seededRng(1));

describe("a plate", () => {
  it("is the dish and the number, or half of it, or a different meal", () => {
    expect([0, 1, 2, 3].map((i) => matchOf(BEARS, i))).toEqual(["both", "dish", "number", "none"]);
    expect(plateOf(BEARS, 3)).toEqual({ number: "11", dish: "pears" });
    expect([0, 1, 2, 3].map((i) => matchOf({ is: 3 }, i))).toEqual(["none", "number", "dish", "both"]);
  });

  it("pays the guest and the waiter alike", () => {
    // p1 orders from p2, p2 from p3, p3 from p4, p4 from p1. Only p2 hears it right.
    const r = score({ p1: 3, p2: 0, p3: 3, p4: 3 });
    expect(r.points).toEqual({ p1: PERFECT[1], p2: PERFECT[1], p3: 0, p4: 0 });
    const half = score({ p1: 3, p2: 1, p3: 3, p4: 3 });
    expect(half.points).toEqual({ p1: HALF, p2: HALF, p3: 0, p4: 0 });
    expect(score({ p1: 0, p2: 0, p3: 0, p4: 0 }).points).toEqual({ p1: 6, p2: 6, p3: 6, p4: 6 });
  });

  it("is worth less on the second helping, double at dessert and triple at the very end", () => {
    expect(score({ p1: 0, p2: 0, p3: 0, p4: 0 }, 2).points.p1).toBe(2 * PERFECT[2]);
    expect(worth("both", 1, 2)).toBe(6);
    expect(worth("both", 2, 2)).toBe(4);
    expect(worth("dish", 2, 1)).toBe(HALF);
    expect(worth("none", 1, 2)).toBe(0);
    expect(PLANS.map((p) => p.times)).toEqual([1, 1, 1, 1, 1, 1, 2, 3]);
  });

  it("never pays a phone that did nothing, not even for a clear voice", () => {
    const r = score({ p1: 0, p2: 0, p3: 0 });
    expect(r.silent).toEqual(["p4"]);
    // p1 understood p4 perfectly and is paid. p4 brought nothing, so nobody pays p4.
    expect(r.points).toEqual({ p1: 6, p2: 6, p3: 3, p4: 0 });
    expect(score({}).points).toEqual({ p1: 0, p2: 0, p3: 0, p4: 0 });
  });

  it("still pays the voice of somebody who asked to hear it again and then ran out of time", () => {
    const r = settle(four, all(), serve({ p1: 0, p2: 0, p3: 0 }), ["p4"], 1, seededRng(1));
    expect(r.silent).toEqual([]);
    expect(r.points).toEqual({ p1: 6, p2: 6, p3: 3, p4: 3 });
    expect(r.plates.find((p) => p.waiter === "p4")).toMatchObject({ served: null, match: "none", points: 0 });
  });

  it("mumbling costs both of them the same, so it helps against nobody", () => {
    for (const plate of [1, 2, 3]) {
      const clear = score({ p1: 0, p2: 0, p3: 0, p4: 0 }).points;
      const mumbled = score({ p1: 0, p2: plate, p3: 0, p4: 0 }).points;
      expect(clear.p1 - mumbled.p1).toBe(clear.p2 - mumbled.p2);
      expect(mumbled.p1).toBeLessThan(clear.p1);
      expect(mumbled.p3).toBe(clear.p3);
    }
  });
});

describe("the lids", () => {
  it("go up together where all is well, then one by one, and the funniest plate comes last", () => {
    const r = score({ p1: 3, p2: 0, p3: 1 });
    expect(r.beats.map((b) => b.kind)).toEqual(["right", "empty", "wrong", "wrong"]);
    expect(r.plates[r.beats.at(-1)!.plates[0]].match).toBe("none");
    expect(score({ p1: 0, p2: 0, p3: 0, p4: 0 }).beats).toEqual([{ kind: "full", plates: expect.any(Array) }]);
    expect(score({}).beats.map((b) => b.kind)).toEqual(["empty"]);
    // Wrong number, wrong dish, a different meal: whoever sat where.
    const all3 = score({ p1: 3, p2: 2, p3: 1, p4: 0 });
    expect(all3.beats.slice(1).map((b) => all3.plates[b.plates[0]].match)).toEqual(["dish", "number", "none"]);
  });

  it("show every plate exactly once, and never take long", () => {
    const rng = seededRng(3);
    let longest = 0;
    for (let i = 0; i < 1500; i++) {
      const n = 2 + (i % 9);
      const ring = Array.from({ length: n }, (_, k) => `p${k + 1}`);
      const tickets = Object.fromEntries(ring.map((id) => [id, { ...BEARS, is: randInt(rng, 4) }]));
      const r = settle(ring, tickets, serve(Object.fromEntries(ring.filter(() => rng() < 0.92).map((id) => [id, randInt(rng, 4)]))), [], 1, rng);
      expect(r.beats.flatMap((b) => b.plates).sort((a, b) => a - b)).toEqual(ring.map((_, k) => k));
      const t = showTimes(r.beats);
      expect([...t.at, t.points, t.end]).toEqual([...t.at, t.points, t.end].sort((a, b) => a - b));
      if (n <= 4) expect(t.end).toBeLessThan(18);
      longest = Math.max(longest, t.end);
      // The lid is up long enough for a slow turn of the head before the next plate comes.
      r.beats.forEach((b, k) => b.kind === "wrong" && expect((t.at[k + 1] ?? t.points) - t.lids[k]).toBeGreaterThan(2));
    }
    expect(longest).toBeLessThan(20.5);
  });

  it("keep the table waiting for the last wrong plate, and only for that one", () => {
    const waits = (...kinds: Beat["kind"][]) => {
      const t = showTimes(kinds.map((kind) => ({ kind })));
      return t.lids.map((x, k) => Math.round((x - t.at[k]) * 100) / 100);
    };
    const [all, one, last] = waits("right", "wrong", "wrong");
    expect(all).toBeLessThan(one);
    expect(one).toBe(LID);
    expect(last).toBeGreaterThan(LID + 0.4);
    expect(waits("right", "small")).toEqual([all, all]);
  });
});

describe("the ring", () => {
  const ids = (n: number) => Array.from({ length: n }, (_, i) => `p${i + 1}`);

  it("is one ring through everybody, and up to eight people all get to hear each other", () => {
    for (let n = 2; n <= 10; n++) {
      for (let seed = 1; seed <= 4; seed++) {
        const rng = seededRng(seed);
        const past: string[][] = [];
        const heard = new Set<string>();
        for (let k = 0; k < ORDERS; k++) {
          const ring = dealRing(ids(n), past, rng);
          expect([...ring].sort()).toEqual(ids(n).sort());
          for (const id of ring) {
            expect(waiterOf(ring, id)).not.toBe(id);
            expect(guestOf(ring, waiterOf(ring, id))).toBe(id);
            heard.add(`${id}>${waiterOf(ring, id)}`);
          }
          past.push(ring);
        }
        // Ten people make 90 pairs, and there are only 80 orders.
        if (n <= 8) expect(heard.size, `${n} people`).toBe(n * (n - 1));
        if (n === 10) expect(heard.size).toBe(80);
      }
    }
  });

  it("gives the same menu to people who can't work anything out from it", () => {
    expect(menuGroups(4)).toEqual([0, 1, 0, 1]);
    for (let n = 2; n <= 10; n++) {
      const g = menuGroups(n);
      expect(menusFor(n, false)).toBe(new Set(g).size);
      g.forEach((x, i) => expect(x, `${n} people`).not.toBe(g[(i + 1) % n]));
      // Whoever shares a menu speaks in the same half, so BEARS and PEARS still cross. Only the odd one out is alone.
      if (n < 4) continue;
      const ring = ids(n);
      const halves = takeTurns(ring, ring, "halves");
      for (const x of new Set(g)) {
        const share = ring.filter((_, i) => g[i] === x);
        expect(share.length, `${n} people`).toBeGreaterThanOrEqual(n % 2 && x === g[n - 1] ? 1 : 2);
        expect(halves.filter((t) => t.some((id) => share.includes(id)))).toHaveLength(1);
      }
    }
    // What I ordered says nothing about what was ordered from me, and nor does the place on the screen.
    const rng = seededRng(8);
    const seen = Array.from({ length: 16 }, () => 0);
    for (let i = 0; i < 8000; i++) {
      const t = writeTickets(four, i % 2 === 0, TWINS.slice(0, 2), NUMBERS.slice(0, 2), rng);
      seen[t.p1.is * 4 + t.p2.is]++;
    }
    for (const n of seen) expect(Math.abs(n - 500)).toBeLessThan(90);
  });
});

describe("who speaks when", () => {
  const ids = (n: number) => Array.from({ length: n }, (_, i) => `p${i + 1}`);

  it("is everybody at once, until dessert", () => {
    expect(PLANS.map((_, i) => splitOf(i + 1, 4, false))).toEqual([...Array(6).fill("together"), "lips", "lips"]);
    expect(takeTurns(four, four, "together")).toEqual([four]);
  });

  it("gives nobody two jobs at the same time at dessert, at any table", () => {
    for (let n = 2; n <= 10; n++) {
      const ring = ids(n);
      const turns = takeTurns(ring, ring, "lips");
      expect(turns.flat().sort()).toEqual(ring.slice().sort());
      expect(turns).toHaveLength(n % 2 ? 3 : 2);
      for (const t of turns) for (const id of t) expect(t, `${n} people`).not.toContain(waiterOf(ring, id));
    }
  });

  it("goes in halves at a table that can't hear a thing, and back again, but never for the house special", () => {
    const h = (right: number) => ({ right, plates: 4 });
    expect(needsHalves(false, [h(0)])).toBe(false);
    expect(needsHalves(false, [h(1), h(0)])).toBe(true);
    // Tapping blindly gets a quarter of them right.
    expect(needsHalves(false, [h(1), h(1)])).toBe(false);
    expect(needsHalves(true, [h(1), h(2)])).toBe(true);
    expect(needsHalves(true, [h(2), h(2)])).toBe(false);
    expect(needsHalves(false, [{ right: 0, plates: 0 }, { right: 0, plates: 0 }])).toBe(false);
    expect([1, 2, 3, 4, 5, 6].map((n) => splitOf(n, 4, true))).toEqual(["halves", "halves", "halves", "together", "halves", "halves"]);
    expect(splitOf(3, 3, true)).toBe("together");
    // Two turns are enough with a voice, so nobody is ever heard alone.
    for (let n = 4; n <= 10; n++) {
      const turns = takeTurns(ids(n), ids(n), "halves");
      expect(turns).toHaveLength(2);
      for (const t of turns) expect(t.length).toBeGreaterThanOrEqual(2);
    }
  });

  it("finds something to do for everybody in a second helping", () => {
    // p2 asked, so p1 says it again. p3 and p4 are the fan.
    expect(fansOf(four, [["p1"]])).toEqual(["p3", "p4"]);
    expect(fansOf(four, [["p1", "p3"]])).toEqual([]);
    expect(fansOf(four, [four])).toEqual([]);
    expect(takeTurns(four, ["p1", "p3"], "lips")).toEqual([["p1", "p3"]]);
    expect(takeTurns(four, ["p1", "p2"], "lips")).toEqual([["p1"], ["p2"]]);
  });
});

/* ------------------------------------------------------------------ */
/* At the table                                                        */
/* ------------------------------------------------------------------ */

const state = (t: TestTable) => t.table.state as State;
const view = (t: TestTable, me: string | null) => t.view(me).view as View;
const table = (people = 4, seed = 1, options = {}) => new TestTable(meta, rules, { people, seed, options });
const to = (t: TestTable, phase: State["phase"], n = state(t).n) => {
  for (let i = 0; i < 200 && !(state(t).phase === phase && state(t).n === n); i++) t.pass();
  expect(state(t).phase).toBe(phase);
};
/** The plate that `me` ought to bring. */
const wanted = (t: TestTable, me: string) => state(t).tickets[guestOf(state(t).ring, me)].is;
const bring = (t: TestTable, me: string, off = 0) => t.move(me, { type: "serve", plate: (wanted(t, me) + off) % 4 });
const again = (t: TestTable, me: string) => t.move(me, { type: "again" });
/** What somebody's phone draws before it has had a look at the clock. */
const firstFrame = (t: TestTable, id: string) => {
  const seats = t.people.map((p) => ({ id: p.id, name: p.name, avatar: p.avatar })) as SeatView[];
  const who = (x: string) => seats.find((p) => p.id === x)!;
  const info = { seats, who, step: t.step, paused: false, clock: t.table.clock, serverNow: () => t.now, calm: false } as unknown as TableView;
  return renderToStaticMarkup(createElement(Phone, { view: view(t, id), table: info, me: who(id), send: async () => ({ ok: true }) as const, busy: false }));
};
/** Plays orders to the end in which so many of the plates are perfect. */
const orders = (t: TestTable, count: number, right: number) => {
  for (let i = 0; i < count; i++) {
    to(t, "pick");
    state(t).ring.slice().forEach((id, k) => bring(t, id, k < right ? 0 : 1));
    to(t, "show");
    t.pass();
  }
};

describe("Eleven Pears at the table", () => {
  it("shows an order to nobody but the person who has to say it", () => {
    for (let seed = 1; seed <= 6; seed++) {
      const t = table(3 + (seed % 5), seed);
      for (let i = 0; i < 200 && !t.over; i++) {
        const s = state(t);
        if (["call", "pick", "lock"].includes(s.phase)) {
          const guest = pickOne(s.ring, t.rng);
          const others = [null, ...t.people.map((p) => p.id).filter((id) => id !== guest)];
          const look = () => others.map((id) => JSON.stringify(t.view(id)));
          const before = look();
          const mine = JSON.stringify(view(t, guest));
          const saved = structuredClone(t.table);
          s.tickets[guest].is = (s.tickets[guest].is + 1 + randInt(t.rng, 3)) % 4;
          expect(look()).toEqual(before);
          expect(JSON.stringify(view(t, guest))).not.toBe(mine);
          t.table = saved;
          expect(view(t, null).mine).toBeUndefined();
          for (const id of others) expect(JSON.stringify(view(t, id))).not.toMatch(/"is"|"tickets"|"ordered"|"deck"/);
          // The menu comes after the shout, or everybody would know what to listen for.
          if (s.phase === "call") for (const id of s.ring) expect(view(t, id).mine!.plates).toBeUndefined();
        }
        if (t.answer() === 0) t.pass();
      }
    }
    // Six whole games, seen by everybody at every step: a busy machine needs a while for that.
  }, 30_000);

  it("gives nothing away in the first frame of a call, neither the order nor somebody's turn", () => {
    for (const n of [1, 7]) {
      const t = table();
      to(t, "call", n);
      for (const id of four) {
        const html = firstFrame(t, id);
        const { order, to: waiter } = view(t, id).mine!;
        expect(html).toContain(t.people.find((p) => p.id === waiter)!.name);
        expect(html).not.toMatch(/NOW|Get ready|data-testid="(peek|order)"/);
        expect(html).not.toContain(order.dish.word);
      }
    }
  });

  it("offers four different plates, one of them right", () => {
    const t = table();
    to(t, "pick");
    for (const id of four) {
      const { mine } = view(t, id);
      expect(new Set(mine!.plates!.map((p) => p.text)).size).toBe(4);
      expect(mine!.plates![wanted(t, id)].text).toBe(view(t, mine!.from).mine!.order.text);
      expect(view(t, mine!.to).mine!.from).toBe(id);
    }
  });

  it("goes straight on when everybody has answered, and lets a thumb slip", () => {
    const t = table();
    to(t, "pick");
    const at = t.now;
    bring(t, "p1", 1);
    bring(t, "p1");
    for (const id of ["p2", "p3"]) bring(t, id);
    // The last one to answer slips, and has a moment to put it right. Changing one's mind doesn't start it afresh.
    bring(t, "p4", 1);
    expect(rules.waiting(state(t))).toEqual([]);
    t.now += 1000;
    bring(t, "p4");
    expect(state(t).phase).toBe("pick");
    t.pass();
    expect(state(t).phase).toBe("lock");
    expect(view(t, "p1")).toMatchObject({ phase: "pick", locked: true });
    t.pass();
    expect(t.now - at).toBeLessThan(3000);
    expect(state(t).phase).toBe("show");
    expect(view(t, null).show!.beats.map((b) => b.kind)).toEqual(["full"]);
  });

  it("never gives the last one to answer more time than there was", () => {
    const t = table();
    to(t, "pick");
    for (const id of ["p1", "p2", "p3"]) bring(t, id);
    t.now = t.table.clock!.at - 600;
    bring(t, "p4");
    const before = t.now;
    t.pass();
    expect(state(t).phase).toBe("lock");
    expect(t.now - before).toBeLessThanOrEqual(600);
  });

  it("takes no extra time for anybody once everybody is in", () => {
    for (const late of [0, 600]) {
      const t = table();
      to(t, "pick");
      for (const id of ["p1", "p2", "p3"]) bring(t, id);
      if (late) t.now = t.table.clock!.at - late;
      expect(extendTable(t.table, 15)).not.toBe(t.table);
      bring(t, "p4");
      expect(extendTable(t.table, 15)).toBe(t.table);
    }
  });

  it("still takes a tap that was on its way when the lids went on", () => {
    const t = table();
    to(t, "pick");
    const step = t.step;
    bring(t, "p1");
    to(t, "lock");
    expect(t.step).toBe(step);
    t.move("p2", { type: "serve", plate: wanted(t, "p2") }, { step });
    t.pass();
    expect(state(t).result!.plates.filter((p) => p.match === "both")).toHaveLength(2);
    expect(t.move("p3", { type: "serve", plate: 0 }, { step, quiet: true }).ok).toBe(false);
    expect(t.move("p3", { type: "serve", plate: 0 }, { quiet: true }).ok).toBe(false);
  });

  it("repeats an order once, for whoever has no plate, and only if somebody asks", () => {
    const t = table();
    to(t, "pick");
    expect(view(t, "p1").turns).toEqual([]);
    again(t, "p1");
    bring(t, "p2");
    again(t, "p3");
    bring(t, "p3");
    // Nobody can see who asked before it happens.
    expect(view(t, null).asked).toEqual([]);
    expect(view(t, null).in.slice().sort()).toEqual(["p1", "p2", "p3"]);
    expect(view(t, "p1").mine).toMatchObject({ again: true, worth: PERFECT[1], worthLater: PERFECT[2] });
    t.pass();
    t.pass();
    const s = state(t);
    expect(s).toMatchObject({ phase: "call", helping: 2, asked: ["p1"] });
    expect(view(t, null).line).toMatch(/^The kitchen lost Ana's slip\. /);
    // Those speak whose waiter has nothing on the tray: Ana asked, and Dee slept through it.
    const speakers = [guestOf(s.ring, "p1"), guestOf(s.ring, "p4")].sort();
    expect(view(t, null).turns).toHaveLength(1);
    expect(view(t, null).turns[0].slice().sort()).toEqual(speakers);
    for (const id of s.ring) {
      const { mine } = view(t, id);
      expect(mine!.say, id).toBe(speakers.includes(id) ? 0 : null);
      expect(mine!.hear, id).toBe(["p1", "p4"].includes(id) ? 0 : null);
      expect(mine!.fan, id).toBe(fansOf(s.ring, s.turns).includes(id) ? "You are the kitchen fan. Hum." : undefined);
      expect(mine!.done, id).toBe(["p2", "p3"].includes(id));
    }
    t.pass();
    // p4 slept through the first helping and is welcome to the second.
    expect(rules.waiting(state(t)).sort()).toEqual(["p1", "p4"]);
    expect(t.move("p2", { type: "serve", plate: 0 }, { quiet: true }).ok).toBe(false);
    expect(t.move("p1", { type: "again" }, { quiet: true }).ok).toBe(false);
    expect(view(t, "p1").mine).toMatchObject({ canAsk: false, worth: PERFECT[2] });
    bring(t, "p1");
    bring(t, "p4");
    to(t, "show");
    const by = Object.fromEntries(state(t).result!.plates.map((p) => [p.waiter, p.points]));
    expect(by).toEqual({ p1: PERFECT[2], p2: PERFECT[1], p3: PERFECT[1], p4: PERFECT[2] });
  });

  it("pays the guest who asked and then ran out of time, and doesn't scold", () => {
    const t = table();
    to(t, "pick");
    for (const id of ["p1", "p2", "p3"]) bring(t, id);
    again(t, "p4");
    to(t, "show");
    expect(state(t).result).toMatchObject({ silent: [], points: { p4: PERFECT[1] } });
    const { won } = view(t, "p4");
    expect(won!.title).toBe("The kitchen closed on you");
    expect(won!.lines).toHaveLength(2);
    expect(view(t, "p1").won!.lines[0]).toMatch(/^\w+ wanted .+, and got them\.$/);
  });

  it("doesn't repeat for people who have gone, or whose guest has", () => {
    const t = table(5);
    to(t, "pick");
    const [a, b, c, d, e] = state(t).ring;
    again(t, b);
    again(t, d);
    for (const id of [a, c, e]) bring(t, id);
    t.leave(a); // b's guest
    t.leave(d);
    to(t, "show", 1);
    expect(state(t).helping).toBe(1);
    expect(view(t, b).won!.title).toBe("The kitchen closed on you");
    const u = table(5);
    to(u, "pick");
    const ring = state(u).ring.slice();
    again(u, ring[1]);
    again(u, ring[3]);
    for (const k of [0, 2, 4]) bring(u, ring[k]);
    u.leave(ring[3]);
    to(u, "call", 1);
    expect(state(u)).toMatchObject({ helping: 2, asked: [ring[1]], turns: [[ring[0]]] });
    expect(view(u, null).line).toContain("Everybody else, hum.");
  });

  it("has no second helping in the last order, and says so", () => {
    const t = table();
    to(t, "call", 7);
    expect(hasSecond(7)).toBe(true);
    to(t, "pick", 7);
    expect(view(t, "p1").mine).toMatchObject({ canAsk: true, worth: 6, worthLater: 4 });
    to(t, "call", ORDERS);
    expect(view(t, null).line).toBe(LINES.last);
    to(t, "pick", ORDERS);
    expect(view(t, "p1").mine).toMatchObject({ canAsk: false, worth: 9 });
    expect(t.move("p1", { type: "again" }, { quiet: true })).toMatchObject({ ok: false, message: "One go only this time. Take a guess." });
  });

  it("lets half the table speak at a time at dessert", () => {
    for (const people of [3, 4, 5]) {
      const t = table(people);
      to(t, "call", 7);
      const v = view(t, null);
      expect(v.turns).toHaveLength(people % 2 ? 3 : 2);
      expect(t.table.clock!.total / 1000).toBeCloseTo(callTimes(7, 1, v.turns.length).end);
      for (const id of v.ring) {
        const { say, hear, from, fan } = view(t, id).mine!;
        expect(say).not.toBe(hear);
        expect(v.turns[say!]).toContain(id);
        expect(v.turns[hear!]).toContain(from);
        expect(fan).toBeUndefined();
      }
    }
  });

  it("helps a table that can't hear a thing, and stops helping when it can", () => {
    const t = table();
    orders(t, 1, 1);
    orders(t, 1, 0);
    to(t, "call", 3);
    expect(view(t, null).turns.map((x) => x.length)).toEqual([2, 2]);
    expect(view(t, null).line).toBe(LINES.halves);
    orders(t, 1, 1);
    to(t, "call", 4);
    expect(view(t, null).turns).toHaveLength(1);
    expect(view(t, null).line).toBe(LINES.special);
    orders(t, 1, 0);
    to(t, "call", 5);
    expect(view(t, null).turns).toHaveLength(2);
    orders(t, 1, 4);
    to(t, "call", 6);
    expect(view(t, null).turns).toHaveLength(1);
    const u = table();
    orders(u, 2, 2);
    to(u, "call", 3);
    expect(view(u, null).turns).toHaveLength(1);
    expect(view(u, null).line).toBe(LINES.read);
  });

  it("passes over an order that is skipped before anybody has said it", () => {
    const t = table();
    to(t, "call");
    t.now += 3000;
    t.skip();
    expect(state(t)).toMatchObject({ phase: "call", n: 2, scores: { p1: 0 } });
    t.now += callTimes(2, 1).say * 1000 + 100;
    t.skip();
    expect(state(t)).toMatchObject({ phase: "pick", n: 2 });
    to(t, "call", ORDERS);
    t.now += 3000;
    t.skip();
    expect(t.over).toBe(true);
  });

  it("lets go of a Skip that was meant for the picture before, but only once", () => {
    // The show is over and turns its own page, a quarter of a second before the finger comes down.
    const t = table();
    to(t, "pick", ORDERS - 1);
    four.forEach((id) => bring(t, id));
    to(t, "show", ORDERS - 1);
    t.pass();
    t.now += 250;
    t.skip();
    expect(state(t)).toMatchObject({ phase: "call", n: ORDERS });
    // Everybody still gets the whole time to read it.
    expect((t.table.clock!.at - t.now) / 1000).toBeCloseTo(callTimes(ORDERS, 1, 2).end);
    t.skip();
    expect(t.over).toBe(true);

    // Skipping a pick only puts the lids on. Whoever presses again because of that still gets to see what is under them.
    const u = table();
    to(u, "pick");
    four.forEach((id) => bring(u, id));
    u.skip();
    expect(state(u).phase).toBe("lock");
    u.pass();
    u.now += 200;
    u.skip();
    expect(state(u)).toMatchObject({ phase: "show", n: 1 });
    expect((u.table.clock!.at - u.now) / 1000).toBeCloseTo(showTimes(state(u).result!.beats).end);
    u.now += 200;
    u.skip();
    expect(state(u)).toMatchObject({ phase: "call", n: 2, scores: { p1: 6 } });

    // A second helping is a picture of its own.
    const v = table();
    to(v, "pick");
    again(v, "p1");
    to(v, "lock");
    v.pass();
    v.skip();
    expect(state(v)).toMatchObject({ phase: "call", helping: 2 });
    v.skip();
    expect(state(v)).toMatchObject({ phase: "pick", helping: 2 });

    // Everybody has said it and the plates have just come up: with the lids on, nobody could bring anything.
    const w = table();
    to(w, "pick", ORDERS);
    bring(w, "p1");
    w.now += 300;
    w.skip();
    expect(state(w)).toMatchObject({ phase: "pick", served: { p1: expect.anything() } });
    expect((w.table.clock!.at - w.now) / 1000).toBeCloseTo(pickSeconds(ORDERS, 1));
    w.skip();
    expect(state(w).phase).toBe("lock");
    // With everybody in there is nothing to lose.
    const x = table();
    to(x, "pick");
    four.forEach((id) => bring(x, id));
    x.now += 300;
    x.skip();
    expect(state(x).phase).toBe("lock");
  });

  it("starts the drums again after a pause, for whoever is to speak next", () => {
    const t = table(4);
    to(t, "call", ORDERS);
    const { drums, turns } = callTimes(ORDERS, 1, state(t).turns.length);
    expect(turns).toHaveLength(2);
    const paused = (at: number) => {
      t.now += Math.round((at - t.info().clock!.elapsed) * 1000);
      t.pause();
      return t.info().clock!.elapsed;
    };
    expect(paused(1)).toBeCloseTo(1);
    expect(paused(drums[2] + 0.2)).toBeCloseTo(drums[0] - 1);
    expect(paused(turns[0].say + 0.3)).toBeCloseTo(turns[0].say + 0.3);
    expect(paused(drums[3] + 0.4)).toBeCloseTo(drums[3] - 1);
    expect(paused(turns[1].say + 0.1)).toBeCloseTo(turns[1].say + 0.1);
  });

  it("keeps what was brought to itself until the lid is up", () => {
    const t = table();
    to(t, "pick");
    state(t).ring.slice().forEach((id, k) => bring(t, id, k));
    to(t, "show");
    const { show } = view(t, null);
    for (const b of show!.beats.filter((x) => x.kind === "wrong")) {
      const p = show!.plates[b.plates[0]];
      expect(b.line).toContain(p.ordered.text);
      expect(b.line).not.toContain(p.served!.text);
      expect(b.lid).toContain(p.served!.text);
    }
    expect(show!.beats.filter((b) => b.lid)).toHaveLength(3);
  });

  it("pays when the show is over, not when it starts", () => {
    const t = table();
    to(t, "pick");
    four.forEach((id) => bring(t, id));
    to(t, "show");
    expect(Object.values(view(t, null).scores)).toEqual([0, 0, 0, 0]);
    expect(view(t, "p1").won).toMatchObject({ points: 6, title: "Perfect plate" });
    t.pass();
    expect(Object.values(view(t, null).scores)).toEqual([6, 6, 6, 6]);
  });

  it("deals a new ring if somebody leaves before the shout, and doesn't wait for them after it", () => {
    const t = table(5);
    to(t, "call");
    const step = t.step;
    t.leave("p2");
    expect(state(t).phase).toBe("call");
    expect(t.step).not.toBe(step);
    expect(state(t).ring).toHaveLength(4);
    expect(state(t).ring).not.toContain("p2");
    to(t, "pick");
    for (const id of ["p1", "p3", "p4"]) bring(t, id);
    t.leave("p5");
    expect(rules.waiting(state(t))).toEqual([]);
    t.pass();
    expect(state(t).phase).toBe("lock");
    t.play();
    expect(t.table.results!.places).toHaveLength(5);
  });

  it("works for two when the others have gone home, and stops when one is left", () => {
    const t = table(4, 2);
    to(t, "pick");
    t.leave("p1");
    t.leave("p2");
    to(t, "call", 2);
    expect(state(t).ring.slice().sort()).toEqual(["p3", "p4"]);
    t.play();
    expect(state(t).n).toBe(ORDERS);
    const u = table(3, 2);
    to(u, "pick");
    u.leave("p1");
    u.leave("p2");
    expect(u.over).toBe(true);
    // Going home during the last show doesn't cost anybody its points.
    const v = table(3, 2);
    to(v, "pick");
    for (const id of ["p1", "p2", "p3"]) bring(v, id);
    to(v, "show");
    v.leave("p1");
    v.leave("p2");
    expect(v.over).toBe(true);
    expect(state(v).scores).toEqual({ p1: 6, p2: 6, p3: 6 });
  });

  it("deals people in who arrive late, from the next order on", () => {
    const t = table();
    to(t, "pick");
    t.arrive("p9");
    expect(view(t, null).out).toEqual(["p9"]);
    expect(view(t, "p9").mine).toBeUndefined();
    expect(t.move("p9", { type: "serve", plate: 0 }, { quiet: true })).toMatchObject({ ok: false, message: "You're in from the next order on." });
    to(t, "call", 2);
    expect(state(t).ring).toContain("p9");
    t.play();
    expect(t.table.results!.places).toHaveLength(5);
  });

  it("deals around a phone that has fallen asleep, and wakes it up again", () => {
    const t = table();
    t.asleep.add("p4");
    to(t, "pick");
    for (const id of ["p1", "p2", "p3"]) bring(t, id);
    to(t, "call", 2);
    expect(state(t).ring).toHaveLength(3);
    expect(view(t, null).out).toEqual(["p4"]);
    for (const n of [2, 3]) {
      to(t, "pick", n);
      for (const id of state(t).ring) bring(t, id);
      if (n === 3) t.asleep.delete("p4");
      to(t, "call", n + 1);
      expect(state(t).ring).toHaveLength(n === 3 ? 4 : 3);
    }
  });

  it("lets a phone that lies on the couch sit out every other order, although its screen is on", () => {
    const t = table();
    to(t, "pick");
    four.forEach((id) => bring(t, id));
    const inRing: boolean[] = [];
    for (let n = 2; n <= ORDERS; n++) {
      to(t, "pick", n);
      inRing.push(state(t).ring.includes("p4"));
      expect(view(t, null).out).toEqual(inRing.at(-1) ? [] : ["p4"]);
      // Back on the couch for the last one.
      for (const id of state(t).ring) if (id !== "p4" || n === 7) bring(t, id);
    }
    expect(inRing).toEqual([true, true, false, true, false, true, true]);
    // Once is nothing: that was a thumb that came too late.
    const u = table();
    for (const n of [1, 2, 3]) {
      to(u, "pick", n);
      expect(state(u).ring).toHaveLength(4);
      for (const id of four) if (id !== "p4" || n === 2) bring(u, id);
    }
    to(u, "pick", 4);
    expect(state(u).ring).toHaveLength(4);
  });

  it("promises nobody a next order when there is none", () => {
    const t = table();
    to(t, "pick", ORDERS - 1);
    t.arrive("p9");
    expect(firstFrame(t, "p9")).toContain("from the next order on");
    const u = table();
    to(u, "pick", ORDERS);
    u.arrive("p9");
    expect(firstFrame(u, "p9")).toContain("Last order");
    expect(firstFrame(u, "p9")).not.toContain("next order");
  });

  it("ends at nothing all, in good time, when nobody answers", () => {
    const t = table();
    for (const p of t.people) t.asleep.add(p.id);
    const start = t.now;
    while (!t.over) t.pass();
    expect(Object.values(state(t).scores)).toEqual([0, 0, 0, 0]);
    expect(view(t, null).night).toMatchObject({ plates: 0, right: 0, best: null, slate: null });
    expect((t.now - start) / 60_000).toBeLessThan(5);
  });

  it("remembers the evening for the last picture", () => {
    const t = table(4, 5);
    while (!t.over) {
      if (state(t).phase === "pick") for (const id of state(t).ring) if (state(t).phase === "pick") bring(t, id, id === "p1" ? 3 - 2 * wanted(t, id) + 4 : 0);
      t.pass();
    }
    const { night } = view(t, null);
    expect(night).toMatchObject({ plates: 32, right: 24, best: { waiter: "p1", match: "none" } });
    // The warm remark comes first, even on an evening like Ana's.
    expect(night!.slate).toMatch(/^(Bo|Cy|Dee) and (Bo|Cy|Dee) understood each other every time\.$/);
    // The hub prints this on one short line, next to two buttons.
    expect(t.table.results!.headline).toMatch(/^[\w ]+ (wins|share it) with \d+$/);
  });

  it("keeps the funniest plate of the evening, whenever it was served", () => {
    for (let seed = 1; seed <= 12; seed++) {
      const t = table(4, seed);
      let worst = 0;
      while (!t.over) {
        if (state(t).phase === "pick") for (const id of state(t).ring) if (!state(t).served[id]) t.move(id, { type: "serve", plate: randInt(t.rng, 4) });
        if (state(t).phase === "show") for (const p of state(t).result!.plates) worst = Math.max(worst, wrongness(p.match));
        t.pass();
      }
      expect(wrongness(view(t, null).night!.best!.match)).toBe(worst);
    }
  });
});

describe("the clock", () => {
  it("has everybody talking within half a minute, and gives the longest order time to be said", () => {
    expect(courseTimes(1).end + callTimes(1, 1).say).toBeLessThan(30);
    for (let n = 1; n <= ORDERS; n++) {
      for (const helping of [1, 2] as const) {
        for (const turns of [1, 2, 3]) {
          const c = callTimes(n, helping, turns);
          expect(c.drums).toHaveLength(2 + turns);
          expect(c.drums[0]).toBeGreaterThanOrEqual(2);
          expect(c.turns).toHaveLength(turns);
          expect([c.say, c.hush]).toEqual([c.turns[0].say, c.turns[turns - 1].hush]);
          c.turns.forEach((t, k) => {
            // One beat after a drum, and that drum comes after the last words before it.
            expect(t.say - c.drums[2 + k]).toBeCloseTo(BEAT);
            if (k) expect(c.drums[2 + k]).toBeGreaterThanOrEqual(c.turns[k - 1].hush - 0.001);
            // "Seventeen macaroons" at four syllables a second, after a quarter of a second to get going.
            expect(t.hush - t.say).toBeGreaterThanOrEqual(0.25 + 6 / 4 - 0.001);
          });
          // The hub may turn the page 0.4 s early.
          expect(c.end - c.hush).toBeGreaterThan(0.5);
        }
      }
    }
    expect(courseTimes(1).lines).toHaveLength(INTRO.length);
    // The hub's own picture covers the table for two seconds when a game begins.
    expect(courseTimes(1).lines[0]).toBeGreaterThan(2);
  });

  it("takes about six minutes, at four people and at ten", () => {
    for (const [people, most] of [[3, 7], [4, 7], [10, 8]] as const) {
      const t = table(people, 4);
      const start = t.now;
      t.play();
      const minutes = (t.now - start) / 60_000;
      expect(minutes, `${people} people`).toBeGreaterThan(3.5);
      expect(minutes, `${people} people`).toBeLessThan(most);
    }
  });

  it("starts with a whisper, shouts in the second course, and keeps a quiet house quiet", () => {
    expect(PLANS.map((p) => p.mode)).toEqual(["whisper", "whisper", "shout", "shout", "opera", "opera", "lips", "lips"]);
    expect(PLANS.filter((_, i) => opensCourse(i + 1))).toHaveLength(4);
    const t = table(4, 1, { quiet: true });
    to(t, "course", 3);
    expect(view(t, null).card.line).toContain("in a whisper");
    to(t, "call", 3);
    expect(view(t, "p1").mine!.verb).toBe("Shout in a whisper to");
    expect(courseCard("opera", true).line).toContain("in a whisper");
  });
});

/* ------------------------------------------------------------------ */
/* The menu                                                            */
/* ------------------------------------------------------------------ */

describe("the menu", () => {
  const ids = Object.keys(DISHES) as DishId[];

  it("holds what was ordered", () => {
    expect(TWINS.length).toBeGreaterThanOrEqual(45);
    expect(NUMBERS.length).toBeGreaterThanOrEqual(12);
    for (const lips of ["same", "tell"] as const) {
      expect(TWINS.filter((t) => t.lips === lips).length).toBeGreaterThanOrEqual(16);
      // Ten people need five different ones at a time.
      expect(NUMBERS.filter((t) => t.lips === lips).length).toBeGreaterThanOrEqual(menusFor(10, false));
    }
    expect(TWINS.map((t) => t.id)).toContain(SIGNATURE);
  });

  it("has no doubles, and nothing on the shelf that is never served", () => {
    expect(new Set(TWINS.map((t) => t.id)).size).toBe(TWINS.length);
    expect(new Set(TWINS.map((t) => [...t.pair].sort().join())).size).toBe(TWINS.length);
    expect(new Set(NUMBERS.map((t) => t.id)).size).toBe(NUMBERS.length);
    expect(new Set(ids.map((id) => DISHES[id].word)).size).toBe(ids.length);
    expect(new Set(ids.map((id) => DISHES[id].note)).size).toBe(ids.length);
    const served = new Set(TWINS.flatMap((t) => t.pair));
    expect(ids.filter((id) => !served.has(id))).toEqual([]);
    const counted = new Set(NUMBERS.flatMap((t) => t.pair));
    expect(Object.keys(AMOUNTS).filter((id) => !counted.has(id as never))).toEqual([]);
    for (const t of [...TWINS, ...NUMBERS]) expect(t.pair[0]).not.toBe(t.pair[1]);
    // Right dish, wrong number: that has to show in the picture.
    for (const { pair } of NUMBERS) expect(AMOUNTS[pair[0]].pile, pair.join()).toBeLessThan(AMOUNTS[pair[1]].pile);
  });

  it("fits on a button and on a TV, in one tone of voice", () => {
    for (const id of ids) {
      const { word, note } = DISHES[id];
      expect(word, word).toMatch(/^[a-z ]{4,11}$/);
      expect(word, word).toMatch(/s$/);
      expect(note, note).toMatch(/^[A-Z][^!—]{8,52}\.$/);
    }
    for (const note of [...TOO_MANY, ...TOO_FEW]) expect(note, note).toMatch(/^[A-Z][^!—]{8,52}\.$/);
    const lines = [...INTRO, ...Object.values(LINES), fanJob("shout"), fanJob("lips"), ...EXCUSES.map((say) => say("Gran's slip")), ...(["whisper", "shout", "opera", "lips"] as Mode[]).flatMap((m) => [courseCard(m, false), courseCard(m, true)].flatMap((c) => [c.title, c.line, c.sign]))];
    for (const line of [...lines, ...meta.howto, meta.tagline]) {
      expect(line.length, line).toBeLessThanOrEqual(90);
      expect(line, line).not.toMatch(/[!—]/);
    }
    expect(verb("lips", false)).toBe("Lips only, to");
    expect([earVerb("lips"), earVerb("opera")]).toEqual(["Read the lips of", "Listen to"]);
    expect(PLANS.map((_, i) => readLine(i + 1, 1))).toEqual([LINES.first, LINES.first, LINES.read, LINES.special, LINES.read, LINES.read, LINES.lips, LINES.last]);
  });

  it("says who and what in every kind of show", () => {
    const seats = ["Ana", "Bo", "Cy", "Dee"].map((name, i) => ({ id: four[i], name }));
    const line = (plates: Record<string, number>, k: number) => {
      const r = score(plates);
      return beatLine(r.beats[k], r.plates, seats);
    };
    expect(line({ p1: 0, p2: 3, p3: 0, p4: 0 }, 1)).toBe("Ana ordered seven bears.");
    expect(broughtLine(score({ p2: 3 }).plates[0], seats)).toBe("Bo brought eleven pears.");
    expect(line({ p1: 3, p2: 0, p3: 3, p4: 3 }, 0)).toBe("Bo brought exactly what Ana ordered.");
    // Named after the bare plate the picture shows, not after the guest behind another one.
    expect(line({ p2: 0, p3: 0, p4: 0 }, 1)).toBe("Ana brought nothing.");
    expect(line({ p2: 0, p3: 0 }, 1)).toBe("Ana and Dee brought nothing.");
    expect(line({}, 0)).toMatch(/^Nobody/);
    for (const kind of ["full", "right", "empty", "small", "wrong"] as Beat["kind"][]) {
      const r = settle(four, all(), serve({ p1: 3, p2: 3, p3: 3, p4: 3 }), [], 1, seededRng(2));
      expect(beatLine({ kind, plates: [0, 1] }, r.plates, seats)).toMatch(/^[A-Z][^!—]+\.$/);
    }
  });

  it("blames the kitchen for a second helping, and tells everybody what to do", () => {
    const seats = ["Ana", "Bo", "Cy", "Dee"].map((name, i) => ({ id: four[i], name }));
    const say = (asked: string[], speakers: string[], fans: number, people = 4, mode: Mode = "whisper", turn = 0) => againLine({ asked, speakers, fans, people }, mode, turn, seats);
    expect(say(["p2"], ["p1"], 2)).toBe("The kitchen lost Bo's slip. Ana, once more. Everybody else, hum.");
    expect(say(["p2"], ["p1"], 2, 4, "lips", 1)).toBe("A goat ate Bo's slip. Ana, once more. Everybody else, freeze.");
    expect(say(["p2", "p4"], ["p1", "p3"], 0)).toBe("The kitchen lost Bo's and Dee's slips. Ana and Cy, once more.");
    // Bo asked, Dee tapped nothing. Cy has to speak too, and Dee has to listen, so "everybody else" can't hum.
    expect(say(["p2"], ["p1", "p3"], 1)).toBe("The kitchen lost Bo's slip. Ana and Cy, once more. Kitchen fan, hum.");
    expect(say(["p1", "p2", "p3"], ["p4", "p1", "p2"], 1, 5)).toBe("The kitchen lost 3 slips. Once more, if your phone says so. Kitchen fan, hum.");
    expect(say(four, four, 0, 4, "opera", 3)).toBe("The fan blew every slip out the window. Once more, everybody.");
    // One for every order that has a second helping.
    expect(EXCUSES).toHaveLength(ORDERS - 1);
  });

  it("never tells somebody to hum who has to speak or listen, and never says more than fits", () => {
    const names = ["Grandma Jo", "Uncle Walter", "Christopher", "Aunt Theresa", "Grandpa Bill", "Wilhelmina J", "Elisabeth", "Alexander", "Dad", "Mom"];
    const rng = seededRng(8);
    for (let i = 0; i < 4000; i++) {
      const people = 2 + (i % 9);
      const seats = names.slice(0, people).map((name, k) => ({ id: `p${k + 1}`, name }));
      const listeners = seats.map((s, k) => ({ id: s.id, from: seats[(k + people - 1) % people].id })).filter(() => rng() < 0.5);
      const asked = listeners.filter(() => rng() < 0.6).map((x) => x.id);
      if (!asked.length) continue;
      const speakers = listeners.map((x) => x.from);
      const jobs = new Set([...asked, ...listeners.map((x) => x.id), ...speakers]);
      const line = againLine({ asked, speakers, fans: people - jobs.size, people }, "whisper", i, seats);
      expect(line.length, line).toBeLessThanOrEqual(105);
      if (line.includes("Everybody else")) for (const s of seats) if (jobs.has(s.id)) expect(line, `${s.name} has a job`).toContain(s.name);
      if (jobs.size === people) expect(line).not.toContain("hum");
    }
  });

  it("has something true to say about any evening", () => {
    const seats = ["Ana", "Bo", "Cy", "Dee"].map((name, i) => ({ id: four[i], name }));
    const bad = { plates: 12, right: 3 };
    expect(slateLine({ "p1>p2": { times: 2, right: 2 }, "p3>p4": { times: 3, right: 0 } }, bad, seats)).toBe("Bo understood every word Ana said.");
    expect(slateLine({ "p1>p2": { times: 1, right: 1 }, "p2>p1": { times: 2, right: 2 }, "p3>p4": { times: 3, right: 3 } }, bad, seats)).toBe("Ana and Bo understood each other every time.");
    expect(slateLine({ "p1>p2": { times: 1, right: 0 }, "p2>p1": { times: 1, right: 0 } }, bad, seats)).toBe("Between Ana and Bo, not one plate arrived in one piece.");
    // Bo got something right for Ana, so it wouldn't be true of the two of them.
    expect(slateLine({ "p1>p2": { times: 3, right: 0 }, "p2>p1": { times: 2, right: 1 } }, bad, seats)).toBe("3 of 12 plates were right.");
    expect(slateLine({ "p1>p2": { times: 1, right: 1 } }, { plates: 5, right: 1 }, seats)).toBe("1 plate out of 5 was right.");
    expect(slateLine({ "p1>p2": { times: 1, right: 0 } }, { plates: 1, right: 0 }, seats)).toBe("The only plate tonight was wrong.");
    expect(slateLine({ "p1>p2": { times: 1, right: 0 } }, { plates: 3, right: 0 }, seats)).toBe("Not one of 3 plates was right.");
    expect(slateLine({}, { plates: 0, right: 0 }, seats)).toBeNull();
  });

  it("has the kitchen talk about the dish, or about the number if only that is wrong", () => {
    const [plate] = score({ p2: 2 }).plates;
    expect(kitchenNote(plate, 1)).toBe(DISHES.pears.note);
    expect(TOO_MANY).toContain(kitchenNote(score({ p2: 1 }).plates[0], 5));
    const few = settle(four, all(1), serve({ p2: 0 }), [], 1, seededRng(1)).plates[0];
    expect(TOO_FEW).toContain(kitchenNote(few, 5));
    // One for each order of a game.
    for (const lines of [TOO_MANY, TOO_FEW]) expect(new Set(lines).size).toBeGreaterThanOrEqual(ORDERS);
  });

  it("brings nothing twice in an evening at four, and other things the next time", () => {
    const NOW = 1_700_000_000_000;
    for (let seed = 1; seed <= 10; seed++) {
      const seen: Record<string, number> = {};
      const nights = [0, 1].map((g) => {
        const deck = newDeck(seen, NOW + g * 600_000, seededRng(seed * 10 + g));
        const ids: string[] = [];
        for (let n = 1; n <= ORDERS; n++) {
          const m = drawMenus(deck, n, 4);
          expect(m.dishes).toHaveLength(menusFor(4, !!planOf(n).special));
          expect(m.dishes.every((d) => d.lips === planOf(n).dish)).toBe(true);
          expect(m.numbers.every((d) => d.lips === planOf(n).number)).toBe(true);
          const all = m.dishes.flatMap((d) => d.pair);
          expect(new Set(all).size).toBe(all.length);
          if (g === 0 && planOf(n).special) expect(m.dishes[0].id).toBe(SIGNATURE);
          // Seven or eleven is what the house special is about, so it isn't on the first card of the night.
          if (n === 1) expect(m.numbers.map((x) => x.id)).not.toContain(deck.special.number);
          ids.push(...m.dishes.map((d) => d.id));
        }
        for (const id of ids) seen[id] = NOW;
        return ids;
      });
      expect(new Set(nights[0]).size).toBe(nights[0].length);
      expect(nights[1].filter((id) => nights[0].includes(id))).toEqual([]);
    }
  });

  it("is long enough for ten people", () => {
    const deck = newDeck({}, 0, seededRng(1));
    for (let n = 1; n <= ORDERS; n++) {
      const m = drawMenus(deck, n, 10);
      if (!planOf(n).special) expect([m.dishes.length, m.numbers.length]).toEqual([4, 4]);
    }
  });
});

/* ------------------------------------------------------------------ */
/* Balance: different kinds of people, many evenings                    */
/* ------------------------------------------------------------------ */

/** How often an average pair of ears really catches half an order from an average mouth. Guesses, but the ranking survives 20 points either way. */
const CATCH: Record<Mode, { dish: Record<Lips, number>; number: Record<Lips, number> }> = {
  whisper: { dish: { tell: 0.6, same: 0.35 }, number: { tell: 0.65, same: 0.45 } },
  shout: { dish: { tell: 0.5, same: 0.45 }, number: { tell: 0.6, same: 0.45 } },
  opera: { dish: { tell: 0.5, same: 0.4 }, number: { tell: 0.6, same: 0.35 } },
  lips: { dish: { tell: 0.55, same: 0.08 }, number: { tell: 0.6, same: 0.15 } },
};
/** What it helps to hear half as many people, and none of them yourself; and to hear it for the second time. */
const HALVES = 0.25;
const TWICE = 0.15;

interface Style {
  /** `sure` counts the halves they believe they caught. */
  again: (sure: number, rng: Rng) => boolean;
  taps?: (best: number, rng: Rng) => number;
  /** Speaks clearly, or not. */
  mouth?: number;
}
const STYLES: Record<string, Style> = {
  careful: { again: (sure) => sure < 2 },
  greedy: { again: () => false },
  clever: { again: (sure) => sure === 0 },
  hopeful: { again: (sure, rng) => sure < 2 && rng() < 0.4 },
  random: { again: (_, rng) => rng() < 0.3, taps: (best, rng) => (rng() < 0.5 ? best : randInt(rng, 4)) },
  // These two should lose, and so should whoever taps at random.
  mumbler: { again: (sure) => sure === 0, mouth: -0.3 },
  spammer: { again: () => true },
};

/** `room`: how much better or worse everybody hears than assumed. */
function evening(styles: string[], rng: Rng, room = 0) {
  const ids = styles.map((_, i) => `p${i + 1}`);
  const skill = ids.map(() => ({ mouth: (rng() - 0.5) * 0.3, ears: (rng() - 0.5) * 0.3 }));
  const scores = Object.fromEntries(ids.map((id) => [id, 0]));
  let before = { ...scores };
  const past: string[][] = [];
  const heard: Heard[] = [];
  let hard = false;
  const count = { repeats: 0, misses: 0, halves: 0 };
  for (let n = 1; n <= ORDERS; n++) {
    const plan = planOf(n);
    if (n === 7) before = { ...scores };
    const ring = dealRing(ids, past, rng);
    past.push(ring);
    const tickets = Object.fromEntries(ring.map((id) => [id, { ...BEARS, is: randInt(rng, 4) }]));
    const served: Record<string, Served> = {};
    const halves = splitOf(n, ids.length, hard) === "halves";
    if (halves) count.halves++;
    for (const id of ring) {
      const me = ids.indexOf(id);
      const guest = ids.indexOf(guestOf(ring, id));
      const style = STYLES[styles[me]];
      const add = skill[me].ears + skill[guest].mouth + (STYLES[styles[guest]].mouth ?? 0) + room + (halves ? HALVES : 0);
      const truth = tickets[ids[guest]].is;
      const half = (odds: number, bit: number, bonus: number) => (rng() < odds + add + bonus ? { bit, sure: true } : rng() < 0.25 ? { bit: 1 - bit, sure: true } : { bit: randInt(rng, 2), sure: false });
      let dish = half(CATCH[plan.mode].dish[plan.dish], truth >> 1, 0);
      let number = half(CATCH[plan.mode].number[plan.number], truth % 2, 0);
      const ask = hasSecond(n) && style.again(Number(dish.sure) + Number(number.sure), rng);
      if (ask) {
        if (!dish.sure) dish = half(CATCH[plan.mode].dish[plan.dish], truth >> 1, TWICE);
        if (!number.sure) number = half(CATCH[plan.mode].number[plan.number], truth % 2, TWICE);
      }
      const best = dish.bit * 2 + number.bit;
      served[id] = { plate: style.taps?.(best, rng) ?? best, helping: ask ? 2 : 1 };
    }
    const r = settle(ring, tickets, served, [], plan.times, rng);
    if (Object.values(served).some((x) => x.helping === 2)) count.repeats++;
    if (r.plates.some((p) => p.match === "none")) count.misses++;
    for (const id of ids) scores[id] += r.points[id];
    if (plan.special) continue;
    heard.push({ right: r.plates.filter((p) => p.match === "both" && served[p.waiter].helping === 1).length, plates: ids.length });
    hard = needsHalves(hard, heard);
  }
  return { ids, scores, before, count };
}

describe("balance", () => {
  const rng = seededRng(12);
  const GAMES = 1500;
  const wins: Record<string, { seats: number; wins: number }> = {};
  const sum = { repeats: 0, misses: 0, open: 0, falls: 0 };
  for (let g = 0; g < GAMES; g++) {
    const styles = Array.from({ length: 4 }, () => pickOne(Object.keys(STYLES), rng));
    const e = evening(styles, rng);
    const top = Math.max(...Object.values(e.scores));
    const first = e.ids.filter((id) => e.scores[id] === top);
    e.ids.forEach((id, i) => {
      const w = (wins[styles[i]] ??= { seats: 0, wins: 0 });
      w.seats++;
      if (first.includes(id)) w.wins += 1 / first.length;
    });
    sum.repeats += e.count.repeats;
    sum.misses += e.count.misses;
    const was = Object.values(e.before);
    // A gap that the first of the two desserts can close: bringing and getting a perfect plate is 12 there, and 18 in the last.
    if (Math.max(...was) - Math.min(...was) <= 12) sum.open++;
    if (!first.some((id) => e.before[id] === Math.max(...was))) sum.falls++;
  }
  const share = (style: string) => wins[style].wins / wins[style].seats;

  it("has no one way to play that beats all the others", () => {
    for (const style of ["careful", "greedy", "clever", "hopeful"]) {
      expect(share(style), style).toBeGreaterThan(0.2);
      expect(share(style), style).toBeLessThan(0.38);
    }
    for (const style of ["mumbler", "spammer", "random"]) expect(share(style), style).toBeLessThan(0.25);
  });

  it("is still open before dessert, and goes properly wrong several times a night", () => {
    expect(sum.open / GAMES).toBeGreaterThan(0.85);
    // Whoever leads before dessert is overtaken in about every third game.
    expect(sum.falls / GAMES).toBeGreaterThan(0.25);
    expect(sum.misses / GAMES).toBeGreaterThan(2);
    // Somebody asks to hear it again in more than a third of the orders, but not in all of them.
    expect(sum.repeats / GAMES / (ORDERS - 1)).toBeGreaterThan(0.35);
    expect(sum.repeats / GAMES / (ORDERS - 1)).toBeLessThan(0.85);
  });

  it("stays all at once at a table that hears all right, and helps one that doesn't", () => {
    const halves = (room: number) => {
      const rng = seededRng(5);
      let n = 0;
      for (let g = 0; g < 400; g++) n += evening(["careful", "clever", "greedy", "hopeful"], rng, room).count.halves;
      return n / 400;
    };
    // Out of the three orders in which it can happen.
    expect(halves(0.2)).toBeLessThan(0.3);
    expect(halves(0)).toBeLessThan(1);
    expect(halves(-0.4)).toBeGreaterThan(1.7);
  });
});
