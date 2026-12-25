/**
 * The host's voice is recorded while the site builds, so every line Polly could
 * possibly say has to be on the recording list. Anything missing would be a
 * silent gap in the middle of a show.
 */

import { describe, expect, it } from "vitest";
import script from "../content/audio/host.json";
import { PACKS } from "../content/packs.generated";
import { aloud, caption, hurryLine, joinLine, lineFor, speechClip, waitingLine, welcomeLine } from "@/audio/host";
import { audioJobs } from "@/audio/jobs";
import { MEMBERS } from "@/components/cast/members";
import { BEAT_TIMING } from "@/components/timing";
import { AVATAR_COUNT } from "@/game/constants";
import { mergePacks } from "@/game/content-merge";
import { ALL_STYLES } from "@/game/pacing";
import type { ClientView, Settings } from "@/game/types";
import { buildView } from "@/game/view";
import { HOST, Sim } from "./sim";

const library = mergePacks(PACKS);
const jobs = audioJobs();
const recorded = new Set(jobs.map((j) => j.file));
const isRecorded = (text: string) => recorded.has(`${speechClip(text)}.mp3`);

/** Every sort of night there is, so that everything there is to say gets said. */
const NIGHTS: Array<Partial<Settings>> = [
  { length: "full" },
  { length: "short" },
  { length: "full", ages: "kids" },
  { length: "long", streak: 3 },
  { length: "full" },
  { length: "short", ages: "kids", streak: 2, styles: ALL_STYLES.slice() },
  { mode: "pick", amounts: { fib: 4, hot: 3, hide: 2 } },
  { mode: "pick", amounts: { fib: 2, doors: 2 } },
];

describe("the cast", () => {
  it("has one member, and one greeting, for every avatar the game can hand out", () => {
    expect(MEMBERS).toHaveLength(AVATAR_COUNT);
    expect(script.cast.join).toHaveLength(AVATAR_COUNT);
    expect(new Set(MEMBERS.map((m) => m.name)).size).toBe(AVATAR_COUNT);
  });
});

