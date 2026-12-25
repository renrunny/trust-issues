import { describe, expect, it, vi } from "vitest";
import { pickOne, seededRng, type Rng } from "@/game/rng";
import { OPEN, PEOPLE } from "@/games/one-each/content/family";
import { LISTS } from "@/games/one-each/content/lists";
import { deal, isChristmas, SETS, slots } from "@/games/one-each/deal";
import { ALONE, FULL, GIVEN, LAST_TIMES, MINE, NOISE, settle, shoutTimes, showTimes, VERDICT_AT, type Beat, type Dealt } from "@/games/one-each/engine";
import { places } from "@/games/one-each/Finale";
import meta from "@/games/one-each/meta";
import rules, { type State, type View } from "@/games/one-each/rules";
import { direct, floorPlan } from "@/games/one-each/stage";
import { beatLine, caseLine, fillLine, recapLine, ruleLine, type Past, type Telling } from "@/games/one-each/words";
import type { TableView } from "@/hub/contract";
import { ems } from "@/hub/kit/text";
import { extendTable, pauseTable, resumeTable, returnTable } from "@/hub/table";
import { TestTable } from "../hub/harness";

const SUMMER = Date.UTC(2026, 6, 4);
const WINTER = Date.UTC(2026, 11, 24);

/** Lincoln is the one everybody says, and the one the TV gives away. Roosevelt is the one everybody forgets. */
const RUSHMORE: Dealt = { kind: "list", names: ["Jefferson", "Roosevelt", "Lincoln", "Washington"], rank: [2, 3, 0, 1] };
const OPEN_SET: Dealt = { kind: "open", names: [], rank: [] };
const at = (name: string) => String(RUSHMORE.names.indexOf(name));
const four = ["p1", "p2", "p3", "p4"];
const score = (says: Record<string, string>, d = RUSHMORE, here = four, times = 1) => settle(d, says, here, times, seededRng(1));

// Hundreds of whole evenings are played in here, sometimes on a machine that is busy with something else.
vi.setConfig({ testTimeout: 60_000 });

describe("a set", () => {
  it("pays for being alone, more for the name on the TV, nothing for a double", () => {
    const r = score({ p1: at("Washington"), p2: at("Lincoln"), p3: at("Roosevelt"), p4: at("Washington") });
    expect(r.points).toEqual({ p1: 0, p2: GIVEN, p3: ALONE, p4: 0 });
    expect(r.beats.map((b) => b.kind)).toEqual(["sit", "sit", "crash", "empty"]);
    // Whoever dared to take the name on the TV is the last of the safe ones, and the empty chair ends the show.
    expect(r.beats[0]).toMatchObject({ who: ["p3"], gold: false, rare: true });
    expect(r.beats[1]).toMatchObject({ who: ["p2"], gold: true, rare: false });
    expect(r.beats[2]).toMatchObject({ who: ["p1", "p4"], names: ["Washington"], gold: false });
    expect(r.beats[3]).toMatchObject({ names: ["Jefferson"], gold: false, rare: false });
  });

  it("pays everybody when every chair is taken, and triple at the end", () => {
    const says = { p1: at("Lincoln"), p2: at("Washington"), p3: at("Roosevelt"), p4: at("Jefferson") };
    expect(score(says).points).toEqual({ p1: GIVEN + FULL, p2: ALONE + FULL, p3: ALONE + FULL, p4: ALONE + FULL });
    expect(score(says).beats.at(-1)!.kind).toBe("full");
    expect(score(says, RUSHMORE, four, LAST_TIMES).points.p1).toBe((GIVEN + FULL) * LAST_TIMES);
  });

  it("puts all four on one chair", () => {
    const r = score(Object.fromEntries(four.map((id) => [id, at("Lincoln")])));
    expect(r.beats.map((b) => b.kind)).toEqual(["crash", "empty"]);
    expect(r.beats[0].who).toHaveLength(4);
    // The forgotten one is the last to get its name back.
    expect(r.beats[1].names).toEqual(["Washington", "Jefferson", "Roosevelt"]);
    expect(Object.values(r.points)).toEqual([0, 0, 0, 0]);
  });

  it("keeps two pairs at a table of four at opposite ends of the row", () => {
    for (let seed = 1; seed <= 30; seed++) {
      const { beats } = settle(RUSHMORE, { p1: "0", p2: "1", p3: "0", p4: "1" }, four, 1, seededRng(seed));
      expect(beats.map((b) => b.kind)).toEqual(["crash", "crash", "empty"]);
      expect(beats.slice(0, 2).flatMap((b) => b.chairs).sort()).toEqual([0, 3]);
      expect([...beats[2].chairs].sort()).toEqual([1, 2]);
    }
  });

  it("shows the name from the TV first among the empty chairs", () => {
    const r = score({ p1: at("Washington"), p2: at("Washington"), p3: at("Washington"), p4: at("Jefferson") });
    expect(r.beats.at(-1)).toMatchObject({ kind: "empty", names: ["Lincoln", "Roosevelt"], gold: true, rare: true });
  });

  it("lights every empty chair, but names no more than three", () => {
    const ten = Array.from({ length: 10 }, (_, k) => `p${k + 1}`);
    const names = ["Ontario", "Quebec", "Alberta", "Manitoba", "Nova Scotia", "New Brunswick", "Saskatchewan", "Newfoundland", "British Columbia", "Prince Edward Island"];
    const provinces: Dealt = { kind: "list", names, rank: names.map((_, i) => i) };
    const last = (says: string) => settle(provinces, Object.fromEntries(ten.map((id) => [id, says])), ten, 1, seededRng(3)).beats.at(-1)!;
    expect(last("1")).toMatchObject({ kind: "empty", names: ["Ontario", "British Columbia", "Prince Edward Island"], gold: true, rare: true });
    expect(last("1").chairs).toHaveLength(9);
    expect(last("0")).toMatchObject({ names: ["Newfoundland", "British Columbia", "Prince Edward Island"], gold: false, rare: true });
  });

  it("gives nothing for noises and silence, and no full house either", () => {
    const r = score({ p1: at("Washington"), p2: NOISE, p3: at("Jefferson") });
    expect(r.points).toEqual({ p1: ALONE, p2: 0, p3: ALONE, p4: 0 });
    expect(r.silent).toEqual(["p4"]);
    expect(r.full).toBe(false);
    expect(score({}).points).toEqual({ p1: 0, p2: 0, p3: 0, p4: 0 });
    expect(score({}, RUSHMORE, []).beats).toEqual([]);
  });

  it("uses every chair once and shows everybody once, whatever is shouted", () => {
    const rng = seededRng(5);
    for (let i = 0; i < 1500; i++) {
      const n = 1 + Math.floor(rng() * 10);
      const here = Array.from({ length: n }, (_, k) => `p${k + 1}`);
      const d = i % 3 ? RUSHMORE : OPEN_SET;
      const word = (id: string) => (d === RUSHMORE ? String(Math.floor(rng() * 4)) : rng() < 0.5 || n < 2 ? MINE : pickOne(here.filter((x) => x !== id), rng));
      const says = Object.fromEntries(here.filter(() => rng() < 0.9).map((id) => [id, rng() < 0.1 ? NOISE : word(id)]));
      const r = settle(d, says, here, 1, rng);
      const chairs = r.beats.flatMap((b) => b.chairs);
      expect(chairs.sort((a, b) => a - b)).toEqual(here.map((_, k) => k));
      const shown = [...r.beats.flatMap((b) => (b.kind === "full" ? [] : b.who)), ...r.silent].sort();
      expect(shown).toEqual([...here].sort());
      const order = ["sit", "noise", "crash", "empty", "full"];
      const kinds = r.beats.map((b) => order.indexOf(b.kind));
      expect(kinds).toEqual([...kinds].sort((a, b) => a - b));
      for (const id of here) if (says[id] === undefined || says[id] === NOISE) expect(r.points[id]).toBe(0);
    }
  });

  it("takes one person's word in sets without a list", () => {
    // p1 heard p3, p3 noticed nothing. Both go down.
    const pair = score({ p1: "p3", p2: MINE, p3: MINE, p4: MINE }, OPEN_SET);
    expect(pair.points).toEqual({ p1: 0, p2: ALONE, p3: 0, p4: ALONE });
    expect(pair.beats.find((b) => b.kind === "crash")).toMatchObject({ who: ["p1", "p3"], denies: "p3" });
    // Two pairs are two crashes, and the TV can say who belongs to whom.
    const pairs = score({ p1: "p2", p2: "p1", p3: "p4", p4: "p3" }, OPEN_SET);
    expect(pairs.beats.filter((b) => b.kind === "crash").map((b) => b.who.join()).sort()).toEqual(["p1,p2", "p3,p4"]);
    expect(pairs.beats.some((b) => b.denies)).toBe(false);
    // A chain is one crash, and a phone that never answered can be in it.
    const chain = score({ p1: "p2", p2: "p3", p4: MINE }, OPEN_SET);
    expect(chain.beats.find((b) => b.kind === "crash")!.who).toEqual(["p1", "p2", "p3"]);
    expect(chain.silent).toEqual([]);
    expect(score(Object.fromEntries(four.map((id) => [id, MINE])), OPEN_SET).full).toBe(true);
  });

  it("still counts a double when the other one has left without a word", () => {
    // p1 heard p2 say the same, and p2 is out of the door.
    const r = score({ p1: "p2", p3: MINE, p4: MINE }, OPEN_SET, ["p1", "p3", "p4"]);
    expect(r).toMatchObject({ points: { p1: 0, p2: 0, p3: ALONE, p4: ALONE }, chairs: 4, full: false });
    expect(r.beats.find((b) => b.kind === "crash")!.who.sort()).toEqual(["p1", "p2"]);
  });

  it("never pays extra in a set about the people here", () => {
    const people: Dealt = { kind: "people", names: four, rank: [] };
    const r = score({ p1: "1", p2: "2", p3: "3", p4: "0" }, people);
    expect(r.full).toBe(true);
    expect(new Set(Object.values(r.points))).toEqual(new Set([ALONE + FULL]));
  });
});

