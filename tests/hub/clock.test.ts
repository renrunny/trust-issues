/** The clock as the rules see it, and running points. */

import { describe, expect, it } from "vitest";
import { z } from "zod";
import { defineRules, type ClockInfo, type GameMeta, type Table } from "@/hub/contract";
import { seededRng } from "@/game/rng";
import { extendTable, leaveTable, moveAt, pauseTable, resumeTable, startTable, tickAt, viewTable, type TableCtx } from "@/hub/table";

interface State {
  opts: { hidden?: boolean; steady?: boolean; quiet?: boolean };
  heard: (ClockInfo | null)[];
}

const meta = { id: "test", players: { min: 1, max: 4 } } as GameMeta;

function rules(opts: State["opts"]) {
  return defineRules<State, { type: "ask" }, { clock: ClockInfo | null }>({
    moves: z.object({ type: z.literal("ask") }),
    start(table: Table) {
      table.timer(40, opts);
      return { opts, heard: [table.clock] };
    },
    move(s, _me, _m, table) {
      s.heard.push(table.clock);
      return s;
    },
    timeout(s, table) {
      s.heard.push(table.clock);
      return s;
    },
    view: (_s, _me, table) => ({ clock: table.clock }),
    step: () => "go",
    waiting: () => [],
    scores: () => ({ p1: 12 }),
    results: () => null,
    bot: () => null,
  }) as never;
}

const at = (now: number, pace = 1): TableCtx => ({ now, rng: seededRng(1), pace, presence: { p1: now }, people: [{ id: "p1", name: "Ana", avatar: 0, gone: false }] });
const open = (opts: State["opts"], pace = 1) => startTable(rules(opts), { gameId: "test", no: 1, seats: [{ id: "p1" }], options: {} }, at(1000, pace)).table;
const heard = (t: { state: unknown }) => (t.state as State).heard;

