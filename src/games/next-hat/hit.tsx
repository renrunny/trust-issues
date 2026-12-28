"use client";

/**
 * It happened. Something about us: a flat palm slaps the bar. Something about
 * the room: the street door flies open. Then the line is struck through, the
 * price jumps off the board, and whoever had a coaster on it gets a piece.
 *
 * Everything here is a function of bar time, from the moments in HIT. The
 * palms and the wind run along the bar, a little later on each phone than on
 * the one to its left; the rest happens on all of them at once.
 */

import { useRef, type RefObject } from "react";
import { FaceArt } from "@/components/cast/Character";
import { INK } from "@/components/cast/ink";
import type { PlayerId, SeatView } from "@/hub/contract";
import { buzz, type Mood } from "@/hub/kit";
import { crown, easeBack, easeInOut, easeOut, limbColour, Puppet, ramp } from "@/party";
import { move, put, u, useCues, useMotion, useNow, type Clock } from "./clock";
import { HIT, HIT_LEAD } from "./engine";
import { luck } from "./letters";
import type { HitView } from "./rules";
import { bangOf, ENTER, strikeOf } from "./shows";
import * as sound from "./sounds";
import { COLUMN, DIGIT, numeralWide, rowMiddle, rowTop, summit, takersOf, WIDE, type Plan } from "./stage";
import { hitLine, waitLine } from "./told";
import { Hat, LEAF, Leaf, leafHigh, Litter, Palm, Slip } from "./world";

/** Things of the place that a bang shakes. */
interface Loose {
  board: RefObject<HTMLDivElement | null>;
  faces: RefObject<HTMLOListElement | null>;
  mine: RefObject<HTMLDivElement | null>;
}

/* ------------------------------------------------------------------ */
/* Numbers with feelings                                               */
/* ------------------------------------------------------------------ */

/** Where each digit has its face, and how large that is: in a bowl or on a stem, so that it is still read as what it is. */
const FACES: Record<string, { x: number; y: number; s: number }> = {
  0: { x: 0, y: 0, s: 0.62 },
  1: { x: 4, y: 10, s: 0.52 },
  2: { x: 2, y: -20, s: 0.6 },
  3: { x: 6, y: -20, s: 0.6 },
  4: { x: 8, y: 2, s: 0.6 },
  5: { x: 4, y: 22, s: 0.62 },
  6: { x: 2, y: 20, s: 0.66 },
  7: { x: 6, y: -30, s: 0.55 },
  8: { x: 0, y: 20, s: 0.66 },
  9: { x: 0, y: -18, s: 0.66 },
};

