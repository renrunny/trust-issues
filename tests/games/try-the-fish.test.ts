import { describe, expect, it } from "vitest";
import { pickOne, randInt, seededRng } from "@/game/rng";
import {
  BILL_SECONDS,
  BOARD_SECONDS,
  fateOf,
  FIRST_SEAT_SECONDS,
  FIRST_SELL_SECONDS,
  improvised,
  LAND_SECONDS,
  LAST_ORDERS_SECONDS,
  LAST_TIMES,
  lastMeals,
  LATE_SECONDS,
  LIFT,
  looksOf,
  MEALS,
  note,
  noTurns,
  PAY,
  planned,
  SEAT_SECONDS,
  SECOND_SEAT_SECONDS,
  SELL_SECONDS,
  trailOf,
  walk,
  whereIs,
  REST_MS,
  stay,
  type Dish,
  type Fate,
  type Party,
  type Stay,
  type Turns,
} from "@/games/try-the-fish/engine";
import { FINE, item, ITEMS, QUESTIONS } from "@/games/try-the-fish/menu";
import meta from "@/games/try-the-fish/meta";
import rules, { drawMenus, type State, type View } from "@/games/try-the-fish/rules";
import { billLines, billOf, fingerLine, hasLeft, hintLine, mates, walkLine, type Tally } from "@/games/try-the-fish/told";
import { TestTable } from "../hub/harness";

const SIZES = [2, 3, 4, 5, 6, 7, 8];
const table = (people: number, seed = 5) => new TestTable(meta, rules, { people, bots: 0, seed, pocket: true });
const state = (t: TestTable) => t.table.state as State;
const view = (t: TestTable, me: string | null) => t.view(me).view as View;
const left = (t: TestTable) => (t.table.clock!.at - t.now) / 1000;
/** Holds a finger on `dish`, after a look at another one. */
const path = (dish: Dish): Stay[] => [[((dish + 1) % 3) as Dish, 900], [dish, 2300]];
const read = (t: TestTable, ...ids: string[]) => (ids.length ? ids : rules.waiting(state(t))).forEach((id) => t.move(id, { type: "read" }));
/** Everybody's menu opens. */
function toMenu(t: TestTable, readers = true): TestTable {
  for (let i = 0; i < 40 && state(t).phase !== "sell"; i++) if (readers && state(t).phase === "seat" && !state(t).open) read(t);
  else t.pass();
  return t;
}
const tableOf = (t: TestTable, id: string) => state(t).tables.find((x) => x.waiter === id || x.guests.includes(id))!;
const eat = (t: TestTable, guest: string, what: Fate) => {
  const k = tableOf(t, guest);
  t.move(guest, { type: "order", path: path(([0, 1, 2] as Dish[]).find((d) => fateOf(d, k) === what)!) });
};
/** Every guest orders the same kind of thing. */
const everybodyEats = (t: TestTable, what: Fate) => rules.waiting(state(t)).forEach((id) => eat(t, id, what));
const toPhase = (t: TestTable, phase: State["phase"]) => {
  for (let i = 0; i < 400 && state(t).phase !== phase; i++) if (!t.pass()) throw new Error(`never got to ${phase}`);
  return t;
};
/** One whole meal, up to the next one. */
function meal(t: TestTable, what: Fate): void {
  const { meal: n } = state(t);
  everybodyEats(toMenu(t), what);
  while (state(t).meal === n && !["bill", "over"].includes(state(t).phase)) t.pass();
  if (state(t).phase === "board") t.pass();
}

describe("the menu", () => {
  it("has at least ninety dishes, each with a line for the worst and for the best", () => {
    expect(ITEMS.length).toBeGreaterThanOrEqual(90);
    expect(new Set(ITEMS.map((x) => x.id)).size).toBe(ITEMS.length);
    const lines = ITEMS.flatMap((x) => [x.name, x.old, x.best]);
    expect(new Set(lines).size).toBe(lines.length);
    for (const line of [...lines, ...FINE, ...QUESTIONS.flat()]) {
      expect(line, line).not.toMatch(/[—–!]|\bTV\b|\s$|^\s/);
      expect(line, line).toMatch(/^["A-Z].*[\w.?")]$/);
    }
    for (const x of ITEMS) {
      expect(x.name.length, x.name).toBeLessThanOrEqual(31);
      for (const line of [x.old, x.best]) expect(line.length, line).toBeLessThanOrEqual(54);
    }
  });

  it("says nothing under a plain dinner that is only true for the guest", () => {
    for (const line of FINE) expect(line).not.toMatch(/\byou|\bplate\b|good news/i);
  });

  it("asks nothing that needs more than one shout over the noise", () => {
    for (const q of QUESTIONS.flat()) expect(q.length, q).toBeLessThanOrEqual(52);
  });

  it("puts three different kinds of dish on every menu, and no dish twice in one evening", () => {
    for (let seed = 1; seed <= 30; seed++) {
      // The longest evening there can be: four tables at every one of nine meals.
      const menus = drawMenus({ rng: seededRng(seed), seen: {} }).slice(0, 36);
      expect(menus).toHaveLength(36);
      expect(new Set(menus.flat()).size).toBe(108);
      for (const m of menus) expect(new Set(m.map((id) => item(id).kind)).size, m.join()).toBe(3);
    }
  });

  it("starts with the dishes nobody has seen for longest", () => {
    const seen = Object.fromEntries(ITEMS.slice(0, 80).map((x) => [x.id, 1000]));
    const first = drawMenus({ rng: seededRng(3), seen }).slice(0, 9).flat();
    expect(first.filter((id) => seen[id])).toEqual([]);
  });

  it("has a new question for every table at every meal", () => {
    for (const n of SIZES) {
      const t = table(n);
      const asked: string[] = [];
      for (let m = 1; m <= MEALS[n]; m++) {
        asked.push(...state(t).tables.map((x) => x.ask));
        meal(t, "fine");
      }
      expect(new Set(asked).size, `${n} players`).toBe(asked.length);
    }
  });
});

