/**
 * The last two, on the shared clock: they walk to the middle, wait, and then the
 * ruling. Faces come out from under them one at a time and everything else holds
 * its breath. play-room.ts does the same for the steps.
 */

import { bounce, easeBack, easeIn, easeInOut, easeOut, lerp, ramp } from "./ease";
import { LIFT_GAP, type Reason, type RulingTimes } from "./engine";
import { lookAt } from "./members";
import { attention, awkward, bow, curtsy, idle, knock, mix, poseCard, standing, walk, type Pose } from "./pose";
import type { View } from "./rules";
import { move, type Parts, put, seconds, see, shift, show, size, turn, whim } from "./scene";
import { ballSize, pileAt, WIDE, type LastPlan, type Seated } from "./stage";
import type { Tapped } from "./tap";
import { topple } from "./play-room";

/** The ruling. Lists are in the order in which the coasters come out. */
export interface Reveal {
  /** Left or right: 0 or 1. */
  winner: 0 | 1;
  why: Reason;
  times: RulingTimes;
  /** From under which of the two each coaster comes. */
  from: readonly (0 | 1)[];
  seats: readonly Seated[];
  r: number;
  close: { r: number; y: number };
  /** `half` is from the middle of a name to its end. */
  names: readonly { text: string; size: number; half: number }[];
}
interface LastNow {
  parts: Parts;
  plan: LastPlan;
  calm: boolean;
  view: Pick<View, "phase" | "cards" | "up" | "old" | "here" | "go">;
  tapped: Tapped | null;
  ruling: Reveal | null;
}

/** From the question to the ruling: we step back, until there is a whole bar in front of the two. */
const STEP_BACK = 0.55;
/** The shoe goes up and the coaster comes out, lies there for a moment, turns over, and is held in front of us until the next shoe goes up. In seconds from its moment, at the pace of a small table. */
const OUT = { up: 0.12, go: 0.1, there: 0.36, turn: 0.5, over: 0.66, close: 0.78, back: LIFT_GAP } as const;
/** A crowd takes less time for each: this much of it. */
const paceOf = ([first, second = Infinity]: readonly number[]): number => Math.min(1, (second - first) / LIFT_GAP);
/** When each face can first be seen. */
export const facesAt = (lift: readonly number[]): number[] => lift.map((at) => at + (paceOf(lift) * (OUT.turn + OUT.over)) / 2);
/** The loser bows first. */
const BOW = 0.42;
/** The frame lands so long after the gavel. */
export const FRAMED = 0.34;
/** And so long after the gavel it sets off. */
const MARCH = 0.95;

const CURTSY = 0.32;

function lifted(f: LastPlan["f"], side: -1 | 1, k: number): Pose {
  const foot = { x: side * 5 * k, y: 15 * k * f.k ** 0.5, toe: 20 * k, knee: 1 };
  const p = attention(f);
  return { ...p, x: -side * 5 * k, lean: -side * 2.4 * k, ...(side < 0 ? { l: foot } : { r: foot }) };
}

