/**
 * The host's voice is recorded while the site builds, so every line Polly could
 * possibly say has to be on the recording list. Anything missing would be a
 * silent gap in the middle of a show.
 */

import { describe, expect, it } from "vitest";
import script from "../content/audio/host.json";
import { PACKS } from "../content/packs.generated";
import { aloud, caption, hurryLine, joinLine, lineFor, speechClip, welcomeLine } from "@/audio/host";
import { audioJobs } from "@/audio/jobs";
import { MEMBERS } from "@/components/cast/members";
import { BEAT_TIMING } from "@/components/host/hooks";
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

  it("never shows a stage direction, or reads out a row of underscores", () => {
    expect(caption("[sighs] Fine. [deadpan] Lovely.")).toBe("Fine. Lovely.");
    expect(aloud("The moon is made of ____.")).toBe("The moon is made of ... blank ....");
    for (const line of [...Object.values(script.lines).flat(), ...Object.values(script.kids).flat()]) expect(caption(line)).not.toMatch(/[[\]_]/);
  });
});
