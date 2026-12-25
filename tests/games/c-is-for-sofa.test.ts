import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { seededRng } from "@/game/rng";
import { lettersFor, LEXICON, playBot } from "@/games/c-is-for-sofa/bot";
import { artOf, drawDeck, drawings, limitText, near, warmupId, wordId } from "@/games/c-is-for-sofa/content";
import { FIGURES, figureOf } from "@/games/c-is-for-sofa/content/figures";
import { HOW, LOOK, WHO } from "@/games/c-is-for-sofa/content/limits";
import { initials, startingWith, THING_IDS, THINGS } from "@/games/c-is-for-sofa/content/things";
import { SURE, WARMUPS } from "@/games/c-is-for-sofa/content/warmups";
import { BODY, BODY_LETTERS, FOUR, HARD, isRude, NOT_ON_TV, THREE } from "@/games/c-is-for-sofa/content/words";
import { arguable, judge, nextFrame, pairUp, PAY, remember, showTimes, squeezeIn, teamSizes, type Guess, type Met, type Photo, type Terms, type Verdict } from "@/games/c-is-for-sofa/engine";
import { aLetter, foundLine, LINES, readLine, ruleLine, waitLine, wasLine, wordLine } from "@/games/c-is-for-sofa/lines";
import meta from "@/games/c-is-for-sofa/meta";
import { POSES } from "@/games/c-is-for-sofa/poses";
import rules, { type Move, type State, type View } from "@/games/c-is-for-sofa/rules";
import { besides, crowdAt, exhibition, framesAt, groupsAt, huntersAt, lastPlate, momentsOf, readersAt, readingAt, sideAt, sides, stretches, tall } from "@/games/c-is-for-sofa/stage";
import { allLines, choose, speak, starLine, type Case } from "@/games/c-is-for-sofa/verdicts";
import type { Table } from "@/hub/contract";
import { extendTable, returnTable, type TableCtx } from "@/hub/table";
import { TestTable } from "../hub/harness";

const table = (people: number, seed = 5) => new TestTable(meta, rules, { people, seed });
const state = (t: TestTable) => t.table.state as State;
const view = (t: TestTable, id: string | null) => t.view(id).view as View;
const clip = (n: number | string) => `photo${n}`.padEnd(12, "0");

/** Runs the clocks until this phase begins. */
const until = (t: TestTable, phase: State["phase"], round = 1) => {
  for (let i = 0; i < 80 && !(state(t).phase === phase && state(t).round === round); i++) t.pass();
  expect(state(t).phase).toBe(phase);
};
/** Everybody has a camera and is off. */
const hunting = (t: TestTable, round = 1) => {
  until(t, "pairs", round);
  for (const id of state(t).teams.flatMap((x) => x.who)) t.move(id, { type: "ready", camera: true });
  until(t, "hunt", round);
};
let shots = 0;
/** The first person of every team fills every frame. */
const shootAll = (t: TestTable) => {
  for (const team of state(t).teams) for (let slot = 0; slot < team.word.length; slot++) t.move(team.who[0], { type: "snap", slot, clip: clip(++shots) });
};
const readers = (t: TestTable) => rules.waiting(state(t));
const wordUp = (t: TestTable) => state(t).teams[state(t).up].word;
/** The host presses +15s. */
const more = (t: TestTable) => void (t.table = extendTable(t.table, 15));
/** How much time is left. */
const left = (t: TestTable) => (t.table.clock!.at - t.now) / 1000;
/** A table that has asked for the relaxed pace. */
class Relaxed extends TestTable {
  ctx(): TableCtx {
    return { ...super.ctx(), pace: 1.5 };
  }
}

const photo = (by: string): Photo => ({ by, clip: clip(1) });
const wall = [photo("a"), photo("b"), photo("a"), photo("b")];
const guess = (word: string, at = 9): Guess => ({ word, at });
const seats = [
  { id: "a", name: "Mom" },
  { id: "b", name: "Dad" },
  { id: "c", name: "Ana" },
  { id: "d", name: "Bo" },
  { id: "e", name: "Cy" },
  { id: "f", name: "Dee" },
];
/** What there is to say about a reading of Mom's and Dad's photos. */
const caseOf = (word: string, typed: Record<string, string>, photos: (Photo | null)[] = wall, more: Partial<Case> = {}): Case => {
  const guesses = Object.fromEntries(Object.entries(typed).map(([id, w]) => [id, guess(w)]));
  const r = judge(word, photos, guesses, ["a", "b"], { asked: more.asked });
  return { word, words: r.words, asked: r.asked, verdict: r.verdict, photo: photos[r.verdict.slot] ?? null, makers: ["a", "b"], bodies: false, quick: false, ...more };
};
const lines = (...args: Parameters<typeof caseOf>) => allLines(caseOf(...args), seats);

describe("a reading", () => {
  it("is the couch that everybody calls a sofa", () => {
    const r = judge("COLD", wall, { c: guess("SOLD"), d: guess("SOLD", 4) }, ["a", "b"]);
    expect(r.worth).toEqual([0, 2, 2, 2]);
    expect(r.points).toEqual({ a: 6, b: 6, c: 3, d: 3 });
    expect(r.first).toEqual([]);
    expect(r.tallies[0]).toEqual([{ letter: "S", who: ["c", "d"] }]);
    expect(r.verdict).toEqual({ kind: "same", slot: 0, as: "S", who: ["c", "d"] });
    // The couch turns over last.
    expect(r.order).toEqual([1, 2, 3, 0]);
  });

  it("pays for the whole word, and again for being first", () => {
    const r = judge("COLD", wall, { c: guess("COLD", 8.2), d: guess("COLD", 6) }, ["a", "b"]);
    expect(r.points).toEqual({ a: 8, b: 8, c: 4 + PAY.word, d: 4 + PAY.word + PAY.first });
    expect(r.first).toEqual(["d"]);
    expect(r.verdict.kind).toBe("clean");
    expect(r.order).toEqual([0, 1, 2, 3]);
    // Speed is worth nothing if the word is wrong.
    expect(judge("COLD", wall, { c: guess("COLD", 19), d: guess("GOLD", 1) }, []).first).toEqual(["c"]);
    // Equally fast, to the tenth of a second: both.
    expect(judge("COLD", wall, { c: guess("COLD", 7.01), d: guess("COLD", 6.99) }, []).first).toEqual(["c", "d"]);
    // Nobody to be faster than, or somebody who fell asleep over it.
    expect(judge("COLD", wall, { c: guess("COLD") }, [], { asked: 1 }).first).toEqual([]);
    expect(judge("COLD", wall, { c: guess("COLD") }, [], { asked: 2 }).first).toEqual(["c"]);
  });

  it("pays photographers two for most of the readers and one for some", () => {
    const by = (words: string[]) => judge("CAT", wall.slice(0, 3), Object.fromEntries(words.map((w, i) => [`r${i}`, guess(w)])), ["a"]).worth;
    expect(by(["CAT", "CAT"])).toEqual([2, 2, 2]);
    expect(by(["CAT", "HAT"])).toEqual([1, 2, 2]);
    expect(by(["CAT", "CAT", "HAT"])).toEqual([2, 2, 2]);
    expect(by(["CAT", "HAT", "BIT"])).toEqual([1, 2, 2]);
    expect(by(["HAT"])).toEqual([0, 2, 2]);
  });

  it("counts triple at the end", () => {
    const r = judge("COLD", wall, { c: guess("COLD"), d: guess("SOLD") }, ["a", "b"], { times: PAY.last });
    expect(r.points).toEqual({ a: 7 * 3, b: 7 * 3, c: (4 + PAY.word + PAY.first) * 3, d: 3 * 3 });
  });

  it("pays a table of three so that its only reader can't sink the pair and come out ahead", () => {
    const one = (word: string, terms: Terms = {}) => judge("COLD", wall, word ? { c: guess(word) } : {}, ["a", "b"], { asked: 1, few: true, ...terms });
    expect(one("COLD").points).toEqual({ a: 5, b: 5, c: 5 });
    expect(one("COLD").bonus).toBe(1);
    expect(one("SOLD").points).toEqual({ a: 3, b: 3, c: 3 });
    // Nonsense and silence cost the reader exactly as much as each photographer. (It used to be 6 against 8.)
    expect(one("VJVJ").points).toEqual({ a: 0, b: 0, c: 0 });
    expect(one("").points).toEqual({ a: 0, b: 0 });
    // Whoever is alone has three letters but two readers.
    const alone = judge("CAT", wall.slice(0, 3), { a: guess("CAT", 5), b: guess("CAT", 6) }, ["c"], { asked: 2, few: true });
    expect(alone.points).toEqual({ a: 5, b: 4, c: 5 });
  });

  it("pays nobody for an empty frame but the reader who guesses it anyway", () => {
    const r = judge("COLD", [null, ...wall.slice(1)], { c: guess("COLD"), d: guess("GOLD") }, ["a", "b"]);
    expect(r.worth[0]).toBe(0);
    expect(r.points.a).toBe(6);
    expect(r.verdict.kind).toBe("empty");
  });

  it("never lets an empty nail or a blur steal the last flip from the couch", () => {
    const missing = judge("COLD", [...wall.slice(0, 3), null], { c: guess("SOL."), d: guess("SOL.") }, []);
    expect(missing.verdict).toMatchObject({ kind: "same", slot: 0, as: "S" });
    expect(missing.order.at(-1)).toBe(0);
    // Also when more people stumbled over the nail.
    expect(judge("COLD", [...wall.slice(0, 3), null], { c: guess("SOLO"), d: guess("COL.") }, []).verdict).toMatchObject({ kind: "some", slot: 0 });
    // The photo nobody could make out comes before the one everybody was sure about.
    expect(judge("COLD", wall, { c: guess("SOL."), d: guess("SOL.") }, []).verdict).toMatchObject({ kind: "same", slot: 0 });
    // But an empty nail still comes after everything that was right.
    expect(judge("COLD", [null, ...wall.slice(1)], { c: guess(".OLD") }, []).order.at(-1)).toBe(0);
  });

  it("gives the show the same rhythm up to the last flip, and then time for the argument", () => {
    const kinds: Verdict["kind"][] = ["clean", "same", "some", "split", "lost", "empty", "silent"];
    for (const [letters, teams] of [[3, 0], [4, 2], [4, 5]]) {
      for (const kind of kinds) {
        const at = showTimes(letters, teams, kind);
        const all = [at.typed, ...at.flips, at.verdict, ...(at.ask === null ? [] : [at.ask]), at.points, at.end];
        expect([...all].sort((a, b) => a - b)).toEqual(all);
        expect(at.flips).toEqual(showTimes(letters, teams, "clean").flips);
        expect(at.ask !== null).toBe(arguable(kind));
        expect(at.end - at.flips.at(-1)!).toBeCloseTo(!arguable(kind) ? 4.3 : teams >= 4 ? 7.2 : 10.4);
        // The last letter hangs there for a while before anybody says anything.
        expect(at.verdict - at.flips.at(-1)!).toBeGreaterThan(1.2);
      }
    }
  });
});

