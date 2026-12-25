/**
 * Euchre as the hub plays it: clocks, moments that wait for nobody, "deal the
 * next hand", and what each phone is told while they pass.
 */

import { describe, expect, it } from "vitest";
import { seededRng } from "@/game/rng";
import type { Options, Seat as Chair, Table } from "@/hub/contract";
import { isRefusal } from "@/hub/contract";
import meta from "@/games/euchre/meta";
import rules, { type State } from "@/games/euchre/rules";

const DEFAULTS: Options = Object.fromEntries((meta.options ?? []).map((o) => [o.key, o.default]));

function sit(over: { bots?: number[]; asleep?: number[]; gone?: number[]; options?: Options; seed?: number } = {}) {
  let timer: number | null | undefined;
  const seats: Chair[] = ["Ana", "Bo", "Cy", "Di"].map((name, i) => ({
    id: `p${i}`,
    name,
    avatar: i,
    bot: !!over.bots?.includes(i),
    connected: !over.asleep?.includes(i),
    gone: !!over.gone?.includes(i),
  }));
  const table: Table = {
    now: 1_000_000,
    rng: seededRng(over.seed ?? 7),
    seats,
    options: { ...DEFAULTS, ...over.options },
    gameNo: 1,
    seen: {},
    clock: null,
    markSeen() {},
    timer(seconds) {
      timer = seconds;
    },
  };
  let state = rules.start(table);
  const waiting = () => rules.waiting(state);
  const api = {
    table,
    seats,
    get state() {
      return state;
    },
    /** What the game last did to the clock, or undefined if it left it alone. */
    get timer() {
      return timer;
    },
    waiting,
    view: (i: number | null) => rules.view(structuredClone(state), i === null ? null : `p${i}`, table),
    move(i: number, move: Parameters<typeof rules.move>[2]) {
      timer = undefined;
      const next = rules.move(structuredClone(state), `p${i}`, move, table);
      if (isRefusal(next)) return next.refused;
      state = next as State;
      return null;
    },
    tick() {
      timer = undefined;
      state = rules.timeout(structuredClone(state), table);
    },
    /** Plays by the clock alone until something is true. */
    until(test: (s: State) => boolean) {
      for (let i = 0; i < 3000 && !test(state); i++) api.tick();
      expect(test(state)).toBe(true);
      return api;
    },
  };
  return api;
}

describe("the clock", () => {
  it("gives people the time the host picked, and computer players none", () => {
    for (const clock of [20, 45]) {
      const t = sit({ options: { clock } }).until((s) => s.game.phase === "order");
      expect(t.timer).toBe(clock);
    }
    expect(sit({ options: { clock: 0 } }).until((s) => s.game.phase === "order").timer).toBe(null);
    expect(sit({ bots: [0, 1, 2, 3] }).until((s) => s.game.phase === "order").timer).toBe(null);
  });

  it("starts a new clock for every decision", () => {
    const t = sit().until((s) => s.game.phase === "play" && !s.announcing);
    const first = t.state.game.turn;
    t.tick();
    expect(t.state.game.turn).not.toBe(first);
    expect(t.timer).toBe(45);
  });

  it("hurries when everyone has one card left", () => {
    expect(sit().until((s) => s.game.phase === "play" && s.game.tricks.length === 4).timer).toBeLessThanOrEqual(6);
  });

  it("never leaves the table without a clock while nobody has to decide anything", () => {
    const t = sit({ options: { clock: 0 } });
    for (let i = 0; i < 3000 && t.state.game.phase !== "over"; i++) {
      if (t.waiting().length === 0) expect(t.timer, t.state.game.phase).toBeGreaterThan(0);
      t.tick();
    }
    expect(t.state.game.phase).toBe("over");
    expect(t.timer).toBe(null);
  });
});

