"use client";

/**
 * Points, where they are earned: my own thing says what it was worth, and every
 * thing in a tower that fell or was saved is worth a peanut. They roll and hop
 * to whoever gets them. Numbers only ever go up.
 */

import { memo } from "react";
import { easeBack, easeInOut, lerp, ramp } from "@/party/time";
import { Peanut } from "./cargo";
import { FINALE, poseOf, SHOW, type Layer } from "./engine";
import { rightPaid, type Act } from "./play";
import { at, fade, put, show, size, turn, write, type Parts } from "./scene";
import { arrives, onStage, peanutAt, peanutGap, scaleOf, thingFalls, topOf, type Fall, type Plan } from "./stage";
import { Prop } from "./world";

/** Several peanuts on their way, one after the other. */
interface Flight {
  way: "in" | "out" | "home";
  /** Second of the show at which the first one leaves. */
  at: number;
  n: number;
  /** After the last slide, and not before it. */
  last: boolean;
}

/** All that this phone will see rolling and hopping about. */
export function flightsOf(act: Act | null): Flight[] {
  if (!act) return [];
  const { mine, right, last } = act;
  const list: Flight[] = [];
  if (mine.pot > 0) list.push({ way: mine.saved ? "home" : "out", at: SHOW.tell + 0.1, n: mine.pot, last: false });
  if (rightPaid(act)) list.push({ way: "in", at: SHOW.tell + 0.6, n: right.pot, last: false });
  if (last && last.mine.pot > 0) list.push({ way: "out", at: FINALE.tellFall + 0.1, n: last.mine.pot, last: true });
  if (last && last.right.pot > 0) list.push({ way: "in", at: FINALE.tellFall + 0.6, n: last.right.pot, last: true });
  return list;
}

/** My own thing pops its points, and then they go into the bowl. */
const POP = { from: SHOW.tell, go: SHOW.tell + 0.75, there: SHOW.tell + 1.1 } as const;

export const Points = memo(function Points({ parts, flights }: { parts: Parts; flights: readonly Flight[] }) {
  return (
    <>
      {flights.map((f, j) =>
        Array.from({ length: f.n }, (_, i) => (
          <Prop key={`${j}:${i}`} ref={parts.hold(`nut:${j}:${i}`)} z={80} className="your-problem-moves">
            <Peanut w={3} />
          </Prop>
        )),
      )}
      {["pop", "count"].map((name) => (
        <Prop key={name} ref={parts.hold(name)} z={84} className="your-problem-moves your-problem-number">
          <text ref={parts.hold(`${name}:text`)} textAnchor="middle" />
        </Prop>
      ))}
    </>
  );
});

/** Where peanut `i` of a tower sets off. */
function origin(i: number, layers: readonly Layer[], lean: number, fall: Fall | null, plan: Plan): { x: number; y: number } {
  const n = Math.max(1, layers.length);
  if (fall) return thingFalls(fall, i % n, 9, plan);
  return onStage(poseOf(layers, lean).things[i % n], scaleOf(layers, plan), plan);
}

/** `t`: seconds of the show. `sum`: where all of it is added up, and nobody's face is. */
export function drawPoints(parts: Parts, { act, flights, t, sum, plan, calm }: { act: Act | null; flights: readonly Flight[]; t: number; sum: { x: number; y: number }; plan: Plan; calm: boolean }): void {
  const second = t >= FINALE.dock;
  let count = 0;

  const won = act?.mine.points ?? 0;
  const popping = won > 0 && t >= POP.from && t < POP.there;
  if (act && popping) {
    const { layers, lean } = act.mine;
    // Above the tray that lies on it.
    const from = onStage(topOf(poseOf(layers, lean)), scaleOf(layers, plan), plan);
    const q = calm ? 0 : easeInOut(ramp(t, POP.go, POP.there));
    write(parts.at("pop:text"), `+${won}`);
    put(parts.at("pop"), "transform", at(lerp(from.x, sum.x, q), lerp(from.y - 16, sum.y, q) - 70 * q * (1 - q), size((calm ? 1 : easeBack(ramp(t, POP.from, POP.from + 0.22))) * lerp(1.5, 1, q))));
    show(parts.at("pop"), true);
  } else show(parts.at("pop"), false);
  if (t >= POP.there && !second) count += won;

  flights.forEach((f, j) => {
    const gap = peanutGap(f.n);
    const fall = f.last ? (act?.lastFall ?? null) : (act?.fall ?? null);
    const [layers, lean] = f.last ? [act?.next.layers ?? [], act?.next.lean ?? 0] : [act?.mine.layers ?? [], act?.mine.lean ?? 0];
    for (let i = 0; i < f.n; i++) {
      const s = t - f.at - i * gap;
      const nut = parts.at(`nut:${j}:${i}`);
      const p = s < 0 || calm ? null : peanutAt(f.way, f.way === "in" ? { x: 0, y: 0 } : origin(i, layers, lean, fall, plan), s, plan);
      show(nut, p !== null);
      if (p) put(nut, "transform", at(p.x, p.y, turn(p.turn) + size(1.15)));
      if (f.way !== "out" && f.last === second && s >= arrives(f.way)) count++;
    }
  });

  const until = second ? FINALE.bow : SHOW.slide;
  write(parts.at("count:text"), `+${count}`);
  // My own points land first, and the rest is counted on top of them.
  fade(parts.at("count"), count > 0 && !popping ? 1 - ramp(t, until - 0.3, until) : 0);
  put(parts.at("count"), "transform", at(sum.x, sum.y));
}