export function playLast(t: number, now: LastNow): void {
  const { parts, plan, calm, view, tapped, ruling } = now;
  const { f, x: stand } = plan;
  const { phase, cards, up, old, here, go } = view;
  const local = seconds();
  const T = ruling?.times;

  /* Where we stand */
  const back = ruling ? (calm ? 1 : easeInOut(ramp(t, 0.05, STEP_BACK))) : 0;
  const ground = lerp(plan.ask, plan.rule, back);
  put(parts.at("ground"), "transform", move(0, ground));
  if (calm && ruling) put(parts.at("ground"), "opacity", see(ramp(t, 0, 0.35)));
  put(parts.at("asking"), "opacity", see(1 - ramp(t, 0, 0.25) * (ruling ? 1 : 0)));
  put(parts.at("telling"), "opacity", see(ruling ? ramp(t, 0.3, 0.6) : 0));

  /* The lamp comes down for this, and swings until somebody rules. */
  const lower = ruling || go || phase !== "call" || calm ? 1 : easeOut(ramp(t, 0.1, 0.9));
  const swing = calm || (T && t > T.lift[0] - 0.4) ? 0 : Math.sin(local * 2.1) * (2.2 + (phase === "call" && !go ? 9 * Math.max(0, 1 - t / 2.6) : 0));
  put(parts.at("lamp"), "transform", move(0, -(1 - lower) * 130, turn(swing)));

  /* The gavel makes everything on the bar jump. */
  const hop = T && !calm ? Math.sin(ramp(t, T.official, T.official + 0.24) * Math.PI) : 0;

  /* The two */
  up.forEach((card, side) => {
    const id = `last:${side}`;
    const out = side === 0 ? -1 : 1;
    const seed = whim(cards[card]);
    let p: Pose = standing(seed);
    let [x, there, s] = [stand[side as 0 | 1], 1, -1];
    if (!ruling || !T) {
      const nerves = Math.min(1, old[card] / Math.max(2, here * 1.3));
      if (!calm) p = idle(f, local, seed, nerves);
      if (phase === "call" && !go) {
        const far = 175;
        const k = ramp(t, 0.12 + side * 0.09, 0.72 + side * 0.09);
        if (calm) there = ramp(t, 0.1, 0.6);
        else if (k < 1) {
          x += out * far * (1 - k);
          p = walk(f, (k * far) / (f.leg * 0.85), side === 0 ? 1 : -1);
        } else p = mix(attention(f), p, ramp(t, 1, 1.3));
      }
      const k = tapped?.card === card ? (seconds() - tapped.at) / CURTSY : 1;
      if (k < 1 && calm) there *= 1 - 0.45 * Math.sin(k * Math.PI);
      else if (k < 1) p = mix(p, curtsy(f, k), Math.min(1, k * 8));
    } else {
      p = calm ? p : mix(p, attention(f), ramp(t, 0.1, 0.4));
      const wins = side === ruling.winner;
      if (!calm) {
        const pace = paceOf(T.lift);
        ruling.from.forEach((from, i) => {
          const at = (t - T.lift[i]) / pace;
          if (from === side && at > 0 && at < OUT.turn) p = lifted(f, out, easeOut(ramp(at, 0, OUT.up)) * (1 - easeIn(ramp(at, OUT.there, OUT.turn))));
        });
        // Nobody knows yet: both of them shake. Once it is settled they stand still.
        if (T.judge !== null && t > T.judge && t < T.fall) p = knock(f, t, ramp(t, T.judge, T.judge + 0.3));
        if (!wins && t >= T.fall) p = bow(f, ramp(t, T.fall, T.fall + BOW));
        // All alone, a little further in, so that a frame has room.
        if (wins) x += -out * plan.aside * easeInOut(ramp(t, T.fall + BOW, T.official - 0.05));
        if (wins && t > T.fall + BOW + 0.2) {
          const framed = T.official + FRAMED;
          p = awkward(f, t - T.fall - BOW - 0.2);
          if (t > T.official - 0.1) p = mix(p, attention(f), ramp(t, T.official - 0.1, T.official + 0.05));
          if (t > framed) p = mix({ ...attention(f), dip: f.leg * 0.26 }, attention(f), easeBack(ramp(t, framed, framed + 0.3)));
          // And with the thing on its shoulders to the middle, where the light is.
          const march = ramp(t, T.official + MARCH, T.official + MARCH + 0.75);
          const far = plan.x[1] - WIDE / 2 - plan.aside;
          x += -out * far * march;
          if (march > 0 && march < 1) p = mix(attention(f), walk(f, march * 4, side ? -1 : 1), Math.min(1, march * 8, (1 - march) * 8));
          if (t > T.points + 0.4) p = mix(attention(f), awkward(f, t - T.points - 0.4), ramp(t, T.points + 0.4, T.points + 0.7));
        }
      }
      else if (wins) x = lerp(x, WIDE / 2, ramp(t, T.official - 0.3, T.official));
      if (!wins) s = t - T.fall - (calm ? 0 : BOW);
      // The frame hangs on its shoulders, crooked.
      const drop = ramp(t, T.official + 0.1, T.official + FRAMED);
      const frame = parts.at(`${id}:frame`);
      show(frame, wins && drop > 0);
      if (wins) {
        const wobble = Math.exp(-6 * Math.max(0, t - T.official - FRAMED)) * Math.cos((t - T.official - FRAMED) * 17);
        put(frame, "transform", calm ? turn(-4).trim() : shift(p.x, p.dip - (1 - easeIn(drop)) * 420, turn(-4 + p.lean + wobble * 7 * drop)));
        if (calm) put(frame, "opacity", see(drop));
      }
    }
    poseCard(parts, id, f, p);
    put(parts.at(`${id}:at`), "transform", move(x, -hop * 9 * (side ? 1 : 0.8)));
    topple(parts, id, s, calm, there);
    const r = ballSize(f);
    for (let j = 0; j < old[card]; j++) {
      const at = pileAt(f, out, j);
      const off = ramp(s, 0.34 + (j % 5) * 0.03, 0.8 + (j % 5) * 0.02);
      const el = parts.at(`${id}:ball:${j}`);
      show(el, off < 1 && there > 0.5);
      put(el, "transform", calm ? move(at.x + x - stand[side as 0 | 1], at.y) : move(at.x + out * off ** 1.4 * 260 + (x - stand[side as 0 | 1]) * (ruling ? 1 : 1.5), lerp(at.y, -r, bounce(Math.min(1, off * 2.2))) - hop * (8 + (j % 3) * 4)));
    }
  });

  if (ruling) playRuling(t, now, ruling, hop);
  else for (const name of ["coin", "gavel"]) show(parts.at(name), false);
}

