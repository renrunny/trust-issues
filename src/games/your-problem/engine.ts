/**
 * Towers: what hangs on the hook, what a drop does to a lean, who gets it next
 * and what a fall is worth. Pure, and nothing in it is a secret, so the rules,
 * the phones and the simulations all use the same numbers.
 *
 * A tower is a pile of trays with one thing on each. All of its physics is one
 * number, the lean, in degrees: minus is left, plus is right.
 */

import { pickOne, shuffle, type Rng } from "@/game/rng";
import type { PlayerId } from "@/hub/contract";
import { clamp } from "@/party/rules";
import { thing, THINGS, type Thing, type Weight } from "./things";

/* ------------------------------------------------------------------ */
/* The numbers to tune (tests/games/your-problem.test.ts guards them)  */
/* ------------------------------------------------------------------ */

/** Drops for everybody. */
export const ROUNDS = 8;
/** A tower that leans further than this when the creaking stops comes down. */
export const LIMIT = 16;
/** How far one point of weight at the very edge of the tray pushes the tower over, in degrees. */
export const PULL = 4;
/** Things with a heavy end count as if they had landed this much further to that side (1 is half a tray). */
export const LOP = 0.3;
/** On its way to the neighbor a tower's lean is multiplied by this, and by a little more for everything in it. */
export const SLIDE = { base: 1.45, each: 0.07 } as const;
/** What somebody who saves a tower takes from whoever sent it. */
export const SAVE = 3;
/** The last drop, and the last slide after it, count this many times. */
export const LAST_TIMES = 2;
/** The hook swings this far to each side. The tray ends at 1, so there is something to miss. */
export const REACH = 1.25;
/** Seconds for one swing there and back: in the first round, and in the last. The train goes faster. */
export const SWING = { first: 2.6, last: 2 } as const;
/**
 * What the two things weigh in the first seven rounds. Everybody gets the same
 * seven pairs, each in another order, so that nobody loses because of the deal.
 */
export const PAIRS: readonly (readonly [Weight, Weight])[] = [
  [1, 1],
  [1, 2],
  [1, 3],
  [2, 2],
  [2, 3],
  [2, 4],
  [3, 4],
];
/** And in the last one, where everything counts double: the same for all. Lots of points, or a steady hand. */
export const LAST_PAIR: readonly [Weight, Weight] = [1, 4];

/* ------------------------------------------------------------------ */
/* Time, in seconds. The rules and the screens both go by these.       */
/* ------------------------------------------------------------------ */

/** How long the hook swings: the first round also has to explain itself. It ends early once everybody has let go. */
export const dropSeconds = (round: number): number => (round === 1 ? 14 : round === 2 ? 10 : 8);
/** Hands off, for taps that are still on their way. Only when somebody hasn't let go. The creaking goes on for SHOW.tip more. */
export const LOCK_SECONDS = 2;

/** From the thumb to the bump, and from the bump until the tower has settled at its new lean. For the phone that dropped it. */
export const FALL_SECONDS = 0.35;
export const LEAN_SECONDS = 0.9;

/** What happens after the drop, on every phone at the same instant. */
export const SHOW = {
  /** Until here every tower creaks and nobody knows. Then they stand or fall. */
  tip: 1.4,
  /** Words and points. */
  tell: 2.3,
  /** The train takes the bend: every tower slides off to the right... */
  slide: 4.2,
  /** ...and has arrived on the next phone. */
  dock: 6,
  end: 6.6,
} as const;

/** The same after the last drop. The train brakes: the towers slide once more, and there is nothing left to save them with. */
export const FINALE = {
  tip: SHOW.tip,
  tell: SHOW.tell,
  slide: SHOW.slide,
  dock: SHOW.dock,
  /** Everything that came in too far over goes at once. */
  fall: 7.4,
  tellFall: 8.4,
  /** The winner, and whoever fetches the peanuts. */
  bow: 10.4,
  end: 13.6,
} as const;

/* ------------------------------------------------------------------ */
/* Things on the hook                                                  */
/* ------------------------------------------------------------------ */

