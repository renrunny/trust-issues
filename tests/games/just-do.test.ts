import { describe, expect, it } from "vitest";
import { seededRng } from "@/game/rng";
import { habitOf, HABITS, outText } from "@/games/just-do/content";
import {
  ASK_SECONDS,
  BELL_FROM,
  BELL_LATEST,
  bellRings,
  drawDeck,
  DRY,
  halfOf,
  LAST_WORD,
  LOCK_SECONDS,
  LOCKED_OUT,
  nextPulse,
  offerFrom,
  PAYS,
  paysNow,
  putBack,
  REST,
  showTimes,
  talkSeconds,
  watchOf,
  WRONG,
} from "@/games/just-do/engine";
import meta from "@/games/just-do/meta";
import rules, { type Move, type News, type Paper, type State, type Times, type View } from "@/games/just-do/rules";
import { askLine, FRESH, guessNote, headline, lateLine, paperLine, tell, timesLine, usefulLine } from "@/games/just-do/told";
import { isRefusal, type PlayerId, type Table } from "@/hub/contract";
import { TestTable } from "../hub/harness";

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const table = (people: number, minutes = 15, seed = 5) => new TestTable(meta, rules, { people, seed, options: { minutes }, pocket: true });
const state = (t: TestTable) => t.table.state as State;
const view = (t: TestTable, me: PlayerId | null) => t.view(me).view as View;
const send = (t: TestTable, me: PlayerId, move: Move, quiet = false) => t.move(me, move, { quiet });
/** What the player is told, or null if the move went through. */
const refusal = (t: TestTable, me: PlayerId, move: Move) => {
  const res = send(t, me, move, true);
  return res.ok ? null : res.message;
};
/** The second of the game. */
const at = (t: TestTable) => state(t).from + (t.now - (t.table.clock!.at - t.table.clock!.total)) / 1000;
/** Lets seconds pass, and everything that is due in them. */
const wait = (t: TestTable, seconds: number) => {
  const end = t.now + seconds * 1000;
  while (!t.over && t.table.clock && t.table.clock.at <= end) t.pass();
  t.now = Math.max(t.now, end);
};
const ids = (t: TestTable) => t.people.map((p) => p.id);
/** Everybody takes the habit in this place of their three. */
const takeAll = (t: TestTable, n = 0) => ids(t).forEach((id) => send(t, id, { type: "take", n }));
const toLastCall = (t: TestTable) => {
  while (!state(t).last) t.pass();
};
const toBell = (t: TestTable) => {
  while (state(t).phase === "pick" || state(t).phase === "talk") t.pass();
};
const pile = (t: TestTable, id: PlayerId) => state(t).piles[id];
const news = (t: TestTable): News => view(t, null).news.at(-1)!;
/** What everybody else will read about somebody's habit. */
const outside = (t: TestTable, id: PlayerId) => outText(habitOf(state(t).people[id].habit!), t.people.find((p) => p.id === id)!.name);
/** `who` is paid for `by` so many times, with the rest in between. */
const paid = (t: TestTable, who: PlayerId, by: PlayerId, times: number) => {
  for (let i = 0; i < times; i++) {
    send(t, who, { type: "saw", who: by });
    wait(t, REST);
  }
};
const guess = (t: TestTable, by: PlayerId, who: PlayerId, yes: boolean) => {
  send(t, by, { type: "guess", who });
  t.now += 3000;
  send(t, who, { type: "verdict", n: state(t).asks.find((a) => a.who === who)!.n, yes });
};

/* ------------------------------------------------------------------ */
/* The numbers                                                         */
/* ------------------------------------------------------------------ */

describe("what things are worth", () => {
  it("pays 1, 2 or 3 depending on how often people do it, and double from last call on", () => {
    expect(PAYS).toEqual({ often: 1, sometimes: 2, seldom: 3 });
    expect([paysNow("often", true), paysNow("sometimes", true), paysNow("seldom", true)]).toEqual([2, 4, 6]);
  });

  it("can't be flooded: even the most frequent habit pays at most twice a minute", () => expect(60 / REST).toBeLessThanOrEqual(2));

  it("gives whoever guesses right half the pile, and the odd one", () => {
    expect([0, 1, 2, 7, 20].map(halfOf)).toEqual([0, 1, 1, 4, 10]);
  });
});

describe("whom you are paid for", () => {
  const row = (n: number) => Array.from({ length: n }, (_, i) => `p${i}`);

  it("is everybody else, up to four people", () => {
    expect(watchOf(row(2), "p1")).toEqual(["p0"]);
    expect(watchOf(row(4), "p1")).toEqual(["p0", "p2", "p3"]);
  });

  it("is two people in a longer row, at most two stools away, and everybody is watched by two", () => {
    for (const n of [5, 6, 7, 8]) {
      const watched: Record<string, number> = {};
      row(n).forEach((id, i) => {
        const them = watchOf(row(n), id);
        expect(them).toHaveLength(2);
        expect(them).toEqual([...them].sort());
        for (const o of them) {
          expect(o).not.toBe(id);
          expect(Math.abs(Number(o.slice(1)) - i), `${id} of ${n} watches ${o}`).toBeLessThanOrEqual(2);
          watched[o] = (watched[o] ?? 0) + 1;
        }
      });
      expect(Object.values(watched), `${n} people`).toEqual(Array(n).fill(2));
    }
    // In the middle of the bar it is simply the two beside you.
    expect(watchOf(row(8), "p3")).toEqual(["p2", "p4"]);
  });

  it("is nobody for somebody who isn't there", () => expect(watchOf(row(3), "p9")).toEqual([]));
});

