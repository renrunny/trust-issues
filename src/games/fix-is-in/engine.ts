/**
 * One race: who trips over what, who gets the rocket, who is in front at every
 * beat, and who wins. The whole race is run here before anybody sees a step of
 * it; the TV plays it back from the positions and the list of mishaps.
 *
 * Pure, so that the rules, the TV and the simulations agree.
 */

import { pickOne, randInt, shuffle, type Rng } from "@/game/rng";
import type { PlayerId } from "@/hub/contract";

/** "c16" is cast member 16. */
export type RunnerId = string;

/** What a phone can do to somebody's racer. They all cost the same: a child can go by the picture. */
export const TRICKS = ["banana", "nap", "wrong"] as const;
export type Trick = (typeof TRICKS)[number];

/** A mishap on the track. "slip" is nobody's fault: that was the mud. */
export type Oops = Trick | "slip";

/** Where a culprit hides. The TV puts one of these beside the track at the spot. */
export const HIDEOUTS = ["hedge", "hay", "popcorn", "barrel", "tent"] as const;
export type Hideout = (typeof HIDEOUTS)[number];

export const RACES = 3;
/** The last race pays triple for first and second. */
export const timesOf = (race: number): number => (race === RACES ? 3 : 1);

/**
 * Points for everybody whose racer comes first or second. `clean` is on top,
 * for winning without having tripped anybody. It is the same in every race and
 * never tripled: with these numbers behaving and cheating pay about the same at
 * every size of table, and a table full of saints is worth cheating on.
 */
export const PRIZE = { first: 5, second: 2, clean: 2 } as const;

/** More people, more racers, but never so many that somebody loses sight of their own. */
export const fieldSize = (people: number): number => (people <= 4 ? 4 : people <= 7 ? 5 : 6);

/* ------------------------------------------------------------------ */
/* Courses                                                             */
/* ------------------------------------------------------------------ */

export interface Course {
  id: "dry" | "mud" | "night";
  /** A stretch where everybody is slow, and some slip by themselves. In percent of the track. */
  mud: readonly [number, number] | null;
  /** A stretch that goes downhill: everybody takes bigger steps, some much bigger. */
  hill: readonly [number, number] | null;
}

/** The county fair, then the same track after the rain, then at night and downhill. */
export const COURSES: readonly Course[] = [
  { id: "dry", mud: null, hill: null },
  { id: "mud", mud: [38, 60], hill: null },
  { id: "night", mud: null, hill: [66, 100] },
];

/* ------------------------------------------------------------------ */
/* The race                                                            */
/* ------------------------------------------------------------------ */

export const TUNE = {
  /** Percent of the track in one ordinary beat. */
  step: 4.7,
  /** The favorite is a little quicker than the rest, and quicker still in a big field: it has to be worth a banana. */
  favorite: 0.055,
  favoriteMore: 0.015,
  /** A racer nobody picked keeps up for a while and then loses heart, from this far down the track on. */
  unbacked: 0.68,
  loses: 46,
  /** How far one beat can stray from the plan. */
  noise: 0.35,
  /** How strongly good and bad patches differ. */
  patch: 0.42,
  /** Those behind try a little harder, per percent of the track behind the leader. */
  chase: 0.006,
  /** Beats on the ground, and how much of a step the first one after that is. Any shorter, and tripping somebody isn't worth the trouble. */
  down: 4,
  groggy: 0.45,
  /** Percent of the track the rocket adds, over two beats. It nearly always goes to somebody who was tripped, so a big one undoes the trip. */
  rocket: 5,
  rocketAt: 60,
  /** It keeps this many beats away from everybody else's trip, so that the room knows where to look, but it never waits longer than that for a quiet moment. */
  rocketApart: 2,
  rocketWaits: 6,
  /** Trips happen between these beats. */
  firstTrip: 3.6,
  lastTrip: 16.6,
  /** This many beats between two of them, so that one is over before the next. With five or six they have to move closer together. */
  apart: 4,
  /** How many of them would slip in the mud by themselves. Some of those are called off, see quiet(). */
  slips: 0.5,
  /** Closer than this, in beats, and it takes a photo. More races are asked to be that close than manage it. */
  photoGap: 0.3,
  photos: 0.78,
};

export interface Fall {
  runner: RunnerId;
  kind: Oops;
  /** In beats from the start of the running. */
  at: number;
  until: number;
  /** Where on the track it happens, 0 to 100. */
  spot: number;
  /** Where whoever did it was hiding; null for a slip. */
  hideout: Hideout | null;
}

