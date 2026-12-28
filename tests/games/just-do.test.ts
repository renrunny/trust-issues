import { describe, expect, it } from "vitest";
import { seededRng } from "@/game/rng";
import { habitOf, HABITS, outText } from "@/games/just-do/content";
import {
  BELL_FROM,
  BELL_LATEST,
  bellRings,
  drawDeck,
  DRY,
  halfOf,
  LAST_WORD,
  LOCK_SECONDS,
  NEWS,
  nextPulse,
  offerFrom,
  PAYS,
  paysNow,
  putBack,
  REST,
  showTimes,
  STALE_NEWS,
  talkSeconds,
  watchOf,
  WRONG,
} from "@/games/just-do/engine";
import meta from "@/games/just-do/meta";
import { emptyList, owedAt, pilesOnTable, turnTo, type Moment } from "@/games/just-do/playlist";
import rules, { type Move, type News, type Paper, type State, type Times, type View } from "@/games/just-do/rules";
import { askLine, FRESH, guessNote, headline, knowButton, lateLine, NO_PAPER, paperLine, pickLine, stakes, talkLine, tell, timesLine, usefulLine } from "@/games/just-do/told";
import { isRefusal, type PlayerId, type Table } from "@/hub/contract";
import { returnTable } from "@/hub/table";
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
const named = (t: TestTable) => (id: PlayerId) => t.people.find((p) => p.id === id)!.name;
/** What everybody else will read about somebody's habit. */
const outside = (t: TestTable, id: PlayerId) => outText(habitOf(state(t).people[id].habit!), t.people.find((p) => p.id === id)!.name);
/** `who` is paid for `by` so many times, with the rest in between. */
const paid = (t: TestTable, who: PlayerId, by: PlayerId, times: number) => {
  for (let i = 0; i < times; i++) {
    send(t, who, { type: "saw", who: by });
    wait(t, REST);
  }
};
/** Whoever guesses puts peanuts on it, so they have to have some. */
const feed = (t: TestTable, ...ids: PlayerId[]) => ids.forEach((id) => (state(t).piles[id] = 5));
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

  it("can't be flooded: even the most frequent habit pays at most three times a minute, and one nod only once", () => {
    expect(60 / REST).toBeLessThanOrEqual(3);
    // People have ten seconds to tap.
    expect(REST).toBeGreaterThanOrEqual(20);
  });

  it("gives whoever guesses right half the pile, and the odd one", () => {
    expect([0, 1, 2, 7, 20].map(halfOf)).toEqual([0, 1, 1, 4, 10]);
  });
});

