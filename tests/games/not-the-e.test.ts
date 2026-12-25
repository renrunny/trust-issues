import { describe, expect, it, vi } from "vitest";
import { pickOne, seededRng } from "@/game/rng";
import type { PlayerId, Table } from "@/hub/contract";
import { CLUES, EARLY_WALLS, LATE_WALLS_LIST, typable } from "@/games/not-the-e/content";
import { blocked } from "@/games/not-the-e/content/blocked";
import { ease } from "@/games/not-the-e/deck";
import { ALPHABET, BURN, burn, clash, culprits, inDanger, letters, lockedKey, ROUNDS, saved, tally, tied, trouble } from "@/games/not-the-e/engine";
import { answerLine, backLine, blameLine, culpritNames, gotLine, reliefLine, sentLine, verdict, writeHint, writeLine } from "@/games/not-the-e/lines";
import meta from "@/games/not-the-e/meta";
import rules, { slots, WORTH, type Move, type State, type View } from "@/games/not-the-e/rules";
import { answerTimes, backTimes, explains, fireTimes, FLIGHT, landings } from "@/games/not-the-e/show";
import { blocksOf, BUCKET, COUNTER, CROWD, doomedSpots, LINE_Y, railOf, rowOf, sheetAt, SHEET, sidesOf, skyline, slotX, watchersOf, writerSpot } from "@/games/not-the-e/stage";
import { NOISES, PLAIN_WORDS } from "@/games/not-the-e/words";
import { TestTable } from "../hub/harness";

// Dozens of whole games: a second on a quiet machine, much longer on a busy one.
vi.setConfig({ testTimeout: 60_000 });

const table = (people: number, seed = 1) => new TestTable(meta, rules, { people, seed });
const state = (t: TestTable) => t.table.state as State;
const see = (t: TestTable, me: PlayerId | null) => t.view(me).view as View;
const ids = (n: number) => Array.from({ length: n }, (_, i) => `p${i + 1}`);

/** Puts these things in these hands, so that a test can tell its story. */
function deal(t: TestTable, things: string[], wall = [...things, "LION", "DONUT", "GHOST", "PIRATE", "ROBOT", "WORM", "DRUM", "FROG"].slice(0, 8)): void {
  state(t).wall = wall;
  state(t).dealt = Object.fromEntries(things.map((x, i) => [`p${i + 1}`, wall.indexOf(x)]));
}
/** What a phone sends: every clue carries the next number. */
const clue = (t: TestTable, me: PlayerId, text: string, done = true): Move => ({ type: "clue", text, done, n: (see(t, me).mine?.n ?? 0) + 1 });
const send = (t: TestTable, clues: Record<PlayerId, string>, done = true) => Object.entries(clues).forEach(([id, text]) => t.move(id, clue(t, id, text, done)));
/** Lets the clock run until the phase changes. */
function until(t: TestTable, phase: State["phase"]): void {
  for (let i = 0; i < 200 && state(t).phase !== phase; i++) t.pass();
  expect(state(t).phase).toBe(phase);
}
const at = (t: TestTable, thing: string) => state(t).wall.indexOf(thing);
const reading = (t: TestTable) => state(t).wall[state(t).queue[state(t).turn]];

