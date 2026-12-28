"use client";

/**
 * One runaway, with everything that can still become of it: popping up,
 * getting fatter, flat under a finger, or off for a walk. All of it is on the
 * page before it is needed, so that a finger is answered in the same frame.
 *
 * pose() puts it where the clock says. Nothing in here may ever depend on
 * when it is going to leave, until it has.
 */

import { memo } from "react";
import { memberOf } from "@/components/cast/Character";
import { INK } from "@/components/cast/ink";
import { ems, Portrait } from "@/hub/kit";
import { easeBack, easeOut, lerp, ramp } from "@/party";
import { BOTTOM, numberAt, NUMBER_SECONDS, stateAt, TOP, type Runaway as Plan } from "./engine";
import { bodyAt, Bust, faceAt, Grip, Pancake, Walker, type Look } from "./folk";
import { put, show, type Props } from "./scene";
import { fitOf, hotDip, slotAt, type Fit, type Plan as Stage, type Size } from "./stage";
import { paidTo } from "./told";
import { Art, at, Flag, flagOf, u } from "./world";

export interface Who {
  index: number;
  name: string;
  colour: string;
}

/** The slot's own window: whatever is below its lower edge is in the toaster. */
const WINDOW = { w: 190, h: 220 } as const;
const LOOKS: readonly Look[] = ["peek", "up", "glare", "two", "three", "four", "five"];
const PLEASED = ["two", "three", "four", "five"] as const;

/** Flat, with what it paid over it, for this long. Then it is off to whoever it belongs to. */
const FLAT = 0.52;
const FLIGHT = 0.36;
/** Ducks and glares. */
const DUCK = 0.4;
/** "0 for Bo" */
const ZERO = 0.7;

/** Out of the slot, a few steps with a wave, and down behind the next toaster. The last ones hurry: the best second of the round comes after them. */
const STROLL = { up: 0.24, walk: 0.62, down: 0.24 } as const;
const HURRY = { up: 0.18, walk: 0.28, down: 0.16 } as const;

const fits = new Map<string, readonly Fit[]>();
function fitsOf(index: number, tall: number): readonly Fit[] {
  const key = `${index}:${tall}`;
  let all = fits.get(key);
  if (!all) fits.set(key, (all = ([0, 1, 2, 3, 4] as const).map((size: Size) => fitOf(index, size, tall))));
  return all;
}

/** The words on the card: in one line, or the name in a line of its own if it is a long one. */
const CARD = 162;
function cardOf(name: string): { two: boolean; size: number; second: number } {
  const room = CARD - 62;
  const size = Math.min(29, room / (ems(paidTo(BOTTOM, name)) * 1.05));
  return size >= 20 ? { two: false, size, second: 0 } : { two: true, size: 25, second: Math.min(21, room / (ems(name) * 1.06)) };
}

/** Everything of one runaway that stays inside its own toaster. */
export const InSlot = memo(function InSlot({ r, who, stage, props }: { r: Plan; who: Who; stage: Stage; props: Props }) {
  const slot = slotAt(stage, r.spot);
  const all = fitsOf(who.index, stage.tall);
  const { ref } = props;
  const on = (name: string) => ref(`${name}:${r.n}`);
  const flag = flagOf(who.name, stage.flag);
  return (
    <>
      <div className="toast-window" style={{ zIndex: 2, width: u(WINDOW.w), height: u(WINDOW.h), transform: at(slot.x - WINDOW.w / 2, slot.y + 1 - WINDOW.h) }}>
        <div ref={on("fig")} className="toast-moves" style={{ visibility: "hidden" }}>
          <Art>
            <Bust index={who.index} looks={LOOKS} fit={all[0]} on={on} />
          </Art>
        </div>
        <div ref={on("flat")} className="toast-moves" style={{ visibility: "hidden" }}>
          <Art>
            <Pancake index={who.index} tall={stage.tall} />
          </Art>
        </div>
      </div>
      {([-1, 1] as const).map((side) => (
        <div key={side} ref={on(side < 0 ? "left" : "right")} className="toast-moves" style={{ zIndex: 4, visibility: "hidden" }}>
          <Art>
            <Grip side={side} />
          </Art>
        </div>
      ))}
      <div ref={on("flag")} className="toast-moves" style={{ zIndex: 5, visibility: "hidden" }} data-testid="runaway" data-poke="" data-spot={r.spot} data-owner={r.owner}>
        <Art>
          <Flag name={who.name} colour={who.colour} h={stage.flag} />
          <text ref={on("number")} className="toast-type" y={flag.y + flag.number * 0.36} fontSize={flag.number} textAnchor="middle" fill={INK} letterSpacing="-1" />
        </Art>
      </div>
    </>
  );
});