describe("what the TV says", () => {
  const seats = ["Ana", "Bo", "Cy", "Dee", "Eli", "Fay"].map((name, i) => ({ id: `p${i + 1}`, name }));
  const told = (d: Dealt, says: Record<string, string>, over: Partial<Telling> = {}, here = four) =>
    [settle(d, says, here, 1, seededRng(1))].flatMap(({ beats, silent }) =>
      beats.map((b) => {
        const labels = d.kind === "people" ? b.names.map((id) => seats.find((s) => s.id === id)!.name) : b.names;
        return beatLine(b, { kind: d.kind, verb: "said", labels, chairs: here.length, size: d.names.length, times: 1, silent: silent.length, turn: 1, seats, ...over });
      }),
    );
  const people = (size: number): Dealt => ({ kind: "people", names: seats.slice(0, size).map((s) => s.id), rank: [] });

  it("makes something of the name on the TV", () => {
    const lines = told(RUSHMORE, { p1: at("Lincoln"), p2: at("Washington"), p3: at("Washington"), p4: at("Roosevelt") });
    expect(lines).toEqual(["Dee remembered Roosevelt.", "Nobody else dared. Ana gets Lincoln.", "Bo and Cy both said Washington.", "Nobody said Jefferson."]);
    expect(told(RUSHMORE, Object.fromEntries(four.map((id) => [id, at("Lincoln")])))[0]).toBe("All four of you went for Lincoln.");
    expect(told(RUSHMORE, { p1: at("Washington"), p2: at("Washington"), p3: at("Roosevelt"), p4: at("Jefferson") }).at(-1)).toBe("Nobody said Lincoln. It was right there on the TV.");
  });

  it("claims nothing about people who never tapped", () => {
    // Three of them may have shouted exactly those names.
    const lines = told(RUSHMORE, { p1: at("Washington") });
    expect(lines.at(-1)).toBe("Nobody tapped Lincoln, Jefferson or Roosevelt.");
    expect(told(RUSHMORE, { p1: at("Lincoln"), p2: at("Washington"), p3: at("Roosevelt") })).toContain("Ana gets Lincoln.");
    expect(told(OPEN_SET, { p1: MINE })[0]).toBe("Ana heard nobody else say it.");
    expect(told(RUSHMORE, {})).toEqual(["Nobody tapped a thing. We may never know."]);
    // Somebody else's thumb is named in every kind of set.
    expect(told(OPEN_SET, { p1: MINE }, { helper: "Bo" })[0]).toBe("Ana was the only one, says Bo.");
    // And while it waits: "the other four" only if there are others.
    expect(fillLine(["p1", "p2", "p3", "p4"], 4, seats)).toBe("Nobody has tapped yet. What did you shout?");
    expect(fillLine(["p1", "p2", "p3", "p4", "p5"], 6, seats)).toBe("Who heard the other five?");
    expect(fillLine(["p1", "p3"], 4, seats)).toBe("Who heard Ana and Cy?");
    expect(fillLine(["p3"], 4, seats)).toBe("What did Cy shout?");
  });

  it("asks for votes for as long as there are some to come", () => {
    const it = { kind: "list" as const, who: "Cy", by: "Ana", label: "Eggs", helper: null };
    expect(caseLine(it, true)).toBe("Cy tapped Eggs. Ana heard something else. Vote.");
    expect(caseLine(it, false)).toBe("Cy tapped Eggs. Ana heard something else.");
  });

  it("blames for the cookie, and picks for the dog", () => {
    expect(told(people(4), { p1: "2", p2: "2", p4: "2", p3: "0" }, { verb: "blamed" })).toContain("Everybody else blamed Cy.");
    const round = { p1: "1", p2: "2", p3: "3", p4: "0" };
    expect(told(people(4), round, { verb: "picked" }).at(-1)).toMatch(/^Everybody got picked exactly once/);
    // Five were here at the shout. One left, so one name is still free.
    expect(told(people(5), round, { verb: "blamed" }).at(-1)).toMatch(/^Every chair is taken/);
    expect(ruleLine("people", 4, 4)).toContain("No doubles");
  });

  it("knows who said the same thing", () => {
    expect(told(OPEN_SET, { p1: "p2", p2: MINE, p3: MINE, p4: MINE })).toContain("Ana heard Bo say it too. Bo is not owning up.");
    expect(told(OPEN_SET, { p1: "p2", p2: "p1", p3: MINE, p4: MINE })).toContain("Ana and Bo said the same thing.");
    const six = [...four, "p5", "p6"];
    expect(told(OPEN_SET, { p1: "p2", p2: "p3", p3: "p4", p4: "p5", p6: MINE }, {}, six)).toContain("Five people said the same thing.");
  });

  it("remembers the last time truthfully", () => {
    const past: Past = { id: "x", crash: null, crashed: 0, noises: 4, missing: "Fox", empty: [2], told: true, named: false, full: false };
    expect(recapLine(past, seats)).toBe("Last time nobody said a single one.");
    expect(recapLine({ ...past, named: true }, seats)).toBe("Last time nobody said Fox.");
    expect(recapLine({ ...past, named: true, missing: "The goose" }, seats)).toBe("Last time nobody said the goose.");
    expect(recapLine({ ...past, named: true, crash: { who: four, name: "NBC" } }, seats)).toBe("Last time four of you said NBC. Nobody said Fox.");
    expect(recapLine({ ...past, named: true, told: false }, seats)).toBe("Last time nobody tapped Fox.");
  });
});