describe("a clue", () => {
  it.each([
    ["TEETH", "DENTIST"],
    ["FREEZE", "SNOWMAN"],
    ["OOO", "SNOWMAN"],
    ["BZZZZZ", "MOSQUITO"],
    ["VVVZZZ", "CHAINSAW"],
    ["OVO", "GLASSES"],
    ["OIIIII", "BOWLING"],
    ["MOOOO", "COW"],
    // Noises, even with half the word in them.
    ["GRRRRR", "TIGER"],
    ["ARRRR", "PIRATE"],
    ["YARRRR", "PIRATE"],
    ["QUACK", "DUCK"],
    ["QUACK", "RUBBER DUCK"],
    ["SQUEAK", "RUBBER DUCK"],
    ["ROAR", "DINOSAUR"],
    ["ROOOAR", "LION TAMER"],
    ["HOOOO", "GHOST"],
    ["BUMBUM", "DRUM"],
    ["TUMTUM", "DRUM"],
    ["WUPWUP", "HICCUP"],
    // They only sound like the word if they start like it.
    ["TIKTOK", "CLOCK"],
    ["KERNEL", "POPCORN"],
    ["FROZEN", "POPSICLE"],
    ["QUILL", "PORCUPINE"],
    // Honest words that happen to be built like a code.
    ["HOT", "SHOWER"],
    ["WET", "SHOWER"],
    ["TREE", "SQUIRREL"],
    ["COLD", "POPSICLE"],
    ["EYES", "GLASSES"],
    ["OVEN", "MICROWAVE"],
    ["RED", "LIFEGUARD"],
    ["ICE", "POPSICLE"],
    ["FLOOR", "ELEVATOR"],
    ["DRESS", "PRINCESS"],
    ["SINK", "QUICKSAND"],
    ["WATER", "DISHWASHER"],
  ])("may be %s for %s", (text, thing) => expect(trouble(text, thing, ALPHABET)).toBeNull());

  it.each([
    ["DENT", "DENTIST", "locked"],
    ["XXXD", "DENTIST", "locked"],
    ["ENTIST", "DENTIST", "close"],
    ["ENTS", "DENTIST", "close"],
    ["XNXTXT", "DENTIST", "close"],
    ["KOW", "COW", "close"],
    ["KAT", "CAT", "close"],
    ["KLOK", "CLOCK", "close"],
    ["KOFFI", "COFFEE", "close"],
    ["FONE", "PHONE", "close"],
    ["XARK", "SHARK", "close"],
    ["OCKX", "HOCKEY", "close"],
    // Honest words too, if they are a piece of it, or half of it.
    ["HORN", "UNICORN", "close"],
    ["RING", "BOXING", "close"],
    ["WASH", "DISHWASHER", "close"],
    ["HAIR", "SHARK", "close"],
    ["NOSE", "HORSE", "close"],
    // A few letters of the word and nothing else.
    ["ENENEN", "DENTIST", "close"],
    ["NAMWON", "SNOWMAN", "close"],
    ["NOOLLA", "BALLOON", "close"],
    ["ETNI", "DENTIST", "close"],
    ["IOO", "MOSQUITO", "close"],
    // The same with padding: skip the padlock and carry on, backwards, or any two.
    ["HAXXXX", "CHAINSAW", "close"],
    ["AMXXXX", "VAMPIRE", "close"],
    ["OSXXXX", "MOSQUITO", "close"],
    ["OSKKKK", "MOSQUITO", "close"],
    ["OCXQZJ", "ROCKET", "close"],
    ["TSIXXX", "DENTIST", "close"],
    ["NWOVVV", "CLOWN", "close"],
    ["SOVVVV", "MOSQUITO", "close"],
    ["OH", "GHOST", "short"],
    ["OOOOOOO", "GHOST", "long"],
  ])("can't be %s for %s", (text, thing, why) => expect(trouble(text, thing, ALPHABET)).toBe(why));

  it("can't use a burnt letter", () => expect(trouble("TEETH", "DENTIST", "BCDFGHT")).toBe("burnt"));

  it("shows which letters are too close", () => {
    const lit = (text: string, thing: string) =>
      clash(text, thing)
        .map((i) => thing[i])
        .join("");
    expect(lit("SMORES", "CAMPFIRE")).toBe("MRE");
    expect(lit("SIREN", "FIRE TRUCK")).toBe("IRE");
    expect(clash("STICK", "POPSICLE")).toEqual([3, 4, 5]);
    expect(lit("KOW", "COW")).toBe("OW");
    expect(lit("FONE", "PHONE")).toBe("ONE");
    expect(clash("OSXXXX", "MOSQUITO")).toEqual([1, 2]);
    // The space in the middle counts as a place, so that the phone can light up the name as it is written.
    expect(clash("DUXXXX", "RUBBER DUCK")).toEqual([7, 8]);
    expect(clash("TEETH", "DENTIST")).toEqual([]);
  });

  it("is turned away politely if nobody wants it on a television", () => {
    const no = "KKK SHIIIT XFUKX TIT NAZI KUNT FUCC KOCK PUSY PUSSSY NIGA SQUAW FAGOT PEDO HORNY DOUCHE JISM SEXTOY BTCH HITLR HTLR PERV KMS PISS DAMN ASSS AASS";
    const yes = "GRAPE SPICY TITAN XXXXXX SSSSSS POOP COCOON PRICK BOOBOO THORNY COOK SPEEDO RAPPER WRAPER SQUAWK JEWEL GLASS SHOES";
    for (const x of no.split(" ")) expect(blocked(x), x).toBe(true);
    for (const x of yes.split(" ")) expect(blocked(x), x).toBe(false);
    for (const x of [...PLAIN_WORDS, ...NOISES]) expect(blocked(x), x).toBe(false);
    const t = table(4);
    deal(t, ["SHARK", "TIGER", "BEE", "COW"]);
    expect(t.move("p1", clue(t, "p1", "KKK"), { quiet: true })).toMatchObject({ ok: false, message: "Not that one. Try another." });
  });

  it("may pass through a bad word on its way to a good one", () => {
    const t = table(4);
    deal(t, ["SHARK", "TIGER", "BEE", "COW"]);
    send(t, { p1: "BITE" }, false);
    // Drafts are saved while typing. Nobody is told off in the middle of a word, and the last good one still counts.
    expect(t.move("p1", clue(t, "p1", "DIX", false), { quiet: true }).ok).toBe(true);
    expect(see(t, "p1").mine).toMatchObject({ clue: "BITE", sent: false });
  });
});