export interface Run {
  /** Percent of the track after 0, 1, 2, ... beats. Straight lines in between. Racers run on a little past 100. */
  pos: Record<RunnerId, number[]>;
  falls: Fall[];
  rocket: { runner: RunnerId; at: number; until: number } | null;
  /** Who took the lead, and when. The first entry is whoever got away best. */
  leads: { runner: RunnerId; at: number }[];
  /** Best first. Everybody is in it, but only the first two are paid. */
  order: RunnerId[];
  /** In beats: when the first and the second cross the line. */
  first: number;
  second: number;
  photo: boolean;
}

export interface Starter {
  id: RunnerId;
  /** Somebody picked it. */
  backed: boolean;
  favorite: boolean;
}

export interface Trip {
  runner: RunnerId;
  trick: Trick;
}

const round1 = (n: number): number => Math.round(n * 10) / 10;

/** When a racer crosses the line, in beats, from the positions the TV will get. Infinity if it doesn't. */
export function crossing(pos: readonly number[]): number {
  const b = pos.findIndex((p) => p >= 100);
  return b <= 0 ? Infinity : b - 1 + (100 - pos[b - 1]) / (pos[b] - pos[b - 1]);
}

/** Where a racer is between two beats. */
export function posAt(pos: readonly number[], beat: number): number {
  const i = Math.min(pos.length - 1, Math.max(0, Math.floor(beat)));
  const next = pos[Math.min(pos.length - 1, i + 1)];
  return pos[i] + (next - pos[i]) * Math.min(1, Math.max(0, beat - i));
}

const MAX_BEATS = 40;

/** Good and bad patches of three to five beats, so that the lead keeps changing hands. */
function patches(rng: Rng): number[] {
  const out: number[] = [];
  let up = rng() < 0.5;
  while (out.length < MAX_BEATS) {
    const k = 1 + (up ? 1 : -1) * TUNE.patch * rng();
    for (let n = 3 + randInt(rng, 3); n > 0; n--) out.push(k);
    up = rng() < 0.25 ? up : !up;
  }
  return out;
}

