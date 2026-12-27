/**
 * Where everybody is at every moment of a race. Pure arithmetic: the TV asks
 * for a pose sixty times a second and moves what is on the page. The replay
 * asks for the same moments again, backwards and slowly.
 *
 * Places are in scene units (1216 x 528). Along the track they are counted
 * from the start, and the camera says which part of it is in the picture.
 */

import type { Mood } from "@/components/cast/Character";
import { easeInOut, easeOut, lerp, ramp } from "@/party/time";
import { HIDEOUTS, posAt, raceTimes, replayTimes, SHOW, type Course, type Hideout, type RaceTimes, type Run, type RunnerId, type Trick } from "./engine";
import type { Pose } from "./racer";

/** Scene units for one percent of the track. */
export const PER = 30;
/** Where on the screen the racers wait, where the leader is kept once they are off, and where the finish line comes to rest. */
const START_X = 280;
const LEAD_X = 890;
const LINE_X = 850;
/** From here on it goes down at night, by this many degrees. */
export const SLOPE = 3;
/** The track is seen from a little to the side, so whatever goes straight across it goes to the left as it comes nearer. Four racers next to each other are four racers, not one. */
export const LEAN = 0.95;
export const leanAt = (y: number): number => (405 - y) * LEAN;
/** The far edge of the dirt. The rail stands on it. */
export const FAR = 226;
/** A hedge stands this far ahead of its victim, in widths of a racer. Everywhere, so that the replay shows the same picture. */
export const AHEAD = 1.35;
/** When the glove comes out, has arrived, leaves again and is gone, in seconds around the fall. */
export const GLOVE = { out: -0.95, there: -0.45, back: 0.12, gone: 0.52 } as const;
/** Two eyes, this long before the glove. */
const EYES = 1.15;

/** How the three tricks go, in seconds after the fall. */
const BANANA = { land: 0.78 };
const NAP = { lie: 0.4, down: 0.85 };
const WRONG = { go: 0.55, away: 1.55, home: 2.45 };
/** The rocket is shown around this long before it goes off: time to read the tag, and not while somebody next to it is still in the air. */
export const OFFER = 1.4;
/** The last bit on the ground, spent on getting up. */
const UP = 0.45;
/** Everybody looks at a trip from the glove until this long after the fall. */
const WATCH: Record<Trick, number> = { banana: 1.6, nap: 1.6, wrong: 2.5 };
/** Calm mode: half the time one still picture takes to make room for the next. */
const DIP = 0.17;

export interface Lane {
  /** Its place from the back of the picture to the front. */
  i: number;
  /** Where feet are. */
  y: number;
  /** How far to the side of its place along the track that is. */
  dx: number;
  /** Width of whoever runs there: smaller at the back. */
  size: number;
}

export function lanesOf(n: number): Lane[] {
  const [y0, back, front] = n <= 4 ? [302, 146, 186] : n === 5 ? [298, 128, 164] : [294, 114, 148];
  return Array.from({ length: n }, (_, i) => {
    const y = lerp(y0, 508, i / (n - 1));
    return { i, y, dx: leanAt(y), size: lerp(back, front, i / (n - 1)) };
  });
}

/** The planks behind the rail, right before the finish, with all the owners on them. */
export interface Stand {
  /** The middle of it, along the track, and half its width. */
  x: number;
  half: number;
  /** From one head to the next, and how wide each of them is. */
  gap: number;
  size: number;
}

function standFor(people: number): Stand {
  const [size, gap] = people <= 4 ? [122, 112] : people <= 6 ? [106, 92] : people <= 8 ? [90, 66] : [90, 61];
  const half = ((people - 1) * gap) / 2 + size * 0.5;
  return { gap, size, half, x: 100 * PER + leanAt(FAR) - 205 - half };
}

/**
 * How the race is framed: which stage it is drawn on, and from how close by.
 * The TV has its own below; a phone (pocket-stage.ts) stands closer and sees less.
 */
export interface Shot {
  /** Units for one percent of the track. */
  per: number;
  /** From the back of the picture to the front. */
  lanes: Lane[];
  /** How far to the side something is that goes straight across, by where its feet are. */
  lean(y: number): number;
  /** How far one hop goes, in widths of whoever hops. */
  hop: number;
  /** Where somebody who follows the wrong sign ends up: behind the rail, this small, after a bow this wide to the left, and never further along than `most`. */
  astray: { y: number; k: number; bow: number; most: number };
}