describe("the fire", () => {
  const clues = ["TEETH", "TREE", "FREEZE", "SINGER"].map((text, i) => ({ by: `p${i + 1}`, text }));

  it("takes the five letters used most, the worst one last", () => {
    // E 8, T 3, R 3. Of the letters used once, I and N are the most common in English.
    expect(burn(clues, ALPHABET).map((a) => a.letter + a.uses)).toEqual(["N1", "I1", "R3", "T3", "E8"]);
    const noises = ["VVVZZZ", "MMMM"].map((text, i) => ({ by: `p${i + 1}`, text }));
    expect(burn(noises, ALPHABET).at(-1)).toMatchObject({ letter: "M", uses: 4 });
  });

  it("keeps the E for last, however often the others were used", () => {
    const greedy = ["QQQQQQ", "VVVVVV", "BEEP"].map((text, i) => ({ by: `p${i + 1}`, text }));
    expect(burn(greedy, ALPHABET).map((a) => a.letter + a.uses)).toEqual(["B1", "P1", "Q6", "V6", "E2"]);
    // Not if nobody touched it: then it isn't anybody's crime.
    expect(burn([{ by: "p1", text: "ZZZZZZ" }], "ABCEQZ").map((a) => a.letter + a.uses)).toEqual(["B0", "C0", "A0", "E0", "Z6"]);
  });

  it("knows who did it", () => {
    const worst = burn(clues, ALPHABET).at(-1)!;
    expect(worst.who.map((w) => w.by + w.n)).toEqual(["p3" + 3, "p1" + 2, "p2" + 2, "p4" + 1]);
    expect(culprits(worst)).toEqual(["p3"]);
    expect(culprits(burn([{ by: "p1", text: "OOO" }, { by: "p2", text: "BOOO" }], ALPHABET).at(-1)!)).toEqual(["p1", "p2"]);
    expect(culprits(burn([], ALPHABET).at(-1)!)).toEqual([]);
  });

  it("helps itself when people used too few letters", () => {
    expect(burn([], ALPHABET).map((a) => a.letter)).toEqual(["I", "O", "A", "T", "E"]);
  });

  it("gives one letter back: most votes, then whichever burned first", () => {
    expect(saved({ p1: "O", p2: "O", p3: "E" }, "IRTEOZ")).toBe("O");
    expect(saved({ p1: "O", p2: "E" }, "IRTEOZ")).toBe("E");
    expect(saved({}, "IRTEOZ")).toBe("I");
    expect(tied({ p1: "O", p2: "O", p3: "E" }, "O")).toBe(false);
    expect(tied({ p1: "O", p2: "E" }, "E")).toBe(true);
    expect(tied({}, "I")).toBe(false);
  });

  it("goes straight to the drum, names the culprit and is over in twelve seconds", () => {
    const f = fireTimes(BURN);
    expect(f.flames).toHaveLength(5);
    expect(f.end).toBeLessThan(12);
    expect(f.end - f.verdict).toBeGreaterThanOrEqual(3);
    const order = [f.peek, f.drum, ...f.flames.slice(0, 4), f.dark, f.flames[4], f.blame, f.verdict, f.end];
    expect(order).toEqual([...order].sort((a, b) => a - b));
    // The fourth has burned out before it gets dark, and the last one has time to look about.
    expect(f.dark - f.flames[3]).toBeGreaterThan(0.8);
    expect(f.flames[4] - f.dark).toBeGreaterThan(2);
    // Half a second of faces between the flame and the first finger, and the fingers come before the words.
    expect(f.blame - f.flames[4]).toBeGreaterThan(1.3);
    expect(f.verdict - f.blame).toBeGreaterThan(0.3);
    // If nobody did it there is nobody to point at.
    expect(fireTimes(BURN, false).verdict).toBe(fireTimes(BURN, false).blame);
    // Time to shout.
    expect(f.flames[4] - f.drum).toBeGreaterThan(4);
    expect(fireTimes(BURN, false).end).toBeLessThan(f.end);
  });

  it("is counted during the round, letter by letter, and the letters in danger are marked", () => {
    const t = table(4);
    deal(t, ["SHARK", "TIGER", "BEE", "COW"]);
    send(t, { p1: "BITE", p2: "GROWL", p3: "HONEY", p4: "MOOOO" });
    until(t, "answer");
    const v = see(t, null);
    // All a screen needs: the clues already solved, and the one on show.
    const so = [...v.solved.flatMap((x) => x.clues), ...v.reading!.clues];
    expect(so).toHaveLength(1);
    expect(inDanger(so, v.alive).every((c) => so[0].text.includes(c))).toBe(true);
    until(t, "burn");
    const end = see(t, null);
    const all = end.solved.flatMap((x) => x.clues);
    expect(all).toEqual(end.fire!.clues);
    for (const a of end.fire!.ash) expect(a.uses).toBe(tally(all).find((x) => x.letter === a.letter)?.uses ?? 0);
    for (const n of [3, 6, 12]) {
      const l = landings(n);
      expect(l).toHaveLength(n);
      expect(l.at(-1)).toBeLessThanOrEqual(0.9001);
      // No letter flies before it is time to count, and there is a second to look at the result.
      expect(l[0]).toBeGreaterThan(0);
      expect(l.at(-1)!).toBeGreaterThan(FLIGHT);
      for (const r of [1, ROUNDS - 1]) expect(answerTimes(r, 1).count + l.at(-1)! + 1).toBeLessThan(answerTimes(r, 1).end);
    }
  });
});

describe("the lines", () => {
  const seats = ["Dad", "Mom", "Ana", "Bo", "Cy", "Dee"].map((name, i) => ({ id: `p${i + 1}`, name, avatar: i, bot: false, connected: true, gone: false }));

  it("only show letters that are still there", () => {
    expect(writeLine(3, ROUNDS, "BCDFGHZ")).toBe("Words are over. Make a noise. BZZZ counts.");
    expect(writeLine(3, ROUNDS, "CDFGKRW")).toBe("Words are over. Make a noise. GRRR counts.");
    expect(writeLine(4, ROUNDS, "BCVW")).toBe("No noise for it? Draw it. VVVV is teeth.");
    expect(writeLine(4, ROUNDS, "BCHQ")).toBe("No noise for it? Draw it. QQQQ is tadpoles.");
    expect(writeLine(4, ROUNDS, "BCH")).toBe("No noise for it? Draw it.");
    expect(writeLine(ROUNDS, ROUNDS, "BCHQXYZ")).toBe("Seven letters. Everything counts triple.");
    expect([1, 2, 3, 4, 5].map((r) => writeHint(r, "T") !== null)).toEqual([true, false, true, true, true]);
    expect(writeHint(1, lockedKey("TORNADO"))).toBe("T is locked. Your thing starts with it.");
  });

  it("tell the writer first", () => {
    expect(sentLine("BOO")).toBe("Don't say it out loud.");
    expect(sentLine("TOWER")).toBe("You used the\u00a0E. Say nothing.");
    expect(sentLine("FREEZE")).toBe("You used three\u00a0E's. Say nothing.");
  });

  it("are true with nobody, one, some and everybody", () => {
    expect([answerLine("SHARK", 0, 3), answerLine("SHARK", 1, 3), answerLine("SHARK", 3, 3), answerLine("SHARK", 1, 1), answerLine("SHARK", 0, 1), answerLine("SHARK", 0, 0)]).toEqual([
      "Nobody. SHARK, of course.",
      "It was SHARK.",
      "Everybody got it.",
      "Yes. SHARK.",
      "No. SHARK, of course.",
      "It was SHARK.",
    ]);
    expect([gotLine("SHARK", 0, 3), gotLine("SHARK", 1, 3), gotLine("SHARK", 3, 3), gotLine("SHARK", 1, 1), gotLine("SHARK", 0, 1), gotLine("SHARK", 0, 0)]).toEqual([
      "Nobody got it.",
      "1 of 3 got it.",
      "3 of 3 got it.",
      "They got it.",
      "They didn't get it.",
      "It was SHARK.",
    ]);
    const who = (n: number, of = 6) => culpritNames(seats.slice(0, n).map((x) => x.id), seats.slice(0, of));
    expect([who(0), who(1), who(2), who(3), who(4), who(5), who(6)]).toEqual([null, "Dad", "Dad and Mom", "Dad, Mom and Ana", "Four of you", "Five of you", "You all"]);
    expect([who(2, 2), who(3, 3)]).toEqual(["Dad and Mom", "You all"]);
    // Whoever has left doesn't count towards everybody.
    expect(culpritNames(["p1", "p2", "p3"], seats.slice(0, 4).map((x) => ({ ...x, gone: x.id === "p4" })))).toBe("You all");
    const e = { letter: "E", uses: 3, who: [] };
    expect(blameLine(e, ["p1"], seats)).toBe("Dad killed the E.");
    expect(blameLine(e, [], seats)).toBe("Nobody wrote a thing. The fire helped itself.");
    // Nothing burns after the last fire.
    expect([1, ROUNDS - 1].map((r) => reliefLine("AEX", r))).toEqual(["The E made it. For now.", "The E made it."]);
    expect(reliefLine("AX", 1)).toBeNull();
    expect(backLine({ letter: "E", votes: { p1: "E" } }, { E: ["p1"] }, seats)).toBe("The E is back. Dad has been forgiven.");
    expect(backLine({ letter: "E", votes: { p1: "E", p2: "E", p3: "O" } }, { E: ["p1", "p2"] }, seats)).toBe("The E is back.");
    expect(backLine({ letter: "O", votes: {} }, { O: ["p1"] }, seats)).toBe("The O is back.");
    expect(backLine({ letter: "T", votes: { p1: "E", p2: "T" } }, {}, seats)).toBe("It's a tie. The T burned first, so it's back.");
    expect(verdict("AEX", {}, seats)).toBe("The E made it.");
    expect(verdict("AEX", { E: ["p1"] }, seats)).toBe("The E came back. Dad did it anyway.");
    expect(verdict("AX", { E: ["p1", "p2"] }, seats)).toBe("Dad and Mom killed the E.");
    expect(verdict("AX", { E: [] }, seats)).toBe("The E burned by itself.");
  });
});

