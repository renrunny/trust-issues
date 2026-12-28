import { describe, expect, it } from "vitest";
import { seededRng, type Rng } from "@/game/rng";
import { reachOf } from "@/games/your-problem/cargo";
import {
  deal,
  doomed,
  dread,
  dropSeconds,
  FALL_SECONDS,
  falling,
  FINALE,
  freshTower,
  land,
  LAST_PAIR,
  LAST_TIMES,
  lastDown,
  LEAN_SECONDS,
  leftOf,
  letGo,
  LIMIT,
  LOCK_SECONDS,
  PAIRS,
  poseOf,
  PULL,
  push,
  REACH,
  resolve,
  rightOf,
  ROUNDS,
  SHOW,
  slid,
  swingAt,
  swingOf,
  weightOf,
  type Drop,
  type Layer,
  type Pair,
  type Piece,
  type Round,
  type Show,
  type Tower,
} from "@/games/your-problem/engine";
import meta from "@/games/your-problem/meta";
import { doingAt, leanAt, leanIn, sidesOf, type Turn } from "@/games/your-problem/play";
import rules, { type Move, type State, type View } from "@/games/your-problem/rules";
import { dropAt, fallOf, hitsOf, LAST, onStage, planOf, scaleOf, slideAt, thingFalls, WIDE } from "@/games/your-problem/stage";
import { thing, THINGS } from "@/games/your-problem/things";
import { ask, headline, nextUp, things, told, toldLast, worth } from "@/games/your-problem/told";
import type { Seat } from "@/hub/contract";
import { TestTable } from "../hub/harness";

/* ------------------------------------------------------------------ */
/* Tools                                                               */
/* ------------------------------------------------------------------ */

const table = (people: number, seed = 5) => new TestTable(meta, rules, { people, seed, pocket: true });
const state = (t: TestTable) => t.table.state as State;
const seen = (t: TestTable, me: string | null) => t.view(me).view as View;
const left = (t: TestTable) => (t.table.clock!.at - t.now) / 1000;

/** The first second at which the hook hangs over `x`. */
function when(s: State, x: number): number {
  for (let t = 0; t < dropSeconds(s.round); t += 0.002) if (Math.abs(swingAt(s.swing, t) - x) < 0.01) return t;
  throw new Error(`the hook never gets to ${x}`);
}
const drop = (t: TestTable, me: string, x = 0, i: 0 | 1 = 0) => t.move(me, { type: "drop", i, at: when(state(t), x) } satisfies Move);
/** Everybody who is waited for lets go over the middle. */
const all = (t: TestTable, x = 0) => {
  for (const id of rules.waiting(state(t))) if (!t.asleep.has(id)) drop(t, id, x);
};
const toRound = (t: TestTable, n: number, x = 0) => {
  while (state(t).round < n || state(t).phase !== "drop") {
    if (state(t).phase === "drop") all(t, x);
    if (state(t).round < n || state(t).phase !== "drop") t.pass();
  }
};
/** Puts a tower in front of somebody. */
const give = (t: TestTable, id: string, tower: Partial<Tower>) => Object.assign(state(t).towers[id], tower);

const plain = (w: number): Piece => ({ id: THINGS.find((x) => x.w === w)!.id });
const hand = (a: number, b: number): Pair => [plain(a), plain(b)];
const pile = (n: number): Layer[] => Array.from({ length: n }, () => ({ ...plain(1), x: 0 }));
const tower = (n: number, lean: number, from: string | null): Tower => ({ layers: pile(n), lean, from });
/** One round for a, b and c, who sit in that order. Everybody holds a 2 and a 4 and drops the 2 dead center. */
const round = (over: Partial<Round> = {}): Show => {
  const row = over.row ?? ["a", "b", "c"];
  const each = <T,>(f: (id: string) => T) => Object.fromEntries(row.map((id) => [id, f(id)]));
  return resolve({ round: 3, row, towers: { ...each((id) => tower(2, 0, leftOf(row, id))), ...over.towers }, hands: { ...each(() => hand(2, 4)), ...over.hands }, drops: over.drops ?? each(() => ({ i: 0 as const, x: 0 })), away: over.away ?? [], ...(over.round ? { round: over.round } : {}) });
};

/* ------------------------------------------------------------------ */
/* The rules in words                                                  */
/* ------------------------------------------------------------------ */

describe("a drop", () => {
  it("scores the weight of the thing if the tower stands", () => {
    const s = round({ drops: { a: { i: 0, x: 0 }, b: { i: 1, x: 0 }, c: { i: 1, x: 0 } } });
    expect(s.gained).toEqual({ a: 2, b: 4, c: 4 });
  });

  it("leans the tower more the heavier the thing is and the further from the middle it lands", () => {
    expect(push(plain(4), 0.5)).toBe(4 * push(plain(1), 0.5));
    expect(push(plain(2), 1)).toBe(2 * push(plain(2), 0.5));
    expect(push(plain(3), -0.4)).toBe(-push(plain(3), 0.4));
    expect(push(plain(4), 0)).toBe(0);
    expect(land({ layers: [], lean: -3 }, plain(2), 1).lean).toBe(-3 + 2 * PULL);
  });

  it("past the edge of the tray scores nothing and leaves the tower as it was", () => {
    const s = round({ drops: { a: { i: 1, x: 1.1 }, b: { i: 1, x: -1.01 }, c: { i: 1, x: 1 } } });
    expect(s.outcomes.a).toMatchObject({ how: "miss", points: 0, lean: 0 });
    expect(s.outcomes.a.layers).toHaveLength(2);
    expect(s.outcomes.b.how).toBe("miss");
    expect(s.outcomes.c.how).toBe("drop");
  });

  it("can't go wrong in the first round, whatever is dropped wherever", () => {
    for (let seed = 1; seed <= 30; seed++)
      for (const [pair] of Object.values(deal(["a", "b"], seededRng(seed)))) for (const piece of pair) for (const x of [-1, 1]) expect(falling(land(freshTower(), piece, x).lean)).toBe(false);
  });
});

describe("the slide", () => {
  it("takes every tower one seat to the right, and from the right end to the left end", () => {
    const s = round({ towers: { a: tower(1, 0, "c"), b: tower(2, 0, "a"), c: tower(3, 0, "b") } });
    expect(Object.fromEntries(Object.entries(s.next).map(([id, t]) => [id, [t.layers.length, t.from]]))).toEqual({ b: [2, "a"], c: [3, "b"], a: [4, "c"] });
  });

  it("makes every tower lean further, but never so far that something heavy couldn't save it", () => {
    expect(slid(10)).toBeGreaterThan(13);
    expect(slid(-10)).toBe(-slid(10));
    const worst = { layers: pile(5), lean: slid(LIMIT) };
    for (const w of [3, 4]) expect(doomed(worst, hand(1, w))).toBe(false);
    expect(doomed(worst, hand(2, 2))).toBe(true);
    const s = round({ drops: { a: { i: 0, x: 1 }, b: { i: 0, x: 0 }, c: { i: 0, x: 0 } } });
    expect(s.next.b.lean).toBe(slid(2 * PULL));
  });

  it("can bring somebody a tower that will fall unless they pull it back", () => {
    const s = round({ towers: { a: tower(4, 14, "c") } });
    expect(s.outcomes.a.fell).toBe(false);
    expect(falling(s.next.b.lean)).toBe(true);
    // Nobody is told off for the slide itself: it only falls when the creaking stops.
    expect(s.finale).toBeNull();
  });
});