function tvShot(field: number, stand: Stand): Shot {
  // Somebody who gets lost this close to the finish stops before the planks. Those are taken.
  return { per: PER, lanes: lanesOf(field), lean: leanAt, hop: 0.62, astray: { y: 206, k: 0.7, bow: 70, most: stand.x - stand.half - 80 } };
}

export interface Trap {
  key: string;
  lane: Lane;
  hideout: Hideout;
  /** Along the track. */
  x: number;
  /** Null for scenery that has nothing to hide. */
  plot: { runner: RunnerId; trick: Trick; at: number } | null;
}

export interface Place {
  /** Along the track. */
  x: number;
  y: number;
  /** On top of the size of the lane. */
  k: number;
  /** Above the ground. */
  lift: number;
  /** Degrees, around the feet. */
  turn: number;
  /** Degrees, around the middle. */
  spin: number;
  wide: number;
  tall: number;
  /** Behind the rail, looking at the tractors. */
  strayed: boolean;
  /** How far the ground is below somebody who lies on it, as a part of their width. */
  flat: number;
}

/** What can't be done by moving a picture: these need another drawing. */
export interface Look {
  pose: Pose;
  mood: Mood;
  /** Their owners, on the pennant. */
  fans: Mood;
  mud: boolean;
  rocket: boolean;
  zzz: boolean;
}

/** What somebody looks like while running, so that no two neighbours pull the same face. */
const FACES: readonly Mood[] = ["point", "sly", "happy", "think", "point", "deadpan"];

export interface Stage {
  times: RaceTimes;
  lanes: Record<RunnerId, Lane>;
  traps: Trap[];
  stand: Stand;
  /** How far along the track somebody has come, in units, without the hops and the detours. */
  along(id: RunnerId, t: number): number;
  /** The left edge of the TV's picture, along the track. */
  cam(t: number): number;
  /** Degrees the track goes down. */
  slope(t: number): number;
  place(id: RunnerId, t: number, calm?: boolean): Place;
  look(id: RunnerId, t: number): Look;
  /** Every moment at which somebody's look changes, in order. */
  changes: number[];
  /** Whose trip everybody should be looking at. With two at once it is the newer one. */
  star(t: number): RunnerId | null;
  /** How much of somebody's flag shows, from 0 to 1. Nobody waves one in front of a trip, and after the finish there is only one left. */
  flag(id: RunnerId, t: number): number;
  /** In calm mode the race is a row of still pictures. Which moment is up, and how much of it shows while one fades into the next. */
  still(t: number): { show: number; seen: number };
  /** How often somebody has landed by now: whenever this goes up, there is a thud. */
  landings(id: RunnerId, t: number): number;
}