function playRuling(t: number, { parts, plan, calm }: LastNow, ruling: Reveal, hop: number): void {
  const { x: stand, rule } = plan;
  const { times: T, seats, from, r, winner, close, names } = ruling;

  /* The faces */
  const pace = paceOf(T.lift);
  const newest = facesAt(T.lift).filter((at) => at <= t).length - 1;
  /** Where somebody is while they are the news: straight ahead of their place, as far as the edge of the phone allows. */
  const front = seats.map(({ x }, i) => {
    const edge = (Math.max(r, names[i].half) * close.r) / r + 6;
    return { x: Math.min(WIDE - edge, Math.max(edge, x)), y: close.y };
  });
  seats.forEach((seat, i) => {
    const at = (t - T.lift[i]) / pace;
    const name = `face:${i}`;
    show(parts.at(name), at > OUT.go);
    if (at <= OUT.go) return;
    const k = calm ? 1 : easeOut(ramp(at, OUT.go, OUT.there));
    const over = calm ? 1 : easeInOut(ramp(at, OUT.turn, OUT.over));
    const x = lerp(stand[from[i]] + (from[i] ? 26 : -26), seat.x, k);
    const y = lerp(rule + 3, seat.y, k) - Math.sin(over * Math.PI) * r * 0.45 - hop * (10 + (i % 3) * 3);
    const flat = lerp(0.2, 1, easeInOut(ramp(k, 0.3, 1)));
    // The last one stays until the words come.
    const back = i === seats.length - 1 ? T.hush - 0.16 : T.lift[i] + OUT.back * pace;
    const near = calm ? 0 : easeBack(ramp(at, OUT.over - 0.1, OUT.close)) * (1 - easeInOut(ramp(t, back, back + 0.24 * pace)));
    const pop = 1 + (close.r / r - 1) * near;
    const shown = over >= 0.5;
    put(parts.at(name), "transform", move(lerp(x, front[i].x, near), lerp(y, front[i].y, near), size(Math.max(0.02, Math.abs(Math.cos(over * Math.PI))) * pop, flat * pop)));
    if (calm) put(parts.at(name), "opacity", see(ramp(at, 0, 0.3)));
    show(parts.at(`${name}:back`), !shown);
    show(parts.at(`${name}:front`), shown);
    put(parts.at(`${name}:name`), "opacity", see(ramp(at, OUT.over, OUT.close)));
    // Caught.
    put(parts.at(`${name}:red`), "opacity", see(0.85 * ramp(at, OUT.over, OUT.close) * (1 - ramp(t, back, back + 0.4))));

    // Everybody who is out already turns to whoever is the news; later to whatever happens up there.
    let { x: tx, y: ty } = newest < 0 ? seat : t < T.hush && !calm ? front[newest] : seats[newest];
    if (t >= T.fall) [tx, ty] = [stand[t < T.official ? 1 - winner : winner], rule - 90];
    const [dx, dy] = [tx - seat.x, ty - seat.y];
    const far = Math.hypot(dx, dy) || 1;
    const turned = i === newest && t < T.fall ? 0 : 1;
    lookAt(parts, name, (dx / far) * turned, (dy / far) * turned);

    // What it pays pops up on it.
    const won = ramp(t, T.points + (i % 4) * 0.08, T.points + 0.3 + (i % 4) * 0.08);
    show(parts.at(`${name}:gain`), won > 0);
    put(parts.at(`${name}:gain`), "transform", calm ? "none" : size(Math.max(0.01, easeBack(won))).trim());
    const shine = T.judge === null ? 0 : ramp(t, T.judge + 0.1, T.judge + 0.45) * (1 - ramp(t, T.official, T.official + 0.3));
    put(parts.at(`${name}:shine`), "transform", `${size(Math.max(0.01, easeBack(shine))).trim()}${calm ? "" : turn(Math.sin(t * 6) * 6)}`);
  });

  /* The coin: up, slower and slower, and down on one of the two. */
  const coin = parts.at("coin");
  const tossed = T.judge !== null && (ruling.why === "coin" || ruling.why === "empty");
  const on = tossed && t > T.judge! + (calm ? 0.8 : 0) && t < T.official + 0.1;
  show(coin, on);
  if (on) {
    const long = T.fall - T.judge!;
    const s = t - T.judge!;
    const k = Math.min(1, s / (long - 0.42));
    // A whole number of half turns, and the last ones take the longest. Even: the winner looks at us.
    const half = 11 * (1 - (1 - k) ** 2.1) + 1;
    const turned = calm ? 0 : half * Math.PI;
    const rise = calm ? 1 : easeOut(ramp(s, 0, 0.5));
    const down = calm ? 0 : easeIn(ramp(s, long - 0.62, long - 0.4));
    // It lands between the two, on its edge, and further away than it flew.
    const y = calm ? rule - 34 : lerp(lerp(rule - 20, rule - plan.f.leg - plan.f.p * 0.62, rise), rule - 34, down);
    const far = calm ? 0.66 : lerp(lerp(0.5, 1, rise), 0.66, down);
    const settle = calm ? 0 : Math.sin(ramp(s, long - 0.4, long - 0.1) * Math.PI * 3) * (1 - ramp(s, long - 0.4, long - 0.1)) * 9;
    const c = Math.cos(turned);
    put(coin, "transform", move(WIDE / 2, y - hop * 8, `${turn(settle)}${size(far, far * Math.max(0.03, Math.abs(c)))}`));
    show(parts.at("coin:heads"), c >= 0);
    show(parts.at("coin:tails"), c < 0);
    put(coin, "opacity", see((calm ? ramp(s, 0.8, 1.1) : 1) * (1 - ramp(t, T.official - 0.15, T.official + 0.05))));
  }

  /* The gavel */
  const gavel = parts.at("gavel");
  const g = t - T.official;
  show(gavel, !calm && g > -0.5 && g < 1.1);
  if (!calm && g > -0.5 && g < 1.1) {
    const hang = lerp(-rule - 190, -128, easeOut(ramp(g, -0.5, -0.22)));
    const hit = ramp(g, -0.1, 0);
    const again = Math.sin(ramp(g, 0.02, 0.2) * Math.PI) * 12;
    const away = easeInOut(ramp(g, 0.6, 1.1));
    const side = winner ? -1 : 1;
    // The handle leaves on the side of the one who has lost.
    put(gavel, "transform", move(stand[1 - winner], rule + 2 + lerp(hang, 0, hit ** 1.6) - again - away * (rule + 200), `${turn(side * -16 * (1 - hit) * ramp(g, -0.4, -0.15))}${size(side, 1)}`));
  }
  const dust = parts.at("bang");
  const puff = ramp(g, 0, 0.45);
  put(dust, "transform", move(stand[1 - winner], rule + 4, size(0.6 + easeOut(puff) * 1.6, 0.6 + easeOut(puff))));
  put(dust, "opacity", see(!calm && puff > 0 && puff < 1 ? 1 - puff ** 2 : 0));
}