export interface Piece {
  id: string;
  /** Which side its heavy end is on: 1 is right, -1 left. 0 for things that have none. */
  heavy: -1 | 0 | 1;
}
export type Pair = [Piece, Piece];

/** A piece that lies in a tower: `x` is where on its tray, from -1 (left edge) to 1. */
export interface Layer extends Piece {
  x: number;
}

export interface Tower {
  layers: Layer[];
  lean: number;
  /** Who gets the points if it falls on the person who has it now. Null: a fresh tray, or it came from the waiter. */
  from: PlayerId | null;
}

export interface Swing {
  /** Seconds there and back. */
  period: number;
  /** Where it starts, from 0 to 1 of a swing. */
  phase: number;
}

export const freshTower = (): Tower => ({ layers: [], lean: 0, from: null });
export const weightOf = (p: Piece): number => thing(p.id).w;
const tenth = (n: number) => Math.round(n * 10) / 10 || 0;
const milli = (n: number) => Math.round(n * 1000) / 1000 || 0;

/**
 * The whole deal: for each person, a pair for every round. Round by round and
 * from one bag per weight, so that a tower seldom sees the same thing twice.
 * The first round has nothing with a heavy end.
 */
export function deal(ids: readonly PlayerId[], rng: Rng): Record<PlayerId, Pair[]> {
  const weights = ids.map(() => [...shuffle(PAIRS, rng), LAST_PAIR]);
  const bags: Partial<Record<Weight, Thing[]>> = {};
  const draw = (w: Weight, not: string | null, plain: boolean): Piece => {
    const fits = (t: Thing) => t.id !== not && !(plain && t.lop);
    if (!bags[w]?.some(fits)) bags[w] = [...(bags[w] ?? []), ...shuffle(THINGS.filter((t) => t.w === w), rng)];
    const bag = bags[w];
    const [t] = bag.splice(bag.findIndex(fits), 1);
    return { id: t.id, heavy: t.lop ? pickOne([-1, 1] as const, rng) : 0 };
  };
  const out: Record<PlayerId, Pair[]> = Object.fromEntries(ids.map((id) => [id, []]));
  for (let r = 0; r < ROUNDS; r++)
    ids.forEach((id, i) => {
      const [a, b] = shuffle(weights[i][r], rng);
      const first = draw(a, null, r === 0);
      out[id].push([first, draw(b, first.id, r === 0)]);
    });
  return out;
}

/** One swing for the whole bar: all hooks move together. */
export function swingOf(round: number, rng: Rng): Swing {
  return { period: milli(SWING.first + ((SWING.last - SWING.first) * (round - 1)) / (ROUNDS - 1)), phase: milli(rng()) };
}

/** Where the hook hangs `t` seconds into the round: 0 is above the middle of the top tray, 1 above its right edge. */
export const swingAt = (s: Swing, t: number): number => REACH * Math.sin(2 * Math.PI * (t / s.period + s.phase));

/** Where a thing lands that was let go of at that second. A tap after the bell is one at the bell. The phone and the rules both ask here. */
export const letGo = (s: Swing, round: number, at: number): number => milli(swingAt(s, clamp(at, 0, dropSeconds(round))));

/* ------------------------------------------------------------------ */
/* Leaning                                                             */
/* ------------------------------------------------------------------ */

/** What dropping this here adds to the lean, in degrees. */
export const push = (p: Piece, x: number): number => PULL * weightOf(p) * (x + LOP * p.heavy);
/** What the slide makes of a lean. */
export const slid = (lean: number, things: number): number => tenth(lean * (SLIDE.base + SLIDE.each * things));
/** It is coming down, unless somebody pulls it back. */
export const falling = (lean: number): boolean => Math.abs(lean) > LIMIT;

/** What is left on somebody's head at the end: the lightest thing, and the highest of those. It takes its time. */
export const lastDown = (layers: readonly Layer[]): number => layers.reduce((best, l, i) => (weightOf(l) <= weightOf(layers[best]) ? i : best), 0);

export interface Landing {
  /** Past the edge of the tray: it's on the floor, and the tower is as it was. */
  missed: boolean;
  layers: Layer[];
  lean: number;
}