describe("who serves whom", () => {
  const row = (n: number) => Array.from({ length: n }, (_, i) => `p${i + 1}`);
  const everybodyOnce = (parties: readonly Party[], ids: readonly string[]) => expect(parties.flatMap((p) => [p.waiter, ...p.guests]).sort()).toEqual([...ids].sort());

  it("gives everybody a table at every meal, with one waiter and one guest or two", () => {
    for (const n of SIZES)
      for (let m = 1; m <= MEALS[n]; m++) {
        const parties = planned(row(n), m);
        everybodyOnce(parties, row(n));
        for (const p of parties) expect(p.guests.length === 1 || p.guests.length === 2).toBe(true);
      }
  });

  it("lets everybody order and sell the same number of dishes, give or take one", () => {
    for (const n of SIZES) {
      const turns: Record<string, Turns> = Object.fromEntries(row(n).map((id) => [id, noTurns()]));
      const waited = Object.fromEntries(row(n).map((id) => [id, 0]));
      for (let m = 1; m <= MEALS[n]; m++) {
        const parties = planned(row(n), m);
        note(turns, parties, m > MEALS[n] - lastMeals(n) ? LAST_TIMES : 1);
        for (const p of parties) waited[p.waiter]++;
      }
      const all = Object.values(turns).map((t) => t.ate + t.served);
      expect(Math.max(...all) - Math.min(...all), `${n} players: ${all.join()}`).toBeLessThanOrEqual(n === 7 ? 1 : 0);
      const mean = Object.values(waited).reduce((a, b) => a + b, 0) / n;
      for (const w of Object.values(waited)) expect(Math.abs(w - mean), `${n} players: ${Object.values(waited).join()}`).toBeLessThan(1.3);
    }
  });

  it("never serves anybody from further than two stools away, except that with four the ends meet for one round", () => {
    for (const n of SIZES) {
      const far: number[] = [];
      for (let m = 1; m <= MEALS[n]; m++) for (const p of planned(row(n), m)) for (const g of p.guests) if (whereIs(row(n), p.waiter, g) === "far") far.push(m);
      expect(far, `${n} players`).toEqual(n === 4 ? [5, 6] : []);
    }
  });

  it("gives two people both jobs in turn", () => {
    const t = table(2);
    const waiters: string[] = [];
    for (let m = 1; m <= MEALS[2]; m++) {
      waiters.push(state(t).tables[0].waiter);
      expect(state(t).tables[0].again).toBe(m > 1);
      meal(t, "fine");
    }
    for (let i = 1; i < waiters.length; i++) expect(waiters[i]).not.toBe(waiters[i - 1]);
  });

  it("makes do with whoever is left, and stays fair", () => {
    const stools = row(8);
    for (let n = 2; n <= 8; n++)
      for (let from = 0; from + n <= 8; from++) {
        // Every other stool may be empty as well.
        for (const ids of [stools.slice(from, from + n), stools.filter((_, i) => i % 2 === from % 2 || i < n)]) {
          const turns: Record<string, Turns> = Object.fromEntries(stools.map((id) => [id, noTurns()]));
          for (let m = 0; m < 9; m++) {
            const parties = improvised(ids, stools, turns, 1);
            everybodyOnce(parties, ids);
            note(turns, parties, 1);
          }
          const all = ids.map((id) => turns[id].ate + turns[id].served);
          expect(Math.max(...all) - Math.min(...all), `${ids.join()}: ${all.join()}`).toBeLessThanOrEqual(4);
          for (const id of ids) expect(turns[id].served, `${id} of ${ids.join()} was never the waiter`).toBeGreaterThan(0);
        }
      }
  });
});

