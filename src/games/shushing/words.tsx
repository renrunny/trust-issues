"use client";

/** What is said, what wasn't, and the paperwork that follows. */

import type { CSSProperties, ReactNode } from "react";
import { INK } from "@/components/cast/ink";
import type { PlayerId, TableView } from "@/hub/contract";
import { Avatar, cx, memberOf } from "@/hub/kit";
import { limbColour, place, ramp, shoulder, useFrames, easeOut } from "@/party";
import { useRef } from "react";
import type { Outcome } from "./engine";
import { YELLOW } from "./owl";
import { curve, type Sleeper, type Span } from "./sleep";
import { FLOOR, type Balloon, type Spot } from "./stage";

const quoted = (text: string) => `“${text}”`;

function at({ x, bottom, w, type, tail, reach }: Balloon): CSSProperties {
  return { left: `${x / 16}rem`, bottom: `${(528 - bottom) / 16}rem`, width: `${w / 16}rem`, fontSize: `${type}rem`, "--tail": `${tail / 16}rem`, "--reach": `${reach / 16}rem` } as CSSProperties;
}

/** What becomes of somebody's words when she wakes up: they go dark with the room, they are gone while she looks, they come back worth nothing, and they lie on the floor. */
export type Fate = "dark" | "gone" | "void" | "fell";

/** Over somebody's head: nothing yet (it's their turn), three dots (they are talking), or what they said. */
export function Words({ box, owner, text, dots, fate, nth, calm, children }: { box: Balloon; owner: Spot; text: string | null; dots?: boolean; fate?: Fate; nth: number; calm: boolean; children?: ReactNode }) {
  // At the feet of whoever said it, not on their name and not on their neighbor's words.
  // A long one is folded first, or it would have to be so small that nobody can read it.
  const wide = owner.room * 1.7;
  const slip = fate === "void" || fate === "fell";
  const fall = { "--slide": `${(owner.x - box.x - box.w / 2) / 16}rem`, "--drop": `${(FLOOR + 4 - box.bottom - (nth % 3) * 6) / 16}rem`, "--shrink": Math.min(0.8, owner.room / Math.min(box.w, wide)), "--roll": `${[-7, 5, -3, 8, -5, 4][nth % 6]}deg` };
  return (
    <div
      className="shushing-words"
      style={{ ...at(box), zIndex: fate === "dark" ? 17 : fate === "fell" ? 45 : 40, ...fall } as CSSProperties}
      data-gone={fate === "gone" ? "" : undefined}
      data-void={slip ? "" : undefined}
      data-fell={fate === "fell" ? "" : undefined}
      data-calm={calm ? "" : undefined}
    >
      <div key={text === null ? "wait" : "said"} className={cx("shushing-balloon", text === null && "shushing-small")} style={slip && box.w > wide ? { maxWidth: `${wide / 16}rem` } : undefined} data-waits={text === null && !dots ? "" : undefined}>
        {text !== null ? (
          quoted(text)
        ) : (
          <span className="shushing-dots" data-on={dots ? "" : undefined} aria-label={dots ? "Talking" : "Their turn"}>
            <i />
            <i />
            <i />
          </span>
        )}
      </div>
      {children}
    </div>
  );
}

