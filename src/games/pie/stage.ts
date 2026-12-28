/**
 * The pie barn, measured. Pure arithmetic in the units of <PocketScene>: 390
 * wide on every phone, and as high as the phone allows.
 *
 * There is one place and one camera. While somebody chooses, the barn is in
 * the upper half and the counter with the three answers in front of it. A
 * thumb on the button tilts the camera up to the rafters: the wall slides down
 * and only heads stay at the bottom. For the show the counter drops out of the
 * picture and the whole phone is the barn.
 *
 * World units are those of the first picture: y = 0 is the top of the beam
 * that everything hangs from, and up is negative.
 */

import type { PlayerId } from "@/hub/contract";
import { easeInOut, easeOut, lerp, ramp } from "@/party/time";
import { WHISTLE, type Landing, type Timeline } from "./engine";
import type { Show } from "./rules";

export const WIDE = 390;
const MIDDLE = WIDE / 2;
/** The beam along the top of the wall. The pies that land this round are on it. */
export const BEAM = 22;
/** So far down hang the bulbs. */
export const BULB = 19;
/** The top of the table, before the cloth goes over the edge. */
export const BOARD = 13;
/** How large a pie is drawn, cherry included. */
const PIE = { wide: 108, high: 68 };

/** A phone with less room than this is a small one. */
const SMALL = 560;
/** Figure units, elbow to elbow, and from the table to the top of the tallest hat. */
const BODY = 122;
const TALL = 146;
/** In the choir, neighbours in the same row are this much apart, in bodies. */
const LOOSE = 1.16;
/** The back row stands higher by this much of a person: over the hats of the front row. */
const STEP = 0.76;

export interface Spot {
  id: PlayerId;
  /** The middle of them, and the edge that they sit behind. */
  x: number;
  y: number;
  k: number;
  back: boolean;
}

/** How the world is drawn: scaled, then moved. */
export interface Shot {
  z: number;
  x: number;
  y: number;
}

export interface Plan {
  h: number;
  small: boolean;
  n: number;
  /** Where the counter begins, and how high its parts are. */
  counter: { top: number; line: number; hold: number; things: number };
  /** The far edge of the table. */
  table: number;
  /** So much of it can be seen above the counter, cards included. */
  deck: number;
  /** Everybody's card on the front of the table, by the middle of its upper edge. More than four of them go in two rows. */
  cards: { x: number; y: number; wide: number; high: number }[];
  /** The end of the cloth. */
  hem: number;
  /** In the show: from here down there are words. */
  floor: number;
  pitch: number;
  k: number;
  /** The edge that the back row sits behind. Null: everybody is in one row. */
  tier: number | null;
  spots: Spot[];
  /** The top of each rafter, from the one that lands now, and how large a pie is up there: the longer it takes, the farther away. */
  rafters: { y: number; k: number }[];
  /** Under the thumb: how large heads are, where the top of every head is, and how much there is to see above the beam. */
  look: { head: number; crown: number; loft: number };
  shots: { pick: Shot; look: Shot; show: Shot };
}

