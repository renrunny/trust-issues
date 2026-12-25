import { describe, expect, it } from "vitest";
import { pickOne, seededRng, type Rng } from "@/game/rng";
import { JUDGE } from "@/games/exhibit-a/content/judge";
import { ORDERS, type Order } from "@/games/exhibit-a/content/orders";
import { PEOPLE } from "@/games/exhibit-a/content/people";
import { aboutOf, cardFor, drawDeck, idOf, nameCards, orderOf } from "@/games/exhibit-a/deck";
import {
  BOARD_SIZE,
  count,
  judgeFor,
  KNOCKS,
  LATE_FEE,
  letterOf,
  lineUp,
  lookSeconds,
  prizeFor,
  rule,
  SECONDS,
  sittingSizes,
  speakerOf,
  squeezeIn,
  stampTimes,
  verdictTimes,
} from "@/games/exhibit-a/engine";
import meta from "@/games/exhibit-a/meta";
import rules, { type Move, type State, type View } from "@/games/exhibit-a/rules";
import { cardBox, caseNow, decoyOf, DROP, faceSpots, lineSpots, linesOf, shadowAt, shadowFrom, stampAt, stampBeats, stampFalls, verdictBeats, verdictFalls, wayIn, type Box } from "@/games/exhibit-a/stage";
import { isRefusal, type Table } from "@/hub/contract";
import { extendTable, returnTable, startTable, type TableCtx } from "@/hub/table";
import { present } from "@/party/rules";
import { TestTable } from "../hub/harness";

/** A table whose host has picked the relaxed pace: the hub stretches every clock by half. */
class RelaxedTable extends TestTable {
  ctx(): TableCtx {
    return { ...super.ctx(), pace: 1.5 };
  }
}

const table = (people: number, seed = 5, options = {}) => new TestTable(meta, rules, { people, seed, options });
const state = (t: TestTable) => t.table.state as State;
const seen = (t: TestTable, who: string | null) => t.view(who).view as View;
const back = (t: TestTable, ...ids: string[]) => ids.forEach((id) => t.move(id, { type: "back" }));
const everyone = (t: TestTable) => t.people.map((p) => p.id);
const refused = (t: TestTable, who: string, move: Move) => !t.move(who, move, { quiet: true }).ok;
/** Seconds on the clock. */
const left = (t: TestTable) => (t.table.clock!.at - t.now) / 1000;
/** Runs the clocks until the game is at this phase. */
const until = (t: TestTable, ...phases: State["phase"][]) => {
  for (let i = 0; i < 200 && !phases.includes(state(t).phase); i++) if (!t.pass()) throw new Error(`stuck at ${t.step}`);
};
/** Everybody back, everybody seated, and somebody on the stand. */
const session = (people: number, seed = 5, options = {}) => {
  const t = table(people, seed, options);
  back(t, ...everyone(t));
  until(t, "look");
  return t;
};
const upNow = (t: TestTable) => state(t).line[state(t).turn].who;
/** Has the whole jury match everything on the stand: the right order for those in `right`, a wrong one for the rest. */
const match = (t: TestTable, right: readonly string[]) => {
  const s = state(t);
  const up = upNow(t);
  for (const of of up)
    for (const id of s.here) {
      if (up.includes(id)) continue;
      const used = up.map((x) => s.matches[x]?.[id]);
      const wrong = seen(t, id).board.find((o) => !o.by && o.id !== s.orders[of] && o.id !== s.orders[id] && !used.includes(o.id))!.id;
      t.move(id, { type: "match", of, order: right.includes(id) ? s.orders[of] : wrong });
    }
};
const others = (t: TestTable, ...not: string[]) => everyone(t).filter((id) => !not.includes(id));

/* ------------------------------------------------------------------ */

describe("points", () => {
  const orders = { a: "x", b: "y" };

  it("pays the juror and whoever brought it for every right match", () => {
    const r = rule(["a"], orders, { a: { b: "x", c: "x", d: "y" } }, { jury: ["b", "c", "d", "e"] });
    expect(r.points).toEqual({ a: 2, b: 1, c: 1 });
    expect(r.cases[0].right).toEqual(["b", "c"]);
    expect(r.cases[0].of).toBe(4);
  });

  it("never pays less for an exhibit that more people understand", () => {
    const worth = [0, 1, 2, 3].map((n) => rule(["a"], orders, { a: Object.fromEntries(["b", "c", "d"].map((j, i) => [j, i < n ? "x" : "z"])) }).points.a);
    expect(worth).toEqual([0, 1, 2, 3]);
  });

  it("counts double in the last round, and both exhibits of a pair", () => {
    expect(rule(["a"], orders, { a: { b: "x", c: "y" } }, { times: 2 }).points).toEqual({ a: 2, b: 2 });
    expect(rule(["a", "b"], orders, { a: { c: "x", d: "x" }, b: { c: "y", d: "x" } }).points).toEqual({ a: 2, b: 1, c: 2, d: 1 });
  });

  it("takes one point off late evidence, but never more than it earned", () => {
    const late = (n: number, times = 1) => rule(["a"], orders, { a: Object.fromEntries(["b", "c", "d"].map((j, i) => [j, i < n ? "x" : "z"])) }, { times, late: ["a"] });
    expect([0, 1, 2, 3].map((n) => late(n).points.a)).toEqual([0, 0, 1, 2]);
    expect(late(3, 2).points.a).toBe(6 - LATE_FEE);
    expect([0, 1].map((n) => late(n).cases[0].fee)).toEqual([0, 1]);
    // The jury did nothing wrong.
    expect(late(1).points.b).toBe(1);
  });

  it("pays nobody when nobody answers", () => {
    expect(rule(["a"], orders, {}).points).toEqual({ a: 0 });
  });

  it("asks the least understood one to explain, and nobody when there is nothing to explain", () => {
    const cases = (a: Record<string, string>, b: Record<string, string>) => rule(["a", "b"], orders, { a, b }, { jury: ["c", "d"] }).cases;
    expect(speakerOf(cases({ c: "x", d: "x" }, { c: "y", d: "y" }), {})).toBeNull();
    expect(speakerOf(cases({ c: "x", d: "x" }, { c: "y", d: "x" }), {})).toBe("b");
    expect(speakerOf(cases({ c: "y", d: "y" }, { c: "y", d: "x" }), {})).toBe("a");
    expect(speakerOf(cases({ c: "x" }, { c: "y" }), { a: 1 })).toBe("b");
    // Nobody picked anything, so nobody is wondering.
    expect(speakerOf(cases({}, {}), {})).toBeNull();
  });

  it("gives the prize to the most votes, to all of them if it is a tie, and drops a winner's vote last", () => {
    const v = count([{ by: "a", for: "b" }, { by: "b", for: "c" }, { by: "c", for: "b" }, { by: "d", for: "a" }], 3);
    expect(v.winners).toEqual(["b"]);
    expect(v.points).toEqual({ b: 3 });
    expect(v.votes.at(-1)!.for).toBe("b");
    expect(count([{ by: "a", for: "b" }, { by: "b", for: "a" }], 3).winners.sort()).toEqual(["a", "b"]);
  });

  it("doesn't let anybody win who didn't vote", () => {
    const v = count([{ by: "a", for: "c" }, { by: "b", for: "c" }, { by: "d", for: "a" }], 3);
    expect(v.silent).toEqual(["c"]);
    expect(v.winners).toEqual(["a"]);
    expect(count([], 3).winners).toEqual([]);
  });
});

describe("who stands up when", () => {
  it("puts at most four people on a board of six, and nobody alone", () => {
    for (let n = 2; n <= 10; n++) {
      const sizes = sittingSizes(n);
      expect(sizes.reduce((a, b) => a + b, 0)).toBe(n);
      expect(Math.max(...sizes)).toBeLessThanOrEqual(4);
      expect(Math.min(...sizes), `${n} people`).toBeGreaterThanOrEqual(2);
    }
  });

  it("calls them one at a time, or two at a time", () => {
    expect(lineUp([["a", "b", "c", "d"]], ["a", "c", "d"], false).map((d) => d.who)).toEqual([["a"], ["c"], ["d"]]);
    const six = lineUp([["a", "b", "c", "d"], ["e", "f"]], ["a", "b", "c", "d", "e", "f"], true);
    expect(six).toEqual([{ board: 0, who: ["a", "b"] }, { board: 0, who: ["c", "d"] }, { board: 1, who: ["e", "f"] }]);
    expect(lineUp([["a", "b"]], [], false)).toEqual([]);
  });

  it("puts late evidence at the end of its own board, or beside somebody who would be alone", () => {
    const line = [{ board: 0, who: ["a", "b"] }, { board: 0, who: ["c"] }, { board: 1, who: ["e"] }];
    expect(squeezeIn(line, 0, 0, "d", true)[1].who).toEqual(["c", "d"]);
    expect(squeezeIn(line, 0, 0, "d", false).map((x) => x.who.join(""))).toEqual(["ab", "c", "d", "e"]);
    // c has been called already and is no longer to be disturbed.
    expect(squeezeIn(line, 1, 0, "d", true).map((x) => x.who.join(""))).toEqual(["ab", "c", "d", "e"]);
    expect(squeezeIn(line, 1, 1, "f", true).map((x) => x.who.join(""))).toEqual(["ab", "c", "ef"]);
    expect(squeezeIn([], -1, 0, "a", false)).toEqual([{ board: 0, who: ["a"] }]);
    expect(line[1].who).toEqual(["c"]);
  });

  it("starts with Exhibit B, because A has to be earned", () => {
    expect([0, 1, 9].map(letterOf)).toEqual(["B", "C", "K"]);
  });

  it("never leaves a juror more than 20 seconds without a question, unless somebody objects", () => {
    const wait = (defend: number, cases: number) => SECONDS.settle + SECONDS.lock + stampTimes(cases).end + defend;
    expect(wait(SECONDS.defend, 1)).toBeLessThanOrEqual(20);
    expect(wait(SECONDS.defendPair, 2)).toBeLessThanOrEqual(20);
    for (const n of [0, 3, 10]) expect(verdictTimes(n).end).toBeLessThan(10);
    expect(lookSeconds(2, "new")).toBeLessThanOrEqual(35);
  });

  it("never finds the judge among the players", () => {
    const rng = seededRng(4);
    for (let i = 0; i < 300; i++) {
      const cast = Array.from({ length: 10 }, () => Math.floor(rng() * 32));
      expect(cast).not.toContain(judgeFor(cast));
    }
    expect(judgeFor([13, 4, 21, 31, 15, 5, 29, 26, 6, 18])).toBe(8);
  });
});

