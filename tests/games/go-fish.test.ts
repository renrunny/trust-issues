import { it } from "vitest";
import meta from "@/games/go-fish/meta";
import rules, { type State, type View } from "@/games/go-fish/rules";
import { RANKS } from "@/cards/cards";
import { TestTable } from "../hub/harness";

it("measures", () => {
  for (const people of [2, 3, 4, 5, 6]) {
    const N = 300;
    let turns = 0, pacing = 0, qs = 0, max = 0, forced = 0, passes = 0; let bytes = 0;
    const phases: Record<string, number> = {};
    const mins: number[] = [];
    for (let seed = 1; seed <= N; seed++) {
      const t = new TestTable(meta, rules, { people, bots: 0, seed, gameNo: seed, clock: null });
      let h = 0; let p = 0;
      while (!t.over) {
        const s = t.table.state as State;
        if (rules.waiting(s).length) { t.answer(); h++; continue; }
        const v = rules.view(s, null, { now: 0, seats: [], options: {}, gameNo: 1, clock: null });
        if (v.forced) forced++;
        p += t.table.clock!.total / 1000;
        phases[s.phase] = (phases[s.phase] ?? 0) + t.table.clock!.total / 1000;
        t.pass();
      }
      const s = t.table.state as State;
      turns += h; pacing += p; qs += s.questions.length; max = Math.max(max, s.questions.length);
      bytes = Math.max(bytes, JSON.stringify(t.view("p1").view as View).length);
      mins.push((h * 6.5 + p) / 60);
    }
    mins.sort((a, b) => a - b);
    console.log(people, "human turns", (turns / N).toFixed(1), "pacing s", (pacing / N).toFixed(0), "questions", (qs / N).toFixed(1), "max", max, "forced", (forced / N).toFixed(1), "bytes", bytes,
      "min at 5/6.5/8s", ((turns / N * 5 + pacing / N) / 60).toFixed(1), ((turns / N * 6.5 + pacing / N) / 60).toFixed(1), ((turns / N * 8 + pacing / N) / 60).toFixed(1), "p10/p90", mins[30].toFixed(1), mins[270].toFixed(1));
  }
  // one bot against three who ask at random
  for (const people of [2, 3, 4]) {
    let wins = 0; let books = 0; const N = 1000;
    for (let seed = 1; seed <= N; seed++) {
      const t = new TestTable(meta, rules, { people, bots: 0, seed, gameNo: seed, clock: null });
      while (!t.over) {
        const s = t.table.state as State;
        const id = rules.waiting(s)[0];
        if (!id) { t.pass(); continue; }
        if (id === "p1") { t.answer(); continue; }
        const m = (t.view(id).view as View).mine!;
        const ok = m.targets.filter((x) => x.ok);
        t.move(id, { type: "ask", target: ok[Math.floor(t.rng() * ok.length)].id, rank: m.ranks[Math.floor(t.rng() * m.ranks.length)].rank });
      }
      const pl = t.table.results!.places;
      const me = pl.find((x) => x.id === "p1")!;
      if (me.place === 1) wins += 1 / pl.filter((x) => x.place === 1).length;
      books += me.score!;
    }
    console.log(people, "bot vs random: wins", (wins / N * 100).toFixed(0) + "%", "books", (books / N).toFixed(2), "fair", (13 / people).toFixed(2));
  }
  void RANKS;
}, 120000);