/** `ids` is who sits there. `below` is what the hub has put under the picture at the end: the barn doesn't get smaller for it, there is only less of the cloth. */
export function planOf(room: number, ids: readonly PlayerId[], below = 0): Plan {
  const h = room + below;
  const n = Math.max(1, ids.length);
  const small = h < SMALL;
  const tall = h > 690;
  const counter = { top: 0, line: small ? 58 : 66, hold: small ? 54 : 62, things: small ? 150 : tall ? 212 : 180 };
  counter.top = h - counter.line - counter.hold - counter.things - 10;
  const deck = n > 4 ? 58 : 52;
  const table = counter.top - deck;

  /* How large everybody can be: in one row, or like a choir with every other one behind. */
  const air = table - BEAM - BULB - 2;
  const wide = WIDE / n / BODY;
  const row = Math.min(1.5, wide, air / TALL);
  const choir = Math.min((2 * WIDE) / n / (BODY * LOOSE), air / (TALL * (1 + STEP)));
  const steps = n > 4 && choir > row * 1.1;
  const k = steps ? choir : row;
  const edge = Math.max(WIDE / n / 2, 60 * k);
  const pitch = n > 1 ? (WIDE - 2 * edge) / (n - 1) : WIDE;
  const tier = steps ? table - Math.min(air - TALL * k, 0.9 * TALL * k) : null;
  const spots = ids.map((id, i) => ({ id, x: n > 1 ? edge + i * pitch : MIDDLE, y: tier !== null && i % 2 === 0 ? tier : table, k, back: tier !== null && i % 2 === 0 }));

  /* Under the thumb: a row of heads, the bulbs, the beam, and three more rafters above it. */
  const heads = small ? 62 : 74;
  const head = Math.min(pitch / 108, heads / 92, k);
  const crown = counter.top - Math.min(heads, 118 * head);
  const beam = crown - BULB - BEAM - 2;
  // A little wider than the head it is for. That is the picture of the evening.
  const now = Math.min(1.12, (pitch * (n > 5 ? 1.3 : 1.18)) / PIE.wide, (beam * 0.46 - 8) / PIE.high);
  // The ones that wait are smaller, but large enough to see that they are asleep. They may stand in front of each other.
  const next = Math.min(now * 0.9, (n > 4 ? pitch * 1.2 : Math.max(70, beam * 0.4)) / PIE.wide);
  const rafters = [
    { y: 0, k: now },
    { y: -0.35 * beam, k: next },
    { y: -0.6 * beam, k: next * 0.86 },
    { y: -0.8 * beam, k: next * 0.72 },
  ];

  /* The show: as large as the row allows with everybody's card in the picture, over a strip for the words. */
  const cards = cardsOf(n, pitch, table, spots);
  const z = Math.min(1.3, Math.max(1, (wide * 1.02) / k), (MIDDLE - 4) / (MIDDLE - (cards[0]?.x ?? MIDDLE) + (cards[0]?.wide ?? 0) / 2));
  const words = below ? below - 6 : small ? 104 : 122;
  const show = { z: tier === null ? z : 1, x: 0, y: 0 };
  show.x = MIDDLE * (1 - show.z);
  // Not in the middle: a little of the loft over them, for what comes from there, and the rest is cloth for whoever is behind it.
  const spare = h - words - (table + deck + 4) * show.z;
  show.y = spare * (spare > 60 ? 0.62 : 1);

  return {
    h,
    small,
    n,
    counter,
    table,
    deck,
    cards,
    hem: (h - show.y) / show.z - 40,
    floor: h - words,
    pitch,
    k,
    tier,
    spots,
    rafters,
    look: { head, crown: crown - beam, loft: beam },
    shots: { pick: { z: 1, x: 0, y: 0 }, look: { z: 1, x: 0, y: beam }, show },
  };
}

function cardsOf(n: number, pitch: number, table: number, spots: readonly Spot[]): Plan["cards"] {
  const y = table + BOARD - 1;
  if (n <= 4) {
    const wide = Math.min(126, pitch - 7);
    return spots.map((s) => ({ x: Math.min(MIDDLE * 2 - wide / 2 - 2, Math.max(wide / 2 + 2, s.x)), y, wide, high: 38 }));
  }
  // Whoever sits in front has theirs in the upper row, and nobody's lies on anybody else's.
  const wide = Math.min(118, (WIDE - 10) / Math.ceil(n / 2) - 3);
  return spots.map((s, i) => {
    const before = Math.floor(i / 2);
    const after = Math.ceil((n - i) / 2) - 1;
    const x = Math.min(WIDE - 3 - wide / 2 - after * (wide + 3), Math.max(3 + wide / 2 + before * (wide + 3), s.x));
    return { x, y: y + (i % 2 ? 0 : 23), wide, high: 21 };
  });
}

/** The camera goes close to some of them, all in the picture, but never closer than `most`. */
export function near(plan: Plan, ids: readonly PlayerId[], most = Math.max((plan.tier === null ? 1.42 : 1.15) / plan.k, plan.shots.show.z * 1.2)): Shot {
  const who = plan.spots.filter((s) => ids.includes(s.id));
  if (!who.length) return plan.shots.show;
  const xs = who.map((s) => s.x);
  /** The middle of a face, about. */
  const ys = who.map((s) => s.y - 78 * plan.k);
  const [left, right] = [Math.min(...xs), Math.max(...xs)];
  const z = Math.max(plan.shots.show.z, Math.min(most, WIDE / (right - left + 190 * plan.k)));
  // Nobody at the end of the table gets an empty half of a phone beside them.
  const free = MIDDLE / z;
  const x = Math.min(WIDE + 20 - free, Math.max(free - 20, (left + right) / 2));
  const y = (Math.min(...ys) + Math.max(...ys)) / 2;
  // Not much of the loft over them, and in the front row their cards stay clear of the words.
  const cards = who.some((s) => s.back) ? plan.h : plan.floor - (plan.table + plan.deck) * z;
  return { z, x: MIDDLE - x * z, y: Math.min(plan.h * 0.2, plan.h * 0.45 - y * z, cards) };
}