/* ------------------------------------------------------------------ */

describe("the orders", () => {
  const all: readonly Order[] = [...ORDERS, ...PEOPLE];

  it("has enough of them, and enough for a seven-year-old", () => {
    expect(ORDERS.length).toBeGreaterThanOrEqual(330);
    expect(ORDERS.filter((o) => !o.thing).length).toBeGreaterThanOrEqual(230);
    expect(ORDERS.filter((o) => o.kid).length).toBeGreaterThanOrEqual(200);
    expect(PEOPLE.length).toBeGreaterThanOrEqual(50);
    expect(PEOPLE.filter((o) => o.kid).length).toBeGreaterThanOrEqual(30);
  });

  it("has no two the same", () => {
    expect(new Set(all.map((o) => o.id)).size).toBe(all.length);
    expect(new Set(all.map((o) => o.text.toLowerCase())).size).toBe(all.length);
    // Cards are written "order@person", and a phone sends them back in at most 60 characters.
    for (const o of all) expect(o.id, o.id).toMatch(/^[a-z-]{2,20}$/);
  });

  it("is written the way the house writes", () => {
    for (const { id, text } of all) {
      expect(text.length, id).toBeLessThanOrEqual(46);
      expect(text.length, id).toBeGreaterThanOrEqual(8);
      expect(text, id).toMatch(/^([A-Z]|\{name\})/);
      expect(text, id).toMatch(/[a-z0-9.}]$/i);
      expect(text, id).not.toMatch(/[!–—;:"“”]|\s\s/);
      expect(text, id).not.toMatch(/\b(ugly|fat|thin|old man|stupid|dumb|poor|rich|cheap|god|church|vote|president|knife|scissors|underwear|naked|toilet|dead|gun|airport security|noise at night)\b/i);
    }
    for (const o of PEOPLE) expect(o.text.split("{name}").length, o.id).toBe(2);
    for (const o of ORDERS) expect(o.text, o.id).not.toContain("{");
  });

  it("gives every heading enough different ideas, also for children, and also without the easy ones", () => {
    const ideas = (from: readonly Order[]) => new Set(from.map((o) => o.like)).size;
    for (const feel of new Set(ORDERS.map((o) => o.feel))) {
      const here = ORDERS.filter((o) => o.feel === feel);
      expect(ideas(here), feel).toBeGreaterThanOrEqual(6);
      expect(ideas(here.filter((o) => o.kid)), feel).toBeGreaterThanOrEqual(5);
      // "A sofa for a mouse" and its friends are nothing but things, so they only come out when kids are playing.
      if (feel !== "pretend") expect(ideas(here.filter((o) => !o.thing)), feel).toBeGreaterThanOrEqual(6);
    }
    expect(ideas(PEOPLE)).toBeGreaterThanOrEqual(30);
    expect(ideas(PEOPLE.filter((o) => o.kid))).toBeGreaterThanOrEqual(20);
  });

  it("uses every `like` that isn't an id at least twice, so that none is a typo", () => {
    const uses = (like: string) => all.filter((o) => o.like === like).length;
    for (const o of all) if (o.like !== o.id) expect(uses(o.like), `${o.id} is like ${o.like}`).toBeGreaterThanOrEqual(2);
  });

  it("gives the judge short lines that know their place", () => {
    for (const [about, lines] of Object.entries(JUDGE)) {
      expect(new Set(lines).size, about).toBe(lines.length);
      for (const line of lines) {
        expect(line.length, line).toBeLessThanOrEqual(64);
        expect(line, line).toMatch(/[.?]$/);
        expect(line, line).not.toMatch(/[!–—]/);
        // A British word for where people stand in court, and here it is for boats.
        expect(line, line).not.toMatch(/\bdock\b/i);
      }
    }
  });

  it("says the rule of the moment in every line that has to", () => {
    for (const line of [...JUDGE.look, ...JUDGE.lookPair]) expect(line).toMatch(/no acting|No acting|Keep still, say nothing/);
    for (const line of JUDGE.fetchFirst) expect(line).toMatch(/guess/);
    for (const line of JUDGE.docketLast) expect(line).toMatch(/two names.*Nobody got their own\.$/i);
    for (const line of JUDGE.docketLastTwo) expect(line).toMatch(/names/);
    for (const line of JUDGE.lookLate) expect(line).toMatch(/point/);
  });
});

describe("a board", () => {
  it("has six orders under two headings, never two that nobody could tell apart, and one easy one at most", () => {
    for (let seed = 1; seed <= 60; seed++)
      for (const kids of [false, true]) {
        const deck = drawDeck(3, 3, kids, {}, seededRng(seed));
        expect(deck.map((r) => r.length)).toEqual([3, 3, 3]);
        const used = deck.flat().flatMap((d) => [...d.orders, ...d.spares.filter(Boolean)]);
        expect(new Set(used).size, "nothing twice in a game").toBe(used.length);
        for (const deal of deck.slice(0, 2).flat()) {
          const six = deal.orders.map((id) => orderOf(id)!);
          expect(six).toHaveLength(BOARD_SIZE);
          expect(new Set(six.map((o) => o.like)).size).toBe(BOARD_SIZE);
          const feels = [...new Set(six.map((o) => o.feel))];
          expect(feels.map((f) => six.filter((o) => o.feel === f).length)).toEqual([3, 3]);
          if (kids) expect(six.every((o) => o.kid)).toBe(true);
          else expect(six.filter((o) => o.thing).length).toBeLessThanOrEqual(1);
          deal.spares.forEach((id, i) => {
            if (!id) return;
            expect(orderOf(id)!.feel).toBe(six[i].feel);
            expect(six.map((o) => o.like)).not.toContain(orderOf(id)!.like);
          });
        }
        for (const deal of deck[2]) {
          const three = deal.orders.map((id) => orderOf(id)!);
          expect(new Set(three.map((o) => o.like)).size).toBe(3);
          expect(three.every((o) => o.text.includes("{name}") && (!kids || o.kid))).toBe(true);
        }
      }
  });

  it("doesn't put a name into an order the family has just had", () => {
    for (let seed = 1; seed <= 200; seed++) {
      const deck = drawDeck(3, 2, false, {}, seededRng(seed));
      const general = new Set(deck.slice(0, 2).flat().flatMap((d) => [...d.orders, ...d.spares]));
      for (const id of deck[2].flatMap((d) => d.orders)) expect(general.has(id.slice(2)), id).toBe(false);
    }
  });

  it("doesn't show a family of four anything twice for fifteen evenings", () => {
    const rng = seededRng(9);
    const when: Record<string, number> = {};
    const first = { general: 0, people: 0 };
    for (let game = 1; game < 200 && !(first.general && first.people); game++) {
      const [general, people] = drawDeck(2, 1, false, when, rng).map((boards) => boards.flatMap((d) => d.orders));
      if (general.some((id) => when[id])) first.general ||= game;
      if (people.some((id) => when[id])) first.people ||= game;
      for (const id of [...general, ...people]) when[id] = game;
    }
    expect(first.people).toBeGreaterThan(15);
    expect(first.general).toBeGreaterThan(35);
  });

  it("puts two names to each order in the last round, and nobody gets their own", () => {
    const three = ["p-fire", "p-ban", "p-win"];
    for (let seed = 1; seed <= 300; seed++) {
      const size = 3 + (seed % 6);
      const room = Array.from({ length: size }, (_, i) => `p${i + 1}`);
      const who = room.slice(0, Math.min(4, size));
      const { board, orders, spares } = nameCards(three, who, room, {}, seededRng(seed));
      expect(new Set(board).size).toBe(BOARD_SIZE);
      for (let row = 0; row < BOARD_SIZE; row += 2) {
        expect(idOf(board[row])).toBe(idOf(board[row + 1]));
        expect(aboutOf(board[row])).not.toBe(aboutOf(board[row + 1]));
      }
      expect(new Set(Object.values(orders)).size).toBe(who.length);
      for (const id of who) {
        const card = orders[id];
        expect(board).toContain(card);
        const beside = board[board.indexOf(card) ^ 1];
        // Or everybody would know at once whose it is.
        expect([aboutOf(card), aboutOf(beside)]).not.toContain(id);
        if (size >= 4) expect(spares[id], "from four people on, everybody can swap").toBeDefined();
        if (!spares[id]) continue;
        expect(idOf(spares[id])).toBe(idOf(card));
        expect(aboutOf(spares[id])).not.toBe(id);
        expect(board).not.toContain(spares[id]);
      }
      const swaps = Object.values(spares);
      expect(new Set(swaps).size).toBe(swaps.length);
      // With four people, one pair at least is out there with both names.
      if (size === 4) expect(three.some((o) => Object.values(orders).filter((c) => idOf(c) === o).length === 2)).toBe(true);
    }
  });

  it("still deals the last round to two people, and to one who was left behind", () => {
    const two = nameCards(["p-fire", "p-ban", "p-win"], ["p1", "p2"], ["p1", "p2"], {}, seededRng(1));
    expect(Object.keys(two.orders)).toHaveLength(2);
    const one = nameCards(["p-fire", "p-ban", "p-win"], ["p1"], ["p1", "p2"], {}, seededRng(1));
    expect(one.board).toContain(one.orders.p1);
    expect(cardFor("p-fire", "p2")).toBe("p-fire@p2");
  });
});

/* ------------------------------------------------------------------ */

describe("running", () => {
  it("gives everybody their own order and tells nobody else", () => {
    const t = table(4);
    const mine = everyone(t).map((id) => seen(t, id).mine!.order);
    expect(new Set(mine).size).toBe(4);
    for (const who of [null, ...everyone(t)]) {
      const text = JSON.stringify(seen(t, who));
      mine.forEach((order, i) => who !== `p${i + 1}` && expect(text).not.toContain(JSON.stringify(order).slice(1, -1)));
    }
  });

  it("explains itself the first time", () => {
    for (let seed = 1; seed <= 5; seed++) expect(JUDGE.fetchFirst).toContain(seen(table(4, seed), null).says);
  });

  it("starts early when everybody is back", () => {
    const t = table(4);
    const from = t.now;
    back(t, "p1", "p2", "p3", "p4");
    until(t, "docket");
    expect((t.now - from) / 1000).toBeLessThan(5);
  });

  it("names the last one out, and leaves their clock alone", () => {
    const t = table(4);
    t.now += 8000;
    back(t, "p1", "p2", "p4");
    expect(seen(t, null).says).toMatch(/Cy/);
    expect(left(t)).toBeCloseTo(SECONDS.fetchFirst - 8, 1);
  });

  it("sits everybody down when nobody is out there any more", () => {
    const t = table(4);
    back(t, "p1", "p2", "p3");
    expect(JUDGE.allBack).not.toContain(seen(t, null).says);
    back(t, "p4");
    expect(state(t).phase).toBe("fetch");
    expect(JUDGE.allBack).toContain(seen(t, null).says);
  });

  it("starts without whoever is missing, but takes a tap that was on its way", () => {
    const t = table(4);
    back(t, "p1", "p2");
    const step = t.step;
    until(t, "lock");
    t.move("p3", { type: "back" }, { step });
    until(t, "docket");
    expect(state(t).late).toEqual([]);
    expect(seen(t, null).exhibits.map((e) => e.id).sort()).toEqual(["p1", "p2", "p3"]);
    expect(seen(t, null).out).toEqual(["p4"]);
    expect(seen(t, null).says).toMatch(/Dee/);
  });

  it("never reads out a long list of names", () => {
    const t = table(10);
    back(t, "p1");
    until(t, "docket");
    expect(seen(t, null).says).toMatch(/some of you/i);
    expect(seen(t, null).says).toMatch(/^[A-Z]/);
  });

  it("swaps an order once, everywhere, for one with the same feel", () => {
    const t = table(4);
    const before = state(t).orders.p1;
    t.move("p1", { type: "swap" });
    const after = state(t).orders.p1;
    expect(after).not.toBe(before);
    expect(orderOf(after)!.feel).toBe(orderOf(before)!.feel);
    expect(state(t).boards.flat()).toContain(after);
    expect(state(t).boards.flat()).not.toContain(before);
    expect(seen(t, "p1").mine!.canSwap).toBe(false);
    expect(refused(t, "p1", { type: "swap" })).toBe(true);
  });

  it("goes on without a single exhibit, and nobody scores", () => {
    const t = table(4);
    until(t, "docket");
    expect(seen(t, null).exhibits).toEqual([]);
    expect(seen(t, null).board).toEqual([]);
    t.pass();
    expect(state(t).round).toBe(2);
    while (!t.over) t.pass();
    expect(Object.values(state(t).scores)).toEqual([0, 0, 0, 0]);
    expect(t.table.results!.places.every((p) => p.place === 1)).toBe(true);
  });
});

describe("the gavel", () => {
  it("takes a second off the runners' clock with every bang, five times each", () => {
    const t = table(4);
    expect(refused(t, "p1", { type: "knock" })).toBe(true);
    t.now += 10_000;
    back(t, "p1");
    expect(seen(t, "p1").mine!.knocks).toBe(KNOCKS);
    expect(seen(t, "p2").mine!.knocks).toBe(0);
    for (let i = 0; i < KNOCKS; i++) t.move("p1", { type: "knock" });
    expect(left(t)).toBeCloseTo(SECONDS.fetchFirst - 10 - KNOCKS, 1);
    expect(seen(t, null).knocks).toEqual({ p1: KNOCKS });
    expect(seen(t, "p1").mine!.knocks).toBe(0);
    expect(refused(t, "p1", { type: "knock" })).toBe(true);
  });

  it("leaves everybody at least thirty seconds in all, however many bang it", () => {
    const t = table(8);
    const from = t.now;
    t.now += 5000;
    back(t, "p1", "p2", "p3", "p4", "p5", "p6");
    let bangs = 0;
    for (let i = 0; i < 6; i++) for (const id of ["p1", "p2", "p3", "p4", "p5", "p6"]) if (t.move(id, { type: "knock" }, { quiet: true }).ok) bangs++;
    expect(bangs).toBe(SECONDS.fetchFirst - SECONDS.fair);
    expect((t.table.clock!.at - from) / 1000).toBeCloseTo(SECONDS.fair, 1);
    expect(seen(t, "p6").mine!.knocks).toBe(0);
  });

  it("is only loud in the last seconds, and put away once everybody is back or if two play as a team", () => {
    const t = table(4);
    back(t, "p1");
    t.now += 47_000;
    expect(seen(t, null).tooLate).toBe(SECONDS.rush);
    t.move("p1", { type: "knock" });
    expect(left(t)).toBeCloseTo(3, 1);
    // The TV can tell this bang from one that took a second.
    expect(seen(t, null)).toMatchObject({ knocks: { p1: 1 }, taken: 0 });
    back(t, "p2", "p3", "p4");
    expect(refused(t, "p1", { type: "knock" })).toBe(true);
    const two = table(2);
    back(two, "p1");
    expect(seen(two, "p1").mine!.knocks).toBe(0);
    expect(refused(two, "p1", { type: "knock" })).toBe(true);
  });

  it("starts every run with a clean slate", () => {
    const t = table(4);
    back(t, "p1");
    t.move("p1", { type: "knock" });
    t.move("p1", { type: "knock" });
    expect(seen(t, null).taken).toBe(2);
    until(t, "docket");
    until(t, "fetch");
    expect(seen(t, null)).toMatchObject({ round: 2, taken: 0, knocks: {} });
  });
});

describe("late evidence", () => {
  const late = (people: number, who: string, seed = 5) => {
    const t = table(people, seed);
    back(t, ...others(t, who));
    until(t, "look");
    return t;
  };

  it("goes to the end of the line with the next letter, and costs a point", () => {
    const t = late(4, "p4");
    expect(seen(t, "p4").mine!.canReturn).toBe(true);
    match(t, []);
    t.move("p4", { type: "back" });
    expect(seen(t, null).exhibits.at(-1)).toEqual({ id: "p4", letter: "E", late: true });
    expect(seen(t, null).out).toEqual([]);
    while (!(state(t).phase === "look" && upNow(t)[0] === "p4")) t.pass();
    expect(seen(t, null).says).toMatch(/Dee.*point/);
    match(t, others(t, "p4"));
    until(t, "stamp");
    expect(seen(t, null).stamp!.cases[0]).toMatchObject({ id: "p4", of: 3, fee: LATE_FEE });
    until(t, "vote");
    expect(state(t).scores.p4).toBe(3 - LATE_FEE);
  });

  it("is taken until the last exhibit of that board is stamped, and not a moment longer", () => {
    const t = late(4, "p4");
    while (state(t).turn < 2) t.pass();
    expect(state(t).phase).toBe("look");
    const shut = late(4, "p4");
    while (!(state(shut).turn === 2 && state(shut).phase === "stamp")) shut.pass();
    expect(seen(shut, "p4").mine!.canReturn).toBe(false);
    expect(refused(shut, "p4", { type: "back" })).toBe(true);
    t.move("p4", { type: "back" });
    expect(state(t).line).toHaveLength(4);
    until(t, "vote");
    expect(seen(t, null).lineup).toHaveLength(4);
  });

  it("lets somebody without an exhibit judge, and doesn't pay them for nothing", () => {
    const t = late(4, "p4");
    const v = seen(t, "p4");
    expect(v.exhibits.map((e) => e.id)).not.toContain("p4");
    expect(v.out).toEqual(["p4"]);
    expect(v.mine!.ask).toBe(v.stand[0]);
    match(t, ["p4"]);
    // Whoever judges is evidently here.
    expect(seen(t, null).out).toEqual([]);
    until(t, "stamp");
    t.pass();
    expect(state(t).scores.p4).toBe(1);
  });

  it("doesn't make the jury wait for somebody who is still in the garage", () => {
    const t = late(4, "p4");
    const [up] = upNow(t);
    for (const id of others(t, up, "p4")) t.move(id, { type: "match", of: up, order: state(t).orders[up] });
    expect(left(t)).toBeLessThanOrEqual(SECONDS.sleepers);
  });

  it("gives whoever says that they have nothing as long to judge as everybody else", () => {
    const t = late(4, "p4");
    t.move("p4", { type: "judge" });
    expect(seen(t, null).out).toEqual([]);
    const [up] = upNow(t);
    t.now += 4000;
    const before = left(t);
    for (const id of others(t, up, "p4")) t.move(id, { type: "match", of: up, order: state(t).orders[up] });
    expect(rules.waiting(state(t))).toEqual(["p4"]);
    expect(left(t)).toBeCloseTo(before, 1);
    // And if they find something after all, it still counts.
    expect(seen(t, "p4").mine!.canReturn).toBe(true);
    t.move("p4", { type: "back" });
    expect(seen(t, null).exhibits.at(-1)).toMatchObject({ id: "p4", late: true });
  });

  it("does the same for somebody whose own board is done, because there is nothing left to run for", () => {
    const t = table(5);
    const [[me]] = state(t).sittings;
    back(t, ...others(t, me));
    until(t, "look");
    while (state(t).line[state(t).turn].board === 0 || state(t).phase !== "look") t.pass();
    expect(seen(t, me).mine).toMatchObject({ canReturn: false, ask: upNow(t)[0] });
    t.now += 4000;
    for (const id of others(t, upNow(t)[0], me)) t.move(id, { type: "match", of: upNow(t)[0], order: state(t).orders[upNow(t)[0]] });
    expect(rules.waiting(state(t))).toEqual([me]);
    expect(left(t)).toBeGreaterThan(SECONDS.sleepers);
  });

  it("saves a round in which nobody was back in time", () => {
    const t = table(4);
    until(t, "docket");
    expect(JUDGE.docketNobody).toContain(seen(t, null).says);
    const before = t.step;
    t.now += 1500;
    back(t, "p2");
    expect(state(t).line).toEqual([{ board: 0, who: ["p2"] }]);
    // The court sits down once more, with six orders to read this time.
    expect(state(t).phase).toBe("docket");
    expect(t.step).not.toBe(before);
    expect(left(t)).toBeCloseTo(SECONDS.docket, 1);
    expect(seen(t, null).board).toHaveLength(6);
    expect(JUDGE.docketNobody).not.toContain(seen(t, null).says);
    until(t, "look");
    expect(seen(t, null).stand).toEqual(["p2"]);
  });

  it("isn't missed any more by a judge who can see it coming in", () => {
    const t = table(4);
    back(t, "p1", "p2");
    until(t, "docket");
    expect(seen(t, null).says).toMatch(/Cy and Dee/);
    const { step } = t;
    back(t, "p3");
    expect(seen(t, null).says).toMatch(/Dee/);
    expect(seen(t, null).says).not.toMatch(/Cy/);
    back(t, "p4");
    expect(seen(t, null).says).not.toMatch(/Cy|Dee/);
    expect(t.step).toBe(step);
  });

  it("joins somebody who would stand alone when people stand up in pairs", () => {
    const t = table(7);
    const lone = state(t).sittings[1];
    back(t, ...others(t, lone[0]));
    until(t, "docket");
    expect(state(t).line.map((x) => x.who.length)).toEqual([2, 2, 2]);
    back(t, lone[0]);
    expect(state(t).line.map((x) => x.who.length)).toEqual([2, 2, 2, 1]);
    const u = table(6);
    const [a] = state(u).sittings[1];
    back(u, ...others(u, a));
    until(u, "docket");
    // Counted with the one who is still out, so a slow runner doesn't make six people stand up one by one.
    expect(state(u).line.map((x) => x.who.length)).toEqual([2, 2, 1]);
    back(u, a);
    expect(state(u).line.map((x) => x.who.length)).toEqual([2, 2, 2]);
  });
});

describe("at a relaxed table", () => {
  const relaxed = (people = 4) => {
    const t = new RelaxedTable(meta, rules, { people, seed: 5 });
    // The harness deals before it knows the pace.
    t.table = startTable(rules, { gameId: meta.id, no: 1, seats: t.people.map((p) => ({ id: p.id })), options: t.table.options }, t.ctx()).table;
    return t;
  };

  it("never adds time by cutting the clock", () => {
    const t = relaxed();
    expect(left(t)).toBeCloseTo(75, 1);
    t.now += 59_000;
    const before = left(t);
    back(t, "p1", "p2", "p3");
    expect(left(t)).toBeLessThanOrEqual(before);
    for (let i = 0; i < 3; i++) {
      const now = left(t);
      t.move("p1", { type: "knock" });
      expect(left(t)).toBeCloseTo(now - 1.5, 1);
    }
    back(t, "p4");
    until(t, "look");
    t.now = t.table.clock!.at - 1600;
    match(t, []);
    expect(left(t)).toBeLessThanOrEqual(1.6);
  });

  it("can tell a relaxed table from extra time", () => {
    // Fifteen more seconds on a 30 second clock would look just like it, so there is no such clock.
    const all = [SECONDS.fetchFirst, SECONDS.fetch, SECONDS.defend, SECONDS.defendPair, SECONDS.vote, SECONDS.chase, ...[1, 2].flatMap((n) => (["first", "new", "known"] as const).map((b) => lookSeconds(n, b)))];
    for (const n of all) expect((n + 15) / n).not.toBeCloseTo(1.5, 1.9);
    const t = table(4);
    back(t, "p1");
    t.table = extendTable(t.table, 15);
    const before = left(t);
    t.move("p1", { type: "knock" });
    expect(left(t)).toBeCloseTo(before - 1, 1);
  });
});

describe("on the stand", () => {
  it("shows the board without saying which orders are real or whose they are", () => {
    const t = session(4);
    for (const who of [null, "p1", "p2"]) {
      const v = seen(t, who);
      expect(v.board).toHaveLength(6);
      expect(v.board.some((o) => o.by)).toBe(false);
      expect(v.stamp).toBeUndefined();
    }
  });

  it("turns away your own order, a stamped one, your own exhibit and somebody who isn't up", () => {
    const t = session(4);
    const s = state(t);
    const [up] = upNow(t);
    const [me, other] = others(t, up);
    expect(refused(t, me, { type: "match", of: up, order: s.orders[me] })).toBe(true);
    expect(refused(t, me, { type: "match", of: other, order: s.orders[other] })).toBe(true);
    expect(refused(t, me, { type: "match", of: up, order: "weapon-of-choice" })).toBe(true);
    expect(refused(t, up, { type: "match", of: up, order: s.orders[up] })).toBe(true);
    until(t, "stamp");
    t.pass();
    expect(state(t).solved).toEqual({ [s.orders[up]]: up });
    until(t, "look");
    const [next] = upNow(t);
    const juror = others(t, next)[0];
    expect(refused(t, juror, { type: "match", of: next, order: s.orders[up] })).toBe(true);
  });

  it("still takes a match that was on its way when the time ran out", () => {
    const t = session(4);
    const [up] = upNow(t);
    const [juror] = others(t, up);
    const step = t.step;
    until(t, "lock");
    t.move(juror, { type: "match", of: up, order: state(t).orders[up] }, { step });
    until(t, "stamp");
    expect(state(t).ruling!.points).toEqual({ [up]: 1, [juror]: 1 });
    expect(refused(t, juror, { type: "match", of: up, order: state(t).orders[up] })).toBe(true);
  });

  it("only hands out points when the TV has shown them", () => {
    const t = session(4);
    const [up] = upNow(t);
    const jurors = others(t, up);
    match(t, jurors.slice(0, 2));
    until(t, "stamp");
    expect(Object.values(state(t).scores)).toEqual([0, 0, 0, 0]);
    expect(seen(t, null).stamp!.cases[0].right.sort()).toEqual(jurors.slice(0, 2).sort());
    t.pass();
    expect(state(t).scores).toEqual({ [up]: 2, [jurors[0]]: 1, [jurors[1]]: 1, [jurors[2]]: 0 });
  });

  it("stamps first and asks questions later, but only if somebody missed it", () => {
    const t = session(4);
    const [up] = upNow(t);
    match(t, others(t, up));
    until(t, "stamp");
    t.pass();
    expect(state(t).phase, "nothing to explain").toBe("look");
    const [next] = upNow(t);
    match(t, others(t, next).slice(1));
    until(t, "stamp");
    t.pass();
    expect(state(t).phase).toBe("defend");
    const v = seen(t, null);
    expect(v.speaker).toBe(next);
    expect(v.stamp!.cases[0].right).toHaveLength(2);
    expect(v.board.find((o) => o.by === next)!.id).toBe(state(t).orders[next]);
  });

  it("doesn't wait the whole clock for phones that are asleep", () => {
    const t = session(4);
    const [up] = upNow(t);
    const [a, b, c] = others(t, up);
    t.asleep.add(c);
    t.presence[c] = t.now - 60_000;
    for (const id of [a, b]) t.move(id, { type: "match", of: up, order: state(t).orders[up] });
    const from = t.now;
    until(t, "lock");
    expect((t.now - from) / 1000).toBeLessThanOrEqual(SECONDS.sleepers);
  });

  it("moves on when somebody leaves: on the stand, before their turn, and as the last juror", () => {
    const t = session(5);
    const [first, second, third] = state(t).line.map((d) => d.who[0]);
    t.leave(first);
    expect(upNow(t)).toEqual([second]);
    t.leave(third);
    const rest = state(t).here.filter((id) => id !== second);
    t.move(rest[0], { type: "match", of: second, order: seen(t, rest[0]).board.find((o) => o.id !== state(t).orders[second] && o.id !== state(t).orders[rest[0]])!.id });
    t.leave(rest[1]);
    expect(state(t).hurried).toBe(2);
    until(t, "defend");
    t.leave(second);
    expect(state(t).phase).not.toBe("defend");
    t.play();
    expect(t.table.results!.places).toHaveLength(5);
  });
});

describe("objections", () => {
  /** Somebody has to explain an exhibit that nobody understood. */
  const trial = () => {
    const t = session(4);
    match(t, []);
    until(t, "defend");
    const speaker = seen(t, null).speaker!;
    return { t, speaker, jurors: others(t, speaker) };
  };

  it("lets the first one ask a question, with time for the answer, and nobody else", () => {
    const { t, jurors } = trial();
    const before = left(t);
    t.move(jurors[0], { type: "object" });
    expect(left(t)).toBeCloseTo(before + SECONDS.question, 1);
    t.move(jurors[1], { type: "object" });
    expect(left(t)).toBeCloseTo(before + SECONDS.question, 1);
    const [first, second] = seen(t, null).objections;
    expect(first).toMatchObject({ by: jurors[0], sustained: true });
    expect(first.reply).toContain(t.people.find((p) => p.id === jurors[0])!.name);
    expect(second.sustained).toBe(false);
    expect(JUDGE.overruled).toContain(second.reply);
  });

  it("gives everybody one a round", () => {
    const { t, speaker, jurors } = trial();
    t.move(jurors[0], { type: "object" });
    expect(seen(t, jurors[0]).mine!.canObject).toBe(false);
    expect(refused(t, jurors[0], { type: "object" })).toBe(true);
    expect(refused(t, speaker, { type: "object" })).toBe(true);
    until(t, "look");
    match(t, []);
    until(t, "defend");
    if (seen(t, null).speaker !== jurors[0]) expect(refused(t, jurors[0], { type: "object" })).toBe(true);
    until(t, "fetch");
    expect(seen(t, jurors[0]).mine!.canObject).toBe(true);
  });

  it("lets the speaker stop early, and only the speaker", () => {
    const { t, speaker, jurors } = trial();
    expect(refused(t, jurors[0], { type: "rest" })).toBe(true);
    t.move(speaker, { type: "rest" });
    expect(state(t).phase).toBe("look");
  });

  it("doesn't let the speaker walk away from a question that their phone hasn't heard of yet", () => {
    const { t, speaker, jurors } = trial();
    t.move(jurors[0], { type: "object" });
    expect(refused(t, speaker, { type: "rest", answered: false })).toBe(true);
    expect(state(t).phase).toBe("defend");
    t.move(speaker, { type: "rest", answered: true });
    expect(state(t).phase).toBe("look");
  });

  it("doesn't tick while somebody is talking, and lets the host give them more time", () => {
    const { t, speaker, jurors } = trial();
    expect(rules.waiting(state(t))).toEqual([speaker]);
    expect(t.view(null).clock?.quiet).toBe(true);
    // Nor in the time that a question adds.
    t.move(jurors[0], { type: "object" });
    expect(t.view(null).clock?.quiet).toBe(true);
    const before = left(t);
    t.table = extendTable(t.table, 15);
    expect(left(t)).toBeCloseTo(before + 15, 1);
  });
});

describe("the vote", () => {
  const toVote = (t: TestTable) => {
    while (state(t).phase !== "vote") if (!t.pass()) throw new Error("stuck");
  };

  it("takes one vote each, not for yourself, and counts a late one", () => {
    const t = session(4);
    toVote(t);
    expect(seen(t, null).lineup).toHaveLength(4);
    expect(refused(t, "p1", { type: "vote", for: "p1" })).toBe(true);
    t.move("p1", { type: "vote", for: "p2" });
    t.move("p2", { type: "vote", for: "p3" });
    const step = t.step;
    until(t, "lock");
    t.move("p3", { type: "vote", for: "p2" }, { step });
    until(t, "verdict");
    expect(seen(t, null).verdict!.winners).toEqual(["p2"]);
    expect(seen(t, null).kept).toHaveLength(1);
    t.pass();
    expect(state(t).scores.p2).toBe(prizeFor(4));
    expect(state(t).round).toBe(2);
  });

  it("asks the last one for their vote by name, with at least eight seconds left", () => {
    const t = session(4);
    toVote(t);
    t.move("p1", { type: "vote", for: "p4" });
    t.move("p2", { type: "vote", for: "p4" });
    expect(seen(t, null).called).toEqual([]);
    t.now = t.table.clock!.at - 2000;
    t.move("p3", { type: "vote", for: "p4" });
    expect(seen(t, null).called).toEqual(["p4"]);
    expect(seen(t, null).says).toMatch(/Dee/);
    expect(left(t)).toBeCloseTo(SECONDS.chase, 1);
    t.move("p4", { type: "vote", for: "p1" });
    until(t, "verdict");
    expect(seen(t, null).verdict!.winners).toEqual(["p4"]);
  });

  it("calls whoever is missing once when the time is up, but not if the host is in a hurry", () => {
    const t = session(4);
    toVote(t);
    t.move("p1", { type: "vote", for: "p4" });
    t.pass();
    expect(state(t).phase).toBe("vote");
    expect(seen(t, null).called.sort()).toEqual(["p2", "p3", "p4"]);
    t.pass();
    expect(state(t).phase).toBe("lock");
    const s = session(4);
    toVote(s);
    s.move("p1", { type: "vote", for: "p4" });
    s.skip();
    expect(state(s).phase).toBe("lock");
  });

  it("says so when everybody with votes forgot to vote", () => {
    const t = session(4);
    toVote(t);
    for (const id of ["p1", "p3", "p4"]) t.move(id, { type: "vote", for: "p2" });
    until(t, "verdict");
    const v = seen(t, null);
    expect(v.verdict).toMatchObject({ winners: [], silent: ["p2"], points: {} });
    expect(v.verdict!.votes).toHaveLength(3);
    expect(v.says).toMatch(/Bo/);
    expect(v.kept).toEqual([]);
    t.pass();
    expect(state(t).round).toBe(2);
  });

  it("starts every sentence with a capital, whoever it is about", () => {
    for (let seed = 1; seed <= 12; seed++) {
      const t = session(8, seed);
      toVote(t);
      for (const id of ["p1", "p2"]) t.move(id, { type: "vote", for: others(t, id)[2] });
      t.pass();
      expect(seen(t, null).called).toHaveLength(6);
      expect(seen(t, null).says).toMatch(/some of you/i);
      expect(seen(t, null).says).not.toMatch(/(^|[.?] )[a-z]/);
    }
  });

  it("is only about things whose owners are still here", () => {
    const t = session(5);
    const [first] = upNow(t);
    t.leave(first);
    toVote(t);
    const juror = others(t, first)[0];
    expect(seen(t, juror).lineup!.map((x) => x.id)).not.toContain(first);
    expect(seen(t, null).exhibits).toHaveLength(4);
    expect(refused(t, juror, { type: "vote", for: first })).toBe(true);
  });

  it("gives the votes back when somebody leaves in the middle of it, and blames nobody who isn't there", () => {
    const t = session(4);
    toVote(t);
    t.move("p1", { type: "vote", for: "p4" });
    t.move("p2", { type: "vote", for: "p4" });
    t.move("p3", { type: "vote", for: "p1" });
    t.leave("p4");
    // The TV has four sheets up, and they stay where they are.
    expect(seen(t, null).exhibits).toHaveLength(4);
    expect(seen(t, "p1").mine!.vote).toBeNull();
    expect(rules.waiting(state(t)).sort()).toEqual(["p1", "p2"]);
    expect(refused(t, "p1", { type: "vote", for: "p4" })).toBe(true);
    t.move("p1", { type: "vote", for: "p3" });
    until(t, "verdict");
    expect(seen(t, null).verdict!.winners.sort()).toEqual(["p1", "p3"]);
    expect(seen(t, null).verdict!.silent).toEqual([]);
    expect(seen(t, null).says).not.toMatch(/Dee/);
  });

  it("never says of somebody who voted that they didn't, however late the one they voted for leaves", () => {
    const voted = () => {
      const t = session(4);
      toVote(t);
      t.move("p1", { type: "vote", for: "p4" });
      t.move("p2", { type: "vote", for: "p1" });
      t.move("p3", { type: "vote", for: "p1" });
      t.move("p4", { type: "vote", for: "p2" });
      expect(left(t)).toBe(SECONDS.settle);
      return t;
    };
    // With a second to go they get time for another vote, and are asked for it by name.
    const before = voted();
    before.now += 500;
    before.leave("p4");
    expect(rules.waiting(state(before))).toEqual(["p1"]);
    expect(seen(before, null).called).toEqual(["p1"]);
    expect(left(before)).toBe(SECONDS.chase);
    before.move("p1", { type: "vote", for: "p3" });
    until(before, "verdict");
    expect(seen(before, null).verdict!.winners).toEqual(["p1"]);
    // With hands off nobody can vote again, so the vote they gave counts as given.
    const after = voted();
    until(after, "lock");
    after.leave("p4");
    until(after, "verdict");
    expect(seen(after, null).verdict).toMatchObject({ winners: ["p1"], silent: [] });
  });

  it("asks nobody who has nobody left to vote for", () => {
    const t = session(3);
    toVote(t);
    t.leave("p2");
    t.leave("p3");
    expect(rules.waiting(state(t))).toEqual([]);
    t.play();
  });

  it("isn't for the same person twice in a row", () => {
    const t = session(4);
    toVote(t);
    t.move("p1", { type: "vote", for: "p2" });
    t.move("p2", { type: "vote", for: "p1" });
    until(t, "fetch");
    back(t, ...everyone(t));
    until(t, "look");
    toVote(t);
    expect(seen(t, "p1").mine!.barred).toBe("p2");
    expect(refused(t, "p1", { type: "vote", for: "p2" })).toBe(true);
    t.move("p1", { type: "vote", for: "p3" });
  });

  it("leaves three people a choice in every round", () => {
    const t = session(3);
    toVote(t);
    t.move("p1", { type: "vote", for: "p2" });
    until(t, "fetch");
    back(t, ...everyone(t));
    until(t, "look");
    toVote(t);
    expect(seen(t, "p1").mine!.barred).toBeNull();
  });
});

describe("the last round", () => {
  const lastRun = (people: number, seed: number) => {
    const t = table(people, seed);
    until(t, "docket");
    t.pass();
    expect(state(t).round).toBe(2);
    return t;
  };

  it("is about the people in the room, never about yourself, and right picks count double", () => {
    for (let seed = 1; seed <= 20; seed++) {
      const t = lastRun(3 + (seed % 6), seed);
      expect(seen(t, null).times).toBe(2);
      for (const id of everyone(t)) {
        const { order, about } = seen(t, id).mine!;
        expect(about).toBeTruthy();
        expect(about).not.toBe(id);
        expect(order).toContain(t.people.find((p) => p.id === about)!.name);
        expect(order).not.toContain("{");
      }
    }
  });

  it("shows every order with two names, side by side, and says that nobody got their own", () => {
    const t = lastRun(4, 3);
    back(t, ...everyone(t));
    until(t, "docket");
    const v = seen(t, null);
    expect(v.says).toMatch(/Nobody got their own/);
    expect(v.board).toHaveLength(6);
    for (let i = 0; i < 6; i += 2) {
      expect(idOf(v.board[i].id)).toBe(idOf(v.board[i + 1].id));
      expect(v.board[i].about).not.toBe(v.board[i + 1].about);
    }
  });

  it("swaps the person and keeps the order, so that the pair on the board stays a pair", () => {
    const t = lastRun(4, 3);
    const before = state(t).orders.p1;
    t.move("p1", { type: "swap" });
    const after = state(t).orders.p1;
    expect(idOf(after)).toBe(idOf(before));
    expect(aboutOf(after)).not.toBe(aboutOf(before));
    expect(state(t).boards[0].map(idOf).filter((o) => o === idOf(after))).toHaveLength(2);
  });

  it("puts whoever is behind last, when the board is easiest", () => {
    const t = session(4);
    const [up] = upNow(t);
    match(t, others(t, up));
    until(t, "fetch");
    expect(state(t).round).toBe(2);
    expect(state(t).sittings[0][0]).toBe(up);
  });
});

describe("two people and ten people", () => {
  it("has two play as a team, without a vote", () => {
    const t = session(2);
    for (let i = 0; i < 200 && !t.over; i++) {
      expect(["vote", "verdict"]).not.toContain(state(t).phase);
      if (state(t).phase === "look") match(t, everyone(t));
      else if (state(t).phase === "fetch" && !state(t).back.length) back(t, "p1", "p2");
      if (!t.pass() && !t.over) throw new Error("stuck");
    }
    expect(state(t).scores.p1).toBe(state(t).scores.p2);
    expect(t.table.results!.places.map((p) => p.place)).toEqual([1, 1]);
    expect(t.table.results!.headline).toBe("Ana and Bo got 4 of 4 right. Case closed.");
  });

  it("doesn't call one juror everybody", () => {
    for (let seed = 1; seed <= 6; seed++) {
      const t = session(2, seed);
      match(t, everyone(t));
      until(t, "stamp");
      expect(JUDGE.onlyJuror).toContain(seen(t, null).says);
    }
    const three = session(3);
    match(three, everyone(three));
    until(three, "stamp");
    expect(JUDGE.everybody).toContain(seen(three, null).says);
  });

  it("lets two people get their own name in the last round, and doesn't claim otherwise", () => {
    const own = new Set<boolean>();
    for (let seed = 1; seed <= 12; seed++) {
      const t = table(2, seed);
      until(t, "docket");
      t.pass();
      back(t, "p1", "p2");
      until(t, "docket");
      const v = seen(t, null);
      expect(v.round).toBe(2);
      expect(v.says).toMatch(/two names|both your names/i);
      expect(v.says).not.toMatch(/own/);
      own.add(seen(t, "p1").mine!.about === "p1");
    }
    expect(own.size).toBe(2);
  });

  it("doesn't fine half a team, and doesn't lose its words when the other half leaves", () => {
    const t = table(2);
    back(t, "p1");
    until(t, "look");
    back(t, "p2");
    match(t, everyone(t));
    until(t, "stamp");
    t.pass();
    match(t, everyone(t));
    until(t, "stamp");
    expect(seen(t, null).stamp!.cases[0].fee).toBe(0);
    until(t, "fetch");
    t.leave("p2");
    const u = session(2);
    const [up] = upNow(u);
    const [juror] = others(u, up);
    u.move(juror, { type: "match", of: up, order: state(u).orders[up] });
    u.leave(juror);
    until(u, "fetch");
    expect(seen(u, up).mine!.order).not.toMatch(/\{name\}|^'s|  /);
    u.play();
    expect(u.table.results!.headline).toMatch(/^Ana and Bo got 1 of 1 right\./);
  });

  it("gets ten people through a round two at a time, in six minutes even if nobody answers", () => {
    const t = table(10);
    const from = t.now;
    until(t, "lock", "docket");
    back(t, ...everyone(t).filter((id) => !state(t).back.includes(id)));
    until(t, "look");
    expect(state(t).line.map((d) => d.who.length)).toEqual([2, 2, 2, 2, 2]);
    expect(seen(t, null).exhibits.map((e) => e.letter).join("")).toBe("BCDEFGHIJK");
    while (state(t).round === 1) t.pass();
    expect((t.now - from) / 1000).toBeLessThan(360);
  });

  it("asks the jury about one exhibit after the other, leaves the two on the stand alone, and has the less understood one explain", () => {
    const t = session(8);
    const s = state(t);
    const [a, b] = upNow(t);
    const [juror] = others(t, a, b);
    expect(seen(t, a).mine!.ask).toBeNull();
    expect(refused(t, a, { type: "match", of: b, order: s.orders[b] })).toBe(true);
    expect(seen(t, juror).mine!.ask).toBe(a);
    t.move(juror, { type: "match", of: a, order: s.orders[a] });
    expect(seen(t, juror).mine!.ask).toBe(b);
    expect(seen(t, null).in).not.toContain(juror);
    // Two people never have the same order, so whoever gives it to the second one takes it from the first.
    t.move(juror, { type: "match", of: b, order: s.orders[a] });
    expect(seen(t, juror).mine!.picks).toEqual({ [b]: s.orders[a] });
    expect(seen(t, juror).mine!.ask).toBe(a);
    expect(seen(t, null).in).not.toContain(juror);
    t.move(juror, { type: "match", of: a, order: s.orders[b] });
    expect(seen(t, null).in).toContain(juror);
    // And if both have an answer they change places.
    t.move(juror, { type: "match", of: a, order: s.orders[a] });
    expect(seen(t, juror).mine!.picks).toEqual({ [a]: s.orders[a], [b]: s.orders[b] });
    t.move(juror, { type: "match", of: b, order: seen(t, juror).board.find((o) => o.id !== s.orders[a] && o.id !== s.orders[b] && o.id !== s.orders[juror])!.id });
    expect(seen(t, null).in).toContain(juror);
    until(t, "stamp");
    expect(seen(t, null).stamp!.cases.map((c) => c.of)).toEqual([6, 6]);
    until(t, "defend");
    expect(seen(t, null).speaker).toBe(b);
  });
});

describe("the giant stamp", () => {
  const order = ["u", "v", "w", "x", "y", "z"];
  const ruling = (...picks: Record<string, string>[]) => rule(picks.map((_, i) => `e${i}`), { e0: "x", e1: "y" }, Object.fromEntries(picks.map((p, i) => [`e${i}`, p])));
  const middle = (b: Box) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });

  it("hangs over somebody who is wrong before it comes down where it should", () => {
    const { cases } = ruling({ a: "u", b: "u", c: "x", d: "w" });
    expect(decoyOf(cases[0], order)).toBe("u");
    const [f] = stampFalls(cases, order, false);
    const first = shadowAt(shadowFrom(f) + f.come + 0.1, f)!;
    expect(first).toMatchObject(middle(cardBox(0, false)));
    const last = shadowAt(f.hit - DROP - 0.01, f)!;
    expect(last.x).toBeCloseTo(middle(cardBox(3, false)).x, 0);
    expect(last.y).toBeCloseTo(middle(cardBox(3, false)).y, 0);
    // And says nothing before that: with everybody right it starts in the middle of the board.
    const [g] = stampFalls(ruling({ a: "x", b: "x" }).cases, order, false);
    expect(shadowAt(shadowFrom(g) + 0.1, g)!.x).toBe(912);
  });

  it("has its shadow up only after the faces have landed, and one thing happens after the other", () => {
    for (const stamp of [ruling({ a: "u", b: "x", c: "w" }), ruling({ a: "u", b: "x", c: "w", d: "v" }, { a: "y", b: "u" })]) {
      const falls = stampFalls(stamp.cases, order, false);
      const beats = stampBeats(stamp, falls);
      const when = (name: string) => beats.find((b) => b.name === name)!.at;
      stamp.cases.forEach((_, i) => {
        const names = [`picks:${i}`, `aim:${i}`, `slide:${i}`, `fall:${i}`, `stamp:${i}`, `react:${i}`, `points:${i}`].map(when);
        expect(names).toEqual([...names].sort((a, b) => a - b));
        expect(stampAt(when(`stamp:${i}`), falls[i])).not.toBeNull();
      });
    }
  });

  it("gives nothing away by the way the faces stand on a card", () => {
    const people = ["a", "b", "c", "d"];
    const spots = (right: string) => faceSpots({ ...ruling({ a: "u", b: "u", c: "x", d: "x" }).cases[0], order: right }, order, false, people);
    expect(spots("u")).toEqual(spots("x"));
    for (const [id, card] of [["a", 0], ["b", 0], ["c", 3], ["d", 3]] as const) {
      const box = cardBox(card, false);
      const { x, y } = spots("x")[id];
      expect(x - 24).toBeGreaterThan(box.x);
      expect(y + 24).toBeLessThanOrEqual(box.y + box.h);
    }
  });

  it("is about one of two exhibits at a time, and then about the one who explains", () => {
    const stamp = { ...ruling({ a: "u", b: "x" }, { a: "y", b: "u" }), nobodys: [] };
    const after = (t: number) => {
      const beats = stampBeats(stamp, stampFalls(stamp.cases, order, false));
      return (name: string) => beats.some((b) => b.name === name && b.at <= t);
    };
    const show = { phase: "stamp", stamp, speaker: null } as unknown as View;
    const { cases } = stampTimes(2);
    expect([0, cases[0].picks, cases[0].points, cases[1].picks, 99].map((t) => caseNow(show, after(t)))).toEqual([-1, 0, 0, 1, 1]);
    expect(caseNow({ ...show, phase: "defend", speaker: "e0" }, () => false)).toBe(0);
    expect(caseNow({ ...show, phase: "look", stamp: undefined }, () => true)).toBe(-1);
  });

  it("makes somebody Exhibit A after the last vote has landed, and a tie one after the other", () => {
    const sheet = (x: number): Box => ({ x, y: 340, w: 200, h: 184 });
    const sheets = { a: sheet(0), b: sheet(210), c: sheet(420), d: sheet(630) };
    const one = count([{ by: "a", for: "b" }, { by: "b", for: "c" }, { by: "c", for: "b" }, { by: "d", for: "b" }], 3);
    const times = verdictTimes(one.votes.length, one.winners.length);
    const [f] = verdictFalls(one, sheets);
    expect(f.box).toBe(sheets.b);
    expect(f.over).toEqual([sheets.c]);
    expect(shadowFrom(f)).toBeGreaterThan(times.votes.at(-1)!);
    expect(times.lift - times.winner).toBeGreaterThanOrEqual(0.8);
    expect(times.points).toBeGreaterThan(times.lift);
    const tie = count([{ by: "a", for: "b" }, { by: "b", for: "a" }], 3);
    const falls = verdictFalls(tie, sheets);
    expect(falls).toHaveLength(2);
    expect(falls[1].hit - falls[0].hit).toBeCloseTo(0.4);
    const when = (name: string) => verdictBeats(tie).find((b) => b.name === name)!.at;
    expect(when("winner")).toBeCloseTo(falls[0].hit);
    expect(when("stamp:1")).toBeCloseTo(falls[1].hit);
    expect(when("lift") - when("stamp:1")).toBeGreaterThanOrEqual(0.79);
  });

  it("only casts a shadow when all the votes are for somebody who forgot to vote, and does nothing without votes", () => {
    const v = count([{ by: "a", for: "c" }, { by: "b", for: "c" }], 3);
    expect(v.winners).toEqual([]);
    const falls = verdictFalls(v, { a: cardBox(0, false), b: cardBox(1, false), c: cardBox(2, false) });
    expect(falls.map((f) => f.never)).toEqual([true]);
    expect(stampAt(falls[0].hit, falls[0])).toBeNull();
    expect(verdictFalls(count([], 3), {})).toEqual([]);
  });
});