/** Goes to the question of set `n`, with nobody touching a phone on the way. */
function toQuestion(t: TestTable, n: number): State {
  while (!(state(t).n === n && state(t).phase === "report")) {
    // Skipping the quiet would skip the whole set.
    if (state(t).phase === "shout" && state(t).n === n) t.pass();
    else t.skip();
  }
  return state(t);
}
/** Lets time pass until the game gets to this phase. */
function until(t: TestTable, phase: State["phase"]): State {
  for (let i = 0; i < 40 && state(t).phase !== phase; i++) t.pass();
  expect(state(t).phase).toBe(phase);
  return state(t);
}
const state = (t: TestTable) => t.table.state as State;
const view = (t: TestTable, me: string | null) => t.view(me).view as View;
const table = (people = 4, seed = 1, now = SUMMER) => {
  const t = new TestTable(meta, rules, { people, seed });
  t.now = now;
  return t;
};
/** Somebody who has left types the code again. */
function comeBack(t: TestTable, id: string): void {
  t.people.find((p) => p.id === id)!.gone = false;
  t.table = returnTable(t.table, t.rules, id, t.ctx()).table;
}
/** Who sits on the good chairs in the last picture. */
const enthroned = (t: TestTable) => places(view(t, null), t.view(null) as unknown as TableView).all.filter((p) => p.chair !== undefined).map((p) => p.id);
const say = (t: TestTable, me: string, what: string, seat?: string) => t.move(me, { type: "said", say: what, ...(seat ? { seat } : {}) }, { quiet: true });
/** Something different for everybody, whatever kind of set it is. */
function sayAllDifferent(t: TestTable): void {
  const { set, here } = state(t);
  here.forEach((id, i) => {
    const what = set!.kind === "open" ? MINE : String(set!.kind === "people" ? set!.names.indexOf(here[(i + 1) % here.length]) : i);
    expect(say(t, id, what).ok).toBe(true);
  });
}