describe("a tower that comes down", () => {
  it("pays whoever sent it a point for every thing in it, and nothing for the last drop", () => {
    const s = round({ towers: { b: tower(5, 25, "a") } });
    expect(s.outcomes.b).toMatchObject({ fell: true, points: 0, pot: 6, to: "a" });
    expect(s.gained).toEqual({ a: 2 + 6, b: 0, c: 2 });
  });

  it("pays the sender also when the other one did it all by themselves", () => {
    const s = round({ towers: { b: tower(3, 10, "a") }, drops: { a: { i: 0, x: 0 }, b: { i: 1, x: 0.9 }, c: { i: 0, x: 0 } } });
    expect(s.outcomes.b).toMatchObject({ wasFalling: false, fell: true, pot: 4, to: "a" });
  });

  it("pays nobody if it came from the waiter, or from somebody who has left", () => {
    expect(round({ towers: { b: tower(5, 25, null) } }).gained).toEqual({ a: 2, b: 0, c: 2 });
    const s = round({ towers: { b: tower(5, 25, "gone") } });
    expect(s.gained).toEqual({ a: 2, b: 0, c: 2 });
    expect(s.outcomes.b).toMatchObject({ pot: 0, to: null });
  });

  it("leaves an empty tray, and that is what the neighbor gets", () => {
    const s = round({ towers: { b: tower(5, 25, "a") } });
    expect(s.next.c).toEqual({ layers: [], lean: 0, from: "b" });
  });

  it("falls exactly when it leans further than the limit", () => {
    expect(falling(LIMIT)).toBe(false);
    expect(falling(-LIMIT - 0.1)).toBe(true);
  });
});

describe("a tower that is saved", () => {
  const pulled = { a: { i: 0, x: 0 }, b: { i: 1, x: -0.8 }, c: { i: 0, x: 0 } } as const;

  it("pays the same point for every thing in it, but to whoever saved it", () => {
    const s = round({ towers: { b: tower(5, 20, "a") }, drops: pulled });
    expect(s.outcomes.b).toMatchObject({ wasFalling: true, fell: false, saved: true, points: 4, pot: 6, to: "b" });
    expect(s.gained).toEqual({ a: 2, b: 4 + 6, c: 2 });
  });

  it("pays also if nobody is left to be annoyed about it", () => {
    for (const from of [null, "gone"]) expect(round({ towers: { b: tower(5, 20, from) }, drops: pulled }).gained.b).toBe(10);
  });

  it("can't be, if both things are too light for it, and then nobody is told to try", () => {
    const t = { layers: pile(5), lean: LIMIT + 2 * PULL + 0.1 };
    expect(doomed(t, hand(1, 2))).toBe(true);
    expect(doomed({ ...t, lean: -t.lean }, hand(2, 1))).toBe(true);
    expect(doomed(t, hand(1, 3))).toBe(false);
    expect(doomed({ ...t, lean: LIMIT }, hand(1, 1))).toBe(false);
    for (const [i, x] of [[0, -1], [1, -1], [1, 0]] as const) expect(round({ towers: { b: { ...t, from: "a" } }, hands: { b: hand(1, 2) }, drops: { b: { i, x } } }).outcomes.b.fell).toBe(true);
  });

  it("is only saved if it was coming down", () => {
    expect(round({ towers: { b: tower(5, LIMIT, "a") }, drops: pulled }).outcomes.b).toMatchObject({ saved: false, pot: 0, to: null });
  });
});

describe("the last round", () => {
  it("counts everything double", () => {
    const s = round({ round: ROUNDS, towers: { b: tower(5, 25, "a"), c: tower(5, 20, "b") }, drops: { a: { i: 1, x: 0 }, b: { i: 0, x: 0 }, c: { i: 1, x: -0.8 } } });
    expect(s.times).toBe(2);
    expect(s.outcomes.a.points).toBe(8);
    expect(s.outcomes.b).toMatchObject({ pot: 12, to: "a" });
    expect(s.outcomes.c).toMatchObject({ pot: 12, to: "c" });
  });

  it("slides the towers once more, and what leans too far then falls at once and pays its sender", () => {
    const s = round({ round: ROUNDS, towers: { a: tower(4, 14, "c") } });
    expect(s.outcomes.a.fell).toBe(false);
    expect(s.finale!.b).toMatchObject({ fell: true, pot: 10, to: "a" });
    expect(s.finale!.c.fell).toBe(false);
    expect(s.gained).toEqual({ a: 4 + 10, b: 4, c: 4 });
  });

  it("gives everybody the same two weights", () => {
    for (const d of Object.values(deal(["a", "b", "c"], seededRng(3)))) expect(d[ROUNDS - 1].map(weightOf).sort()).toEqual([...LAST_PAIR].sort());
  });
});

describe("the deal", () => {
  it("is the same eight pairs of weights for everybody, in another order", () => {
    const key = (p: readonly number[]) => [...p].sort().join("");
    const want = [...PAIRS, LAST_PAIR].map(key).sort();
    expect(want).toHaveLength(ROUNDS);
    for (let seed = 1; seed <= 20; seed++) for (const d of Object.values(deal(["a", "b", "c", "d", "e", "f", "g", "h"], seededRng(seed)))) expect(d.map((p) => key(p.map(weightOf))).sort()).toEqual(want);
  });

  it("never puts the same thing into both hands", () => {
    for (let seed = 1; seed <= 40; seed++) for (const d of Object.values(deal(["a", "b", "c", "d", "e", "f", "g", "h"], seededRng(seed)))) for (const [a, b] of d) expect(a.id).not.toBe(b.id);
  });
});

describe("the show", () => {
  it("doesn't decide anything before the last thing has landed and the tower has settled", () => {
    expect(SHOW.tip).toBeGreaterThanOrEqual(FALL_SECONDS + LEAN_SECONDS);
    expect(LOCK_SECONDS + SHOW.tip).toBeGreaterThan(3);
    // Words must not give away the picture. The held beat before the last thing is the joke, and then people need a moment to shout.
    for (let n = 2; n <= ROUNDS; n++) {
      const { hits, last } = hitsOf(pile(n));
      expect(hits[last]).toBe(LAST);
      expect(LAST - Math.max(...hits.filter((_, i) => i !== last)), `${n} things`).toBeGreaterThan(0.5);
    }
    for (const words of [SHOW.tell - SHOW.tip, FINALE.tellFall - FINALE.fall]) expect(words - LAST).toBeGreaterThan(0.35);
    for (const times of [Object.values(SHOW), Object.values(FINALE)]) expect(times).toEqual([...times].sort((a, b) => a - b));
  });

  it("keeps the lightest thing for last, and the top one of those", () => {
    expect(lastDown([{ ...plain(1), x: 0 }, { ...plain(4), x: 0 }, { ...plain(1), x: 0 }, { ...plain(2), x: 0 }])).toBe(2);
    expect(lastDown([{ ...plain(3), x: 0 }])).toBe(0);
  });
});