describe("the moment after trump is settled", () => {
  const t = sit().until((s) => s.announcing);

  it("waits for nobody, and nobody can play yet", () => {
    expect(t.waiting()).toEqual([]);
    expect(t.view(null).turn).toBe(null);
    for (const i of [0, 1, 2, 3]) {
      expect(t.view(i).me!.can).toBe(null);
      expect(t.move(i, { t: "play", card: t.state.game.hands[i][0] })).toBe("One moment.");
    }
  });

  it("has its own step, so a card sent early doesn't count later", () => {
    const step = rules.step(t.state);
    t.tick();
    expect(rules.step(t.state)).not.toBe(step);
    expect(t.state.announcing).toBe(false);
    expect(t.waiting()).toHaveLength(1);
  });
});

describe("between two hands", () => {
  const result = (over?: Parameters<typeof sit>[0]) => sit(over).until((s) => s.game.phase === "result");

  it("deals as soon as everyone at the table has said so", () => {
    const t = result();
    const { hand } = t.state.game;
    for (const i of [0, 1, 2]) expect(t.move(i, { t: "ready" })).toBe(null);
    expect(t.move(1, { t: "ready" })).toBe(null);
    expect(t.state.game.phase).toBe("result");
    expect(t.view(null).ready).toEqual([0, 1, 2]);
    // Saying so must not start the clock again.
    expect(t.timer).toBe(undefined);
    expect(t.move(3, { t: "ready" })).toBe(null);
    expect(t.state.game).toMatchObject({ phase: "deal", hand: hand + 1 });
    expect(t.state.ready).toEqual([]);
  });

  it("doesn't wait for computers, sleepers or people who left", () => {
    const t = result({ bots: [1], asleep: [2], gone: [3] });
    expect(t.move(0, { t: "ready" })).toBe(null);
    expect(t.state.game.phase).toBe("deal");
  });

  it("deals by itself if nobody says anything", () => {
    const t = result();
    t.tick();
    expect(t.state.game.phase).toBe("deal");
  });

  it("has nothing to be ready for at any other time", () => {
    const t = sit().until((s) => s.game.phase === "order");
    expect(t.move(0, { t: "ready" })).toMatch(/already out/);
  });
});

describe("who gets told what", () => {
  it("shows a stranger the table and no hand", () => {
    const t = sit().until((s) => s.game.phase === "play");
    const stranger = rules.view(structuredClone(t.state), "p9", t.table);
    expect(stranger.me).toBe(null);
    expect(JSON.stringify(stranger)).toBe(JSON.stringify(t.view(null)));
    expect(rules.move(structuredClone(t.state), "p9", { t: "pass" }, t.table)).toMatchObject({ refused: expect.stringMatching(/chair/) });
  });

  it("turns nonsense away before it gets to the rules", () => {
    for (const bad of [{ t: "play" }, { t: "play", card: "1S" }, { t: "name", suit: "N" }, { t: "deal" }, null, "pass", { t: "order", alone: "yes" }]) {
      expect(rules.moves.safeParse(bad).success, JSON.stringify(bad)).toBe(false);
    }
  });
});

describe("the end", () => {
  it.each([5, 10, 15])("stops at %i and puts partners in the same place", (target) => {
    const t = sit({ options: { target }, seed: target }).until((s) => s.game.phase === "over");
    const results = rules.results(t.state, t.seats)!;
    const winners = results.places.filter((p) => p.place === 1);
    expect(winners).toHaveLength(2);
    expect(Math.abs(Number(winners[0].id[1]) - Number(winners[1].id[1]))).toBe(2);
    expect(winners[0].score).toBeGreaterThanOrEqual(target);
    expect(results.places.filter((p) => p.place === 2).every((p) => p.score! < target)).toBe(true);
    expect(results.headline).toMatch(/^(Ana and Cy|Bo and Di) win, \d+ to \d+$/);
  });

  it("has no results before that", () => {
    expect(rules.results(sit().until((s) => s.game.phase === "result").state, sit().seats)).toBe(null);
  });
});