describe("the evening", () => {
  it("sends no names before the shout is over, but for the one on the TV", () => {
    for (let seed = 1; seed <= 25; seed++) {
      const t = table(2 + (seed % 9), seed);
      for (let i = 0; i < 400 && !t.over; i++) {
        const s = state(t);
        if (s.phase === "warmup" || s.phase === "shout") {
          for (const me of [null, "p1", "p2"]) {
            const v = view(t, me);
            expect(v.ask ?? v.show ?? v.won ?? v.doubt ?? v.trial).toBeUndefined();
            const given = v.card?.given;
            if (me === null) delete v.card?.recap;
            else expect(given).toBeUndefined();
            if (me === null && s.set?.kind === "list") expect(given).toMatchObject({ name: LISTS.find((c) => c.id === s.set!.id)!.names[0], pays: GIVEN * v.times });
            delete v.card?.given;
            const text = JSON.stringify({ ...v, scores: 0, in: 0 });
            for (const name of s.set?.kind === "list" ? s.set.names : []) expect(text, s.set!.id).not.toContain(`"${name}"`);
            expect(text).not.toContain('"rank"');
          }
        } else if (s.phase === "report" && s.set?.kind === "list") {
          // The names are out, but not in any telling order. And the TV keeps them for the show.
          expect(JSON.stringify(view(t, "p1"))).not.toMatch(/"rank"|"gold"|"rare"/);
          expect(view(t, null).ask).toBeUndefined();
          expect(view(t, "p1").ask!.choices).toHaveLength(s.set.names.length + 1);
        }
        if (t.answer() === 0) t.pass();
      }
    }
  });

  it("counts a tap that lands while the phones are locked", () => {
    const t = table();
    toQuestion(t, 1);
    const step = t.step;
    say(t, "p1", "0");
    until(t, "fill");
    until(t, "lock");
    expect(t.step).toBe(step);
    expect(say(t, "p2", "1").ok).toBe(true);
    until(t, "show");
    expect(state(t).result!.points.p2).toBeGreaterThan(0);
    // And after that it really is too late.
    expect(t.move("p3", { type: "said", say: "2" }, { step, quiet: true }).ok).toBe(false);
  });

  it("lets everybody change their mind for two seconds once all are in", () => {
    const t = table();
    toQuestion(t, 1);
    const step = t.step;
    for (const id of four) say(t, id, "0");
    expect(state(t)).toMatchObject({ phase: "report", settling: true });
    expect(view(t, null).line).toBe("Last chance to own up.");
    expect(view(t, "p4").ask).toMatchObject({ seat: "p4", picked: "0" });
    const clock = t.table.clock;
    t.now += 1000;
    expect(say(t, "p4", "1").ok).toBe(true);
    // Fidgeting doesn't buy more time, and neither does "+15s": nobody is waited for any more.
    expect(t.table.clock).toEqual(clock);
    expect(extendTable(t.table, 15).clock).toEqual(clock);
    expect(t.step).toBe(step);
    t.pass();
    expect(state(t).phase).toBe("show");
    expect(state(t).result!.points.p4).toBeGreaterThan(0);
  });

  it("lets others answer for a sleepy phone, but only after a while, and its owner has the last word", () => {
    const t = table();
    toQuestion(t, 1);
    for (const id of ["p1", "p2", "p3"]) say(t, id, id === "p1" ? "0" : "1");
    expect(say(t, "p1", "2", "p4").ok).toBe(false);
    expect(view(t, "p1").ask!.seat).toBe("p1");
    until(t, "fill");
    expect(view(t, "p1").ask!.seat).toBe("p4");
    expect(view(t, "p1").ask!.question).toContain("Dee");
    expect(view(t, null).line).toBe("What did Dee shout?");
    expect(view(t, "p4").ask!.seat).toBe("p4");
    expect(say(t, "p1", "2", "p4").ok).toBe(true);
    // A second helper is a moment late. No harm done, and no scolding.
    expect(say(t, "p2", "3", "p4").ok).toBe(true);
    expect(state(t).says.p4).toBe("2");
    // Dee sees what was said for her, and by whom, and can still change it.
    expect(view(t, "p4").ask).toMatchObject({ seat: "p4", picked: "2", by: "p1" });
    expect(say(t, "p4", "3").ok).toBe(true);
    expect(state(t).says.p4).toBe("3");
    expect(view(t, "p4").ask!.by).toBeUndefined();
    until(t, "show");
    expect(view(t, null).show!.beats.find((b) => b.who.includes("p4"))!.line).not.toContain("says");
  });

  it("says on the TV who spoke for whom", () => {
    const t = table();
    toQuestion(t, 1);
    for (const id of ["p1", "p2", "p3"]) say(t, id, "0");
    until(t, "fill");
    say(t, "p2", "1", "p4");
    until(t, "show");
    expect(view(t, null).show!.beats.find((b) => b.who[0] === "p4")!.line).toMatch(/^Dee said .+, says Bo\.$/);
  });

  it("keeps asking a phone about the same person until that person is in", () => {
    const t = table(6, 2);
    toQuestion(t, 1);
    for (const id of ["p1", "p2", "p3"]) say(t, id, "0");
    until(t, "fill");
    const asked = () => ["p1", "p2", "p3"].map((id) => view(t, id).ask!.seat);
    expect(asked()).toEqual(["p4", "p4", "p4"]);
    say(t, "p5", "1");
    expect(asked()).toEqual(["p4", "p4", "p4"]);
    expect(view(t, "p5").ask!.seat).toBe("p6");
    say(t, "p1", "1", "p4");
    expect(asked()).toEqual(["p6", "p6", "p6"]);
  });

  it("lets the others answer for somebody although Skip was pressed twice", () => {
    const t = table();
    toQuestion(t, 1);
    for (const id of ["p1", "p2", "p3"]) say(t, id, "0");
    t.skip();
    expect(state(t).phase).toBe("fill");
    t.now += 350;
    t.skip();
    expect(state(t).phase).toBe("fill");
    expect(t.info().clock!.elapsed).toBe(0);
    // But it can't be waited out for ever.
    t.now += 350;
    t.skip();
    expect(state(t).phase).toBe("lock");
  });

  it("doesn't wait for a phone that is known to be asleep", () => {
    const t = table();
    t.asleep.add("p4");
    t.now += 60_000;
    toQuestion(t, 1);
    say(t, "p1", "0");
    say(t, "p2", "0");
    expect(state(t).phase).toBe("report");
    say(t, "p3", "0");
    expect(state(t).phase).toBe("fill");
  });

  it("refuses your own name, and names that aren't there", () => {
    const t = table();
    toQuestion(t, 5);
    const s = state(t);
    expect(s.set!.kind).toBe("people");
    expect(say(t, "p1", String(s.set!.names.indexOf("p1"))).ok).toBe(false);
    expect(say(t, "p1", String(s.set!.names.indexOf("p2"))).ok).toBe(true);
    expect(view(t, "p3").ask!.choices.map((c) => c.face)).not.toContain("p3");
    // "00" is a second spelling of "0", and would sit down next to it without a crash.
    for (const junk of ["99", "-1", "1.5", "mine", "", "00", "01", "p1", " 1", "1e0"]) expect(say(t, "p2", junk).ok, junk).toBe(false);
  });

  it("asks for a face in a set without a list", () => {
    const t = table();
    toQuestion(t, 7);
    expect(state(t).set!.kind).toBe("open");
    expect(view(t, "p1").ask).toMatchObject({ question: "Who else said yours?" });
    expect(view(t, "p1").ask!.choices.map((c) => c.say)).toEqual([MINE, "p2", "p3", "p4", NOISE]);
    for (const junk of ["p1", "p9", "0", "both"]) expect(say(t, "p1", junk).ok, junk).toBe(false);
    say(t, "p1", "p2");
    say(t, "p2", MINE);
    say(t, "p3", MINE);
    say(t, "p4", MINE);
    until(t, "show");
    expect(state(t).result!.points).toEqual({ p1: 0, p2: 0, p3: ALONE, p4: ALONE });
  });

  it("carries on when somebody leaves in the middle of a question", () => {
    const t = table();
    toQuestion(t, 1);
    say(t, "p1", "0");
    say(t, "p2", "1");
    say(t, "p3", "2");
    t.leave("p4");
    expect(state(t).settling).toBe(true);
    until(t, "show");
    expect(state(t).result!.chairs).toBe(3);
    expect(state(t).result!.full).toBe(true);
    t.pass();
    expect(view(t, null).chairs).toBe(3);
    // Somebody who reports and then leaves still sat down.
    toQuestion(t, 2);
    say(t, "p1", "0");
    t.leave("p1");
    say(t, "p2", "1");
    say(t, "p3", "2");
    until(t, "show");
    expect(state(t).result!.chairs).toBe(3);
  });

  it("doesn't wait for somebody who comes back after the shout", () => {
    const t = table();
    toQuestion(t, 2);
    t.leave("p4");
    say(t, "p1", "0");
    say(t, "p2", "1");
    comeBack(t, "p4");
    expect(rules.waiting(state(t))).toEqual(["p3"]);
    say(t, "p3", "2");
    expect(state(t).settling).toBe(true);
    until(t, "show");
    expect(state(t).result).toMatchObject({ chairs: 3, full: true });
    // And then they are in again. Whoever is back before the shout is in at once.
    t.pass();
    expect(state(t).here).toEqual(four);
    t.leave("p2");
    comeBack(t, "p2");
    expect(state(t).here).toEqual(four);
  });

  it("doesn't say of a sleeper that they heard somebody, or won't own up", () => {
    const line = (bo: string, dee: string) => {
      const t = table();
      toQuestion(t, 7);
      say(t, "p1", MINE);
      say(t, "p2", bo);
      say(t, "p3", MINE);
      until(t, "fill");
      say(t, "p1", dee, "p4");
      until(t, "show");
      return view(t, null).show!.beats.find((b) => b.kind === "crash")!.line;
    };
    expect(line("p4", MINE)).toBe("Bo and Dee said the same thing.");
    expect(line(MINE, "p2")).toBe("Bo and Dee said the same thing.");
  });

  it("leaves something to choose when only two people are left", () => {
    for (let seed = 1; seed <= 20; seed++) {
      const t = table(3, seed);
      toQuestion(t, 2);
      t.leave("p3");
      const sets: string[] = [];
      while (!t.over) {
        t.pass();
        const { phase, set } = state(t);
        if (phase !== "shout" || sets.at(-1) === set!.id) continue;
        sets.push(set!.id);
        expect(set!.kind).not.toBe("people");
      }
      // The last one is a set from before. The others are all new.
      expect(new Set(sets.slice(0, -1)).size).toBe(SETS - 3);
    }
  });

  it("puts the winner on the throne, also one who has gone to bed", () => {
    const t = table();
    toQuestion(t, 1);
    ["0", "1", "1", "1"].forEach((what, i) => say(t, four[i], what));
    toQuestion(t, 2);
    ["0", "1", "2", "2"].forEach((what, i) => say(t, four[i], what));
    until(t, "show");
    t.pass();
    t.leave("p1");
    while (!t.over) t.pass();
    expect(t.table.results!.headline).toMatch(/^Ana wins/);
    expect(enthroned(t)).toEqual(["p1"]);
  });

  it("ends at nothing all when nobody answers", () => {
    const t = table(4, 9);
    for (const p of t.people) t.asleep.add(p.id);
    const start = t.now;
    while (!t.over) t.pass();
    expect(Object.values(state(t).scores)).toEqual([0, 0, 0, 0]);
    expect((t.now - start) / 60_000).toBeLessThan(5.5);
  });

  it("skips the whole set when the host skips the quiet", () => {
    const t = table(4, 5);
    toQuestion(t, 2);
    for (const id of four) say(t, id, "0");
    until(t, "show");
    t.skip();
    const skipped = state(t).set!.id;
    expect(state(t)).toMatchObject({ n: 3, phase: "shout" });
    t.skip();
    expect(state(t)).toMatchObject({ n: 4, phase: "shout" });
    expect(state(t).past.map((p) => p.id)).not.toContain(skipped);
    // Once they have shouted, Skip only hurries things along.
    until(t, "report");
    expect(state(t).n).toBe(4);
    for (let n = 5; n <= SETS; n++) {
      while (state(t).n < n) t.skip();
      expect(state(t).set!.id).not.toBe(skipped);
    }
    t.skip();
    expect(t.over).toBe(true);
  });

  it("brings back the biggest crash of the night, for triple", () => {
    const t = table(4, 3);
    // Four noises first, then four people on one name, then only good news.
    toQuestion(t, 1);
    for (const id of four) say(t, id, NOISE);
    toQuestion(t, 2);
    for (const id of four) say(t, id, "0");
    until(t, "show");
    const crash = state(t).set!.id;
    const crashed = view(t, null).show!.beats[0].labels[0];
    for (let n = 3; n < SETS; n++) {
      toQuestion(t, n);
      sayAllDifferent(t);
    }
    while (state(t).n < SETS) t.pass();
    expect(state(t).set).toMatchObject({ id: crash, encore: true });
    expect(view(t, null)).toMatchObject({ times: LAST_TIMES });
    expect(view(t, null).card!.recap).toContain(crashed);
    expect(view(t, null).card!.given!.line).toMatch(/pays 9/);
    expect(view(t, "p1").card!.recap).toBeUndefined();
    // Chairs that stayed empty then are on the TV now, and only there.
    const { empty } = state(t).past.find((p) => p.id === crash)!;
    expect(empty).toHaveLength(3);
    expect(empty).toContain(view(t, null).card!.cobweb);
    expect(view(t, "p1").card!.cobweb).toBeUndefined();
  });

  it("prefers a crash in a set people knew over the same crash among noises", () => {
    const t = table(4, 3);
    toQuestion(t, 1);
    ["0", "0", NOISE, NOISE].forEach((what, i) => say(t, four[i], what));
    toQuestion(t, 2);
    ["0", "0", "1", "2"].forEach((what, i) => say(t, four[i], what));
    until(t, "show");
    const id = state(t).set!.id;
    while (state(t).n < SETS) t.skip();
    expect(state(t).set!.id).toBe(id);
  });

  it("has a set for every room, from two people to ten", () => {
    for (let people = 2; people <= 10; people++) {
      const t = table(people, people);
      while (!t.over) {
        const s = state(t);
        if (s.set?.kind === "list") expect(s.set.names.length).toBeGreaterThanOrEqual(people);
        if (people === 2) expect(s.set?.kind).not.toBe("people");
        if (t.answer() === 0) t.pass();
      }
      expect(t.table.results!.places).toHaveLength(people);
    }
  });

  it("takes three to five minutes at the usual pace", () => {
    const shout = shoutTimes("set").end;
    const beat = (kind: Beat["kind"], people = 1, names = 1, gold = false) => ({ kind, who: Array.from({ length: people }, (_, i) => `p${i}`), names: Array.from({ length: names }, () => "Fox"), gold });
    const times = (n: number, b: ReturnType<typeof beat>) => Array.from({ length: n }, () => b);
    const show = showTimes([beat("sit"), beat("sit"), beat("crash", 2), beat("empty", 0)]).end;
    // About four seconds until the last tap, and two in which everybody can still change theirs.
    const total = shoutTimes("warmup").end + SETS * (shout + 4 + 2 + show);
    expect(total / 60).toBeGreaterThan(3);
    expect(total / 60).toBeLessThan(4.5);
    // Even ten people on ten chairs are not a long wait.
    expect(showTimes([...times(9, beat("sit")), beat("sit", 1, 1, true), beat("full", 10, 0)]).end).toBeLessThan(12);
    expect(showTimes([...times(5, beat("crash", 2)), beat("empty", 0, 3)]).end).toBeLessThan(12);
    expect(showTimes([beat("sit"), ...times(3, beat("crash", 3)), beat("empty", 0, 3)]).end).toBeLessThan(15);
    // The first real shout comes within half a minute.
    expect(shoutTimes("warmup").end + shoutTimes("first").shout).toBeLessThan(30);
  });
});