/** `people` is how many are at the table, all of them on the planks at the end. Without a `shot` it is the TV's. */
export function direct(field: readonly RunnerId[], run: Run, course: Course, people: number, shot?: Shot): Stage {
  const times = raceTimes(run);
  const stand = standFor(people);
  const { per, lanes: rows, lean, hop: leap, astray } = shot ?? tvShot(field.length, stand);
  const lanes = Object.fromEntries(field.map((id, i) => [id, rows[i]]));
  const [winner, runnerUp] = run.order;
  const last = run.order.at(-1)!;

  /** Beats, straight from seconds. Stands still while a photo is being looked at. */
  const beat = (t: number): number => {
    const b = (t - SHOW.gate) / SHOW.beat;
    if (!run.photo || b <= run.second) return b;
    return run.second + Math.max(0, t - times.called) / SHOW.beat;
  };

  /** Percent of the track. The first two run on a little and come to a stop, one further than the other; the rest stay where they are once it's over. */
  const percent = (id: RunnerId, b: number): number => {
    const pos = run.pos[id];
    if (b <= 0) return 0;
    const home = id === winner ? run.first : id === runnerUp ? run.second : null;
    if (home === null) return posAt(pos, Math.min(b, run.second));
    if (b <= home) return posAt(pos, b);
    const room = id === winner ? 8 : 1.4;
    const v = Math.max(2.5, (posAt(pos, home) - posAt(pos, home - 0.5)) * 2);
    const s = Math.min(b - home, (2 * room) / v);
    return 100 + v * s - (v * s) ** 2 / (4 * room);
  };
  const front = (b: number) => Math.max(...field.map((id) => percent(id, b)));

  const cam = (t: number): number => {
    const b = beat(t);
    // The lead changes hands; the camera takes a breath before it follows.
    let lead = 0;
    for (const d of [-0.7, -0.35, 0, 0.35, 0.7]) lead += front(Math.min(b + d, run.first + 1)) / 5;
    const at = lerp(START_X, LEAD_X, easeInOut(ramp(b, 0.2, 7)));
    return Math.min(lead * PER - at, 100 * PER - LINE_X);
  };

  const slope = (t: number): number => {
    if (!course.hill) return 0;
    const at = cam(t);
    const seen = (at + 600) / PER;
    // It runs out where the camera stops: any higher, and what the commentator says covers the owners' faces.
    const end = 100 * PER - LINE_X;
    return SLOPE * easeInOut(ramp(seen, course.hill[0] - 4, course.hill[0] + 8)) * (1 - easeInOut(ramp(at, end - 9 * PER, end)));
  };

  const falls = Object.fromEntries(field.map((id) => [id, run.falls.filter((f) => f.runner === id).map((f) => ({ ...f, from: times.at(f.at), to: times.at(f.until) }))]));
  const rocket = run.rocket && { ...run.rocket, from: times.at(run.rocket.at), to: times.at(run.rocket.until) };

  /** 0 standing, 1 at full speed. */
  const haste = (id: RunnerId, b: number) => Math.min(1, Math.max(0, (percent(id, b + 0.25) - percent(id, b - 0.25)) / 1.5));
  /** Hops so far. The length of a hop doesn't change, so whoever is faster hops faster. */
  const hop = (id: RunnerId, b: number) => (percent(id, b) * per) / (lanes[id].size * leap) + (lanes[id].i % 3) * 0.33;

  const place: Stage["place"] = (id, t, calm) => {
    const lane = lanes[id];
    const b = beat(t);
    const { size } = lane;
    const along = percent(id, b) * per;
    const p: Place = { x: along + lane.dx, y: lane.y, k: 1, lift: 0, turn: 0, spin: 0, wide: 1, tall: 1, strayed: false, flat: 0 };

    const go = haste(id, b);
    if (go > 0 && !calm) {
      // In the air they fly, on the ground they gather themselves.
      const phase = hop(id, b) % 1;
      const wave = Math.sin(phase * 2 * Math.PI);
      const land = Math.cos(phase * Math.PI) ** 8;
      p.x -= wave * size * 0.07 * go;
      p.lift = Math.sin(phase * Math.PI) * size * 0.2 * go;
      p.turn = (5 + wave * 7) * go;
      p.tall = 1 - 0.13 * land * go;
      p.wide = 1 + 0.08 * land * go;
    }
    // Leaning into it before the gate opens.
    if (t < SHOW.gate + 0.3 && !calm) {
      const lean = easeOut(ramp(t, 0.3 + lane.i * 0.12, 0.7 + lane.i * 0.12)) * (1 - ramp(t, SHOW.gate, SHOW.gate + 0.3));
      p.turn += 9 * lean;
      p.tall -= 0.09 * lean * (0.7 + 0.3 * Math.sin(t * 9 + lane.i));
    }
    if (rocket?.runner === id && t >= rocket.from && t < rocket.to + 0.2 && !calm) {
      const k = ramp(t, rocket.from, rocket.from + 0.2) * (1 - ramp(t, rocket.to - 0.1, rocket.to + 0.2));
      p.lift = lerp(p.lift, size * (0.34 + 0.03 * Math.sin(t * 40)), k);
      p.turn = lerp(p.turn, 16, k);
      p.wide = p.tall = 1;
    }

    const f = falls[id].find((x) => t >= x.from && t < x.to);
    if (f) {
      const u = t - f.from;
      const long = f.to - f.from;
      const up = easeInOut(ramp(u, long - UP, long));
      if (calm && f.kind === "nap") return { ...p, turn: -90, flat: 0.29 };
      if (calm && f.kind !== "wrong") return p;
      if (f.kind === "banana") {
        const { land } = BANANA;
        const air = ramp(u, 0.12, land);
        p.x += size * (0.16 * Math.sin(ramp(u, 0, land) * Math.PI) - 0.06 * easeOut(air) * (1 - up));
        p.lift = size * 2.5 * air * (1 - air);
        p.spin = -360 * easeInOut(air);
        p.turn = u < 0.12 ? -16 * ramp(u, 0, 0.12) : 0;
        const hit = Math.sin(ramp(u, land, land + 0.3) * Math.PI);
        p.tall = 1 - 0.22 * hit;
        p.wide = 1 + 0.16 * hit;
        // A long look at the peel.
        if (u > land + 0.5) p.turn = 7 * easeOut(ramp(u, land + 0.5, land + 1)) * (1 - up);
      } else if (f.kind === "nap") {
        const down = easeInOut(ramp(u, NAP.lie, NAP.down)) * (1 - up);
        p.turn = -90 * down;
        p.flat = 0.29 * down;
        if (u > NAP.down && u < long - UP) p.tall = 1 + 0.02 * Math.sin(u * 3);
        // One last hop to get level with the pillow.
        if (u < NAP.lie) p.lift = size * 0.1 * Math.sin(ramp(u, 0, NAP.lie) * Math.PI);
      } else if (f.kind === "wrong") {
        const out = easeInOut(ramp(u, WRONG.go, WRONG.away));
        const home = easeInOut(ramp(u, WRONG.home, long));
        const off = out * (1 - home);
        // Past the back of the track, over the rail, and a look around.
        p.y = lerp(lane.y, astray.y, off);
        p.k = lerp(1, (astray.k * rows[0].size) / size, off);
        p.x += off * (lean(astray.y) - lane.dx - size * 0.3) - astray.bow * Math.sin(ramp(u, WRONG.away, WRONG.home) * Math.PI);
        p.x = lerp(p.x, Math.min(p.x, astray.most), off);
        p.strayed = off > 0.97;
        if (u > WRONG.go && !calm) {
          const steps = (u * 3.4) % 1;
          p.lift = Math.sin(steps * Math.PI) * size * 0.16;
          p.turn = Math.sin(steps * 2 * Math.PI) * 6;
        }
      } else {
        const hit = Math.sin(ramp(u, 0, 0.35) * Math.PI);
        p.tall = 1 - 0.3 * hit;
        p.wide = 1 + 0.2 * hit;
      }
      return p;
    }

    // It's over for everybody who is still running. One of them takes it lying down.
    if (id !== winner && id !== runnerUp && t >= times.second) {
      const u = t - (run.photo ? times.called : times.second);
      if (id === last && field.length > 3) {
        const down = calm ? 1 : easeInOut(ramp(u, 0.25, 0.7));
        p.turn = -90 * down;
        p.flat = 0.29 * down;
      } else if (!calm) p.tall = 1 - 0.2 * Math.sin(ramp(u, 0, 0.35) * Math.PI);
    }
    if (id === winner && t >= times.called && b > run.first + 1.5 && !calm) {
      const phase = (t * 1.7) % 1;
      p.lift = Math.sin(phase * Math.PI) * size * 0.2;
      p.tall = 1 - 0.1 * Math.cos(phase * Math.PI) ** 8;
    }
    return p;
  };

  /** Who is in front, among those with a fan or without. */
  const leaderAt = (b: number) => run.leads.findLast((l) => l.at <= b)?.runner;

  const look: Stage["look"] = (id, t) => {
    const lane = lanes[id];
    const b = beat(t);
    const muddy = falls[id].some((f) => f.kind === "slip" && t >= f.from);
    const l: Look = { pose: "run", mood: FACES[lane.i % FACES.length], fans: "idle", mud: muddy, rocket: false, zzz: false };
    const f = falls[id].find((x) => t >= x.from && t < x.to);
    if (f) {
      const u = t - f.from;
      l.fans = u < 1 ? "shock" : "sad";
      if (f.kind === "banana") return u < BANANA.land ? { ...l, mood: "shock" } : u < f.to - f.from - UP ? { ...l, pose: "sit", mood: u < BANANA.land + 0.6 ? "shock" : "deadpan" } : { ...l, mood: "sad" };
      if (f.kind === "nap") return u < NAP.lie ? { ...l, mood: "happy" } : u < f.to - f.from - UP ? { ...l, mood: "asleep", zzz: u > NAP.down } : { ...l, mood: "shock" };
      if (f.kind === "wrong") return u < WRONG.go ? { ...l, pose: "salute", mood: "happy" } : u < WRONG.away ? { ...l, mood: "happy" } : u < WRONG.home ? { ...l, mood: "think" } : { ...l, mood: "shock" };
      return { ...l, pose: "sit", mood: "shock", fans: "shock" };
    }
    if (rocket?.runner === id && t >= rocket.from && t < rocket.to) return { ...l, mood: "shock", fans: "win", rocket: true };
    if (t >= times.called) {
      if (id === winner) return { ...l, pose: "cheer", mood: "win", fans: "win" };
      if (id === runnerUp) return { ...l, mood: "happy", fans: "happy" };
    }
    if (t >= (run.photo ? times.called : times.second) && id !== winner && id !== runnerUp) return { ...l, pose: id === last && field.length > 3 ? "run" : "sit", mood: id === last ? "asleep" : "sad", fans: "sad" };
    if (b > 1 && b < run.first && leaderAt(b) === id) l.fans = "happy";
    return l;
  };

  const changes = [
    ...run.falls.flatMap((f) => {
      const [from, to] = [times.at(f.at), times.at(f.until)];
      return [from, from + 1, to, to - UP, ...(f.kind === "banana" ? [from + BANANA.land, from + BANANA.land + 0.6] : f.kind === "nap" ? [from + NAP.lie, from + NAP.down] : f.kind === "wrong" ? [from + WRONG.go, from + WRONG.away, from + WRONG.home] : [])];
    }),
    ...(rocket ? [rocket.from - OFFER, rocket.from, rocket.to] : []),
    ...run.leads.map((x) => times.at(x.at)),
    times.at(1),
    times.first,
    times.second,
    times.called,
  ].sort((p, q) => p - q);

  /* The hideouts of the guilty, and a few that only look it. */
  const guilty = run.falls
    .filter((f) => f.kind !== "slip")
    .map((f): Trap => ({ key: `${f.runner}:${f.at}`, lane: lanes[f.runner], hideout: f.hideout ?? "hedge", x: f.spot * per + lanes[f.runner].dx + AHEAD * lanes[f.runner].size, plot: { runner: f.runner, trick: f.kind as Trick, at: times.at(f.at) } }));
  const spare = HIDEOUTS.filter((h) => !guilty.some((t) => t.hideout === h));
  const others = (spare.length ? spare : HIDEOUTS).map((h) => HIDEOUTS.indexOf(h));
  // Those stay at the back, where they cover nobody, and well away from the crowd at the start.
  const innocent = [34, 52, 71, 88]
    .filter((at) => guilty.every((t) => Math.abs(t.x - at * per) > 9 * per))
    .slice(0, Math.max(1, 4 - guilty.length))
    .map((at, i): Trap => ({ key: `innocent:${at}`, lane: rows[0], hideout: HIDEOUTS[others[i % others.length]], x: at * per + rows[0].dx, plot: null }));

  /* Who gets looked at, and whose flag is in the way of that. */
  const watched = run.falls
    .filter((f) => f.kind !== "slip")
    .map((f) => ({ runner: f.runner, from: times.at(f.at) + GLOVE.out, to: times.at(f.at) + WATCH[f.kind as Trick] }))
    .sort((p, q) => p.from - q.from)
    .map((w, i, all) => ({ ...w, to: Math.min(w.to, all[i + 1]?.from ?? Infinity) }));
  const down: Record<RunnerId, { from: number; to: number }[]> = {};
  for (const id of field) {
    const out = watched.filter((w) => w.runner !== id).map(({ from, to }) => ({ from, to }));
    if (id !== winner) out.push({ from: id === runnerUp ? times.called : times.second + 0.4, to: Infinity });
    // One trip right after the other: the flag stays down in between.
    down[id] = out.filter((w, i) => out[i - 1]?.to !== w.from).map((w) => {
      let { to } = w;
      for (const next of out) if (next.from === to) to = next.to;
      return { from: w.from, to };
    });
  }

  /* The pictures of calm mode: everything that has to be seen, the most important first, and one every now and then in between. */
  const trips = run.falls.filter((f) => f.kind !== "slip").map((f) => ({ ...f, at: times.at(f.at) }));
  const pins: { from: number; show: number }[] = [];
  for (const pin of [
    { from: 0, show: 0.9 },
    { from: times.called, show: times.end },
    ...(run.photo ? [{ from: times.first, show: times.first + 0.05 }] : []),
    ...trips.map((f) => ({ from: f.at + GLOVE.out, show: f.at - 0.2 })),
    ...trips.map((f) => ({ from: f.at + 0.6, show: f.at + 1.2 })),
    ...(rocket ? [{ from: rocket.from, show: rocket.from + 0.9 }, { from: rocket.from - OFFER, show: rocket.from - 1 }] : []),
    ...trips.filter((f) => f.kind === "wrong").map((f) => ({ from: f.at + 1.7, show: f.at + 2 })),
    ...run.falls.filter((f) => f.kind === "slip").map((f) => ({ from: times.at(f.at) + 0.05, show: times.at(f.at) + 0.4 })),
    { from: SHOW.gate, show: SHOW.gate + 0.9 },
  ])
    if (pin.from <= times.called && pins.every((p) => Math.abs(p.from - pin.from) >= 0.8)) pins.push(pin);
  pins.sort((p, q) => p.from - q.from);
  const pictures = pins.flatMap((pin, i) => {
    const long = (pins[i + 1]?.from ?? times.end) - pin.from;
    const more = pin.from < times.first ? Math.max(0, Math.round(long / 1.8) - 1) : 0;
    return [pin, ...Array.from({ length: more }, (_, k) => ({ from: pin.from + (long * (k + 1)) / (more + 1), show: pin.from + (long * (k + 1.5)) / (more + 1) }))];
  });

  const landings = (id: RunnerId, t: number): number => (haste(id, beat(t)) > 0.5 && !(rocket?.runner === id && t >= rocket.from && t < rocket.to) ? Math.floor(hop(id, beat(t))) : -1);

  return {
    times,
    lanes,
    traps: [...guilty, ...innocent],
    stand,
    along: (id, t) => percent(id, beat(t)) * per,
    cam,
    slope,
    place,
    look,
    changes,
    star: (t) => watched.findLast((w) => t >= w.from && t < w.to)?.runner ?? null,
    flag: (id, t) => 1 - Math.max(0, ...down[id].map((w) => ramp(t, w.from, w.from + 0.15) * (1 - ramp(t, w.to, w.to + 0.25)))),
    still: (t) => {
      const { show } = pictures.findLast((p) => t >= p.from) ?? pictures[0];
      return { show, seen: Math.min(1, ...pictures.slice(1).map((p) => Math.abs(t - p.from) / DIP)) };
    },
    landings,
  };
}

