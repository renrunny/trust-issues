/** What the camera looks at, and when it moves. Pure: Farm.tsx asks sixty times a second. */

import { easeInOut, lerp, ramp } from "@/party/time";
import type { Side } from "./field";
import { showTimes } from "./engine";
import { LISTENS, nothingMoves, pauseOf, stopsAt, toTheGate } from "./pace";
import type { View } from "./rules";
import { TALL, VIEW, type At } from "./scene";
import { besidePen, penOf } from "./yard";

/** What it looks at, and how many times closer than the whole field. */
export interface Shot extends At {
  k: number;
}
export const WIDE: Shot = { x: VIEW.w / 2, y: VIEW.h / 2, k: 1 };

/** The yard goes on beyond the edge of the map, on the side with the pen. The camera may look that far. */
const BEYOND = 150;

/** As close to `at` as the edges of the picture allow. */
export function closeTo(at: At, k: number, pen: Side, beyond = BEYOND): Shot {
  const fit = (n: number, size: number, before: boolean, after: boolean) => Math.min(size + (after ? beyond : 0) - size / (2 * k), Math.max(size / (2 * k) - (before ? beyond : 0), n));
  return { x: fit(at.x, VIEW.w, pen === "left", pen === "right"), y: fit(at.y, VIEW.h, pen === "top", pen === "bottom"), k };
}

export function pan(a: Shot, b: Shot, t: number): Shot {
  if (t <= 0) return a;
  if (t >= 1) return b;
  return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), k: lerp(a.k, b.k, t) };
}

/** Where the picture has to be moved to. */
export const offset = (s: Shot): At => ({ x: VIEW.w / 2 - s.x * s.k, y: VIEW.h / 2 - s.y * s.k });

/** Is this completely in the picture? */
export function sees(s: Shot, box: { l: number; r: number; t: number; b: number }): boolean {
  const [w, h] = [VIEW.w / 2 / s.k, VIEW.h / 2 / s.k];
  return box.l >= s.x - w && box.r <= s.x + w && box.t >= s.y - h && box.b <= s.y + h;
}

/** Kevin, large, and whoever he is sitting next to. `feet` is where he stands. */
const onKevin = (feet: At, pen: Side): Shot => closeTo({ x: feet.x, y: feet.y - 38 }, 2.15, pen);

/** The pen and the ground beside it, for the count. */
export function penShot(map: View["field"]["map"]): Shot {
  const p = penOf(map);
  const aside = p.upright ? 0 : besidePen(map).x0 === "left" ? 44 : -44;
  return closeTo({ x: p.x + p.w / 2 + aside, y: p.y + p.h / 2 }, 1.75, p.side, 190);
}

/** Kevin in the gate, and everybody who is waiting for him behind it. And his hat has to be in it when he has gone in, too. */
function gateShot(map: View["field"]["map"], rest: At): Shot {
  const p = penOf(map);
  const y = (p.gy * 2 + p.y + p.h / 2) / 3 - 16;
  return closeTo({ x: (p.gx * 2 + p.x + p.w / 2) / 3, y: Math.min(y, rest.y - TALL + VIEW.h / 4) }, 2, p.side);
}

/** One move of the camera: from wherever it is to `to`. */
export interface Take {
  at: number;
  long: number;
  to: Shot;
}

export const filmed = (takes: readonly Take[], t: number): Shot => takes.reduce((s, take) => pan(s, take.to, easeInOut(ramp(t, take.at, take.at + take.long))), WIDE);

/**
 * How a bark is filmed: from above with everybody in it, and then Kevin.
 * `kevin` is where he comes to rest, or null while the TV doesn't know which
 * one he is. Then the camera knows as much as everybody else: it is quite sure
 * it has found him, and then it isn't. It looks at the `decoys`.
 */
export function takesOf(view: View, kevin: At | null, decoys: readonly At[]): Take[] {
  const { show, last, field } = view;
  if (!show) return [];
  const { map, scene } = field;
  const { side } = map.pen;
  const { woof, names, line } = showTimes(view.runs);
  // Together with the words. Until then everybody wants to see what their own dog has done.
  const at = line - 0.05;
  if (!kevin || view.kevin === null) {
    const [a, b] = decoys.map((d) => closeTo(d, 1.8, side));
    if (!a) return [];
    // With nobody moving at all it takes its time.
    const from = nothingMoves(show.path) ? woof + 0.3 : line - 0.1;
    return [{ at: from, long: line + 0.4 - from, to: a }, { at: line + 0.85, long: 0.4, to: b }, { at: line + 1.65, long: 0.55, to: WIDE }];
  }
  const close = onKevin(kevin, side);
  const pause = pauseOf(show, view.kevin, last, map);
  if (pause?.where === "gate") {
    // He is about to do it.
    const takes = [{ at: woof + toTheGate(pause, scene === "evening" && !last), long: 0.65, to: gateShot(map, kevin) }];
    // At night the whole row gets paid and everybody is up: that takes the whole field.
    return [...takes, last ? { at: names - 0.4, long: 0.5, to: WIDE } : { at, long: 0.6, to: close }];
  }
  if (last && show.dogs.length) {
    // He listens, large. Then everybody sees how far he can hear.
    const stops = woof + stopsAt(show);
    return [{ at: stops - 0.15, long: 0.45, to: closeTo({ x: kevin.x, y: kevin.y - 38 }, 1.75, side) }, { at: stops + LISTENS.circle - 0.2, long: 0.45, to: WIDE }, { at, long: 0.6, to: close }];
  }
  // Five seconds of nothing. The camera has all the time in the world, and Kevin.
  if (nothingMoves(show.path)) return [{ at: woof + 0.3, long: line - woof - 0.3, to: close }];
  // Not before everybody has stopped and has their points: they do that at the edges of the picture.
  return [{ at, long: 0.6, to: close }];
}
