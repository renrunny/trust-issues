"use client";

/**
 * Plates on their way: off the tower, back on it, and over to the other team.
 * All of them hang in the scene from the start of the show and are moved by
 * the playhead, so a screen that opens in the middle finds them where they are.
 */

import { INK } from "@/components/cast/ink";
import { lerp, ramp, shoulder } from "@/party";
import type { SideResult, TruthTimes } from "./engine";
import { Plate, SHARDS } from "./plates";
import type { View } from "./rules";
import { move } from "./scene";
import { CLIMB, FALL, REACH } from "./show";
import { FRONT, H, onStage, topOf, type Room, type Spot } from "./stage";

type Find = (name: string) => SVGSVGElement | null;

/** One drawing for every plate that will move in this count, in one piece and in many. */
export function Flying({ round, set, intro }: { round: View["round"]; set: (name: string) => (el: SVGSVGElement | null) => void; intro: boolean }) {
  const list = intro
    ? [{ name: "0:0", i: 0, patched: false }]
    : (round?.sides.flatMap((s, side) => [
        ...Array.from({ length: s.broke + s.mended }, (_, i) => ({ name: `${side}:${i}`, i, patched: s.mended > 0 || i < s.before.patched })),
        ...Array.from({ length: Math.max(0, s.took) }, (_, i) => ({ name: `take:${i}`, i, patched: false })),
      ]) ?? []);
  return list.map(({ name, i, patched }) => (
    <svg key={name} ref={set(name)} viewBox="0 0 16 16" className="forty-prop party-at" style={{ zIndex: 30, visibility: "hidden" }} aria-hidden>
      <g>
        <Plate patched={patched} i={i + 5} />
      </g>
      <g style={{ display: "none" }}>
        {SHARDS.map((d) => (
          <path key={d} d={d} fill="#fff" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
        ))}
      </g>
    </svg>
  ));
}

function show(el: SVGSVGElement, broken: boolean): void {
  (el.children[0] as SVGGElement).style.display = broken ? "none" : "";
  (el.children[1] as SVGGElement).style.display = broken ? "" : "none";
}

/** The pieces jump, settle, and are swept away after a second. */
function burst(el: SVGSVGElement, x: number, y: number, since: number, k: number): void {
  show(el, true);
  el.style.transform = move(x, y, ` scale(${k})`);
  el.style.opacity = String(1 - ramp(since, 0.7, 1.05));
  [...el.children[1].children].forEach((piece, i) => {
    const vx = [-150, -62, 26, 96, 168][i];
    const t = Math.min(since, 0.42);
    const h = Math.max(0, (190 + i * 22) * t - 560 * t * t);
    piece.setAttribute("transform", `translate(${(vx * t).toFixed(1)} ${(-h).toFixed(1)}) rotate(${(vx * t * 3.2).toFixed(0)})`);
  });
}

function whole(el: SVGSVGElement, x: number, y: number, turn: number, k: number): void {
  show(el, false);
  el.style.opacity = "1";
  el.style.transform = move(x, y, ` rotate(${turn.toFixed(1)}deg) scale(${k})`);
}

const FLOOR = FRONT - 8;

/** Too many fingers: it is thrown up and comes down. Too few: it slides off to the side. It lands left and right by turns. */
function drop(el: SVGSVGElement, t: number, hit: number, from: { x: number; y: number }, i: number, up: boolean, k: number): void {
  const go = hit - FALL;
  const on = t >= go && t <= hit + 1.1;
  el.style.visibility = on ? "visible" : "hidden";
  if (!on) return;
  const way = i % 2 ? 1 : -1;
  const x = from.x + way * (104 + (i % 3) * 18) * k;
  if (t >= hit) return burst(el, x, FLOOR, t - hit, k);
  const u = (t - go) / FALL;
  if (up) whole(el, lerp(from.x, x, u), lerp(from.y, FLOOR, u) - 480 * u * (1 - u), way * 200 * u, k);
  else whole(el, lerp(from.x, x, 1 - (1 - u) ** 1.7), lerp(from.y, FLOOR, u ** 2.6), way * 62 * u, k);
}

/** Where the top plate of a tower of `plates` lies in the scene. */
function top(room: Room, side: number, plates: number): { x: number; y: number } {
  const { x, y, k } = room.towers[side];
  const at = topOf(plates - 1);
  return { x: x + at.x * k, y: y + at.y * k };
}

