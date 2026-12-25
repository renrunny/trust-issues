/** What Potato and Remote are up to when they aren't demonstrating anything. Same coordinates as demos.ts. */

import { easeInOut, easeOut, lerp, ramp } from "@/party/time";
import { potato, prop, remote, type Shown } from "./demos";
import { BRIEF, PLAQUE, REVEAL } from "./engine";
import { DUO } from "./stage";

/** From the top of the plinth down to the rug. */
const RUG = 60 / DUO;
/** Far enough to be gone, on the widest TV. */
const AWAY = 960;
/** On either side of whoever has won, for as long as it is about them: nobody jumps from one scene to the next. */
const BESIDE = { p: 178, r: -190 } as const;
const wave = (t: number, speed: number, wide: number) => Math.sin(t * speed) * wide;
const gallop = (t: number) => ({ turn: wave(t, 24, 8), y: RUG - Math.abs(wave(t, 24, 10)) });

/** Waiting for the people. One of them minds. */
export const idle = (): Shown => ({ p: potato(), r: remote({ l: "front", r: "front" }), props: [] });

/** The safety notice arrives in a hurry. */
export function brief(t: number, calm: boolean): Shown {
  const at = BRIEF.safety - 0.15;
  const p = potato({ x: 0 });
  if (calm) return { p, r: remote({ x: -120, y: RUG, hide: t < at, l: { x: 52, y: 6 } }), props: [prop("sign", { x: -178, y: RUG, hide: t < at })] };
  const run = ramp(t, at, at + 0.8);
  const trip = ramp(t, at + 0.8, at + 1.15);
  const up = easeInOut(ramp(t, at + 2.3, at + 2.7));
  const lie = -90 * trip * trip * (1 - up);
  const x = run < 1 ? lerp(AWAY, 330, run) : lerp(330, 176, easeOut(trip));
  // The sign carries on without it, and makes a perfect landing.
  const fly = ramp(t, at + 0.8, at + 1.45);
  const sway = wave(t - at - 1.45, 22, 14) * Math.exp(-Math.max(0, t - at - 1.45) * 4);
  return {
    p: { ...p, face: t > at + 0.8 && t < at + 1.9 ? "side" : "calm" },
    r: remote({
      hide: t < at,
      x,
      ...(run < 1 ? gallop(t) : { turn: lie, y: RUG - 26 * Math.abs(Math.sin((lie * Math.PI) / 180)) - 24 * Math.sin(trip * Math.PI) }),
      face: run < 1 ? "worried" : up < 1 ? "shut" : "sad",
      l: run < 1 ? { x: 30, y: -48, bend: 12 } : up < 1 ? "up" : "hang",
      r: run < 1 ? "out" : up < 1 ? "up" : "hip",
    }),
    props: [prop("sign", { hide: t < at, x: run < 1 ? x - 34 : lerp(296, -122, fly), y: run < 1 ? gallop(t).y - 118 : lerp(RUG - 118, 0, fly) - 150 * Math.sin(fly * Math.PI), turn: run < 1 ? -8 : fly < 1 ? -360 * fly : sway })],
  };
}

/** Somebody has to stay calm while everybody runs, asleep beside the clock. Somebody else doesn't. */
export function dash(t: number, calm: boolean, settled: boolean): Shown {
  const p = potato({ x: 125, face: "asleep", sy: calm ? 1 : 1 + wave(t, 2, 0.015) });
  if (settled) return { p: { ...p, face: "calm", x: 72 }, r: remote({ x: -78, face: "sad", sy: calm ? 1 : 0.95 + wave(t, 5, 0.02) }), props: [] };
  if (calm) return { p, r: remote({ hide: true }), props: [] };
  // Back and forth across the whole room, with nothing to show for it.
  const lap = t % 9;
  const right = lap < 4.5;
  const k = ramp(lap % 4.5, 0.6, 3.3);
  return { p, r: remote({ ...gallop(t), x: right ? lerp(-AWAY, AWAY, k) : lerp(AWAY, -AWAY, k), hide: k <= 0 || k >= 1, face: "shock", l: "up", r: "up" }), props: [] };
}

/** Under a frame with a sheet over it. They look up, and then at each other. */
export function curious(t: number, calm: boolean): Shown {
  const each = !calm && t % 3.4 > 2.1;
  return { p: potato({ x: 96, face: each ? "calm" : "up" }), r: remote({ x: -104, face: each ? "worried" : "up", l: "front", r: "front" }), props: [] };
}

/** They pull the sheet off the last contest. One of them would rather not have seen it. */
export function unveil(t: number, pull: number, calm: boolean): Shown {
  const ready = t < pull;
  const heave = calm ? 0 : ramp(t, pull - 0.45, pull) - ramp(t, pull, pull + 0.35);
  const saw = t > pull + 0.5;
  return {
    p: potato({ x: 96, face: saw ? "calm" : "up", sy: 1 - 0.1 * heave }),
    r: remote({ x: -104, sy: 1 - 0.08 * heave, turn: -6 * heave, face: saw ? "shut" : "up", l: ready ? "up" : saw ? "eyes" : "hang", r: ready ? "up" : saw ? "eyes" : "hang" }),
    props: [],
  };
}
export const reveal = (t: number, calm: boolean): Shown => unveil(t, REVEAL.title, calm);

/** The TV asks for more. Potato has no ears to cover, but it tries. */
export const calling = (): Shown => ({
  p: potato({ x: 96, face: "effort" }),
  r: remote({ x: -88, face: "shut", r: { x: 34, y: -22, bend: 14 }, l: "hip" }),
  props: [prop("megaphone", { x: -32, y: -112, turn: -10 })],
});