/** What strolls off. It is in front of its own toaster and behind the next one. */
export const Stroller = memo(function Stroller({ r, who, stage, props }: { r: Plan; who: Who; stage: Stage; props: Props }) {
  const { row } = slotAt(stage, r.spot);
  const from = stage.rows[row] - stage.zone - 40;
  const to = row < 2 ? stage.rows[row + 1] - 4 : stage.h;
  return (
    <div className="toast-window" style={{ zIndex: 6, width: u(390), height: u(to - from), transform: at(0, from) }}>
      <div ref={props.ref(`stroll:${r.n}`)} className="toast-moves" style={{ visibility: "hidden" }}>
        <Art>
          <Walker index={who.index} look="off" on={(name) => props.ref(`${name}:off:${r.n}`)} flip={r.spot % 2 === 0} />
        </Art>
      </div>
    </div>
  );
});

/** What stays in the air where it was: "4 for Bo". It is over everything, and in the end it flies. */
export const Card = memo(function Card({ r, who, stage, props }: { r: Plan; who: Who; stage: Stage; props: Props }) {
  const { two, size, second } = cardOf(who.name);
  const on = (name: string) => props.ref(`${name}:${r.n}`);
  return (
    <div ref={on("card")} className="toast-moves" style={{ zIndex: 60, visibility: "hidden" }}>
      <div ref={on("wing")} className="toast-wing" style={{ visibility: "hidden" }}>
        <Art y={62}>
          <Pancake index={who.index} tall={stage.tall} />
        </Art>
      </div>
      <div ref={on("paper")} className="toast-card">
        <span className="toast-face" style={{ background: memberOf(who.index).color }}>
          <Portrait index={who.index} mood="happy" />
        </span>
        <span className="toast-paid">
          <b ref={on("paid")} style={{ fontSize: u(size) }} />
          {two && <b style={{ fontSize: u(second) }}>{who.name}</b>}
        </span>
      </div>
    </div>
  );
});

/** What the card says, as far as it depends on the number. The rest of a long name is on it already. */
export function writeCard(props: Props, r: Plan, who: Who, n: number): void {
  put(props.on[`paid:${r.n}`], "text", cardOf(who.name).two ? paidTo(n, "").trim() : paidTo(n, who.name));
  put(props.on[`paper:${r.n}`], "state", n ? "paid" : "none");
}

interface Cue {
  props: Props;
  stage: Stage;
  calm: boolean;
  /** When it was poked, null if nobody knows. Undefined: nobody has. */
  poked: number | null | undefined;
  /** When somebody last tried while it was too hot. */
  ducked: number | undefined;
  /** Which way home is. */
  home: -1 | 0 | 1;
}

