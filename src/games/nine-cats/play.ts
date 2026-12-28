/**
 * Moves everything in the alley to where it is at second `t` of the running
 * clock. Whatever a reveal shows is already on the page: this only lifts the
 * blinds, throws the shoes and turns the heads.
 */

import type { PlayerId } from "@/hub/contract";
import { fmt } from "@/hub/kit";
import { easeBack, easeInOut, easeOut, lerp, ramp } from "@/party";
import { poseCat, type Pose } from "./cats";
import { rungAt, type Climb, type Shown } from "./engine";
import { lookAt, lower } from "./person";
import type { View } from "./rules";
import { move, put, see, size, turn, u, write, type Parts } from "./scene";
import { middleOf, numberSize, onBoard, pushed, sagAt, seatOf, WIDE, type AlleyPlan, type Box } from "./stage";
import { NEAR_GAP } from "./windows";
import { plankX, PLANK_COUNT } from "./world";

/** So long before a number a cat is on its way. */
const LEAP = 0.42;
/** The sheet comes in on its line, and goes. */
const PULL = 0.7;
/** From the window to the fence. */
export const THROW = 0.12;
export const FLIGHT = 0.42;
/** A blind goes up, and the last one takes its time. */
const UP = 0.17;
export const LAST_UP = 0.3;
/** My own window fills my phone: me, who has just shouted, or my number for a moment. It goes home in AWAY, and at HOME after a shout it is certainly there. */
const SHOUT = 1.6;
const MINE = 0.9;
const AWAY = 0.24;
export const HOME = 2.05;
/** The total rolls. The last time it is the longest eight tenths of the evening. */
export const ROLL = 0.35;
export const LAST_ROLL = 0.8;
/** The shoe comes back: it leaves the fence, and hits the window. */
const BACK = 0.15;
export const SLAM = 0.58;
/** Heads turn this slowly. After that nothing moves until the last blind does. */
const HEADS = 0.6;

/** A cat that has just landed: squeezed, then too long, then a cat again. */
const settle = (dt: number): number => (dt < 0 ? 1 : 1 - 0.36 * Math.exp(-8 * dt) * Math.cos(20 * dt));
const boing = (dt: number): number => (dt < 0 ? 0 : 1 + 1.6 * Math.exp(-6 * dt) * Math.sin(17 * dt));
/** Whoever pulls the cord of the last blind pulls it down a little first. */
const pull = (t: number, from: number): number => Math.sin(ramp(t, from - 0.16, from + 0.02) * Math.PI);
const toward = (x: number, goal: number): number => Math.max(-1, Math.min(1, (goal - x) / 90));

interface Alleyway {
  parts: Parts;
  plan: AlleyPlan;
  /** The height of the stage. */
  h: number;
  me: PlayerId;
  calm: boolean;
  /** The next picture is already there. */
  leaving: boolean;
  phase: View["phase"];
  climb: Climb | null;
  show: Shown | null;
  stopped: boolean;
  /** How many numbers there have been. */
  rungs: number;
  /** When the shoe at the sheet was thrown on this phone, by its own clock. */
  thrown: number | null;
  /** Everybody who has a window, with spaces between. */
  ids: string;
  boxes: Readonly<Record<PlayerId, Box>>;
  rows: readonly { id: PlayerId; n: number }[];
  callers: readonly PlayerId[];
  /** The total before the last blind is under the claim: whoever stopped the count takes a bow. */
  below: boolean;
  /** The total got there before the last blind, and whoever stopped it knows. */
  early: boolean;
  crossedAt: number | null;
}

