/**
 * A living room is not a test script. People join late, leave in the middle of
 * their turn, tap twice, tap on a screen that is already gone, and let their
 * phones fall asleep. These shows are played by phones that do all of that at
 * random, and check that the show always gets to its end in one piece.
 */

import { describe, expect, it } from "vitest";
import { activePlayers } from "@/game/engine";
import { seededRng } from "@/game/rng";
import type { Action, Actor, ClientView, GameState, PlayerId, Settings } from "@/game/types";
import { buildView } from "@/game/view";
import { makePick, playerMove } from "./bot";
import { as, HOST, Sim } from "./sim";

const presenceOf = (s: Sim) => Object.fromEntries(s.state.players.map((p) => [p.id, s.asleep.has(p.id) ? s.now - 60_000 : s.now]));
const viewFor = (s: Sim, viewer: Actor | { kind: "none" }): ClientView => buildView(s.state, viewer as never, { version: 1, now: s.now, presence: presenceOf(s) });

/** Something a phone might send by accident, or somebody with a laptop on purpose. */
function nonsense(s: Sim, rand: () => number): Action {
  const pick = makePick(rand);
  const ids = [...s.state.players.map((p) => p.id), "p99"];
  const seq = s.state.seq - (rand() < 0.4 ? 1 : 0);
  const target = pick(ids);
  return pick<Action>([
    { type: "pick", seq, option: pick(["a", "b", "z"]) },
    { type: "like", seq, option: "a" },
    { type: "lie", seq, text: pick(["", " ", "Truth1", "a".repeat(400), "ok"]) },
    { type: "borrow", seq },
    { type: "borrow", seq, choice: pick([0, 1, 2, 7]) },
    { type: "ratVote", seq, target },
    { type: "read", seq, own: pick([-1, 0, 3, 99]), guess: 2 },
    { type: "trust", seq, target },
    { type: "answer", seq, choice: pick([0, 9]) },
    { type: "dilemma", seq, choice: pick(["share", "home", "3", target, "cake"]) },
    { type: "memo", seq, text: "hm" },
    { type: "memoVote", seq, target },
    { type: "joke", seq, text: "one two three four" },
    { type: "faceVote", seq, option: "b" },
    { type: "faceGuess", seq, target },
    { type: "door", seq, choice: pick(["stay", "run"]) },
    { type: "sort", seq, answers: pick([[], [0, 1, 0], Array.from({ length: 60 }, () => 1)]) },
    { type: "throw", seq, pass: pick([0, 1, 5]), target },
    { type: "hide", seq, at: pick([0, 5, 17]), say: 1 },
    { type: "seek", seq, spot: pick([0, 3, -2]) },
    { type: "pitch", seq, text: "yes" },
    { type: "take", seq, target },
    { type: "swear", seq, truth: true },
    { type: "call", seq, truth: false },
    { type: "cheer", e: pick([0, 5, 42]) },
    { type: "secret", id: "nope", value: 1 },
    { type: "avatar", index: pick([3, 31, 900]) },
    { type: "prophecy", seq, target },
    { type: "gotit", seq },
    { type: "tick", seq },
    { type: "next", seq },
    { type: "kick", pid: target },
    { type: "abort" },
  ]);
}

/** What has to be true of a room at any moment. */
function healthy(state: GameState, where: string): void {
  const json = JSON.stringify(state);
  // NaN and Infinity turn into null on their way to the database.
  for (const p of state.players) expect(Number.isInteger(p.score), `${where}: score of ${p.id} is ${p.score}`).toBe(true);
  expect(JSON.parse(json), where).toEqual(JSON.parse(JSON.stringify(JSON.parse(json))));
  if (state.stage === "play" || state.stage === "finale") expect(state.pausedLeft !== null || state.deadline !== null, `${where}: the clock has stopped in ${state.stage}`).toBe(true);
}

interface Night {
  seed: number;
  players: number;
  settings: Partial<Settings>;
}