/** The phone that lets go plays this at once; the rules work out the same. */
export function land(tower: Pick<Tower, "layers" | "lean">, piece: Piece, x: number): Landing {
  const at = milli(x);
  if (Math.abs(at) > 1) return { missed: true, layers: tower.layers, lean: tower.lean };
  return { missed: false, layers: [...tower.layers, { ...piece, x: at }], lean: tenth(tower.lean + push(piece, at)) };
}

/**
 * How bad it is, for faces and creaking. Never show the degrees.
 * 0 straight, 1 a lean, 2 fine here but coming down by the time the neighbor
 * has it, 3 the last inch, 4 coming down now.
 */
export function dread({ lean, layers }: Pick<Tower, "lean" | "layers">): 0 | 1 | 2 | 3 | 4 {
  const k = Math.abs(lean) / LIMIT;
  if (k > 1) return 4;
  if (falling(slid(lean, layers.length))) return k > 0.85 ? 3 : 2;
  return k > 0.2 ? 1 : 0;
}

/* ------------------------------------------------------------------ */
/* What a round comes to                                               */
/* ------------------------------------------------------------------ */

/** A thumb: which of the two things, and where on the tray it came down. */
export interface Drop {
  i: 0 | 1;
  x: number;
}

/** What one person's drop came to. */
export interface Outcome {
  /** What was dropped, by them or by the waiter. */
  piece: Piece;
  x: number;
  /**
   * drop: it landed. miss: it went past the tray. waiter: they never let go, so
   * the waiter put the lighter thing down, dead center and for no points.
   * held: they are away, and he straightened the tower as well.
   */
  how: "drop" | "miss" | "waiter" | "held";
  /** Who had sent them this tower. */
  from: PlayerId | null;
  /** It came in past the limit. */
  wasFalling: boolean;
  /** What stood there when the creaking stopped: this is the tower that falls or stands. */
  layers: Layer[];
  lean: number;
  fell: boolean;
  /** They let go of something, and a tower that was coming down stands. */
  saved: boolean;
  /** For the thing they dropped. 0 if it fell, missed, or was the waiter's. */
  points: number;
  /** Taken from whoever sent it, for the save. Less than SAVE if they didn't have that many. */
  took: number;
  /** For whoever sent it, if it fell: one for each thing. 0 if nobody sent it. */
  paid: number;
}

/** After the last slide: what became of the tower that came to rest in front of somebody. */
export interface LastFall {
  from: PlayerId | null;
  /** They are away: the waiter catches it, and nobody gets anything. `lean` is what is left when he has it. */
  held: boolean;
  layers: Layer[];
  lean: number;
  fell: boolean;
  paid: number;
}

export interface Show {
  /** What this round's points were multiplied by. */
  times: number;
  row: PlayerId[];
  outcomes: Record<PlayerId, Outcome>;
  /** The tower in front of each person once the slide is over. */
  next: Record<PlayerId, Tower>;
  /** Only after the last drop. */
  finale: Record<PlayerId, LastFall> | null;
  /** All that each person won or lost in this show. */
  gained: Record<PlayerId, number>;
}

/** Who gets your tower. Beyond the right end of the bar comes the left end. */
export const rightOf = (row: readonly PlayerId[], id: PlayerId): PlayerId => row[(row.indexOf(id) + 1) % row.length];
export const leftOf = (row: readonly PlayerId[], id: PlayerId): PlayerId => row[(row.indexOf(id) + row.length - 1) % row.length];

export interface Round {
  round: number;
  row: readonly PlayerId[];
  towers: Readonly<Record<PlayerId, Tower>>;
  /** Everybody's two things. */
  hands: Readonly<Record<PlayerId, Pair>>;
  drops: Readonly<Record<PlayerId, Drop>>;
  away: readonly PlayerId[];
  /** Before this round. Nobody can lose more than they have. */
  scores: Readonly<Record<PlayerId, number>>;
}