/** The one plate of the first picture, which comes down at `hit`. */
export function flyFirst(t: number, hit: number, room: Room, plates: number, at: Find): void {
  const el = at("0:0");
  if (el) drop(el, t, hit, top(room, 0, plates), 1, true, room.towers[0].k);
}

/** Everything that flies in a count, at `t` on the playhead. */
export function flyPlates(t: number, times: TruthTimes, sides: readonly SideResult[], room: Room, at: Find): void {
  sides.forEach((s, side) => {
    const { x, k } = room.towers[side];
    times.sides[side].plates.forEach((hit, i) => {
      const el = at(`${side}:${i}`);
      if (!el) return;
      if (!s.mended) return drop(el, t, hit, top(room, side, s.before.plates - i), i, (s.off ?? 0) > 0, k);
      // From under the table, up over its edge, and down on top.
      const u = ramp(t, hit - CLIMB, hit);
      const to = top(room, side, s.before.plates + i + 1);
      el.style.visibility = u > 0 && u < 1 ? "visible" : "hidden";
      whole(el, lerp(x + 120 * k, to.x, u), lerp(H + 40, to.y, u) - Math.sin(u * Math.PI) * 150, 14 * (1 - u), k);
    });
  });
  const to = sides.findIndex((s) => s.took > 0);
  if (to < 0) return;
  const from = 1 - to;
  // Over everybody's heads.
  times.take.forEach((moment, i) => {
    const el = at(`take:${i}`);
    if (!el) return;
    const u = ramp(t, moment - 0.22, moment + 0.16);
    const a = top(room, from, sides[from].after.plates + sides[to].took - i);
    const b = top(room, to, sides[to].after.plates - sides[to].took + i + 1);
    el.style.visibility = u > 0 && u < 1 ? "visible" : "hidden";
    whole(el, lerp(a.x, b.x, u), lerp(a.y, b.y, u) - Math.sin(u * Math.PI) * 330, 0, room.towers[0].k);
  });
}

/** Who reaches over for the other team's plates: the one in front who sits closest to them. */
export const thief = (room: Room, closer: 0 | 1): Spot | undefined => room.spots.filter((s) => s.side === closer && !s.back).at(-1);

/** Their arm, over everybody's heads to the other tower. */
export function LongArm({ limb }: { limb: string }) {
  return (
    <>
      <path fill="none" stroke={INK} strokeWidth="13" strokeLinecap="round" />
      <path fill="none" stroke={limb} strokeWidth="6" strokeLinecap="round" />
      <path d="M-14 5c-8 -2 -10 -12 -4 -16 4 -2 8 0 9 3 0 -12 4 -19 10 -18 4 1 4 5 4 8 5 -5 11 -1 11 5 6 4 5 16 0 21 -8 8 -23 8 -30 -3z" fill="#fff" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
    </>
  );
}

export function reachOver(svg: SVGSVGElement, t: number, times: TruthTimes, closer: 0 | 1, sides: readonly SideResult[], room: Room, avatarOf: (id: string) => number): void {
  const who = thief(room, closer);
  if (!who || !times.take.length) return;
  const end = times.take[times.take.length - 1] + 0.1;
  const k = Math.min(ramp(t, times.take[0] - REACH - 0.15, times.take[0] - 0.12), 1 - ramp(t, end, end + 0.3));
  svg.style.visibility = k > 0 ? "visible" : "hidden";
  if (k <= 0) return;
  const from = onStage(who, shoulder(avatarOf(who.id), closer ? "l" : "r"));
  const goal = top(room, 1 - closer, sides[1 - closer].after.plates + 1);
  const x = lerp(from.x, goal.x + (closer ? 40 : -40) * room.towers[0].k, k);
  const y = lerp(from.y, goal.y - 14, k) - Math.sin(k * Math.PI) * 60;
  const high = 150 - 40 * k;
  const d = `M${from.x.toFixed(1)} ${from.y.toFixed(1)}C${from.x.toFixed(1)} ${high} ${x.toFixed(1)} ${high} ${x.toFixed(1)} ${y.toFixed(1)}`;
  svg.children[0].setAttribute("d", d);
  svg.children[1].setAttribute("d", d);
  svg.children[2].setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(180)`);
}