describe("the hook", () => {
  it("drops the thing in the same place on the phone and in the rules", () => {
    const t = table(2);
    for (const [me, at] of [["p1", 3.217], ["p2", 99]] as const) {
      t.move(me, { type: "drop", i: 1, at: Math.min(at, 60) });
      const x = state(t).phase === "show" ? state(t).show!.outcomes[me].x : state(t).drops[me].x;
      expect(x).toBe(letGo(state(t).swing, 1, at));
    }
  });

  it("swings the same way for everybody, past both edges of the tray, and faster every round", () => {
    const rng = seededRng(1);
    const swings = Array.from({ length: ROUNDS }, (_, i) => swingOf(i + 1, rng));
    for (let i = 1; i < ROUNDS; i++) expect(swings[i].period).toBeLessThan(swings[i - 1].period);
    const xs = Array.from({ length: 300 }, (_, i) => swingAt(swings[0], i / 100));
    expect(Math.max(...xs)).toBeCloseTo(REACH, 1);
    expect(Math.min(...xs)).toBeCloseTo(-REACH, 1);
    const t = table(3);
    expect(["p1", "p2", "p3", null].map((id) => JSON.stringify(seen(t, id).swing))).toEqual(Array(4).fill(JSON.stringify(state(t).swing)));
  });

  it("goes past every place on the tray at least twice before the time is up, in every round", () => {
    for (let r = 1; r <= ROUNDS; r++) expect(dropSeconds(r) / swingOf(r, seededRng(r)).period).toBeGreaterThan(3);
  });
});

/* ------------------------------------------------------------------ */
/* At the bar                                                          */
/* ------------------------------------------------------------------ */

describe("a game", () => {
  it("has eight drops for everybody, takes about two minutes, and pays when the show is over", () => {
    const t = table(4);
    const start = t.now;
    all(t);
    expect(state(t).phase).toBe("show");
    const { gained } = state(t).show!;
    expect(rules.scores!(state(t))).toEqual({ p1: 0, p2: 0, p3: 0, p4: 0 });
    t.pass();
    expect(rules.scores!(state(t))).toEqual(gained);
    let drops = 4;
    while (!t.over) {
      drops += rules.waiting(state(t)).length;
      t.now += state(t).phase === "drop" ? 5000 : 0;
      all(t);
      t.pass();
    }
    expect(drops).toBe(4 * ROUNDS);
    expect((t.now - start) / 1000).toBeGreaterThan(80);
    expect((t.now - start) / 1000).toBeLessThan(120);
  });

  it("never takes much longer than two minutes, even if everybody is always late", () => {
    const seconds = Array.from({ length: ROUNDS }, (_, i) => dropSeconds(i + 1) + LOCK_SECONDS + (i + 1 === ROUNDS ? FINALE.end : SHOW.end)).reduce((a, b) => a + b);
    expect(seconds).toBeLessThan(155);
  });

  it("puts the thing down where the hook hung when the thumb came down, however late the news arrives", () => {
    const t = table(2);
    const at = when(state(t), 0.5);
    t.now += (dropSeconds(1) + 1) * 1000;
    drop(t, "p2");
    // The bell has gone, and p1's tap is still on its way.
    t.now = t.table.clock!.at;
    t.pass();
    expect(state(t).phase).toBe("lock");
    expect(t.step).toBe("drop:1");
    t.now += 1000;
    t.move("p1", { type: "drop", i: 1, at });
    expect(state(t).phase).toBe("show");
    expect(state(t).show!.outcomes.p1).toMatchObject({ how: "drop" });
    expect(state(t).show!.outcomes.p1.x).toBeCloseTo(0.5, 1);
  });

  it("takes a tap after the bell for one at the bell, and none at all once the creaking has been decided", () => {
    const t = table(2);
    t.pass();
    t.move("p1", { type: "drop", i: 0, at: 55 });
    expect(state(t).drops.p1.x).toBeCloseTo(swingAt(state(t).swing, dropSeconds(1)), 2);
    t.pass();
    expect(state(t).phase).toBe("show");
    expect(t.move("p2", { type: "drop", i: 0, at: 1 }, { step: "drop:1", quiet: true })).toMatchObject({ ok: false, code: "stale" });
    expect(t.move("p2", { type: "drop", i: 0, at: 1 }, { quiet: true })).toMatchObject({ ok: false, code: "invalid" });
  });

  it("lets nobody drop twice, and nothing they don't hold", () => {
    const t = table(2);
    drop(t, "p1");
    expect(t.move("p1", { type: "drop", i: 1, at: 1 }, { quiet: true })).toMatchObject({ ok: false });
    for (const move of [{ type: "drop", i: 2, at: 1 }, { type: "drop", i: 0 }, { type: "drop", i: 0, at: -1 }, { type: "drop", i: 0, at: Infinity }]) expect(t.move("p2", move, { quiet: true })).toMatchObject({ ok: false });
  });

  it("goes on as soon as everybody has let go", () => {
    const t = table(3);
    t.now += 3000;
    drop(t, "p1");
    drop(t, "p2");
    expect(rules.waiting(state(t))).toEqual(["p3"]);
    drop(t, "p3");
    expect(state(t).phase).toBe("show");
    expect(left(t)).toBeCloseTo(SHOW.end, 1);
  });

  it("swaps two towers back and forth between two people", () => {
    const t = table(2);
    drop(t, "p1", 0.4);
    drop(t, "p2", -0.4);
    const { outcomes } = state(t).show!;
    t.pass();
    expect(state(t).towers.p2.layers).toEqual(outcomes.p1.layers);
    expect(state(t).towers.p1.layers).toEqual(outcomes.p2.layers);
    expect([state(t).towers.p1.from, state(t).towers.p2.from]).toEqual(["p2", "p1"]);
    toRound(t, 3);
    expect(state(t).towers.p1.layers[0]).toEqual(outcomes.p1.layers[0]);
  });

  it("moves eight towers at once", () => {
    const t = table(8);
    all(t);
    t.pass();
    for (let i = 1; i <= 8; i++) expect(state(t).towers[`p${i}`].from).toBe(`p${i === 1 ? 8 : i - 1}`);
  });

  it("draws the same tower before and after it has crossed over", () => {
    const layers: Layer[] = [
      { id: "piano", x: 0.6 },
      { id: "goose", x: -0.9 },
      { id: "feather", x: 0.1 },
    ];
    const [here, there] = [poseOf(layers, 12), poseOf(JSON.parse(JSON.stringify(layers)), 12)];
    expect(there).toEqual(here);
    expect(here.trays).toHaveLength(4);
    expect(here.things).toHaveLength(3);
    // Leaning right, every tray is further right than the one below, and turned a little more.
    for (let i = 1; i < 4; i++) {
      expect(here.trays[i].x).toBeGreaterThan(here.trays[i - 1].x);
      expect(here.trays[i].turn).toBeGreaterThan(here.trays[i - 1].turn);
    }
    expect(here.trays[3].turn).toBe(12);
    expect(poseOf([], 0).trays).toEqual([{ x: 0, y: 0, turn: 0 }]);
    // Eight of the tallest things, leaning as far as any tower ever does, still fit on a phone.
    const tall = THINGS.reduce((a, b) => (b.tall > a.tall ? b : a)).id;
    const top = poseOf(Array.from({ length: ROUNDS }, () => ({ id: tall, x: 0 })), slid(LIMIT)).trays[ROUNDS];
    expect(top.y).toBeLessThan(7.7);
    expect(top.x).toBeLessThan(2.8);
  });

  it("shows on a face when a tower will be coming down on the next phone", () => {
    for (let lean = 0; lean <= 30; lean += 0.5) {
      const d = dread({ lean });
      expect(d === 4).toBe(falling(lean));
      if (d < 4) expect(d >= 2).toBe(falling(slid(lean)));
    }
  });
});