describe("the show", () => {
  const sit = (who: string, gold = false) => ({ kind: "sit" as const, who: [who], gold, names: ["Fox"] });

  it("holds its breath for whoever decides everything", () => {
    const empty = { kind: "empty" as const, who: [], gold: false, names: ["Fox"] };
    const full = { kind: "full" as const, who: four, gold: false, names: [] };
    const long = (beats: Parameters<typeof showTimes>[0], i: number) => {
      const { at: from, points } = showTimes(beats);
      return (from[i + 1] ?? points) - from[i];
    };
    expect(long([sit("p1"), sit("p2"), empty], 1)).toBeLessThan(1);
    expect(long([sit("p1"), sit("p2", true), empty], 1)).toBeGreaterThan(2);
    expect(long([sit("p1"), sit("p2"), full], 1)).toBeGreaterThan(2);
    // The more people land on one chair, the longer everybody may look at them.
    const crash = (n: number) => long([{ kind: "crash", who: four.slice(0, n), gold: false, names: ["Fox"] }, empty], 0);
    expect(crash(4)).toBeGreaterThan(crash(2) + 1);
  });

  it("says nothing before it has happened, and leaves time to read it", () => {
    const rng = seededRng(8);
    for (let i = 0; i < 400; i++) {
      const n = 2 + (i % 9);
      const here = Array.from({ length: n }, (_, k) => `p${k + 1}`);
      const d: Dealt = { kind: "list", names: Array.from({ length: Math.max(3, n) }, (_, k) => `N${k}`), rank: Array.from({ length: Math.max(3, n) }, (_, k) => k) };
      const says = Object.fromEntries(here.map((id) => [id, rng() < 0.1 ? NOISE : String(Math.floor(rng() * d.names.length))]));
      const beats = settle(d, says, here, 1, rng).beats.map(({ names, ...b }) => ({ ...b, labels: names, faces: [], line: "" }));
      const floor = floorPlan(n, n);
      const { acts, turns, points } = direct(beats, (id) => floor.homes[here.indexOf(id)].x);
      expect(Object.keys(acts).sort()).toEqual([...here].sort());
      turns.forEach((turn, k) => {
        expect(turn.say).toBeGreaterThanOrEqual(turn.hit);
        expect(turn.end).toBeLessThanOrEqual(points + 1e-9);
        for (const act of Object.values(acts)) if (act.kind === "crash" && act.beat === k) expect(turn.say).toBeGreaterThan(act.down);
        if (beats[k].kind === "crash" && beats[k].who.length > 2) expect(turn.end - turn.say).toBeGreaterThan(0.9);
      });
    }
  });
});