/** The eyes in the hedge: how far open, from 0 to 1. `u` is seconds after the fall. */
export function eyesAt(u: number): number {
  const from = GLOVE.out - EYES;
  if (u < from || u > GLOVE.gone + 0.5) return 0;
  const blink = (at: number) => 1 - Math.sin(ramp(u, at, at + 0.2) * Math.PI);
  return ramp(u, from, from + 0.16) * blink(from + 0.42) * blink(from + 0.78) * (1 - ramp(u, GLOVE.gone + 0.3, GLOVE.gone + 0.45));
}

/** How far the glove is out, from 0 to 1. */
export const reachAt = (u: number): number => easeOut(ramp(u, GLOVE.out, GLOVE.there)) * (1 - easeInOut(ramp(u, GLOVE.back, GLOVE.gone)));

/** A piece of tape goes from here to here, in seconds around the fall; then nothing moves for a moment, and then the name. */
export const TAPE = { from: -0.95, to: -0.06, hush: 0.6 } as const;
/** Once everybody has read the name, the tape runs on to its punch line: on the ground, in bed, or out of the picture. */
export const PUNCH: Record<Trick, number> = { banana: 1.1, nap: 1, wrong: 1.6 };
export const PUNCH_SECONDS = 1;

/** When the rest of the fall comes, in seconds after the name. Null with so many pieces of tape that there is no time for it. */
export function punchAfter(clips: number): number | null {
  const { length } = replayTimes(clips);
  return clips > 4 ? null : Math.min(1.4, length * (1 - SHOW.name) - PUNCH_SECONDS - 0.4);
}

/**
 * The replay's playhead as a moment in the race: first everything runs
 * backwards (in calm mode it stays at the finish), then each piece of tape
 * shows its fall, slowly, stops just as the trap is set, and after the name
 * goes on to the end of it.
 */
export function tapeAt(times: RaceTimes, clips: readonly { at: number; trick: Trick }[], t: number, calm = false): number {
  const r = replayTimes(clips.length);
  if (t >= r.coda) return times.at(clips.at(-1)?.at ?? 0);
  if (t < (r.clips[0] ?? r.coda)) return calm ? times.end : lerp(times.end, clips.length ? times.at(clips[0].at) + TAPE.from : 0, easeInOut(ramp(t, 0.2, SHOW.objection)));
  const i = r.clips.findLastIndex((from) => t >= from);
  const u = t - r.names[i];
  const after = punchAfter(clips.length);
  if (u > 0 && after !== null) return times.at(clips[i].at) + lerp(TAPE.to, PUNCH[clips[i].trick], ramp(u, after, after + PUNCH_SECONDS));
  return times.at(clips[i].at) + lerp(TAPE.from, TAPE.to, ramp(t - r.clips[i], 0, r.length * SHOW.name - TAPE.hush));
}
