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
  /** How many hang directly on them. */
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

/** Everybody with the most points, or [] if nobody has any. */
export function winners(scores: Readonly<Record<PlayerId, number>>): PlayerId[] {
  const best = Math.max(0, ...Object.values(scores));
  return best > 0 ? Object.keys(scores).filter((id) => scores[id] === best) : [];
}

/** The last picture has room for this many winners in the boat. */
export const ABOARD = 2;

/** The people in a loop of arms that `id` is caught in, or [] if their chain ends at a boat or at somebody holding nothing. */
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

/** How many arms there are between `id` and wherever their chain goes round or gives up. */
function stepsToTrouble(holds: Readonly<Record<PlayerId, Hold>>, id: PlayerId): number {
  const loop = loopOf(holds, id);
  let at: Hold = id;
  let n = 0;
  while (!isBoat(at) && holds[at] !== undefined && !loop.includes(at)) {
    at = holds[at];
    n++;
  }
  return n;
}

/**
 * The order in which the TV draws the arms, so that the news comes last. First
 * the chains that work, from the back to the rope. Then whoever hangs on
 * somebody lost, and then the loops, small ones last: the arm that closes one
 * is the arm the whole room has been waiting for.
 */
export function armOrder(holds: Readonly<Record<PlayerId, Hold>>, r: Ride): PlayerId[] {
  const ids = Object.keys(holds).sort((a, b) => (a < b ? -1 : 1));
  const riding = ids.filter((id) => r.depth[id] !== undefined).sort((a, b) => r.depth[b] - r.depth[a]);
  const lost = ids.filter((id) => r.depth[id] === undefined);
  const loops: PlayerId[][] = [];
  for (const id of lost) {
    const loop = loopOf(holds, id);
    if (loop.length && !loops.some((l) => l.includes(loop[0]))) loops.push(loop);
  }
  const caught = loops.flat();
  const hanging = lost.filter((id) => !caught.includes(id)).sort((a, b) => stepsToTrouble(holds, b) - stepsToTrouble(holds, a));
  return [...riding, ...hanging, ...loops.sort((a, b) => b.length - a.length).flat()];
}

/** When things happen in the show, in seconds. The rules, the TV and the phones all go by these. */
export interface Timeline {
  /** Each arm shoots out. */
  arms: number[];
  /** The music stops here, before the last arm. */
  hush: number;
  /** The boat leaves. In the seconds before it, everybody looks pleased and the captain looks round. */
  go: number;
  /** The first anybody says about it, when somebody is left behind or nobody rides. */
  news: number;
  /** A wave crosses the screen; when it covers everything (`cut`), the picture behind it changes to the ride. Null when nobody rides. */
  wave: number | null;
  cut: number | null;
  /** The bridge or the ramp comes into the picture. */
  sign: number | null;
  /** The last one in line swings right round the outside. */
  whip: number | null;
  points: number;
  end: number;
}

/** Half a wave: from its first drop to a full screen. */
export const WAVE_HALF = 0.25;
/** How long the captain keeps everybody waiting once the last arm is out. */
const HOLD = 1.7;
export const WHIP_SECONDS = 1.4;

export function showTimes(r: Ride & { order: readonly PlayerId[] }, sign: Sign): Timeline {
  const n = r.order.length;
  const gap = n <= 4 ? 1 : n <= 6 ? 0.9 : 4.5 / n;
  const arms = r.order.map((_, i) => 0.7 + i * gap + (i > 0 && i === n - 1 ? 0.6 : 0));
  const last = arms.at(-1) ?? 0.7;
  const go = last + HOLD;
  const depths = Object.values(r.depth);
  const base = { arms, hush: last - Math.min(1.1, gap), go };
  if (!depths.length) return { ...base, news: go + (n ? 2.2 : 1.2), wave: null, cut: null, sign: null, whip: null, points: go + 4.6, end: go + 7.2 };
  // The boat is out of the picture after 1.2 s. If somebody is still there, the room gets a moment to take that in, and then to read about it.
  const wave = go + 1.2 + (r.left.length ? 3 : 0);
  const cut = wave + WAVE_HALF;
  const whip = !sign && Math.max(...depths) >= 3 ? cut + 1.6 : null;
  const points = cut + (sign ? (r.bonked.length || r.flew.length ? 4 : 3.2) : whip ? 1.6 + WHIP_SECONDS + 0.1 : 1.7);
  return { ...base, news: go + 1.9, wave, cut, sign: sign ? cut + 0.3 : null, whip, points, end: points + 2.6 };
}

/** Without a TV the points are read on a phone that somebody has just picked up again. So long they stay up on top of `end`, if there are any. */
export const linger = (r: Pick<Ride, "depth">): number => (Object.keys(r.depth).length ? 2 : 0);
/** And the winners stay in the boat for so long, before each phone turns to the places. */
export const LAP_SECONDS = 6;