function attempt(field: readonly Starter[], trips: readonly Trip[], course: Course, rng: Rng): Run {
  const n = field.length;
  const all = field.map((_, i) => i);
  const pos: number[][] = field.map(() => [0]);
  const plan = field.map(() => patches(rng));
  const slipAt = field.map(() => (course.mud && rng() < TUNE.slips ? course.mud[0] + rng() * (course.mud[1] - course.mud[0]) : Infinity));
  /** On the ground until this beat. */
  const upAt = field.map(() => 0);
  const falls: Fall[] = [];

  // One mishap at a time, so that the whole room sees each of them. With five or six trips the next victim goes down
  // while the last one is still on the ground, but there are always two beats between one glove and the next.
  const room = TUNE.lastTrip - TUNE.firstTrip;
  const apart = Math.min(TUNE.apart, room / Math.max(1, trips.length - 1));
  const free = trips.map(() => rng() * (room - apart * (trips.length - 1))).sort((p, q) => p - q);
  // Nobody should have to wait long for the first one.
  if (free.length) free[0] = Math.min(free[0], rng() * 4);
  const due = shuffle(trips, rng).map((t, i) => ({
    lane: field.findIndex((r) => r.id === t.runner),
    trick: t.trick,
    at: Math.round(TUNE.firstTrip + free[i] + i * apart),
  }));
  const spots = shuffle(HIDEOUTS, rng);
  const favorite = 1 + TUNE.favorite + TUNE.favoriteMore * (n - 4);
  const customers = all.filter((i) => field[i].backed);
  let rocket: { lane: number; at: number; until: number } | null = null;
  // With five or six trips there is no quiet moment to wait for.
  let patience = trips.length < 5 ? TUNE.rocketWaits : 0;
  // Nobody slips by themselves while the room should be looking at a trip, or with a rocket on.
  const quiet = (lane: number, b: number) => due.some((t) => b > t.at - 3 && b < t.at + TUNE.down) || (rocket?.lane === lane && b < rocket.until);

  for (let b = 0; b < MAX_BEATS; b++) {
    let front = 0;
    for (const p of pos) front = Math.max(front, p[b]);
    for (const t of due) {
      if (t.at !== b) continue;
      upAt[t.lane] = b + TUNE.down;
      falls.push({ runner: field[t.lane].id, kind: t.trick, at: b, until: b + TUNE.down, spot: pos[t.lane][b], hideout: spots[falls.length % spots.length] });
    }
    if (!rocket && front >= TUNE.rocketAt && customers.length > 1) {
      // For whoever is last at this moment, as long as somebody is rooting for them. They have to be on their feet, and stay there.
      const lane = customers.reduce((last, i) => (pos[i][b] < pos[last][b] ? i : last));
      const falling = b < upAt[lane] || due.some((t) => t.lane === lane && t.at >= b && t.at < b + 2);
      const upstaged = patience-- > 0 && due.some((t) => Math.abs(t.at - b) < TUNE.rocketApart);
      if (!falling && !upstaged) rocket = { lane, at: b, until: b + 2 };
    }
    for (let i = 0; i < n; i++) {
      const p = pos[i][b];
      let step = 0;
      if (b >= upAt[i]) {
        const mud = !!course.mud && p >= course.mud[0] && p < course.mud[1];
        const hill = !!course.hill && p >= course.hill[0];
        const pace = field[i].favorite ? favorite : field[i].backed || p < TUNE.loses ? 1 : TUNE.unbacked;
        const luck = 1 + (rng() * 2 - 1) * TUNE.noise * (hill ? 1.5 : 1);
        step = TUNE.step * pace * plan[i][b] * luck * (mud ? 0.8 : hill ? 1.12 : 1) * (1 + (front - p) * TUNE.chase);
        if (upAt[i] > 0 && b === upAt[i]) step *= TUNE.groggy;
        if (rocket && rocket.lane === i && b >= rocket.at && b < rocket.until) step += TUNE.rocket / 2;
        if (mud && p >= slipAt[i]) {
          // The mud gets one beat and no more. It isn't organized enough for sabotage.
          slipAt[i] = Infinity;
          if (!quiet(i, b)) {
            upAt[i] = b + 1;
            falls.push({ runner: field[i].id, kind: "slip", at: b, until: b + 1, spot: p, hideout: null });
            step = 0;
          }
        }
      }
      pos[i].push(round1(p + step));
    }
    // Two more beats after the second one is home, for the picture after the line.
    if (b >= 3 && pos.filter((p) => p[b - 1] >= 100).length >= 2) break;
  }

  const time = pos.map(crossing);
  const order = [...all].sort((p, q) => (time[p] === time[q] ? pos[q][pos[q].length - 1] - pos[p][pos[p].length - 1] || p - q : time[p] - time[q]));
  const [first, second] = [time[order[0]], time[order[1]]];

  const leads: Run["leads"] = [];
  let leader = -1;
  for (let b = 1; b <= Math.floor(first); b++) {
    const lead = all.reduce((best, i) => (pos[i][b] > pos[best][b] ? i : best));
    if (lead !== leader && (leader < 0 || pos[lead][b] - pos[leader][b] >= 0.4)) {
      leader = lead;
      leads.push({ runner: field[lead].id, at: b });
    }
  }
  if (leader !== order[0]) leads.push({ runner: field[order[0]].id, at: round1(first) });
  const round2 = (x: number) => Math.round(x * 100) / 100;
  return {
    pos: Object.fromEntries(field.map((r, i) => [r.id, pos[i]])),
    falls,
    rocket: rocket && { runner: field[rocket.lane].id, at: rocket.at, until: rocket.until },
    leads,
    order: order.map((i) => field[i].id),
    first: round2(first),
    second: round2(second),
    photo: second - first < TUNE.photoGap,
  };
}

/** How well a race fits what was asked for: long enough, close at the end when it should be, no long wait for second place, and the lead changes hands. */
function worth(run: Run, photo: boolean): number {
  let n = 0;
  if (run.second < 19 || run.second > 23.5) n -= 4 + Math.abs(run.second - 21);
  if (run.photo !== photo) n -= 3;
  if (run.second - run.first > 2.5) n -= 2;
  n += Math.min(3, run.leads.length - 1);
  if (!Number.isFinite(run.second)) n -= 100;
  return n;
}

const TRIES = 12;

/**
 * Runs the race. At most one trip per racer: see plots() for what happens when
 * two people have the same idea. Every second race is a photo finish, on
 * purpose; who wins it is still anybody's guess.
 */
export function runRace(field: readonly Starter[], trips: readonly Trip[], course: Course, rng: Rng): Run {
  const photo = rng() < TUNE.photos;
  let best: Run | null = null;
  let score = -Infinity;
  for (let i = 0; i < TRIES; i++) {
    const run = attempt(field, trips, course, rng);
    const n = worth(run, photo);
    if (n > score) [best, score] = [run, n];
    if (n >= 2) break;
  }
  return best!;
}

/* ------------------------------------------------------------------ */
/* Who did what                                                        */
/* ------------------------------------------------------------------ */

/** On a phone: whose racer to trip, or nobody's. */
export type Fix = RunnerId | "nobody";

/** Everybody who went for the same racer. They get in each other's way: it only trips once. */
export interface Plot {
  runner: RunnerId;
  trick: Trick;
  /** The one whose trick it was comes first. */
  culprits: PlayerId[];
}

