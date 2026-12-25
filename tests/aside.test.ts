/**
 * What phones say while the room watches the TV, over whole shows played by
 * bots: it always says something, it is made of real names and numbers, and
 * the first thing it says never gives away what the TV is about to show.
 */

import { appendFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { asidesFor, gapLine, rankIn, roundStory } from "@/components/play/aside";
import { ALL_STYLES } from "@/game/pacing";
import { seededRng } from "@/game/rng";
import type { ClientView, PlayerId, Settings } from "@/game/types";
import { buildView } from "@/game/view";
import { getLibrary } from "@/server/content";
import { hostMove, makePick, playerMove } from "./bot";
import { as, HOST, Sim } from "./sim";

const NAMES = ["Ethan", "Maya", "Grandma Jo", "Rob Jr.", "Priya", "Sam", "Lu", "Dev", "Noor", "Tony"];
/** Set to a file to read all of it. */
const DUMP = process.env.ASIDE_DUMP;

function viewOf(sim: Sim, id: PlayerId | null): ClientView {
  return buildView(sim.state, id ? { kind: "player", id } : { kind: "host" }, { version: 1, now: sim.now, presence: sim.allPresent() });
}

function show(players: number, seed: number, settings: Partial<Settings>, look: (views: ClientView[]) => void): void {
  const sim = new Sim(NAMES.slice(0, players), { seed, settings, library: getLibrary() });
  const pick = makePick(seededRng(seed * 7 + 1));
  for (let i = 0; i < 2000 && sim.state.stage !== "done"; i++) {
    look(sim.ids().map((id) => viewOf(sim, id)));
    const go = hostMove(viewOf(sim, null));
    if (go) {
      sim.do(HOST, go);
      continue;
    }
    const seq = sim.state.seq;
    if (sim.state.round?.kind === "hot") {
      sim.burn();
      continue;
    }
    for (const id of sim.ids()) {
      for (let k = 0; k < 3 && sim.state.seq === seq; k++) {
        const move = playerMove(viewOf(sim, id), pick);
        if (!move || !sim.try(as(id), move).ok) break;
      }
    }
    if (sim.state.seq === seq) sim.timeout();
  }
  look(sim.ids().map((id) => viewOf(sim, id)));
  expect(sim.state.stage).toBe("done");
}

const BROKEN = /undefined|NaN|Infinity|null|\[object| {2}|\.\.(?!\.)|—|–|\byou is\b|\byou has\b|\byou was\b|\byou does\b|\bYou is\b/;

function check(views: ClientView[]): void {
  const firsts = new Set<string>();
  let at = "";
  for (const view of views) {
    const me = view.players.find((p) => p.id === view.me.id)!;
    const beat = view.stage === "play" ? view.round?.beats.at(-1) : view.beats.at(-1);
    if (!beat || (view.stage === "play" && view.round?.step !== "reveal")) return;
    at = `${view.round?.kind ?? view.stage}:${beat.t}`;
    if (beat.t === "scores") {
      const story = roundStory(view, me, beat);
      const words = JSON.stringify(story);
      expect(words, at).not.toMatch(/undefined|NaN|Infinity/);
      if (DUMP) appendFileSync(DUMP, `${at}\t${me.name}\t${words}\t${gapLine(view, me)}\n`);
      continue;
    }
    const frames = asidesFor(view, me, beat);
    expect(frames.length, at).toBeGreaterThan(0);
    expect(frames[0].at, at).toBe(0);
    frames.forEach((f, i) => {
      const words = [f.title, f.sub, f.sticker?.text].filter((x) => x !== undefined).join(" | ");
      expect(f.title.trim(), at).not.toBe("");
      expect(words, `${at} ${JSON.stringify(f)}`).not.toMatch(BROKEN);
      if (i) expect(f.at, at).toBeGreaterThanOrEqual(frames[i - 1].at);
      if (DUMP) appendFileSync(DUMP, `${at}\t${me.name}\t${i}@${f.at.toFixed(1)}\t${f.mood}\t${words}\t${f.with ? `with ${f.with.ids.map((id) => view.players.find((p) => p.id === id)?.name)} ${f.with.mood}` : ""}\n`);
    });
    // In the finale, whoever is on the wall already may say so.
    if (frames.length > 1 && beat.t !== "podium" && beat.t !== "winner") firsts.add([at, frames[0].title, frames[0].sub, frames[0].mood, frames[0].sticker?.text].join("|"));
  }
  // Phones lie face up on the couch: until the TV has said it, they all look alike.
  expect(firsts.size, [...firsts].join("\n")).toBeLessThanOrEqual(1);
}

describe("what phones say on the side", () => {
  for (const kind of ALL_STYLES) {
    it(`${kind}: always something, never ahead of the TV`, () => {
      for (const [players, seed] of [[3, 1], [4, 2], [5, 3], [7, 4], [10, 5]] as const) {
        show(players, seed, { mode: "pick", amounts: { [kind]: 3 }, ending: seed % 2 ? "last" : "detector" }, check);
      }
    });
  }
  it("the Lie Detector: who believed whom goes by the oath, not by what was true", () => {
    const sim = new Sim(4, { settings: { prophecy: false } });
    const base = { t: "detectorResult", no: 1, of: 8, who: "p1", text: "P1 can whistle.", worth: 100, took: 0, over: false } as const;
    const told = (truth: boolean, swore: boolean | null) => {
      const beat = { ...base, truth, swore, right: ["p2", "p4"], wrong: ["p3"] };
      const say = (id: PlayerId) => {
        const view = viewOf(sim, id);
        const { title, sub } = asidesFor(view, view.players.find((p) => p.id === id)!, beat).at(-1)!;
        return `${title} ${sub}`;
      };
      return [say("p2"), say("p3")];
    };
    for (const truth of [true, false]) {
      const [right, wrong] = told(truth, truth);
      expect(right).toContain("You believed P1. Good call.");
      expect(wrong).toContain("You doubted P1.");
      const [caught, fooled] = told(truth, !truth);
      expect(caught).toContain("P1 can't fool you.");
      expect(fooled).toContain("You believed P1.");
      expect(told(truth, null)[1]).toBe(`You called it wrong. It was ${truth ? "true" : "a lie"}.`);
    }
  });
  it("scores: nobody hears of a lead they never had", () => {
    for (const [players, seed] of [[3, 21], [4, 22], [6, 23], [10, 24]] as const) {
      let before = new Map<PlayerId, number>();
      let told = 0;
      show(players, seed, { mode: "pick", amounts: { gift: 3, dilemma: 2, memo: 1 }, ending: "last" }, (views) => {
        const beat = views[0].round?.beats.at(-1);
        const scores = new Map(views[0].players.map((p) => [p.id, p.score]));
        if (views[0].stage !== "play" || beat?.t !== "scores") {
          before = scores;
          return;
        }
        for (const view of views) {
          const me = view.players.find((p) => p.id === view.me.id)!;
          const { title } = roundStory(view, me, beat);
          const had = rankIn(before, me.id) === 1 && before.get(me.id)! > 0;
          if (title === "There goes the lead.") expect(had, `${title} ${JSON.stringify([...before])}`).toBe(true);
          if (title === "You took the lead.") expect(had, `${title} ${JSON.stringify([...before])}`).toBe(false);
          told++;
        }
      });
      expect(told).toBeGreaterThan(0);
    }
  });
  it("a long show for children", () => {
    show(5, 9, { ages: "kids", length: "long" }, check);
  });
});