describe("somebody who isn't there", () => {
  it("gets the lighter thing put down by the waiter, dead center and for no points, and the tower goes on", () => {
    const s = round({ drops: { a: { i: 0, x: 0 }, c: { i: 0, x: 0 } }, towers: { b: tower(3, 6, "a") } });
    expect(s.outcomes.b).toMatchObject({ how: "waiter", x: 0, lean: 6, points: 0, fell: false });
    expect(weightOf(s.outcomes.b.piece)).toBe(2);
    expect(s.next.c).toMatchObject({ lean: slid(6), from: null });
    expect(s.gained.b).toBe(0);
  });

  it("can still be hit for as long as the table waits for them, and saves nothing by not tapping", () => {
    expect(round({ drops: { a: { i: 0, x: 0 }, c: { i: 0, x: 0 } }, towers: { b: tower(3, 20, "a") } }).gained).toEqual({ a: 6, b: 0, c: 2 });
  });

  it("can't be hit once they are away: the waiter straightens their tower, in the last slide too", () => {
    const s = round({ round: ROUNDS, away: ["b"], drops: { a: { i: 0, x: 0.9 }, c: { i: 0, x: 0 } }, towers: { a: tower(4, 8, "c"), b: tower(3, 20, "a") } });
    expect(s.outcomes.b).toMatchObject({ how: "held", lean: 0, fell: false, pot: 0 });
    expect(s.next.c).toMatchObject({ lean: 0, from: null });
    expect(falling(s.next.b.lean)).toBe(true);
    expect(s.finale!.b).toMatchObject({ held: true, fell: false, pot: 0, to: null });
    expect(s.gained.a).toBe(4);
  });

  it("isn't waited for any more after two rounds, or with a phone that is asleep, until they tap again", () => {
    const t = table(3);
    for (const r of [1, 2]) {
      expect(state(t).away).toEqual([]);
      drop(t, "p1");
      drop(t, "p2");
      expect(rules.waiting(state(t))).toEqual(["p3"]);
      while (state(t).round === r) t.pass();
    }
    expect(state(t).away).toEqual(["p3"]);
    drop(t, "p1");
    drop(t, "p2");
    expect(state(t).phase).toBe("show");
    t.pass();
    // Back from the restroom: in at once.
    drop(t, "p3");
    expect(state(t).away).toEqual([]);
    all(t);
    expect(state(t).show!.outcomes.p3).toMatchObject({ how: "drop" });
    t.asleep.add("p1");
    t.now += 20_000;
    t.pass();
    expect(state(t).away).toEqual(["p1"]);
  });

  it("scores nothing with a phone that lies on the bar all evening", () => {
    const t = table(4, 9);
    t.asleep.add("p2");
    t.play();
    expect(t.table.results!.places.find((p) => p.id === "p2")!.score).toBe(0);
  });

  it("takes their tower along when they leave, and the row closes up", () => {
    const t = table(4);
    toRound(t, 3);
    give(t, "p3", { lean: 25, layers: pile(4) });
    drop(t, "p1");
    t.leave("p2");
    expect(state(t).row).toEqual(["p1", "p3", "p4"]);
    expect(seen(t, "p1").mine!.right).toBe("p3");
    drop(t, "p3");
    expect(rules.waiting(state(t))).toEqual(["p4"]);
    drop(t, "p4");
    // p2 had sent it, and p2 is on the way home.
    expect(state(t).show!.outcomes.p3).toMatchObject({ fell: true, from: null, pot: 0 });
    t.play();
    expect(t.table.results!.places).toHaveLength(4);
  });

  it("ends the round when the only one it was waiting for leaves", () => {
    const t = table(3);
    drop(t, "p1");
    drop(t, "p2");
    t.leave("p3");
    expect(state(t).phase).toBe("show");
    expect(Object.keys(state(t).show!.outcomes)).toEqual(["p1", "p2"]);
  });

  it("ends the game with the points as they are when only one is left", () => {
    const t = table(2);
    toRound(t, 4);
    const scores = { ...state(t).scores };
    t.leave("p2");
    expect(t.over).toBe(true);
    expect(state(t).scores).toEqual(scores);
    const u = table(2);
    all(u);
    u.leave("p2");
    expect(u.over).toBe(false);
    u.pass();
    expect(u.over).toBe(true);
    expect(state(u).scores.p1).toBeGreaterThan(0);
  });

  it("gets a fresh tray when they come back", () => {
    const t = table(3);
    toRound(t, 2);
    t.leave("p2");
    const s = state(t);
    const seats = t.info().seats.map((x) => ({ ...x, gone: false }));
    const back = rules.roster!(structuredClone(s), { ...t.info(), seats, rng: seededRng(1), seen: {}, markSeen: () => {}, timer: () => {} });
    expect(back.row).toEqual(["p1", "p2", "p3"]);
    expect(back.towers.p2).toEqual(freshTower());
    expect(rules.view(back, "p2", { ...t.info(), seats }).mine!.hand).toEqual(s.deal.p2[1]);
  });

  it("can't be robbed with the Skip button: the waiter holds the tower of whoever hadn't let go yet", () => {
    for (const twice of [false, true]) {
      const t = table(2);
      toRound(t, 3);
      give(t, "p2", { layers: pile(3), lean: 22 });
      drop(t, "p1");
      t.now += 1000;
      t.skip();
      if (twice) t.skip();
      else t.pass();
      expect(state(t).show!.outcomes.p2).toMatchObject({ how: "held", fell: false });
      expect(state(t).show!.gained.p1).toBe(state(t).show!.outcomes.p1.points);
    }
    // When the time is really up, it falls.
    const t = table(2);
    toRound(t, 3);
    give(t, "p2", { layers: pile(3), lean: 22 });
    drop(t, "p1");
    t.pass();
    t.pass();
    expect(state(t).show!.outcomes.p2).toMatchObject({ how: "waiter", fell: true, pot: 4, to: "p1" });
  });

  it("spoils nothing for the others, whatever happens: naps, pauses, skips, late and double taps, people leaving", () => {
    for (let seed = 1; seed <= 25; seed++) {
      const t = table(2 + (seed % 7), seed);
      const rng = seededRng(seed * 7);
      const who = (id: string) => t.info().seats.find((x) => x.id === id)!.name;
      const start = t.now;
      let [paused, before, last] = [0, { ...state(t).scores }, null as { move: Move; me: string; step: string } | null];
      for (let i = 0; !t.over; i++) {
        expect(i, t.step).toBeLessThan(2000);
        const me = `p${1 + Math.floor(rng() * t.people.length)}`;
        const dice = rng();
        const move = { type: "drop", i: rng() < 0.5 ? 0 : 1, at: rng() * 20 } satisfies Move;
        if (dice < 0.45 && !t.asleep.has(me) && !t.people.find((p) => p.id === me)!.gone) {
          if (t.move(me, move, { quiet: true, tag: `m${i}` }).ok) last = { move, me, step: t.step };
        } else if (dice < 0.5 && last) {
          // The same news again, or news from a round that is over.
          const [was, had] = [JSON.stringify(state(t).drops), last.step === t.step];
          t.move(last.me, last.move, { quiet: true, step: last.step, tag: `again${i}` });
          if (had && state(t).phase !== "show") expect(JSON.stringify(state(t).drops)).toBe(was);
        } else if (dice < 0.55) t.asleep[t.asleep.has(me) ? "delete" : "add"](me);
        else if (dice < 0.57) {
          const left = t.table.clock!.at - t.now;
          t.pause();
          paused += 60_000;
          expect(t.table.clock!.at - t.now).toBeCloseTo(left, -2);
        } else if (dice < 0.6) t.skip();
        else if (dice < 0.605) t.leave(me);
        else if (dice < 0.75) t.now = Math.min(t.now + rng() * 6000, t.table.clock!.at - 1);
        else t.pass();
        const s = state(t);
        // Nobody ever loses a point, there is always a clock, and every screen has something to say.
        for (const [id, n] of Object.entries(s.scores)) expect(n).toBeGreaterThanOrEqual(before[id] ?? 0);
        before = { ...s.scores };
        if (!t.over) expect(t.table.clock).not.toBeNull();
        for (const id of [null, me]) {
          const view = seen(t, id);
          // Nothing at all for somebody who has gone home.
          if (!view) continue;
          if (!id) {
            expect([view.mine, s.phase === "show" || s.phase === "over" || view.show === null]).toEqual([undefined, true]);
            continue;
          }
          // What I hold, what I dropped and what my neighbor will hold; all the rest is the same for everybody.
          const { mine, ...rest } = view;
          expect(rest).toEqual(seen(t, null));
          if (mine) expect([mine.hand, mine.theirs]).toEqual([s.deal[id][s.round - 1], s.round > 1 && s.round < ROUNDS ? s.deal[rightOf(s.row, id)][s.round] : null]);
          const lines = [ask(view, id, null, who), ask(view, id, plain(2), who), nextUp(view, who), ...(view.show ? [told(view, view.show, id, who), toldLast(view.show, id, who)].flatMap((x) => (x ? [x.mine, x.sent ?? ""] : [])) : [])];
          for (const line of lines) expect(line).not.toMatch(/undefined|null|NaN/);
        }
      }
      expect((t.now - start - paused) / 1000).toBeLessThan(155);
    }
  });

  it("still ends if nobody ever taps, with nothing for anybody", () => {
    const t = table(5);
    while (!t.over) t.pass();
    expect(t.table.results!.together).toBe("lost");
    expect(Object.values(state(t).scores)).toEqual([0, 0, 0, 0, 0]);
  });
});