describe("a round", () => {
  it("pays the guesser and the writer for every right guess", () => {
    const t = table(4);
    deal(t, ["SHARK", "TIGER", "BEE", "COW"]);
    send(t, { p1: "VVVVVV", p2: "GRRRRR", p3: "ZZZZZZ", p4: "MOOOO" });
    until(t, "guess");
    const thing = reading(t);
    const writer = `p${["SHARK", "TIGER", "BEE", "COW"].indexOf(thing) + 1}`;
    const [a, b, c] = ids(4).filter((x) => x !== writer);
    expect(see(t, writer).my).toMatchObject({ writer: true });
    expect(t.move(writer, { type: "guess", at: 0 }, { quiet: true }).ok).toBe(false);
    t.move(a, { type: "guess", at: at(t, thing) });
    t.move(b, { type: "guess", at: at(t, thing) });
    t.move(c, { type: "guess", at: at(t, "LION") });
    until(t, "answer");
    expect(see(t, null).answer).toMatchObject({ at: at(t, thing), points: { [a]: 1, [b]: 1, [writer]: 2 } });
    // Points show up when the TV has shown them.
    expect(state(t).scores[writer]).toBe(0);
    t.pass();
    expect(state(t).scores).toMatchObject({ [a]: 1, [b]: 1, [c]: 0, [writer]: 2 });
  });

  it("counts only the letters that were handed in", () => {
    const t = table(4);
    deal(t, ["SHARK", "TIGER", "BEE", "COW"]);
    // Changing your mind costs nobody a letter.
    send(t, { p1: "BITE", p2: "OOOHHH" }, false);
    send(t, { p1: "JJJWWW", p2: "GRRRRR", p3: "ZZZZZZ", p4: "MOOOO" });
    until(t, "burn");
    expect(state(t).fire!.map((f) => f.letter + f.uses)).toEqual(["J3", "W3", "O4", "R5", "Z6"]);
    expect(state(t).burnt).toBe("JWORZ");
    expect(see(t, null).blame).toEqual({ J: ["p1"], W: ["p1"], O: ["p4"], R: ["p2"], Z: ["p3"] });
    expect(state(t).alive).toBe("ABCDEFGHIKLMNPQSTUVXY");
    t.pass();
    expect(state(t)).toMatchObject({ phase: "write", round: 2, clues: {} });
  });

  it("takes the last good draft at the bell, and a tap that was on its way", () => {
    const t = table(4);
    deal(t, ["SHARK", "TIGER", "BEE", "COW"]);
    const step = t.step;
    send(t, { p1: "WWWWWW" }, false);
    expect(t.move("p1", clue(t, "p1", "WW", false), { quiet: true })).toMatchObject({ ok: false, message: "At least 3 letters." });
    expect(see(t, "p1").mine).toMatchObject({ thing: "SHARK", clue: "WWWWWW", sent: false });
    t.pass();
    expect(state(t)).toMatchObject({ phase: "write", locked: "bell" });
    expect(rules.waiting(state(t))).toEqual([]);
    t.move("p2", clue(t, "p2", "GRRRRR", false), { step });
    t.pass();
    expect(state(t).phase).toBe("guess");
    expect(state(t).queue).toHaveLength(2);
    expect(t.move("p3", clue(t, "p3", "ZZZZZZ"), { quiet: true, step }).ok).toBe(false);
  });

  it("still counts what is on its way when Skip is pressed twice", () => {
    for (const at of [0, 350]) {
      const t = table(4);
      deal(t, ["SHARK", "TIGER", "BEE", "COW"]);
      const step = t.step;
      send(t, { p1: "TEETH", p2: "CLAWS", p3: "HONEY" });
      t.now += 5000;
      t.skip();
      const bell = t.now;
      t.now += at;
      t.skip();
      t.now = bell + 450;
      expect(t.move("p4", clue(t, "p4", "MILK", false), { step }).ok).toBe(true);
      t.pass();
      expect(t.now - bell).toBe(1000);
      expect(state(t).queue).toHaveLength(4);
    }
    // Whoever goes on pressing gets what they want.
    const t = table(4);
    for (let i = 0; i < 3; i++) t.skip();
    expect(state(t).phase).toBe("burn");
  });

  it("isn't fooled by a slow draft that arrives after Send", () => {
    const t = table(4);
    deal(t, ["SHARK", "TIGER", "BEE", "COW"]);
    t.move("p1", { type: "clue", text: "VVVVVV", done: true, n: 2 });
    expect(t.move("p1", { type: "clue", text: "VVV", done: false, n: 1 }, { quiet: true }).ok).toBe(true);
    expect(see(t, "p1").mine).toMatchObject({ clue: "VVVVVV", sent: true, n: 2 });
    // Changing your mind afterwards is something else.
    send(t, { p1: "BITE" }, false);
    expect(see(t, "p1").mine).toMatchObject({ clue: "BITE", sent: false, n: 3 });
  });

  it("leaves the last one to tap time to fix a slip", () => {
    const t = table(4);
    deal(t, ["SHARK", "TIGER", "BEE", "COW"]);
    send(t, { p1: "VVVVVV", p2: "GRRRRR", p3: "ZZZZZZ", p4: "MOOOO" });
    expect(see(t, null).locked).toBe("bell");
    until(t, "guess");
    const by = rules.waiting(state(t));
    const [right, wrong] = [at(t, reading(t)), at(t, "LION")];
    for (const id of by) t.move(id, { type: "guess", at: wrong });
    expect(see(t, null).locked).toBe("settle");
    expect(rules.waiting(state(t))).toEqual([]);
    const from = t.now;
    t.move(by[2], { type: "guess", at: right });
    until(t, "answer");
    expect(t.now - from).toBeGreaterThanOrEqual(1400);
    expect(see(t, null).answer!.right).toEqual([by[2]]);
  });

  it("goes straight to the fire if nobody wrote anything, and nobody scores", () => {
    const t = table(4);
    t.pass();
    t.pass();
    expect(state(t).phase).toBe("burn");
    expect(state(t).burnt).toBe("IOATE");
    for (const id of ids(4)) t.asleep.add(id);
    while (!t.over) t.pass();
    expect(Object.values(state(t).scores)).toEqual([0, 0, 0, 0]);
  });

  it("pays nothing for silence, not even with a talkative twin", () => {
    const t = table(6);
    const [a, b] = Object.keys(state(t).dealt);
    expect(state(t).dealt[a]).toBe(state(t).dealt[b]);
    expect(see(t, a).mine!.twin).toBe(true);
    const wall = [...state(t).wall];
    const thing = wall[state(t).dealt[a]];
    send(t, { [a]: typable(thing)[0] });
    until(t, "guess");
    expect(see(t, null).reading).toMatchObject({ n: 1, of: 1, by: [a, b] });
    for (const id of ids(6)) if (id !== a && id !== b) t.move(id, { type: "guess", at: at(t, thing) });
    until(t, "burn");
    expect(state(t).scores[a]).toBe(4);
    expect(state(t).scores[b]).toBe(0);
  });

  it("carries on when a writer leaves in the middle", () => {
    const t = table(4);
    deal(t, ["SHARK", "TIGER", "BEE", "COW"]);
    send(t, { p1: "VVVVVV", p2: "GRRRRR", p3: "ZZZZZZ" });
    t.leave("p4");
    // Everybody who is left has sent something, so nobody waits for the bell.
    expect(state(t).locked).toBe("bell");
    until(t, "guess");
    t.leave("p1");
    expect(rules.waiting(state(t))).not.toContain("p1");
    t.play();
    expect(t.over).toBe(true);
  });

  it("still pays for a right guess by somebody who then leaves, and doesn't recount while the answer is up", () => {
    const t = table(5);
    deal(t, ["SHARK", "TIGER", "BEE", "COW", "LION"]);
    send(t, { p1: "VVVVVV", p2: "GRRRRR", p3: "ZZZZZZ", p4: "MOOOO", p5: "ROAR" });
    until(t, "guess");
    const thing = reading(t);
    const writer = `p${["SHARK", "TIGER", "BEE", "COW", "LION"].indexOf(thing) + 1}`;
    const [a, b, c, d] = ids(5).filter((x) => x !== writer);
    t.move(a, { type: "guess", at: at(t, thing) });
    t.move(b, { type: "guess", at: at(t, thing) });
    t.leave(b);
    // Gone without a word: nobody waits for them, and they aren't counted.
    t.leave(d);
    t.move(c, { type: "guess", at: at(t, "GHOST") });
    until(t, "answer");
    expect(state(t).answer).toMatchObject({ points: { [writer]: 2 } });
    expect(state(t).answer!.right.sort()).toEqual([a, b].sort());
    t.leave(c);
    // Nor is somebody who only walks in on the answer.
    t.arrive("p9");
    expect(see(t, "p9").answer!.asked.sort()).toEqual([a, b, c].sort());
  });

  it("gives somebody who comes late a thing in the next round", () => {
    const t = table(3);
    t.arrive("p9");
    expect(see(t, "p9").mine).toBeNull();
    expect(t.move("p9", clue(t, "p9", "OOO"), { quiet: true })).toMatchObject({ message: "You get a thing next round." });
    t.answer();
    until(t, "guess");
    expect(rules.waiting(state(t))).toContain("p9");
    until(t, "burn");
    t.pass();
    expect(see(t, "p9").mine).toMatchObject({ clue: null, sent: false });
  });

  it("doesn't promise a next round after the last one", () => {
    const t = table(3);
    for (let i = 0; i < 400 && t.step !== `write:${ROUNDS}`; i++) if (t.answer() === 0) t.pass();
    t.arrive("p9");
    expect(see(t, "p9").mine).toBeNull();
    expect(t.move("p9", clue(t, "p9", "OOO"), { quiet: true })).toMatchObject({ message: "The last things are out. You can still guess." });
    t.play();
    expect(t.over).toBe(true);
  });

  it("lets people growl in peace: no ticking over the noises", () => {
    const t = table(4);
    const quiet: Record<number, boolean> = {};
    while (!t.over) {
      if (state(t).phase === "guess" && !state(t).locked) quiet[state(t).round] = !!t.table.clock!.quiet;
      if (t.answer() === 0) t.pass();
    }
    expect(quiet).toEqual({ 1: false, 2: false, 3: true, 4: true, 5: true });
  });

  it("never has more than five clues to guess", () => {
    expect([2, 3, 4, 5, 6, 7, 8, 9, 10].map(slots)).toEqual([2, 3, 4, 5, 3, 4, 4, 5, 5]);
    for (const n of [2, 5, 7, 10]) expect(new Set(Object.values(state(table(n)).dealt)).size).toBe(slots(n));
  });
});

