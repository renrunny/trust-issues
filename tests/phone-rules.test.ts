/** What a phone decides for itself: what to ask, when a tap counts, how long to keep trying, and how far behind the TV it stays. */

import { describe, expect, it } from "vitest";
import type { RoomAsk, Screen } from "@/client/api";
import { askKey } from "@/components/play/parts";
import { openQuestions, stillAsking } from "@/components/play/Secrets";
import { secondsIn } from "@/components/play/useShown";
import { SECRETS_MAX } from "@/game/constants";
import { secretsFor } from "@/game/detector";
import { isInputStep, stepSeconds } from "@/game/pacing";
import { seededRng } from "@/game/rng";
import type { ClientView, PlayerId } from "@/game/types";
import { buildView } from "@/game/view";
import { stillOn } from "@/hub/client/useHub";
import { getLibrary } from "@/server/content";
import { hostMove, makePick, playerMove } from "./bot";
import { as, HOST, Sim } from "./sim";

const viewOf = (sim: Sim, id: PlayerId): ClientView => buildView(sim.state, { kind: "player", id }, { version: 1, now: sim.now, presence: sim.allPresent() });

/** Every view one player had in a whole show. */
function evening(seed: number): ClientView[] {
  const sim = new Sim(["Ana", "Bo", "Cy", "Di"], { seed, settings: { mode: "mix", length: "long" }, library: getLibrary() });
  const pick = makePick(seededRng(seed));
  const seen: ClientView[] = [];
  const look = () => seen.push(viewOf(sim, "p1"));
  for (let i = 0; i < 2000 && sim.state.stage !== "done"; i++) {
    look();
    const go = hostMove(buildView(sim.state, { kind: "host" }, { version: 1, now: sim.now, presence: sim.allPresent() }));
    if (go) {
      sim.do(HOST, go);
      continue;
    }
    if (sim.state.round?.kind === "hot") {
      sim.burn();
      continue;
    }
    const { seq } = sim.state;
    for (const id of sim.ids()) {
      for (let n = 0; n < 40 && sim.state.seq === seq; n++) {
        const move = playerMove(viewOf(sim, id), pick);
        if (!move) break;
        sim.do(as(id), move);
        look();
      }
    }
    if (sim.state.seq === seq) sim.do(HOST, { type: "skip", seq });
  }
  return seen;
}

describe("taps on a new question", () => {
  const views = evening(5);

  it("start over with every question, and never in the middle of one", () => {
    const hearts = new Set<string>();
    for (const [i, view] of views.entries()) {
      const key = askKey(view);
      if (!isInputStep(view) || view.round?.kind === "hot") {
        expect(key).toBeNull();
        continue;
      }
      expect(key).not.toBeNull();
      const before = views[i - 1];
      if (before.seq !== view.seq) expect(key).not.toBe(askKey(before));
      else if (key !== askKey(before)) {
        // The one change without a new step: the heart takes the place of the answers.
        expect(view.round).toMatchObject({ kind: "fib", step: "pick" });
        expect(hearts.has(key!)).toBe(false);
        hearts.add(key!);
      }
    }
    expect(hearts.size).toBeGreaterThan(0);
  });
});

describe("Polly's questions", () => {
  const ask = (me: Partial<ClientView["me"]>): ClientView => ({ settings: { ending: "detector", ages: "teens" }, me: { kind: "player", id: "p1", canDrive: false, ...me } }) as ClientView;
  const every = secretsFor("teens").map((q) => q.id);

  it("leaves out what has been on the TV, and keeps everything else in the same order", () => {
    const order = openQuestions(ask({})).map((q) => q.id);
    expect(order.toSorted()).toEqual(every.toSorted());
    const asked = order.slice(0, 3);
    expect(openQuestions(ask({ asked })).map((q) => q.id)).toEqual(order.slice(3));
    expect(openQuestions(ask({ asked, secrets: [order[3]] })).map((q) => q.id)).toEqual(order.slice(4));
  });

  it("comes back to them only when there is nothing else left", () => {
    expect(openQuestions(ask({ asked: every.slice(1) })).map((q) => q.id)).toEqual([every[0]]);
    expect(openQuestions(ask({ asked: every }))).toHaveLength(every.length);
    expect(stillAsking(ask({ asked: every }))).toBe(true);
    expect(stillAsking(ask({ asked: every.slice(3), secrets: every.slice(0, SECRETS_MAX) }))).toBe(false);
  });
});

describe("a tap in a dead spot", () => {
  const show = { room: { moment: 4 }, view: { seq: 12 } } as Screen;
  const table = { room: { moment: 4, table: { step: "7" } }, view: null } as Screen;
  const at = (hub: object, moment?: number) => ({ hub, at: moment }) as RoomAsk;

  it("is kept for as long as its step is on", () => {
    expect(stillOn({ action: { type: "door", choice: "stay", seq: 12 } }, show)).toBe(true);
    expect(stillOn({ action: { type: "door", choice: "stay", seq: 11 } }, show)).toBe(false);
    expect(stillOn({ action: { type: "door", choice: "stay", seq: 12 } }, table)).toBe(false);
    expect(stillOn({ move: {}, step: "7", tag: "a" }, table)).toBe(true);
    expect(stillOn({ move: {}, step: "6", tag: "a" }, table)).toBe(false);
    expect(stillOn({ move: {}, step: "7", tag: "a" }, show)).toBe(false);
    expect(stillOn(at({ do: "vote", game: null }, 4), table)).toBe(true);
    expect(stillOn(at({ do: "vote", game: null }, 3), table)).toBe(false);
  });

  it("is not kept when it belongs to no step, or only says that time is up", () => {
    expect(stillOn({ action: { type: "cheer", e: 1 } }, show)).toBe(false);
    expect(stillOn({ action: { type: "tick", seq: 12 } }, show)).toBe(false);
    expect(stillOn(at({ do: "tick" }, 4), table)).toBe(false);
    expect(stillOn(at({ do: "leave" }), table)).toBe(false);
  });
});

describe("how far the TV is", () => {
  const reveal = evening(5).find((v) => v.stage === "play" && v.round?.step === "reveal")!;
  const total = stepSeconds(reveal)!;
  const now = 1_000_000;
  const left = (seconds: number | null) => ({ ...reveal, deadline: seconds === null ? null : now + seconds * 1000, pausedLeft: null });

  it("follows the clock", () => {
    expect(secondsIn(left(total), now)).toBe(0);
    expect(secondsIn(left(total - 3), now)).toBeCloseTo(3);
    // The TV may hold on to a moment for a few seconds while the host finishes a sentence.
    expect(secondsIn(left(-3), now)).toBeCloseTo(total + 3);
  });

  it("starts over when the TV missed it all, and without a clock", () => {
    expect(secondsIn(left(-7), now)).toBe(0);
    expect(secondsIn(left(null), now)).toBe(0);
  });
});
