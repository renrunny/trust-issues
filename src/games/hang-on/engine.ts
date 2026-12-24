/** Who is hanging on to whom, and what that is worth. Pure, so that the rules, the TV and the simulations agree. */

import type { PlayerId } from "@/hub/contract";

/** What a hand can close around: a boat's rope, or somebody. */
export type Hold = "boat" | "boat2" | PlayerId;

/** Something on the water ahead, announced before anybody chooses. */
export type Sign = "bridge" | "ramp" | null;

export interface Ride {
  /** Steps from the boat: 1 has the rope. Missing for everyone whose chain ends nowhere. */
  depth: Record<PlayerId, number>;
  /** Which boat they went with. */
  boat: Record<PlayerId, "boat" | "boat2">;
  /** How many hang directly on them (or, for nobody, 0). */
  hangers: Record<PlayerId, number>;
  /** Grabbed something, but it wasn't going anywhere. */
  left: PlayerId[];
  /** Knocked off by the bridge. */
  bonked: PlayerId[];
  /** Went over the ramp. */
  flew: PlayerId[];
  points: Record<PlayerId, number>;
}

export const isBoat = (h: Hold | undefined): h is "boat" | "boat2" => h === "boat" || h === "boat2";

/** From this many people on, a second boat ties up at the jetty. */
export const TWO_BOATS_FROM = 7;
/** The bridge takes everybody this far back. */
export const BRIDGE_FROM = 3;
export const RAMP_BONUS = 3;

/** `holds` has only the people who grabbed something. */
export function ride(holds: Readonly<Record<PlayerId, Hold>>, sign: Sign, times = 1): Ride {
  const ids = Object.keys(holds);
  const out: Ride = { depth: {}, boat: {}, hangers: {}, left: [], bonked: [], flew: [], points: {} };
  for (const id of ids) {
    let at: Hold = id;
    let steps = 0;
    // Follow the arms until there is a rope, a loop, or somebody holding nothing.
    while (!isBoat(at) && holds[at] !== undefined && steps <= ids.length) {
      at = holds[at];
      steps++;
    }
    if (isBoat(at)) {
      out.depth[id] = steps;
      out.boat[id] = at;
    } else out.left.push(id);
  }
  for (const id of ids) {
    const depth = out.depth[id];
    const hangers = ids.filter((o) => holds[o] === id).length;
    out.hangers[id] = hangers;
    if (depth === undefined) {
      out.points[id] = 0;
      continue;
    }
    if (sign === "bridge" && depth >= BRIDGE_FROM) {
      out.bonked.push(id);
      out.points[id] = 0;
      continue;
    }
    const flew = sign === "ramp" && depth === 2;
    if (flew) out.flew.push(id);
    out.points[id] = (depth + hangers + (flew ? RAMP_BONUS : 0)) * times;
  }
  return out;
}

/**
 * What you may not grab this time: the person you held last time, or the boat
 * if you were the only one who had it (wet hands). Everything else is fine.
 */
export function barred(last: Readonly<Record<PlayerId, Hold>>, me: PlayerId): Hold | null {
  const mine = last[me];
  if (mine === undefined) return null;
  if (!isBoat(mine)) return mine;
  return Object.values(last).filter((h) => h === mine).length === 1 ? mine : null;
}

/**
 * The order in which the TV draws the arms: from whoever is most exciting to
 * find out about last. People on the rope come late, because everybody wants
 * to know whether there is one, and the arm that closes a loop comes last.
 */
export function armOrder(holds: Readonly<Record<PlayerId, Hold>>, r: Ride): PlayerId[] {
  const heat = (id: PlayerId) => (r.depth[id] === undefined ? 50 : 100 - r.depth[id] * 10);
  const saved = Object.keys(r.depth).length > 0;
  // If somebody has the boat, the rope is the last arm. If nobody has, the loop is.
  return Object.keys(holds).sort((a, b) => (saved ? heat(a) - heat(b) : r.hangers[a] - r.hangers[b]) || (a < b ? -1 : 1));
}

/** When things happen in the show, in seconds. The TV plays by the same numbers. */
export const SHOW = {
  /** The first arm shoots out. */
  arms: 0.7,
  /** Between two arms; a full lake goes faster. */
  gap: (n: number) => Math.min(0.85, 5 / Math.max(1, n)),
  /** From the last arm to the engine. */
  hold: 1.1,
  /** The ride itself, then the points. */
  go: 6.2,
  points: 2.6,
} as const;

export function showTimes(arms: number): { arms: number[]; go: number; points: number; end: number } {
  const at = Array.from({ length: arms }, (_, i) => SHOW.arms + i * SHOW.gap(arms));
  const go = (at[at.length - 1] ?? SHOW.arms) + SHOW.hold;
  const points = go + SHOW.go;
  return { arms: at, go, points, end: points + SHOW.points };
}

/** The people in a loop of arms that `id` is caught in, or [] if their chain ends at somebody holding nothing. */
export function loopOf(holds: Readonly<Record<PlayerId, Hold>>, id: PlayerId): PlayerId[] {
  const seen: PlayerId[] = [];
  let at: Hold = id;
  while (!isBoat(at) && holds[at] !== undefined && !seen.includes(at)) {
    seen.push(at);
    at = holds[at];
  }
  const start = seen.indexOf(at);
  return start < 0 ? [] : seen.slice(start);
}