describe("the board", () => {
  it("knows when an order takes a third line", () => {
    // At these sizes the browser makes three lines, and with one less they would be cut while they are stamped.
    for (const text of ["Something to hide behind, badly", "A fashion trend that starts tonight", "The quietest thing in this house", "A cheerleader's backup pom-pom"]) expect(linesOf(text, 255, 1.75), text).toBe(3);
    expect(linesOf("A terrible weapon", 255, 1.75)).toBe(2);
  });
});

describe("the room", () => {
  it("brings everybody in past the front of the bench", () => {
    const to = { x: 900, y: 500 };
    const way = Array.from({ length: 41 }, (_, i) => wayIn(to, i / 40));
    expect(way[0].x).toBe(38);
    expect(way.at(-1)).toEqual(to);
    // The bench stands between 104 and 348.
    for (const p of way) if (p.x > 104 && p.x < 348) expect(p.y).toBeGreaterThan(510);
  });

  it("has everybody in the line-up stand on the floor and in the picture", () => {
    for (let n = 1; n <= 10; n++) {
      const spots = lineSpots(n);
      expect(spots).toHaveLength(n);
      for (const s of spots) {
        expect(s.y).toBeGreaterThanOrEqual(420);
        expect(s.x - s.size / 2, `${n} people`).toBeGreaterThan(330);
        expect(s.x + s.size / 2, `${n} people`).toBeLessThanOrEqual(1240);
      }
    }
  });
});