describe("the vote", () => {
  /** Everybody taps within six seconds. */
  const vote = (letters: string) => {
    const t = table(letters.length);
    until(t, "vote");
    const from = t.now;
    [...letters].forEach((letter, i) => {
      t.now = from + 3000 + i * 1000;
      t.move(`p${i + 1}`, { type: "save", letter });
    });
    return { t, last: t.now };
  };

  it("leaves time to talk somebody round once everybody has tapped", () => {
    const { t, last } = vote("EETT");
    expect(state(t)).toMatchObject({ phase: "vote", locked: "settle" });
    // Changing sides, or tapping the same letter again, doesn't start it all over.
    t.now = last + 3000;
    t.move("p1", { type: "save", letter: "O" });
    t.move("p1", { type: "save", letter: "O" });
    t.pass();
    expect(t.now - last).toBe(5000);
    expect(state(t)).toMatchObject({ phase: "vote", locked: "bell" });
    // Somebody has changed sides just then, and it still counts.
    t.now += 400;
    t.move("p2", { type: "save", letter: "O" });
    t.move("p3", { type: "save", letter: "O" });
    t.pass();
    expect(state(t)).toMatchObject({ phase: "back", back: "O" });
    expect(t.now - last).toBe(6000);
  });

  it("doesn't wait for somebody who has gone home to change their mind", () => {
    const { t, last } = vote("EEET");
    t.now = last + 1000;
    t.leave("p4");
    t.pass();
    expect(state(t)).toMatchObject({ phase: "back", back: "E" });
    expect(t.now - last).toBe(2500);
  });

  it("is over as soon as everybody wants the same letter", () => {
    const { t, last } = vote("EEET");
    t.now = last + 2000;
    t.move("p4", { type: "save", letter: "E" });
    t.pass();
    expect(state(t)).toMatchObject({ phase: "back", back: "E" });
    expect(t.now - last).toBe(3500);
    const same = vote("EEEE");
    same.t.pass();
    expect(same.t.now - same.last).toBe(1500);
  });

  it("ends with the argument, however little of it is left when they agree", () => {
    const { t, last } = vote("EEET");
    t.now = last + 4500;
    t.move("p4", { type: "save", letter: "E" });
    until(t, "back");
    expect(t.now - last).toBe(6000);
  });
});