describe("whom you are paid for", () => {
  const row = (n: number) => Array.from({ length: n }, (_, i) => `p${i}`);

  it("is everybody else, up to five people", () => {
    expect(watchOf(row(2), "p1")).toEqual(["p0"]);
    expect(watchOf(row(5), "p1")).toEqual(["p0", "p2", "p3", "p4"]);
  });

  it("is whoever sits beside you in a longer row, always both ways, and nobody at the ends is left with one", () => {
    for (const n of [6, 7, 8]) {
      row(n).forEach((id, i) => {
        const them = watchOf(row(n), id);
        expect(them).toEqual([...them].sort());
        expect(them).not.toContain(id);
        // Nobody sees their neighbor do it and finds no button.
        for (const beside of [row(n)[i - 1], row(n)[i + 1]]) if (beside) expect(them, `${id} of ${n}`).toContain(beside);
        expect(them.length, `${id} of ${n}`).toBeGreaterThanOrEqual(2);
        expect(them.length, `${id} of ${n}`).toBeLessThanOrEqual(3);
        for (const o of them) {
          expect(Math.abs(Number(o.slice(1)) - i)).toBeLessThanOrEqual(2);
          expect(watchOf(row(n), o), `${o} and ${id} of ${n}`).toContain(id);
        }
      });
    }
    expect(watchOf(row(8), "p0")).toEqual(["p1", "p2"]);
    expect(watchOf(row(8), "p3")).toEqual(["p2", "p4"]);
    expect(watchOf(row(8), "p5")).toEqual(["p4", "p6", "p7"]);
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

  it("never put a count on what somebody drinks, eats or can't help", () => {
    // At the end the whole bar reads "Mike did it 14 times", and the owner has been hoping for more all evening.
    const never = /\bsips?\b|\bdrinks\b|clink|toast|\border|\beats\b|gets up|restroom|\btwice\b|same thing|stutter|accent|\bvoice\b|\bum\b|"like"|"so"|sentence with|blink|eyelid|teeth|mouth|\bhair\b|\bnails\b|yawn|cough|sniff|sneez|sweat/i;
    for (const h of HABITS) expect(h.text, h.id).not.toMatch(never);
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
    feed(t, "p2");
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
    const first: News = { ...at0, type: "paid", who: "a", by: "b", points: 1, again: false, nth: 1 };
    expect(tell(first, "b", name)).toEqual({ big: "You just did something.", small: "Grandma Jo gets 1 peanut." });
    expect(tell({ ...first, again: true, points: 2 }, "b", name)).toEqual({ big: "You did it again.", small: "Grandma Jo gets 2 peanuts." });
    expect(tell(first, "a", name)).toEqual({ big: "You get 1 peanut.", small: "Look innocent." });
    // The best trick in the game is given away once, after the second payment, and only to the owner.
    expect([1, 2, 3].map((nth) => /wait a little/.test(tell({ ...first, nth }, "a", name).small))).toEqual([false, true, false]);
    expect(tell({ ...first, nth: 2 }, "b", name).small).not.toMatch(/wait/);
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
    // Paid once, and lost it all on a guess of their own.
    for (const me of ["a", "b", "c", null]) expect(tell({ ...caught, took: 0 }, me, name).small).toMatch(/^(You|Christopher) knew\. There was nothing left to take\.$/);
  });

  it("says what a guess can win and lose, before anybody opens their mouth", () => {
    const people = (a: number, b: number) => ({ people: { a: { pile: a, habit: true, paid: 2 }, b: { pile: b, habit: true, paid: 2 } } });
    expect(stakes(people(9, 5), "a", "b", name)).toEqual(["Right: 3 for you.", "Wrong: 3 for Christopher."]);
    expect(stakes(people(1, 4), "a", "b", name)).toEqual(["Right: 2 for you.", "Wrong: 1 for Christopher."]);
    expect(stakes(people(2, 0), "a", "b", name)).toEqual(["Right: only the glory.", "Wrong: 2 for Christopher."]);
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
    // With three nobody stands out.
    expect(usefulLine({ a: 9, b: 9, c: 9 }, name)).toBeNull();
  });

  it("says roughly how late it is, and never when the bell will ring", () => {
    const early = { last: false, talk: 720 };
    expect([0, 400, 640, 715].map((at) => lateLine(early, at))).toEqual(["Last call in about 12 minutes", "Last call in about 5 minutes", "Last call in about a minute", "Last call any second"]);
    expect(lateLine({ last: true, talk: 720 }, 800)).toBe("Last call. Double until the bell.");
  });

  it("says one thing at a time while people talk: a question, what to do now, or nothing", () => {
    const t = table(2);
    const line = (me: PlayerId) => talkLine(view(t, me), me, at(t), named(t));
    takeAll(t);
    expect(line("p1")).toBe("When Bo does\u00a0it, tap.");
    paid(t, "p1", "p2", 1);
    paid(t, "p2", "p1", 1);
    expect(line("p1")).toBeNull();
    send(t, "p2", { type: "guess", who: "p1" });
    expect([line("p1"), line("p2")]).toEqual(["Did Bo get it?", "Say it to Ana's face. One thing, out loud."]);
    send(t, "p1", { type: "verdict", n: state(t).asks[0].n, yes: true });
    expect(line("p1")).toBe("Take one of these. Keep it to yourself.");
    expect(line("p2")).toBeNull();
    toLastCall(t);
    expect(line("p2")).toBeNull();
    // Nobody is told to hurry when it is over.
    toBell(t);
    expect([line("p1"), line("p2")]).toEqual(["The bell has rung.", "The bell has rung."]);
    const three = table(3);
    takeAll(three);
    expect(talkLine(view(three, "p1"), "p1", 0, named(three))).toBe("When somebody\u00a0does\u00a0it, tap who it was.");
  });

  it("tells two people, and everybody in a long row, whom they are paid for, by name, before they choose and until they are paid", () => {
    const two = table(2);
    expect(pickLine(view(two, "p1"), named(two))).toBe("Three habits. Take the\u00a0one Bo does all the time.");
    const five = table(5);
    expect(pickLine(view(five, "p1"), named(five))).toBe("Three habits. Take the\u00a0one they do all the time.");
    const t = table(8);
    const [second, third] = ["p2", "p3"].map(named(t));
    expect(pickLine(view(t, "p1"), named(t))).toBe(`Three habits. Take the\u00a0one ${second} and ${third} do all the time.`);
    takeAll(t);
    expect(talkLine(view(t, "p1"), "p1", 0, named(t))).toBe(`When ${second} or ${third} does\u00a0it, tap.`);
    const [, , , , , sixth, seventh, eighth] = ids(t).map(named(t));
    expect(view(t, "p7").mine!.watch).toEqual(["p6", "p8"]);
    expect(talkLine(view(t, "p6"), "p6", 0, named(t))).toBe(`When ${named(t)("p5")}, ${seventh} or ${eighth} does\u00a0it, tap.`);
    expect(talkLine(view(t, "p7"), "p7", 0, named(t))).toBe(`When ${sixth} or ${eighth} does\u00a0it, tap.`);
  });

  it("writes like the house: short, no shouting, no dashes", () => {
    const t = table(3);
    takeAll(t);
    for (const line of [...meta.howto, meta.tagline, NO_PAPER, talkLine(view(t, "p1"), "p1", 0, named(t))]) expect(line).not.toMatch(/[!–—]/);
    // In a game about touching faces nobody is told to tap one, unless it is on a phone.
    for (const line of meta.howto) if (/\btap\b/i.test(line)) expect(line).toMatch(/on your phone/);
  });

  it("has a last line for a winner, a tie and an empty bowl", () => {
    expect(headline({ a: 4, b: 12 }, name)).toBe("Christopher wins with 12 peanuts");
    expect(headline({ a: 12, b: 12, d: 3 }, name)).toBe("Grandma Jo and Christopher share it with 12 peanuts each");
    expect(headline({ a: 0, b: 0 }, name)).toMatch(/^Nobody/);
  });
});

/* ------------------------------------------------------------------ */
/* What comes first                                                    */
/* ------------------------------------------------------------------ */

describe("the order of the news on one phone", () => {
  const paidNews = (n: number, at: number, who: PlayerId, by: PlayerId): News => ({ n, at, type: "paid", who, by, points: 1, again: false, nth: 1 });
  const caught = (n: number, at: number): News => ({ n, at, type: "caught", who: "c", by: "d", took: 2, habit: { text: "Somebody nods", note: null }, times: [] });
  const wrong = (n: number, at: number, who: PlayerId, by: PlayerId): News => ({ n, at, type: "wrong", who, by, points: 3 });
  /** The phone of "me", which has been open for a while. */
  const phone = () => {
    const list = emptyList();
    const news: News[] = [];
    const look = (t: number, more: Partial<Moment> = {}) => {
      const next = turnTo(list, news, { t, me: "me", on: true, hold: false, bell: false, ...more });
      return { n: list.now?.news.n ?? null, start: list.now?.start, next, owed: owedAt(list, t).map((x) => x.n) };
    };
    look(0);
    return { news, look };
  };

  it("shows me at once that I did it, whatever was being said about the others", () => {
    const { news, look } = phone();
    news.push(paidNews(1, 10, "a", "b"), paidNews(2, 10.1, "b", "a"));
    expect(look(10.2).n).toBe(1);
    news.push(paidNews(3, 10.5, "a", "me"));
    // The peanuts of the one that is cut off are there at once.
    expect(look(10.6)).toMatchObject({ n: 3, start: 10.6, owed: [3, 2] });
    // All of the picture, and then the rest.
    expect(look(10.6 + NEWS.yellow - 0.1).n).toBe(3);
    expect(look(10.6 + NEWS.yellow).n).toBe(2);
    expect(look(10.6 + NEWS.yellow + NEWS.paid).n).toBeNull();
  });

  it("plays the picture twice if I did it for two people, one after the other", () => {
    const { news, look } = phone();
    news.push(paidNews(1, 10, "a", "me"), paidNews(2, 10.2, "b", "me"));
    expect(look(10.3).n).toBe(1);
    expect(look(11).n).toBe(1);
    expect(look(10.3 + NEWS.yellow).n).toBe(2);
  });

  it("lets me read how my own guess went first", () => {
    const { news, look } = phone();
    news.push(wrong(1, 10, "a", "me"));
    look(10.1);
    news.push(paidNews(2, 10.5, "a", "me"));
    expect(look(10.6).n).toBe(1);
    expect(look(10.1 + NEWS.wrong).n).toBe(2);
    // One between two others doesn't stand in the way.
    const other = phone();
    other.news.push(wrong(1, 10, "a", "b"));
    other.look(10.1);
    other.news.push(paidNews(2, 10.5, "a", "me"));
    expect(other.look(10.6).n).toBe(2);
  });

  it("puts a newspaper before everything, at the same second on all phones, and shows me afterwards that I did it", () => {
    const { news, look } = phone();
    news.push(paidNews(1, 10, "a", "me"));
    look(10.1);
    news.push(caught(2, 10.4));
    expect(look(10.9)).toMatchObject({ n: 2, start: 10.4 + NEWS.spinAfter });
    const gone = 10.4 + NEWS.spinAfter + NEWS.paper;
    expect(look(gone - 0.1).n).toBe(2);
    // It was cut off before anybody can have got the joke, and it isn't old yet.
    expect(gone - 10).toBeLessThan(STALE_NEWS);
    expect(look(gone).n).toBe(1);
  });

  it("shows nothing over a question or the bell, and no old news to a phone that was asleep", () => {
    const { news, look } = phone();
    news.push(paidNews(1, 10, "a", "me"));
    expect(look(10.1, { hold: true }).n).toBeNull();
    expect(look(11).n).toBe(1);
    expect(look(11.2, { bell: true }).n).toBeNull();
    news.push(paidNews(2, 20, "a", "me"));
    expect(look(20 + STALE_NEWS).n).toBeNull();
    // Opened in the middle of a newspaper: it joins the others where they are.
    const list = emptyList();
    turnTo(list, [paidNews(1, 10, "a", "me"), caught(2, 20)], { t: 24, me: "me", on: true, hold: false, bell: false });
    expect(list.now).toMatchObject({ news: { n: 2 }, start: 20 + NEWS.spinAfter });
    expect(list.queue).toEqual([]);
  });

  it("looks again when something changes, and never when there is nothing to come", () => {
    const { news, look } = phone();
    news.push(paidNews(1, 10, "a", "b"));
    const landed = look(10).next!;
    expect(landed).toBeGreaterThan(10);
    expect(look(landed)).toMatchObject({ n: 1, owed: [], next: 10 + NEWS.paid });
    expect(look(10 + NEWS.paid)).toMatchObject({ n: null, next: null });
  });

  it("keeps the peanuts where they are until they have crossed", () => {
    const people = { people: { a: { pile: 6, habit: true, paid: 1 }, b: { pile: 5, habit: true, paid: 1 }, c: { pile: 1, habit: false, paid: 0 }, d: { pile: 4, habit: true, paid: 2 } } };
    expect(pilesOnTable(people, [])).toEqual({ a: 6, b: 5, c: 1, d: 4 });
    expect(pilesOnTable(people, [paidNews(1, 0, "a", "b"), wrong(2, 0, "b", "d"), caught(3, 0)])).toEqual({ a: 5, b: 2, c: 3, d: 5 });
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
    expect(refusal(t, "p1", { type: "guess", who: "p3" })).toMatch(/hasn't paid yet/);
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

  it("keeps the numbers at the top of the phones to itself until the show: they would say how a guess went before the newspaper does", () => {
    const t = table(3);
    takeAll(t);
    paid(t, "p1", "p2", 2);
    expect(rules.scores!(state(t))).toEqual({});
    toBell(t);
    expect(rules.scores!(state(t))).toEqual({});
    t.pass();
    expect(state(t).phase).toBe("show");
    expect(rules.scores!(state(t))).toEqual({ p1: 2, p2: 0, p3: 0 });
  });

  it("rests for twenty seconds after each payment", () => {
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
    expect(refusal(t, "p1", { type: "saw", who: "p6" })).toMatch(/too far away/);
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
    paid(t, "p2", "p1", 1);
    expect([pile(t, "p1"), pile(t, "p2")]).toEqual([9, 3]);
    const text = outside(t, "p1");
    expect(JSON.stringify(view(t, "p2"))).not.toContain(JSON.stringify(text));
    guess(t, "p2", "p1", true);
    expect([pile(t, "p1"), pile(t, "p2")]).toEqual([4, 8]);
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

  it("costs no more than there is, and is never free", () => {
    const t = table(2);
    takeAll(t, 0);
    paid(t, "p1", "p2", 1);
    // Nothing to lose is not a way to play: somebody could read out the whole list.
    expect(refusal(t, "p2", { type: "guess", who: "p1" })).toMatch(/you have none/);
    paid(t, "p2", "p1", 1);
    guess(t, "p2", "p1", false);
    expect([pile(t, "p1"), pile(t, "p2")]).toEqual([2, 0]);
    expect(news(t)).toMatchObject({ type: "wrong", points: 1 });
    expect(refusal(t, "p2", { type: "guess", who: "p1" })).toMatch(/you have none/);
  });

  it("needs something to go on: a habit that hasn't paid yet can't be guessed", () => {
    const t = table(2);
    takeAll(t);
    feed(t, "p2");
    expect(refusal(t, "p2", { type: "guess", who: "p1" })).toMatch(/hasn't paid yet/);
    paid(t, "p1", "p2", 1);
    guess(t, "p2", "p1", true);
    // While they are choosing, and until the new one has paid.
    expect(refusal(t, "p2", { type: "guess", who: "p1" })).toMatch(/hasn't paid yet/);
    send(t, "p1", { type: "take", n: 0 });
    expect(refusal(t, "p2", { type: "guess", who: "p1" })).toMatch(/hasn't paid yet/);
  });

  it("asks one question at a time of anybody, and only they can answer it", () => {
    const t = table(3);
    takeAll(t);
    for (const id of ["p1", "p3"]) send(t, id, { type: "saw", who: "p2" });
    feed(t, "p2", "p3");
    send(t, "p2", { type: "guess", who: "p1" });
    const { n } = state(t).asks[0];
    expect(refusal(t, "p3", { type: "guess", who: "p1" })).toBe("Bo is asking Ana right now.");
    expect(refusal(t, "p1", { type: "guess", who: "p1" })).toMatch(/yours already/);
    expect(refusal(t, "p3", { type: "verdict", n, yes: true })).toMatch(/gone/);
    expect(refusal(t, "p1", { type: "verdict", n: 999, yes: false })).toMatch(/gone/);
    // The same thumb twice is one question.
    expect(refusal(t, "p2", { type: "guess", who: "p1" })).toBeNull();
    expect(state(t).asks).toEqual([{ n, who: "p1", by: "p2" }]);
    // Whoever turns to somebody else has dropped it.
    send(t, "p2", { type: "guess", who: "p3" });
    expect(state(t).asks.map((a) => a.who)).toEqual(["p3"]);
    expect(refusal(t, "p1", { type: "verdict", n, yes: false })).toMatch(/gone/);
  });

  it("can't be sat out: the question stays until it is answered, and holds up nobody else", () => {
    const t = table(3);
    takeAll(t);
    paid(t, "p1", "p2", 1);
    feed(t, "p1", "p2");
    t.asleep.add("p1");
    send(t, "p2", { type: "guess", who: "p1" });
    wait(t, 200);
    expect(rules.waiting(state(t))).toContain("p1");
    expect(view(t, "p1").asks).toHaveLength(1);
    // The others go on being paid, and whoever asked can ask somebody else.
    send(t, "p2", { type: "saw", who: "p3" });
    send(t, "p3", { type: "saw", who: "p2" });
    expect([pile(t, "p1"), pile(t, "p2")]).toEqual([5, 6]);
    t.asleep.delete("p1");
    send(t, "p1", { type: "verdict", n: state(t).asks[0].n, yes: true });
    expect([pile(t, "p1"), pile(t, "p2")]).toEqual([2, 9]);
  });

  it("still counts a payment that was on its way when the question came", () => {
    const t = table(2);
    takeAll(t);
    paid(t, "p1", "p2", 1);
    feed(t, "p2");
    send(t, "p2", { type: "guess", who: "p1" });
    t.now += 600;
    send(t, "p1", { type: "saw", who: "p2" });
    expect(pile(t, "p1")).toBe(2);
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
          const v = view(t, by);
          const note = guessNote(v, by, who, (x) => x);
          // Tapping a second time on the one I'm asking does no harm.
          expect(refusal(t, by, { type: "guess", who }) === null, `${by} on ${who}: ${note}`).toBe(note === null || note === "is thinking about it");
          t.table = structuredClone(saved);
          notes.add((note ?? "free").replace(/^p\d/, ""));
          if (note === null) expect(knowButton(v, by, (x) => x)).toBe("I know somebody's");
        }
    }
    expect([...notes].sort()).toEqual([" is asking", "costs peanuts, and you have none", "free", "hasn't been paid yet", "is thinking about it"].sort());
  });

  it("has a button only while there is somebody it would work on", () => {
    const t = table(2);
    const button = () => knowButton(view(t, "p2"), "p2", named(t));
    takeAll(t);
    expect(button()).toBeNull();
    paid(t, "p1", "p2", 1);
    expect(button()).toBeNull();
    paid(t, "p2", "p1", 1);
    expect(button()).toBe("I know Ana's");
    guess(t, "p2", "p1", true);
    expect(button()).toBeNull();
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
    wait(t, 5);
    // Only their own phone brings it up.
    expect(talkLine(view(t, "p1"), "p1", at(t), named(t))).toMatch(/swap it/);
    const others = JSON.stringify(t.view("p2"));
    state(t).people.p1.paidAt = at(t) - 1;
    expect(JSON.stringify(t.view("p2"))).toBe(others);
    state(t).people.p1.paidAt = 0;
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
    feed(t, "p2");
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
    feed(t, "p2");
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
    feed(t, "p2");
    toBell(t);
    send(t, "p2", { type: "guess", who: "p1" });
    t.pass();
    expect(rules.waiting(state(t))).toEqual(["p1"]);
    expect(t.table.clock!.total).toBe(LAST_WORD * 1000);
    expect(refusal(t, "p2", { type: "saw", who: "p1" })).toMatch(/bell/);
    t.now += 4000;
    send(t, "p1", { type: "verdict", n: state(t).asks[0].n, yes: true });
    expect([pile(t, "p1"), pile(t, "p2")]).toEqual([2, 7]);
    // Everybody reads what it was, and then the show begins without another word from anybody.
    expect(state(t)).toMatchObject({ phase: "lock", held: true, asks: [] });
    expect(rules.waiting(state(t))).toEqual([]);
    expect(t.table.clock!.total).toBe((NEWS.spinAfter + NEWS.paper) * 1000);
    expect(news(t)).toMatchObject({ type: "caught", who: "p1", at: state(t).from });
    t.pass();
    expect(state(t).phase).toBe("show");
    // The habit has come out already, and there was no time for another. Nobody is asked to choose one either.
    expect(view(t, "p1").papers.map((p) => p.who)).toEqual(["p2"]);
    expect(view(t, "p1").mine).toMatchObject({ offer: null, habit: null });
    expect(refusal(t, "p1", { type: "take", n: 0 })).toMatch(/bell/);
  });

  it("lets a newspaper finish that came out just before or just after the bell, once, and not if somebody skips it", () => {
    const start = (seed: number) => {
      const t = table(3, 15, seed);
      takeAll(t);
      paid(t, "p1", "p2", 1);
      paid(t, "p3", "p1", 1);
      feed(t, "p2");
      toBell(t);
      return t;
    };
    const t = start(5);
    t.now += 500;
    send(t, "p2", { type: "guess", who: "p1" });
    send(t, "p1", { type: "verdict", n: state(t).asks[0].n, yes: true });
    t.pass();
    // A second and a half of bell, and then the rest of the paper.
    expect(state(t)).toMatchObject({ phase: "lock", held: true, read: true });
    expect(view(t, "p3").held).toBe(true);
    expect(at(t) + t.table.clock!.total / 1000).toBeCloseTo(news(t).at + NEWS.spinAfter + NEWS.paper, 1);
    // Nothing else can happen any more.
    expect(refusal(t, "p2", { type: "saw", who: "p1" })).toMatch(/bell/);
    expect(refusal(t, "p2", { type: "guess", who: "p3" })).toMatch(/bell/);
    t.skip();
    expect(state(t).phase).toBe("show");

    // Somebody who leaves doesn't take the paper with them.
    const u = start(6);
    send(u, "p2", { type: "guess", who: "p1" });
    u.pass();
    send(u, "p1", { type: "verdict", n: state(u).asks[0].n, yes: false });
    expect(u.table.clock!.total).toBe(NEWS.wrong * 1000);
    u.leave("p3");
    expect(state(u).phase).toBe("lock");
    u.pass();
    expect(state(u).phase).toBe("show");
  });

  it("doesn't wait forever", () => {
    const t = table(2);
    takeAll(t);
    paid(t, "p1", "p2", 1);
    feed(t, "p2");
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

  it("doesn't take a Skip that was pressed twice, or a moment too late, for the bell", () => {
    const t = table(3);
    takeAll(t);
    toLastCall(t);
    t.now += 300;
    t.skip();
    expect(state(t)).toMatchObject({ phase: "talk", last: true });
    // Somebody who means it gets their bell.
    t.skip();
    expect(state(t).phase).toBe("lock");
  });

  it("listens to a Skip at any second", () => {
    for (const second of [0.2, 7, 18.8, 19.3]) {
      const t = table(2);
      takeAll(t);
      wait(t, second);
      t.skip();
      expect(state(t).last, `at ${second}`).toBe(true);
    }
  });
});

describe("life goes on", () => {
  it("lets somebody vanish for four minutes without losing a peanut", () => {
    const t = table(3);
    takeAll(t);
    paid(t, "p3", "p1", 2);
    feed(t, "p1");
    t.asleep.add("p3");
    send(t, "p1", { type: "guess", who: "p3" });
    wait(t, 240);
    expect(pile(t, "p3")).toBe(2);
    t.asleep.delete("p3");
    send(t, "p3", { type: "verdict", n: state(t).asks[0].n, yes: false });
    expect(pile(t, "p3")).toBe(5);
    send(t, "p3", { type: "saw", who: "p1" });
    expect(pile(t, "p3")).toBe(6);
  });

  it("closes the row when somebody leaves, and forgets questions to and from them", () => {
    const t = table(7);
    takeAll(t);
    expect(view(t, "p4").mine!.watch).toEqual(["p3", "p5"]);
    send(t, "p1", { type: "saw", who: "p2" });
    send(t, "p2", { type: "saw", who: "p1" });
    send(t, "p2", { type: "guess", who: "p1" });
    t.leave("p2");
    expect(state(t).asks).toEqual([]);
    expect(view(t, "p1").mine!.watch).toEqual(["p3", "p4"]);
    expect(view(t, "p4").mine!.watch).toEqual(["p1", "p3", "p5"]);
    expect(refusal(t, "p3", { type: "guess", who: "p2" })).toMatch(/not here/);
    expect(rules.waiting(state(t))).not.toContain("p2");
    t.play();
    expect(t.table.results!.places).toHaveLength(7);
  });

  it("gives somebody who comes back their chair, their peanuts and their habit", () => {
    const t = table(3);
    takeAll(t);
    paid(t, "p2", "p1", 2);
    const { habit } = state(t).people.p2;
    t.leave("p2");
    wait(t, 30);
    t.people[1].gone = false;
    t.table = returnTable(t.table, rules, "p2", t.ctx()).table;
    expect(state(t).row).toEqual(["p1", "p2", "p3"]);
    expect(state(t).people.p2.habit).toBe(habit);
    send(t, "p2", { type: "saw", who: "p3" });
    expect(pile(t, "p2")).toBe(3);
  });

  it("never gets stuck, whoever leaves in whatever moment", () => {
    for (const people of [2, 3, 6])
      for (let moment = 0; moment < 14; moment++) {
        const t = table(people, 10, 60 + moment);
        for (let i = 0; i < moment * 6 && !t.over; i++) {
          for (const id of ids(t)) {
            const move = state(t).phase === "talk" || state(t).phase === "pick" ? rules.bot(view(t, id), id, t.rng, t.info()) : null;
            if (move) send(t, id, move, true);
          }
          wait(t, 9);
        }
        if (!t.over) t.leave("p2");
        for (const p of t.people) t.asleep.add(p.id);
        for (let i = 0; i < 400 && !t.over; i++) t.pass();
        expect(t.over, `${people} people, moment ${moment}, stuck at ${t.step}`).toBe(true);
      }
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

  it("sends the others exactly the same whatever my habit is, in every phase up to the show", () => {
    const t = table(4);
    const other = (id: string) => HABITS.find((h) => h.often === habitOf(id).often && h.id !== id && !Object.values(state(t).people).some((p) => p.habit === h.id || p.offer?.includes(h.id)))!.id;
    const same = (moment: string) => {
      const wires = () => [null, "p2", "p3", "p4"].map((me) => JSON.stringify(t.view(me)));
      const before = wires();
      const saved = structuredClone(t.table);
      const p = state(t).people.p1;
      if (p.offer) p.offer = p.offer.map(other);
      if (p.habit) p.habit = other(p.habit);
      expect(wires(), moment).toEqual(before);
      t.table = saved;
    };
    same("pick");
    takeAll(t, 1);
    paid(t, "p1", "p2", 2);
    feed(t, "p2");
    same("talk");
    send(t, "p2", { type: "guess", who: "p1" });
    same("asked");
    toLastCall(t);
    same("last call");
    toBell(t);
    same("the bell");
    t.pass();
    expect(state(t)).toMatchObject({ phase: "lock", held: true });
    same("one last answer");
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

type Style = "usual" | "never" | "wild" | "list";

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
  /** Questions from somebody who reads out the list. */
  let read = 0;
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
          if (by === owner || styles[j] === "never" || styles[j] === "list") continue;
          const key = `${by}:${owner}`;
          const near = Math.abs(j - row.indexOf(doer)) <= 1;
          if (styles[j] === "wild") idea[key] = by === doer ? (rng() < clue[often] ? 1 : 2) : 0;
          else if (!idea[key] && rng() < clue[often] * (by === doer ? 1 : near ? 0.25 : 0)) idea[key] = rng() < 0.62 ? 1 : 2;
        }
      }
      // Somebody who simply reads out one habit after the other.
      for (const [j, by] of row.entries())
        if (styles[j] === "list" && by !== owner && now % 8 === 0 && move(by, { type: "guess", who: owner }) && ++read) move(owner, { type: "verdict", n: s.asks.at(-1)!.n, yes: rng() < 0.06 });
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
  return { won, caught, read, leaderWon: share(before).reduce((sum, x, i) => sum + x * won[i], 0) };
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

  it("stops somebody who reads out one habit after the other: every guess has to be earned first", () => {
    for (const n of [2, 4]) {
      const all = Array.from({ length: 40 }, (_, g) => evening(["list", ...Array<Style>(n - 1).fill("usual")], (i) => (i + g) % 3, 300 + g));
      const mean = (f: (e: (typeof all)[number]) => number) => all.reduce((sum, e) => sum + f(e), 0) / all.length;
      expect(mean((e) => e.read), `${n} people, questions`).toBeLessThan(25);
      expect(mean((e) => e.won[0]) * n, `${n} people, wins`).toBeLessThan(0.6);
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