/** A number that has just heard how it went: its last digit has the face. `size` is the height of its digits. */
function Numeral({ n, size, mood, cracked }: { n: number; size: number; mood: Mood; /** It is about to break: every digit has split open, from the side where the face is not. */ cracked?: boolean }) {
  const text = String(n);
  const middle = (i: number) => (i - (text.length - 1) / 2) * DIGIT;
  const digits = [...text].map((digit, i) => (
    <text key={i} x={middle(i)} y="50">
      {digit}
    </text>
  ));
  const face = FACES[text.at(-1)!];
  const wide = 100 * numeralWide(n);
  return (
    <svg viewBox={`${-wide / 2} -72 ${wide} 144`} style={{ width: u((size * wide) / 100), height: u(size * 1.44), display: "block", overflow: "visible" }} aria-hidden>
      <g fontSize="134" fontWeight="800" textAnchor="middle" strokeLinejoin="round" style={{ fontFamily: "var(--ff-body), ui-sans-serif, sans-serif" }}>
        <g stroke={INK} strokeWidth="22" fill={INK}>
          {digits}
        </g>
        <g stroke="#ffcc3d" strokeWidth="7" fill="#ffcc3d">
          {digits}
        </g>
        {cracked &&
          [...text].map((digit, i) => (
            <path key={i} transform={`translate(${middle(i) + 4} ${FACES[digit].y > 0 ? 6 : 0}) scale(0.7 ${FACES[digit].y > 0 ? -1 : 1})`} d="M-10 58L-3 36L-17 24L1 3L-9 -9L10 -36L4 -8L15 3L-2 23L12 35L9 58z" fill={INK} />
          ))}
      </g>
      <FaceArt member={{ face: { ...face, x: face.x + middle(text.length - 1) }, limb: "#e8a51f" }} mood={mood} lively={false} />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* The openings                                                        */
/* ------------------------------------------------------------------ */

/** The whole bar hops: the board on its chains, the faces, the coasters. `by`: how hard, 1 for a slap. */
function shake(loose: Loose, t: number, bang: number, wind: boolean, calm: boolean): void {
  const s = t - bang;
  if (calm || s < 0 || s > 1.7) {
    put(loose.board.current, "transform", "none");
    put(loose.faces.current, "transform", "none");
    put(loose.mine.current, "transform", "none");
    return;
  }
  const fade = Math.exp(-s * (wind ? 2.4 : 5.5)) * (1 - ramp(s, 1.2, 1.7));
  if (wind) {
    put(loose.board.current, "transform", `translateX(${(7 * fade * Math.sin(s * 9)).toFixed(2)}px) rotate(${(-1.9 * fade * Math.sin(s * 9 + 0.5)).toFixed(3)}deg)`);
    put(loose.faces.current, "transform", `translateX(${(16 * fade * Math.cos(s * 7)).toFixed(2)}px) skewX(${(-13 * fade * Math.cos(s * 7)).toFixed(2)}deg)`);
  } else {
    put(loose.board.current, "transform", `translateY(${(9 * fade * Math.cos(s * 42)).toFixed(2)}px) rotate(${(0.7 * fade * Math.sin(s * 36)).toFixed(3)}deg)`);
    put(loose.faces.current, "transform", `translateY(${(-20 * Math.max(0, Math.sin(Math.PI * ramp(s, 0, 0.3))) - 6 * Math.max(0, Math.sin(Math.PI * ramp(s, 0.3, 0.45)))).toFixed(2)}px)`);
  }
  const hop = Math.sin(Math.PI * ramp(s, 0, 0.36)) * 34 + Math.sin(Math.PI * ramp(s, 0.36, 0.54)) * 9;
  put(loose.mine.current, "transform", `translateY(${(-hop).toFixed(1)}px) rotate(${(hop * 0.16).toFixed(2)}deg)`);
}

/** Dust that falls out of the writing. */
const DUST = Array.from({ length: 16 }, (_, i) => {
  const rng = luck(`dust${i}`);
  return { x: 30 + rng() * 330, y: rng(), r: 1.4 + rng() * 2.4, fall: 60 + rng() * 120, late: rng() * 0.16 };
});

function Dust({ clock, plan, bang, wind }: { clock: Clock; plan: Plan; bang: number; wind: boolean }) {
  const dots = useRef<(HTMLSpanElement | null)[]>([]);
  useMotion(clock, bang, bang + 1.1, (t) => {
    DUST.forEach((d, i) => {
      const k = ramp(t, bang + d.late, bang + d.late + 0.85);
      const y = plan.first + d.y * plan.row * 5;
      put(dots.current[i], "opacity", k <= 0 || k >= 1 ? "0" : (0.85 * (1 - k)).toFixed(2));
      put(dots.current[i], "transform", move(d.x + (wind ? 190 * easeOut(k) : 0), y + d.fall * (wind ? 0.3 : 1) * k * k));
    });
  });
  return (
    <>
      {DUST.map((d, i) => (
        <span
          key={i}
          ref={(el) => {
            dots.current[i] = el;
          }}
          className="next-hat-dust"
          style={{ width: u(d.r * 2), height: u(d.r * 2) }}
        />
      ))}
    </>
  );
}

/** A palm on the bar: first only its shadow on the board, for longer than anybody likes. */
function Slap({ clock, plan, hit, bang, sleeve }: { clock: Clock; plan: Plan; hit: HitView; bang: number; sleeve: string }) {
  const [shadow, hand, burst] = [useRef<HTMLDivElement>(null), useRef<HTMLDivElement>(null), useRef<HTMLDivElement>(null)];
  const [x, y] = [WIDE / 2 + 6, plan.bar + (plan.h - plan.bar) * 0.5];
  const size = Math.min(1.12, (plan.h - plan.bar) / 150);
  const from = hit.show - HIT_LEAD;
  const { calm } = clock.table;
  useMotion(clock, from, hit.show + 1.5, (t) => {
    if (calm) {
      // It is just there for a moment.
      put(hand.current, "opacity", (ramp(t, bang - 0.15, bang) * (1 - ramp(t, bang + 0.45, bang + 0.75))).toFixed(2));
      put(hand.current, "transform", move(x, y, `scale(${size.toFixed(3)})`));
      return;
    }
    const rise = easeInOut(ramp(t, from + 0.15, bang - 0.2));
    const drop = ramp(t, bang - 0.12, bang);
    const away = easeInOut(ramp(t, bang + 0.42, bang + 0.8));
    const squash = t < bang ? 0 : Math.sin(Math.PI * ramp(t, bang, bang + 0.18)) * 0.1;
    // It hangs in the air and trembles a little: nobody holds a hand up there without wanting to.
    const wait = Math.sin(t * 34) * 1.6 * ramp(t, bang - 0.6, bang - 0.3) * (1 - drop);
    put(shadow.current, "opacity", t < from || t >= bang ? "0" : (0.4 * ramp(t, from + 0.1, from + 0.55) * (1 + drop * 0.4)).toFixed(2));
    put(shadow.current, "transform", move(x + 14 - 8 * drop + wait, plan.h + 170 - (plan.h - plan.first - plan.row * 1.7 + 140) * rise + (y - plan.first - plan.row * 2) * 0.4 * drop, `rotate(-5deg) scale(${(1.5 - 0.3 * drop).toFixed(3)})`));
    put(hand.current, "opacity", t < bang - 0.12 || away >= 1 ? "0" : "1");
    put(hand.current, "transform", move(x, y - 190 * (1 - drop) + 330 * away, `scale(${(size * (1.75 - 0.75 * drop) * (1 + squash)).toFixed(3)}, ${(size * (1.75 - 0.75 * drop) * (1 - squash)).toFixed(3)})`));
    const b = ramp(t, bang, bang + 0.3);
    put(burst.current, "opacity", b <= 0 || b >= 1 ? "0" : (1 - b * b).toFixed(2));
    put(burst.current, "transform", move(x, y - 10, `scale(${(size * (0.75 + 0.5 * easeOut(b))).toFixed(3)})`));
  });
  return (
    <>
      <div ref={shadow} className="next-hat-prop" style={{ zIndex: 61, opacity: 0 }}>
        <svg className="next-hat-on-point" viewBox="-120 -130 240 420" style={{ width: u(240), height: u(420), left: u(-120), top: u(-130) }}>
          <Palm sleeve="#000" flat="#050d0c" />
        </svg>
      </div>
      <div ref={burst} className="next-hat-prop" style={{ zIndex: 62, opacity: 0 }}>
        <svg className="next-hat-on-point" viewBox="-190 -150 380 300" style={{ width: u(380), height: u(300), left: u(-190), top: u(-150) }}>
          <path d="M-88 -74L-122 -108M-40 -112L-54 -146M22 -118L26 -152M84 -86L118 -120M112 -22L160 -34M-116 -30L-164 -46M118 34L164 44M-108 40L-156 54" stroke="#fff3d6" strokeWidth="9" strokeLinecap="round" />
        </svg>
      </div>
      <div ref={hand} className="next-hat-prop" style={{ zIndex: 63, opacity: 0 }}>
        <svg className="next-hat-on-point" viewBox="-120 -130 240 420" style={{ width: u(240), height: u(420), left: u(-120), top: u(-130) }}>
          <Palm sleeve={sleeve} />
        </svg>
      </div>
    </>
  );
}

const WIND = Array.from({ length: 9 }, (_, i) => {
  const rng = luck(`wind${i}`);
  return { y: 0.06 + rng() * 0.86, late: rng() * 0.42, size: 0.8 + rng() * 0.7, turns: (rng() < 0.5 ? -1 : 1) * (200 + rng() * 420), wave: 14 + rng() * 34 };
});

/** The street door: the handle goes down by itself, and then everybody's napkins leave. */
function Gust({ clock, plan, hit, bang }: { clock: Clock; plan: Plan; hit: HitView; bang: number }) {
  const [leaf, handle, light, things] = [useRef<HTMLDivElement>(null), useRef<SVGGElement>(null), useRef<HTMLDivElement>(null), useRef<(HTMLDivElement | null)[]>([])];
  const from = hit.show - HIT_LEAD;
  const shut = hit.closes ? Infinity : hit.show + HIT.chalk;
  const { calm } = clock.table;
  const swing = (t: number) => {
    if (calm) {
      const away = ramp(t, bang - 0.2, bang + 0.2) * (1 - ramp(t, shut, shut + 0.5));
      put(leaf.current, "opacity", (1 - away).toFixed(2));
      put(light.current, "opacity", (0.45 * away).toFixed(3));
      return;
    }
    const turn = 34 * easeInOut(ramp(t, from + 0.2, from + 0.5)) - 20 * easeInOut(ramp(t, from + 0.5, from + 0.62)) + 26 * easeInOut(ramp(t, from + 0.74, from + 0.9));
    put(handle.current, "transform", `rotate(${t > bang ? 0 : -turn}deg)`);
    const rattle = Math.sin(t * 60) * 1.2 * ramp(t, bang - 0.5, bang - 0.1);
    const open = easeOut(ramp(t, bang - 0.05, bang + 0.16));
    const back = Math.sin(ramp(t, bang + 0.16, bang + 1.2) * Math.PI * 3) * 9 * (1 - ramp(t, bang + 0.16, bang + 1.2));
    const close = ramp(t, shut, shut + 0.5) ** 2;
    const angle = (104 * open - back) * (1 - close) + (t < bang ? rattle : 0);
    put(leaf.current, "transform", `rotateY(${(-angle).toFixed(2)}deg)`);
    put(light.current, "opacity", (open * (1 - close) * (t < bang + 0.5 ? 1 : 0.45 + 0.55 * (1 - ramp(t, bang + 0.5, bang + 1.2)))).toFixed(3));
  };
  useMotion(clock, from, hit.show + 1.6, swing);
  useMotion(clock, shut, shut + 0.55, swing);
  useMotion(clock, bang, bang + 1.5, (t) => {
    if (calm) {
      put(things.current[WIND.length], "opacity", (ramp(t, bang, bang + 0.3) * (1 - ramp(t, bang + 0.9, bang + 1.3))).toFixed(2));
      put(things.current[WIND.length], "transform", move(WIDE * 0.62, plan.bar + 26, "scale(1.15)"));
      return;
    }
    WIND.forEach((w, i) => {
      const k = ramp(t, bang + w.late, bang + w.late + 0.62 / w.size + 0.1);
      put(things.current[i], "opacity", k <= 0 || k >= 1 ? "0" : "1");
      put(things.current[i], "transform", move(-60 + (WIDE + 130) * k, plan.first - 40 + w.y * (plan.h - plan.first) + Math.sin(k * 6 + i) * w.wave, `rotate(${(w.turns * k).toFixed(0)}deg) scale(${w.size.toFixed(2)})`));
    });
    const k = ramp(t, bang + 0.22, bang + 1.12);
    put(things.current[WIND.length], "opacity", k <= 0 || k >= 1 ? "0" : "1");
    put(things.current[WIND.length], "transform", move(-70 + (WIDE + 150) * k, plan.bar - 24 - Math.abs(Math.sin(k * Math.PI * 2.5)) * 90, `rotate(${(k * 540).toFixed(0)}deg) scale(1.15)`));
  });
  return (
    <>
      <div ref={light} className="next-hat-light" style={{ opacity: 0, height: u(plan.h) }}>
        <svg className="next-hat-paper" viewBox={`0 0 ${WIDE} ${plan.h}`} style={{ width: u(WIDE), height: u(plan.h) }}>
          <path d={`M-22 -12L84 -12L${WIDE + 10} ${plan.h * 0.34}V${plan.h + 10}H84L-22 ${plan.h * 0.8}z`} fill="#dff0fb" opacity="0.2" />
          <path d={`M84 -12L${WIDE + 10} ${plan.h * 0.44}V${plan.h * 0.86}L84 ${plan.h * 0.62}z`} fill="#eef8ff" opacity="0.17" />
        </svg>
      </div>
      <div className="next-hat-hinge" style={{ left: u(LEAF.x), top: u(LEAF.y), width: u(LEAF.wide), height: u(leafHigh(plan)) }}>
        <div ref={leaf} className="next-hat-leaf">
          <Leaf plan={plan} handle={handle} />
        </div>
      </div>
      {[...WIND, null].map((w, i) => (
        <div
          key={i}
          ref={(el) => {
            things.current[i] = el;
          }}
          className="next-hat-prop"
          style={{ zIndex: 27, opacity: 0 }}
        >
          {/* The hat only comes along on the evening on which it is the hat. */}
          {(w || hit.id === "hat") && (
            <svg className="next-hat-on-point" viewBox="-54 -54 108 108" style={{ width: u(108), height: u(108), left: u(-54), top: u(-54) }}>
              {w ? <Litter kind={i} /> : <Hat />}
            </svg>
          )}
        </div>
      ))}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Who gets what                                                       */
/* ------------------------------------------------------------------ */

/** They come up from behind the edge of the bar at ENTER, go down again from here on, and are gone by `wipe`. */
const LEAVE = HIT.wipe - 0.4;

/** How somebody takes it, and how the number itself does. */
const moodFor = (each: number, n: number): Mood => (n === 1 ? (each >= 5 ? "win" : each > 1 ? "happy" : "deadpan") : each <= 3 ? "sad" : each >= 6 ? "happy" : "deadpan");
const numberMood = (each: number, n: number): Mood => (n === 1 ? (each >= 5 ? "win" : "happy") : each <= 3 ? "sad" : "deadpan");

/** What flies off when it breaks. */
const SPLINTERS = Array.from({ length: 11 }, (_, i) => {
  const rng = luck(`splinter${i}`);
  const way = (i / 11) * Math.PI * 2 + rng() * 0.4;
  const far = 74 + rng() * 74;
  return { x: Math.cos(way) * far, y: Math.sin(way) * far * 0.8 - 26, turn: 200 + rng() * 420, size: 0.7 + rng() * 0.7 };
});

function Payout({ clock, plan, hit }: { clock: Clock; plan: Plan; hit: HitView }) {
  const { table } = clock;
  const { calm } = table;
  const { show, on: ids, each, price } = hit;
  const n = ids.length;
  const takers = takersOf(plan, n, each);
  const top = summit(plan, n, each);
  const people = useRef<(HTMLDivElement | null)[]>([]);
  const pieces = useRef<(HTMLDivElement | null)[]>([]);
  const splinters = useRef<(HTMLDivElement | null)[]>([]);
  const [whole, flash] = [useRef<HTMLDivElement>(null), useRef<HTMLDivElement>(null)];
  const t = useNow(clock, [show + HIT.jump, show + HIT.crack, show + HIT.land, show + HIT.sink]);
  const past = (at: number) => t >= show + at;
  /** One alone gets all of it and is happy at once. Several need a moment to work it out. */
  const settled = past(n > 1 ? HIT.sink : HIT.land);
  const cracked = n > 1 && past(HIT.crack);
  /** Where a number rests on somebody's head. */
  const rest = takers.map((p, i) => ({ x: p.x, y: p.y - headOf(table.who(ids[i]).avatar, p.em) - p.number * 0.52 }));

  useMotion(clock, show + ENTER, show + HIT.wipe, (now) => {
    const s = now - show;
    const leave = easeInOut(ramp(s, LEAVE, HIT.wipe));
    const thud = calm ? 0 : Math.sin(Math.PI * ramp(s, HIT.land, HIT.land + 0.24));
    const sunk = (em: number) => (calm ? 0 : leave * em * 2.4);

    // Up off its ring, a moment in the air, and then it can't hold itself together. If it is all for one, it drops as it is.
    const up = easeOut(ramp(s, HIT.jump, HIT.up));
    const rattle = calm || n === 1 ? 0 : Math.sin(s * 95) * 3.4 * ramp(s, HIT.crack, HIT.split);
    const drop = n > 1 ? 0 : calm ? 1 : ramp(s, HIT.split, HIT.land) ** 2;
    const x = COLUMN.ring + (top.x - COLUMN.ring) * (calm ? 1 : up);
    const y = calm ? top.y : rowMiddle(plan, hit.row) * (1 - up) + top.y * up - Math.sin(Math.PI * up) * 46;
    const there = s >= HIT.jump && (n > 1 ? s < HIT.split : leave < 1);
    put(whole.current, "opacity", !there ? "0" : calm ? (up * (n > 1 ? 1 : 1 - leave)).toFixed(2) : "1");
    put(whole.current, "transform", move(x + rattle, y + (rest[0].y - top.y) * drop + (n > 1 ? 0 : thud * 8 + sunk(takers[0].em)), calm ? "" : `rotate(${((1 - up) * -24 + rattle).toFixed(1)}deg) scale(${((0.34 + 0.66 * up) * (1 + thud * 0.12)).toFixed(3)}, ${((0.34 + 0.66 * up) * (1 - thud * 0.2)).toFixed(3)})`));

    put(flash.current, "opacity", n > 1 && !calm && s >= HIT.split && s < HIT.split + 0.13 ? "1" : "0");
    put(flash.current, "transform", move(top.x, top.y, `scale(${(0.62 + 0.38 * ramp(s, HIT.split, HIT.split + 0.13)).toFixed(3)})`));
    const burst = ramp(s, HIT.split, HIT.split + 0.55);
    SPLINTERS.forEach((p, i) => {
      put(splinters.current[i], "opacity", n > 1 && !calm && burst > 0 && burst < 1 ? "1" : "0");
      put(splinters.current[i], "transform", move(top.x + p.x * easeOut(burst), top.y + p.y * easeOut(burst) + 130 * burst ** 2, `rotate(${(p.turn * burst).toFixed(0)}deg) scale(${(p.size * (1 - burst ** 3)).toFixed(3)})`));
    });

    const fall = ramp(s, HIT.split, HIT.land);
    takers.forEach((p, i) => {
      const enter = easeBack(ramp(s, ENTER + i * 0.04, ENTER + 0.32 + i * 0.04));
      put(people.current[i], "opacity", calm ? Math.min(ramp(s, ENTER, ENTER + 0.35), 1 - leave).toFixed(2) : s < ENTER || leave >= 1 ? "0" : "1");
      put(people.current[i], "transform", move(p.x, p.y + (calm ? 0 : (1 - enter) * p.em * 1.6) + sunk(p.em), `scale(${(1 + thud * 0.1).toFixed(3)}, ${(1 - thud * 0.16).toFixed(3)})`));
      if (n === 1) return;
      put(pieces.current[i], "opacity", calm ? (fall * (1 - leave)).toFixed(2) : s < HIT.split || leave >= 1 ? "0" : "1");
      const side = i - (n - 1) / 2;
      const at = calm ? rest[i] : { x: top.x + (rest[i].x - top.x) * easeOut(fall), y: top.y + (rest[i].y - top.y) * fall ** 1.7 - Math.sin(Math.PI * fall) * 40 };
      put(pieces.current[i], "transform", move(at.x, at.y + thud * 7 + sunk(p.em), calm ? "" : `rotate(${((1 - fall) * side * 60).toFixed(1)}deg) scale(${(1 + thud * 0.1).toFixed(3)}, ${(1 - thud * 0.18).toFixed(3)})`));
    });
  });
  return (
    <>
      {takers.map((p, i) => (
        <div
          key={ids[i]}
          ref={(el) => {
            people.current[i] = el;
          }}
          className="next-hat-prop next-hat-taker"
          style={{ zIndex: 30 }}
        >
          <Puppet index={table.who(ids[i]).avatar} mood={settled ? moodFor(each, n) : past(HIT.land) ? "deadpan" : cracked ? "shock" : "happy"} l={past(HIT.jump) ? "up" : "hang"} r={past(HIT.jump) ? "up" : "hang"} still style={{ fontSize: u(p.em), position: "absolute", left: u(-p.em / 2), top: u(-p.em * 1.12) }} />
        </div>
      ))}
      <div ref={flash} className="next-hat-prop" style={{ zIndex: 32, opacity: 0 }}>
        <svg className="next-hat-on-point" viewBox="-110 -110 220 220" style={{ width: u(240), height: u(240), left: u(-120), top: u(-120) }}>
          <path d="M0 -104L18 -46L64 -84L52 -26L108 -22L58 10L92 60L34 42L22 104L-8 50L-52 90L-46 32L-106 34L-58 0L-98 -48L-40 -38L-36 -92z" fill="#fff3d6" stroke={INK} strokeWidth="6" strokeLinejoin="round" />
        </svg>
      </div>
      {n > 1 &&
        SPLINTERS.map((_, i) => (
          <div
            key={i}
            ref={(el) => {
              splinters.current[i] = el;
            }}
            className="next-hat-prop"
            style={{ zIndex: 33, opacity: 0 }}
          >
            <svg className="next-hat-mid" viewBox="-12 -12 24 24" style={{ width: u(24), height: u(24) }}>
              <path d="M-8 -3L3 -9L9 5L-4 8z" fill="#ffcc3d" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
            </svg>
          </div>
        ))}
      {n > 1 &&
        takers.map((p, i) => (
          <div
            key={ids[i]}
            ref={(el) => {
              pieces.current[i] = el;
            }}
            className="next-hat-prop"
            style={{ zIndex: 34 + i, opacity: 0 }}
          >
            <div className="next-hat-centre">
              <Numeral n={each} size={p.number} mood={settled ? numberMood(each, n) : past(HIT.land) ? "deadpan" : "shock"} />
            </div>
          </div>
        ))}
      <div ref={whole} className="next-hat-prop" style={{ zIndex: 44, opacity: 0 }}>
        <div className="next-hat-centre">
          <Numeral n={price} size={n > 1 ? Math.min(118, 74 + n * 9) : takers[0].number} mood={cracked ? "shock" : settled ? numberMood(each, n) : "sly"} cracked={cracked} />
        </div>
      </div>
    </>
  );
}

/** From somebody's feet to the top of their head. */
const headOf = (avatar: number, em: number): number => ((222 - crown(avatar).y) / 200) * em;

/** Nobody was on it: a single 1 rolls along the bar to whoever noticed. No slap, no door, no pity. */
function Noticed({ clock, plan, hit }: { clock: Clock; plan: Plan; hit: HitView }) {
  const { table } = clock;
  const { calm } = table;
  const [who, one] = [useRef<HTMLDivElement>(null), useRef<HTMLDivElement>(null)];
  const { show } = hit;
  const t = useNow(clock, [show + HIT.land]);
  const em = 112;
  const [px, py] = [WIDE * 0.68, plan.h - 6];
  useMotion(clock, show + ENTER, show + HIT.wipe, (now) => {
    const s = now - show;
    const leave = easeInOut(ramp(s, LEAVE, HIT.wipe));
    const enter = easeOut(ramp(s, ENTER, ENTER + 0.35));
    const sunk = calm ? 0 : leave * em * 1.7;
    put(who.current, "transform", move(px, py + (calm ? 0 : (1 - enter) * em * 1.6) + sunk));
    put(who.current, "opacity", calm ? Math.min(enter, 1 - leave).toFixed(2) : enter <= 0 || leave >= 1 ? "0" : "1");
    const roll = easeOut(ramp(s, HIT.jump, HIT.land));
    const goal = px - em * 0.72;
    put(one.current, "opacity", s < HIT.jump || leave >= 1 ? "0" : calm ? Math.min(roll, 1 - leave).toFixed(2) : "1");
    put(one.current, "transform", move(calm ? goal : -40 + (goal + 40) * roll, py - 32 + sunk, `rotate(${calm ? 0 : (-720 * (1 - roll)).toFixed(0)}deg)`));
  });
  return (
    <>
      <div ref={who} className="next-hat-prop next-hat-taker" style={{ zIndex: 30 }}>
        <Puppet index={table.who(hit.by).avatar} mood={t >= show + HIT.land ? "deadpan" : "idle"} still l="hip" r="hang" style={{ fontSize: u(em), position: "absolute", left: u(-em / 2), top: u(-em * 1.12) }} />
      </div>
      <div ref={one} className="next-hat-prop" style={{ zIndex: 33, opacity: 0 }}>
        <div className="next-hat-centre">
          <Numeral n={1} size={62} mood="deadpan" />
        </div>
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* All of it                                                           */
/* ------------------------------------------------------------------ */

/** How high the slips are that say who gets what. */
const TOLD = 88;

export function Show({ clock, plan, hit, me, board, faces, mine, name }: Loose & { clock: Clock; plan: Plan; hit: HitView; me: SeatView; name: (id: PlayerId) => string }) {
  const { table } = clock;
  const { calm } = table;
  const { show } = hit;
  const paid = hit.on.length > 0;
  const wind = hit.kind === "room";
  const bang = bangOf(hit, table, me.id);
  const strike = strikeOf(hit, table, me.id);
  useCues(
    clock,
    [
      ...(paid
        ? [
            [show - 0.95, () => wind && sound.knob()] as const,
            [bang, () => (wind ? sound.door() : sound.slap(), buzz(wind ? [30, 40, 30] : 90))] as const,
            [show + HIT.jump, sound.jump] as const,
            [show + HIT.split, () => hit.on.length > 1 && sound.crack()] as const,
            [show + HIT.land, () => sound.land(hit.on.length, hit.each)] as const,
          ]
        : [[show + HIT.land, sound.lonely] as const]),
      [strike, sound.screech],
      [show + HIT.wipe, () => (hit.closes ? sound.ring() : sound.wipe())],
      [show + HIT.chalk, () => !hit.closes && sound.scribble()],
      [show + HIT.chalk + 0.5, () => !hit.closes && paid && wind && sound.shut()],
    ],
    `hit${hit.n}`,
  );
  useMotion(clock, paid ? bang : Infinity, paid ? bang + 1.75 : Infinity, (t) => shake({ board, faces, mine }, paid ? t : 0, bang, wind, calm));
  const t = useNow(clock, [show + HIT.words, show + LEAVE]);
  const line = t >= show + HIT.words && t < show + LEAVE;
  const waited = waitLine(hit);
  const n = Math.max(1, hit.on.length);
  const [one] = takersOf(plan, n, hit.each);
  const free = paid ? one.y - one.em * 1.1 - one.number - 14 : plan.h - 132;
  // Over their heads, but not over the line that it is about.
  const [head, foot] = [rowTop(plan, hit.row), rowTop(plan, hit.row + 1)];
  const under = foot > free - TOLD && head > plan.first + TOLD * 0.8 ? Math.min(free, head - 2) : free;
  return (
    <>
      {paid && !calm && <Dust clock={clock} plan={plan} bang={bang} wind={wind} />}
      {paid && (wind ? <Gust clock={clock} plan={plan} hit={hit} bang={bang} /> : <Slap clock={clock} plan={plan} hit={hit} bang={bang} sleeve={limbColour(table.who(hit.by).avatar)} />)}
      {paid ? <Payout clock={clock} plan={plan} hit={hit} /> : <Noticed clock={clock} plan={plan} hit={hit} />}
      {line && (
        <div className="next-hat-told" style={{ bottom: u(plan.h - under) }} data-testid="told">
          <Slip whole>{hitLine(hit, name)}</Slip>
          {waited && (
            <Slip className="next-hat-told-more" tone="#ffd34d">
              {waited}
            </Slip>
          )}
        </div>
      )}
    </>
  );
}