describe("a whole game", () => {
  it("goes 26, 21, 16, 11, 6 and one back", () => {
    const t = table(4, 7);
    const left: number[] = [];
    while (!t.over) {
      const s = state(t);
      if (s.phase === "write" && !left[s.round - 1]) left.push(s.alive.length);
      if (s.phase === "vote") {
        expect(s.alive).toHaveLength(6);
        expect(s.wall).toHaveLength(8);
        // Nothing has been dealt yet, so everybody may shout.
        expect(see(t, "p1").mine).toBeUndefined();
      }
      if (t.answer() === 0) t.pass();
    }
    expect(left).toEqual([26, 21, 16, 11, 7]);
    expect(see(t, null).best!.gem).not.toBeNull();
  });

  it("shows nobody a thing that isn't theirs", () => {
    const t = table(4, 3);
    const s = state(t);
    for (const id of ids(4)) {
      const { mine, ...rest } = see(t, id);
      expect(mine!.thing).toBe(s.wall[s.dealt[id]]);
      expect(rest).toEqual(see(t, null));
    }
    expect(JSON.stringify(see(t, null))).not.toContain("dealt");
  });

  it("is a game against the fire for two", () => {
    const t = table(2, 4).play();
    expect(t.table.results!.places.map((p) => p.place)).toEqual([1, 1]);
    expect(t.table.results!.headline).toMatch(/^Ana and Bo got \d+ out of 10$/);
  });
});

describe("the walls", () => {
  const walls = [...EARLY_WALLS, ...LATE_WALLS_LIST];

  it("are many, and eight things each", () => {
    expect(EARLY_WALLS.length).toBeGreaterThanOrEqual(27);
    expect(LATE_WALLS_LIST.length).toBeGreaterThanOrEqual(30);
    expect(new Set(walls.map((w) => w.id)).size).toBe(walls.length);
    for (const w of walls) {
      expect(new Set(w.things).size, w.id).toBe(8);
      for (const thing of w.things) {
        expect(thing, w.id).toMatch(/^[A-Z][A-Z -]{1,11}$/);
        expect(letters(thing).length, thing).toBeLessThanOrEqual(11);
      }
    }
    const early = EARLY_WALLS.flatMap((w) => w.things);
    expect(new Set(early).size, "a thing stands on two early walls").toBe(early.length);
  });

  it("have clues of our own that would all be accepted", () => {
    for (const [thing, clues] of Object.entries(CLUES)) {
      expect(clues.length, thing).toBeGreaterThanOrEqual(4);
      for (const c of clues) {
        expect(trouble(c, thing, ALPHABET), `${c} for ${thing}`).toBeNull();
        expect(blocked(c), c).toBe(false);
      }
    }
  });

  it("are built so that the obvious clue fits two things", () => {
    for (const w of EARLY_WALLS) {
      const shared = w.things.filter((x) => w.things.some((y) => y !== x && CLUES[y].includes(CLUES[x][0])));
      expect(shared.length, w.id).toBeGreaterThanOrEqual(4);
    }
    for (const w of LATE_WALLS_LIST) {
      const all = w.things.flatMap((x) => typable(x));
      expect(all.length - new Set(all).size, w.id).toBeGreaterThanOrEqual(8);
    }
  });

  it("can be written with any six letters that survive", () => {
    const mask = (s: string) => [...s].reduce((m, c) => m | (1 << ALPHABET.indexOf(c)), 0);
    const known = LATE_WALLS_LIST.map((w) => w.things.map((x) => [...new Set(typable(x).map(mask))]));
    const works = (left: number) =>
      known.some((wall) => {
        let n = 0;
        for (let i = 0; i < 8 && n < 5 && n + 8 - i >= 5; i++) if (wall[i].some((m) => (m & ~left) === 0)) n++;
        return n >= 5;
      });
    let sets = 0;
    const stuck: string[] = [];
    const pick = (from: number, more: number, left: number) => {
      if (!more) {
        sets++;
        if (!works(left)) stuck.push([...ALPHABET].filter((_, i) => (left >> i) & 1).join(""));
        return;
      }
      for (let i = from; i <= 26 - more; i++) pick(i + 1, more - 1, left | (1 << i));
    };
    pick(0, 6, 0);
    expect(sets).toBe(230_230);
    expect(stuck).toEqual([]);
  });
});