describe("the verdict", () => {
  it("says who read whose photo as what", () => {
    expect(lines("COLD", { c: "SOLD", d: "SOLD" })).toEqual(
      expect.arrayContaining(["Ana and Bo both read Mom's C as an S.", "Ana and Bo read SOLD. Mom meant COLD.", "Only the photographers think Mom's C is a C.", "Mom says C. The room says S.", "Mom's C convinced nobody."]),
    );
    expect(lines("COLD", { c: "SOLD", d: "COLD" })).toEqual(
      expect.arrayContaining(["Ana read Mom's C as an S.", "Mom hung a C. Ana saw an S.", "That was a C, Ana. Take it up with Mom.", "Exactly one person saw an S. Hello, Ana.", "S, says Ana. C, says Mom."]),
    );
    expect(lines("COLD", { c: "SOLD", d: "BOLD" })).toEqual(
      expect.arrayContaining(["Nobody could read Mom's C.", "Mom's C could have been anything. And was.", "One picture, two opinions, no C.", "An S? A B? Mom would like a word."]),
    );
    expect(lines("COLD", { c: ".OLD", d: "COLD" })).toEqual(expect.arrayContaining(["Ana had no idea about Mom's C.", "Mom's C left Ana speechless."]));
    expect(lines("COLD", { c: "COLT" })).toContain("Ana read Dad's D as a T.");
    expect(lines("COLD", { c: "GOLD" }, [null, ...wall.slice(1)])).toContain("There was no photo for the C. That didn't help.");
    expect(lines("COLD", {})).toContain("COLD. Nobody even tried.");
    expect(lines("COLD", { c: "COLD" })).toContain("COLD. Every letter right.");
    expect(lines("COLD", { c: "COLD", d: "COLD" })).toEqual(expect.arrayContaining(["COLD. Sold.", "COLD. Everybody could read that.", "COLD. No questions.", "COLD. The photographers may breathe."]));
    // The warm-up belongs to the TV.
    const tv = { by: null, art: "d01" };
    expect(lines("COLD", { c: "SOLD", d: "SOLD", e: "SOLD" }, [tv, tv, tv, tv], { makers: [] })).toEqual(["Everyone read the TV's C as an S.", "Ana, Bo and Cy read SOLD. The TV meant COLD.", "The TV says C. The room says S.", "The TV's C convinced nobody.", "What would you call that?", "On three, everybody says what it is.", "Hands up. Who says C?"]);
    expect(["S", "C", "U", "H", "A", "T"].map(aLetter)).toEqual(["an S", "a C", "a U", "an H", "an A", "a T"]);
  });

  it("only says everybody when it was everybody", () => {
    const partly = (typed: Record<string, string>) => lines("COLD", typed, wall, { asked: 5 });
    for (const typed of [{ c: "SOLD", d: "SOLD", e: "SOLD" }, { c: "COLD", d: "COLD" }, { c: "COLD" }]) {
      for (const l of partly(typed as unknown as Record<string, string>)) if (l !== "COLD. Everybody who typed got it.") expect(l).not.toMatch(/everybody (?!says)|everyone|the room|nobody here|no questions|only the/i);
    }
    expect(partly({ c: "SOLD", d: "SOLD", e: "SOLD" })).toContain("Ana, Bo and Cy read Mom's C as an S.");
    expect(partly({ c: "SOLD", d: "SOLD", e: "SOLD", f: "SOLD" })).toContain("Four people read Mom's C as an S.");
    expect(partly({ c: "COLD" })).toContain("COLD. Ana got it. The rest typed nothing.");
    expect(lines("COLD", { c: "SOLD", d: "SOLD", e: "SOLD" })).toContain("Everyone read Mom's C as an S.");
  });

  it("writes four people with a small letter, unless the sentence starts with them", () => {
    const seven = [...seats, { id: "g", name: "Eli" }];
    const typed = Object.fromEntries(["SOLD", "SOLD", "SOLD", "SOLD", "COLD"].map((word, i) => [seven[i + 2].id, guess(word)]));
    const r = judge("COLD", wall, typed, ["a", "b"]);
    const said = allLines({ word: "COLD", words: r.words, asked: r.asked, verdict: r.verdict, photo: wall[0], makers: ["a", "b"], bodies: false, quick: false }, seven);
    expect(said.some((l) => l.startsWith("Four people"))).toBe(true);
    expect(said.some((l) => / four people/.test(l))).toBe(true);
    expect(said.filter((l) => /[^.?] Four people/.test(l))).toEqual([]);
  });

  it("asks for a repeat performance when the letters were people, and not when they were made of wood", () => {
    const people = lines("COLD", { c: "SOLD", d: "SOLD" }, wall, { bodies: true });
    expect(people).toEqual(expect.arrayContaining(["Do it again, so we can all see.", "Can anybody here do a better C?"]));
    expect(people).not.toContain("What would you call that?");
    const wood = { by: "a", art: "man01" };
    expect(lines("COLD", { c: "SOLD", d: "SOLD" }, [wood, wood, wood, wood], { bodies: true })).not.toContain("Do it again, so we can all see.");
  });

  it("only offers to count to three when there is time for it", () => {
    const typed = { c: "SOLD", d: "SOLD" };
    expect(lines("COLD", typed)).toContain(LINES.onThree);
    const quick = lines("COLD", typed, wall, { quick: true });
    expect(quick).not.toContain(LINES.onThree);
    expect(quick).toContain("Everybody at once: what is it?");
  });

  it("doesn't repeat itself before it has run out of things to say", () => {
    for (const typed of [{ c: "SOLD", d: "SOLD" }, { c: "SOLD", d: "COLD" }, { c: "SOLD", d: "BOLD" }, { c: "COLD", d: "COLD" }]) {
      const c = caseOf("COLD", typed as unknown as Record<string, string>);
      const used: string[] = [];
      const said: string[] = [];
      for (let i = 0; i < 9; i++) said.push(speak(c, choose(c, seats, used, seededRng(i)), seats).line);
      const different = new Set(said).size;
      expect(different).toBeGreaterThanOrEqual(4);
      expect(new Set(said.slice(0, different)).size).toBe(different);
      expect(said[different]).toBe(said[0]);
    }
  });

  it("has something to say under the photo of the evening", () => {
    expect(starLine(caseOf("COLD", { c: "SOLD", d: "SOLD" }), seats)).toBe("Photo of the evening: Mom's C. Ana and Bo still say S.");
    expect(starLine(caseOf("COLD", { c: "SOLD", d: "COLD" }), seats)).toBe("Photo of the evening: Mom's C. Ana still says S.");
    expect(starLine(caseOf("COLD", { c: ".OLD", d: ".OLD" }), seats)).toBe("Photo of the evening: Mom's C. Ana and Bo are still looking.");
  });

  it("keeps the house style in every sentence and fits on one line of the TV", () => {
    const typed: Record<string, string>[] = [{ c: "SOLD", d: "SOLD" }, { c: "SOLD", d: "COLD" }, { c: "SOLD", d: "BOLD" }, { c: ".OLD", d: "COLD" }, {}, { c: "COLD", d: "COLD" }, { c: "SOLD", d: "SOLD", e: "SOLD", f: "SOLD" }];
    for (const t of typed) for (const asked of [undefined, 7]) for (const l of lines("COLD", t, wall, asked ? { asked } : {})) expect(l, l).toMatch(/^[A-Z][^!\u2013\u2014]{4,62}[.?]$/);
  });
});