describe("a meal", () => {
  it("opens the menus as soon as every waiter has read the note, or when the time is up", () => {
    const t = table(4);
    const [a, b] = rules.waiting(state(t));
    read(t, a);
    expect(view(t, null).open).toBe(false);
    read(t, b);
    expect(view(t, null).open).toBe(true);
    expect(left(t)).toBeLessThan(2);
    t.pass();
    expect(state(t).phase).toBe("sell");

    const slow = table(4);
    expect(left(slow)).toBe(FIRST_SEAT_SECONDS);
    slow.pass();
    expect(state(slow).phase).toBe("sell");
    // The note can still be read while the guest is choosing.
    read(slow, state(slow).tables[0].waiter);
    expect(view(slow, null).read).toHaveLength(1);
  });

  it("takes an order only from a finger that has rested on two dishes", () => {
    const t = toMenu(table(2));
    const guest = state(t).tables[0].guests[0];
    expect(t.move(guest, { type: "order", path: [[0, 2500]] }, { quiet: true })).toMatchObject({ ok: false, message: "Touch another dish before you order." });
    // Sliding across the middle one on the way down is no visit.
    expect(t.move(guest, { type: "order", path: [[0, 900], [1, 80], [0, 2500]] }, { quiet: true }).ok).toBe(false);
    t.move(guest, { type: "order", path: [[0, 900], [1, 80], [2, 2500]] });
    expect(state(t).orders[guest].path).toEqual([[0, 900], [2, 2500]]);
  });

  it("counts a quick tap as a touch, though not a dish that was only slid across", () => {
    const t = toMenu(table(2));
    const guest = state(t).tables[0].guests[0];
    t.move(guest, { type: "order", path: [stay(0, 90, false), stay(1, 90, true), stay(2, 3000, false)] });
    expect(state(t).orders[guest].path).toEqual([[0, REST_MS], [2, 3000]]);
  });

  it("takes the order of a finger that couldn't make up its mind", () => {
    const t = toMenu(table(2));
    const guest = state(t).tables[0].guests[0];
    const nervous = Array.from({ length: 150 }, (_, i): Stay => [(i % 3) as Dish, i % 2 ? 90 : 350]);
    t.move(guest, { type: "order", path: [...nervous, [1, 3000]] });
    expect(view(t, guest).mine!.order).toBe(1);
  });

  it("makes a Skip nobody's profit", () => {
    for (const pointed of [false, true]) {
      const t = toMenu(table(2));
      const { guests, old } = state(t).tables[0];
      t.now += 5000;
      t.skip();
      // The phone's own last call: the finger was just on the old fish.
      if (pointed) t.move(guests[0], { type: "order", path: [[old, 700]], late: true }, { quiet: true });
      while (state(t).phase !== "seat") t.pass();
      // On to the next meal, and nobody is taken for somebody who has gone to sleep.
      expect(state(t)).toMatchObject({ meal: 2, scores: { p1: 0, p2: 0 } });
      expect(view(t, null).away).toEqual([]);
    }
  });

  it("still serves what had been ordered before a Skip", () => {
    const t = toMenu(table(4));
    const [a, b] = state(t).tables;
    eat(t, a.guests[0], "best");
    t.now += 2000;
    t.skip();
    toPhase(t, "lift");
    expect(state(t).plates.map((p) => p.guest)).toEqual([a.guests[0]]);
    t.pass();
    expect(state(t).scores).toMatchObject({ [a.guests[0]]: 3, [b.waiter]: 0, [b.guests[0]]: 0 });
  });

  it("counts what a finger rested on, and joins two stays on the same dish", () => {
    expect(walk([[0, 500], [1, 100], [0, 700], [2, 50]])).toEqual([[0, 1200], [2, 50]]);
    expect(looksOf([[0, 500], [1, 100], [0, 700]])).toBe(1);
    expect(trailOf([[2, 900], [0, 800], [2, 2400]], { old: 2, best: 1 })).toEqual({ old: true, best: false, back: true, ms: [800, 0, 3300] });
  });

  it("doesn't let anybody change an order", () => {
    const t = toMenu(table(3));
    const guest = state(t).tables[0].guests[0];
    eat(t, guest, "fine");
    expect(t.move(guest, { type: "order", path: path(0) }, { quiet: true })).toMatchObject({ ok: false, message: "You've ordered. The kitchen is on it." });
  });

  it.each([
    ["the old fish pays the waiter three and the guest nothing", "old", 0, 3],
    ["the chef's best pays the guest three and the waiter nothing", "best", 3, 0],
    ["anything else pays one each", "fine", 1, 1],
  ] as const)("%s", (_, what, guestGets, waiterGets) => {
    const t = toMenu(table(2));
    const { waiter, guests } = state(t).tables[0];
    everybodyEats(t, what);
    toPhase(t, "lift");
    // Not before everybody has seen it.
    expect(state(t).scores).toEqual({ p1: 0, p2: 0 });
    t.pass();
    expect(state(t).scores).toEqual({ [guests[0]]: guestGets, [waiter]: waiterGets });
  });

  it("pays a waiter with two guests for each of them", () => {
    const t = toMenu(table(3));
    const { waiter, guests } = state(t).tables[0];
    eat(t, guests[0], "old");
    eat(t, guests[1], "fine");
    toPhase(t, "lift").pass();
    expect(state(t).scores).toMatchObject({ [waiter]: 4, [guests[0]]: 0, [guests[1]]: 1 });
  });

  it("counts double in the last round, after a look at the scores", () => {
    for (const n of SIZES) {
      const t = table(n);
      while (!view(t, null).last) {
        if (state(t).phase === "seat") {
          everybodyEats(toMenu(t), "fine");
          toPhase(t, "lift");
        }
        t.pass();
      }
      expect(state(t).phase).toBe("board");
      expect(state(t).meal).toBe(MEALS[n] - lastMeals(n) + 1);
      everybodyEats(toMenu(t), "old");
      toPhase(t, "lift");
      for (const p of view(t, null).show!.plates) expect(p.pays).toEqual({ guest: 0, waiter: 6 });
    }
  });

  it("gives a waiter who never read the note nothing", () => {
    const t = toMenu(table(2), false);
    everybodyEats(t, "old");
    toPhase(t, "lift");
    expect(state(t).plates[0]).toMatchObject({ unread: true, pays: { guest: 0, waiter: 0 } });
    t.pass();
    expect(Object.values(state(t).tally).map((x) => x.sold)).toEqual([0, 0]);
  });

  it("takes whatever the finger was on last when time runs out", () => {
    const t = toMenu(table(2));
    const { old, best, guests, waiter } = state(t).tables[0];
    expect(t.move(guests[0], { type: "order", path: [[best, 700]], late: true }, { quiet: true })).toMatchObject({ ok: false, message: "There's still time." });
    t.pass();
    expect(state(t).phase).toBe("lock");
    // One dish is enough now. The step is still the same, so nothing is turned away as out of date.
    t.move(guests[0], { type: "order", path: [[best, 700]], late: true });
    expect(state(t).plates).toEqual([]);
    t.pass();
    expect(state(t).plates[0]).toMatchObject({ how: "late", fate: "best", pays: { guest: 3, waiter: 0 } });
    expect(old).not.toBe(best);
    expect(state(t).tables[0].waiter).toBe(waiter);
  });

  it("sends the old fish to a guest who touches nothing, so that nobody can sit on a lead", () => {
    const t = toMenu(table(2));
    const { waiter, guests } = state(t).tables[0];
    toPhase(t, "lift");
    expect(state(t).plates[0]).toMatchObject({ how: "kitchen", fate: "old", dish: state(t).tables[0].old });
    t.pass();
    expect(state(t).scores).toEqual({ [waiter]: 3, [guests[0]]: 0 });
  });

  it("ignores the phone's own last call when the order was already in", () => {
    const t = toMenu(table(3));
    const [a] = state(t).tables[0].guests;
    eat(t, a, "best");
    const before = JSON.stringify(state(t));
    t.move(a, { type: "order", path: [[0, 400]], late: true });
    expect(JSON.stringify(state(t))).toBe(before);
  });

  it("turns away what comes after the lids have lifted", () => {
    const t = toMenu(table(2));
    const guest = state(t).tables[0].guests[0];
    const { step } = t;
    toPhase(t, "lift");
    expect(t.move(guest, { type: "order", path: path(0), late: true }, { step, quiet: true })).toMatchObject({ ok: false, code: "stale" });
  });

  it("closes the kitchen soon after the first order, and at once after the last", () => {
    const t = toMenu(table(8));
    expect(left(t)).toBe(FIRST_SELL_SECONDS);
    const all = rules.waiting(state(t));
    eat(t, all[0], "fine");
    expect(left(t)).toBe(LAST_ORDERS_SECONDS);
    t.now += 3000;
    eat(t, all[1], "fine");
    expect(left(t)).toBe(LAST_ORDERS_SECONDS - 3);
    all.slice(2).forEach((id) => eat(t, id, "fine"));
    expect(state(t).phase).toBe("lock");
    expect(left(t)).toBeLessThan(1);
  });

  it("refuses orders from waiters, and notes for guests", () => {
    const t = toMenu(table(2));
    const { waiter, guests } = state(t).tables[0];
    expect(t.move(waiter, { type: "order", path: path(0) }, { quiet: true }).ok).toBe(false);
    expect(t.move(guests[0], { type: "read" }, { quiet: true }).ok).toBe(false);
  });

  it("plays a reveal again from the start if a pause cut into it, but doesn't pay twice", () => {
    const t = toMenu(table(2));
    everybodyEats(t, "old");
    toPhase(t, "lift");
    t.now += 2000;
    t.pause();
    expect(left(t)).toBeCloseTo(LIFT.end, 1);
    t.pass();
    expect(Object.values(state(t).scores).sort()).toEqual([0, 3]);
  });
});

