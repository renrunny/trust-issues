import { describe, expect, it } from "vitest";
import { headline, placesBy, standings, type Standing } from "@/components/host/headline";
import type { Deltas } from "@/game/types";

/** Name, score before, what the round did. The score afterwards never goes below zero, as in the engine. */
type Row = [name: string, before: number, gained: number, extra?: Partial<Pick<Standing, "doomed" | "champion">>];

function board(...rows: Row[]): Standing[] {
  const deltas: Deltas = Object.fromEntries(rows.map(([name, , gained]) => [name, { total: gained, parts: [] }]));
  return standings(
    rows.map(([name, before, gained, extra]) => ({ id: name, name, score: Math.max(0, before + gained), doomed: false, champion: false, ...extra })),
    deltas,
  );
}

/** Every wording for a board. */
const all = (rows: Standing[], kids = false) => [...new Set(Array.from({ length: 12 }, (_, seed) => headline(rows, { seed, kids })))];

/** Every wording has to match. */
function expectAll(rows: Standing[], pattern: RegExp, kids = false) {
  for (const line of all(rows, kids)) expect(line).toMatch(pattern);
}

describe("standings", () => {
  it("works back to the score before the round", () => {
    const [ana, bo] = board(["Ana", 400, 250], ["Bo", 900, -200]);
    expect(ana).toMatchObject({ before: 400, score: 650, known: true });
    expect(bo).toMatchObject({ before: 900, score: 700, known: true });
  });

  it("owns up when a score was cut off at zero", () => {
    const [ana] = board(["Ana", 100, -300]);
    expect(ana).toMatchObject({ score: 0, known: false });
    expect(ana.before).toBeGreaterThanOrEqual(100);
  });

  it("believes what the screen last showed, as long as it adds up", () => {
    const seat = { id: "Ana", name: "Ana", score: 0, doomed: false, champion: false };
    const deltas: Deltas = { Ana: { total: -300, parts: [] } };
    expect(standings([seat], deltas, new Map([["Ana", 100]]))[0]).toMatchObject({ before: 100, known: true });
    expect(standings([seat], deltas, new Map([["Ana", 700]]))[0]).toMatchObject({ before: 300, known: false });
    expect(standings([seat], deltas, new Map())[0]).toMatchObject({ before: 300, known: false });
  });

  it("counts somebody who sat the round out as unchanged", () => {
    const [late] = standings([{ id: "p9", name: "Late", score: 300, doomed: false, champion: false }], {});
    expect(late).toMatchObject({ before: 300, gained: 0, known: true });
  });

  it("gives ties the same place", () => {
    const rows = board(["Ana", 0, 500], ["Bo", 0, 500], ["Cy", 0, 100]);
    expect([...placesBy(rows, (r) => r.score).values()]).toEqual([1, 1, 3]);
  });
});

