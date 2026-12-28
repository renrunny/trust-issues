/**
 * There's a Pie Coming: what is in the air, what lands, and what that is worth.
 * Pure, so that the rules, the screens, the tests and the simulations agree.
 *
 * Two things are here because the game breaks without them. Simulated people
 * played it both ways, two to eight at a table (tests/games/pie.test.ts keeps
 * a small version of that).
 *
 * - Nobody's knees can duck twice in a row. Without that, ducking for as long
 *   as something is up there wins one and a half times its share with two, three
 *   or four people, and needs no thinking.
 * - A frozen pie takes two, three or four rounds. If it always took three,
 *   whoever can count to three would know the round: with two players one in
 *   ten would hit.
 *
 * Everybody owns one cream and one frozen pie, and has each back when it has
 * landed. That is no rule that anybody has to be told: there are two pies in
 * the picture, and one of them is up there. There is no limit to what can hang
 * over one head. One duck is good for all of it, and knees see to the rest.
 */

import { randInt, type Rng } from "@/game/rng";
import type { PlayerId } from "@/hub/contract";
import type { Scores } from "@/party/rules";

/* ------------------------------------------------------------------ */
/* The numbers                                                          */
/* ------------------------------------------------------------------ */

export const ROUNDS = 8;
/** A snack eaten in peace. */
export const SNACK = 3;
/** For ducking when something lands, however many pies that was. */
export const DODGE = 3;
/** For whoever threw it. */
export const HIT: Readonly<Record<Kind, number>> = { cream: 4, frozen: 7 };
/** How many rounds later it lands. One of these, all equally likely. */
const FLIGHTS: Readonly<Record<Kind, readonly number[]>> = { cream: [1], frozen: [2, 3, 4] };
/** The last round counts double, and it is dark: nobody is told whether something is coming. */
export const LAST_TIMES = 2;
/** After so many rounds without an answer somebody is away: no longer waited for, and no longer thrown at. */
export const AWAY_AFTER = 2;

/* ------------------------------------------------------------------ */
/* Pies                                                                 */
/* ------------------------------------------------------------------ */

export type Kind = "cream" | "frozen";
export const KINDS: readonly Kind[] = ["cream", "frozen"];

export interface Pie {
  by: PlayerId;
  /** Whose head it is over. */
  at: PlayerId;
  kind: Kind;
  /** The round it was thrown in, and the round it lands in. */
  from: number;
  lands: number;
}

export type Act = { type: "snack" } | { type: "duck" } | { type: "throw"; pie: Kind; at: PlayerId };

export const isLast = (round: number): boolean => round >= ROUNDS;
export const timesOf = (round: number): number => (isLast(round) ? LAST_TIMES : 1);

/** The flights that still land before the game is over. */
export const flightsFrom = (kind: Kind, round: number): number[] => FLIGHTS[kind].filter((f) => round + f <= ROUNDS);
export const stillLands = (kind: Kind, round: number): boolean => flightsFrom(kind, round).length > 0;

export const over = (pies: readonly Pie[], id: PlayerId): Pie[] => pies.filter((p) => p.at === id);
/** Everybody has one of each, and has it back when it has landed. */
export const inHand = (pies: readonly Pie[], id: PlayerId, kind: Kind): boolean => !pies.some((p) => p.by === id && p.kind === kind);

/* ------------------------------------------------------------------ */
/* One round                                                            */
/* ------------------------------------------------------------------ */

/** Everything that comes down over one head. */
export interface Landing {
  at: PlayerId;
  pies: { by: PlayerId; kind: Kind; points: number }[];
  /** ducked: it missed. hit: it didn't. stool: nobody was sitting there, and a pie that hits nobody pays nobody. */
  how: "ducked" | "hit" | "stool";
  /** Set for a hit on somebody who ducked last round and had to stay up for this one: what that duck was for. */
  before: "nothing" | "pie" | null;
  /** How many times they had ducked at nothing before this. */
  flinches: number;
}

type Did = "snack" | "duck" | "throw" | "nothing";

/** What everybody gets to see when hands are off. Worked out once. */
export interface Outcome {
  did: Record<PlayerId, Did>;
  /** In the order of the show: misses, stools, hits, and the biggest hit last. */
  landings: Landing[];
  /** Who ducked and nothing came. */
  flinched: PlayerId[];
  won: Scores;
}

export interface Round {
  round: number;
  pies: readonly Pie[];
  acts: Readonly<Record<PlayerId, Act | undefined>>;
  /** Everybody who hasn't left, in the order they sit. */
  here: readonly PlayerId[];
  /** Who has been away for a while. Answering brings them back at once. */
  away: readonly PlayerId[];
  /** Who ducked last round, and which of them at nothing. */
  knees?: readonly PlayerId[];
  jumpy?: readonly PlayerId[];
  /** Points and flinches so far, to know whose hit is the best one to see last. */
  scores?: Readonly<Scores>;
  flinches?: Readonly<Record<PlayerId, number>>;
}