function play({ seed, players, settings }: Night): { s: Sim; idle: PlayerId; steps: number } {
  const rand = seededRng(seed * 7919 + 13);
  const pick = makePick(rand);
  const s = new Sim(players, { seed, settings });
  // The first one never touches their phone after joining.
  const idle = s.ids()[0];
  s.host({ type: "start" });
  let joined = players;
  let steps = 0;
  for (; steps < 12_000 && s.state.stage !== "done"; steps++) {
    const where = `seed ${seed}, step ${steps}, ${s.state.stage} ${s.state.round?.kind ?? ""} ${s.state.round?.step ?? ""}`;
    const roll = rand();
    const people = s.ids();
    const awake = people.filter((id) => id !== idle);
    if (roll < 0.004 && joined < 14) {
      try {
        s.join(`Late ${++joined}`);
      } catch {
        // The room is full.
      }
    } else if (roll < 0.007 && awake.length > 3) s.try(rand() < 0.5 ? HOST : as(pick(awake)), rand() < 0.5 ? { type: "kick", pid: pick(awake) } : { type: "leave" });
    else if (roll < 0.03) {
      const id = pick(awake);
      if (s.asleep.has(id)) s.asleep.delete(id);
      else s.asleep.add(id);
    } else if (roll < 0.05) s.try(HOST, { type: s.state.pausedLeft === null ? "pause" : "resume", seq: s.state.seq });
    else if (roll < 0.06) s.try(HOST, { type: pick(["skip", "extend"] as const), seq: s.state.seq });
    else if (roll < 0.25) {
      const from = rand() < 0.9 ? as(pick(awake)) : as("p99");
      const action = nonsense(s, rand);
      const before = s.state;
      const res = s.try(from, action);
      if (!res.ok) expect(s.state, `${where}: a refused ${action.type} changed the room`).toBe(before);
    } else if (roll < 0.8) {
      const id = pick(awake);
      const move = s.asleep.has(id) ? null : playerMove(viewFor(s, as(id)), pick);
      if (move) {
        const res = s.try(as(id), move);
        if (!res.ok) expect(["too_close", "invalid", "stale", "not_now"], `${where}: ${move.type} refused with ${res.code} ${res.message}`).toContain(res.code);
      }
    } else {
      s.wait(500 + rand() * 9000);
      if (s.state.pausedLeft !== null) s.try(HOST, { type: "resume", seq: s.state.seq });
      if (s.state.deadline !== null && s.now > s.state.deadline) s.try(HOST, { type: "tick", seq: s.state.seq });
      // Without hands-free there is nobody but the host to turn the page.
      if (s.state.deadline === null) s.try(HOST, { type: "next", seq: s.state.seq });
    }
    if (steps % 10 === 0) healthy(s.state, where);
    if (steps % 40 === 0) {
      for (const viewer of [HOST, { kind: "none" } as const, ...s.state.players.map((p) => as(p.id))]) {
        expect(JSON.stringify(viewFor(s, viewer)), where).not.toContain("undefined");
      }
    }
  }
  return { s, idle, steps };
}

describe("chaos", () => {
  const nights: Night[] = [
    ...Array.from({ length: 8 }, (_, i) => ({ seed: 100 + i, players: 3 + (i % 8), settings: { length: (["short", "full", "long"] as const)[i % 3] } })),
    ...Array.from({ length: 4 }, (_, i) => ({ seed: 200 + i, players: 4 + i, settings: { length: "full" as const, ages: "kids" as const } })),
    ...Array.from({ length: 4 }, (_, i) => ({ seed: 300 + i, players: 5 + i, settings: { length: "full" as const, ending: "last" as const, streak: 1 + i } })),
  ];
  it.each(nights)("survives seed $seed with $players phones", { timeout: 60_000 }, (night) => {
    const { s, idle } = play(night);
    expect(s.state.stage).toBe("done");
    const me = s.state.players.find((p) => p.id === idle)!;
    if (!me.gone) expect(me.score, "a phone that does nothing scores nothing").toBe(0);
    expect(activePlayers(s.state).length).toBeGreaterThanOrEqual(1);
    const host = viewFor(s, HOST);
    expect(host.players.length).toBeGreaterThan(0);
  });
});
