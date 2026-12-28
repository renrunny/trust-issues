/**
 * Who does what at which second. Pure: what the rules have stored and a second
 * go in, and out comes how far the tower leans, what face its owner makes, and
 * where the waiter is with his glove.
 */

import type { PlayerId } from "@/hub/contract";
import { easeInOut, easeOut, lerp, ramp } from "@/party/time";
import { dread, falling, FALL_SECONDS, FINALE, LEAN_SECONDS, leftOf, rightOf, SHOW, type Landing, type LastFall, type Outcome, type Piece, type Show, type Tower } from "./engine";
import type { PoseName } from "./person";
import { aside, CLEAR, creak, flat, haul, hushed, jolt, LAST, nod, settle, sideOf, slideAt, sway, type Fall } from "./stage";

/** The tower in front of me before anybody knows, and what I have done to it. */
export interface Turn {
  phase: "drop" | "lock" | "show";
  round: number;
  /** How long the hook swings in this round. */
  window: number;
  /** The waiter looks after me. */
  away: boolean;
  /** Something of mine hangs on the hook. */
  holding: boolean;
  tower: Tower;
  /** What I have let go of. */
  drop: (Landing & { piece: Piece; x: number }) | null;
  /** From the creaking on. */
  act: Act | null;
}

/** The show, as far as my phone is in it. */
export interface Act {
  mine: Outcome;
  /** What becomes of my tower at my neighbor's, and of theirs. */
  right: Outcome;
  left: Outcome;
  /** What arrives here, and what arrives there. */
  next: Tower;
  sent: Tower;
  last: { mine: LastFall; right: LastFall; left: LastFall } | null;
  /** My tower fell on them, now or after the last slide. */
  fall: Fall | null;
  lastFall: Fall | null;
}

export function sidesOf(show: Show, me: PlayerId): Omit<Act, "fall" | "lastFall"> | null {
  const { outcomes, next, finale, row } = show;
  if (!outcomes[me]) return null;
  const [r, l] = [rightOf(row, me), leftOf(row, me)];
  return { mine: outcomes[me], right: outcomes[r], left: outcomes[l], next: next[me], sent: next[r], last: finale && { mine: finale[me], right: finale[r], left: finale[l] } };
}

/** The waiter's hand is on its way until here, in seconds of the show. */
const SET_DOWN = 0.7;
/** Seconds since something landed on the tower that the thumb let go of `s` seconds ago, or the waiter. */
export const sinceBump = (turn: Turn, t: number, s: number): number => (turn.act && (turn.act.mine.how === "waiter" || turn.act.mine.how === "held") ? t - SET_DOWN : s - FALL_SECONDS);

/* ------------------------------------------------------------------ */
/* How far it leans                                                    */
/* ------------------------------------------------------------------ */

/** Since the tower that stands here has arrived. A fresh tray has always been here. */
const since = (turn: Turn, t: number): number => (turn.round === 1 ? 9 : t + (turn.phase === "lock" ? turn.window : 0) + SHOW.end - SHOW.dock);

/** The tower in front of me. `now`: seconds that all phones share and that never start again. */
export function leanAt(turn: Turn, t: number, s: number, now: number): number {
  const { tower, drop, act } = turn;
  const bump = sinceBump(turn, t, s);
  if (!act) {
    const to = drop && !drop.missed ? settle(tower.lean, drop.lean, bump) : tower.lean;
    return to + (turn.phase === "show" ? 0 : jolt(since(turn, t))) + sway(now, drop && bump > 0 ? hushed(drop.lean) : dread(tower));
  }
  const { mine, sent } = act;
  const at = settle(tower.lean, mine.lean, bump);
  if (t < SHOW.tip) return at + creak(t, mine.lean, now) + sway(now, hushed(mine.lean)) * (1 - ramp(t, 0, 0.6));
  const rest = mine.lean + nod(t - SHOW.tip, mine.lean, mine.saved);
  if (t < SHOW.slide) return rest + sway(now, dread(mine)) * ramp(t, SHOW.tell, SHOW.slide);
  return onTheWay(mine.lean, sent.lean, t, now);
}

/** Between two phones. Both of them ask here, so it is the same tower. */
const onTheWay = (from: number, to: number, t: number, now: number): number => {
  const k = slideAt(t);
  return lerp(from, to, k) + haul(t) + lerp(sway(now, dread({ lean: from })), sway(now, dread({ lean: to })), k);
};