describe("that is not what I heard", () => {
  /** p1 and p2 say one name each, p3 and p4 crash. p1's is the one nobody believes. */
  function atShow(people = 4, seed = 1): TestTable {
    const t = table(people, seed);
    toQuestion(t, 1);
    ["0", "1", "2", "2"].slice(0, people).forEach((what, i) => say(t, four[i], what));
    until(t, "show");
    return t;
  }
  const doubt = (t: TestTable, me: string, who: string) => t.move(me, { type: "doubt", who }, { quiet: true });
  const vote = (t: TestTable, me: string, heard: boolean) => t.move(me, { type: "vote", heard }, { quiet: true });

  it("costs no time when nobody minds", () => {
    const t = atShow();
    expect(view(t, "p3").doubt).toEqual(["p1", "p2", "p4"]);
    t.pass();
    expect(state(t)).toMatchObject({ phase: "shout", n: 2 });
  });

  it("takes the points away when somebody backs it up", () => {
    const t = atShow();
    const won = state(t).result!.points.p1;
    expect(won).toBeGreaterThan(0);
    expect(doubt(t, "p3", "p1").ok).toBe(true);
    // The show goes on, and only p3's phone knows.
    expect(view(t, "p3")).toMatchObject({ doubting: "p1" });
    expect(view(t, "p3").doubt ?? view(t, "p2").doubt ?? view(t, null).trial).toBeUndefined();
    until(t, "room");
    const name = state(t).set!.names[0];
    expect(view(t, null).line).toBe(`Ana tapped ${name}. Cy heard something else. Vote.`);
    expect(rules.waiting(state(t))).toEqual(["p2", "p4"]);
    expect(view(t, "p2").trial!.ask!.choices.map((c) => c.label)).toEqual([name, "Something else, or late"]);
    expect(view(t, "p1").trial!.ask ?? view(t, "p3").trial!.ask).toBeUndefined();
    expect(vote(t, "p1", true).ok).toBe(false);
    expect(vote(t, "p3", false).ok).toBe(false);
    expect(vote(t, "p2", true).ok).toBe(true);
    expect(vote(t, "p4", false).ok).toBe(true);
    // Everybody is in, but p2 can still think again.
    expect(state(t)).toMatchObject({ phase: "room", settling: true });
    until(t, "verdict");
    expect(state(t).trial!.kept).toBe(false);
    expect(view(t, null).line).toBe("The room heard otherwise. Nothing for Ana.");
    // Their phone waits with this until the TV has pulled the chair away.
    expect(view(t, "p1").won).toMatchObject({ points: 0, fate: "overruled", at: VERDICT_AT });
    // Not in the frame before the TV has said it.
    expect(state(t).scores).toEqual({ p1: 0, p2: 0, p3: 0, p4: 0 });
    t.pass();
    expect(state(t).scores.p1).toBe(0);
    expect(state(t).scores.p2).toBeGreaterThan(0);
  });

  it("believes the one in the chair when it's a tie, and when nobody backs it up", () => {
    const three = atShow(3);
    doubt(three, "p3", "p1");
    until(three, "room");
    vote(three, "p2", true);
    until(three, "verdict");
    expect(state(three).trial!.kept).toBe(true);
    const quiet = atShow();
    doubt(quiet, "p3", "p1");
    until(quiet, "room");
    until(quiet, "verdict");
    expect(state(quiet).trial!.kept).toBe(true);
    expect(view(quiet, null).line).toBe("Nobody backs Cy up. Ana keeps the chair.");
    quiet.pass();
    expect(state(quiet).scores.p1).toBeGreaterThan(0);
  });

  it("names the thumb and not the sleeper", () => {
    const t = table();
    toQuestion(t, 1);
    for (const id of ["p1", "p2", "p3"]) say(t, id, "0");
    until(t, "fill");
    say(t, "p1", "1", "p4");
    until(t, "show");
    doubt(t, "p2", "p4");
    until(t, "room");
    expect(view(t, null).line).toMatch(/^Ana tapped .+ for Dee\. Bo heard something else\. Vote\.$/);
  });

  it("counts a vote that lands just after time is up", () => {
    const t = atShow();
    doubt(t, "p3", "p1");
    until(t, "room");
    const step = t.step;
    t.pass();
    expect(state(t)).toMatchObject({ phase: "room", settling: true });
    expect(t.step).toBe(step);
    expect(vote(t, "p2", false).ok).toBe(true);
    until(t, "verdict");
    expect(state(t).trial!.kept).toBe(false);
  });

  it("works once a game for each, one at a time, and only against somebody with a chair", () => {
    const t = atShow();
    expect(doubt(t, "p1", "p1").ok).toBe(false);
    expect(doubt(t, "p1", "p3").ok).toBe(false);
    expect(doubt(t, "p1", "nobody").ok).toBe(false);
    expect(view(t, "p1").doubt).toContain("p3");
    expect(doubt(t, "p1", "p2").ok).toBe(true);
    expect(doubt(t, "p2", "p1").ok).toBe(false);
    until(t, "shout");
    toQuestion(t, 2);
    sayAllDifferent(t);
    until(t, "show");
    expect(view(t, "p1").doubt).toBeUndefined();
    expect(doubt(t, "p1", "p2").ok).toBe(false);
    // Being turned down didn't use it up.
    expect(doubt(t, "p2", "p1").ok).toBe(true);
    const two = atShow(2);
    expect(view(two, "p1").doubt).toBeUndefined();
    expect(doubt(two, "p1", "p2").ok).toBe(false);
  });

  it("leaves everybody else what they got for a full row", () => {
    const t = table();
    toQuestion(t, 1);
    sayAllDifferent(t);
    until(t, "show");
    doubt(t, "p2", "p1");
    until(t, "room");
    vote(t, "p3", false);
    vote(t, "p4", false);
    until(t, "verdict");
    t.pass();
    expect(state(t).scores.p1).toBe(0);
    for (const id of ["p2", "p3", "p4"]) expect(state(t).scores[id]).toBeGreaterThanOrEqual(ALONE + FULL);
  });

  it("asks about an answer without a list in its own words", () => {
    const t = table();
    toQuestion(t, 7);
    sayAllDifferent(t);
    until(t, "show");
    doubt(t, "p2", "p1");
    until(t, "room");
    expect(view(t, null).line).toBe("Ana says nobody else said it. Bo has doubts. Vote.");
    expect(view(t, "p3").trial!.ask!.question).toBe("Does Ana's answer count?");
  });

  it("survives any mixture of doubts, votes, leavers and helpers", () => {
    const rng = seededRng(21);
    let trials = 0;
    for (let g = 0; g < 120; g++) {
      const t = table(2 + (g % 9), g + 1);
      for (const p of t.people) if (rng() < 0.15) t.asleep.add(p.id);
      for (let i = 0; i < 900 && !t.over; i++) {
        const me = `p${1 + Math.floor(rng() * t.people.length)}`;
        const s = state(t);
        const left = t.people.filter((p) => !p.gone).length;
        if (s.phase === "show" && rng() < 0.6) doubt(t, me, `p${1 + Math.floor(rng() * t.people.length)}`);
        if (s.phase === "room" && rng() < 0.7) vote(t, me, rng() < 0.5);
        // Whoever has left sees nothing any more.
        const ask = s.phase === "fill" ? (view(t, me) as View | null)?.ask : undefined;
        if (ask) say(t, me, pickOne(ask.choices, rng).say, ask.seat);
        if (left > 1 && rng() < 0.004) t.leave(t.people.filter((p) => !p.gone)[0].id);
        if (state(t).phase === "verdict") trials++;
        if (t.over) break;
        if (rng() < 0.02) t.skip();
        else if (t.answer() === 0) t.pass();
      }
      if (!t.over) t.play();
      for (const v of Object.values(state(t).scores)) expect(v).toBeGreaterThanOrEqual(0);
      expect(state(t).doubted.length).toBe(new Set(state(t).doubted).size);
    }
    expect(trials).toBeGreaterThan(50);
  });
});

describe("a restless evening", () => {
  /** The points as "how to play" tells them, worked out in another way than in engine.ts. */
  function byTheBook(s: State): Record<string, number> {
    const { set, says } = s;
    const real = Object.entries(says).filter(([, what]) => what !== NOISE);
    const heard = set!.kind === "open" ? real.filter(([, what]) => what !== MINE) : [];
    const everybody = [...new Set([...s.here, ...Object.keys(says), ...heard.map(([, other]) => other)])];
    const alone = real.filter(([id, what]) => (set!.kind === "open" ? what === MINE && !heard.some(([, other]) => other === id) : real.filter(([, w]) => w === what).length === 1)).map(([id]) => id);
    const full = everybody.length > 1 && alone.length === everybody.length;
    const pays = (id: string) => (set!.kind === "list" && set!.rank[Number(says[id])] === 0 ? GIVEN : ALONE) + (full ? FULL : 0);
    return Object.fromEntries(everybody.map((id) => [id, alone.includes(id) ? pays(id) * (s.n === SETS ? LAST_TIMES : 1) : 0]));
  }

  it("goes on and pays by the book whoever comes, goes, sleeps, pauses and skips", () => {
    let back = 0;
    let shows = 0;
    let winnersGone = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const rng = seededRng(seed * 7919);
      const t = table(2 + (seed % 9), seed);
      const anybody = () => pickOne(t.people, rng);
      const paid = Object.fromEntries(t.people.map((p) => [p.id, 0]));
      let last = state(t);
      for (let i = 0; i < 3000 && !t.over; i++) {
        const p = anybody();
        if (rng() < 0.06) {
          const what = Math.floor(rng() * 6);
          if (what === 0 && t.people.filter((x) => !x.gone).length > 1 && !p.gone) t.leave(p.id);
          else if (what === 1 && p.gone) {
            comeBack(t, p.id);
            back++;
          } else if (what === 2) {
            if (!t.asleep.delete(p.id)) t.asleep.add(p.id);
          } else if (what === 3) {
            t.table = pauseTable(t.table, t.now);
            t.now += 90_000;
            t.table = resumeTable(t.table, t.now);
          } else if (what === 4) t.table = extendTable(t.table, 15);
          else if (what === 5) t.skip();
        } else {
          const v = p.gone ? null : view(t, p.id);
          if (v?.ask && !t.asleep.has(p.id) && rng() < 0.8) say(t, p.id, pickOne(v.ask.choices, rng).say, v.ask.seat);
          else if (v?.trial?.ask) t.move(p.id, { type: "vote", heard: rng() < 0.5 }, { quiet: true });
          else if (v?.doubt?.length && rng() < 0.2) t.move(p.id, { type: "doubt", who: pickOne(v.doubt, rng) }, { quiet: true });
          else t.pass();
        }
        const s = state(t);
        const tag = `seed ${seed}, set ${s.n}, ${s.phase}`;
        if (s.phase === "show" && last.phase !== "show") {
          shows++;
          expect(s.result!.points, tag).toEqual(byTheBook(s));
        }
        // Points are paid when a set is over, and exactly those of its show.
        if (s.n !== last.n || t.over) for (const [id, points] of Object.entries(last.result?.points ?? {})) paid[id] += points;
        last = s;
        if (t.over) break;
        expect(s.scores, tag).toEqual(paid);
        expect(t.table.clock, tag).not.toBeNull();
        // Nobody is waited for who can't answer.
        for (const id of rules.waiting(s)) expect(view(t, id).ask?.choices ?? view(t, id).trial?.ask?.choices, tag).toBeDefined();
      }
      expect(t.over, `seed ${seed}`).toBe(true);
      const { places: standings, together } = t.table.results!;
      const first = together === "lost" ? [] : standings.filter((x) => x.place === 1).map((x) => x.id);
      expect(enthroned(t).sort(), `seed ${seed}: ${t.table.results!.headline}`).toEqual(first.sort());
      if (first.some((id) => t.people.find((p) => p.id === id)!.gone)) winnersGone++;
    }
    expect(Math.min(back, shows, winnersGone)).toBeGreaterThan(0);
  });
});

