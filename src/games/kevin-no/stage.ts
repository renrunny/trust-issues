/**
 * Where the flock is on the TV at every moment, and what happens when. Pure
 * arithmetic: Farm.tsx asks sixty times a second and moves what is on the page.
 * Where the dogs stand is in places.ts, what the camera does in camera.ts.
 */

import { easeOut, lerp, ramp } from "@/party/time";
import { showTimes } from "./engine";
import type { Field } from "./field";
import { kevinAt, lampsOut, LISTENS, nothingMoves, pauseOf, restOf, STEPS_IN, stopsAt, throughTent, toTheGate } from "./pace";
import type { View } from "./rules";
import { K, toView, whim, type At, type Moment } from "./scene";

/* ------------------------------------------------------------------ */
/* The flock                                                           */
/* ------------------------------------------------------------------ */

export interface Step extends At {
  /** Scene units a second, and which way across. */
  speed: number;
  dx: number;
}

/** Where sheep i is, `t` seconds after the woof. */
export function pathAt(path: readonly number[][], t: number, i: number): Step {
  const last = path.length - 1;
  const at = Math.min(last, Math.max(0, t * 10));
  const k = Math.min(last - 1, Math.floor(at));
  if (k < 0) return { ...toView([path[0][2 * i], path[0][2 * i + 1]]), speed: 0, dx: 0 };
  const [a, b] = [path[k], path[k + 1]];
  const f = at - k;
  const dx = (b[2 * i] - a[2 * i]) * K * 10;
  const dy = (b[2 * i + 1] - a[2 * i + 1]) * K * 10;
  const moving = t > 0 && at < last;
  return { x: lerp(a[2 * i], b[2 * i], f) * K, y: lerp(a[2 * i + 1], b[2 * i + 1], f) * K, speed: moving ? Math.hypot(dx, dy) : 0, dx: moving ? dx : 0 };
}

/** While nobody barks a sheep takes two steps now and then, never more. The number of the sheep decides, so nobody can tell who is who. */
export function wander(i: number, t: number): At & { walks: boolean; grazes: boolean } {
  const long = 4 + whim(i, 1) * 4;
  const at = t / long + whim(i, 2) * 7;
  const n = Math.floor(at);
  const spot = (k: number): At => ({ x: (whim(i, k * 2 + 10) - 0.5) * 15, y: (whim(i, k * 2 + 11) - 0.5) * 9 });
  const go = ramp((at - n) * long, 0, 0.9);
  const [a, b] = [spot(n), spot(n + 1)];
  return { x: lerp(a.x, b.x, go), y: lerp(a.y, b.y, go), walks: go > 0 && go < 1, grazes: whim(i, n + 900) > 0.25 };
}

/**
 * Whoever stops under the canvas would be standing on it in the picture. They
 * are drawn in front of the tent, feet on the grass, or behind it if that is
 * nearer. Never on it. This is how far they have to move for that.
 */
export function outOfTent(map: Field, at: At, big = false): number {
  const { tent } = map;
  if (!tent) return 0;
  const [l, r, t, b] = [tent.x * K - 14, (tent.x + tent.w) * K + 14, tent.y * K - 4, (tent.y + tent.h) * K];
  if (at.x < l || at.x > r || at.y < t || at.y > b) return 0;
  return !big && at.y < t + (b - t) * 0.35 ? t - 12 - at.y : b - 4 - at.y + ((at.x * 7) % 9);
}

/** The flock comes through the gate one by one: 0 is still in the gate, 1 is on its place. */
export const arriving = (i: number, t: number): number => easeOut(ramp(t, (i % 21) * 0.035, 1 + (i % 21) * 0.035));

/* ------------------------------------------------------------------ */
/* The show                                                            */
/* ------------------------------------------------------------------ */

/** On the last bark, but not into the pen: he stops somewhere and listens. */
export const listens = (v: Pick<View, "last" | "show">): boolean => v.last && !!v.show?.dogs.length && !v.show.inAt.length;

/** Everything that happens in a bark, in order. What is seen, heard and who pulls which face hangs on these. */
export function barkMoments(v: View): Moment[] {
  const { show, kevin } = v;
  if (!show) return [];
  const { map } = v.field;
  const times = showTimes(v.runs);
  const { woof } = times;
  const list: Moment[] = [];
  const add = (at: number, name: string) => list.push({ at, name });
  if (show.dogs.length) add(times.dogs, "dogs");
  if (nothingMoves(show.path) && !listens(v)) {
    // A cricket, and a sheep who begins to wonder.
    add(woof + (show.dogs.length ? 1.3 : 0.4), "crickets");
    add(woof + 1.3, "wonders");
    add(woof + 2.6, "waits");
  }
  show.dogs.forEach((d, i) => add(woof + i * 0.06, `bark:${d.id}`));
  add(woof, "woof");
  const pause = pauseOf(show, kevin, v.last, map);
  add(woof + (pause?.where === "field" ? pause.long + 0.1 : 0.12), "called");
  add(woof + 0.15, "plan");
  // Nobody's word hangs in front of the camera when it moves in on him.
  add(woof + Math.min(1.15, pause?.where === "gate" ? toTheGate(pause, v.field.scene === "evening" && !v.last) + 0.05 : 9), "hush");

  const his = show.inAt.find((e) => e.sheep === kevin)?.t;
  const home = his === undefined ? null : his + pause!.long;
  if (home !== null) {
    add(woof + his!, "gate");
    add(woof + home, "home");
    add(woof + home + STEPS_IN, "rest");
  } else if (kevin !== null && !v.last) add(woof + kevinAt(restOf(show.path, kevin), pause), "rest");
  let friends = 0;
  let counted = 0;
  // His ten belong to him alone. Whoever walked in with him is counted when that has sunk in.
  for (const e of show.inAt) {
    if (e.sheep === kevin) continue;
    const at = woof + (home !== null && e.t > his! - 0.4 ? Math.max(e.t, home + 0.6 + friends++ * 0.05) : e.t);
    counted = Math.max(counted, at + 1);
    add(at, `in:${e.sheep}`);
  }
  if (counted) add(counted, "counted");

  for (const e of throughTent(map, show.path, show.dressed)) {
    add(woof + e.from, `tent:${e.sheep}`);
    add(woof + e.to + (pause?.where === "tent" && e.sheep === kevin ? pause.long : 0), `dress:${e.sheep}`);
  }
  show.visits.forEach((e, i) => add(woof + e.t, `met:${i}`));
  if (listens(v)) {
    const stops = woof + stopsAt(show);
    add(stops, "listens");
    add(stops + LISTENS.left, "left");
    add(stops + LISTENS.right, "right");
    add(stops + LISTENS.circle, "circle");
    // Nobody. The lights go out behind him, and the one he was going to last of all.
    const n = show.visits.length;
    for (let i = 0; i <= n; i++) add(stops + LISTENS.dark + i * lampsOut(n), `out:${i < n ? i : "pen"}`);
  }
  add(times.names, "names");
  if (show.did === "no") add(times.line - 0.2, "shock");
  add(times.line, "line");
  add(times.line + 0.55, "pay");
  return list.sort((a, b) => a.at - b.at);
}