describe("what nobody else may see", () => {
  /** What all screens but `me` are sent. */
  const others = (t: TestTable, me: string) => JSON.stringify([null, ...t.people.map((p) => p.id).filter((id) => id !== me)].map((id) => t.view(id)));

  it("shows the kitchen's note to its waiter and to nobody else until the lids lift", () => {
    for (const n of [2, 3, 8]) {
      const t = table(n);
      const look = () => {
        const { waiter, old, best } = state(t).tables[0];
        expect(view(t, waiter).mine!.note).toEqual({ old, best });
        const before = others(t, waiter);
        state(t).tables[0].old = best;
        state(t).tables[0].best = old;
        expect(others(t, waiter)).toBe(before);
        expect(view(t, waiter).mine!.note).toEqual({ old: best, best: old });
      };
      look();
      toMenu(t);
      look();
      t.pass();
      expect(state(t).phase).toBe("lock");
      look();
      t.pass();
      expect(view(t, null).show!.kitchens[0]).toEqual({ old: state(t).tables[0].old, best: state(t).tables[0].best });
    }
  });

  it("says who has ordered, and not what, not even to the waiter", () => {
    const seen = ([0, 1, 2] as Dish[]).map((dish) => {
      const t = toMenu(table(4));
      const guest = state(t).tables[0].guests[0];
      t.move(guest, { type: "order", path: path(dish) });
      expect(view(t, guest).mine!.order).toBe(dish);
      expect(view(t, null).ordered).toEqual([guest]);
      return others(t, guest);
    });
    expect(new Set(seen).size).toBe(1);
  });
});