describe("the end", () => {
  it("settles equal points by the votes of the whole game", () => {
    const t = table(4);
    const end = (scores: Record<string, number>, liked: Record<string, number>) => rules.results({ ...state(t), phase: "over", scores, liked }, t.info().seats)!;
    const r = end({ p1: 9, p2: 9, p3: 4, p4: 0 }, { p2: 3, p1: 1 });
    expect(r.places.map((p) => [p.id, p.place])).toEqual([["p2", 1], ["p1", 2], ["p3", 3], ["p4", 4]]);
    expect(r.headline).toBe("Ana and Bo have 9 each. The jury liked Bo more.");
    expect(end({ p1: 9, p2: 9, p3: 4, p4: 0 }, {}).headline).toBe("Hung jury: Ana and Bo share it with 9");
    // Cy has as many points and has to hear why that wasn't enough.
    const three = end({ p1: 9, p2: 9, p3: 9, p4: 2 }, { p1: 3, p2: 3, p3: 1 });
    expect(three.headline).toBe("Ana, Bo and Cy have 9 each. The jury liked Ana and Bo more.");
    expect(three.places.map((p) => p.place)).toEqual([1, 1, 3, 4]);
    expect(end({ p1: 9, p2: 8, p3: 9, p4: 2 }, { p3: 1 }).headline).toBe("Ana and Cy have 9 each. The jury liked Cy more.");
    expect(end({ p1: 9, p2: 8, p3: 3, p4: 2 }, {}).headline).toBe("Ana wins the case with 9");
  });
});