describe("the clock in the rules", () => {
  it("says how long it has been going, without the pauses", () => {
    const r = rules({});
    let t = open({});
    expect(heard(t)).toEqual([null]);
    t = resumeTable(pauseTable(t, 11_000), 71_000);
    const res = moveAt(t, r, "p1", { step: "go", move: { type: "ask" } }, at(76_000));
    expect(res.ok && heard(res.table).at(-1)).toEqual({ elapsed: 15, total: 40, steady: false });
  });

  it("stands still while paused", () => {
    const t = pauseTable(open({}), 11_000);
    expect((viewTable(t, rules({}), meta, "p1", at(500_000)).view as { clock: ClockInfo }).clock.elapsed).toBe(10);
  });

  it("starts afresh from the end of a pause in which somebody left", () => {
    // On a change of company this game gives the next player twenty seconds.
    const r = { ...(rules({}) as object), roster: (s: State, table: Table) => (table.timer(20), s) } as never;
    const paused = pauseTable(open({}), 6000);
    const { table } = leaveTable(paused, r, { id: "p1", name: "Ana", avatar: 0, gone: true }, at(306_000));
    expect(viewTable(table, r, meta, null, at(306_000)).clock?.deadline).toBe(326_000);
    expect(resumeTable(table, 316_000).clock?.at).toBe(336_000);
  });

  it("is stretched and extended as a deadline, but never as a timeline", () => {
    expect(extendTable(open({}, 1.5), 15).clock?.total).toBe(75_000);
    const steady = open({ steady: true }, 1.5);
    expect(steady.clock?.total).toBe(40_000);
    expect(extendTable(steady, 15)).toBe(steady);
    expect(viewTable(steady, rules({ steady: true }), meta, "p1", at(2000)).clock).toEqual({ deadline: 41_000, total: 40_000, steady: true });
  });

  it("tells the TV not to tick aloud while the room listens, also with extra time on it", () => {
    const on = (t: Parameters<typeof viewTable>[0]) => viewTable(t, rules({ quiet: true }), meta, null, at(2000)).clock;
    const listening = open({ quiet: true });
    expect(on(listening)).toEqual({ deadline: 41_000, total: 40_000, quiet: true });
    expect(on(extendTable(listening, 15))).toEqual({ deadline: 56_000, total: 55_000, quiet: true });
    expect(on(open({}))).not.toHaveProperty("quiet");
  });

  it("gives no extra time to a breath after the last answer, however slow the room likes it", () => {
    // Ana answers, and a moment later the page turns by itself.
    const answered = (seconds: number, waiting: string[] = []) => {
      const r = { ...(rules({}) as object), waiting: () => waiting, move: (s: State, _me: string, _m: unknown, table: Table) => (table.timer(seconds), s) } as never;
      const res = moveAt(open({}), r, "p1", { step: "go", move: { type: "ask" } }, at(11_000, 1.5));
      return res.ok ? res.table : null!;
    };
    const breath = answered(4);
    expect(breath.clock).toMatchObject({ total: 6000, breath: true });
    expect(extendTable(breath, 15)).toBe(breath);
    expect(extendTable(answered(5), 15).clock?.total).toBe(22_500);
    // The same few seconds while Bo is still being asked are his to think, and to be given more of.
    expect(extendTable(answered(4, ["p2"]), 15).clock?.total).toBe(21_000);
  });

  it("gives everybody who was there before a pause the time to wake their phone after it", () => {
    const seen = (last: number, now: number, t = resumeTable(pauseTable(open({}), 60_000), 360_000)) =>
      viewTable(t, rules({}), meta, null, { ...at(now), presence: { p1: last } }).seats[0].connected;
    expect(seen(58_000, 361_000)).toBe(true);
    expect(seen(58_000, 374_000)).toBe(true);
    expect(seen(58_000, 376_000)).toBe(false);
    expect(seen(375_000, 376_000)).toBe(true);
    // Had gone dark before.
    expect(seen(30_000, 361_000)).toBe(false);
    expect(seen(58_000, 361_000, pauseTable(open({}), 60_000))).toBe(false);
  });

  it("goes back a few seconds after a pause if the game asks for it, but not to before the clock began", () => {
    const paused = pauseTable(open({}), 11_000);
    expect(resumeTable(paused, 71_000).clock?.at).toBe(101_000);
    const back = resumeTable(paused, 71_000, 3);
    expect(back.clock).toEqual({ at: 104_000, total: 40_000 });
    expect(resumeTable(paused, 71_000, 99).clock?.at).toBe(111_000);
    expect(resumeTable(pauseTable({ ...open({}), clock: null }, 11_000), 71_000, 3).clock).toBeNull();
  });

  it("hands timeout() the clock that ran out", () => {
    const res = tickAt(open({}), rules({}), meta, at(41_000));
    expect(res.ok && heard(res.table).at(-1)).toEqual({ elapsed: 40, total: 40, steady: false });
  });

  it("doesn't end a last second early for a phone that still waits for the clock before it", () => {
    // Runs out at 41 seconds. A screen's own clock may be a little fast.
    const asked = (now: number, due?: number) => {
      const res = tickAt(open({}), rules({}), meta, at(now), due);
      return res.ok && res.changed;
    };
    expect(asked(40_700, 41_000)).toBe(true);
    expect(asked(40_700, 40_000)).toBe(false);
    expect(asked(40_999, 40_000)).toBe(false);
    expect(asked(41_000, 40_000)).toBe(true);
    // Left open since before this was sent along.
    expect(asked(40_700)).toBe(true);
    expect(asked(40_500, 41_000)).toBe(false);
  });

  it("keeps a hidden clock from every screen", () => {
    const wire = viewTable(open({ hidden: true }), rules({ hidden: true }), meta, "p1", at(5000));
    expect(wire.clock).toBeNull();
    expect(wire.fuse).toBe(true);
    expect(wire.view).toEqual({ clock: null });
    expect(JSON.stringify(wire)).not.toContain("40");
  });

  it("puts running points on the seats", () => {
    expect(viewTable(open({}), rules({}), meta, null, at(2000)).seats[0].score).toBe(12);
  });
});