/* ------------------------------------------------------------------ */
/* Secrets                                                             */
/* ------------------------------------------------------------------ */

describe("what a phone knows", () => {
  it("is what my neighbor on the right will hold next, which they don't know themselves", () => {
    const t = table(4);
    // The first round has enough to look at.
    expect(seen(t, "p1").mine!.theirs).toBeNull();
    expect(JSON.stringify(seen(t, null))).not.toContain('"id"');
    toRound(t, 2);
    const s = state(t);
    for (const id of s.row) {
      const { mine } = seen(t, id);
      expect(mine!.hand).toEqual(s.deal[id][1]);
      expect(mine!.right).toBe(rightOf(s.row, id));
      expect(mine!.theirs).toEqual(s.deal[mine!.right][2]);
      // Nowhere on their own phone, and nobody else's hands either.
      const rest = seen(t, id);
      delete rest.mine;
      expect(rest).toEqual(seen(t, null));
    }
    expect(seen(t, null).mine).toBeUndefined();
    toRound(t, 3);
    for (const id of s.row) expect(seen(t, id).mine!.hand).toEqual(s.deal[id][2]);
  });

  it("is what I have dropped myself, and of the others only that they have", () => {
    const t = table(3);
    drop(t, "p1", 0.9, 1);
    expect(seen(t, "p1").mine!.drop).toMatchObject({ i: 1, missed: false });
    expect(seen(t, "p1").mine!.drop!.lean).toBe(land(freshTower(), state(t).deal.p1[0][1], state(t).drops.p1.x).lean);
    for (const id of ["p2", null]) {
      const view = seen(t, id);
      expect(view.done).toEqual(["p1"]);
      expect(view.towers.p1).toEqual(freshTower());
      expect(view.show).toBeNull();
    }
    expect(t.view("p2").step).toBe("drop:1");
  });
});

/* ------------------------------------------------------------------ */
/* What it says                                                        */
/* ------------------------------------------------------------------ */

const NAMES: Record<string, string> = { a: "Ana", b: "Bo", c: "Cy", d: "Dee" };
const name = (id: string) => NAMES[id] ?? id;
const seatsOf = (ids: readonly string[], gone: readonly string[] = []): Seat[] => ids.map((id, i) => ({ id, name: name(id), avatar: i, bot: false, connected: true, gone: gone.includes(id) }));