/* ------------------------------------------------------------------ */

/** Everything that somebody's phone lets them tap right now. */
function offers(t: TestTable, id: string): Move[] {
  const v = seen(t, id);
  const mine = v.mine!;
  const out: Move[] = [];
  if (v.phase === "fetch" && mine.order && !mine.back) out.push({ type: "back" }, ...(mine.canSwap ? [{ type: "swap" } as const] : []));
  if (mine.knocks) out.push({ type: "knock" });
  if (mine.canReturn) out.push({ type: "back" }, ...(v.out.includes(id) ? [{ type: "judge" } as const] : []));
  if (v.phase === "look" && (mine.ask || Object.keys(mine.picks).length))
    for (const of of v.stand.filter((x) => x !== id)) for (const o of v.board) if (!o.by && o.id !== mine.own) out.push({ type: "match", of, order: o.id });
  if (v.phase === "defend" && v.speaker === id) out.push({ type: "rest", answered: v.objections.length > 0 });
  else if (v.phase === "defend" && mine.canObject) out.push({ type: "object" });
  if (v.phase === "vote") for (const x of v.lineup!) if (x.id !== id && x.id !== mine.barred && !t.people.find((p) => p.id === x.id)!.gone) out.push({ type: "vote", for: x.id });
  return out;
}