/** The tower that comes in from the left. */
export function leanIn(act: Act, t: number, now: number): number {
  const { left, next, last } = act;
  if (t < SHOW.dock) return onTheWay(left.fell ? 0 : left.lean, next.lean, t, now);
  const rest = next.lean + jolt(t - SHOW.dock);
  if (!last) return rest + sway(now, dread(next));
  // The last stop: nobody can do anything any more, and it groans for a while.
  const s = t - FINALE.fall;
  if (s < 0) return rest + sway(now, dread(next)) * (1 - ramp(t, SHOW.dock, FINALE.fall)) + creak(ramp(t, SHOW.dock + 0.3, FINALE.fall) * (SHOW.tip - 0.01), next.lean, now);
  if (last.mine.held) return settle(next.lean, 0, s);
  return next.layers.length ? next.lean + nod(s, next.lean, false) : 0;
}

/* ------------------------------------------------------------------ */
/* Whoever stands behind it                                            */
/* ------------------------------------------------------------------ */

interface Doing {
  pose: PoseName;
  /** On which side of the tower. */
  side: -1 | 1;
  /** How far from the edge of the tray. */
  off: number;
  /** Under a fall, they stand where it comes down. */
  under: Fall | null;
  /** How flat they are. 1: not at all. */
  flat: number;
  /** How far they lean over, in degrees. */
  tilt: number;
}
const WIDE_ARMS: readonly PoseName[] = ["palms", "helpless", "cheer"];
/** Beside a tower that leans like that. */
const stand = (pose: PoseName, lean: number, more: Partial<Doing> = {}): Doing => ({ pose, side: sideOf(lean), under: null, flat: 1, ...aside(lean, WIDE_ARMS.includes(pose)), ...more });
/** Over to the phone beside this one, but never into the tower. */
const peer = (way: "left" | "right", lean: number): Doing => {
  const to = way === "left" ? -1 : 1;
  return stand(way === "left" ? "peerLeft" : "peerRight", lean, { tilt: to === sideOf(lean) ? to * 7 : 0 });
};

/** Between the goose and the bathtub: two eyes. They have time to blink, and to look up at what is still on its way. `s`: seconds since it gave way. */
function buried(fall: Fall, s: number): Doing {
  const first = Math.min(...fall.hits);
  const still = Math.max(first, ...fall.hits.filter((h) => h < LAST)) + 0.07;
  const shut = [still + 0.1, LAST, LAST + 0.6, LAST + 0.8, LAST + 1.4].some((from) => s >= from && s < from + 0.1);
  const pose = s < 0.1 ? "hold" : s < first ? "shout" : s < still ? "hit" : shut ? "blink" : s > LAST - 0.34 && s < LAST ? "up" : "stare";
  return stand(pose, fall.lean, { under: fall, tilt: 0, flat: flat(fall, s) });
}
/** Up again, and a bit further than that. `s`: seconds since the heap went over the edge. */
const upAgain = (s: number): number => (s < 0.12 ? 0.8 : 1 + 0.16 * Math.exp(-6 * (s - 0.12)) * Math.cos(16 * (s - 0.12)));