describe("the three on offer", () => {
  const often = (list: string[]) => list.map((id) => habitOf(id).often);

  it("are a frequent one, one that happens now and then and a rare one, of three kinds, one of them to be seen", () => {
    for (let seed = 1; seed <= 30; seed++) {
      const deck = drawDeck(HABITS, seededRng(seed));
      const three = offerFrom(deck, habitOf, 4);
      expect(often(three)).toEqual(["often", "sometimes", "seldom"]);
      const kinds = three.map((id) => habitOf(id).kind);
      expect(new Set(kinds).size).toBe(3);
      expect(kinds.some((k) => k !== "say" && k !== "talk")).toBe(true);
      expect(Object.values(deck).flat()).not.toEqual(expect.arrayContaining([three[0]]));
    }
  });

  it("has no rare one with two people, where only one person can do it", () => {
    for (let seed = 1; seed <= 30; seed++) {
      const three = offerFrom(drawDeck(HABITS, seededRng(seed)), habitOf, 2);
      expect(often(three)).toEqual(["often", "often", "sometimes"]);
      expect(three.every((id) => !habitOf(id).from)).toBe(true);
    }
  });

  it("starts with habits nobody has had lately", () => {
    const seen = Object.fromEntries(HABITS.filter((_, i) => i % 2).map((h, i) => [h.id, 1000 + i]));
    const deck = drawDeck(HABITS, seededRng(3), seen);
    for (const shelf of Object.values(deck)) {
      const fresh = shelf.map((id) => seen[id] === undefined);
      expect(fresh.lastIndexOf(true)).toBeLessThan(fresh.indexOf(false));
    }
  });

  it("never runs out, however often people are caught", () => {
    const deck = drawDeck(HABITS, seededRng(4));
    for (let i = 0; i < 400; i++) {
      const three = offerFrom(deck, habitOf, 2 + (i % 7));
      expect(new Set(three).size).toBe(3);
      for (const id of three) putBack(deck, habitOf(id));
    }
    expect(Object.values(deck).flat()).toHaveLength(HABITS.length);
  });
});

describe("the bell", () => {
  it("never rings in the first two minutes of last call, always within four, and after about three", () => {
    const rng = seededRng(11);
    const rang = Array.from({ length: 2000 }, () => {
      let since = 0;
      do since += nextPulse(999, 0, since);
      while (!bellRings(since, rng));
      return since;
    });
    expect(Math.min(...rang)).toBe(BELL_FROM);
    expect(Math.max(...rang)).toBe(BELL_LATEST);
    const mean = rang.reduce((a, b) => a + b, 0) / rang.length;
    expect(mean).toBeGreaterThan(155);
    expect(mean).toBeLessThan(185);
  });
});

describe("the show at the end", () => {
  it("gives every newspaper time to be read, and is over before anybody looks for their coat", () => {
    for (let n = 1; n <= 8; n++) {
      const t = showTimes(n);
      expect(t.spin).toHaveLength(n);
      t.spin.forEach((spin, i) => {
        expect(t.land[i]).toBeGreaterThan(spin);
        expect(t.counts[i]).toBeGreaterThan(t.land[i] + 0.7);
        expect((t.spin[i + 1] ?? t.end) - t.counts[i]).toBeGreaterThan(2);
      });
      expect(t.end).toBeLessThanOrEqual(33);
    }
  });
});

/* ------------------------------------------------------------------ */
/* Words                                                               */
/* ------------------------------------------------------------------ */