/** A line nobody dared to say. People want to read them. */
export function Unsaid({ box, text, nth }: { box: Balloon; text: string; nth: number }) {
  return (
    <div className="shushing-words" style={{ ...at(box), zIndex: 40 }}>
      <div className="shushing-unsaid" style={{ "--roll": `${nth % 2 ? 2 : -2.5}deg`, animationDelay: `${0.5 + nth * 0.25}s` } as CSSProperties}>
        {text}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Evidence                                                            */
/* ------------------------------------------------------------------ */

const TAPE = { w: 440, h: 132, left: 28, right: 406, low: 110, high: 32 } as const;

/** The stretch as she wrote it down: how it rose, who was talking when, and what nobody has owned up to. */
export function Tape({ outcome, sound, her, table, calm }: { outcome: Outcome; sound: readonly Span[]; her: Sleeper; table: TableView; calm: boolean }) {
  const end = Math.max(1, outcome.woke ?? outcome.closing);
  const corners = curve(sound, her, end);
  const x = (t: number) => TAPE.left + ((TAPE.right - TAPE.left) * Math.min(t, end)) / end;
  const y = (level: number) => TAPE.low - ((TAPE.low - TAPE.high) * level) / 100;
  const level = (t: number) => {
    const i = corners.findIndex((c) => c[0] >= t);
    if (i <= 0) return corners[i < 0 ? corners.length - 1 : 0][1];
    const [a, b] = [corners[i - 1], corners[i]];
    return a[1] + ((b[1] - a[1]) * (t - a[0])) / Math.max(0.001, b[0] - a[0]);
  };
  // A whole fit of giggles is one question.
  const puzzles = outcome.mystery
    .map(([from, to]) => Math.min(x((from + Math.min(to, end)) / 2), TAPE.right - 50))
    .reduce<number[]>((all, at) => (all.length && at - all[all.length - 1] < 58 ? all : [...all, at]), []);
  const path = corners.map(([t, l], i) => `${i ? "L" : "M"}${x(t).toFixed(1)} ${y(l).toFixed(1)}`).join("");
  return (
    <div className="shushing-tape" data-calm={calm ? "" : undefined}>
      <svg viewBox={`0 0 ${TAPE.w} ${TAPE.h}`} aria-hidden>
        <path d="M5 8H435V124H5z" fill="#fff1d6" stroke={INK} strokeWidth="6" strokeLinejoin="round" />
        <path d={`M${TAPE.left} ${TAPE.low}H${TAPE.right}`} stroke={INK} strokeWidth="4" strokeLinecap="round" opacity="0.35" />
        {outcome.said.map((s) => (
          <path key={s.id} d={`M${x(s.from)} ${TAPE.low}H${Math.max(x(s.from) + 8, x(s.to))}`} stroke={memberOf(table.who(s.id).avatar).color} strokeWidth="12" strokeLinecap="round" />
        ))}
        <path d={path} fill="none" stroke={INK} strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
        <g transform={`translate(${x(end)} ${y(100)})`}>
          <circle r="15" fill={YELLOW} stroke={INK} strokeWidth="5" />
          <circle r="5.5" fill={INK} />
        </g>
      </svg>
      {outcome.said.map((s) => (
        <span key={s.id} className="shushing-mark" style={{ left: `${Math.min(x((s.from + Math.min(s.to, end)) / 2), TAPE.right - 34) / 16}rem`, top: `${Math.min(y(level((s.from + s.to) / 2)) - 4, 74) / 16}rem` }}>
          <Avatar index={table.who(s.id).avatar} mood="deadpan" />
        </span>
      ))}
      {puzzles.map((left) => (
        <span key={left} className="shushing-mark shushing-who-was-that" style={{ left: `${left / 16}rem`, top: `${Math.min(y(level(((left - TAPE.left) * end) / (TAPE.right - TAPE.left))) + 2, 70) / 16}rem` }}>
          ?
        </span>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Fingers                                                             */
/* ------------------------------------------------------------------ */

/** A finger stops this far from the cheek it points at. */
const CLOSE = 8;
/** From the wrist to the fingertip, in the units of the glove. */
const GLOVE = 37;
/** An arm shorter than this goes to somebody standing next to it, and nearly straight. */
const NEXT_DOOR = 230;

const onFigure = (s: Spot, p: { x: number; y: number }) => ({ x: s.x + ((p.x - 100) * s.size) / 200, y: s.y + ((p.y - 222) * s.size) / 200 });

/** Arms as long as they need to be, each one shooting out at its moment. `until`: they have made their point. */
export function Fingers({ table, votes, order, times, until, spots }: { until: number | null; table: TableView; votes: Readonly<Record<PlayerId, PlayerId>>; order: readonly PlayerId[]; times: readonly number[]; spots: Readonly<Record<PlayerId, Spot>> }) {
  const arms = useRef<Record<PlayerId, SVGGElement | null>>({});
  const done = useRef<Record<PlayerId, string>>({});
  useFrames(table, (t) => {
    order.forEach((id, i) => {
      const g = arms.current[id];
      const from = spots[id];
      const goal = spots[votes[id]];
      if (!g || !from || !goal) return;
      const out = table.calm ? 0.01 : 0.24;
      const k = easeOut(ramp(t, times[i], times[i] + out)) - (until === null ? 0 : easeOut(ramp(t, until - out, until)));
      const gone = k < 0.01;
      const now = gone ? "" : `${k.toFixed(3)}:${from.x}:${goal.x}`;
      if (done.current[id] === now) return;
      done.current[id] = now;
      // Never a hand without an arm.
      g.style.display = gone ? "none" : "";
      if (gone) return;
      const way = goal.x >= from.x ? 1 : -1;
      const start = onFigure(from, shoulder(table.who(id).avatar, way > 0 ? "r" : "l"));
      // Several fingers at one head: one above the other, whoever stands nearest on top.
      const gap = (o: PlayerId) => Math.abs((spots[o]?.x ?? 0) - goal.x);
      const same = order.filter((o) => votes[o] === votes[id] && (spots[o]?.x ?? 0) < goal.x === way > 0).sort((a, b) => gap(a) - gap(b));
      const nth = same.indexOf(id);
      const { face } = memberOf(table.who(votes[id]).avatar);
      const cheek = onFigure(goal, { x: 100 - way * Math.max(100 - shoulder(table.who(votes[id]).avatar, "l").x + 4, 42 * face.s), y: face.y + 6 });
      let hand = Math.max(0.72, (from.size / 200) * 1.1);
      const wrist = (size: number) => cheek.x - way * (CLOSE + GLOVE * size);
      // No room between the two of them: a smaller hand, straight from the shoulder.
      if ((wrist(hand) - start.x) * way < 12) hand *= 0.8;
      const tip = { x: way > 0 ? Math.max(wrist(hand), start.x + 4) : Math.min(wrist(hand), start.x - 4), y: cheek.y + (nth - (same.length - 1) / 2) * 30 * hand };
      const near = Math.abs(tip.x - start.x) < NEXT_DOOR;
      const end = { x: start.x + (tip.x - start.x) * k, y: start.y + (tip.y - start.y) * k };
      // Across the room they hang down in front of her desk, so that she can be seen.
      const bend = near ? Math.min(start.y, tip.y) - 14 : Math.max(start.y, tip.y) + (Math.abs(goal.x - from.x) > 380 ? 96 : 40) + nth * 14;
      const c = { x: (start.x + end.x) / 2, y: start.y + (bend - start.y) * k };
      const d = `M${start.x} ${start.y}Q${c.x} ${c.y} ${end.x} ${end.y}`;
      for (const p of g.querySelectorAll("path[data-arm]")) p.setAttribute("d", d);
      const slope = (Math.atan2(end.y - c.y, Math.abs(end.x - c.x)) * 180) / Math.PI;
      const level = near ? Math.max(-20, Math.min(20, slope)) : slope;
      const angle = way > 0 ? level : 180 - level;
      g.querySelector("[data-hand]")?.setAttribute("transform", `translate(${end.x} ${end.y}) rotate(${angle}) scale(${hand} ${way * hand})`);
    });
  });
  return (
    <svg className="party-paint" style={{ zIndex: 44 }} viewBox="0 0 1216 528" aria-hidden>
      {order.map((id) => (
        <g key={id} ref={(el) => void (arms.current[id] = el)} style={{ display: "none" }}>
          <path data-arm="" fill="none" stroke={INK} strokeWidth="15" strokeLinecap="round" />
          <path data-arm="" fill="none" stroke={limbColour(table.who(id).avatar)} strokeWidth="7" strokeLinecap="round" />
          <g data-hand="">
            <path d="M-9 11c-9 -3 -10 -17 -3 -21 3 -5 10 -6 14 -5h26c9 0 9 13 0 13H11c7 1 8 10 1 13 -4 3 -15 3 -21 0z" fill="#fff" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
          </g>
        </g>
      ))}
    </svg>
  );
}

/** One small hand for every finger that pointed at somebody all evening, for as long as they can be counted at a glance. */
export function LittleHands({ n, most }: { n: number; /** The highest number anybody here has to show. */ most: number }) {
  const few = most <= 5;
  return (
    <span className="shushing-hands" role="img" aria-label={`${n} fingers`}>
      {!few && <b>{n}</b>}
      {Array.from({ length: few ? n : 1 }, (_, i) => (
        <svg key={i} viewBox="-16 -16 50 32" aria-hidden>
          <path d="M-9 11c-9 -3 -10 -17 -3 -21 3 -5 10 -6 14 -5h26c9 0 9 13 0 13H11c7 1 8 10 1 13 -4 3 -15 3 -21 0z" fill="#fff" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
        </svg>
      ))}
    </span>
  );
}

/** The bill. Slides from her desk to whoever has to pay it. The last one of the game comes back, and goes out again as something else. */
export function Bill({ x, y, small, calm, shown, children }: { x: number; y: number; small?: boolean; calm: boolean; shown: boolean; children: string }) {
  return (
    <div className="party-at shushing-bill" data-calm={calm ? "" : undefined} data-small={small ? "" : undefined} style={{ transform: place(x, y), zIndex: 46, opacity: shown ? 1 : 0 }}>
      <div key={children} className={shown && !calm ? "shushing-stamped" : undefined}>
        {children}
      </div>
    </div>
  );
}
