/** Plays whole games through the hub's own table code, with no server and no browser. */

import { seededRng, type Rng } from "@/game/rng";
import type { GameMeta, GameRules, Options, PlayerId } from "@/hub/contract";
import {
  joinTable,
  leaveTable,
  moveAt,
  skipAt,
  pauseTable,
  resumeAt,
  startTable,
  tickAt,
  viewTable,
  wakeAt,
  type Person,
  type TableCtx,
  type TableState,
  type TableWire,
  infoOf,
} from "@/hub/table";
import { fullOptions } from "@/games/registry";

/* eslint-disable @typescript-eslint/no-explicit-any */
export type AnyRules = GameRules<any, any, any>;

const NAMES = ["Ana", "Bo", "Cy", "Dee", "Eli", "Fay", "Gus", "Hal", "Ivy", "Jo", "Kit", "Lou"];

/** One game at one table, with a clock you control. */
export class TestTable {
  now = 1_700_000_000_000;
  rng: Rng;
  people: Person[];
  presence: Record<PlayerId, number> = {};
  table: TableState;
  /** Everybody marked asleep stops checking in. */
  asleep = new Set<PlayerId>();
  moves = 0;
  steps: string[] = [];

  constructor(
    public meta: GameMeta,
    public rules: AnyRules,
    opts: { people: number; bots?: number; seed?: number; options?: Options; gameNo?: number; /** On phones alone, without a TV. */ pocket?: boolean },
  ) {
    this.rng = seededRng(opts.seed ?? 1);
    this.people = Array.from({ length: opts.people }, (_, i) => ({ id: `p${i + 1}`, name: NAMES[i % NAMES.length], avatar: i, gone: false }));
    const bots = opts.bots ?? Math.max(0, (meta.players.fillTo ?? 0) - opts.people);
    const seats: TableState["seats"] = [
      ...this.people.map((p) => ({ id: p.id })),
      ...Array.from({ length: bots }, (_, i) => ({ id: `b${i + 1}`, bot: { name: `Bot ${i + 1}`, avatar: 20 + i } })),
    ];
    const { table } = startTable(
      rules,
      { gameId: meta.id, no: opts.gameNo ?? 1, seats, options: { ...fullOptions(meta, undefined), ...opts.options }, ...(opts.pocket ? { pocket: true as const } : {}) },
      this.ctx(),
    );
    this.table = table;
    this.keep();
  }

  ctx(): TableCtx {
    for (const p of this.people) if (!this.asleep.has(p.id) && !p.gone) this.presence[p.id] = this.now;
    return { now: this.now, rng: this.rng, people: this.people, presence: this.presence, pace: 1, seen: {} };
  }

  /** Everything passes through JSON, exactly as it does on its way to the database. */
  private keep(): void {
    const copy = JSON.parse(JSON.stringify(this.table)) as TableState;
    if (JSON.stringify(copy.state) !== JSON.stringify(this.table.state)) throw new Error("the state does not survive JSON");
    this.table = copy;
    const step = this.rules.step(this.table.state);
    if (this.steps.at(-1) !== step) this.steps.push(step);
  }

  view(me: PlayerId | null): TableWire {
    return viewTable(this.table, this.rules, this.meta, me, this.ctx());
  }

  get step(): string {
    return this.rules.step(this.table.state);
  }

  get over(): boolean {
    return this.table.results !== null;
  }

  /** Sends a move for a person. Throws if it is turned away, unless `quiet`. */
  move(me: PlayerId, move: unknown, opts: { step?: string; tag?: string; quiet?: boolean } = {}) {
    const res = moveAt(this.table, this.rules, me, { step: opts.step ?? this.step, move, tag: opts.tag }, this.ctx());
    if (res.ok) {
      this.table = res.table;
      this.moves++;
      this.keep();
    } else if (!opts.quiet) throw new Error(`${me} was turned away: ${res.message} (${JSON.stringify(move)} at ${this.step})`);
    return res;
  }

  skip(): void {
    const res = skipAt(this.table, this.rules, this.step, this.ctx());
    if (res.ok) {
      this.table = res.table;
      this.keep();
    }
  }

  /** The host presses Pause, and after `ms` Resume. */
  pause(ms = 60_000): void {
    this.table = pauseTable(this.table, this.now);
    this.now += ms;
    this.table = resumeAt(this.table, this.rules, this.ctx());
    this.keep();
  }

  /** Lets time pass until the next thing happens by itself. False if nothing ever would. */
  pass(): boolean {
    const clock = this.table.clock?.at ?? null;
    const wake = wakeAt(this.table, this.rules, this.meta, this.ctx());
    const next = clock === null ? wake : wake === null ? clock : Math.min(clock, wake);
    if (next === null) return false;
    this.now = Math.max(this.now + 1, next);
    const res = tickAt(this.table, this.rules, this.meta, this.ctx());
    if (res.ok) {
      this.table = res.table;
      this.keep();
    }
    return true;
  }

  leave(id: PlayerId): void {
    const p = this.people.find((x) => x.id === id)!;
    p.gone = true;
    this.table = leaveTable(this.table, this.rules, p, this.ctx()).table;
    this.keep();
  }

  arrive(id: PlayerId, name = "Late"): void {
    this.people.push({ id, name, avatar: 9, gone: false });
    this.table = joinTable(this.table, this.rules, id, this.ctx()).table;
    this.keep();
  }

  /** What the hub tells bot() and view(). */
  info() {
    return infoOf(this.table, this.ctx());
  }

  /** Has every waiting person who is awake answer with bot(). Returns how many did. */
  answer(): number {
    let n = 0;
    const step = this.step;
    for (const id of this.rules.waiting(this.table.state)) {
      const p = this.people.find((x) => x.id === id);
      if (!p || p.gone || this.asleep.has(id)) continue;
      if (this.over || this.step !== step || !this.rules.waiting(this.table.state).includes(id)) break;
      const wire = this.view(id);
      const move = this.rules.bot(wire.view, id, this.rng, this.info());
      if (move === null) continue;
      this.now += 700;
      this.move(id, move);
      n++;
    }
    return n;
  }

  /** Plays to the end. */
  play(limit = 6000): this {
    for (let i = 0; i < limit && !this.over; i++) {
      if (this.answer() === 0 && !this.pass()) throw new Error(`stuck at ${this.step}: nobody can move and no clock is running`);
    }
    if (!this.over) throw new Error(`no end after ${limit} turns (at ${this.step})`);
    return this;
  }
}