describe("the box of cards", () => {
  const size = (n: number) => LISTS.filter((c) => c.names.length === n);

  it("holds what was ordered", () => {
    expect(LISTS.length).toBeGreaterThanOrEqual(130);
    expect(size(4).filter((c) => c.level !== "kids" && !c.xmas).length).toBeGreaterThanOrEqual(60);
    for (const [n, least] of [[3, 40], [5, 40], [6, 18], [7, 12], [8, 9]] as const) expect(size(n).length, `sets of ${n}`).toBeGreaterThanOrEqual(least);
    expect(LISTS.filter((c) => c.names.length >= 9).length).toBeGreaterThanOrEqual(15);
    expect(PEOPLE.length).toBeGreaterThanOrEqual(25);
    expect(OPEN.length).toBeGreaterThanOrEqual(35);
    // Something to open every evening with, for every size of room.
    for (const [n, least] of [[3, 6], [4, 12], [5, 4], [6, 3], [7, 2], [8, 3], [9, 2]] as const) expect(size(n).filter((c) => c.opener && !c.xmas).length, `openers of ${n}`).toBeGreaterThanOrEqual(least);
    // Enough of each size for the kids' table too.
    expect(size(4).filter((c) => c.level !== "grown" && !c.xmas).length).toBeGreaterThanOrEqual(40);
  });

  it("has no doubles of its own", () => {
    const all = [...LISTS, ...PEOPLE, ...OPEN];
    expect(new Set(all.map((c) => c.id)).size).toBe(all.length);
    expect(new Set(all.map((c) => c.title.toLowerCase())).size).toBe(all.length);
    const same = LISTS.map((c) => c.names.map((n) => n.toLowerCase()).sort().join());
    expect(new Set(same).size).toBe(same.length);
    for (const c of LISTS) expect(new Set(c.names.map((n) => n.toLowerCase())).size, c.id).toBe(c.names.length);
  });

  it("fits on a TV and on a button", () => {
    for (const c of [...LISTS, ...PEOPLE, ...OPEN]) {
      expect(c.title.length, c.title).toBeLessThanOrEqual(44);
      expect(c.title, c.title).toMatch(/^[A-Z'*]/);
      expect(c.title, c.title).not.toMatch(/—|!/);
    }
    for (const c of LISTS) {
      // With a sign below it, a title has one line. At this length it is still two and a half rem high.
      expect(ems(c.title), c.title).toBeLessThanOrEqual(23.2);
      expect(c.names.length, c.id).toBeGreaterThanOrEqual(3);
      expect(c.names.length, c.id).toBeLessThanOrEqual(12);
      expect(c.note ?? "Fine.", c.id).toMatch(/^[A-Z].{3,50}\.$/);
      for (const n of c.names) {
        expect(n.trim(), c.id).toBe(n);
        expect(n.length, n).toBeGreaterThan(0);
        expect(n.length, n).toBeLessThanOrEqual(20);
      }
    }
    for (const c of PEOPLE) expect(c.title).toMatch(/\?$|^The people in this room$/);
    // Five seconds, and most of them are for looking at each other.
    for (const c of LISTS) expect(`${c.title} ${c.names[0]} ${c.note ?? ""}`.length, c.id).toBeLessThanOrEqual(86);
  });

  it("never gives the forgotten one away on the title card", () => {
    for (const c of LISTS) {
      const gold = c.names.at(-1)!.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      expect(`${c.title}. ${c.note ?? ""}`, c.id).not.toMatch(new RegExp(`(^|\\W)${gold}(\\W|$)`, "i"));
    }
  });

  it("says how many when the title does", () => {
    const words = ["three", "four", "five", "six", "seven", "eight", "nine"];
    for (const c of LISTS) {
      const count = c.title.toLowerCase().match(/\b(?:the|all|first) (three|four|five|six|seven|eight|nine)\b/)?.[1];
      if (count && !["fantastic-four", "furious-five", "four-corners"].includes(c.id)) expect(words.indexOf(count) + 3, c.title).toBe(c.names.length);
    }
  });
});

describe("dealing", () => {
  const draw = (over: Partial<Parameters<typeof deal>[0]> = {}) => deal({ people: 4, gameNo: 1, kids: false, now: SUMMER, seen: {}, rng: seededRng(1), ...over });
  const card = (id: string) => LISTS.find((c) => c.id === id);

  it("opens with something people have feelings about, in the right size", () => {
    for (let people = 3; people <= 8; people++) {
      for (let seed = 1; seed <= 20; seed++) {
        const deck = draw({ people, rng: seededRng(seed) });
        expect(deck).toHaveLength(SETS - 1);
        expect(new Set(deck).size).toBe(deck.length);
        for (const id of deck.slice(0, 2)) expect(card(id)).toMatchObject({ opener: true });
        expect(card(deck[0])!.names).toHaveLength(people);
        expect(card(deck[3])!.names.length).toBeGreaterThan(people);
        slots(people, 1).forEach((slot, i) => expect(!!card(deck[i]), slot).toBe(slot === "exact" || slot === "bigger"));
      }
    }
  });

  it("stays off one person's home turf, and doesn't deal two of a kind", () => {
    for (let seed = 1; seed <= 150; seed++) {
      const lists = draw({ people: 3 + (seed % 6), rng: seededRng(seed), now: seed % 2 ? SUMMER : WINTER }).map(card).filter((c) => c !== undefined);
      expect(lists.filter((c) => c.level === "grown").length).toBeLessThanOrEqual(2);
      expect(lists.filter((c) => c.later)).toEqual([]);
      const alike = lists.flatMap((c) => c.like ?? []);
      expect(new Set(alike).size, alike.join()).toBe(alike.length);
    }
  });

  it("doesn't bring the same set twice for a good while", () => {
    const seen: Record<string, number> = {};
    const rng = seededRng(4);
    for (let g = 1; g <= 14; g++) {
      const deck = draw({ gameNo: g, seen, rng, now: SUMMER + g * 3_600_000 });
      for (const id of deck) {
        expect(seen[id], `${id} in game ${g}`).toBeUndefined();
        seen[id] = SUMMER + g * 3_600_000;
      }
    }
    // And when the box is empty, it starts again with the oldest.
    const all = Object.fromEntries([...LISTS, ...PEOPLE, ...OPEN].map((c) => [c.id, SUMMER - 86_400_000]));
    expect(draw({ seen: all })).toHaveLength(SETS - 1);
  });

  it("starts again with the oldest sets, also for a crowd with few that are large enough", () => {
    for (const [people, kids] of [[10, false], [9, true], [8, true]] as const) {
      const seen: Record<string, number> = {};
      const rng = seededRng(people);
      let before: string[] = [];
      for (let g = 1; g <= 9; g++) {
        // Six minutes a game: tonight's sets differ in age by almost nothing.
        const now = SUMMER + g * 360_000;
        const lists = draw({ people, kids, gameNo: g, seen, rng, now }).filter(card);
        expect(lists.filter((id) => before.includes(id)), `${people} people, game ${g}`).toEqual([]);
        lists.forEach((id, i) => (seen[id] = now + i * 25_000));
        before = lists;
      }
    }
  });

  it("knows what time of the year it is, and who is playing", () => {
    expect([isChristmas(WINTER), isChristmas(Date.UTC(2027, 0, 5)), isChristmas(SUMMER)]).toEqual([true, true, false]);
    const xmas = new Set([...LISTS, ...PEOPLE, ...OPEN].filter((c) => c.xmas).map((c) => c.id));
    for (let seed = 1; seed <= 40; seed++) {
      const rng = seededRng(seed);
      expect(draw({ rng }).some((id) => xmas.has(id))).toBe(false);
      expect(xmas.has(draw({ rng, now: WINTER })[2])).toBe(true);
      for (const id of draw({ rng, kids: true })) expect(card(id)?.level).not.toBe("grown");
      for (const id of draw({ rng })) expect(card(id)?.level).not.toBe("kids");
    }
  });
});

/* ------------------------------------------------------------------ */
/* Balance: different kinds of people, thousands of evenings            */
/* ------------------------------------------------------------------ */

/** What somebody would shout, given what they remember of the set and who got a chair last time. */
type Style = (know: number[], last: { rank: number; sat: boolean } | null, rng: Rng) => number;
const STYLES: Record<string, Style> = {
  /** Always the name on the TV. */
  given: (know) => know[0],
  /** Never the name on the TV, unless there is nothing else. */
  avoider: (know, _, rng) => (know.length > 1 ? pickOne(know.slice(1), rng) : know[0]),
  /** Always the most obscure one they know. */
  expert: (know) => know[know.length - 1],
  random: (know, _, rng) => pickOne(know, rng),
  /** Keeps the chair that worked. */
  habit: (know, last, rng) => (last?.sat && know.includes(last.rank) ? last.rank : pickOne(know, rng)),
};

function evening(styles: string[], rng: Rng) {
  const ids = styles.map((_, i) => `p${i + 1}`);
  const knows = styles.map(() => 0.35 + rng() * 0.65);
  const d: Dealt = { kind: "list", names: ids.map((id) => `name of ${id}`), rank: ids.map((_, i) => i) };
  const last = styles.map((): { rank: number; sat: boolean } | null => null);
  const scores = Object.fromEntries(ids.map((id) => [id, 0]));
  const golds: string[] = [];
  let before = { ...scores };
  let full = 0;
  for (let n = 1; n <= SETS; n++) {
    const family = n === 5 || n === 7 || n === 9;
    const says: Record<string, string> = {};
    // A small world: eight things to say, and some are said more than others.
    const words = ids.map(() => Math.floor(8 * rng() ** 1.6));
    ids.forEach((id, i) => {
      if (family) return void (says[id] = ids.find((o, k) => o !== id && words[k] === words[i]) ?? MINE);
      // Everybody knows the first one: it is on the TV.
      const know = d.rank.filter((r) => n === SETS || r === 0 || rng() < 1.1 - (1 - knows[i]) * (r / 3));
      // Whoever keeps getting the good chair has company sooner or later.
      const hog = golds.length > 1 && golds.at(-1) === golds.at(-2) && golds.at(-1) !== id;
      const pick = rng() < (hog ? 0.25 : n === SETS ? 0.2 : 0) ? 0 : STYLES[styles[i]](know, last[i], rng);
      says[id] = String(pick);
    });
    if (n === SETS) before = { ...scores };
    const r = settle(family ? OPEN_SET : d, says, ids, n === SETS ? LAST_TIMES : 1, rng);
    if (r.full) full++;
    ids.forEach((id, i) => {
      scores[id] += r.points[id];
      if (!family) last[i] = { rank: Number(says[id]), sat: r.points[id] > 0 };
    });
    const gold = r.beats.find((b) => b.kind === "sit" && b.gold);
    if (gold) golds.push(gold.who[0]);
  }
  return { ids, scores, before, full };
}

describe("a pause in the count", () => {
  it("starts the drums again, but never makes anybody shout twice", () => {
    const t = new TestTable(meta, rules, { people: 4, seed: 3 });
    const phase = () => (t.table.state as State).phase;
    const paused = (at: number) => {
      t.now += Math.round((at - t.info().clock!.elapsed) * 1000);
      t.pause();
      return t.info().clock!.elapsed;
    };
    for (const moment of ["warmup", "first"] as const) {
      const { drums, shout } = shoutTimes(moment);
      expect(phase()).toBe(moment === "warmup" ? "warmup" : "shout");
      expect(paused(2)).toBeCloseTo(2);
      expect(paused(drums[2] + 0.1)).toBeCloseTo(drums[0] - 2);
      expect(paused(shout + 0.2)).toBeCloseTo(shout + 0.2);
      t.pass();
    }
    expect(phase()).toBe("report");
  });
});

describe("balance", () => {
  const rng = seededRng(11);
  const wins: Record<string, { seats: number; wins: number }> = {};
  let open = 0;
  let full = 0;
  const GAMES = 2500;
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
    const was = Object.values(e.before);
    if (Math.max(...was) - Math.min(...was) < GIVEN * LAST_TIMES) open++;
    full += e.full;
  }

  it("has no one way to play that beats all the others", () => {
    for (const [style, w] of Object.entries(wins)) {
      const share = w.wins / w.seats;
      expect(share, style).toBeGreaterThan(0.14);
      expect(share, style).toBeLessThan(0.4);
    }
  });

  it("doesn't let anybody win by always taking the name on the TV, or by knowing the most", () => {
    const alone = (style: string, twice = false) => {
      const luck = seededRng(5);
      const others = Object.keys(STYLES).filter((x) => x !== style);
      let won = 0;
      for (let g = 0; g < 1500; g++) {
        const e = evening([style, twice ? style : pickOne(others, luck), pickOne(others, luck), pickOne(others, luck)], luck);
        const top = Math.max(...Object.values(e.scores));
        const first = e.ids.filter((id) => e.scores[id] === top);
        if (first.includes("p1")) won += 1 / first.length;
      }
      return won / 1500;
    };
    for (const style of ["given", "expert", "avoider"]) expect(alone(style), style).toBeLessThan(0.5);
    // Two people with the same bright idea only ever meet each other.
    expect(alone("given", true)).toBeLessThan(0.1);
  });

  it("is usually still open before the last set, and fills every chair about once a night", () => {
    expect(open / GAMES).toBeGreaterThan(0.5);
    expect(full / GAMES).toBeGreaterThan(0.5);
    expect(full / GAMES).toBeLessThan(3);
  });
});