export function playAlley(t: number, { parts, plan, h, me, calm, leaving, phase, climb, show, stopped, rungs, thrown, ids, boxes, rows, callers, below, early, crossedAt }: Alleyway): void {
  const counting = phase === "climb";
  const locked = phase === "lock";
  const showing = phase === "show" && show !== null;
  const claims = climb?.claims ?? [];
  const T = show?.times;
  const last = rows.length - 1;
  const star = rows[last]?.id ?? null;
  const now = performance.now() / 1000;
  const dt = (since: number) => t - since;
  const still = calm ? 1 : 0;

  /* The sheet, and the mark on it */
  const since = thrown === null ? -1 : now - thrown;
  const gone = showing ? easeInOut(ramp(t, 0.04, 0.42)) : 0;
  const come = counting ? easeOut(ramp(t, 0, PULL)) : 1;
  const sway = calm || !counting ? 0 : Math.sin(Math.min(t, PULL + 1) * 9) * 1.6 * Math.exp(-2.4 * Math.max(0, t - PULL * 0.6));
  put(parts.at("sheet"), "visibility", (showing && gone >= 1) || leaving ? "hidden" : "visible");
  put(parts.at("sheet"), "opacity", see(calm ? come * (1 - gone) : 1));
  put(parts.at("sheet"), "transform", calm ? "none" : move((1 - come) * 430 - gone * 440, 0, turn(sway + gone * 4)));
  // Nobody sees them behind the sheet, and what sticks out at its sides only looks untidy.
  put(parts.at("windows"), "visibility", showing || (counting && come < 1) ? "visible" : "hidden");
  const flown = calm ? 1 : ramp(since, 0, 0.2);
  const marked = (locked && stopped) || (showing && callers.length > 0);
  const bang = since < 0 ? Number(marked) : calm ? ramp(since, 0, 0.2) : ramp(since, 0.19, 0.31);
  put(parts.at("bang"), "visibility", bang > 0 && gone < 1 ? "visible" : "hidden");
  put(parts.at("bang"), "opacity", see(calm ? bang : 1));
  put(parts.at("bang"), "transform", calm ? turn(-7).trim() : move(-gone * 440, 0, `${turn(-7)}${size(1.5 - 0.5 * easeBack(bang))}`));

  /* The number. It swells on the beat, and never as far as the words above and below it */
  const rung = counting && climb ? rungAt(climb, t) : rungs - 1;
  const text = rung < 0 ? "" : fmt(claims[rung]);
  const fresh = counting && climb && rung >= 0 ? t - climb.ticks[rung] : 9;
  write(parts.at("number"), text);
  put(parts.at("number"), "font-size", u(numberSize(text || "0", plan.number)));
  put(parts.at("number"), "transform", size(calm ? 1 : 1 + 0.1 * Math.exp(-7 * fresh) * Math.cos(13 * fresh)).trim());
  // It may still be set back, so the mark doesn't only cover it.
  put(parts.at("number"), "opacity", bang > 0.3 ? "0" : see(calm ? 0.2 + 0.8 * ramp(fresh, 0, 0.2) : 1));
  // Not "visible": that would show them on a sheet that is hidden itself.
  put(parts.at("rules"), "visibility", rung < 0 ? "inherit" : "hidden");
  put(parts.at("unit"), "visibility", rung < 0 && parts.at("rules") ? "hidden" : "inherit");

  /* The shoe that is thrown at the number: from my own button, or from somewhere down there */
  const { button, number } = plan;
  if (since >= 0 && since < 1.1 && !calm && !showing) {
    const from = { x: 66, y: button.y + 20 };
    const goal = { x: WIDE / 2, y: number.y + number.h * 0.5 };
    const fall = Math.max(0, since - 0.2);
    const x = lerp(from.x, goal.x, flown) + fall * 210;
    const y = lerp(from.y, goal.y, easeOut(flown)) - Math.max(0, fall * 260) + fall * fall * 1500;
    put(parts.at("shoe:me"), "visibility", "visible");
    put(parts.at("shoe:me"), "transform", move(x, y, `${turn(-70 + flown * 330 + fall * 420)}${size(lerp(0.65, 1.25, flown))}`));
  } else put(parts.at("shoe:me"), "visibility", "hidden");

  /* The fence, and how it gives way */
  const top = showing ? lerp(plan.high, plan.low, calm ? 1 : easeInOut(ramp(t, 0.05, 0.5))) : plan.high;
  const count = showing || !counting ? rungs : 0;
  let weight = count;
  if (counting && climb) for (const tick of climb.ticks) weight += tick <= t ? (calm ? 1 : boing(t - tick)) : 0;
  const left = showing && show?.verdict === "right" && T ? ramp(t, T.verdict + 0.3, T.verdict + 2.6) : 0;
  weight *= 1 - left;
  put(parts.at("fence"), "transform", move(0, top));
  for (let i = 0; i < PLANK_COUNT; i++) put(parts.at(`plank:${i}`), "transform", `translate(0,${sagAt(plankX(i), weight).toFixed(2)}px)`);

  /* The cats */
  const focus = (of: number, x: number): readonly [number, number] => {
    // Up at whoever is the news: the caller, then the last blind, then the caller again.
    if (!showing || !T || !star) return [0, 0];
    const caller = callers.length ? middleOf(boxes[callers[0]]) : null;
    const end = middleOf(boxes[star]);
    const a = caller === null ? 0 : easeInOut(ramp(t, T.caller + THROW + FLIGHT + 0.1 + (of % 4) * 0.03, T.caller + 1.3));
    const b = last > 0 ? easeInOut(ramp(t, T.hush + 0.08 + (of % 5) * 0.03, T.hush + HEADS)) : 1;
    const c = caller === null ? 0 : easeInOut(ramp(t, T.turns[last] + LAST_ROLL + (of % 5) * 0.02, T.turns[last] + LAST_ROLL + 0.4));
    const first = caller === null ? 0 : toward(x, caller) * a;
    const then = lerp(first, toward(x, end), b);
    return [lerp(then, caller === null ? 0 : toward(x, caller), c), -Math.max(a, b)];
  };
  for (let i = 0; i < claims.length; i++) {
    const { x } = seatOf(i);
    const y = top + sagAt(x, weight) + 3;
    const pose: Pose = { x, y };
    const here = counting && climb ? t - climb.ticks[i] : i < rungs ? 9 : -9;
    const swing = calm || !counting ? 0 : Math.sin(t * (1.1 + weight * 0.12) + i * 1.9) * 9;
    if (here < -LEAP && !(i === 0 && counting && climb && t > climb.ticks[0] - 2)) pose.as = "none";
    else if (here < 0 && calm) pose.as = "none";
    else if (here < 0 && i === 0) {
      // The first one isn't in a hurry.
      const k = ramp(here, -2, -0.2);
      Object.assign(pose, { as: k < 1 ? "walk" : "sit", x: lerp(-40, x, k), y: top + 2, step: k * 7, way: 1 });
    } else if (here < 0) {
      // The others jump: from the ground, or in from the side.
      const k = ramp(here, -LEAP, 0);
      const side = x < WIDE / 2 ? -1 : 1;
      const from = i % 3 === 1 ? { x: x + side * 26, y: top + 200 } : { x: WIDE / 2 + side * 235, y: top + 24 };
      const arc = i % 3 === 1 ? 46 : 74;
      const lift = 4 * arc * k * (1 - k);
      Object.assign(pose, { as: "walk", x: lerp(from.x, x, k), y: lerp(from.y, y, k) - lift, way: from.x > x ? -1 : 1, turn: (from.x > x ? 1 : -1) * (i % 3 === 1 ? 62 * (1 - k) : lerp(30, -26, k)), step: 0.5 });
    } else {
      pose.tall = calm || !counting ? 1 : settle(here);
      pose.tail = swing;
      if (counting && climb) {
        // Whoever is new gets a look. Then it's you again.
        const next = climb.ticks.findIndex((tick) => t > tick - 0.12 && t < tick + 0.62);
        if (next > i) pose.look = [toward(x, seatOf(next).x) * 0.9, 0];
      }
    }
    if (showing && T && pose.as !== "none") {
      pose.look = focus(i, x);
      pose.tail = 0;
      if (callers.length) {
        const flinch = dt(T.caller + THROW + FLIGHT);
        if (!calm && flinch > 0 && flinch < 0.9) pose.tall = settle(flinch);
      }
      const over = t - T.verdict;
      if (show!.verdict === "silent") {
        // Nobody threw anything. They have settled in, and only look up for the last blind.
        const awake = t > T.hush && t < T.verdict;
        pose.low = awake ? 0 : ramp(t, T.caller + i * 0.05, T.caller + 0.4 + i * 0.05);
        pose.shut = pose.low;
      } else if (show!.verdict === "wrong" && over > 0) {
        const beat = over * 5.2 + i * 1.3;
        pose.look = [0, -0.4];
        pose.shut = 1;
        pose.sing = still ? 0.9 : Math.max(0.15, Math.abs(Math.sin(beat)));
        pose.tall = still ? 1.05 : 1.04 + 0.05 * Math.sin(beat);
      } else if (show!.verdict === "right" && over > 0.2) {
        // In single file, noses up. The one at the right end goes first.
        const order = (WIDE - x) / 24.4;
        const go = over - 0.25 - order * 0.085;
        if (go > 0) {
          const far = calm ? 0 : go * 165;
          const at = x + far;
          if (at > WIDE + 60 || (calm && over > 0.6)) pose.as = "none";
          else Object.assign(pose, { as: "walk", x: at, y: top + sagAt(at, weight) + 2, way: 1, step: go * 6.5, shut: 1, turn: 0 });
        } else pose.look = [0, 0];
      }
    }
    poseCat(parts, `cat:${i}`, i, pose);
  }

  /* The house */
  const lights = showing ? ramp(t, 0.1, 0.36) : 0;
  for (const id of ids.split(" ")) {
    const box = boxes[id];
    const mid = middleOf(box);
    const i = rows.findIndex((r) => r.id === id);
    // Before the last blind it gets dark everywhere else.
    const dim = showing && T && last > 0 && i !== last ? 0.42 * easeInOut(ramp(t, T.hush, T.hush + 0.5)) * (1 - ramp(t, T.turns[last], T.turns[last] + 0.2)) : 0;
    put(parts.at(`${id}:shade`), "opacity", see(i < 0 ? 0.72 : Math.max(0.72 * (1 - lights), dim)));
    const from = i >= 0 && T ? T.turns[i] : Infinity;
    const ends = i === last && last > 0;
    const k = calm ? ramp(t, from, from + 0.2) : ends ? easeInOut(ramp(t, from, from + LAST_UP)) : easeOut(ramp(t, from, from + UP));
    const dip = ends ? 6 * pull(t, from) : 0;
    put(parts.at(`${id}:blind`), "transform", calm ? "none" : move(0, dip - (box.h - 9) * k));
    put(parts.at(`${id}:blind`), "opacity", see(calm ? 1 - k : 1));
    if (!showing || !T || !star || i < 0) continue;

    const zero = rows[i].n === 0;
    const up = dt(from);
    const hop = calm ? 0 : ends ? 0 : (1 - easeBack(ramp(up, 0.02, 0.26))) * 30;
    const shrug = calm || !zero ? 0 : Math.sin(ramp(up, 0.14, 0.58) * Math.PI) * 11;
    const isStar = id === star;
    const caller = callers.length ? middleOf(boxes[callers[0]]) : null;
    const toStar = last > 0 && !isStar ? easeInOut(ramp(t, T.hush + 0.1, T.hush + HEADS + 0.1)) : 0;
    const toCaller = caller === null ? 0 : easeInOut(ramp(t, T.turns[last] + LAST_ROLL, T.turns[last] + LAST_ROLL + 0.4)) * (1 - easeInOut(ramp(t, T.points, T.points + 0.3)));
    const way = lerp(toStar * toward(mid, middleOf(boxes[star])), caller === null || callers.includes(id) ? 0 : toward(mid, caller), toCaller);
    const row = lerp(toStar * Math.sign(Math.round((boxes[star].y - box.y) / 20)), 0, toCaller);
    for (const which of ["in", "out"]) {
      lookAt(parts, `${id}:${which}`, way, row * 0.8);
      const lean = way * 7;
      if (which === "in") put(parts.at(`${id}:in`), "transform", move(0, hop - shrug, turn(lean)));
    }
    // The shoe has come back and shut it.
    const shut = callers.includes(id) && show!.verdict === "wrong" && t > T.verdict + SLAM;
    if (callers.includes(id)) {
      // The bow. It is the joke, so nothing else moves while it lasts.
      const out = dt(T.caller);
      const bow = below && last > 0 ? ramp(t, T.hush, T.hush + 0.3) : 0;
      const wrong = show!.verdict === "wrong";
      const pop = calm ? (out > 0 ? 1 : 0) : easeBack(ramp(out, 0, 0.2));
      const high = calm ? 0 : Math.sin(ramp(t, T.hush, T.hush + 0.45) * Math.PI) * 16 * (bow > 0 ? 1 : 0);
      const cheer = !wrong && t > T.verdict && !calm ? Math.abs(Math.sin((t - T.verdict) * 6)) * 9 : 0;
      const down = wrong && !early ? easeInOut(ramp(t, T.turns[last] + LAST_ROLL, T.verdict - 0.05)) : 0;
      put(parts.at(`${id}:out`), "opacity", out > 0 && !shut ? "1" : "0");
      put(parts.at(`${id}:out`), "transform", move(0, (1 - pop) * box.h * 0.5 - high - cheer + down * 8, `${turn(way * 6)}${size(0.7 + 0.3 * pop)}`));
      lower(parts, `${id}:out`, down);
      const back = t - T.verdict;
      put(parts.at(`${id}:sash`), "opacity", see(calm ? ramp(back, SLAM, SLAM + 0.2) : 1));
      put(parts.at(`${id}:sash`), "transform", calm ? "none" : move(0, -(box.h + 6) * (1 - ramp(back, SLAM - 0.03, SLAM + 0.04))));
    }
    // A number that is too wide for its window.
    const burst = isStar && show!.wild && !shut ? (calm ? ramp(up, 0, 0.2) : easeBack(ramp(up, 0.12, 0.4))) : 0;
    if (isStar && show!.wild) {
      for (const side of [-1, 1]) put(parts.at(`${id}:jamb${side}`), "transform", turn(side * burst * pushed(box.h)).trim());
      put(parts.at(`${id}:glow`), "opacity", see(ramp(burst, 0.2, 0.9)));
      put(parts.at(`${id}:burst`), "opacity", burst > 0 ? "1" : "0");
      put(parts.at(`${id}:burst`), "transform", size(1 + burst * 0.24));
      put(parts.at(`${id}:n`), "opacity", burst > 0 ? "0" : "1");
    }
  }

  /* The shoes */
  callers.forEach((id, k) => {
    const el = parts.at(`shoe:${id}`);
    if (!showing || !T || t < T.caller + THROW) return put(el, "visibility", "hidden");
    const box = boxes[id];
    const from = { x: middleOf(box) + 14, y: box.y + box.h * 0.6 };
    const rest = { x: plan.claim.x + plan.claim.w - 14 - k * 46, y: top + plan.claim.y - plan.low - 13 };
    const out = ramp(t, T.caller + THROW, T.caller + THROW + FLIGHT);
    const back = show!.verdict === "wrong" ? ramp(t, T.verdict + BACK, T.verdict + SLAM) : 0;
    const drop = show!.verdict === "wrong" ? Math.max(0, t - T.verdict - SLAM) : 0;
    put(el, "visibility", drop > 1.2 || (calm && back > 0) ? "hidden" : "visible");
    if (calm) return put(el, "transform", move(rest.x, rest.y, `${turn(8)}${size(0.55)}`));
    const goal = { x: middleOf(box), y: box.y + box.h * 0.45 };
    const x = back > 0 ? lerp(rest.x, goal.x, back) + drop * 40 : lerp(from.x, rest.x, out);
    const y = back > 0 ? lerp(rest.y, goal.y, easeOut(back)) - 60 * drop + 900 * drop * drop : lerp(from.y, rest.y, out) - 4 * 58 * out * (1 - out);
    const knock = back > 0 ? 0 : 7 * Math.exp(-7 * Math.max(0, dt(T.caller + THROW + FLIGHT))) * Math.sin(24 * Math.max(0, dt(T.caller + THROW + FLIGHT)));
    put(el, "transform", move(x, y - Math.abs(knock), `${turn(back > 0 ? 8 + back * 500 + drop * 300 : lerp(-420, 8, out) + knock * 2)}${size(back > 0 ? 0.55 + 0.35 * Math.sin(back * Math.PI) : lerp(0.95, 0.55, out))}`));
  });

  /* The boards */
  if (showing && T) {
    const appear = calm ? ramp(t, 0.2, 0.4) : ramp(t, 0.36, 0.46);
    const tip = plan.small ? 6 : 9;
    const tilt = crossedAt === null || t < crossedAt ? 0 : calm ? tip : tip * (1 - Math.exp(-4 * (t - crossedAt)) * Math.cos(11 * (t - crossedAt)));
    const struck = callers.length && !calm ? 5 * Math.exp(-6 * Math.max(0, dt(T.caller + THROW + FLIGHT))) * Math.sin(20 * Math.max(0, dt(T.caller + THROW + FLIGHT))) : 0;
    put(parts.at("claim"), "opacity", see(appear));
    put(parts.at("claim"), "transform", turn(tilt + struck).trim());
    const second = calm ? ramp(t, T.turns[0] - 0.3, T.turns[0]) : ramp(t, T.turns[0] - 0.3, T.turns[0] - 0.2);
    put(parts.at("total"), "opacity", see(second));
    // The last one rolls through every number on its way.
    let sum = 0;
    for (const [i, to] of show!.sums.entries()) {
      const slow = i === last && last > 0;
      const from = T.turns[i] + (slow ? LAST_UP * 0.8 : 0.08);
      sum = lerp(sum, to, ramp(t, from, T.turns[i] + (slow ? LAST_ROLL : 0.08 + ROLL)));
    }
    const digits = fmt(Math.round(sum));
    write(parts.at("total:n"), digits);
    put(parts.at("total:n"), "font-size", u(onBoard(digits, plan.total)));
    const stamp = T.caller + THROW + FLIGHT;
    put(parts.at("claim:n"), "opacity", t < stamp ? "0" : "1");
    put(parts.at("claim:n"), "transform", calm ? "none" : size(1.6 - 0.6 * easeOut(ramp(t, stamp, stamp + 0.16))));
  }

  /* My own window, as large as my phone */
  if (showing && T) {
    const row = rows.findIndex((r) => r.id === me);
    const box = boxes[me];
    const shout = callers.includes(me) && t < T.caller + HOME;
    // If mine is the last one, it lies on the bar while it is still shut, and stays until everybody knows what it has done.
    const ends = row === last && last > 0;
    const [a, b] = shout ? [T.caller, T.caller + SHOUT] : row < 0 ? [Infinity, Infinity] : ends ? [T.hush, T.verdict - AWAY] : [T.turns[row], Math.min(T.turns[row] + MINE, T.hush - 0.1)];
    const k = calm ? ramp(t, a, a + 0.2) * (1 - ramp(t, b, b + 0.2)) : easeOut(ramp(t, a, a + (ends && !shout ? 0.3 : 0.16))) * (1 - easeInOut(ramp(t, b, b + AWAY)));
    const el = parts.at("near");
    put(el, "visibility", k > 0.01 && box ? "visible" : "hidden");
    if (k > 0.01 && box) {
      put(el, "opacity", see(calm ? k : ramp(k, 0.02, 0.2)));
      put(el, "transform", calm ? "none" : move(lerp(box.x, 0, k), lerp(box.y + box.h / 2 - (h * box.w) / WIDE / 2, 0, k), size(lerp(box.w / WIDE, 1, k))));
      const up = shout ? 0 : !ends ? 1 : calm ? ramp(t, T.turns[last], T.turns[last] + 0.2) : easeInOut(ramp(t, T.turns[last], T.turns[last] + LAST_UP));
      const dip = shout || !ends || calm ? 0 : NEAR_GAP * pull(t, T.turns[last]);
      put(parts.at("near:blind"), "transform", calm ? "none" : move(0, dip - (h + 4) * up));
      put(parts.at("near:blind"), "opacity", see(calm ? 1 - up : 1));
      put(parts.at("near:body"), "transform", calm ? "none" : move(0, (1 - easeBack(ramp(t, a + 0.05, a + 0.3))) * 220));
    }
  } else put(parts.at("near"), "visibility", "hidden");
}