/* ------------------------------------------------------------------ */
/* Is it a good game?                                                  */
/* ------------------------------------------------------------------ */

type Style = "plays" | "mashes" | "lurks";
interface Round {
  thing: string;
  text: string;
  easy: number;
}

/** One game without the hub around it, for speed. */
function simulate(styles: Style[], seed: number): { state: State; before: Record<PlayerId, number>; rounds: Round[][] } {
  const rng = seededRng(seed);
  const seats = styles.map((_, i) => ({ id: `p${i + 1}`, name: `P${i + 1}`, avatar: i, bot: false, connected: true, gone: false }));
  const t = { now: 0, rng, seats, options: {}, gameNo: 1, seen: {}, markSeen: () => {}, timer: () => {}, clock: null } as Table;
  let s = rules.start(t);
  let before = s.scores;
  const rounds: Round[][] = [];
  for (let i = 0; i < 500 && s.phase !== "over"; i++) {
    const step = rules.step(s);
    if (step === `write:${ROUNDS}`) before = { ...s.scores };
    for (const id of rules.waiting(s)) {
      if (s.locked || rules.step(s) !== step) break;
      const style = styles[Number(id.slice(1)) - 1];
      const view = rules.view(s, id, t);
      let move: Move | null = rules.bot(view, id, rng, t);
      if (move?.type === "clue" && style === "lurks") move = null;
      if (move?.type === "clue" && style === "mashes") move = { ...move, text: Array.from({ length: 5 }, () => pickOne([...view.alive], rng)).join("") };
      if (move?.type === "guess" && style === "mashes") move = { type: "guess", at: Math.floor(rng() * 8) };
      if (!move) continue;
      const next = rules.move(s, id, move, t);
      if (!("refused" in next)) s = next;
    }
    if (s.phase === "write" && s.locked) {
      rounds[s.round - 1] = Object.keys(s.clues).map((id) => ({ thing: s.wall[s.dealt[id]], text: s.clues[id], easy: ease(s.wall[s.dealt[id]], s.wall, s.alive) }));
    }
    s = rules.timeout(s, t);
  }
  return { state: s, before, rounds };
}

describe("sixty games by computer players", () => {
  const four: Style[] = ["plays", "plays", "plays", "plays"];
  const games = Array.from({ length: 60 }, (_, i) => simulate(four, i + 1));

  it("turn from words into noises and shapes", () => {
    const plain = (r: number) => games.flatMap((g) => g.rounds[r]).map((c) => new Set(c.text).size === 1);
    const share = (r: number) => plain(r).filter(Boolean).length / plain(r).length;
    expect(share(0)).toBeLessThan(0.15);
    expect(share(2)).toBeGreaterThan(share(0) + 0.2);
    expect(share(ROUNDS - 1)).toBeGreaterThan(0.5);
  });

  it("never hand out a late thing that can't be written", () => {
    for (const g of games) for (const round of g.rounds.slice(2)) for (const c of round) expect(c.easy, c.thing).toBeGreaterThan(0);
  });

  it("are still open before the last round", () => {
    let last = 0;
    let first = 0;
    for (const { state: s, before } of games) {
      const top = Math.max(...Object.values(s.scores));
      const winners = Object.keys(s.scores).filter((id) => s.scores[id] === top);
      if (winners.some((id) => before[id] === Math.min(...Object.values(before)))) last++;
      if (winners.some((id) => before[id] === Math.max(...Object.values(before)))) first++;
    }
    expect(last).toBeGreaterThanOrEqual(3);
    expect(first).toBeLessThan(48);
  });

  it("aren't won by mashing keys or by keeping quiet", () => {
    for (const style of ["mashes", "lurks"] as const) {
      const wins = Array.from({ length: 25 }, (_, i) => simulate([style, "plays", "plays", "plays"], i + 1)).filter(({ state: s }) => s.scores.p1 === Math.max(...Object.values(s.scores))).length;
      expect(wins, style).toBeLessThanOrEqual(1);
    }
  });

  it("nearly always name whoever killed the E", () => {
    const named = games.filter(({ state: s }) => (s.blame.E ?? []).length > 0);
    expect(named.length).toBeGreaterThan(50);
  });

  it("never use the locked key", () => {
    for (const g of games) for (const c of g.rounds.flat()) expect(c.text).not.toContain(lockedKey(c.thing));
  });
});