export function pose(r: Plan, who: Who, t: number, { props, stage, calm, poked, ducked, home }: Cue): void {
  const e = props.on;
  const { n } = r;
  const slot = slotAt(stage, r.spot);
  const all = fitsOf(who.index, stage.tall);
  const flat = poked !== undefined && poked !== null && t >= poked;
  const state = poked === null || flat ? "away" : stateAt(r, t);

  /* In the slot */
  const up = state !== "away";
  for (const part of ["fig", "left", "right"]) show(e[`${part}:${n}`], up);
  show(e[`flag:${n}`], state === "out");
  put(e[`flag:${n}`], "state", state);
  if (up) {
    const worth = numberAt(r, t);
    const step = state === "out" ? worth / r.times - BOTTOM : -1;
    const size = (step + 1) as Size;
    const fit = all[size];
    const since = t - (step < 0 ? r.born : r.open + step * NUMBER_SECONDS);
    const dip = hotDip(all[0]);
    const k = calm ? 1 : easeBack(ramp(since, 0, step < 0 ? 0.17 : 0.2));
    const duck = ducked === undefined || t - ducked > DUCK || t < ducked ? 0 : 1;
    const before = all[Math.max(0, size - 1)];
    let [sx, sy, y] = [1, 1, 0];
    if (step < 0) {
      // Right before there is a number everybody goes down a little, and then up: hands along the bar can feel it coming.
      y = dip + (1 - k) * 74 + (calm ? 0 : 10 * ramp(t, r.open - 0.35, r.open) ** 2);
      if (duck) y += (calm ? 12 : 26) * Math.sin(Math.min(1, ((t - ducked!) / DUCK) * 1.15) * Math.PI) ** 0.5;
    } else {
      // With every number it takes a deep breath, and keeps it.
      sx = lerp(before.fx / fit.fx, 1, k);
      sy = lerp(before.fy / fit.fy, 1, k);
      if (step === 0) y = dip * (1 - k);
    }
    const sway = calm ? 0 : Math.sin(t * 2.6 + n * 1.9);
    if (!calm) sy *= 1 + 0.012 * Math.sin(t * 5 + n);
    const look: Look = duck ? "glare" : step < 0 ? (r.last ? "up" : "peek") : PLEASED[Math.min(TOP - BOTTOM, step)];
    put(e[`body:${n}`], "at", bodyAt(fit));
    put(e[`face:${n}`], "at", faceAt(fit));
    for (const l of LOOKS) show(e[`${l}:${n}`], l === look);
    put(e[`fig:${n}`], "transform", at(WINDOW.w / 2, WINDOW.h - 1 + y, ` rotate(${(sway * (step < 0 ? 0.6 : 1.1)).toFixed(2)}deg) scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`));
    /* Hands on the edge. At the top number the fingers get bored. */
    const hold = lerp(before.hand, fit.hand, Math.min(1, k));
    for (const side of [-1, 1] as const) {
      const drum = step === TOP - BOTTOM && !calm && side === (n % 2 ? 1 : -1) ? Math.max(0, Math.sin(t * 17)) * 3.5 : 0;
      put(e[`${side < 0 ? "left" : "right"}:${n}`], "transform", at(slot.x + side * Math.min(side === (slot.x < 195 ? 1 : -1) ? 70 : 81, hold), slot.y + (step < 0 ? Math.max(0, 1 - k) * 40 : 0) + (duck ? 5 : 0) - drum));
    }
    if (step >= 0) {
      put(e[`number:${n}`], "text", String(worth));
      const pop = calm ? 1 : 1 + 0.3 * (1 - easeOut(ramp(since, 0, 0.22)));
      put(e[`flag:${n}`], "transform", at(slot.x + fit.crown.x * sx, slot.y + fit.crown.y * sy + y + 7, ` rotate(${(sway * 1.6).toFixed(2)}deg) scale(${(step === 0 && !calm ? Math.min(pop, 0.4 + k * 0.6) : pop).toFixed(4)})`));
    }
  }

  /* Flat */
  const since = flat ? t - poked! : 0;
  show(e[`flat:${n}`], flat && since < FLAT);
  if (flat && since < FLAT) {
    const wobble = calm ? 0 : Math.exp(-since * 13) * Math.cos(since * 44);
    put(e[`flat:${n}`], "transform", at(WINDOW.w / 2, WINDOW.h - 1, ` scale(${(1 + wobble * 0.13).toFixed(4)}, ${(1 - wobble * 0.42).toFixed(4)})`));
    put(e[`flat:${n}`], "opacity", calm && since > FLAT - 0.15 ? "0.4" : "1");
  }

  /* Off for a walk */
  const left = !flat && poked !== null && t >= r.leaves ? t - r.leaves : -1;
  const pace = r.last ? HURRY : STROLL;
  const whole = pace.up + pace.walk + pace.down;
  const walks = left >= 0 && left < whole && !calm;
  show(e[`stroll:${n}`], walks);
  if (walks) {
    const out = slot.x < 195 ? -1 : 1;
    const top = stage.rows[slot.row] - stage.zone - 40;
    const ground = slot.y + stage.front - 6;
    const [a, b, c] = [ramp(left, 0, pace.up), ramp(left, pace.up, pace.up + pace.walk), ramp(left, pace.up + pace.walk, whole)];
    const x = slot.x + out * (8 * a + 40 * b + 14 * c);
    const y = lerp(slot.y + 34, ground, a) - Math.sin(a * Math.PI) * 44 - Math.sin(Math.min(1, c * 2) * Math.PI) * 12 + c * c * 300;
    const feet = Math.floor(left * 9) % 2 === 0;
    put(e[`stroll:${n}`], "transform", at(x, y - top, ` rotate(${(b > 0 && c === 0 ? (feet ? 4 : -4) : 0).toFixed(1)}deg) scale(${lerp(0.4, 0.0035 * stage.zone, a).toFixed(3)})`));
    show(e[`a:off:${n}`], feet);
    show(e[`b:off:${n}`], !feet);
    put(e[`hand:off:${n}`], "transform", `rotate(${(Math.sin(left * 21) * 17).toFixed(1)}deg)`);
  }

  /* The card */
  const zero = left >= 0;
  const stays = zero ? (r.last ? Infinity : ZERO) : FLAT + (calm ? 0.25 : FLIGHT);
  const age = zero ? left : since;
  const card = (flat || zero) && age < stays;
  show(e[`card:${n}`], card);
  show(e[`wing:${n}`], card && !zero && !calm && since >= FLAT);
  if (!card) return;
  if (zero) writeCard(props, r, who, 0);
  // Over whoever it was. If they are walking off, above their head: the face is the joke.
  const rest = { x: Math.min(390 - 86, Math.max(86, slot.x)), y: zero ? slot.y - stage.zone + 31 : slot.y - stage.tall * 0.3 - 60 };
  if (zero || calm || since < FLAT) {
    const pop = calm ? 1 : 1 + 0.16 * Math.exp(-age * 16) * Math.cos(age * 30);
    put(e[`card:${n}`], "transform", at(rest.x, rest.y - (zero ? 0 : Math.min(8, age * 22)), ` scale(${pop.toFixed(4)})`));
    put(e[`card:${n}`], "opacity", calm ? (1 - ramp(age, stays - 0.2, stays)).toFixed(2) : "1");
    return;
  }
  /* Like a plate that is thrown home, and never over the number of somebody else: down between the columns to my own plate, straight over the edge that is next to it, or low along the toaster if the other slot is in between. */
  const k = ramp(since, FLAT, FLAT + FLIGHT);
  const [soon, late] = [easeOut(Math.min(1, k * 2)), k * k];
  const edge = home < 0 ? -130 : 520;
  const [x, y, size] =
    home === 0
      ? [lerp(rest.x, 195, soon), lerp(rest.y, stage.home + 30, late), lerp(1, 0.4, soon)]
      : home === (slot.x < 195 ? -1 : 1)
        ? [lerp(rest.x, edge, late), rest.y - 30 * k - Math.sin(k * Math.PI) * 46, lerp(1, 0.9, late)]
        : [lerp(rest.x, edge, late), lerp(rest.y, slot.y + 4, soon), lerp(1, 0.55, soon)];
  put(e[`card:${n}`], "transform", at(x, y - 8, ` rotate(${(late * (home || 0.4) * 24).toFixed(1)}deg) scale(${size.toFixed(3)})`));
}

/** Everything of one person is in the color of their body, so that a smear reads as them, stretched. */
export const whoOf = (index: number, name: string): Who => ({ index, name, colour: memberOf(index).limb });