describe("what the phones say", () => {
  it("is true of every round that can happen", () => {
    const rng = seededRng(11);
    const said = new Set<string>();
    for (let k = 0; k < 6000; k++) {
      const row = ["a", "b", "c", "d"].slice(0, 2 + Math.floor(rng() * 3));
      const one = <T,>(xs: readonly T[]) => xs[Math.floor(rng() * xs.length)];
      const r = rng() < 0.3 ? ROUNDS : 1 + Math.floor(rng() * ROUNDS);
      const of = <T,>(f: (id: string) => T) => Object.fromEntries(row.map((id) => [id, f(id)]));
      const away = row.filter(() => rng() < 0.12);
      const s = round({
        round: r,
        row,
        away,
        towers: of((id) => {
          const n = Math.floor(rng() * r);
          return n ? tower(n, Math.round((rng() * 2 - 1) * slid(LIMIT)), rng() < 0.12 ? null : leftOf(row, id)) : { ...freshTower(), from: r > 1 ? leftOf(row, id) : null };
        }),
        hands: of(() => one(PAIRS).map((w) => ({ id: one(THINGS.filter((x) => x.w === w)).id })) as Pair),
        drops: Object.fromEntries(row.filter((id) => !away.includes(id) && rng() > 0.1).map((id) => [id, { i: one([0, 1] as const), x: rng() * 2.4 - 1.2 } satisfies Drop])),
      });
      for (const me of row) {
        const o = s.outcomes[me];
        const [l, r2] = [leftOf(row, me), rightOf(row, me)];
        const { mine, sent } = told({ round: r }, s, me, name)!;
        said.add(mine);
        const what = `${mine} / ${sent} ${JSON.stringify(o)}`;
        expect(mine.length, what).toBeLessThanOrEqual(64);
        expect(/came down|came\.|did that/.test(mine), what).toBe(o.fell);
        expect(/^Saved/.test(mine), what).toBe(o.saved);
        expect(/^(It stands|Still up|Nearly straight|Good enough|Saved)/.test(mine), what).toBe(o.how === "drop" && !o.fell);
        expect(/never let go/.test(mine), what).toBe(o.how === "waiter");
        // A phone that did let go, but had no signal, isn't told that it didn't.
        const { mine: lost } = told({ round: r }, s, me, name, true)!;
        expect(/never let go/.test(lost), lost).toBe(false);
        expect(/got lost/.test(lost), lost).toBe(o.how === "waiter");
        expect(lost.length, lost).toBeLessThanOrEqual(80);
        if (/did that/.test(mine)) expect(o.wasFalling, what).toBe(false);
        for (const [, who, n] of mine.matchAll(/(\w+) gets (\d+)/g)) expect([who, Number(n)], what).toEqual([name(l), o.pot]);
        for (const [, n] of mine.matchAll(/(\d+) for you/g)) expect([o.saved, o.to, Number(n)], what).toEqual([true, me, o.pot]);
        for (const [, who] of mine.matchAll(/none for (\w+)/g)) expect(who, what).toBe(name(o.from!));
        // The sentence that sends it on names the right person, and only if they are really in for it.
        if (/problem|pleased|up to|luck,|breathe\.$|Here you go/.test(mine)) {
          expect(mine, what).toContain(name(r2));
          expect(falling(s.next[r2].lean) && s.outcomes[r2].how !== "held", what).toBe(true);
        }
        if (sent) {
          const u = s.outcomes[r2];
          expect(sent.includes(name(r2)), what).toBe(true);
          expect(u.from, what).toBe(me);
          expect(sent.includes("for you"), what).toBe(u.fell);
          for (const [, n] of sent.matchAll(/(\d+)/g)) expect(Number(n), what).toBe(u.pot);
          expect(u.to, what).toBe(u.fell ? me : r2);
        } else if (s.outcomes[r2].from === me) expect(s.outcomes[r2].fell || s.outcomes[r2].saved, what).toBe(false);
        // The points on the screen are the points that were spoken about.
        const u = s.outcomes[r2];
        const end = toldLast(s, me, name);
        expect(s.gained[me], what).toBe(o.points + (o.to === me ? o.pot : 0) + (u.to === me ? u.pot : 0) + (s.finale && s.finale[r2].to === me ? s.finale[r2].pot : 0));
        expect(end === null, what).toBe(r < ROUNDS);
        if (end) {
          expect(end.mine.includes("came down"), end.mine).toBe(s.finale![me].fell);
          expect(end.mine.includes("waiter"), end.mine).toBe(s.finale![me].held);
          expect(/still stands/.test(end.mine), end.mine).toBe(!s.finale![me].fell && !s.finale![me].held && s.finale![me].layers.length > 0);
          expect(end.sent !== null, end.mine).toBe(s.finale![r2].fell && s.next[r2].from === me);
        }
      }
    }
    expect(said.size).toBeGreaterThan(60);
  });

  it("asks for one thing at a time while the hook swings", () => {
    const t = table(3);
    const who = (id: string) => t.info().seats.find((x) => x.id === id)!.name;
    const say = (me: string, held: Piece | null = null) => ask(seen(t, me), me, held, who);
    expect(say("p1")).toBe("Pick one. Heavy scores more and leans more.");
    expect(say("p1", plain(1))).toBe("Tap the window to let go.");
    expect(nextUp(seen(t, "p1"), who)).toBe("Bo gets it next.");
    expect(nextUp(seen(t, "p3"), who)).toBe("Ana gets it next.");
    drop(t, "p1");
    expect(say("p1")).toBe("Waiting for Bo and Cy.");
    toRound(t, 2);
    expect(say("p2")).toBe("Ana's tower. Your problem now. Pick one.");
    expect(nextUp(seen(t, "p1"), who)).toBe("Bo's next two. Only you know.");
    state(t).deal.p2[1] = hand(1, 3);
    give(t, "p2", { layers: pile(3), lean: 22 });
    expect(say("p2")).toBe("This is coming down. Save it for 4 points, or Ana gets paid.");
    expect(say("p2", plain(3))).toBe("Tap the window when it hangs over the left side.");
    give(t, "p2", { lean: 30 });
    expect(say("p2")).toBe("This is coming down, and neither of those will stop it. Thank Ana.");
    expect(say("p2", plain(3))).toBe("Tap the window to let go.");
    give(t, "p2", { from: null });
    expect(say("p2")).toBe("This is coming down, and neither of those will stop it.");
    give(t, "p2", { lean: -22 });
    expect(say("p2")).toBe("This is coming down. Save it for 4 points.");
    expect(say("p2", plain(3))).toBe("Tap the window when it hangs over the right side.");
    give(t, "p2", { layers: [], lean: 0, from: "p1" });
    expect(say("p2")).toBe("Pick one.");
    state(t).away = ["p2"];
    expect(say("p2")).toBe("Welcome back. Pick one, and this tower is yours again.");
    expect(nextUp(seen(t, "p1"), who)).toBe("The waiter takes this one for Bo.");
    t.pass();
    expect(say("p2")).toBe("Too slow. Here comes the waiter.");
    expect(state(t).phase).toBe("lock");
    t.pass();
    toRound(t, 3);
    expect(nextUp(seen(t, "p1"), who)).toBe("Bo gets it next, with these two:");
    toRound(t, ROUNDS);
    expect(say("p1")).toBe("Last stop. Everything counts double.");
    // Now everybody has to know whom to stop.
    state(t).scores = { p1: 9, p2: 31, p3: 30 };
    expect([say("p1"), say("p2")]).toEqual(["Bo leads with 31. Last stop, all double.", "You lead with 31. Last stop, all double."]);
    state(t).scores = { p1: 9, p2: 31, p3: 31 };
    expect(say("p1")).toBe("Last stop. Everything counts double.");
    expect(nextUp(seen(t, "p1"), who)).toBe("Bo gets it last, and can't save it.");
    state(t).deal.p1[ROUNDS - 1] = hand(1, 4);
    give(t, "p1", { layers: pile(4), lean: 20 });
    expect(say("p1")).toBe("This is coming down. Save it for 10 points, or Cy gets paid.");
    expect(worth(plain(1), 1)).toBe("1 point");
    expect(worth(plain(4), LAST_TIMES)).toBe("8 points");
    expect([things(1), things(8)]).toEqual(["One thing", "Eight things"]);
  });

  it("names the winner, and whoever fetches the peanuts, with ties and without", () => {
    const seats = seatsOf(["a", "b", "c", "d"]);
    expect(headline({ a: 31, b: 20, c: 18, d: 25 }, seats)).toBe("Ana wins with 31. Cy fetches the peanuts.");
    expect(headline({ a: 31, b: 31, c: 18, d: 18 }, seats)).toBe("Ana and Bo share it with 31. Cy and Dee fetch the peanuts.");
    expect(headline({ a: 31, b: 18, c: 18, d: 18 }, seats)).toBe("Ana wins with 31.");
    expect(headline({ a: 9, b: 9, c: 9, d: 9 }, seats)).toBe("Everybody has 9. Everybody fetches the peanuts.");
    expect(headline({ a: 0, b: 0, c: 0, d: 0 }, seats)).toBeNull();
    // Whoever has gone home fetches nothing.
    expect(headline({ a: 31, b: 20, c: 1, d: 25 }, seatsOf(["a", "b", "c", "d"], ["c"]))).toBe("Ana wins with 31. Bo fetches the peanuts.");
    expect(headline({ a: 4, b: 2 }, seatsOf(["a", "b"], ["b"]))).toBe("Ana wins with 4.");
  });
});

