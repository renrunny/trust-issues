/** Euchre without a TV: how long each moment stays up, and the lines that tell the hand on every phone. */

import { describe, expect, it } from "vitest";
import { seededRng } from "@/game/rng";
import meta from "@/games/euchre/meta";
import rules, { type State } from "@/games/euchre/rules";
import { newsOf, sealed, verdictFor } from "@/games/euchre/words";
import type { Options, Seat as Chair, Table } from "@/hub/contract";

/** From this many seconds the hub takes a moment that waits for nobody for something to read, and holds it twice as long. */
const READING = 7;
const IDS = ["p0", "p1", "p2", "p3"];

/** Four people who never do anything, so that the clock plays for them, and what each moment set the clock to. */
function evening(seed: number, pocket: boolean, options: Options = {}) {
  const seats: Chair[] = IDS.map((id, i) => ({ id, name: `Player ${i}`, avatar: i, bot: false, connected: true, gone: false }));
  let set: number | null = null;
  const table: Table = {
    now: 1_000_000,
    rng: seededRng(seed),
    seats,
    options: { ...Object.fromEntries((meta.options ?? []).map((o) => [o.key, o.default])), ...options },
    gameNo: 1,
    seen: {},
    clock: null,
    pocket,
    markSeen() {},
    timer(seconds) {
      set = seconds;
    },
  };
  const moments: { state: State; seconds: number | null; waits: boolean }[] = [];
  let state = rules.start(table);
  for (let i = 0; i < 4000; i++) {
    moments.push({ state: structuredClone(state), seconds: set, waits: rules.waiting(state).length > 0 });
    if (rules.results(state, seats)) break;
    state = rules.timeout(state, table);
  }
  return { moments, table };
}
const named = (state: State) => (state.announcing ? "announce" : state.game.phase);

describe("the clock without a TV", () => {
  const seeds = Array.from({ length: 12 }, (_, i) => i + 1);
  const all = seeds.flatMap((seed) => evening(seed, true).moments).filter((m) => !m.waits);

  it("never takes the cut, a trick or the call for something to read", () => {
    const quick = all.filter((m) => ["cut", "deal", "announce", "trick", "thrown"].includes(named(m.state)));
    expect(new Set(quick.map((m) => named(m.state)))).toEqual(new Set(["cut", "deal", "announce", "trick"]));
    for (const m of quick) expect(m.seconds).toBeLessThan(READING);
    // However long the first black jack takes to turn up.
    expect(Math.max(...quick.filter((m) => named(m.state) === "cut").map((m) => m.state.game.cut.length))).toBeGreaterThan(8);
  });

  it("leaves a trick on the table a little longer than with one, and the call too", () => {
    const longest = (pocket: boolean, name: string) => Math.max(...evening(3, pocket).moments.filter((m) => named(m.state) === name).map((m) => m.seconds!));
    for (const name of ["deal", "announce", "trick"]) expect(longest(true, name)).toBeGreaterThan(longest(false, name));
  });

  it("holds the points of the last hand until people have read them", () => {
    for (const seed of seeds.slice(0, 4)) {
      const last = evening(seed, true).moments.filter((m) => named(m.state) === "result").at(-1)!;
      expect(last.state.game.winner).not.toBeNull();
      expect(last.seconds).toBeGreaterThanOrEqual(READING);
    }
  });

  it("gives a euchre time to sink in", () => {
    const beaten = (pocket: boolean) =>
      seeds.flatMap((seed) => {
        const { moments, table } = evening(seed, pocket);
        return moments.filter((m) => sealed(rules.view(m.state, null, table)) && m.state.game.tricks.length < 5).map((m) => m.seconds);
      });
    expect(new Set(beaten(true))).toEqual(new Set([4.2]));
    expect(new Set(beaten(false))).toEqual(new Set([2.3]));
  });

  it("changes nothing for a table with one", () => {
    const { moments } = evening(5, false);
    const clocks = (name: string) => new Set(moments.filter((m) => named(m.state) === name).map((m) => m.seconds));
    expect(clocks("deal")).toEqual(new Set([2.6]));
    expect(clocks("trick")).toEqual(new Set([2.3, 2.6]));
  });
});

