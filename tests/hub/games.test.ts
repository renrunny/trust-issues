/**
 * Every game on the shelf has to pass this. It finds the games by itself:
 * adding a folder to src/games is enough. See docs/HUB.md.
 *
 *   GAME=euchre npx vitest run tests/hub/games.test.ts     one game only
 */

import { describe, expect, it, vi } from "vitest";
import { MEMBERS } from "@/components/cast/members";
import type { GameMeta } from "@/hub/contract";
import { TRUST_ISSUES, shelf } from "@/games/registry";
import { pocketMeta } from "@/hub/facts";
import { RULES } from "@/games/rules.generated";
import { TestTable, type AnyRules } from "./harness";

// Computer players that think ahead need longer than the usual five seconds.
vi.setConfig({ testTimeout: 60_000 });

const only = process.env.GAME;
const metas = shelf(true).filter((m) => m.id !== TRUST_ISSUES && (!only || m.id === only));

/**
 * Every way there is to play each game: with a TV, on phones alone, or both.
 * What a game does by itself is checked once; playing to the end and keeping
 * secrets are checked each way, since the tables have other sizes and every
 * phone is sent more.
 */
const ways = metas.flatMap((meta) => {
  const alone = pocketMeta(meta);
  const only = typeof meta.pocket === "object" && meta.pocket.only;
  return [...(only ? [] : [{ meta, pocket: false, first: true }]), ...(alone ? [{ meta: alone, pocket: true, first: !!only }] : [])];
});

/** How many people can sit down, given that computers may fill in. */
function sizes(meta: GameMeta): number[] {
  const { min, max } = meta.players;
  return Array.from({ length: max - min + 1 }, (_, i) => min + i);
}