/** Sorts the secret choices into one plot per racer. */
export function plots(fixes: Readonly<Record<PlayerId, Fix>>, tricks: Readonly<Record<PlayerId, Trick>>, rng: Rng): Plot[] {
  const out: Plot[] = [];
  for (const id of shuffle(Object.keys(fixes).sort(), rng)) {
    const on = fixes[id];
    if (on === "nobody") continue;
    const plot = out.find((p) => p.runner === on);
    if (plot) plot.culprits.push(id);
    else out.push({ runner: on, trick: tricks[id] ?? pickOne(TRICKS, rng), culprits: [id] });
  }
  return out;
}

export interface Payout {
  /** Only for people who picked a racer. */
  points: Record<PlayerId, number>;
  /** Touched nobody, and said so. */
  clean: PlayerId[];
}

/** What a race pays; `times` is for the places, not for clean hands. `picks` has only the people who picked a racer, `fixes` only those who decided. */
export function payout(order: readonly RunnerId[], picks: Readonly<Record<PlayerId, RunnerId>>, fixes: Readonly<Record<PlayerId, Fix>>, times: number): Payout {
  const points: Record<PlayerId, number> = {};
  const clean = Object.keys(fixes).filter((id) => fixes[id] === "nobody");
  for (const [id, on] of Object.entries(picks)) {
    const place = order.indexOf(on);
    const prize = place === 0 ? PRIZE.first : place === 1 ? PRIZE.second : 0;
    points[id] = prize * times + (place === 0 && clean.includes(id) ? PRIZE.clean : 0);
  }
  return { points, clean };
}

/** "Gran's Lefty", "Mom and Gran's Big Cheese". Just the racer if nobody picked it, or if it belongs to a crowd. */
export function owned(racer: string, owners: readonly string[]): string {
  return owners.length === 1 || owners.length === 2 ? `${owners.join(" and ")}'s ${racer.replace(/^The /, "")}` : racer;
}

/* ------------------------------------------------------------------ */
/* When things happen                                                  */
/* ------------------------------------------------------------------ */

/** Seconds. The TV plays by the same numbers as the rules' timers. */
export const SHOW = {
  /** Everybody leaning forward, then the bell. The gate opens at the end of it. */
  bell: 1.3,
  gate: 2.4,
  /** One beat of the race. */
  beat: 0.9,
  /** After a photo finish nobody knows for this long. */
  photo: 2.3,
  /** From knowing who won to the end of the picture: long enough to read whose racer it was, and to complain. */
  cheer: 3.2,

  /** "There has been an objection." */
  objection: 2.4,
  /** One piece of tape: never longer, never shorter than this, and all of them together about this long. */
  clip: { most: 5.6, least: 3.4, all: 17.6 },
  /** How far into a piece of tape the scenery falls over, as a share of it. The rest is for reading and shouting. */
  name: 0.4,
  /** Who had clean hands. */
  coda: 3.4,
  points: 4.6,
} as const;

export interface RaceTimes {
  /** Seconds into the race step at which a given beat happens. Beats may be fractions. */
  at(beat: number): number;
  first: number;
  second: number;
  /** From here on the winner may be named. Before that, a photo finish shows only the photo. */
  called: number;
  end: number;
}

export function raceTimes(run: Pick<Run, "first" | "second" | "photo">): RaceTimes {
  const at = (beat: number) => SHOW.gate + beat * SHOW.beat;
  const first = at(run.first);
  const second = at(run.second);
  const called = run.photo ? second + SHOW.photo : first + 0.2;
  return { at, first, second, called, end: Math.max(second, called) + SHOW.cheer };
}

export interface ReplayTimes {
  /** When each piece of tape starts. */
  clips: number[];
  /** How long each of them is. */
  length: number;
  /** When the culprit of each is caught. The face comes first, and has the light to itself. */
  names: number[];
  /** Then the sign with the name on it. */
  signs: number[];
  /** And then what there is to say about it. */
  lines: number[];
  coda: number;
  end: number;
}

export function replayTimes(clips: number): ReplayTimes {
  const length = Math.max(SHOW.clip.least, Math.min(SHOW.clip.most, SHOW.clip.all / Math.max(1, clips)));
  const starts = Array.from({ length: clips }, (_, i) => SHOW.objection + i * length);
  const names = starts.map((t) => t + length * SHOW.name);
  // The more pieces, the less time between one beat and the next.
  const [sign, line] = clips <= 3 ? [0.4, 0.9] : clips === 4 ? [0.4, 0.7] : [0.25, 0.5];
  const coda = SHOW.objection + clips * length;
  return { clips: starts, length, names, signs: names.map((t) => t + sign), lines: names.map((t) => t + line), coda, end: coda + SHOW.coda };
}