export interface Settled extends Outcome {
  /** What is in the air afterwards. */
  pies: Pie[];
}

export const worth = (l: Landing): number => l.pies.reduce((n, p) => n + p.points, 0);

export function settle({ round, pies, acts, here, away, knees = [], jumpy = [], scores = {}, flinches = {} }: Round, rng: Rng): Settled {
  const times = timesOf(round);
  const won: Scores = Object.fromEntries(here.map((id) => [id, 0]));
  const give = (id: PlayerId, n: number) => void (won[id] = (won[id] ?? 0) + n * times);

  // What goes up.
  const up = pies.filter((p) => p.lands > round);
  for (const id of here) {
    const act = acts[id];
    if (act?.type !== "throw") continue;
    const flights = flightsFrom(act.pie, round);
    up.push({ by: id, at: act.at, kind: act.pie, from: round, lands: round + flights[randInt(rng, flights.length)] });
  }

  // What comes down.
  const landings: Landing[] = here.flatMap((at) => {
    const down = over(pies, at).filter((p) => p.lands <= round);
    if (!down.length) return [];
    const how = acts[at]?.type === "duck" ? "ducked" : !acts[at] && away.includes(at) ? "stool" : "hit";
    const pay = (kind: Kind) => (how === "hit" ? HIT[kind] * times : 0);
    const before = how !== "hit" || !knees.includes(at) ? null : jumpy.includes(at) ? "nothing" : "pie";
    return [{ at, how, before, flinches: flinches[at] ?? 0, pies: down.map((p) => ({ by: p.by, kind: p.kind, points: pay(p.kind) })) }];
  });
  for (const l of landings) for (const p of l.pies) won[p.by] = (won[p.by] ?? 0) + p.points;

  const landed = (id: PlayerId) => landings.find((l) => l.at === id);
  const did: Record<PlayerId, Did> = {};
  for (const id of here) {
    did[id] = acts[id]?.type ?? "nothing";
    if (did[id] === "snack" && landed(id)?.how !== "hit") give(id, SNACK);
    if (did[id] === "duck" && landed(id)) give(id, DODGE);
  }

  const rank = { ducked: 0, stool: 1, hit: 2 };
  landings.sort(
    (a, b) =>
      rank[a.how] - rank[b.how] ||
      worth(a) - worth(b) ||
      a.pies.length - b.pies.length ||
      a.flinches - b.flinches ||
      (scores[a.at] ?? 0) - (scores[b.at] ?? 0) ||
      here.indexOf(a.at) - here.indexOf(b.at),
  );
  return { did, landings, flinched: here.filter((id) => did[id] === "duck" && !landed(id)), won, pies: up };
}

/* ------------------------------------------------------------------ */
/* The show                                                             */
/* ------------------------------------------------------------------ */

/** When things happen after hands are off, in seconds. The rules and all phones go by these. */
export interface Timeline {
  /** Everybody does what they chose, all at once. */
  acts: number;
  /** Everybody stops and looks up. Whoever ducked stays down. */
  hush: number;
  /** One moment for each landing, in their order. The misses share the first one. */
  lands: number[];
  /** Whoever ducked comes up again: to a pie behind them, or to nothing at all. */
  peek: number;
  /** The first that anybody reads about it. */
  line: number;
  points: number;
  end: number;
}

const ACTS = 0.4;
const HUSH = 1.5;
/** From the hush to the first thing that lands. */
export const WHISTLE = 1;
/** Between two hits. */
const GAP = 0.55;
/** Before the last hit, if it isn't the only one. */
const HOLD = 0.9;

export function showTimes(o: { landings: readonly Pick<Landing, "how">[]; flinched: readonly unknown[] }, last = false): Timeline {
  const first = HUSH + WHISTLE;
  const misses = o.landings.filter((l) => l.how === "ducked").length;
  const rest = o.landings.length - misses;
  // With seven heads to get through, they get through them faster.
  const gap = Math.min(GAP, 2.2 / Math.max(1, rest));
  const lands: number[] = [];
  let t = first;
  o.landings.forEach((_, i) => {
    if (i >= misses && i > 0) t += i === o.landings.length - 1 ? Math.max(gap, HOLD) : gap;
    lands.push(t);
  });
  const after = last ? 1.4 : 0;
  if (!o.landings.length) {
    // Nothing came. If somebody was under the counter for it, that is the show.
    const peek = first + 0.6;
    const line = o.flinched.length ? peek + 0.9 : HUSH;
    return { acts: ACTS, hush: HUSH, lands, peek, line, points: line + (o.flinched.length ? 0.9 : 0.5), end: line + 2.2 + after };
  }
  // Whoever has it on looks out of it first. Then everybody looks at whoever threw it, then come the words, and only then the points.
  const peek = t + (rest ? 1.4 : 0.8);
  const line = peek + 0.5;
  return { acts: ACTS, hush: HUSH, lands, peek, line, points: line + 1.1, end: line + 2.8 + after };
}