describe("partners", () => {
  it("makes pairs, and one team of three if somebody is left over", () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(teamSizes)).toEqual([[1], [1, 1], [2, 1], [2, 2], [3, 2], [2, 2, 2], [3, 2, 2], [2, 2, 2, 2], [3, 2, 2, 2], [2, 2, 2, 2, 2]]);
  });

  it("puts four people with everybody once, and leaves each of three alone once", () => {
    const evening = (ids: string[], seed: number) => {
      const met: Met = {};
      for (let i = 0; i < 3; i++) remember(met, pairUp(ids, met, seededRng(seed * 10 + i)));
      return met;
    };
    for (let seed = 1; seed < 30; seed++) {
      expect(Object.values(evening(["a", "b", "c", "d"], seed))).toEqual([1, 1, 1, 1, 1, 1]);
      const three = evening(["a", "b", "c"], seed);
      expect(["1:a", "1:b", "1:c"].map((k) => three[k])).toEqual([1, 1, 1]);
      const six = evening(["a", "b", "c", "d", "e", "f"], seed);
      expect(Math.max(...Object.values(six))).toBe(1);
      const five = evening(["a", "b", "c", "d", "e"], seed);
      expect(Math.max(...["a", "b", "c", "d", "e"].map((x) => five[`3:${x}`] ?? 0))).toBeLessThan(3);
    }
  });

  it("remembers a team as it is after somebody has joined it", () => {
    const met: Met = {};
    const team = ["a"];
    remember(met, [team, ["b", "c"]]);
    squeezeIn(met, team, "d");
    expect(team).toEqual(["a", "d"]);
    expect(Object.entries(met).filter(([, n]) => n)).toEqual([["b+c", 1], ["a+d", 1]]);
    squeezeIn(met, team, "e");
    expect(met).toMatchObject({ "a+d": 1, "a+e": 1, "d+e": 1, "3:a": 1, "3:d": 1, "3:e": 1, "1:a": 0 });
  });

  it("sends partners after different letters", () => {
    const f = photo("a");
    expect([0, 1, 2].map((place) => nextFrame([null, null, null, null], place))).toEqual([0, 3, 1]);
    expect([0, 1, 2].map((place) => nextFrame([f, null, null, null], place))).toEqual([1, 3, 2]);
    expect([0, 1, 2].map((place) => nextFrame([f, f, null, f], place))).toEqual([2, 2, 2]);
    expect(nextFrame([f, f, f], 1)).toBeNull();
    expect([foundLine(["Dad"]), foundLine(["Dad", "Mom"]), foundLine([])]).toEqual(["Found Dad", "Found them both", "Ready"]);
    expect(readLine(1)).toBe("What does it spell? Photographer, hands over your mouth.");
  });

  it("says whose rule it is, and who everybody is waiting for", () => {
    expect(ruleLine("Bo and Ana", "Somebody hugs everything")).toBe("Bo and Ana's rule: Somebody hugs everything.");
    expect(ruleLine("Bo and Ana", LINES.drawnOnly)).toBe("Bo and Ana. No camera. Drawings only.");
    expect([[], ["Dee"], ["Dee", "Al"], ["Dee", "Al", "Cy"]].map(waitLine)).toEqual(["Your word comes in a second.", "Waiting for Dee.", "Waiting for Dee and Al.", "Waiting for 3 more."]);
    expect([wordLine("CAR"), wasLine("HOG")]).toEqual(["Your word is CAR.", "The word was HOG."]);
  });
});

describe("Where things are on the TV", () => {
  it("gives the last plate room: a held breath, the letter, the frame, the hands, and then nothing until the verdict", () => {
    for (const letters of [3, 4]) {
      for (const teams of [2, 5]) {
        const times = showTimes(letters, teams, "same");
        const { hold, land, drop, hands } = lastPlate(times);
        expect([hold, land, drop, hands, times.verdict]).toEqual([hold, land, drop, hands, times.verdict].sort((a, b) => a - b));
        expect(land - hold).toBeGreaterThan(teams > 3 ? 0.9 : 1.6);
        expect(times.verdict - hands).toBeGreaterThan(0.3);
      }
    }
  });

  it("lets the question be read, then counts to three, and leaves everybody time to shout", () => {
    const times = showTimes(4, 2, "same");
    const said = (counts: boolean) => momentsOf(times, counts).filter((m) => m.at > times.ask! && m.at < times.points);
    expect(said(true).map((m) => m.what)).toEqual(["count", "count", "count"]);
    expect(said(true)[0].at - times.ask!).toBeGreaterThan(1.5);
    expect(times.points - said(true)[2].at).toBeGreaterThan(1.5);
    expect(new Set(said(false).map((m) => m.what))).toEqual(new Set(["point"]));
  });

  it("keeps both camps of an argument inside the picture", () => {
    for (let n = 1; n <= 10; n++) {
      const all = sideAt(n, 1);
      expect(all).toHaveLength(n);
      // The TV shows 32 units more on either side of the scene, and a figure fills about nine tenths of its box.
      for (const p of all) expect(p.x + p.size * 0.45, `${n}`).toBeLessThan(1248);
    }
  });

  it("stands the readers below the photos, however few they are", () => {
    for (const letters of [3, 4]) {
      const { k, top } = readingAt(letters, false);
      for (let n = 1; n <= 9; n++) for (const p of readersAt(n, letters, false)) expect(p.y - p.size * 1.14, `${n} ${letters}`).toBeGreaterThan(top + tall(216) * k - 5);
    }
  });

  it("shows who read what below its frame, however many letters people have seen there", () => {
    /** Every way to share out so many readers between so many letters, the largest group first. */
    const splits = (people: number, letters: number, most = people): number[][] =>
      letters === 0 ? (people === 0 ? [[]] : []) : Array.from({ length: Math.min(most, people) }, (_, i) => i + 1).flatMap((n) => splits(people - n, letters - 1, n).map((rest) => [n, ...rest]));
    for (const letters of [3, 4]) {
      const [a, b] = framesAt(letters);
      const width = (b - a) / 16 - 2.2;
      for (let people = 1; people <= 10; people++)
        for (let groups = 1; groups <= Math.min(people, 6); groups++)
          for (const sizes of splits(people, groups)) {
            const { across, rows, high, face, step } = groupsAt(sizes, width);
            const what = `${letters} letters, ${sizes}`;
            const inRow = Math.ceil(sizes[0] / rows);
            // Side by side, and never on top of each other: that would leave the grid without columns.
            if (inRow > 1) expect(step, what).toBeGreaterThan(face * 0.2);
            expect(step, what).toBeGreaterThanOrEqual(0);
            expect(face, what).toBeGreaterThan(0.9);
            // Between its neighbors, and above the names.
            expect(across * (high * 1.05 + face + step * (inRow - 1)) + (across - 1) * 0.6, what).toBeLessThan(width + 0.01);
            expect(Math.ceil(sizes.length / across) * high, what).toBeLessThan(7);
          }
    }
  });

  it("sends whoever is waiting to the other side of the nail", () => {
    for (const letters of [[3, 3], [4, 4], [4, 4, 4], [4, 4, 4, 4, 4]]) {
      for (const stretch of stretches(letters)) {
        const [home] = huntersAt(stretch, 2, 2);
        for (const [slot, nail] of stretch.spots.entries()) expect(Math.abs(besides(home, stretch, slot).x - nail.x)).toBeGreaterThan(home.size * 0.9);
      }
    }
  });

  it("leaves whoever hung the argued photo on their side of it", () => {
    const reading = judge("CAR", wall.slice(0, 3), { c: guess("SAR"), d: guess("SAR") }, ["a", "b"]);
    expect(reading.verdict.slot).toBe(0);
    expect(sides(reading, "CAR", "a", ["a", "b"])).toEqual({ left: ["a", "b"], right: ["c", "d"] });
    expect(sides(reading, "CAR", "a", ["b", "a"])).toEqual({ left: ["c", "d"], right: ["a", "b"] });
  });

  it("has room for everybody in front of the last wall, and air between the words", () => {
    for (let people = 1; people <= 9; people++) {
      for (let winners = 1; winners <= people; winners++) {
        const { winners: won, rest } = crowdAt(winners, people - winners);
        const all = [...won, ...rest].sort((a, b) => a.x - b.x);
        expect(all).toHaveLength(people);
        for (const [i, p] of all.entries()) {
          expect(p.x).toBeGreaterThan(20);
          expect(p.x).toBeLessThan(1060);
          if (i) expect(p.x - all[i - 1].x).toBeGreaterThan(50);
        }
      }
    }
    for (let words = 1; words <= 15; words++) {
      const { frame, spots } = exhibition(words);
      for (const [i, p] of spots.entries()) if (i && p.y === spots[i - 1].y) expect(p.x - spots[i - 1].x - 4 * (frame + 7)).toBeGreaterThanOrEqual(39.9);
    }
  });
});