describe("an evening that nobody planned", { timeout: 60_000 }, () => {
  it("never gets stuck, waits for nobody who can't answer, and refuses nothing that a phone offers", () => {
    for (let seed = 1; seed <= 40; seed++) {
      const rng = seededRng(seed * 7919);
      const t = table(2 + (seed % 9), seed, { rounds: 2 + (seed % 2) });
      const at = () => `seed ${seed}, ${t.step}`;
      let before = "";
      for (let i = 0; !t.over; i++) {
        expect(i, at()).toBeLessThan(3000);
        const here = t.people.filter((p) => !p.gone);
        const away = t.people.filter((p) => p.gone);
        const r = rng();
        if (r < 0.008 && here.length) t.leave(pickOne(here, rng).id);
        else if (r < 0.014 && away.length) {
          const p = pickOne(away, rng);
          p.gone = false;
          t.table = returnTable(t.table, rules as never, p.id, t.ctx()).table;
        } else if (r < 0.03) t.skip();
        else if (r < 0.035) t.pause();
        else if (r < 0.6 && here.length) {
          const p = pickOne(here, rng);
          const can = offers(t, p.id);
          if (can.length) t.move(p.id, pickOne(can, rng));
        } else if (r < 0.85 && t.table.clock) t.now = Math.max(t.now, Math.min(t.now + 700, t.table.clock.at - 401));
        else expect(t.pass(), at()).toBe(true);
        if (t.over) break;

        const tv = seen(t, null);
        expect(tv.says, at()).not.toMatch(/(^|[.?] )[a-z]|[{}]|undefined/);
        for (const id of rules.waiting(state(t))) expect(offers(t, id).length, `${at()}, waiting for ${id}`).toBeGreaterThan(0);
        if (tv.phase === "vote" && before !== "vote") expect(tv.exhibits.filter((x) => !present(t.info().seats).includes(x.id)), at()).toEqual([]);
        before = tv.phase;
      }
      expect(t.table.results!.places, at()).toHaveLength(t.people.length);
    }
  });
});