/** Everything the show will show, worked out once. */
export function resolve({ round, row, towers, hands, drops, away, scores }: Round): Show {
  const times = round >= ROUNDS ? LAST_TIMES : 1;
  const gained: Record<PlayerId, number> = Object.fromEntries(row.map((id) => [id, 0]));
  const here = (id: PlayerId | null): id is PlayerId => id !== null && row.includes(id);
  const outcomes: Record<PlayerId, Outcome> = {};
  const next: Record<PlayerId, Tower> = {};

  for (const id of row) {
    const tower = towers[id];
    const wasFalling = falling(tower.lean);
    const drop = drops[id];
    const held = !drop && away.includes(id);
    const piece = hands[id][drop ? drop.i : weightOf(hands[id][0]) <= weightOf(hands[id][1]) ? 0 : 1];
    const x = drop ? milli(drop.x) : 0;
    const by: Landing = drop ? land(tower, piece, x) : { missed: false, layers: [...tower.layers, { ...piece, x: 0 }], lean: held ? 0 : tower.lean };
    const fell = falling(by.lean);
    const saved = !!drop && wasFalling && !fell;
    const from = here(tower.from) ? tower.from : null;
    const points = drop && !by.missed && !fell ? weightOf(piece) * times : 0;
    const took = saved && from ? Math.min(SAVE * times, scores[from] ?? 0) : 0;
    const paid = fell && from ? by.layers.length * times : 0;
    outcomes[id] = { piece, x, how: drop ? (by.missed ? "miss" : "drop") : held ? "held" : "waiter", from, wasFalling, layers: by.layers, lean: by.lean, fell, saved, points, took, paid };
    gained[id] += points + took;
    if (from) gained[from] += paid - took;
  }

  for (const id of row) {
    const out = outcomes[id];
    // The waiter is nobody's enemy: what he put down was not sent by anybody.
    const from = drops[id] ? id : null;
    next[rightOf(row, id)] = out.fell ? { ...freshTower(), from } : { layers: out.layers, lean: slid(out.lean, out.layers.length), from };
  }

  let finale: Show["finale"] = null;
  if (round >= ROUNDS) {
    finale = {};
    for (const id of row) {
      const { layers, lean, from } = next[id];
      const held = outcomes[id].how === "held";
      const fell = !held && falling(lean);
      const paid = fell && from ? layers.length * times : 0;
      finale[id] = { from, held, layers, lean: held ? 0 : lean, fell, paid };
      if (from) gained[from] += paid;
    }
  }
  return { times, row: [...row], outcomes, next, finale, gained };
}

/* ------------------------------------------------------------------ */
/* What a tower looks like                                             */
/* ------------------------------------------------------------------ */

/** How thick a tray is, where half a tray is 1. */
export const TRAY = 0.1;
/** The bottom tray only turns this much of the lean; the top one all of it. */
const FOOT = 0.25;

export interface Spot {
  /** From the middle of the bottom tray. `y` goes up. Half a tray is 1. */
  x: number;
  y: number;
  /** In degrees, clockwise. */
  turn: number;
}

export interface Pose {
  /** Where each thing stands: the middle of its foot. */
  things: Spot[];
  /** The middle of each tray's upper side, from the bottom one (always there) to the one on top. The next thing lands on the last. */
  trays: Spot[];
}

/**
 * Where to draw everything. The same layers and the same lean give the same
 * picture on every phone, so a tower looks the same before and after it has
 * crossed over. Feed it any lean on the way from one to the other.
 */
export function poseOf(layers: readonly Layer[], lean: number): Pose {
  const n = layers.length;
  const turnAt = (i: number) => lean * (n === 0 ? 1 : FOOT + ((1 - FOOT) * i) / n);
  const trays: Spot[] = [{ x: 0, y: 0, turn: turnAt(0) }];
  const things: Spot[] = [];
  layers.forEach((l, i) => {
    const { x, y, turn } = trays[i];
    const a = (turn * Math.PI) / 180;
    things.push({ x: x + l.x * Math.cos(a), y: y - l.x * Math.sin(a), turn });
    const up = thing(l.id).tall + TRAY;
    trays.push({ x: x + up * Math.sin(a), y: y + up * Math.cos(a), turn: turnAt(i + 1) });
  });
  return { things, trays };
}