describe("C Is for Sofa at the table", () => {
  it("starts with a word of the TV's own, for everybody", () => {
    const t = table(4);
    expect(t.step).toBe("read:0:0");
    expect(view(t, null)).toMatchObject({ kind: "drawn", card: { team: -1, who: [] }, teams: [] });
    expect(readers(t)).toHaveLength(4);
    const word = state(t).deck.warmup;
    for (const id of ["p1", "p2", "p3", "p4"]) t.move(id, { type: "read", word, at: 5, done: true });
    until(t, "show", 0);
    expect(view(t, null).show!.line).toContain(word);
    t.pass();
    expect(state(t).scores.p1).toBe(word.length + PAY.word + PAY.first);
    expect(state(t).phase).toBe("pairs");
  });

  it("settles the argument about its own trap", () => {
    const t = table(4);
    const w = WARMUPS.find((x) => x.word === state(t).deck.warmup)!;
    const other = Object.keys(initials(artOf(w)[w.trap])).find((l) => l !== w.word[w.trap])!;
    const say = (letter: string) => {
      const x = table(4);
      for (const id of ["p1", "p2", "p3", "p4"]) x.move(id, { type: "read", word: w.word.slice(0, w.trap) + letter + w.word.slice(w.trap + 1), at: 5, done: true });
      until(x, "show", 0);
      return view(x, null).show!;
    };
    expect(say(other).line).toBe(w.line);
    expect(say(other).ask).toBeTruthy();
    // Somebody who read a Y in the couch has fallen into a trap of their own.
    expect(say("Y").line).not.toBe(w.line);
  });

  it("never sends a phone anything that spells the answer", () => {
    const telling = new Set<string>([...THING_IDS, ...Object.values(THINGS).flatMap((x) => x.names)]);
    for (let seed = 1; seed <= 20; seed++) {
      const t = table(4, seed);
      const seen = () => {
        for (const id of [null, "p1", "p2", "p3", "p4"]) for (const [, art] of JSON.stringify(view(t, id)).matchAll(/"art":"([^"]+)"/g)) expect(telling.has(art) ? art : art.slice(1)).toMatch(/^(an)?\d\d$/);
      };
      seen();
      until(t, "pairs");
      for (const id of state(t).teams.flatMap((x) => x.who)) t.move(id, { type: "ready", camera: false });
      until(t, "hunt");
      for (const team of state(t).teams) {
        for (const art of view(t, team.who[0]).mine!.box!.flat()) expect(telling.has(art), art).toBe(false);
        team.box!.forEach((hand, slot) => t.move(team.who[0], { type: "draw", slot, art: hand[0] }));
      }
      until(t, "read");
      seen();
    }
  });

  it("tells a word to the pair and to nobody else, until the frames turn", () => {
    const t = table(4);
    until(t, "pairs");
    expect(view(t, "p1").mine!.word).toBeNull();
    hunting(t);
    shootAll(t);
    const secret = (id: string | null, word: string) => JSON.stringify(view(t, id)).includes(`"${word}"`);
    const [one, two] = state(t).teams;
    expect(secret(one.who[1], one.word)).toBe(true);
    for (const id of [null, ...two.who]) expect(secret(id, one.word)).toBe(false);
    // Nor does anybody else's phone get the photos before they are up. The TV may load them once every frame is full.
    for (const id of two.who) expect(JSON.stringify(view(t, id))).not.toContain(one.frames[0]!.clip);
    expect(view(t, null).preload).toHaveLength(6);
    until(t, "read");
    for (const id of [null, ...two.who]) expect(secret(id, one.word)).toBe(false);
    expect(view(t, null).card!.photos).toEqual(one.frames);
    expect(view(t, one.who[0])).toMatchObject({ role: "make", mine: { word: one.word } });
    expect(view(t, two.who[0]).role).toBe("read");
    until(t, "show");
    expect(view(t, null).show!.word).toBe(one.word);
  });

  it("hangs a photo that arrives while the others are developing, and none after that", () => {
    const t = table(4);
    hunting(t);
    const { who, word } = state(t).teams[0];
    t.move(who[0], { type: "snap", slot: 0, clip: clip("a") });
    const step = t.step;
    t.pass();
    expect(state(t).phase).toBe("develop");
    t.move(who[1], { type: "snap", slot: word.length - 1, clip: clip("b") }, { step });
    expect(view(t, null).preload).toEqual([clip("a"), clip("b")]);
    expect(view(t, "p1").preload).toBeUndefined();
    t.pass();
    expect(state(t).phase).toBe("read");
    expect(t.move(who[0], { type: "snap", slot: 1, clip: clip("c") }, { step, quiet: true }).ok).toBe(false);
    expect(t.move(who[0], { type: "snap", slot: 1, clip: clip("c") }, { quiet: true }).ok).toBe(false);
    expect(view(t, null).card!.photos.filter(Boolean)).toHaveLength(2);
  });

  it("doesn't take a Skip pressed twice, or just as the bell rings, for one that is meant for the photos on their way", () => {
    // The second press may have been held up on its way.
    for (const [bell, after] of [[true, 350], [false, 350], [false, 1100]] as const) {
      const t = table(4);
      hunting(t);
      const { who } = state(t).teams[0];
      t.move(who[0], { type: "snap", slot: 0, clip: clip("a") });
      const step = t.step;
      if (bell) t.pass();
      else t.skip();
      t.now += after;
      t.skip();
      expect([state(t).phase, left(t)]).toEqual(["develop", 5]);
      t.now += 800;
      t.move(who[0], { type: "snap", slot: 1, clip: clip("b") }, { step });
      // The next one is meant.
      t.skip();
      expect(state(t).phase).toBe("read");
    }
    // Whoever has been looking at the dark for a while means it.
    const dark = table(4);
    hunting(dark);
    shootAll(dark);
    dark.skip();
    dark.now += 1500;
    dark.skip();
    expect(state(dark).phase).toBe("read");
    // Once in every round, and however often it is pressed.
    const t = table(4);
    hunting(t);
    shootAll(t);
    t.skip();
    t.skip();
    t.skip();
    expect(state(t).phase).toBe("read");
    hunting(t, 2);
    shootAll(t);
    t.skip();
    t.skip();
    expect(state(t).phase).toBe("develop");
  });

  it("doesn't let one take away a word that nobody locked in, either", () => {
    const t = table(4);
    hunting(t);
    shootAll(t);
    until(t, "read");
    const [late] = readers(t);
    const step = t.step;
    t.pass();
    t.now += 300;
    t.skip();
    expect([state(t).phase, left(t)]).toEqual(["lock", 1]);
    t.now += 200;
    expect(view(t, late).ran + t.info().clock!.elapsed).toBeCloseTo(21.5);
    t.move(late, { type: "read", word: wordUp(t), at: 20.9, done: false }, { step });
    expect(state(t).guesses[late].at).toBeCloseTo(20.9);
    t.skip();
    expect(state(t).phase).toBe("show");
    expect(Object.keys(state(t).reading!.words)).toEqual([late]);
  });

  it("doesn't develop any longer because +15s was pressed a moment too late", () => {
    const t = table(4);
    hunting(t);
    more(t);
    expect(left(t)).toBeCloseTo(75);
    t.move(state(t).teams[0].who[0], { type: "snap", slot: 0, clip: clip("a") });
    t.pass();
    expect([state(t).phase, readers(t)]).toEqual(["develop", []]);
    // The TV takes its button away.
    expect(t.view(null).clock!.steady).toBe(true);
    more(t);
    expect(left(t)).toBe(5);
  });

  it("hurries on when every frame is full, but leaves time to retake one", () => {
    const t = table(4);
    hunting(t);
    expect(t.table.clock!.total).toBe(60_000);
    shootAll(t);
    expect(state(t).settling).toBe(true);
    expect(t.table.clock!.total).toBe(8_000);
    const { who } = state(t).teams[0];
    t.move(who[1], { type: "snap", slot: 0, clip: clip("again") });
    expect(state(t).teams[0].frames[0]).toEqual({ by: who[1], clip: clip("again") });
    t.pass();
    // Three seconds: for a retake that is on its way, and for the TV to load everything.
    expect([state(t).phase, t.table.clock!.total]).toEqual(["develop", 3_000]);
  });

  it("gives a body more time than a lamp, and three letters to whoever has nobody to hold the camera", () => {
    const t = table(3);
    for (const round of [1, 2, 3]) {
      hunting(t, round);
      expect(t.table.clock!.total).toBe([60_000, 75_000, 80_000][round - 1]);
      for (const x of state(t).teams) expect(x.word, `round ${round}`).toHaveLength(x.who.length === 1 || round === 1 ? 3 : 4);
    }
  });

  it("counts a button tapped in the very last moment of the partner step", () => {
    const t = table(4);
    until(t, "pairs");
    const [late] = state(t).teams[0].who;
    const step = t.step;
    t.pass();
    expect([state(t).phase, t.step, t.table.clock!.total]).toEqual(["pairs", step, 1_000]);
    t.move(late, { type: "ready", camera: false }, { step });
    t.pass();
    expect(state(t).phase).toBe("hunt");
    expect(view(t, late).mine!.camera).toBe(false);
    expect(view(t, late).mine!.box).not.toBeNull();
  });

  it("remembers who has a camera, so that later rounds only ask whether you found your partner", () => {
    const t = table(4);
    until(t, "pairs");
    t.move("p1", { type: "ready", camera: false });
    until(t, "pairs", 2);
    expect(view(t, "p1").mine!.camera).toBe(false);
    expect(view(t, "p2").mine!.camera).toBeNull();
    expect(view(t, "p1").found).toEqual([]);
    expect(rules.waiting(state(t))).toContain("p1");
  });

  it("turns away the same photo for two letters, and a frame that isn't there", () => {
    const t = table(4);
    hunting(t);
    const { who, word } = state(t).teams[0];
    t.move(who[0], { type: "snap", slot: 0, clip: clip("x") });
    t.move(who[0], { type: "snap", slot: 0, clip: clip("x") });
    expect(t.move(who[1], { type: "snap", slot: 1, clip: clip("x") }, { quiet: true }).ok).toBe(false);
    expect(t.move(who[1], { type: "snap", slot: word.length, clip: clip("y") }, { quiet: true }).ok).toBe(false);
    for (const bad of ["", "short", "UPPERCASE1", "../../etc/pw", "a".repeat(25)]) expect(t.move(who[1], { type: "snap", slot: 1, clip: bad }, { quiet: true }).ok, bad).toBe(false);
  });

  it("still takes a word that was on its way when the time ran out", () => {
    const t = table(4);
    hunting(t);
    shootAll(t);
    until(t, "read");
    const [late, other] = readers(t);
    const step = t.step;
    t.pass();
    expect(state(t).phase).toBe("lock");
    t.move(late, { type: "read", word: wordUp(t), at: 18, done: true }, { step });
    expect(state(t).guesses[late].at).toBe(18);
    expect(view(t, late).ran).toBeGreaterThan(19);
    // Nobody gets to have been faster than a slow phone can explain.
    t.move(other, { type: "read", word: wordUp(t), at: 2, done: true }, { step });
    expect(state(t).guesses[other].at).toBeGreaterThan(15);
    t.pass();
    expect(state(t).phase).toBe("show");
    expect(Object.keys(state(t).reading!.words)).toHaveLength(2);
    expect(t.move(late, { type: "read", word: wordUp(t), at: 18, done: true }, { quiet: true }).ok).toBe(false);
  });

  it("counts what was in the boxes when somebody never pressed the button", () => {
    const t = table(4);
    hunting(t);
    shootAll(t);
    until(t, "read");
    const word = wordUp(t);
    const [slow, silent] = readers(t);
    t.move(slow, { type: "read", word: `${word.slice(0, 2)}.`, at: 12, done: false });
    t.move(silent, { type: "read", word: "...", at: 12, done: false });
    expect(readers(t)).toEqual([slow, silent]);
    expect(view(t, null).in).toEqual([]);
    expect(t.move(slow, { type: "read", word: `${word.slice(0, 2)}.`, at: 12, done: true }, { quiet: true }).ok).toBe(false);
    until(t, "show");
    expect(state(t).reading!.points[slow]).toBe(2);
    expect(state(t).reading!.points[silent]).toBeUndefined();
    // One reader of one: the photographers aren't punished for the sleeper.
    expect(state(t).reading!.worth).toEqual([2, 2, 0]);
  });

  it("counts from the last key, not from the button", () => {
    const t = table(4);
    hunting(t);
    shootAll(t);
    until(t, "read");
    const word = wordUp(t);
    const [sure, unsure] = readers(t);
    const start = t.now;
    const at = (seconds: number) => (t.now = start + seconds * 1000);
    at(6);
    t.move(unsure, { type: "read", word, at: 5, done: false });
    at(8);
    t.move(sure, { type: "read", word, at: 7.8, done: true });
    at(11);
    t.move(unsure, { type: "read", word, at: 5, done: true });
    expect(state(t).guesses[unsure].at).toBe(5);
    until(t, "show");
    expect(state(t).reading!.first).toEqual([unsure]);
  });

  it("isn't confused by boxes that were held up on the way", () => {
    const t = table(4);
    hunting(t);
    shootAll(t);
    until(t, "read");
    const word = wordUp(t);
    const [me] = readers(t);
    t.now += 9000;
    t.move(me, { type: "read", word, at: 6, done: false });
    t.move(me, { type: "read", word: `${word.slice(0, 1)}..`, at: 4, done: false });
    expect(state(t).guesses[me].word).toBe(word);
    // Thought better of it: newer, so it counts.
    t.move(me, { type: "read", word: `${word.slice(0, 2)}.`, at: 8, done: false });
    expect(state(t).guesses[me].word).toBe(`${word.slice(0, 2)}.`);
    t.move(me, { type: "read", word, at: 8.5, done: true });
    // The button was quicker than the draft before it. Nobody is told off for that.
    expect(t.move(me, { type: "read", word: `${word.slice(0, 2)}.`, at: 8, done: false }).ok).toBe(true);
    expect(state(t).guesses[me]).toMatchObject({ word, done: true });
  });

  it("lets nobody read their own, change a locked word or be funny on television", () => {
    const t = table(4);
    hunting(t);
    shootAll(t);
    until(t, "read");
    const word = wordUp(t);
    const [maker] = state(t).teams[0].who;
    const [reader] = readers(t);
    const send = (id: string, w: string) => t.move(id, { type: "read", word: w, at: 3, done: true }, { quiet: true }).ok;
    expect(send(maker, word)).toBe(false);
    for (const w of ["ASS", "WOP", "HOE"]) expect(send(reader, w)).toBe(false);
    expect(send(reader, `${word}S`)).toBe(false);
    expect(send(reader, word.toLowerCase())).toBe(false);
    expect(send(reader, word)).toBe(true);
    expect(send(reader, word)).toBe(false);
  });

  it("doesn't keep half a word that is rude on its way, and doesn't make a fuss about it", () => {
    const t = table(4);
    const n = state(t).deck.warmup.length;
    t.move("p1", { type: "read", word: "PA.".padEnd(n, "."), at: 3, done: false });
    const res = t.move("p1", { type: "read", word: "FAG".padEnd(n, "."), at: 4, done: false }, { quiet: true });
    expect(res.ok).toBe(true);
    expect(view(t, "p1").guess!.word).toBe("PA.".padEnd(n, "."));
    expect([isRude("F.UK"), isRude("SUC."), isRude("HOE"), isRude("HO.E"), isRude("HOSE")]).toEqual([true, false, true, false, false]);
  });

  it("cuts the clock once half of the readers are done, but never below twelve seconds", () => {
    const to = (at: number) => {
      const t = table(4);
      hunting(t);
      shootAll(t);
      until(t, "read");
      const start = t.now;
      const [quick, slow] = readers(t);
      t.now += at * 1000;
      t.move(quick, { type: "read", word: wordUp(t), at, done: true });
      const left = t.table.clock!.at - start;
      // The other one's time still counts from when the photos went up.
      t.now += 2000;
      expect(view(t, slow).ran + t.info().clock!.elapsed).toBeCloseTo(at + 2);
      t.move(slow, { type: "read", word: wordUp(t), at: at + 2, done: false });
      expect(state(t).guesses[slow].at).toBeCloseTo(at + 2);
      return left / 1000;
    };
    expect(to(1)).toBeCloseTo(12);
    expect(to(6)).toBeCloseTo(14);
    expect(to(11)).toBeCloseTo(19);
    expect(to(15)).toBeCloseTo(21);
    // The first keyboard of the evening gets longer.
    const t = table(4);
    for (const id of ["p1", "p2"]) t.move(id, { type: "read", word: state(t).deck.warmup, at: 0.1, done: true });
    expect(t.table.clock!.total / 1000).toBeCloseTo(20);
  });

  it("doesn't take back the time that the host has given somebody slow", () => {
    for (const Kind of [TestTable, Relaxed])
      for (const warm of [true, false]) {
        const what = `${Kind.name}${warm ? ", warm-up" : ""}`;
        const reading = (extended: boolean) => {
          const t = new Kind(meta, rules, { people: 4, seed: 5 });
          if (!warm) {
            hunting(t);
            shootAll(t);
            until(t, "read");
          }
          const word = warm ? state(t).deck.warmup : wordUp(t);
          t.now += 9000;
          if (extended) more(t);
          const before = left(t);
          for (const id of readers(t).slice(0, warm ? 2 : 1)) t.move(id, { type: "read", word, at: 8, done: true });
          expect(state(t).settling, what).toBe(true);
          return [before, left(t)];
        };
        const [given, kept] = reading(true);
        expect(kept, what).toBe(given);
        // Nobody has asked for more: then those who are done don't wait that long.
        const [before, after] = reading(false);
        expect(after, what).toBeLessThan(before - 2);
      }
  });

  it("pays the one who points as much as the one who shoots", () => {
    const t = table(4);
    until(t, "pairs");
    const [team, others] = state(t).teams;
    t.move(team.who[0], { type: "ready", camera: true });
    t.move(team.who[1], { type: "ready", camera: false });
    others.who.forEach((id) => t.move(id, { type: "ready", camera: true }));
    until(t, "hunt");
    expect(view(t, team.who[0]).mine!.partners).toEqual({ [team.who[1]]: false });
    // One camera is enough: no box of drawings, and nobody waits for the one who points.
    expect(view(t, team.who[1]).mine!.box).toBeNull();
    expect(rules.waiting(state(t))).not.toContain(team.who[1]);
    shootAll(t);
    until(t, "read");
    for (const id of readers(t)) t.move(id, { type: "read", word: team.word, at: 9, done: true });
    until(t, "show");
    expect(state(t).scores[team.who[0]]).toBe(0);
    t.pass();
    for (const id of team.who) expect(state(t).scores[id]).toBe(6);
  });

  it("pays the grandmother who walks off without tapping and poses for every letter, but not the phone in the coat pocket", () => {
    const t = table(4);
    // p4 types the first word and everybody else's, and never touches a partner button. p3 never touches anything.
    const read = () => {
      const word = state(t).up < 0 ? state(t).deck.warmup : wordUp(t);
      for (const id of readers(t)) if (id !== "p3") t.move(id, { type: "read", word, at: 9, done: true });
    };
    read();
    for (const round of [1, 2, 3]) {
      until(t, "pairs", round);
      for (const id of ["p1", "p2"]) t.move(id, { type: "ready", camera: true });
      until(t, "hunt", round);
      // A phone that hasn't said anything has frames and a camera like everybody else's.
      expect(view(t, "p4").mine).toMatchObject({ camera: null, box: null });
      const teams = state(t).teams;
      for (const x of teams) {
        const by = x.who.find((id) => id === "p1" || id === "p2");
        if (by) x.word.split("").forEach((_, slot) => t.move(by, { type: "snap", slot, clip: clip(++shots) }));
      }
      until(t, "develop", round);
      while (state(t).phase !== "pairs" && !t.over) {
        if (state(t).phase === "read") read();
        if (state(t).phase === "show") {
          const { points } = state(t).reading!;
          const who = teams[state(t).up].who;
          if (who.includes("p4")) expect(points.p4, `round ${round}`).toBe(points[who.find((id) => id !== "p4")!] ?? points.p4);
          expect(points.p3).toBeUndefined();
        }
        t.pass();
      }
    }
    expect(state(t).scores.p4).toBeGreaterThan(40);
    expect(state(t).scores.p3).toBe(0);
  });

  it("doesn't take boxes that a sleeping phone sent by itself for a sign of life", () => {
    const t = table(4);
    t.move("p3", { type: "read", word: "....".slice(0, state(t).deck.warmup.length), at: 28, done: false });
    expect(state(t).awake).toEqual({});
  });

  it("gives a team without a camera a box of drawings, for as long as it has none", () => {
    const t = table(4);
    until(t, "pairs");
    const [team] = state(t).teams;
    const [a, b] = team.who;
    t.move(a, { type: "ready", camera: true });
    t.move(b, { type: "ready", camera: false });
    until(t, "hunt");
    expect(t.move(b, { type: "draw", slot: 0, art: THINGS.couch.art }, { quiet: true }).ok).toBe(false);
    expect(view(t, null).teams[0].limit).toBe(limitText(team.limit));
    t.move(a, { type: "ready", camera: false });
    const box = view(t, b).mine!.box!;
    expect(box).toHaveLength(team.word.length);
    for (const [slot, hand] of box.entries()) for (const art of hand) expect(startingWith(team.word[slot])).toContain(art);
    // The catch would make no sense above a drawing.
    expect(view(t, null).teams[0].limit).toBe(LINES.drawnOnly);
    t.move(b, { type: "draw", slot: 0, art: box[0][0] });
    expect(t.move(b, { type: "draw", slot: 1, art: Object.values(THINGS).find((x) => !box[1].includes(x.art))!.art }, { quiet: true }).ok).toBe(false);
    expect(view(t, null).teams[0].filled).toEqual([true, false, false]);
    // The camera wakes up after all: the box closes, and opens again if it gives up for good.
    t.move(a, { type: "ready", camera: true });
    expect(view(t, b).mine!.box).toBeNull();
    expect(t.move(b, { type: "draw", slot: 1, art: box[1][0] }, { quiet: true }).ok).toBe(false);
    t.move(a, { type: "ready", camera: false });
    expect(view(t, b).mine!.box).toEqual(box);
    t.move(a, { type: "draw", slot: 1, art: box[1][0] });
    until(t, "read");
    expect(view(t, null).card!.limit).toBe(LINES.drawnOnly);
  });

  it("deals no drawings to a partner who hasn't said anything yet and may well have a camera", () => {
    const t = table(4);
    until(t, "pairs");
    const [team] = state(t).teams;
    const [grandma, partner] = team.who;
    t.move(grandma, { type: "ready", camera: false });
    until(t, "hunt");
    expect(view(t, grandma).mine!.box).toHaveLength(team.word.length);
    expect(view(t, partner).mine).toMatchObject({ box: null, camera: null, limit: limitText(team.limit) });
    expect(view(t, null).teams[0].limit).toBe(limitText(team.limit));
    expect(rules.waiting(state(t))).toEqual(expect.arrayContaining([grandma, partner]));
    // A photo closes the box, and "I'll just point" opens one for both of them.
    t.move(partner, { type: "snap", slot: 0, clip: clip(++shots) });
    expect(view(t, grandma).mine!.box).toBeNull();
    const u = table(4);
    until(u, "pairs");
    for (const id of state(u).teams[0].who) u.move(id, { type: "ready", camera: false });
    until(u, "hunt");
    for (const id of state(u).teams[0].who) expect(view(u, id).mine!.box).not.toBeNull();
    expect(view(u, null).teams[0].limit).toBe(LINES.drawnOnly);
  });

  it("doesn't play to an empty room when the only reader leaves", () => {
    const trio = (seed: number) => {
      const t = table(3, seed);
      hunting(t);
      const pair = state(t).teams.find((x) => x.who.length === 2)!.who;
      return { t, pair, solo: ["p1", "p2", "p3"].find((id) => !pair.includes(id))! };
    };
    // In the middle of the hunt: straight on to the next round, and nobody says there were no photos.
    const { t, pair, solo } = trio(5);
    t.move(pair[0], { type: "snap", slot: 0, clip: clip(++shots) });
    t.leave(solo);
    expect([state(t).phase, state(t).round, view(t, null).bare]).toEqual(["pairs", 2, false]);
    expect(rules.waiting(state(t)).sort()).toEqual(pair);
    while (!t.over) t.pass();
    expect(t.table.results!.places).toHaveLength(3);

    // While the photos are up.
    for (let seed = 1, tried = 0; tried < 2; seed++) {
      const x = trio(seed);
      shootAll(x.t);
      until(x.t, "read");
      if (state(x.t).teams[0].who.length !== 2) continue;
      tried++;
      x.t.leave(x.solo);
      // Their own photos still have two readers. Otherwise there would be nobody left to look.
      expect([state(x.t).phase, state(x.t).up]).toEqual(["read", 1]);
      expect(readers(x.t)).toEqual([...x.pair].sort());
    }

    // Before anybody has seen a word: new teams for the same round.
    const u = table(3);
    until(u, "pairs");
    const two = state(u).teams.find((x) => x.who.length === 2)!.who;
    u.leave(["p1", "p2", "p3"].find((id) => !two.includes(id))!);
    expect([state(u).phase, state(u).round, state(u).teams.map((x) => x.who.length)]).toEqual(["pairs", 1, [1, 1]]);
  });

  it("waits for nobody who has left, and deals a box if the only camera went with them", () => {
    const t = table(4);
    t.leave("p2");
    expect(rules.waiting(state(t))).toEqual(["p1", "p3", "p4"]);
    until(t, "pairs");
    const pair = state(t).teams.find((x) => x.who.length === 2)!;
    t.move(pair.who[0], { type: "ready", camera: false });
    t.move(pair.who[1], { type: "ready", camera: true });
    until(t, "hunt");
    expect(view(t, pair.who[0]).mine!.box).toBeNull();
    t.leave(pair.who[1]);
    expect(view(t, pair.who[0]).mine!.box).not.toBeNull();
    t.play();
    expect(t.table.results!.places).toHaveLength(4);
  });

  it("puts somebody who comes late straight into the smallest team", () => {
    for (const phase of ["pairs", "hunt"] as const) {
      const t = table(5);
      until(t, "pairs");
      if (phase === "hunt") hunting(t);
      t.arrive("p50");
      const mine = view(t, "p50").mine!;
      expect(state(t).teams.map((x) => x.who.length)).toEqual([3, 3]);
      expect(mine.word === null).toBe(phase === "pairs");
      t.move("p50", { type: "ready", camera: true });
      if (phase === "pairs") hunting(t);
      t.move("p50", { type: "snap", slot: 0, clip: clip(++shots) });
      // No team gets bigger than three.
      t.arrive("p51");
      expect(view(t, "p51").mine).toBeUndefined();
      expect(t.move("p51", { type: "ready", camera: true }, { quiet: true }).ok).toBe(false);
      until(t, "read");
      expect(readers(t)).toContain("p51");
      t.play();
      expect(t.table.results!.places).toHaveLength(7);
    }
  });

  it("ends an evening in which nobody lifts a finger, without a point and in under six minutes", () => {
    const t = table(4);
    const start = t.now;
    let bare = 0;
    while (!t.over) {
      t.pass();
      if (state(t).phase === "pairs" && !state(t).grace && view(t, null).bare) bare++;
    }
    expect(bare).toBe(2);
    expect(Object.values(state(t).scores)).toEqual([0, 0, 0, 0]);
    expect(state(t).wall).toEqual([]);
    expect((t.now - start) / 60_000).toBeLessThan(6);
    expect(view(t, null)).toMatchObject({ wall: [], star: null });
  });

  it("spells the last round with bodies, and then hangs up everything", () => {
    const t = table(4);
    for (const round of [1, 2, 3]) {
      hunting(t, round);
      expect(view(t, null).kind).toBe(round === 3 ? "bodies" : "things");
      expect(state(t).teams.map((x) => x.word.length)).toEqual(round === 1 ? [3, 3] : [4, 4]);
      shootAll(t);
      while (state(t).phase !== "pairs" && !t.over) {
        const up = state(t).phase === "read" ? wordUp(t) : null;
        // Everybody reads the second photo wrong, and everybody the same way.
        if (up) for (const id of readers(t)) t.move(id, { type: "read", word: `${up[0]}${up[1] === "E" ? "A" : "E"}${up.slice(2)}`, at: 6, done: true });
        t.pass();
      }
    }
    const v = view(t, null);
    expect(v.wall).toHaveLength(6);
    expect(v.wall!.every((h) => h.photos.every((p) => p?.clip))).toBe(true);
    expect(v.wall!.every((h) => h.crooked.join() === [...h.word].map((_, i) => i === 1).join())).toBe(true);
    expect(v.star!.slot).toBe(1);
    expect(v.star!.line).toMatch(/^Photo of the evening: .+'s [A-Z]\. .+ and .+ still say [AE]\.$/);
    // Seven readings, and no sentence twice.
    expect(state(t).used.length).toBeGreaterThanOrEqual(12);
    expect(new Set(state(t).used.filter((x) => x.startsWith("same"))).size).toBe(5);
    expect(t.table.results!.headline).toMatch(/with/);
  });

  it("works for three people and for ten, and ends in time even if everyone uses every second", () => {
    for (const people of [3, 10]) {
      const t = table(people);
      const start = t.now;
      while (!t.over) {
        // Cameras all round, one photo each, and every clock runs out.
        if (state(t).phase === "hunt") for (const x of state(t).teams) if (!x.frames[0]) t.move(x.who[0], { type: "snap", slot: 0, clip: clip(`d${++shots}`) });
        t.pass();
      }
      expect(state(t).wall).toHaveLength(people === 3 ? 6 : 15);
      expect((t.now - start) / 60_000, `${people}`).toBeLessThan(people === 3 ? 9 : 13);
      expect(JSON.stringify(t.table).length).toBeLessThan(20_000);
    }
  });

  it("copes with people who do anything at any time", () => {
    for (let seed = 1; seed <= 24; seed++) {
      const t = table(3 + (seed % 8), seed);
      const rand = seededRng(seed * 7919);
      const pick = <T,>(list: readonly T[]): T => list[Math.floor(rand() * list.length)];
      const start = t.now;
      let given = 0;
      for (let n = 0; !t.over; n++) {
        const s = state(t);
        const what = `seed ${seed}, ${s.phase}:${s.round}:${s.up}`;
        expect(n, what).toBeLessThan(3000);
        expect(t.table.clock, what).not.toBeNull();
        // Nobody is waited for who has left or has nothing to do.
        for (const id of readers(t)) {
          const v = view(t, id);
          expect(t.people.find((p) => p.id === id)!.gone, what).toBe(false);
          if (s.phase === "read") expect([v.role, v.guess?.done ?? false], what).toEqual(["read", false]);
          else expect(v.mine!.camera !== false || v.mine!.box !== null || s.phase === "pairs", what).toBe(true);
        }
        // Drawings are for those who have said that they have no camera.
        const alive = t.people.filter((p) => !p.gone).map((p) => p.id);
        for (const id of alive) if (view(t, id).mine?.box) expect(s.camera[id], what).toBe(false);

        const x = rand();
        if (x < 0.02 && alive.length) t.leave(pick(alive));
        else if (x < 0.035) {
          const away = t.people.find((p) => p.gone);
          if (away) {
            away.gone = false;
            t.table = returnTable(t.table, rules, away.id, t.ctx()).table;
          }
        } else if (x < 0.045 && t.people.length < 10) t.arrive(`p${t.people.length + 1}`);
        else if (x < 0.06) t.pause(20_000);
        else if (x < 0.09) {
          // Twice, as people do. What is still on its way arrives all the same.
          t.skip();
          const [phase, late] = [state(t).phase, alive.find((id) => view(t, id).mine)];
          t.now += 250;
          t.skip();
          if (phase === "develop" && s.phase === "hunt") {
            expect(state(t).phase, what).toBe("develop");
            if (late) t.move(late, { type: "snap", slot: 0, clip: clip(++shots) });
          }
        } else if (x < 0.12) {
          const before = left(t);
          more(t);
          given += left(t) - before;
          // It is never more time in which there is nothing to do.
          if (left(t) > before && !s.settling) expect(readers(t).length, what).toBeGreaterThan(0);
        } else if (x < 0.4 || !alive.length) t.pass();
        else {
          const me = pick(alive);
          const { mine } = view(t, me);
          const at = Math.floor(rand() * 4);
          const word = Array.from({ length: s.up < 0 ? s.deck.warmup.length : wordUp(t).length }, () => pick([..."AEST."])).join("");
          const move: Move =
            s.phase === "pairs" || rand() < 0.1
              ? { type: "ready", camera: rand() < 0.6 }
              : s.phase === "hunt" || s.phase === "develop"
                ? mine?.box?.[at]
                  ? { type: "draw", slot: at, art: pick(mine.box[at]) }
                  : { type: "snap", slot: at, clip: clip(++shots) }
                : { type: "read", word, at: 5, done: rand() < 0.6 };
          t.move(me, move, { quiet: true });
        }
        t.now += Math.floor(rand() * 900);
      }
      expect(t.table.results!.places, `seed ${seed}`).toHaveLength(t.table.seats.length);
      expect((t.now - start) / 1000 - given, `seed ${seed}`).toBeLessThan(18 * 60);
    }
  });

  it("keeps to three letters when asked", () => {
    const t = new TestTable(meta, rules, { people: 4, seed: 9, options: { short: true } });
    for (const list of state(t).deck.words) for (const w of list) expect(w).toHaveLength(3);
    t.play();
  });
});

describe("the content", () => {
  const all = [...THREE, ...FOUR, ...BODY];

  it("has plenty of words, all short, plain and spelled with different letters", () => {
    expect(all.length).toBeGreaterThanOrEqual(400);
    expect([THREE.length >= 150, FOUR.length >= 220, BODY.length >= 70]).toEqual([true, true, true]);
    expect(new Set(all).size).toBe(all.length);
    for (const w of THREE) expect(w).toMatch(/^[A-Z]{3}$/);
    for (const w of [...FOUR, ...BODY]) expect(w).toMatch(/^[A-Z]{4}$/);
    for (const w of all) {
      expect(new Set(w).size, w).toBe(w.length);
      expect(w).not.toMatch(/[QXZ]/);
      expect(NOT_ON_TV.has(w), w).toBe(false);
      // Nor does anybody get told off for leaving out a box on the way there.
      for (let i = 0; i < w.length; i++) expect(isRude(`${w.slice(0, i)}.${w.slice(i + 1)}`), w).toBe(false);
    }
  });

  it("has at least two real words one letter away from every word", () => {
    expect(all.filter((w) => all.filter((o) => o !== w && near(o, w)).length < 2)).toEqual([]);
  });

  it("asks for at most one letter that is hard to find, hardly ever a U, and only bodies that bend that way", () => {
    for (const w of [...THREE, ...FOUR]) expect([...w].filter((l) => HARD.includes(l)).length, w).toBeLessThanOrEqual(1);
    expect([...THREE, ...FOUR].filter((w) => w.includes("U")).length / (THREE.length + FOUR.length)).toBeLessThan(0.06);
    for (const w of BODY) for (const l of w) expect(BODY_LETTERS, w).toContain(l);
    expect(THREE.filter((w) => [...w].every((l) => BODY_LETTERS.includes(l))).length).toBeGreaterThan(50);
  });

  it("has a different catch for every pair for many evenings", () => {
    expect([WHO.length, HOW.length, LOOK.length]).toEqual([26, 29, 22]);
    const limits = [...WHO, ...HOW, ...LOOK];
    expect(new Set(limits.map((l) => l.id)).size).toBe(limits.length);
    expect(new Set(limits.map((l) => l.text)).size).toBe(limits.length);
    for (const l of limits) expect(l.text.length, l.text).toBeLessThanOrEqual(48);
    for (const l of LOOK) expect(l.text).toMatch(/^Look /);
    // Round 1 starts the silliness: most catches put somebody in the picture.
    expect(WHO.filter((l) => /somebody|face/i.test(l.text)).length).toBeGreaterThanOrEqual(16);
  });

  it("can draw every letter of every word three ways, and bend a figure into every letter of a body", () => {
    expect(THING_IDS.length).toBeGreaterThanOrEqual(60);
    for (const l of new Set([...THREE, ...FOUR].join(""))) expect(startingWith(l).length, l).toBeGreaterThanOrEqual(3);
    for (const l of BODY_LETTERS) expect(POSES[figureOf(l) ?? ""], l).toBeDefined();
    for (const f of Object.values(FIGURES)) expect(BODY_LETTERS).toContain(f.or);
    expect(Object.keys(POSES).sort()).toEqual(Object.keys(FIGURES).sort());
    for (const w of [...THREE, ...FOUR]) for (const seed of [1, 2, 3]) expect(drawings(w, false, seededRng(seed)).map((hand) => hand.length), w).toEqual([...w].map(() => 3));
    for (const x of Object.values(THINGS)) expect(x.look.length).toBeGreaterThan(5);
    // The codes say nothing: one each, and in no order.
    const codes = Object.values(THINGS).map((x) => x.art);
    expect(new Set(codes).size).toBe(THING_IDS.length);
    for (const c of codes) expect(c).toMatch(/^d\d\d$/);
    expect([...codes].sort()).not.toEqual(codes);
  });

  it("has one fair trap in every warm-up", () => {
    expect(WARMUPS.length).toBeGreaterThanOrEqual(33);
    expect(new Set(WARMUPS.map((w) => w.line)).size).toBe(WARMUPS.length);
    expect(new Set(WARMUPS.map((w) => w.word)).size).toBe(WARMUPS.length);
    for (const w of WARMUPS) {
      expect(all, w.word).toContain(w.word);
      expect(w.things).toHaveLength(w.word.length);
      w.things.forEach((id, i) => {
        const letters = Object.keys(initials(THINGS[id].art));
        expect(letters, `${w.word}: ${id}`).toContain(w.word[i]);
        if (i !== w.trap) expect(letters, `${w.word}: ${id} is a second trap`).toHaveLength(1);
        else expect(letters.some((l) => l !== w.word[i] && all.includes(w.word.slice(0, i) + l + w.word.slice(i + 1))), w.word).toBe(true);
      });
      expect(w.line.startsWith(`${w.word[w.trap]} is for `), w.line).toBe(true);
      expect(w.line.length, w.line).toBeLessThanOrEqual(60);
    }
  });

  it("starts the first evenings with an argument that is sure to happen", () => {
    const seen: Record<string, number> = {};
    for (let evening = 1; evening <= SURE.length; evening++) {
      const { warmup } = drawDeck(seen, seededRng(evening));
      expect(SURE).toContain(warmup);
      expect(seen[warmupId(warmup)]).toBeUndefined();
      seen[warmupId(warmup)] = evening;
    }
    expect(SURE).not.toContain(drawDeck(seen, seededRng(1)).warmup);
  });

  it("keeps the answer key out of the phones' bundle", () => {
    const client = readFileSync(join(__dirname, "../../src/games/c-is-for-sofa/client.tsx"), "utf8");
    expect(client).not.toMatch(/^import (?!type )[^;]*from "\.\/(content|rules|bot)/m);
    for (const safe of ["engine", "lines", "poses", "verdicts"]) {
      expect(readFileSync(join(__dirname, `../../src/games/c-is-for-sofa/${safe}.ts`), "utf8")).not.toMatch(/from "\.\/(content|rules|bot)/);
    }
  });

  it("keeps the house style in everything a player reads", () => {
    const texts = [...Object.values(LINES), ...meta.howto, meta.tagline, ...WARMUPS.map((w) => w.line), ...[...WHO, ...HOW, ...LOOK].map((l) => l.text)];
    for (const s of texts) expect(s, s).not.toMatch(/[!–—]|colour|  /);
  });

  it("doesn't bring back a word before all the others had a turn, nor two that are a letter apart in one evening", () => {
    const seen: Record<string, number> = {};
    for (let evening = 1; evening <= 12; evening++) {
      const deck = drawDeck(seen, seededRng(evening));
      const words = [deck.warmup, ...deck.words.flat(), ...deck.solo.flat()];
      for (const [i, a] of words.entries()) for (const b of words.slice(i + 1)) expect(near(a, b), `${a} ${b}`).toBe(false);
      expect(deck.words.map((w) => w.length)).toEqual([6, 6, 6]);
      expect(deck.solo.map((w) => w.map((x) => x.length))).toEqual([[], [3, 3], [3, 3]]);
      for (const c of deck.solo[2].join("")) expect(BODY_LETTERS).toContain(c);
      expect(deck.limits.map((w) => new Set(w).size)).toEqual([6, 6, 6]);
      for (const w of deck.words.flat()) {
        expect(seen[wordId(w)], w).toBeUndefined();
        seen[wordId(w)] = evening;
      }
    }
  });
});

/** A bare table without the hub around it: fast enough for hundreds of evenings. */
function evening(people: number, seed: number, odd: (move: Move, v: View, rng: () => number) => Move): { scores: number[]; wrong: number; readings: number } {
  const rng = seededRng(seed);
  const ids = Array.from({ length: people }, (_, i) => `p${i + 1}`);
  let total = 0;
  const at = { elapsed: 0 };
  const t = {
    now: 0,
    rng,
    seats: ids.map((id, i) => ({ id, name: id, avatar: i, bot: false, connected: true, gone: false })),
    options: {},
    gameNo: 1,
    seen: {},
    markSeen() {},
    timer: (s: number | null) => void (total = s ?? 0),
    get clock() {
      return { elapsed: at.elapsed, total, steady: false };
    },
  } as unknown as Table;
  let s = rules.start(t);
  let [wrong, readings] = [0, 0];
  while (!rules.results(s, t.seats)) {
    at.elapsed = 0;
    for (;;) {
      const waiting = rules.waiting(s);
      if (!waiting.length) break;
      // Whoever thinks fastest goes first.
      const id = waiting[Math.floor(rng() * waiting.length)];
      const v = rules.view(s, id, t);
      const move = playBot(v, id, rng, t);
      if (!move) break;
      at.elapsed += 1;
      s = rules.move(s, id, id === "p1" ? odd(move, v, rng) : move, t) as State;
    }
    if (s.phase === "show") {
      readings++;
      if (!["clean", "silent"].includes(s.reading!.verdict.kind)) wrong++;
    }
    at.elapsed = total;
    s = rules.timeout(s, t);
  }
  return { scores: ids.map((id) => s.scores[id]), wrong, readings };
}

/** `p1` is the odd one out. */
function season(people: number, games: number, odd: (move: Move, v: View, rng: () => number) => Move) {
  let [mine, theirs, wins, wrong, readings] = [0, 0, 0, 0, 0];
  for (let g = 0; g < games; g++) {
    const r = evening(people, 1000 + g, odd);
    const top = Math.max(...r.scores);
    mine += r.scores[0] / games;
    theirs += r.scores.slice(1).reduce((a, b) => a + b, 0) / games / (people - 1);
    if (r.scores[0] === top) wins += 1 / r.scores.filter((x) => x === top).length / games;
    wrong += r.wrong;
    readings += r.readings;
  }
  return { mine, theirs, wins, wrong: wrong / readings };
}

// Hundreds of evenings: seconds on a quiet machine, more on a busy one.
describe("fair play", { timeout: 60_000 }, () => {
  it("goes wrong often enough to argue about, and favors nobody", () => {
    const s = season(4, 120, (m) => m);
    expect(s.wrong).toBeGreaterThan(0.25);
    expect(s.wrong).toBeLessThan(0.9);
    expect(Math.abs(s.mine - s.theirs)).toBeLessThan(4);
  });

  it("never pays to take a bad picture on purpose", () => {
    const s = season(4, 120, (m, v) => {
      if (m.type !== "draw") return m;
      const chance = (art: string) => lettersFor({ by: "p1", art })?.[v.mine!.word![m.slot]] ?? 0;
      return { ...m, art: [...v.mine!.box![m.slot]].sort((a, b) => chance(a) - chance(b))[0] };
    });
    expect(s.mine).toBeLessThan(s.theirs + 1);
    expect(s.wins).toBeLessThan(0.33);
  });

  it("never pays to type nonsense, however far ahead the photographers are", () => {
    const s = season(4, 120, (m) => (m.type === "read" ? { ...m, word: "VJUYV".slice(0, m.word.length) } : m));
    expect(s.mine).toBeLessThan(s.theirs - 5);
    expect(s.wins).toBeLessThan(0.15);
    expect(LEXICON[4].length).toBeGreaterThan(300);
  });

  it("doesn't pay at a table of three either, where the pair has only one reader", () => {
    // Alone, and out to sink the two who have photographed: the case in which it used to win.
    const s = season(3, 250, (m, v) => (m.type === "read" && v.round > 0 && v.card!.who.length === 2 ? { ...m, word: "VJUYV".slice(0, m.word.length) } : m));
    const honest = season(3, 250, (m) => m);
    // It hurts all three the same, so it changes nothing. (Used to win 59%.)
    expect(Math.abs(s.mine - s.theirs)).toBeLessThan(1.5);
    expect(s.wins).toBeLessThan(honest.wins + 0.08);
    expect(Math.abs(honest.mine - honest.theirs)).toBeLessThan(1.5);
  });
});