describe("real life", () => {
  it("gives somebody who misses two meals no more table, and one again as soon as they tap", () => {
    const t = table(4);
    const lost = "p2";
    const isHere = () => state(t).tables.some((x) => x.waiter === lost || x.guests.includes(lost));
    for (let m = 0; m < 2; m++) {
      expect(isHere()).toBe(true);
      for (const id of rules.waiting(state(t))) if (id !== lost) read(t, id);
      toPhase(t, "sell");
      for (const id of rules.waiting(state(t))) if (id !== lost) eat(t, id, "fine");
      toPhase(t, "seat");
    }
    expect(isHere()).toBe(false);
    expect(view(t, null).away).toEqual([lost]);
    expect(view(t, lost).mine).toMatchObject({ job: null, away: true, note: null });
    // The other three play on, and nobody waits for the empty stool.
    everybodyEats(toMenu(t), "fine");
    expect(state(t).phase).toBe("lock");
    toPhase(t, "lift");
    const had = state(t).scores[lost];
    t.move(lost, { type: "back" });
    toPhase(t, "seat");
    expect(isHere()).toBe(true);
    expect(state(t).scores[lost]).toBe(had);
  });

  it("keeps the kitchen warm when one of two is away: one meal alone is enough, and four minutes are no problem", () => {
    const t = table(2);
    const since = t.now;
    if (rules.waiting(state(t)).includes("p1")) read(t, "p1");
    toPhase(t, "sell");
    if (rules.waiting(state(t)).includes("p1")) eat(t, "p1", "fine");
    toPhase(t, "lift").pass();
    expect(state(t).phase).toBe("hold");
    expect(rules.waiting(state(t))).toEqual(["p2"]);
    const { meal: n } = state(t);
    expect(n).toBe(2);
    expect((t.table.clock!.at - since) / 1000).toBeGreaterThan(240);
    t.now = since + 240_000;
    t.move("p2", { type: "back" });
    expect(state(t)).toMatchObject({ phase: "seat", meal: n });
    expect(state(t).tables).toHaveLength(1);
  });

  it("closes early when nobody comes back", () => {
    const t = table(8);
    for (const p of t.people) t.asleep.add(p.id);
    toPhase(t, "hold");
    expect(state(t).meal).toBe(3);
    toPhase(t, "over");
    expect(t.table.results!.together).toBe("lost");
  });

  it("doesn't wait for a guest who leaves, but still serves what they ordered", () => {
    const t = toMenu(table(4));
    const [a, b] = state(t).tables;
    eat(t, a.guests[0], "old");
    t.leave(a.guests[0]);
    expect(state(t).phase).toBe("sell");
    t.leave(b.guests[0]);
    expect(state(t).phase).toBe("lock");
    toPhase(t, "lift");
    expect(state(t).plates.map((p) => p.guest)).toEqual([a.guests[0]]);
    t.pass();
    expect(state(t).scores[a.waiter]).toBe(3);
    expect(state(t).tables[0]).toMatchObject({ guests: [expect.any(String)] });
    expect(state(t).tables).toHaveLength(1);
  });

  it("doesn't wait for a waiter whose guest has left, and holds nothing against them", () => {
    const t = table(4);
    const [a, b] = state(t).tables;
    t.leave(a.guests[0]);
    expect(rules.waiting(state(t))).toEqual([b.waiter]);
    read(t, b.waiter);
    expect(state(t).open).toBe(true);
    toPhase(t, "sell");
    eat(t, b.guests[0], "fine");
    toPhase(t, "lift");
    expect(state(t).missed[a.waiter] ?? 0).toBe(0);
  });

  it("shows no lid to anybody when there is nothing under one", () => {
    const t = toMenu(table(4));
    for (const { guests } of state(t).tables) t.leave(guests[0]);
    expect(state(t).phase).toBe("lock");
    t.pass();
    expect(state(t)).toMatchObject({ phase: "seat", meal: 2 });
  });

  it("lets a guest order when the waiter has left", () => {
    const t = toMenu(table(3));
    const { waiter, guests } = state(t).tables[0];
    t.leave(waiter);
    guests.forEach((id) => eat(t, id, "best"));
    toPhase(t, "lift").pass();
    expect(guests.map((id) => state(t).scores[id])).toEqual([3, 3]);
  });

  it("brings the bill when only one is left", () => {
    for (const phase of ["seat", "sell", "lift"] as const) {
      const t = table(2);
      if (phase !== "seat") toMenu(t);
      toPhase(t, phase);
      t.leave("p2");
      toPhase(t, "over");
      expect(t.table.results!.places).toHaveLength(2);
    }
  });

  it("gives somebody who arrives late a table at the next meal, and as many points as the last one has", () => {
    const t = table(2);
    meal(t, "best");
    meal(t, "old");
    t.arrive("p9", "Late");
    const low = Math.min(state(t).scores.p1, state(t).scores.p2);
    expect(state(t).scores.p9).toBe(low);
    expect(view(t, "p9").mine).toMatchObject({ job: null, away: false });
    meal(t, "fine");
    expect(state(t).tables.flatMap((x) => [x.waiter, ...x.guests]).sort()).toEqual(["p1", "p2", "p9"]);
    t.play();
    expect(t.table.results!.places).toHaveLength(3);
  });

  it("takes about five minutes, and seven at the very most", () => {
    for (const n of SIZES) {
      const meals = MEALS[n];
      const seats = FIRST_SEAT_SECONDS + SECOND_SEAT_SECONDS + (meals - 2) * SEAT_SECONDS;
      const longest = seats + FIRST_SELL_SECONDS + (meals - 1) * SELL_SECONDS + meals * (LATE_SECONDS + LIFT.end) + 2 * (BOARD_SECONDS + BILL_SECONDS);
      expect(longest / 60, `${n} players`).toBeLessThan(7.1);
      // Four seconds for the note and seventeen until the last order.
      expect((meals * (4 + 17 + LAND_SECONDS + LIFT.end) + 35) / 60, `${n} players`).toBeLessThan(5.6);
    }
  });
});