describe("the shelf", () => {
  it("has the right numbers for playing without a TV", () => {
    for (const m of shelf(true)) {
      const alone = pocketMeta(m);
      if (!alone) continue;
      expect(alone.players.max, m.id).toBeGreaterThanOrEqual(alone.players.min);
      // Eight faces are the most a phone can show side by side.
      expect(alone.players.max, m.id).toBeLessThanOrEqual(8);
      if (alone.players.best) expect(alone.players.best, m.id).toBeLessThanOrEqual(alone.players.max);
      if (alone.players.fillTo) expect(alone.players.fillTo, m.id).toBeLessThanOrEqual(alone.players.max);
      expect(alone.howto.length, m.id).toBeLessThanOrEqual(5);
      for (const line of [...alone.howto, alone.tagline]) expect(line, m.id).not.toMatch(/\bTV\b/);
      for (const line of alone.howto) expect(line.length, `${m.id}: ${line}`).toBeLessThanOrEqual(90);
    }
  });

  it("has a complete box for every game", () => {
    const all = shelf(true);
    expect(new Set(all.map((m) => m.id)).size).toBe(all.length);
    for (const m of all) {
      expect(m.title.length, m.id).toBeLessThanOrEqual(24);
      expect(m.tagline.length, m.id).toBeLessThanOrEqual(80);
      expect(m.howto.length, m.id).toBeGreaterThan(0);
      expect(m.howto.length, m.id).toBeLessThanOrEqual(5);
      for (const line of m.howto) expect(line.length, `${m.id}: ${line}`).toBeLessThanOrEqual(90);
      expect(m.color, m.id).toMatch(/^#[0-9a-f]{6}$/i);
      expect(m.players.min, m.id).toBeGreaterThanOrEqual(1);
      expect(m.players.max, m.id).toBeGreaterThanOrEqual(m.players.min);
      expect(m.players.max, m.id).toBeLessThanOrEqual(12);
      if (m.players.fillTo) expect(m.players.fillTo, m.id).toBeLessThanOrEqual(m.players.max);
      for (const o of m.options ?? []) if (o.type === "choice") expect(o.choices.map((c) => c.value), `${m.id}: ${o.key}`).toContain(o.default);
    }
  });

  it("has the whole cast to choose computer players from", () => {
    expect(MEMBERS.length).toBeGreaterThan(20);
  });
});

for (const { meta, pocket, first } of ways) {
  describe(pocket ? `${meta.title} without a TV` : meta.title, async () => {
    const rules: AnyRules = await RULES[meta.id]();

    const checkEnd = (t: TestTable) => {
      const ids = t.table.seats.map((s) => s.id).sort();
      expect(t.table.results!.places.map((p) => p.id).sort()).toEqual(ids);
      const places = t.table.results!.places.map((p) => p.place);
      expect(Math.min(...places)).toBe(1);
      expect(t.table.results!.headline.length).toBeGreaterThan(3);
      expect(rules.waiting(t.table.state)).toEqual(expect.any(Array));
    };

    it.each(sizes(meta))("plays to the end with %i", (people) => {
      for (let seed = 1; seed <= (first ? 25 : 10); seed++) checkEnd(new TestTable(meta, rules, { people, seed, gameNo: seed, pocket }).play());
    });

    it("plays to the end with every option", () => {
      const people = Math.max(meta.players.min, Math.min(meta.players.best ?? 4, meta.players.max));
      for (const spec of meta.options ?? []) {
        const values = spec.type === "toggle" ? [true, false] : spec.choices.map((c) => c.value);
        for (const value of values) for (let seed = 1; seed <= 4; seed++) checkEnd(new TestTable(meta, rules, { people, seed, options: { [spec.key]: value }, pocket }).play());
      }
    });

    it("ends by itself when nobody ever touches a phone", () => {
      const t = new TestTable(meta, rules, { people: meta.players.min, seed: 3, pocket });
      for (const p of t.people) t.asleep.add(p.id);
      for (let i = 0; i < 6000 && !t.over; i++) if (!t.pass()) break;
      expect(t.over, `stuck at ${t.step}`).toBe(true);
      checkEnd(t);
    });

    it("ends when the host does nothing but press Skip", () => {
      const t = new TestTable(meta, rules, { people: Math.max(meta.players.min, 2), pocket });
      let same = 0;
      for (let i = 0; i < 6000 && !t.over; i++) {
        const before = JSON.stringify(t.table.state);
        t.skip();
        same = JSON.stringify(t.table.state) === before ? same + 1 : 0;
        expect(same, `Skip does nothing at ${t.step}`).toBeLessThan(2);
      }
      expect(t.over).toBe(true);
    });

    it("carries on when people leave", () => {
      for (let seed = 1; seed <= 12; seed++) {
        const people = Math.min(meta.players.max, Math.max(meta.players.min + 1, 3));
        if (people < 2) return;
        const t = new TestTable(meta, rules, { people, seed, pocket });
        const quit = 1 + (seed % 9) * 3;
        for (let i = 0; i < quit && !t.over; i++) if (t.answer() === 0) t.pass();
        if (!t.over) t.leave(`p${1 + (seed % people)}`);
        if (!t.over) t.play();
        checkEnd(t);
      }
    });

    it.runIf(meta.lateJoin && meta.players.max > meta.players.min)("seats people who arrive late", () => {
      for (let seed = 1; seed <= 12; seed++) {
        const t = new TestTable(meta, rules, { people: Math.max(2, meta.players.min), seed, bots: 0, pocket });
        for (let i = 0; i < seed * 2 && !t.over; i++) if (t.answer() === 0) t.pass();
        if (t.over) continue;
        t.arrive("p50");
        if (!t.over) t.play();
        checkEnd(t);
      }
    });

    it.runIf(first)("turns nonsense away without falling over", () => {
      const junk: unknown[] = [null, 0, "x", [], {}, { type: "nope" }, { type: "__proto__" }, { type: "pick", n: -1 }, { type: "pick", n: 1e9 }];
      const t = new TestTable(meta, rules, { people: Math.max(2, meta.players.min), seed: 5, pocket });
      for (let i = 0; i < 40 && !t.over; i++) {
        for (const p of t.people) for (const move of junk) t.move(p.id, move, { quiet: true });
        if (t.over) break;
        // Real moves from people whose turn it isn't must be refused or harmless, never a crash.
        const waiting = rules.waiting(t.table.state);
        const mover = waiting.find((id) => id.startsWith("p"));
        const move = mover ? rules.bot(t.view(mover).view, mover, t.rng, t.info()) : null;
        if (move !== null) for (const p of t.people) if (!waiting.includes(p.id)) t.move(p.id, move, { quiet: true });
        if (t.over) break;
        if (t.answer() === 0) t.pass();
      }
      if (!t.over) t.play();
    });

    it.runIf(first)("ignores network repeats and out-of-date moves", () => {
      const t = new TestTable(meta, rules, { people: Math.max(2, meta.players.min), seed: 8, pocket });
      for (let i = 0; i < 60 && !t.over; i++) {
        const id = rules.waiting(t.table.state).find((x) => x.startsWith("p"));
        if (!id) {
          t.pass();
          continue;
        }
        const wire = t.view(id);
        const move = rules.bot(wire.view, id, t.rng, t.info());
        if (move === null) {
          t.pass();
          continue;
        }
        t.move(id, move, { tag: `m${i}` });
        const after = JSON.stringify(t.table.state);
        t.move(id, move, { tag: `m${i}`, quiet: true, step: "a moment ago" });
        expect(JSON.stringify(t.table.state)).toBe(after);
        if (t.over) break;
      }
    });

    it.runIf(first)("keeps the same seed the same", () => {
      const run = () => JSON.stringify(new TestTable(meta, rules, { people: Math.max(2, meta.players.min), seed: 42, pocket }).play().table);
      expect(run()).toBe(run());
    });

    if (pocket)
      it("never sends anybody to a TV that isn't there", () => {
        for (let seed = 1; seed <= 3; seed++) {
          const t = new TestTable(meta, rules, { people: Math.max(2, meta.players.min), seed, pocket });
          for (let i = 0; i < 400 && !t.over; i++) {
            for (const p of t.people) expect(JSON.stringify([t.view(p.id).view, t.view(p.id).tv]), t.step).not.toMatch(/\bTV\b/);
            if (t.answer() === 0) t.pass();
          }
        }
      });

    /**
     * The secrecy check, for moments when several people answer at once. Two
     * tables are identical except that one player answers differently. Until
     * the step changes, nobody else's screen may give the difference away.
     * (Games where answers are public while others are still choosing should
     * change the step or shouldn't list those people as waiting together.)
     */
    it("doesn't show one player's answer to the others while the question is open", () => {
      for (let seed = 1; seed <= 20; seed++) {
        const t = new TestTable(meta, rules, { people: Math.min(meta.players.max, Math.max(meta.players.min, 4)), seed, pocket });
        for (let i = 0; i < 80 && !t.over; i++) {
          const waiting = rules.waiting(t.table.state).filter((x) => x.startsWith("p"));
          if (waiting.length > 1) {
            const id = waiting[0];
            const saved = structuredClone(t.table);
            const step = t.step;
            const others = waiting.filter((x) => x !== id).join();
            const seen = new Map<string, string[]>();
            const labels = new Set<string>();
            for (let k = 0; k < 6; k++) {
              t.table = structuredClone(saved);
              const wire = t.view(id);
              const move = rules.bot(wire.view, id, t.rng, t.info());
              if (move === null) break;
              t.move(id, move);
              if (t.over) break;
              // The label goes to every screen. While the others are still thinking, it can't depend on the answer.
              if (rules.waiting(t.table.state).filter((x) => x.startsWith("p") && x !== id).join() === others) labels.add(t.step);
              if (t.step !== step) continue;
              // Everything the others are sent: the view, the label, who is still thinking, the clock and the scores.
              seen.set(
                JSON.stringify(move),
                [null, ...t.people.map((p) => p.id).filter((x) => x !== id)].map((x) => JSON.stringify(t.view(x))),
              );
            }
            expect([...labels].slice(1), `the step label gives away what ${id} did at ${step}`).toEqual([]);
            const versions = [...seen.values()];
            for (const v of versions.slice(1)) {
              expect(v, `somebody can read what ${id} did at ${step}`).toEqual(versions[0]);
            }
            t.table = structuredClone(saved);
          }
          if (t.answer() === 0) t.pass();
        }
      }
    });
  });
}