describe("the things", () => {
  it("have what a button and a sentence need", () => {
    expect(new Set(THINGS.map((x) => x.id)).size).toBe(THINGS.length);
    for (const x of THINGS) {
      expect(x.name.length, x.name).toBeLessThanOrEqual(15);
      expect(x.tall).toBeGreaterThan(0.3);
      expect(x.tall).toBeLessThan(0.9);
    }
    // Enough of each weight for one person's evening.
    for (const w of [1, 2, 3, 4]) {
      expect(THINGS.filter((x) => x.w === w).length).toBeGreaterThanOrEqual(6);
    }
  });
});

/* ------------------------------------------------------------------ */
/* Is it still a good game?                                            */
/* ------------------------------------------------------------------ */

/** Habits people have. Each looks at a tower with half an eye and says which thing to drop, and where. */
type Habit = (c: { lean: number; hand: Pair; theirs: Pair | null; rng: Rng }) => Drop;
const aim = (lean: number, p: Piece, want: number) => Math.max(-0.86, Math.min(0.86, (want - lean) / (PULL * weightOf(p))));
const heavier = (h: Pair) => (weightOf(h[0]) >= weightOf(h[1]) ? 0 : 1);
const nearest = (lean: number, h: Pair, want: number) => {
  const off = (i: 0 | 1) => Math.abs(lean + push(h[i], aim(lean, h[i], want)) - want);
  return off(0) <= off(1) ? 0 : 1;
};
const over = (lean: number) => (lean < 0 ? -1 : 1) * LIMIT;
const HABITS: Record<string, Habit> = {
  /** The heavy one, in the middle, without looking. */
  middle: ({ hand: h }) => ({ i: heavier(h), x: 0 }),
  /** Whatever, whenever. */
  anyhow: ({ rng }) => ({ i: rng() < 0.5 ? 0 : 1, x: REACH * Math.sin(2 * Math.PI * rng()) }),
  /** Polite: always puts it straight. */
  polite: ({ lean, hand: h }) => ({ i: heavier(h), x: aim(lean, h[heavier(h)], 0) }),
  /** Nasty: always leaves it at the last inch, whoever is next. */
  nasty: ({ lean, hand: h }) => {
    const i = nearest(lean, h, over(lean) * 0.84);
    return { i, x: aim(lean, h[i], over(lean) * 0.84) };
  },
  /** Looks at what the neighbor will hold: nasty to light hands, and no further than they can use against you with heavy ones. */
  looks: ({ lean, hand: h, theirs }) => {
    const light = !theirs || theirs[0] === undefined || Math.max(...theirs.map(weightOf)) <= 2;
    const want = over(lean) * (light ? 0.84 : 0.5);
    const i = light || falling(lean) ? nearest(lean, h, want) : heavier(h);
    return { i, x: aim(lean, h[i], want) };
  },
  /** Has understood "drop it, slide it, hope it falls on him" and nothing else: the heavy one, a bit over to the side it leans to. If it is tipping, the other side. */
  hopes: ({ lean, hand: h }) => {
    const i = heavier(h);
    const side = lean < 0 ? -1 : 1;
    return { i, x: falling(lean) ? -side * 0.6 : Math.abs(lean) > LIMIT * 0.6 ? 0 : side * 0.45 };
  },
};

function evening(who: readonly string[], seed: number) {
  const rng = seededRng(seed);
  const gauss = () => Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(2 * Math.PI * rng());
  const ids = who.map((_, i) => `p${i}`);
  const hands = deal(ids, rng);
  const people = ids.map(() => ({ thumb: 0.04 + 0.04 * rng(), feel: Math.exp(0.18 * gauss()) }));
  const scores = Object.fromEntries(ids.map((id) => [id, 0]));
  let towers: Record<string, Tower> = Object.fromEntries(ids.map((id) => [id, freshTower()]));
  const shows: Show[] = [];
  let before: Record<string, number> = {};
  for (let r = 1; r <= ROUNDS; r++) {
    const swing = swingOf(r, rng);
    const drops = Object.fromEntries(
      ids.map((id, k) => {
        const lean = towers[id].lean + gauss() * 1.1;
        const d = HABITS[who[k]]({ lean, hand: hands[id][r - 1], theirs: hands[rightOf(ids, id)][r] ?? null, rng });
        // They misjudge what a weight does, aim a little off, and tap 40 to 80 milliseconds early or late.
        const x = Math.max(-1, Math.min(1, (d.x / people[k].feel + gauss() * 0.1) / REACH));
        return [id, { i: d.i, x: REACH * Math.sin(Math.asin(x) + (gauss() * people[k].thumb * 2 * Math.PI) / swing.period) }];
      }),
    );
    before = { ...scores };
    const s = resolve({ round: r, row: ids, towers, hands: Object.fromEntries(ids.map((id) => [id, hands[id][r - 1]])), drops, away: [] });
    for (const id of ids) scores[id] += s.gained[id];
    towers = s.next;
    shows.push(s);
  }
  return { ids, hands, scores, before, shows };
}