describe("the end", () => {
  /** A finished table of three with these points and this much fish sold. */
  const end = (scores: number[], sold: number[]) => {
    const t = table(3);
    const s = state(t);
    s.phase = "over";
    s.scores = { p1: scores[0], p2: scores[1], p3: scores[2] };
    s.tally = Object.fromEntries(sold.map((n, i) => [`p${i + 1}`, { ate: 0, sold: n, best: 0 }]));
    const r = rules.results(s, t.info().seats)!;
    return { ...r, places: Object.fromEntries(r.places.map((p) => [p.id, p.place])) };
  };

  it("is won by whoever has the most points", () => {
    expect(end([9, 14, 11], [5, 0, 0])).toMatchObject({ places: { p1: 3, p2: 1, p3: 2 }, headline: "Bo wins with 14" });
  });

  it("goes to whoever sold more fish when two are level, and is shared if that is level too", () => {
    expect(end([14, 14, 11], [2, 3, 9])).toMatchObject({ places: { p1: 2, p2: 1, p3: 3 }, headline: "Level at 14, but Bo sold more fish." });
    expect(end([14, 14, 11], [3, 3, 9])).toMatchObject({ places: { p1: 1, p2: 1, p3: 3 }, headline: "Ana and Bo share it with 14" });
    expect(end([14, 8, 8], [0, 1, 2]).places).toEqual({ p1: 1, p2: 3, p3: 2 });
  });

  it("leaves the last picture up long enough for whoever looks up late", () => {
    expect(end([9, 14, 11], [5, 0, 0]).after).toBeGreaterThan(4);
  });

  it("knows who ate the most old fish and who sold the most", () => {
    const t = table(2);
    const eaten: Record<string, number> = { p1: 0, p2: 0 };
    for (let m = 1; m <= MEALS[2]; m++) {
      const guest = state(t).tables[0].guests[0];
      const what: Fate = guest === "p1" ? "old" : "best";
      if (what === "old") eaten[guest]++;
      everybodyEats(toMenu(t), what);
      toPhase(t, "lift").pass();
      if (state(t).phase === "board") t.pass();
    }
    expect(state(t).phase).toBe("bill");
    expect(view(t, null).bill).toMatchObject({ ate: { ids: ["p1"], n: 4 }, sold: { ids: ["p2"], n: 4 }, best: { ids: ["p2"], n: 4 } });
    expect(eaten).toEqual({ p1: 4, p2: 0 });
  });
});