it("keeps the numbers the screens are drawn to", () => {
  expect(WORTH).toHaveLength(ROUNDS);
  // The rounds of noises get the most time to be laughed at.
  expect(answerTimes(ROUNDS, 2).end).toBeGreaterThan(answerTimes(1, 2).end);
  for (const r of [1, ROUNDS]) {
    // First it happens, then it is said, then it pays, then it is counted.
    const { faces, turn, told, points, count, end } = answerTimes(r, 2);
    const beats = [faces, turn, told, points, count, end];
    expect(beats).toEqual([...beats].sort((a, b) => a - b));
  }
  // What the counting is about is said once.
  expect([1, 2, 3].flatMap((r) => [1, 2, 3].filter((n) => explains(r, n)).map((n) => `${r}:${n}`))).toEqual(["1:1"]);
  expect(answerTimes(1, 1).end - answerTimes(1, 2).end).toBe(1);
  expect(backTimes(false).end).toBeLessThan(backTimes().end);
});

describe("the stage", () => {
  const clues = (...texts: string[]) => texts.map((text, i) => ({ by: `p${i + 1}`, text }));

  it("has room for every clue, and for two at once", () => {
    const cases = [["ZZZ"], ["MMMMMM"], ["ZZZ", "ZZZ"], ["MMMMMM", "WWWWWW"], ["ZZZ", "WWWWWW"]];
    for (const [texts, solo] of cases.flatMap((x) => [[x, "left"] as const, [x, "right"] as const])) {
      const blocks = blocksOf(clues(...texts), solo);
      const sides = texts.length > 1 ? sidesOf(clues(...texts), []) : [solo];
      const edges = blocks.map((b) => [b.x - b.size / 2, b.x + b.size / 2]);
      for (let i = 1; i < blocks.length; i++) {
        // Two clues side by side must not read as one word.
        expect(edges[i][0] - edges[i - 1][1], texts.join()).toBeGreaterThan(blocks[i].clue === blocks[i - 1].clue ? 0 : 50);
      }
      texts.forEach((_, i) => {
        const rail = railOf(blocks, i, sides[i]);
        const mine = edges.filter((__, k) => blocks[k].clue === i);
        expect(rail.from).toBeLessThan(mine[0][0]);
        expect(rail.to).toBeGreaterThan(mine[mine.length - 1][1]);
        // The hand is at the writer's end of it.
        const writer = writerSpot(sides[i], texts.length < 2);
        expect(Math.sign(writer.x - rail.hand)).toBe(sides[i] === "right" ? 1 : -1);
      });
    }
  });

  it("keeps the tallest tile out of the clue and off the ceiling", () => {
    for (const uses of [1, 6, 24, 60]) {
      const all = Array.from({ length: Math.ceil(uses / 6) }, () => ({ by: "p1", text: "E".repeat(Math.min(6, uses)) }));
      const reading = skyline(all, "reading");
      const count = skyline(all, "count");
      const fire = skyline(all, "fire");
      expect(count.per).toBeGreaterThanOrEqual(reading.per);
      // Tile, number and all.
      expect(COUNTER + 55 - count.uses.E * count.per - 41 - 46).toBeGreaterThan(LINE_Y + 53);
      expect(reading.uses.E * reading.per).toBeLessThanOrEqual(40);
      expect(fire.uses.E * fire.per).toBeLessThanOrEqual(230);
    }
    expect(skyline([], "fire")).toMatchObject({ uses: {}, leader: null });
    // One use is no lead.
    expect(skyline(clues("BIG"), "count").leader).toBeNull();
    expect(skyline(clues("TREE", "TOAST"), "count").leader).toBe("T");
  });

  it("doesn't let doomed neighbors cover each other", () => {
    const sky = skyline(clues("CODED", "OCEAN", "NOON"), "fire");
    const spots = doomedSpots(sky, ["O", "C", "D", "N", "Z"]);
    expect(spots.C.lean).toBe(-8);
    expect(spots.D.lean).toBe(8);
    expect(spots.Z).toEqual({ rise: 46, lean: 0 });
    // The A keeps clear of the edge of the screen, whether or not it has neighbors.
    expect(doomedSpots(skyline([], "fire"), ["B", "A"])).toMatchObject({ A: { lean: 22 }, B: { lean: 38 } });
    expect(doomedSpots(sky, ["A", "O"]).A.lean).toBe(22);
    // Five in a row stay near their slots.
    const row = Object.values(doomedSpots(skyline([], "fire"), [..."VWXYZ"]));
    expect(row.map((s) => s.lean)).toEqual([-20, -10, 0, 10, 20]);
  });

  it("puts the writer where fewer letters rise", () => {
    expect(sidesOf(clues("TREE"), clues("TREE", "BEE"))).toEqual(["right"]);
    expect(sidesOf(clues("XYZ"), clues("XYZ", "ZZZ", "BBB"))).toEqual(["left"]);
    // Nothing rises in the last round, so nobody has to move.
    expect(sidesOf(clues("XYZ"), [])).toEqual(["right"]);
    expect(sidesOf(clues("XYZ", "EEE"), clues("XYZ", "EEE"))).toEqual(["left", "right"]);
  });

  it("puts everybody between the walls and in front of nobody", () => {
    for (let n = 2; n <= 10; n++) {
      const row = rowOf(n);
      expect(row).toHaveLength(n);
      for (const [i, s] of row.entries()) {
        expect(s.x - s.size / 2).toBeGreaterThan(-32);
        expect(s.x).toBeLessThan(BUCKET.x - 60);
        expect(s.y).toBeGreaterThan(COUNTER - 30);
        if (i) expect(s.x).toBeGreaterThan(row[i - 1].x);
      }
    }
    for (let n = 2; n < CROWD; n++) {
      const row = watchersOf(n);
      // Nobody watches the fire with the peg of the E between their eyes, or from inside the bucket.
      for (const s of row) expect(Math.abs(s.x - slotX("E"))).toBeGreaterThan(40);
      expect(row[n - 1].x + row[n - 1].size * 0.4).toBeLessThan(BUCKET.x - 46);
    }
    expect(sheetAt(7).x + SHEET.w / 2).toBeLessThan(1248);
    expect(slotX("Z")).toBeLessThan(BUCKET.x - 46);
  });
});