describe("the pictures", () => {
  /** The largest phone and the smallest. */
  const plans = [planOf(616), planOf(525)];
  const towers = { a: tower(2, 14, "c"), b: tower(3, -21, "a"), c: tower(1, 3, "b") };
  const show = round({ towers, drops: { a: { i: 1, x: -0.2 }, b: { i: 0, x: 0.2 }, c: { i: 0, x: -0.6 } } });
  /** What one of the phones is drawing in this show. */
  const turn = (me: string, of = show, from: Record<string, Tower> = towers): Turn => ({ phase: "show", round: 3, window: 8, away: false, holding: false, tower: from[me], drop: null, act: { ...sidesOf(of, me)!, fall: null, lastFall: null } });

  it("slide one and the same tower off my phone and onto my neighbor's: as far, as high and as crooked at every instant", () => {
    // b's fell, so what goes on from there is an empty tray.
    expect(Object.values(show.outcomes).map((o) => o.fell)).toEqual([false, true, false]);
    for (const [me, right] of [["a", "b"], ["c", "a"]]) {
      expect(show.next[right].layers).toEqual(show.outcomes[me].layers);
      for (const plan of plans) expect(scaleOf(show.next[right].layers, plan)).toBe(scaleOf(show.outcomes[me].layers, plan));
      for (let t = SHOW.slide; t < SHOW.dock; t += 0.01) expect(leanIn(turn(right).act!, t, 1000 + t)).toBeCloseTo(leanAt(turn(me), t, 9, 1000 + t), 9);
    }
    // On the way it is in the middle of one phone, and then in the middle of the next.
    expect([slideAt(SHOW.slide), slideAt(SHOW.dock)]).toEqual([0, 1]);
  });

  it("leave a tower where the next round finds it", () => {
    for (const me of ["a", "b", "c"]) {
      const next: Turn = { phase: "drop", round: 4, window: 8, away: false, holding: false, tower: show.next[me], drop: null, act: null };
      expect(leanAt(next, 0, -1, 1000)).toBeCloseTo(leanIn(turn(me).act!, SHOW.end, 1000), 6);
    }
  });

  it("never let a tower jump", () => {
    for (const me of ["a", "b", "c"]) {
      let before = leanAt(turn(me), 0, 0, 1000);
      for (let t = 0.01; t < SHOW.dock; t += 0.01) {
        const lean = leanAt(turn(me), t, t, 1000 + t);
        expect(Math.abs(lean - before), `${me} at ${t.toFixed(2)}`).toBeLessThan(1.6);
        before = lean;
      }
    }
  });

  it("let a thing go exactly where it hung, and put it down exactly where it lies", () => {
    const [plan] = plans;
    const from = { x: 240, y: 190, turn: 5, k: 75 };
    const to = onStage(poseOf(pile(3), 6).things[2], 75, plan);
    expect(dropAt(from, to, 0)).toEqual(from);
    const down = dropAt(from, to, FALL_SECONDS);
    for (const key of ["x", "y", "turn", "k"] as const) expect(down[key]).toBeCloseTo(to[key], 6);
  });

  it("bury somebody without anything ending up off the phone, or on their eyes", () => {
    // The highest eyes there are, some in the middle, and the lowest.
    for (const body of [{ eyes: 96, head: 150, wide: 28, round: 15 }, { eyes: 62, head: 118, wide: 28, round: 15 }, { eyes: 44, head: 130, wide: 23, round: 13 }])
      for (const plan of plans)
        for (const lean of [-24, 24])
          for (let n = 1; n <= ROUNDS; n++) {
            const layers = Array.from({ length: n }, (_, i) => ({ id: THINGS[(i * 7 + n) % THINGS.length].id, x: 0.2 }));
            const fall = fallOf(layers, lean, body, plan);
            layers.forEach((l, i) => {
              const what = `${l.id} of ${n}, ${JSON.stringify(body)}`;
              const p = thingFalls(fall, i, 9, plan);
              expect(p.x, what).toBeGreaterThan(8);
              expect(p.x, what).toBeLessThan(WIDE - 8);
              expect(p.y, what).toBeGreaterThan(plan.rail);
              const { x, up } = fall.slots[i];
              const [left, right] = reachOf(l.id).map((far) => (far * fall.near * 0.9) / 100);
              const eyes = body.eyes * 0.86 - 6;
              const beside = x - left >= body.wide - 0.1 || x + right <= 0.1 - body.wide;
              expect(beside || up > eyes + body.round || up + thing(l.id).tall * fall.near < eyes - body.round + 0.1, what).toBe(true);
            });
          }
  });

  it("let nobody be proud of a thing that went past the tray, or stand under it", () => {
    for (const x of [-1.2, 1.2]) {
      const missed = round({ towers, drops: { a: { i: 1, x }, b: { i: 0, x: -0.4 }, c: { i: 0, x: -0.6 } } });
      expect(missed.outcomes.a.how).toBe("miss");
      for (let t = 0; t < SHOW.slide; t += 0.05) {
        const { pose, side } = doingAt(turn("a", missed), t, 9);
        expect(side, pose).toBe(-Math.sign(x));
        if (t > SHOW.tell + 0.5 && !missed.outcomes.b.fell) expect(pose).toBe("palms");
      }
    }
  });
});

describe("the numbers", () => {
  const names = Object.keys(HABITS);
  const play = (n: number, games: number, pool: readonly string[]) => {
    const rng = seededRng(100 + n);
    const won: Record<string, number> = {};
    const seats: Record<string, number> = {};
    const count = { drops: 0, falls: 0, gifts: 0, saves: 0, last: 0, led: 0, leaderWon: 0 };
    const sent = { light: { n: 0, net: 0 }, heavy: { n: 0, net: 0 } };
    for (let g = 0; g < games; g++) {
      const who = Array.from({ length: n }, () => pool[Math.floor(rng() * pool.length)]);
      const e = evening(who, g * 31 + n);
      const best = Math.max(...Object.values(e.scores));
      const top = e.ids.filter((id) => e.scores[id] === best);
      who.forEach((h, i) => {
        seats[h] = (seats[h] ?? 0) + 1;
        won[h] = (won[h] ?? 0) + (top.includes(`p${i}`) ? 1 / top.length : 0);
      });
      const ahead = e.ids.filter((id) => e.before[id] === Math.max(...Object.values(e.before)));
      if (ahead.length === 1) {
        count.led++;
        if (top.includes(ahead[0])) count.leaderWon += 1 / top.length;
      }
      e.shows.forEach((s, r) => {
        for (const id of e.ids) {
          const o = s.outcomes[id];
          count.drops++;
          if (o.fell) count.falls++;
          if (o.fell && o.wasFalling) count.gifts++;
          if (o.saved) count.saves++;
          if (s.finale?.[id].fell) count.last++;
          if (o.wasFalling && o.from && r < ROUNDS - 1) {
            const side = Math.max(...e.hands[id][r].map(weightOf)) <= 2 ? sent.light : sent.heavy;
            side.n++;
            side.net += o.fell ? o.pot : -o.pot;
          }
        }
      });
    }
    return { count, sent, games, share: Object.fromEntries(pool.map((h) => [h, ((won[h] ?? 0) / (seats[h] || 1)) * n])) };
  };

  it.each([2, 4, 8])("make a game of it with %i", (n) => {
    const { count, sent, share, games } = play(n, 9600 / n, ["polite", "nasty", "looks"]);
    // One tower in five comes down, the last slide included.
    const fallen = (count.falls + count.last) / count.drops;
    expect(fallen).toBeGreaterThan(0.13);
    expect(fallen).toBeLessThan(0.26);
    // Being handed a tower that comes down on you happens to nearly everybody once, and about as often somebody saves one.
    expect(count.gifts / games / n).toBeGreaterThan(0.5);
    expect(count.gifts / games / n).toBeLessThan(1.7);
    expect(count.saves).toBeGreaterThan(count.gifts * 0.6);
    // A nasty tower sent to light hands pays the sender more than the neighbor. Sent to heavy ones, it is a present.
    expect(sent.light.net / sent.light.n).toBeGreaterThan(0.4);
    expect(sent.heavy.net / sent.heavy.n).toBeLessThan(-1);
    // Whoever looks up from their own tower does better than whoever always does the same.
    expect(share.looks).toBeGreaterThan(share.polite);
    // At eight what a neighbor gets hardly matters, so there it is close: 1.20 to 1.16 in 10,000 games. Always nasty must only not be clearly better.
    expect(share.looks).toBeGreaterThan(share.nasty - (n === 8 ? 0.12 : 0));
    // The last round decides something.
    expect(count.leaderWon / count.led).toBeLessThan(0.85);
    expect(count.leaderWon / count.led).toBeGreaterThan(0.3);
  });

  it("reward nobody for not thinking", () => {
    const { share } = play(4, 900, names);
    expect(share.middle).toBeLessThan(0.95);
    expect(share.anyhow).toBeLessThan(0.5);
    expect(share.looks).toBeGreaterThan(1.1);
  });

  it.each([2, 4, 8])("are kind to somebody who only drops, slides and hopes, also among %i people who think", (n) => {
    expect(play(n, 4800 / n, ["polite", "nasty", "looks", "hopes"]).share.hopes).toBeGreaterThan(0.75);
  });
});