describe("the hand told line by line", () => {
  const told = (moments: ReturnType<typeof evening>["moments"], table: Table) => moments.map((m) => ({ ...m, news: newsOf(rules.view(m.state, "p0", table), IDS) }));

  it("only ever adds lines, so that no phone shows an old one as new", () => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const { moments, table } = evening(seed, true, { farmers: seed % 2 === 0, stick: seed % 3 !== 0, defendAlone: seed % 2 === 0 });
      const seen = new Map<number, string>();
      let newest = 0;
      for (const { news } of told(moments, table)) {
        for (const { n, text } of news) {
          expect(seen.get(n) ?? text).toBe(text);
          seen.set(n, text);
        }
        const last = news.at(-1)?.n ?? newest;
        expect(last).toBeGreaterThanOrEqual(newest);
        newest = last;
      }
      for (const text of seen.values()) {
        expect(text).toMatch(/^[^{}]*(\{p[0-3]\}[^{}]*)*\.$/);
        expect(text).not.toMatch(/undefined|null|NaN|TV/);
      }
    }
  });

  it("says what a card did, not only which card it was", () => {
    const lines = [1, 2, 3, 4, 5, 6, 7, 8].flatMap((seed) => {
      const { moments, table } = evening(seed, true);
      return told(moments, table).flatMap((m) => m.news.map((x) => x.text));
    });
    for (const part of ["deals and turns up", "passes.", "turns it down", "leads the", "beats that with", "trumps it with", "the right bower", "the left bower", "takes the first trick with the", "made it", "get 1 point."]) expect(lines.some((x) => x.includes(part)), part).toBe(true);
  });

  it("tells a trick that is over in one line", () => {
    const { moments, table } = evening(4, true);
    for (const { state, news } of told(moments, table)) {
      if (state.game.phase !== "play") continue;
      const cards = news.filter((x) => /leads the|beats that with|trumps it with|follows with|throws/.test(x.text));
      expect(cards.length).toBeLessThanOrEqual(state.game.trick.length);
      expect(news.length).toBeLessThanOrEqual(8);
    }
  });

  it("keeps what is in people's hands to itself", () => {
    const { moments, table } = evening(2, true);
    const early = moments.find((m) => m.state.game.phase === "order")!;
    const lines = newsOf(rules.view(early.state, "p1", table), IDS);
    expect(lines).toHaveLength(1);
    expect(newsOf(rules.view(early.state, null, table), IDS)).toEqual(lines);
  });
});

describe("what a hand meant to whoever holds the phone", () => {
  const names = ["Ana", "Bo", "Cy", "Di"];
  const base = { maker: 0, alone: false, tricks: [3, 2], points: 1 } as const;

  it("is good news for one side and bad news for the other", () => {
    for (const [kind, team] of [["made", 0], ["march", 0], ["loner", 0], ["euchre", 1]] as const) {
      const said = [0, 1, 2, 3].map((seat) => verdictFor({ ...base, kind, team, alone: kind === "loner" } as unknown as Parameters<typeof verdictFor>[0], seat as 0 | 1 | 2 | 3, names));
      for (const [seat, { tone, stamp }] of said.entries()) {
        expect(tone === "coral", `${kind} for ${names[seat]}`).toBe(seat % 2 !== team);
        expect(stamp.length).toBeLessThanOrEqual(20);
      }
    }
  });

  it("names whoever did it alone, except on their own phone", () => {
    const lone = { ...base, kind: "loner", team: 0, alone: true } as unknown as Parameters<typeof verdictFor>[0];
    expect(verdictFor(lone, 0, names).stamp).toBe("All five, alone!");
    expect(verdictFor(lone, 2, names).stamp).toBe("Ana, all alone!");
  });
});