/**
 * The votes are level. Potato goes over there, takes its time, and gives somebody a push towards the middle. `x` is where that
 * somebody stands. Then it goes back up and looks as if nothing had happened. After a rematch the plinth is taken, so it comes
 * rolling in from the far side while the votes are still landing.
 */
export function push(t: number, verdict: number, x: number, away: boolean, calm: boolean): Shown {
  const side = x < 0 ? 1 : -1;
  // From behind, so that the push goes the right way.
  const next = x - side * 118;
  const home = { x: BESIDE.p, y: 0 };
  const r = remote({ x: away || t > verdict ? BESIDE.r : -78, l: "front", r: "front", hide: away });
  if (calm) return { p: potato(t < verdict ? { face: "side", hide: away } : home), r, props: [] };
  const nudge = ramp(t, verdict - 0.14, verdict) - ramp(t, verdict + 0.1, verdict + 0.4);
  const p = potato({ y: RUG, turn: side * 10 * nudge, face: t < verdict - 0.3 ? "side" : "calm" });
  const back = ramp(t, verdict + 0.6, verdict + 1.3);
  if (back > 0) return { p: { ...p, x: lerp(next, home.x, easeInOut(back)), y: lerp(RUG, 0, back) - 110 * Math.sin(back * Math.PI) }, r, props: [] };
  if (away) {
    const k = easeInOut(ramp(t, 0.1, verdict - 0.6));
    const from = -side * AWAY;
    return { p: { ...p, x: lerp(from, next, k) + side * 40 * nudge, turn: p.turn + side * 360 * Math.max(1, Math.round(Math.abs(from - next) / 290)) * k, face: "calm" }, r, props: [] };
  }
  const over = ramp(t, verdict - 1.15, verdict - 0.6);
  return { p: { ...p, x: lerp(72, next, easeInOut(over)) + side * 40 * nudge, y: lerp(0, RUG, over) - 110 * Math.sin(over * Math.PI) }, r, props: [] };
}

/** The winner, or the two of them, are measured for the museum. */
export function measure(t: number, two: boolean, calm: boolean): Shown {
  const up = 0.93 * (calm ? 1 : easeOut(ramp(t, 0.5, 1.1)));
  const tap = calm ? 0 : Math.max(0, wave(t, 5, 1)) * (t % 4 > 2.6 ? 1 : 0);
  return {
    p: potato({ x: BESIDE.p }),
    r: remote({ x: two ? -192 : -158, face: t % 3 > 1.6 && !calm ? "down" : "up", r: up > 0.5 ? { x: 40, y: -58, bend: 6 } : { x: 38, y: 60, bend: 6 }, l: "hip" }),
    props: [prop("tape", { x: two ? -150 : -114, sy: Math.max(0.08, up) }), prop("hammer", { x: BESIDE.p - 60, y: -52, turn: -24 - 30 * tap })],
  };
}

/** It hangs, crooked. Remote can just about reach the corner. When it slips again, Remote was looking the other way. */
export function admire(t: number, calm: boolean): Shown {
  const reach = t > PLAQUE.straighten - 0.15 && t < PLAQUE.name;
  const slipped = t > PLAQUE.crooked;
  return {
    p: potato({ x: BESIDE.p, face: t < PLAQUE.name ? "up" : "calm" }),
    r: remote({ x: BESIDE.r, y: reach && !calm ? -16 * Math.sin(ramp(t, PLAQUE.straighten - 0.15, PLAQUE.name) * Math.PI) : 0, sx: slipped ? -1 : 1, face: slipped ? "left" : "up", l: reach ? { x: 22, y: -138, bend: 8 } : "front", r: reach ? "hip" : "front" }),
    props: [prop("hammer", { x: BESIDE.p - 46, y: -30, turn: 28 })],
  };
}

/** Somebody has the middle of the stage, so these two make room. */
export const aside = (): Shown => ({ p: potato({ x: BESIDE.p, face: "side" }), r: remote({ x: BESIDE.r, l: "front", r: "front" }), props: [] });

/** When Remote has had enough and hangs itself in an empty frame, in seconds after the last scene has come on. */
export const HOP = { from: 2.6, to: 3.3 } as const;

/** The end. `own`: somebody won with a remote. `empty`: a frame nobody has filled, from the middle of the plinth to the bottom of its opening. */
export function finale(t: number, since: number, own: boolean, empty: { x: number; y: number; k: number } | null, calm: boolean): Shown {
  if (!own && empty) {
    // It looks up, it looks round, and then it helps itself.
    const up = calm ? 1 : ramp(since, HOP.from, HOP.to);
    const k = lerp(1, 0.47 * empty.k, up);
    return {
      p: potato({ x: BESIDE.p, face: up > 0 && since < 6 ? "up" : "calm" }),
      r: remote({ x: lerp(BESIDE.r, empty.x, easeInOut(up)), y: lerp(0, empty.y, up) - 90 * Math.sin(up * Math.PI), sx: k, sy: k, face: up >= 1 ? "proud" : since < 1.2 ? "up" : since < 2 ? "left" : "up", l: up > 0 ? "out" : "front", r: up > 0 ? "out" : "front" }),
      props: [],
    };
  }
  return {
    p: potato({ x: BESIDE.p, face: "side" }),
    r: remote(own ? { x: BESIDE.r, face: "proud", l: "front", r: "front", sy: calm ? 1 : 1 + wave(t, 9, 0.01) } : { x: BESIDE.r, face: "sad", l: "out", r: "out" }),
    props: [],
  };
}