describe("the habits", () => {
  it("are at least 110, no two the same, enough of each sort", () => {
    expect(HABITS.length).toBeGreaterThanOrEqual(110);
    expect(new Set(HABITS.map((h) => h.id)).size).toBe(HABITS.length);
    expect(new Set(HABITS.map((h) => h.text.toLowerCase())).size).toBe(HABITS.length);
    for (const often of ["often", "sometimes", "seldom"] as const) expect(HABITS.filter((h) => h.often === often).length).toBeGreaterThanOrEqual(30);
  });

  it("fit on a front page and are written the way the house writes", () => {
    for (const { text, note } of HABITS) {
      expect(text).toMatch(/^Somebody [^.]+$/);
      expect(text.length, text).toBeLessThanOrEqual(50);
      if (note !== undefined) {
        expect(note, note).toMatch(/[.?]$/);
        expect(note.length, note).toBeLessThanOrEqual(52);
      }
      for (const line of [text, note ?? ""]) expect(line, line).not.toMatch(/[!–—\u{1F000}-\u{1FFFF}]|\bTV\b|bartender|waiter|waitress|stranger|drunk|money|weight|\bex\b/iu);
    }
  });

  it("speak of the owner as you on the owner's phone, and by name on all the others", () => {
    for (const h of HABITS) {
      expect(outText(h, "Dana").replace(/"[^"]*"/g, ""), h.id).not.toMatch(/\byou\b|\byour\b|you're|@/i);
      expect(outText(h, "Dana").includes("Dana"), h.id).toBe(h.kind === "you");
      expect(outText(h, "Grandma Jo").length, h.id).toBeLessThanOrEqual(50);
    }
    const t = table(3);
    state(t).people.p1.offer![0] = "your-joke";
    takeAll(t);
    send(t, "p1", { type: "saw", who: "p2" });
    guess(t, "p2", "p1", true);
    const read = (me: PlayerId | null) => tell(view(t, me).news.at(-1)!, me, (id) => t.people.find((p) => p.id === id)!.name).big;
    expect(read("p1")).toBe("Somebody laughs at something you said");
    expect([read("p2"), read("p3"), read(null)]).toEqual(Array(3).fill("Somebody laughs at something Ana said"));
  });

  it("don't mind the phones: nothing pays for looking at one's own, which everybody does all evening", () => {
    for (const { text } of HABITS) expect(text).not.toMatch(/their (own )?phone/);
  });
});

const NAMES: Record<PlayerId, string> = { a: "Grandma Jo", b: "Christopher", c: "Aunt Theresa", d: "Bo", e: "Cy" };
const name = (id: PlayerId) => NAMES[id];

describe("what the phones say", () => {
  const words = { text: "Somebody nods", note: null };
  const at0 = { n: 1, at: 0 };

  it("tells each phone its own side of a payment", () => {
    const first: News = { ...at0, type: "paid", who: "a", by: "b", points: 1, again: false };
    expect(tell(first, "b", name)).toEqual({ big: "You just did something.", small: "Grandma Jo gets 1 peanut." });
    expect(tell({ ...first, again: true, points: 2 }, "b", name)).toEqual({ big: "You did it again.", small: "Grandma Jo gets 2 peanuts." });
    expect(tell(first, "a", name).big).toBe("You get 1 peanut.");
    expect(tell({ ...first, again: true }, "c", name).big).toBe("Christopher did it again.");
    expect(tell(first, null, name).big).toBe("Christopher did something.");
  });

  it("says where the peanuts go after a guess, also when there are none", () => {
    const wrong: News = { ...at0, type: "wrong", who: "a", by: "b", points: 3 };
    expect(tell(wrong, "b", name).small).toBe("3 of your peanuts go to Grandma Jo.");
    expect(tell({ ...wrong, points: 1 }, "b", name).small).toBe("1 of your peanuts goes to Grandma Jo.");
    expect(tell({ ...wrong, points: 0 }, "b", name).small).toBe("You had nothing to lose.");
    for (const me of ["a", "c", null]) {
      const { big, small } = tell({ ...wrong, points: 0 }, me, name);
      expect(`${big} ${small}`).not.toMatch(/\d/);
    }
    const caught: News = { ...at0, type: "caught", who: "a", by: "b", took: 4, habit: words, times: [["b", 3]] };
    for (const me of ["a", "b", "c", null]) expect(tell(caught, me, name).big).toBe("Somebody nods");
    expect(tell(caught, "c", name).small).toBe("Christopher takes 4 peanuts from Grandma Jo.");
  });

  it("has one line for whoever asks, one for whoever is asked and one for the rest", () => {
    const lines = ["b", "a", "c", null].map((me) => askLine({ who: "a", by: "b" }, me, name));
    expect(lines).toEqual(["Say it to Grandma Jo's face. One thing, out loud.", "Did Christopher get it?", "Christopher has a theory about Grandma Jo.", "Christopher has a theory about Grandma Jo."]);
  });

  it("counts truthfully who did it: nobody, one, two, some and everybody", () => {
    const line = (times: Times, here = ["a", "b", "c", "d", "e"]) => timesLine(times, here, "a", name);
    expect(line([])).toBe("Nobody did it. Not once.");
    expect(line([["b", 1]])).toBe("Christopher did it. Once.");
    expect(line([["b", 9]])).toBe("Christopher did it 9 times.");
    expect(line([["b", 2], ["c", 2]])).toBe("Christopher and Aunt Theresa did it twice each.");
    expect(line([["b", 4], ["c", 2], ["d", 1]])).toBe("Christopher 4 times, Aunt Theresa twice and Bo once.");
    expect(line([["b", 4], ["c", 2], ["d", 1], ["e", 1]])).toBe("Everybody did it. 8 times in all.");
    expect(line([["b", 4], ["c", 2], ["d", 1], ["e", 1]], ["a", "b", "c", "d", "e", "f"])).toBe("4 people did it. 8 times in all.");
  });

  it("doesn't laugh at a habit that was only just chosen", () => {
    const paper: Paper = { who: "a", habit: words, times: [], age: FRESH - 1 };
    expect(paperLine(paper, ["a", "b"], name)).toBe("It never got its chance.");
    expect(paperLine({ ...paper, age: FRESH }, ["a", "b"], name)).toBe("Nobody did it. Not once.");
    expect(paperLine({ ...paper, times: [["b", 1]] }, ["a", "b"], name)).toBe("Christopher did it. Once.");
  });

  it("thanks whoever did the most for the others, with two people, with ties and with nobody", () => {
    expect(usefulLine({ a: 0, b: 0 }, name)).toBeNull();
    expect(usefulLine({ a: 3, b: 9 }, name)).toBe("Most useful person tonight: Christopher. 9 peanuts, all for Grandma Jo.");
    expect(usefulLine({ a: 9, b: 9 }, name)).toBe("You were equally useful to each other. 9 peanuts each.");
    expect(usefulLine({ a: 1, b: 9, c: 2 }, name)).toMatch(/Christopher\. 9 peanuts, all for other people/);
    expect(usefulLine({ a: 9, b: 9, c: 2 }, name)).toMatch(/Grandma Jo and Christopher\. 9 peanuts each/);
    expect(usefulLine({ a: 9, b: 9, c: 9 }, name)).toMatch(/^3 people were equally useful/);
  });

  it("says roughly how late it is, and never when the bell will ring", () => {
    const early = { last: false, talk: 720 };
    expect([0, 400, 640, 715].map((at) => lateLine(early, at))).toEqual(["Last call in about 12 minutes", "Last call in about 5 minutes", "Last call in about a minute", "Last call any second"]);
    expect(lateLine({ last: true, talk: 720 }, 800)).toBe("Last call. Double until the bell.");
  });

  it("has a last line for a winner, a tie and an empty bowl", () => {
    expect(headline({ a: 4, b: 12 }, name)).toBe("Christopher wins with 12 peanuts");
    expect(headline({ a: 12, b: 12, d: 3 }, name)).toBe("Grandma Jo and Christopher share it with 12 peanuts each");
    expect(headline({ a: 0, b: 0 }, name)).toMatch(/^Nobody/);
  });
});

/* ------------------------------------------------------------------ */
/* At the table                                                        */
/* ------------------------------------------------------------------ */

describe("choosing a habit", () => {
  it("starts the talking as soon as everybody has one", () => {
    const t = table(3);
    expect(t.step).toBe("pick");
    send(t, "p1", { type: "take", n: 0 });
    send(t, "p2", { type: "take", n: 1 });
    expect(rules.waiting(state(t))).toEqual(["p3"]);
    send(t, "p3", { type: "take", n: 2 });
    expect(t.step).toBe("talk");
    expect(at(t)).toBeCloseTo(0);
  });

  it("doesn't wait for somebody who isn't looking, and lets them choose later", () => {
    const t = table(3);
    send(t, "p1", { type: "take", n: 0 });
    send(t, "p2", { type: "take", n: 0 });
    t.pass();
    expect(t.step).toBe("talk");
    expect(refusal(t, "p3", { type: "saw", who: "p1" })).toMatch(/Choose a habit/);
    expect(refusal(t, "p1", { type: "guess", who: "p3" })).toMatch(/choosing/);
    wait(t, 240);
    send(t, "p3", { type: "take", n: 1 });
    send(t, "p3", { type: "saw", who: "p1" });
    expect(pile(t, "p3")).toBe(2);
  });

  it("is for good", () => {
    const t = table(2);
    send(t, "p1", { type: "take", n: 0 });
    expect(refusal(t, "p1", { type: "take", n: 1 })).toMatch(/already have/);
  });

  it("never offers the same habit to two people", () => {
    const t = table(8);
    const all = ids(t).flatMap((id) => state(t).people[id].offer!);
    expect(new Set(all).size).toBe(24);
  });
});

describe("being paid", () => {
  it("pays whoever tapped, tells everybody who did it, and doesn't say what", () => {
    const t = table(3);
    takeAll(t, 1);
    send(t, "p1", { type: "saw", who: "p3" });
    expect(pile(t, "p1")).toBe(PAYS.sometimes);
    expect(news(t)).toMatchObject({ type: "paid", who: "p1", by: "p3", points: 2, again: false });
    expect(state(t).made.p3).toBe(2);
    wait(t, REST);
    send(t, "p1", { type: "saw", who: "p3" });
    expect(news(t)).toMatchObject({ again: true });
  });

  it("rests for half a minute after each payment", () => {
    const t = table(2);
    takeAll(t);
    send(t, "p1", { type: "saw", who: "p2" });
    wait(t, REST - 1);
    expect(refusal(t, "p1", { type: "saw", who: "p2" })).toMatch(/just been paid/);
    // Somebody else's phone has nothing to do with it.
    send(t, "p2", { type: "saw", who: "p1" });
    wait(t, 1);
    send(t, "p1", { type: "saw", who: "p2" });
    expect(pile(t, "p1")).toBe(2);
  });

  it("doesn't pay for what I do myself, or for somebody too far away", () => {
    const t = table(8);
    takeAll(t);
    expect(refusal(t, "p1", { type: "saw", who: "p1" })).toMatch(/Your own/);
    expect(refusal(t, "p1", { type: "saw", who: "p6" })).toMatch(/beside you/);
    expect(view(t, "p1").mine!.watch).toEqual(["p2", "p3"]);
    send(t, "p1", { type: "saw", who: "p3" });
  });

  it("pays double from last call on, and says so in the habit", () => {
    const t = table(2);
    takeAll(t, 0);
    expect(view(t, "p1").mine!.habit!.pays).toBe(1);
    toLastCall(t);
    expect(news(t)).toMatchObject({ type: "last" });
    expect(view(t, "p1").mine!.habit!.pays).toBe(2);
    send(t, "p1", { type: "saw", who: "p2" });
    expect(pile(t, "p1")).toBe(2);
  });
});

describe("saying it to their face", () => {
  it("takes half the pile if they got it, shows the habit to everybody and hands out a new one", () => {
    const t = table(3);
    takeAll(t, 2);
    paid(t, "p1", "p2", 3);
    expect(pile(t, "p1")).toBe(9);
    const text = outside(t, "p1");
    expect(JSON.stringify(view(t, "p2"))).not.toContain(JSON.stringify(text));
    guess(t, "p2", "p1", true);
    expect([pile(t, "p1"), pile(t, "p2")]).toEqual([4, 5]);
    expect(news(t)).toMatchObject({ type: "caught", who: "p1", by: "p2", took: 5, habit: { text }, times: [["p2", 3]] });
    for (const me of ["p2", "p3", null]) expect(JSON.stringify(view(t, me))).toContain(JSON.stringify(text));
    expect(view(t, "p1").mine!.offer).toHaveLength(3);
    expect(view(t, "p2").people.p1).toEqual({ pile: 4, habit: false, paid: 0 });
  });

  it("costs three if they didn't, and they get them", () => {
    const t = table(2);
    takeAll(t, 2);
    paid(t, "p1", "p2", 1);
    paid(t, "p2", "p1", 3);
    const before = pile(t, "p1");
    guess(t, "p2", "p1", false);
    expect(pile(t, "p1")).toBe(before + WRONG);
    expect(pile(t, "p2")).toBe(3);
    expect(state(t).people.p1.habit).not.toBeNull();
  });

  it("costs no more than there is", () => {
    const t = table(2);
    takeAll(t, 0);
    paid(t, "p1", "p2", 1);
    guess(t, "p2", "p1", false);
    expect([pile(t, "p1"), pile(t, "p2")]).toEqual([1, 0]);
    expect(news(t)).toMatchObject({ type: "wrong", points: 0 });
  });

  it("can't be tried on the same person again for two minutes, but on others it can", () => {
    const t = table(3);
    takeAll(t);
    paid(t, "p1", "p2", 1);
    paid(t, "p3", "p2", 1);
    guess(t, "p2", "p1", false);
    expect(refusal(t, "p2", { type: "guess", who: "p1" })).toMatch(/two minutes/);
    expect(view(t, "p2").mine!.locks.p1).toBeCloseTo(at(t) + LOCKED_OUT);
    guess(t, "p2", "p3", false);
    guess(t, "p3", "p1", false);
    wait(t, LOCKED_OUT);
    expect(view(t, "p2").mine!.locks).toEqual({});
    send(t, "p2", { type: "guess", who: "p1" });
  });

  it("needs something to go on: a habit that hasn't paid yet can't be guessed", () => {
    const t = table(2);
    takeAll(t);
    expect(refusal(t, "p2", { type: "guess", who: "p1" })).toMatch(/hasn't paid yet/);
    paid(t, "p1", "p2", 1);
    guess(t, "p2", "p1", true);
    send(t, "p1", { type: "take", n: 0 });
    expect(refusal(t, "p2", { type: "guess", who: "p1" })).toMatch(/hasn't paid yet/);
  });

  it("is one at a time, for whoever asks and for whoever is asked", () => {
    const t = table(3);
    takeAll(t);
    for (const id of ["p1", "p3"]) send(t, id, { type: "saw", who: "p2" });
    send(t, "p2", { type: "guess", who: "p1" });
    expect(refusal(t, "p2", { type: "guess", who: "p3" })).toBe("One guess at a time.");
    expect(refusal(t, "p3", { type: "guess", who: "p1" })).toBe("Bo is asking Ana right now.");
    expect(refusal(t, "p1", { type: "guess", who: "p1" })).toMatch(/yours already/);
    // Only the person who was asked can answer, and only that question.
    expect(refusal(t, "p3", { type: "verdict", n: state(t).asks[0].n, yes: true })).toMatch(/gone/);
    expect(refusal(t, "p1", { type: "verdict", n: 999, yes: false })).toMatch(/gone/);
  });

  it("says under every face why it can't be guessed, exactly when the rules would refuse", () => {
    const t = table(5, 10, 9);
    const rng = seededRng(2);
    const notes = new Set<string>();
    for (let i = 0; i < 350 && (state(t).phase === "pick" || state(t).phase === "talk"); i++) {
      const id = ids(t)[Math.floor(rng() * 5)];
      const move = rules.bot(view(t, id), id, t.rng, t.info());
      if (move) send(t, id, move);
      wait(t, 1 + rng() * 2);
      if (state(t).phase !== "talk") continue;
      const saved = structuredClone(t.table);
      for (const by of ids(t))
        for (const who of ids(t)) {
          if (who === by) continue;
          const note = guessNote(view(t, by), by, who, at(t), (x) => x);
          expect(refusal(t, by, { type: "guess", who }) === null, `${by} on ${who}: ${note}`).toBe(note === null);
          t.table = structuredClone(saved);
          notes.add((note ?? "free").replace(/^p\d|\d:\d\d$/, ""));
        }
    }
    expect([...notes].sort()).toEqual([" is asking", "again in ", "free", "hasn't been paid yet", "is choosing a new one", "one guess at a time"].sort());
  });

  it("costs nobody anything if there is no answer", () => {
    const t = table(3);
    takeAll(t);
    paid(t, "p1", "p2", 1);
    t.asleep.add("p1");
    send(t, "p2", { type: "guess", who: "p1" });
    expect(rules.waiting(state(t))).toContain("p1");
    wait(t, ASK_SECONDS + 20);
    expect(state(t).asks).toEqual([]);
    expect(state(t).news.some((x) => x.type === "silent")).toBe(true);
    expect([pile(t, "p1"), pile(t, "p2")]).toEqual([1, 0]);
    expect(view(t, "p2").mine!.locks).toEqual({});
  });
});

describe("a habit that doesn't pay", () => {
  it("may be swapped after four dry minutes, and everybody sees what it was", () => {
    const t = table(2);
    takeAll(t);
    const text = outside(t, "p1");
    expect(view(t, "p1").mine!.swapFrom).toBeCloseTo(DRY);
    wait(t, DRY - 5);
    expect(refusal(t, "p1", { type: "swap" })).toMatch(/longer/);
    // Nobody else can see that it is on offer.
    expect(JSON.stringify(view(t, "p2"))).not.toContain(String(Math.round(view(t, "p1").mine!.swapFrom)) + '"');
    wait(t, 5);
    send(t, "p1", { type: "swap" });
    expect(news(t)).toMatchObject({ type: "swapped", who: "p1", habit: { text }, times: [] });
    expect(view(t, "p1").mine!.offer).toHaveLength(3);
  });

  it("isn't dry any more once it has paid", () => {
    const t = table(2);
    takeAll(t);
    wait(t, 200);
    send(t, "p1", { type: "saw", who: "p2" });
    wait(t, 100);
    expect(refusal(t, "p1", { type: "swap" })).toMatch(/longer/);
  });

  it("can't be swapped from under a question", () => {
    const t = table(2);
    takeAll(t);
    paid(t, "p1", "p2", 1);
    wait(t, DRY);
    send(t, "p2", { type: "guess", who: "p1" });
    expect(refusal(t, "p1", { type: "swap" })).toMatch(/Answer first/);
  });
});

describe("last call and the bell", () => {
  it("begins three minutes before the time is up, and the bell comes two to four minutes later", () => {
    for (const minutes of [10, 15, 20]) {
      const t = table(2, minutes, minutes);
      takeAll(t);
      toLastCall(t);
      expect(state(t).lastFrom).toBeCloseTo(talkSeconds(minutes));
      const from = at(t);
      toBell(t);
      expect(state(t).from - from).toBeGreaterThanOrEqual(BELL_FROM);
      expect(state(t).from - from).toBeLessThanOrEqual(BELL_LATEST);
    }
  });

  it("keeps the moment of the bell from everybody, itself included", () => {
    const t = table(2);
    takeAll(t);
    toLastCall(t);
    // Two tables that are the same down to the last bit, and other tosses from here on.
    const saved = structuredClone(t.table);
    const now = t.now;
    const rang = new Set<number>();
    for (let seed = 1; seed <= 12; seed++) {
      t.table = structuredClone(saved);
      t.now = now;
      t.rng = seededRng(seed);
      toBell(t);
      rang.add(Math.round(state(t).from));
    }
    expect(rang.size).toBeGreaterThan(3);
  });

  it("still takes a tap and a guess that were on their way when it rang", () => {
    const t = table(3);
    takeAll(t);
    paid(t, "p3", "p2", 1);
    toBell(t);
    expect(state(t).phase).toBe("lock");
    expect(t.step).toBe("talk");
    t.now += 900;
    send(t, "p1", { type: "saw", who: "p2" });
    expect(pile(t, "p1")).toBe(2);
    send(t, "p2", { type: "guess", who: "p3" });
    t.pass();
    expect(state(t)).toMatchObject({ phase: "lock", held: true });
  });

  it("waits for the answer to a question that is still open, and then for nothing else", () => {
    const t = table(2);
    takeAll(t);
    paid(t, "p1", "p2", 4);
    toBell(t);
    send(t, "p2", { type: "guess", who: "p1" });
    t.pass();
    expect(rules.waiting(state(t))).toEqual(["p1"]);
    expect(t.table.clock!.total).toBe(LAST_WORD * 1000);
    expect(refusal(t, "p2", { type: "saw", who: "p1" })).toMatch(/bell/);
    t.now += 4000;
    send(t, "p1", { type: "verdict", n: state(t).asks[0].n, yes: true });
    expect(state(t).phase).toBe("show");
    expect([pile(t, "p1"), pile(t, "p2")]).toEqual([2, 2]);
    // The habit has come out already, and there was no time for another.
    expect(state(t).papers.map((p) => p.who)).toEqual(["p2"]);
  });

  it("doesn't wait forever", () => {
    const t = table(2);
    takeAll(t);
    paid(t, "p1", "p2", 1);
    toBell(t);
    send(t, "p2", { type: "guess", who: "p1" });
    t.pass();
    t.pass();
    expect(state(t).phase).toBe("show");
    expect(pile(t, "p1")).toBe(1);
  });

  it("shows every habit, smallest pile first, and who did it how often", () => {
    const t = table(3);
    takeAll(t, 1);
    paid(t, "p1", "p2", 1);
    paid(t, "p1", "p3", 3);
    paid(t, "p3", "p2", 1);
    toBell(t);
    t.pass();
    const v = view(t, null);
    expect(v.papers.map((p) => p.who)).toEqual(["p2", "p3", "p1"]);
    expect(v.papers[2].times).toEqual([["p3", 3], ["p2", 1]]);
    expect(v.papers[0].times).toEqual([]);
    expect(v.made).toEqual({ p1: 0, p2: 4, p3: 6 });
    expect(t.table.clock).toMatchObject({ steady: true, total: showTimes(3).end * 1000 });
    t.pass();
    // One page to argue about, for as long as people like.
    expect(t.step).toBe("page");
    expect(t.view("p1").carryOn).not.toBeNull();
    t.pass();
    expect(t.over).toBe(true);
    expect(t.table.results!.places[0]).toMatchObject({ id: "p1", place: 1, score: 8 });
  });

  it("can be hurried along by the host: first to last call, then to the bell", () => {
    const t = table(2);
    takeAll(t);
    wait(t, 33);
    t.skip();
    expect(state(t)).toMatchObject({ phase: "talk", last: true });
    expect(state(t).lastFrom).toBeCloseTo(33, 0);
    t.now += 5000;
    t.skip();
    expect(state(t).phase).toBe("lock");
  });
});

describe("life goes on", () => {
  it("lets somebody vanish for four minutes without losing a peanut", () => {
    const t = table(3);
    takeAll(t);
    paid(t, "p3", "p1", 2);
    t.asleep.add("p3");
    send(t, "p1", { type: "guess", who: "p3" });
    wait(t, 240);
    expect(pile(t, "p3")).toBe(2);
    t.asleep.delete("p3");
    send(t, "p3", { type: "saw", who: "p1" });
    expect(pile(t, "p3")).toBe(3);
  });

  it("closes the row when somebody leaves, and forgets questions to and from them", () => {
    const t = table(5);
    takeAll(t);
    expect(view(t, "p1").mine!.watch).toEqual(["p2", "p3"]);
    send(t, "p1", { type: "saw", who: "p2" });
    send(t, "p2", { type: "guess", who: "p1" });
    t.leave("p2");
    expect(state(t).asks).toEqual([]);
    expect(view(t, "p1").mine!.watch).toEqual(["p3", "p4", "p5"]);
    expect(refusal(t, "p3", { type: "guess", who: "p2" })).toMatch(/not here/);
    expect(rules.waiting(state(t))).not.toContain("p2");
    t.play();
    expect(t.table.results!.places).toHaveLength(5);
  });

  it("rings the bell when only one person is left", () => {
    const t = table(2);
    takeAll(t);
    paid(t, "p1", "p2", 2);
    t.leave("p2");
    expect(state(t).phase).toBe("lock");
    t.play();
    expect(t.table.results!.places[0]).toMatchObject({ id: "p1", score: 2 });
  });

  it("starts a latecomer level with the smallest pile", () => {
    const t = table(3);
    takeAll(t, 1);
    paid(t, "p1", "p2", 3);
    paid(t, "p2", "p1", 2);
    paid(t, "p3", "p1", 1);
    t.arrive("p50");
    expect(pile(t, "p50")).toBe(2);
    send(t, "p50", { type: "take", n: 0 });
    send(t, "p50", { type: "saw", who: "p1" });
    expect(pile(t, "p50")).toBe(3);
  });

  it("holds its breath in a pause", () => {
    const t = table(2);
    takeAll(t);
    send(t, "p1", { type: "saw", who: "p2" });
    const before = at(t);
    t.pause(300_000);
    expect(at(t)).toBeCloseTo(before);
    expect(refusal(t, "p1", { type: "saw", who: "p2" })).toMatch(/just been paid/);
  });

  it("doesn't give the habit away to anybody, from the first second to the bell", () => {
    const t = table(4);
    const secret = ids(t).flatMap((id) => state(t).people[id].offer!.flatMap((h) => [habitOf(h).text, outText(habitOf(h), t.people.find((p) => p.id === id)!.name)].map((text) => [id, text] as const)));
    takeAll(t, 2);
    paid(t, "p1", "p2", 2);
    toLastCall(t);
    for (const me of [null, ...ids(t)]) {
      const wire = JSON.stringify(t.view(me));
      for (const [owner, text] of secret) if (owner !== me) expect(wire).not.toContain(JSON.stringify(text).slice(1, -1));
      if (me) expect(wire).toContain(JSON.stringify(view(t, me).mine!.habit!.text).slice(1, -1));
    }
    toBell(t);
    expect(view(t, "p2").papers).toEqual([]);
  });

  it("plays whole evenings with computers that watch, tap, guess and answer", () => {
    for (const n of [2, 5, 8]) {
      const t = table(n, 10, n);
      const types = new Set<string>();
      for (let i = 0; i < 3000 && !t.over; i++) {
        for (const id of ids(t)) {
          if (state(t).phase !== "pick" && state(t).phase !== "talk") break;
          const move = rules.bot(view(t, id), id, t.rng, t.info());
          if (move === null) continue;
          t.now += 100;
          send(t, id, move);
          types.add(move.type);
        }
        wait(t, 5);
      }
      expect(t.over).toBe(true);
      expect([...types].sort()).toEqual(["guess", "saw", "take", "verdict"]);
      expect(t.table.results!.together).toBeUndefined();
    }
  });
});

/* ------------------------------------------------------------------ */
/* Balance                                                             */
/* ------------------------------------------------------------------ */

type Style = "usual" | "never" | "wild";

/**
 * A quick model of people, without the 139 habits: things happen at the rates
 * the habits were sorted by, whoever did it finds out with some luck, and
 * bystanders with less. The big simulation behind the numbers is described in
 * the spec; this one is here to shout when somebody changes a number.
 */
function evening(styles: Style[], shelf: (i: number) => number, seed: number) {
  const n = styles.length;
  const rng = seededRng(seed);
  const row = styles.map((_, i) => `p${i}`);
  const clock = { from: 0, total: 0 };
  let now = 0;
  const fake: Table = {
    get now() {
      return now * 1000;
    },
    get clock() {
      return { elapsed: Math.min(clock.total, now - clock.from), total: clock.total, steady: true };
    },
    rng,
    seats: row.map((id) => ({ id, name: id, avatar: 0, bot: false, connected: true, gone: false })),
    options: { minutes: 15 },
    gameNo: 1,
    seen: {},
    markSeen: () => {},
    timer: (seconds) => void ((clock.from = now), (clock.total = seconds ?? 0)),
  };
  let s = rules.start(fake);
  const move = (id: string, m: Move) => {
    const next = rules.move(s, id, m, fake);
    if (isRefusal(next)) return false;
    s = next;
    return true;
  };
  row.forEach((id, i) => move(id, { type: "take", n: shelf(i) }));
  /** Who has understood whose habit: 1, or 2 for somebody who only thinks so. */
  const idea: Record<string, number> = {};
  let caught = 0;
  let before: number[] = [];
  /** Times a minute for one person, and the luck it takes to understand a habit from one payment: the frequent ones hide well. */
  const rate = { often: 1.2, sometimes: 0.5, seldom: 0.27 };
  const clue = { often: 0.15, sometimes: 0.21, seldom: 0.28 };
  const seen = n === 2 ? 0.8 : n === 4 ? 0.6 : 0.7;
  const watched = row.map((id) => watchOf(row, id));
  for (now = 1; s.phase === "pick" || s.phase === "talk"; now++) {
    if (now - clock.from >= clock.total) {
      const last = s.last;
      s = rules.timeout(s, fake);
      if (s.last && !last) before = row.map((id) => s.piles[id]);
      continue;
    }
    for (const [o, owner] of row.entries()) {
      const p = s.people[owner];
      if (p.offer) {
        if (rng() < 0.1) move(owner, { type: "take", n: shelf(o) });
        continue;
      }
      if (now % 30 === 0 && move(owner, { type: "swap" })) continue;
      const { often } = habitOf(p.habit!);
      for (const doer of watched[o]) {
        if (rng() > (rate[often] / 60) * seen || !move(owner, { type: "saw", who: doer })) continue;
        for (const [j, by] of row.entries()) {
          if (by === owner || styles[j] === "never") continue;
          const key = `${by}:${owner}`;
          const near = Math.abs(j - row.indexOf(doer)) <= 1;
          if (styles[j] === "wild") idea[key] = by === doer ? (rng() < clue[often] ? 1 : 2) : 0;
          else if (!idea[key] && rng() < clue[often] * (by === doer ? 1 : near ? 0.25 : 0)) idea[key] = rng() < 0.62 ? 1 : 2;
        }
      }
      for (const by of row) {
        const key = `${by}:${owner}`;
        if (!idea[key] || rng() > 0.15 || !move(by, { type: "guess", who: owner })) continue;
        const right = idea[key] === 1;
        move(owner, { type: "verdict", n: s.asks.at(-1)!.n, yes: right });
        if (right) {
          caught++;
          for (const other of row) idea[`${other}:${owner}`] = 0;
        } else idea[key] = 0;
        break;
      }
    }
  }
  const end = row.map((id) => s.piles[id]);
  const share = (piles: number[]) => piles.map((x) => (x === Math.max(...piles) ? 1 / piles.filter((y) => y === x).length : 0));
  const won = share(end);
  return { won, caught, leaderWon: share(before).reduce((sum, x, i) => sum + x * won[i], 0) };
}

describe("balance", () => {
  /** How often seats of this kind win, where 1 is their fair share. */
  const index = (n: number, games: number, mine: (i: number, g: number) => boolean, play: (g: number) => number[]) => {
    let won = 0;
    let seats = 0;
    for (let g = 0; g < games; g++) play(g).forEach((w, i) => mine(i, g) && ((won += w), seats++));
    return (won / seats) * n;
  };

  it("doesn't pay to sit back and never guess, or to guess after every flash", () => {
    for (const n of [2, 4, 8]) {
      const odd = (i: number, g: number) => (i + g) % 2 === 0;
      for (const style of ["never", "wild"] as const) {
        const got = index(n, 160 / n, odd, (g) => evening(Array.from({ length: n }, (_, i) => (odd(i, g) ? style : "usual")), (i) => (i + g) % 3, 100 + g).won);
        expect(got, `${style}, ${n} people`).toBeLessThan(0.9);
      }
    }
  });

  it("makes the frequent, the occasional and the rare habit worth about the same", () => {
    const won = [0, 0, 0];
    const games = 120;
    for (let g = 0; g < games; g++) evening(Array(6).fill("usual"), (i) => (i + g) % 3, 700 + g).won.forEach((w, i) => (won[(i + g) % 3] += w));
    for (const w of won) {
      expect((w / games) * 3, `${won}`).toBeGreaterThan(0.6);
      expect((w / games) * 3, `${won}`).toBeLessThan(1.5);
    }
  });

  it("catches somebody in most evenings, and doesn't decide them before last call", () => {
    for (const [n, few, many, most] of [[2, 0.8, 3.5, 0.9], [4, 2.5, 9, 0.75], [8, 4, 14, 0.7]]) {
      const all = Array.from({ length: 45 }, (_, g) => evening(Array(n).fill("usual"), (i) => (i + g) % 3, 40 + g));
      const mean = (f: (e: (typeof all)[number]) => number) => all.reduce((sum, e) => sum + f(e), 0) / all.length;
      expect(mean((e) => e.caught), `${n} people`).toBeGreaterThan(few);
      expect(mean((e) => e.caught), `${n} people`).toBeLessThan(many);
      expect(mean((e) => e.leaderWon), `${n} people`).toBeLessThan(most);
    }
  });
});

it("leaves room for late taps after the bell", () => expect(LOCK_SECONDS).toBeGreaterThanOrEqual(1.5));