export function doingAt(turn: Turn, t: number, s: number): Doing {
  const { act, tower, drop, away } = turn;
  if (!act) {
    if (away && !turn.holding) return stand("asleep", tower.lean);
    const bad = falling(tower.lean);
    if (!drop) {
      if (turn.phase === "lock") return stand("flat", tower.lean);
      if (bad) return stand(turn.round > 1 && t < 0.9 ? "shout" : turn.holding ? "steady" : "fret", tower.lean);
      return stand(turn.holding ? "aim" : "rest", tower.lean);
    }
    if (s < FALL_SECONDS) return stand(bad ? "hold" : "aim", tower.lean);
    // Whatever it did: whoever was handed a tower that is coming down hangs on to it, and nobody can tell the difference.
    if (bad) return stand("hold", drop.lean);
    if (drop.missed) return stand(s < 1 ? "helpless" : "palms", tower.lean, clearOf(drop.x));
    const how = hushed(drop.lean);
    if (s < FALL_SECONDS + LEAN_SECONDS) return stand(how >= 2 ? "fret" : "aim", drop.lean);
    return stand(how >= 2 ? "sly" : "proud", drop.lean);
  }

  const { mine, left, right, next, last } = act;
  const here = mine.lean;
  if (mine.how === "held") return stand("asleep", t < SHOW.slide + 0.8 ? here : next.lean);
  const beside = mine.how === "miss" && !mine.fell ? clearOf(mine.x) : {};
  if (t < SHOW.tip) return stand("hold", here, beside);
  if (t < SHOW.slide) {
    if (act.fall) {
      if (t < CLEAR) return buried(act.fall, t - SHOW.tip);
      return stand(t < CLEAR + 0.12 ? "blink" : "glum", here, { under: act.fall, tilt: 0, flat: upAgain(t - CLEAR) });
    }
    if (mine.saved) return stand(t < SHOW.tip + 0.4 ? "hold" : t < SHOW.tell - 0.05 ? "relief" : "cheer", here);
    if (t < SHOW.tip + 0.55) return stand("steady", here, beside);
    // Whoever missed the tray, or never let go, has nothing to be proud of.
    const sorry = mine.how !== "drop";
    if (t < SHOW.tell + 0.5) {
      if (right.fell || (!left.fell && !sorry)) return { ...peer("right", here), ...beside };
      return left.fell ? { ...peer("left", here), ...beside } : stand("palms", here, beside);
    }
    if (rightPaid(act)) return stand("cheer", here, beside);
    if (sorry) return stand("palms", here, beside);
    if (right.saved && right.from !== null) return stand("flat", here);
    return stand(dread(mine) >= 2 ? "sly" : "proud", here);
  }

  if (t < SHOW.dock) {
    // The brakes.
    const braking = last ? { tilt: 9 * ramp(t, SHOW.slide + 0.5, SHOW.dock - 0.3) } : {};
    if (t < SHOW.slide + 0.65) return stand(act.fall ? "glum" : "wave", here, braking);
    return falling(next.lean) && t > SHOW.slide + 1.05 ? stand("fret", next.lean, braking) : { ...peer("left", next.lean), ...braking };
  }
  if (!last) return stand(falling(next.lean) ? "shout" : falling(act.sent.lean) ? "ceiling" : "rest", next.lean);

  const q = t - FINALE.fall;
  if (last.mine.held) return stand("asleep", next.lean);
  if (q < 0) return stand("palms", next.lean, { tilt: aside(next.lean, true).tilt + 9 * Math.exp(-7 * (t - SHOW.dock)) * Math.cos(9 * (t - SHOW.dock)) });
  if (act.lastFall) return buried(act.lastFall, q);
  if (q < 0.5) return stand("steady", next.lean);
  return t < FINALE.tellFall ? peer(last.right.fell || !last.left.fell ? "right" : "left", next.lean) : stand("cheer", next.lean);
}

/** The thing that missed lies on one side of the tower, so they stand on the other. */
const clearOf = (x: number): Partial<Doing> => ({ side: x > 0 ? -1 : 1, tilt: 0 });

/** What fell over there was mine, and I'm paid for it. */
export const rightPaid = (act: Act): boolean => act.right.fell && act.right.pot > 0;

/* ------------------------------------------------------------------ */
/* The waiter                                                          */
/* ------------------------------------------------------------------ */

interface Serving {
  /** 0: beside the tower. 1: gone, off the right edge. */
  out: number;
  /** 0: down on the tray. 1: well above it. */
  up: number;
  /** There is something in his hand. */
  full: boolean;
}
const GONE: Serving = { out: 1, up: 1, full: false };

export function waiterAt(turn: Turn, t: number): Serving {
  const { act, phase, drop, away } = turn;
  const q = t - FINALE.fall;
  if (act?.last?.mine.held && q > -0.6) return { out: Math.max(1 - easeOut(ramp(q, -0.55, -0.1)), ramp(q, 1.1, 1.7) ** 2), up: 0, full: false };
  if (act) {
    if (act.mine.how !== "waiter" && act.mine.how !== "held") return GONE;
    return { out: ramp(t, SET_DOWN + 0.15, SET_DOWN + 0.75) ** 2, up: 1 - easeInOut(ramp(t, 0.15, SET_DOWN)) + 0.5 * ramp(t, SET_DOWN + 0.05, SET_DOWN + 0.35), full: t < SET_DOWN };
  }
  if (drop || turn.holding) return GONE;
  if (phase === "lock") return { out: away ? 0 : 1 - easeOut(ramp(t, 0.3, 0.8)), up: 1, full: true };
  return away ? { out: 1 - easeOut(ramp(t, 0.3, 1)), up: 1, full: true } : GONE;
}