/** The same for whoever is under the table: from the chalk on the wall down to their eyes at the end of the cloth. */
function under(plan: Plan, ids: readonly PlayerId[]): Shot {
  const end = plan.hem + 12;
  const shot = near(plan, ids, plan.h / (end - BEAM - BULB));
  return { ...shot, y: plan.h - end * shot.z };
}

export const mixShots = (a: Shot, b: Shot, k: number): Shot => (k <= 0 ? a : k >= 1 ? b : { z: lerp(a.z, b.z, k), x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k) });

/** Where something in the barn is on the phone. */
export const onPhone = (s: Shot, x: number, y: number): { x: number; y: number } => ({ x: x * s.z + s.x, y: y * s.z + s.y });
/** And the other way round. */
export const inBarn = (s: Shot, x: number, y: number): { x: number; y: number } => ({ x: (x - s.x) / s.z, y: (y - s.y) / s.z });

/* ------------------------------------------------------------------ */
/* The show                                                             */
/* ------------------------------------------------------------------ */

/** From the top edge to a face. Nobody is that fast. */
export const FALL = 0.18;
/** The tin stays where it is for so long, and is on the table by then. */
export const STUCK = 0.34;
export const SLID = 0.78;
/** Nothing but cream for a breath. Then one eye comes through it, and then the other. */
export const EYE = 0.96;
export const EYES = 1.2;
/** Under the table, and back up as far as the eyes. */
const DROP = 0.17;
const PEEP = 0.24;

export interface Reel {
  times: Timeline;
  landings: readonly Landing[];
  /** When the lights come on again, in the last round. */
  light: number;
  shot(t: number, calm?: boolean): Shot;
  /** 0: at the table, 1: out of sight. `eyes` is how much of them shows when only their eyes do. */
  down(id: PlayerId, t: number, eyes: number): number;
  /** Everything jumps once when it hits: so many units. */
  jolt(t: number): number;
}

export function reelOf(plan: Plan, o: Pick<Show, "landings" | "did" | "flinched">, times: Timeline): Reel {
  const { landings } = o;
  const flinched = o.flinched.map((f) => f.id);
  const ducked = Object.keys(o.did).filter((id) => o.did[id] === "duck");
  const first = times.lands[0] ?? null;
  const base = plan.shots.show;
  const hits = landings.flatMap((l, i) => (l.how === "ducked" ? [] : [times.lands[i]]));
  const close = hits.length ? near(plan, landings.map((l) => l.at)) : under(plan, landings.length ? landings.map((l) => l.at) : flinched);
  /** Where the creeping ends: in a bang, or in nothing. */
  const from = times.hush + WHISTLE;

  return {
    times,
    landings,
    light: first ?? times.peek,
    shot(t, calm) {
      // The points fly home, so everybody has to be in the picture again.
      const back = times.points - 0.05;
      if (!landings.length && !flinched.length) return base;
      if (calm) return t < from || t >= back ? base : close;
      // Nearer and nearer while everybody looks up, and the same whether something comes or not.
      const creep = 0.35 * easeInOut(ramp(t, times.hush, from));
      const k = lerp(creep, 1, first !== null ? easeOut(ramp(t, from, from + 0.16)) : easeInOut(ramp(t, from, times.peek)));
      return mixShots(base, close, k * (1 - easeInOut(ramp(t, back, back + 0.45))));
    },
    down(id, t, eyes) {
      if (!ducked.includes(id) || t < times.acts) return 0;
      const nothing = flinched.includes(id);
      // Nothing came: they stay down there for a while with only their eyes out. Otherwise there is something to look at.
      const up = nothing ? times.points + 0.7 : times.peek + 0.75;
      if (t < times.peek) return easeOut(ramp(t, times.acts, times.acts + DROP));
      if (t < up) return 1 - (1 - eyes) * easeOut(ramp(t, times.peek, times.peek + PEEP));
      return eyes * (1 - easeOut(ramp(t, up, up + 0.4)));
    },
    jolt(t) {
      let y = 0;
      for (const at of hits) if (t >= at && t < at + 0.3) y += 6 * Math.cos((t - at) * 34) * (1 - (t - at) / 0.3);
      return y;
    },
  };
}