describe("what the screens say", () => {
  const name = (id: string) => ({ a: "Ana", b: "Bo", c: "Cy", d: "Dee", e: "Eli" })[id] ?? id;

  it("is true of every way a finger can go", () => {
    const k = { old: 0, best: 1 } as const;
    const walks = (n: number): Dish[][] => (n === 0 ? [[]] : walks(n - 1).flatMap((w) => ([0, 1, 2] as Dish[]).filter((d) => d !== w.at(-1)).map((d) => [...w, d])));
    let lines = 0;
    for (const w of [2, 3, 4, 5].flatMap(walks)) {
      const order = w[w.length - 1];
      const stays = w.map((d): Stay => [d, 800]);
      const line = fingerLine("Bo", "ordered", fateOf(order, k), trailOf(stays, k));
      const on = (d: Dish) => w.includes(d);
      if (/a finger on the old fish/.test(line)) expect(on(0) && order !== 0, `${w}: ${line}`).toBe(true);
      if (/a finger on the chef's best/.test(line)) expect(on(1) && order !== 1, `${w}: ${line}`).toBe(true);
      if (/never touched the old fish/.test(line)) expect(on(0), `${w}: ${line}`).toBe(false);
      if (/never touched the chef's best/.test(line)) expect(on(1), `${w}: ${line}`).toBe(false);
      if (/all three/.test(line)) expect(on(0) && on(1) && on(2), `${w}: ${line}`).toBe(true);
      if (/came back/.test(line)) expect(w.slice(0, -1).includes(order) && order === 0, `${w}: ${line}`).toBe(true);
      expect(line).not.toMatch(/undefined|straight for it/);
      lines++;
    }
    expect(lines).toBe(6 + 12 + 24 + 48);
    // The moment the game is for: left it, and came back for it.
    expect(fingerLine("Bo", "ordered", "old", trailOf([[0, 900], [2, 700], [0, 2300]], k))).toBe("Bo had left it. Bo came back for it.");
    expect(fingerLine("You", "late", "fine", trailOf([[2, 500]], k))).toBe("Time was up. You get what your finger was on.");
    expect(fingerLine("Bo", "kitchen", "old", trailOf([], k))).toBe("Bo ordered nothing. The kitchen has fish.");
  });

  it("tells the guest the next thing to do, and is right about when an order is on its way", () => {
    const at = (path: Stay[], down: boolean) => hintLine(looksOf(path), down);
    expect(at([], false)).toBe("Ask first. Then point.");
    expect(at([[0, 2900]], true)).toBe("Now point at another one.");
    expect(at([[0, 2900], [1, 20]], true)).toBe("Ordering. Lift to stop.");
    expect(at([[0, 2900], [1, 400]], false)).toBe("Hold one to order it.");
    // Back on the first one: it has been left once, so now it can be ordered.
    expect(at([[0, 2900], [1, 400], [0, 20]], true)).toBe("Ordering. Lift to stop.");
  });

  it("says where to look, and who has to get up", () => {
    const stools = ["a", "b", "c", "d"];
    const seen = (me: string) => Object.fromEntries(stools.filter((x) => x !== me).map((x) => [x, whereIs(stools, me, x)]));
    expect(mates(["a", "c"], seen("b"), name)).toBe("Ana on your left and Cy on your right");
    expect(mates(["c"], seen("a"), name)).toBe("Cy, two to your right");
    expect(walkLine(["a", "c"], seen("b"), name)).toBeNull();
    expect(walkLine(["a"], seen("d"), name)).toBe("If Ana isn't right beside you, get up. Waiters walk.");
    // Then they swap jobs, and whoever walked is standing there already.
    expect(walkLine(["d"], seen("a"), name, true)).toBeNull();
  });

  it("says so when somebody has gone home", () => {
    expect(hasLeft(["Ana"])).toBe("Ana has left.");
    expect(hasLeft(["Ana", "Bo"])).toBe("Ana and Bo have left.");
  });

  it("writes a true bill for nobody, for one, for some and for everybody", () => {
    const of = (ate: number[], sold: number[]) => {
      const ids = ["a", "b", "c", "d", "e"].slice(0, ate.length);
      const tally: Record<string, Tally> = Object.fromEntries(ids.map((id, i) => [id, { ate: ate[i], sold: sold[i], best: 0 }]));
      return billLines(billOf(tally, ids), ids, name);
    };
    expect(of([0, 0], [0, 0])).toEqual(["Nobody ate any old fish. The kitchen still has it.", "Nobody sold any."]);
    expect(of([3, 1], [1, 3])).toEqual(["Ana ate the old fish 3 times.", "Bo sold it 3 times."]);
    expect(of([1, 1], [1, 1])).toEqual(["Both ate the old fish once each.", "Both sold it once each."]);
    expect(of([2, 2, 0], [0, 0, 4])).toEqual(["Ana and Bo ate the old fish twice each.", "Cy sold it 4 times."]);
    expect(of([1, 1, 1], [1, 1, 1])).toEqual(["Everybody ate the old fish once each.", "Everybody sold it once each."]);
    expect(of([1, 1, 1, 1, 0], [0, 0, 0, 0, 4])[0]).toBe("4 people ate the old fish once each.");
  });
});

/**
 * People with habits, not perfect players. A face says something (honest, acted
 * or stony), somebody reads it with a lot of noise, and the last kind of person
 * remembers what the other one did and goes by that. Fails if the numbers in
 * engine.ts are changed so that not thinking pays.
 */
describe("the numbers", () => {
  type Habit = "coin" | "trusts" | "suspects" | "honest" | "learns";
  const HABITS: readonly Habit[] = ["coin", "trusts", "suspects", "honest", "learns"];

  function evening(who: readonly Habit[], rng: () => number): number[] {
    const n = who.length;
    const row = who.map((_, i) => String(i));
    const scores = who.map(() => 0);
    /** How often this waiter's face was honest with this guest, and which way the guest went by it. */
    const honest: Record<string, number> = {};
    const believed: Record<string, number> = {};
    const noise = () => (rng() + rng() + rng() + rng() - 2) * 1.3;
    for (let m = 1; m <= MEALS[n]; m++) {
      const times = m > MEALS[n] - lastMeals(n) ? LAST_TIMES : 1;
      for (const { waiter, guests } of planned(row, m))
        for (const guest of guests) {
          const key = waiter + guest;
          const [w, g] = [who[+waiter], who[+guest]];
          const act = w === "coin" ? 0 : w === "suspects" ? -0.7 : w === "learns" ? (rng() < 0.3 ? pickOne([1, 0, -1], rng) : -Math.sign(believed[key] ?? 0)) : 1;
          // 0 is the old fish, 1 the chef's best. How hopeful the waiter looks over each.
          const hope = [act * 0.6 + noise(), -act * 0.6 + noise(), noise()];
          const trust = g === "trusts" || g === "honest" ? 1 : g === "suspects" ? -1 : g === "learns" ? Math.sign(honest[key] ?? 0) : 0;
          let dish = trust ? hope.map((h, d) => [h * trust, d]).reduce((a, b) => (b[0] < a[0] ? b : a))[1] : randInt(rng, 3);
          // Two honest people tell each other.
          if (w === "honest" && g === "honest") dish = 1;
          const fate = fateOf(dish as Dish, { old: 0, best: 1 });
          scores[+guest] += PAY[fate].guest * times;
          scores[+waiter] += PAY[fate].waiter * times;
          honest[key] = (honest[key] ?? 0) + Math.sign(hope[0] - hope[1]);
          believed[key] = (believed[key] ?? 0) + (hope[dish] === Math.min(...hope) ? 1 : -0.5);
        }
    }
    return scores;
  }
  const shares = (scores: readonly number[]) => {
    const best = Math.max(...scores);
    const n = scores.filter((x) => x === best).length;
    return scores.map((x) => (x === best ? 1 / n : 0));
  };

  it("reward whoever gets to know the other one, and no habit", () => {
    const rng = seededRng(11);
    for (const n of [2, 3, 4, 6, 8]) {
      const won = Object.fromEntries(HABITS.map((h) => [h, 0]));
      const played = Object.fromEntries(HABITS.map((h) => [h, 0]));
      for (let i = 0; i < 9000 / n; i++) {
        const who = Array.from({ length: n }, () => pickOne(HABITS, rng));
        shares(evening(who, rng)).forEach((x, j) => {
          won[who[j]] += x * n;
          played[who[j]]++;
        });
      }
      // 1 is a fair share of the wins.
      const share = (h: Habit) => won[h] / played[h];
      for (const h of HABITS) if (h !== "learns") expect(share(h), `${h} at ${n}`).toBeLessThan(1.25);
      for (const h of HABITS) if (h !== "learns") expect(share("learns"), `learning against ${h} at ${n}`).toBeGreaterThan(share(h));
    }
  });

  it("don't pay two friends who tell each other the truth all evening", () => {
    const rng = seededRng(12);
    let won = 0;
    for (let i = 0; i < 1500; i++) {
      const s = shares(evening(["honest", "honest", "coin", "learns"], rng));
      won += s[0] + s[1];
    }
    // Two of four: half would be fair.
    expect(won / 1500).toBeLessThan(0.55);
    // The reason: a table earns the same together, whether the guest is happy or the waiter.
    expect(PAY.old.guest + PAY.old.waiter).toBe(PAY.best.guest + PAY.best.waiter);
    expect(PAY.fine.guest + PAY.fine.waiter).toBeLessThanOrEqual(PAY.best.guest + PAY.best.waiter);
  });

  it("leave the last round something to decide, and give every stool the same chance", () => {
    const rng = seededRng(13);
    for (const n of [2, 4, 5, 8]) {
      const seats = Array.from({ length: n }, () => 0);
      const games = 1500;
      for (let i = 0; i < games; i++) shares(evening(Array.from({ length: n }, () => "coin" as const), rng)).forEach((x, j) => (seats[j] += x / games));
      for (const x of seats) expect(x * n, `${n} players`).toBeGreaterThan(0.8);
    }
    const all = MEALS[4] - lastMeals(4) + lastMeals(4) * LAST_TIMES;
    expect((lastMeals(4) * LAST_TIMES) / all).toBeGreaterThan(0.35);
  });
});