/* ------------------------------------------------------------------ */

/**
 * People with habits. `clear` is how well what they bring fits, `funny` how
 * much the room likes it, `sharp` how well they read other people's exhibits.
 */
interface Habit {
  clear: number;
  funny: number;
  sharp: number;
  votes?: "never";
  blind?: true;
  /** Stays out on purpose until the board is up, and only then chooses an object. */
  waits?: true;
}

const HABITS: Record<string, Habit> = {
  plain: { clear: 1.45, funny: 0.3, sharp: 0.5 },
  careful: { clear: 2.1, funny: 0, sharp: 0.5 },
  joker: { clear: 0.9, funny: 0.9, sharp: 0.5 },
  child: { clear: 1.8, funny: 0.7, sharp: 1.1 },
  armchair: { clear: 1.1, funny: 0.3, sharp: 0.5 },
  silent: { clear: 1.45, funny: 0.3, sharp: 0.5, votes: "never" },
  guesser: { clear: 0.2, funny: 0.3, sharp: 0.5, blind: true },
  lurker: { clear: 1.45, funny: 0.3, sharp: 0.5, waits: true },
};

/** One whole game straight through the rules, without a clock. Gives back who won. */
function night(who: readonly string[], seed: number): string[] {
  const rng: Rng = seededRng(seed);
  const bell = () => Math.sqrt(-2 * Math.log(rng() || 1e-9)) * Math.cos(2 * Math.PI * rng());
  const seats = who.map((_, i) => ({ id: `p${i + 1}`, name: `P${i + 1}`, avatar: i, bot: false, connected: true, gone: false }));
  const court: Table = { now: 0, rng, seats, options: { rounds: 2, kids: false }, gameNo: 1, seen: {}, markSeen: () => {}, timer: () => {}, clock: null };
  const habit = (id: string) => HABITS[who[Number(id.slice(1)) - 1]];
  const fits = new Map<string, number>();
  const fun = new Map<string, number>();
  const memo = (m: Map<string, number>, key: string, make: () => number) => m.get(key) ?? (m.set(key, make()), m.get(key)!);
  const best = (ids: readonly string[], worth: (id: string) => number) => ids.map((id) => ({ id, n: worth(id) })).sort((a, b) => b.n - a.n)[0]?.id;
  let s = rules.start(court);
  const send = (id: string, move: Move) => {
    const next = rules.move(s, id, move, court);
    if (isRefusal(next)) throw new Error(next.refused);
    s = next;
  };
  while (s.phase !== "over") {
    for (const id of rules.waiting(s)) {
      const h = habit(id);
      if (s.phase === "fetch") {
        if (!h.waits) send(id, { type: "back" });
      }
      else if (s.phase === "look")
        for (let v = rules.view(s, id, court); v.mine!.ask; v = rules.view(s, id, court)) {
          const of = v.mine!.ask;
          const own = orderOf(s.orders[of])!;
          const open = v.board.filter((o) => !o.by && o.id !== v.mine!.own).map((o) => o.id);
          const { clear } = habit(of);
          const [more, less] = s.late.includes(of) ? [0.6, 0.3] : [0, 0];
          const look = (o: string) =>
            memo(fits, `${s.round}${of}${o}`, () => {
              // The same order for somebody else is the hardest to tell apart.
              const like = o === s.orders[of] ? clear + more : idOf(o) === own.id ? clear + more - 0.8 : (!aboutOf(o) && orderOf(o)!.feel === own.feel ? 0.5 : 0) - less;
              return like + bell() * 0.7;
            });
          send(id, { type: "match", of, order: h.blind ? pickOne(open, rng) : best(open, (o) => look(o) + bell() * h.sharp) });
        }
      else if (s.phase === "vote" && h.votes !== "never") {
        const v = rules.view(s, id, court);
        send(id, { type: "vote", for: best(v.exhibits.map((e) => e.id).filter((x) => x !== id && x !== v.mine!.barred), (x) => memo(fun, `${s.round}${x}`, () => habit(x).funny + bell() * 0.8) + bell() * 0.6) });
      }
    }
    if (s.phase === "docket") for (const { id } of seats) if (rules.view(s, id, court).mine!.canReturn) send(id, { type: "back" });
    s = rules.timeout(s, court);
  }
  return rules.results(s, seats)!.places.filter((p) => p.place === 1).map((p) => p.id);
}