describe("headline", () => {
  it("says who takes the lead", () => {
    expect(headline(board(["Maya", 500, 1000], ["Rob", 900, 0], ["Cy", 200, 100]), { seed: 0 })).toBe("Maya takes the lead.");
    expectAll(board(["Maya", 500, 1000], ["Rob", 900, 0], ["Cy", 200, 100]), /Maya/);
  });

  it("puts a number on a narrow lead", () => {
    const rows = board(["Maya", 500, 440], ["Rob", 900, 0], ["Cy", 200, 100]);
    expectAll(rows, /Maya.*40 points/);
    expectAll(board(["Maya", 4000, 300], ["Rob", 4200, 97], ["Cy", 100, 100]), /Maya.*three points/);
  });

  it("notices a rise from last to first", () => {
    expectAll(board(["Maya", 100, 2000], ["Rob", 900, 0], ["Cy", 200, 100]), /last.*Maya|Maya.*last/);
  });

  it("measures a close race when the lead doesn't change", () => {
    const rows = board(["Maya", 2000, 200], ["Rob", 1900, 297], ["Cy", 100, 200]);
    expect(headline(rows, { seed: 0 })).toBe("Three points between first and second.");
    expectAll(rows, /three points/i);
  });

  it("lets the prophecy stir when the doomed one falls to last", () => {
    const rows = board(["Maya", 2000, 500], ["Rob", 600, 0, { doomed: true }], ["Cy", 400, 400]);
    expect(headline(rows, { seed: 0 })).toBe("Rob falls to last. The prophecy stirs.");
    expectAll(rows, /Rob.*last.*prophecy/);
  });

  it("leaves children alone about being last", () => {
    for (const doomed of [true, false]) {
      const rows = board(["Maya", 2000, 500], ["Rob", 600, 0, { doomed }], ["Cy", 400, 400]);
      for (const line of all(rows, true)) expect(line).not.toMatch(/Rob/);
    }
  });

  it("knows when the doomed one is winning", () => {
    expectAll(board(["Maya", 900, 0], ["Rob", 600, 900, { doomed: true }], ["Cy", 100, 100]), /Rob.*prophecy|Doomed.*Rob/);
  });

  it("greets a champion who is back in front", () => {
    expectAll(board(["Maya", 900, 0], ["Rob", 600, 900, { champion: true }], ["Cy", 100, 100]), /Rob/);
  });

  it("has something to say when nobody scored", () => {
    expectAll(board(["Maya", 900, 0], ["Rob", 600, 0], ["Cy", 100, 0]), /nobody scored|not a single point|zero points/i);
    expectAll(board(["Maya", 0, 0], ["Rob", 0, 0], ["Cy", 0, 0]), /board/);
    expectAll(board(["Maya", 900, 0], ["Rob", 600, -100], ["Cy", 100, 0]), /nobody/i);
    expectAll(board(["Maya", 100, -300], ["Rob", 50, -100], ["Cy", 100, -100]), /nobody|zero/i);
  });

  it("spots ties at the top, new and old", () => {
    expectAll(board(["Maya", 500, 500], ["Rob", 900, 100], ["Cy", 200, 100]), /Maya and Rob/);
    expectAll(board(["Maya", 500, 500], ["Rob", 500, 500], ["Cy", 200, 100]), /still/i);
    expectAll(board(["Maya", 500, 500], ["Rob", 900, 100], ["Cy", 200, 800], ["Di", 0, 10]), /three of you/i);
    expectAll(board(["Maya", 500, 500], ["Rob", 900, 100], ["Cy", 200, 800]), /everybody is level|all level/i);
  });

  it("gives the first points of the night away with a flourish", () => {
    expectAll(board(["Maya", 0, 500], ["Rob", 0, 250], ["Cy", 0, 0]), /Maya/);
    for (const line of all(board(["Maya", 0, 500], ["Rob", 0, 250], ["Cy", 0, 0]), true)) expect(line).not.toMatch(/blood/);
  });

  it("doesn't end a sentence twice when a name does it already", () => {
    const loud = (...rows: Row[]) => all(board(...rows)).forEach((line) => expect(line).not.toMatch(/[!?]\.(\s|$)/));
    loud(["Mom & Dad!", 500, 1000], ["Rob", 900, 0], ["Cy", 200, 100]);
    loud(["Maya", 2000, 500], ["Rob?", 600, 0, { doomed: true }], ["Cy", 400, 400]);
    loud(["Maya!", 900, 0], ["Rob!", 600, 300], ["Cy", 100, 0]);
    expect(all(board(["Maya!", 900, 0], ["Rob!", 600, 300], ["Cy", 100, 0])).join(" ")).toMatch(/Maya!|Rob!/);
  });

  it("claims nothing about a lead it can't be sure of", () => {
    // Rob is on zero after losing 900. He may have had anything from nothing to 900.
    const rows = board(["Maya", 500, 100], ["Rob", 700, -900], ["Cy", 200, 100]);
    for (const line of all(rows)) expect(line).not.toMatch(/takes|new name|stays|still|now|pulls/i);
  });

  it("has more than a dozen different things to say, and never says one that isn't so", () => {
    // A small, fixed stream of numbers, so that a failure can be repeated.
    let state = 7;
    const rnd = (n: number) => (state = (state * 48271) % 2147483647) % n;
    const names = ["Ana", "Bo", "Cy", "Dee", "Eli", "Flo", "Gus", "Hal", "Ida", "Jo"];
    const shapes = new Set<string>();
    for (let game = 0; game < 6000; game++) {
      const n = 3 + rnd(8);
      const step = [1, 10, 50, 250][rnd(4)];
      const rows = board(...names.slice(0, n).map((name): Row => [name, rnd(12) * step * 2, rnd(4) === 0 ? 0 : (rnd(14) - 3) * step, { doomed: rnd(5) === 0, champion: rnd(6) === 0 }]));
      const text = headline(rows, { seed: rnd(1000), kids: rnd(4) === 0 });
      const about = (name: string | undefined) => rows.find((r) => r.name === name)!;
      const truly = (r: Standing) => r.score - r.gained;
      const place = placesBy(rows, (r) => r.score);
      const placeBefore = placesBy(rows, truly);
      const sorted = [...rows].sort((a, b) => b.score - a.score);
      const gap = sorted[0].score - sorted[1].score;
      const why = `${text} ${JSON.stringify(rows.map((r) => [r.name, r.before, r.gained, r.score]))}`;
      shapes.add(text.replace(/\b(Ana|Bo|Cy|Dee|Eli|Flo|Gus|Hal|Ida|Jo)\b/g, "X").replace(/[\d,]+|\b(one|two|three|four|five|six|seven|eight|nine|ten)\b/gi, "N"));

      const taken = text.match(/^(\w+) (?:takes the lead|is in front now)|new name at the top: (\w+)|back in front: (\w+)/);
      const leader = about(taken?.[1] ?? taken?.[2] ?? taken?.[3]);
      if (leader) {
        expect(place.get(leader.id), why).toBe(1);
        expect(gap, why).toBeGreaterThan(0);
        // In front of nobody new: somebody else had at least as much before, whatever the cut-off scores were.
        expect(rows.some((r) => r !== leader && r.known && r.before > leader.before), why).toBe(true);
      }
      const gapSaid = text.match(/^([\w,]+) points? between|by ([\w,]+) points?|Only ([\w,]+) points?|is ([\w,]+) points? behind/i);
      if (gapSaid) {
        const said = (gapSaid[1] ?? gapSaid[2] ?? gapSaid[3] ?? gapSaid[4]).toLowerCase().replace(/,/g, "");
        const words = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
        expect(words.includes(said) ? words.indexOf(said) : Number(said), why).toBe(gap);
      }
      const last = text.match(/^(\w+) (?:falls to last|is last\.|slips to last)|It's (\w+)\.$/);
      if (last) {
        const p = about(last[1] ?? last[2]);
        expect(place.get(p.id), why).toBe(rows.length);
        expect(placeBefore.get(p.id), why).toBeLessThan(rows.length);
      }
      const made = text.match(/^(\w+) made ([\d,]+|\w+) points?/);
      if (made && /\d/.test(made[2])) expect(about(made[1]).gained, why).toBe(Number(made[2].replace(/,/g, "")));
      if (/nobody (scored|gained)|paid nobody|not a single/i.test(text)) expect(rows.every((r) => r.gained <= 0), why).toBe(true);
      expect(text, why).not.toMatch(/undefined|NaN|\bone points\b/);
      expect(text[0], why).toBe(text[0].toUpperCase());
    }
    expect(shapes.size).toBeGreaterThan(30);
  });
});