describe("the recording list", () => {
  it("names every clip once", () => {
    expect(recorded.size).toBe(jobs.length);
  });

  it("covers everything Polly says in whole shows with the real questions", () => {
    const heard = new Set<string>();
    const missing = new Set<string>();
    const say = (text: string) => {
      heard.add(text);
      if (!isRecorded(text)) missing.add(text);
    };
    for (let seed = 1; seed <= 24; seed++) {
      const sim = new Sim(3 + (seed % 5), { seed, library, settings: { ...NIGHTS[seed % NIGHTS.length], prophecy: true } });
      const listen = () => {
        const view: ClientView = buildView(sim.state, HOST, { version: 1, now: sim.now, presence: sim.allPresent() });
        const line = lineFor(view, BEAT_TIMING);
        if (line) say(line.text);
        say(hurryLine(view).text);
        say(welcomeLine(view).text);
      };
      sim.start();
      while (sim.state.stage !== "done") {
        listen();
        const r = sim.state.round;
        // Half the nights, nobody answers: the lines for silence matter too.
        if (sim.state.stage === "play" && r && r.step !== "reveal") {
          if (seed % 2) sim.answerAll();
          else sim.timeout();
        } else sim.next();
      }
      listen();
    }
    for (let i = 0; i < AVATAR_COUNT; i++) say(joinLine(i).text);
    expect([...missing]).toEqual([]);
    expect(heard.size).toBeGreaterThan(150);
  });

  it("keeps the ruder lines for 15 and up, and says 'again' when it is", () => {
    const { lines, kids } = script as { lines: Record<string, string[]>; kids: Record<string, string[]> };
    /** Lines with a gentler version, and never the other way round. */
    const rude = new Set(Object.keys(kids).flatMap((key) => lines[key].filter((l) => !kids[key].includes(l))));
    const gentle = new Set(Object.keys(kids).flatMap((key) => kids[key].filter((l) => !lines[key].includes(l))));
    for (const ages of ["kids", "teens"] as const) {
      const heard = new Set<string>();
      for (let seed = 1; seed <= 6; seed++) {
        const sim = new Sim(4, { seed, library, settings: { ages, length: "long", streak: 1 + (seed % 3), styles: ALL_STYLES.slice() } });
        sim.start();
        while (sim.state.stage !== "done") {
          const view = buildView(sim.state, HOST, { version: 1, now: sim.now, presence: sim.allPresent() });
          const line = lineFor(view, BEAT_TIMING);
          if (line) heard.add(line.text);
          const run = view.intro?.run;
          if (view.intro?.twist) expect(lines[`twist.${view.intro.twist}`]).toContain(line?.text);
          else if (run && run.no > 1 && !view.intro!.first && !view.intro!.final) expect(lines["intro.again"]).toContain(line?.text);
          if (sim.state.stage === "play" && sim.state.round?.step !== "reveal") sim.answerAll();
          else sim.next();
        }
      }
      const wrong = ages === "kids" ? rude : gentle;
      const right = ages === "kids" ? gentle : rude;
      expect([...heard].filter((l) => wrong.has(l))).toEqual([]);
      expect([...heard].filter((l) => right.has(l)).length).toBeGreaterThan(5);
    }
  });

  it("doesn't promise that points go up in a show where they don't", () => {
    const sim = new Sim(4, { settings: { mode: "pick", amounts: { fib: 2, hot: 1 }, prophecy: false } });
    sim.start();
    const heard: Array<string | undefined> = [];
    while (sim.state.stage === "opening") {
      heard.push(lineFor(buildView(sim.state, HOST, { version: 1, now: sim.now, presence: sim.allPresent() }), BEAT_TIMING)?.text);
      sim.next();
    }
    expect(heard).toEqual(script.lines["howto.flat"]);
  });

  it("starts a list that counts at the beginning, and doesn't repeat a verdict while it has others", () => {
    for (let seed = 1; seed <= 6; seed++) {
      const sim = new Sim(4, { seed, settings: { mode: "pick", amounts: { hot: 1 }, prophecy: false, twists: false } });
      const said: Record<string, string[]> = { "hot.go": [], award: [], verdict: [] };
      sim.start();
      while (sim.state.stage !== "done") {
        const view = buildView(sim.state, HOST, { version: 1, now: sim.now, presence: sim.allPresent() });
        const beat = view.stage === "play" ? view.round?.beats.at(-1) : view.beats.at(-1);
        const text = lineFor(view, BEAT_TIMING)?.text ?? "";
        if (view.round?.kind === "hot" && view.round.step === "hold") said["hot.go"][view.round.lot] = text;
        else if (view.stage === "finale" && beat?.t === "award") said.award.push(text);
        else if (view.stage === "play" && view.round?.step === "reveal" && beat?.t === "detectorResult") said.verdict.push(text);
        if (sim.state.stage === "play" && sim.state.round?.step !== "reveal") sim.answerAll((_, i) => ({ truth: (i + sim.state.seq) % 2 === 0 }));
        else sim.next();
      }
      expect(said["hot.go"]).toEqual(script.lines["hot.go"].slice(0, said["hot.go"].length));
      expect(said.award).toEqual(script.lines.award.slice(0, said.award.length));
      expect(said.verdict).toHaveLength(8);
      for (const key of ["detector.true", "detector.lie"] as const) {
        const used = said.verdict.filter((text) => script.lines[key].includes(text)).slice(0, script.lines[key].length);
        expect(new Set(used).size).toBe(used.length);
      }
    }
  });

  it("says that one person is missing only when it is one", () => {
    const sim = new Sim(4, { settings: { prophecy: false } });
    sim.openOnly("read");
    const view = buildView(sim.state, HOST, { version: 1, now: sim.now, presence: sim.allPresent() });
    for (let seq = 0; seq < 6; seq++) expect(waitingLine({ ...view, seq, waitingFor: ["p1", "p2"] }).text).toBe(script.lines.waiting.at(-1));
  });

  it("never shows a stage direction, or reads out a row of underscores", () => {
    expect(caption("[sighs] Fine. [deadpan] Lovely.")).toBe("Fine. Lovely.");
    expect(aloud("The moon is made of ____.")).toBe("The moon is made of ... blank ....");
    for (const line of [...Object.values(script.lines).flat(), ...Object.values(script.kids).flat()]) expect(caption(line)).not.toMatch(/[[\]_]/);
  });
});