function shares(who: readonly string[], games: number): number[] {
  const won = who.map(() => 0);
  for (let g = 0; g < games; g++) {
    const first = night(who, 100 + g);
    for (const id of first) won[Number(id.slice(1)) - 1] += 1 / first.length;
  }
  return won.map((n) => n / games);
}

/** Hundreds of whole games: more than the usual five seconds on a busy machine. */
describe("balance", { timeout: 60_000 }, () => {
  it("lets the careful one, the joker, the child and the armchair all win sometimes", () => {
    const share = shares(["careful", "joker", "child", "armchair"], 180);
    for (const s of share) {
      expect(s).toBeGreaterThan(0.08);
      expect(s).toBeLessThan(0.5);
    }
  });

  it("doesn't pay to stay out until the board is up", () => {
    const [lurker, ...rest] = shares(["lurker", "plain", "plain", "plain"], 300);
    // It wins two games in five without the late fee.
    expect(lurker).toBeLessThan(Math.max(...rest));
  });

  it("doesn't pay to keep quiet at the vote, or to guess without looking", () => {
    const [plain, , silent, guesser] = shares(["plain", "plain", "silent", "guesser"], 200);
    expect(silent).toBeLessThan(plain);
    expect(guesser).toBeLessThan(plain);
  });
});
