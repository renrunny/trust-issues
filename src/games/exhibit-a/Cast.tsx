"use client";

/**
 * Everybody who is up from their seat. Say where somebody should be and they
 * get there by themselves: with a hop out of the jury box, on foot through the
 * door, or back to their seat when there is nothing more for them to do.
 */

import { useCallback, useEffect, useRef, type ReactNode } from "react";
import type { PlayerId, TableView } from "@/hub/contract";
import { memberOf, type Mood } from "@/hub/kit";
import { type Arm, Puppet, useFrames } from "@/party";
import { easeInOut, easeOut, lerp, ramp } from "@/party/time";
import { fadeIn, move, put, useRefs } from "./scene";
import { FULL, seatAt, wayIn, type Spot } from "./stage";
import { GlassCase, LetterCard, Lump } from "./world";

/** From the door to their place, in seconds. They are in a hurry. */
export const WALK = 1.3;
const HOP = 0.62;

interface Trip {
  from: Spot;
  to: Spot;
  at: number;
  long: number;
  how: "hop" | "walk" | "shuffle";
  /** Back to their seat. */
  home: boolean;
}

function whereIs(trip: Trip, now: number): Spot & { lift: number; turn: number; squash: number } {
  const k = ramp(now, trip.at, trip.at + trip.long);
  const go = trip.how === "hop" ? easeInOut(k) : trip.how === "walk" ? (k < 0.75 ? k * 1.2 : 0.9 + 0.1 * easeOut((k - 0.75) * 4)) : easeInOut(k);
  const g = Math.min(1, go);
  const step = trip.how === "walk" ? Math.sin(k * Math.PI * 8) * (1 - ramp(k, 0.92, 1)) : 0;
  const at = trip.how === "walk" ? wayIn(trip.to, g) : { x: lerp(trip.from.x, trip.to.x, g), y: lerp(trip.from.y, trip.to.y, g) };
  return {
    ...at,
    size: lerp(trip.from.size, trip.to.size, g),
    lift: trip.how === "hop" ? 96 * 4 * k * (1 - k) : Math.abs(step) * 13,
    turn: step * 5,
    // They land with a bump.
    squash: trip.how === "hop" && !trip.home ? 0.13 * Math.sin(Math.PI * ramp(now, trip.at + trip.long * 0.9, trip.at + trip.long + 0.2)) : 0,
  };
}

const same = (a: Spot, b: Spot) => a.x === b.x && a.y === b.y && a.size === b.size;

/** Moves everybody to where they should be. `enter` is how somebody comes who wasn't there. */
export function useTrips(table: TableView, spots: Readonly<Record<PlayerId, Spot>>, enter: "door" | "seat") {
  const figure = useRefs<HTMLDivElement>();
  const body = useRefs<HTMLDivElement>();
  const trips = useRef<Record<PlayerId, Trip>>({});
  const started = useRef(false);
  const { calm } = table;
  const plan = JSON.stringify(spots);
  const ids = table.seats.map((s) => s.id).join(" ");
  useEffect(() => {
    const now = performance.now() / 1000;
    const goals = JSON.parse(plan) as Record<PlayerId, Spot>;
    const jump = calm || !started.current;
    started.current = true;
    const all = ids.split(" ");
    let nth = 0;
    all.forEach((id, i) => {
      const goal = goals[id];
      const was = trips.current[id];
      const away = !was || was.home;
      if (!goal) {
        if (away) return;
        const seat = seatAt(i, all.length);
        if (jump) delete trips.current[id];
        else trips.current[id] = { from: whereIs(was, now), to: { x: seat.x, y: seat.y + 22, size: 50 }, at: now + 0.04 * nth++, long: 0.5, how: "hop", home: true };
        return;
      }
      if (!away && same(was.to, goal)) return;
      // Still pictures: whoever is new here or somewhere else than before fades in there.
      if (calm && (away || Math.hypot(was.to.x - goal.x, was.to.y - goal.y) > 30)) fadeIn(figure.current[id]);
      if (jump) trips.current[id] = { from: goal, to: goal, at: now - 9, long: 0.1, how: "shuffle", home: false };
      else if (!away) trips.current[id] = { from: whereIs(was, now), to: goal, at: now, long: 0.5, how: "shuffle", home: false };
      else if (enter === "door") trips.current[id] = { from: { ...goal, size: goal.size * 0.9 }, to: goal, at: now + 0.12, long: WALK, how: "walk", home: false };
      else {
        const seat = seatAt(i, all.length);
        trips.current[id] = { from: { x: seat.x, y: seat.y + 22, size: 50 }, to: goal, at: now + 0.06 * nth++, long: HOP, how: "hop", home: false };
      }
    });
  }, [plan, ids, calm, enter, figure]);

  const draw = useCallback(() => {
    const now = performance.now() / 1000;
    for (const id of ids.split(" ")) {
      const trip = trips.current[id];
      const el = figure.current[id];
      const gone = !trip || now < trip.at || (trip.home && now > trip.at + trip.long);
      // Somebody who waits for their turn to leave is still there.
      if (gone && !(trip?.home && now < trip.at)) {
        put(el, "display", "none");
        continue;
      }
      const p = whereIs(trip, now);
      put(el, "display", "block");
      put(el, "transform", move(p.x, p.y, ` scale(${(p.size / FULL).toFixed(4)})`));
      const u = 16 * (p.size / FULL);
      put(body.current[id], "transform", `translateY(${(-p.lift / u).toFixed(3)}rem) rotate(${p.turn.toFixed(2)}deg) scale(${(1 + p.squash * 0.6).toFixed(3)},${(1 - p.squash).toFixed(3)})`);
    }
  }, [ids, figure, body]);
  useFrames(table, draw);
  return { figure, body };
}

/** How tall and how wide the lumps are, to fit hands around them. */
const LUMPS = [
  { w: 66, h: 103 },
  { w: 124, h: 41 },
  { w: 88, h: 90 },
  { w: 152, h: 99 },
  { w: 92, h: 91 },
  { w: 114, h: 78 },
] as const;

export interface Look {
  mood: Mood;
  /** What they carry: a lump under a cloth, by their place at the table. */
  lump?: number;
  /** Their lump has a letter. */
  letter?: string;
  late?: boolean;
  /** It is in a glass case now, over their head, or in front of them where there is no room. */
  won?: "high" | "low";
  talking?: boolean;
  l?: Arm;
  r?: Arm;
  /** Drops on their forehead. */
  sweat?: number;
  hat?: ReactNode;
  jumping?: boolean;
}

export function Actor({ index, look, still }: { index: number; look: Look; still: boolean }) {
  const { mood, lump, letter, late, won, talking, l, r, sweat = 0, hat, jumping } = look;
  const { face, crown, arms } = memberOf(index);
  const chin = face.y + 38 * face.s;
  const shape = LUMPS[(lump ?? 0) % LUMPS.length];
  // Under the chin, whoever's chin that is. The smaller half of the cast gets smaller cloths.
  const k = Math.min(0.88, (238 - chin + 6) / shape.h);
  const foot = Math.min(238, Math.max(210, chin - 6 + shape.h * k));
  const side = Math.max(24, (shape.w / 2) * k - 5);
  const hold = (way: -1 | 1): Arm => ({ x: 100 + way * side, y: foot - shape.h * k * 0.42, bend: way * 24 });
  const lift = (way: -1 | 1): Arm => ({ x: 100 + way * 60, y: Math.min(crown.y - 2, arms.y - 40), bend: way * 26 });
  const carries = lump !== undefined && won !== "high";
  return (
    <div className={jumping && !still ? "exhibit-a-joy" : still ? undefined : "exhibit-a-breath"} style={{ "--cast-delay": `${-((index * 0.37) % 2.4).toFixed(2)}s` } as React.CSSProperties}>
      <Puppet index={index} mood={mood} talking={talking} still={still} hat={hat} shadow l={l ?? (won === "high" ? lift(-1) : carries ? hold(-1) : "hang")} r={r ?? (won === "high" ? lift(1) : carries ? hold(1) : "hang")}>
        {Array.from({ length: sweat }, (_, i) => (
          <path key={i} className={still ? undefined : "exhibit-a-sweat"} style={{ animationDelay: `${i * 0.7}s` }} d={`M${face.x + [36, -38, 20][i] * face.s} ${face.y - [22, 16, 40][i] * face.s}c5 7 6 13 0 14s-6 -7 0 -14z`} fill="#62d2ff" stroke="#22143f" strokeWidth="3" />
        ))}
        {carries && (
          <g transform={`translate(100 ${foot}) scale(${k})`}>
            <Lump of={lump} />
          </g>
        )}
        {carries && won === "low" && (
          <g transform={`translate(100 ${foot + 2}) scale(0.82)`}>
            <GlassCase />
          </g>
        )}
        {carries && ([-1, 1] as const).map((way) => {
          const at = hold(way) as { x: number; y: number };
          return <path key={way} d={`M${at.x - way * 9} ${at.y + 7}q${-way * 4} -14 ${way * 9} -14t${way * 9} 9q${-way * 2} 9 ${-way * 11} 9z`} fill="#fff" stroke="#22143f" strokeWidth="4.5" strokeLinejoin="round" />;
        })}
        {carries && letter && !won && (
          <g transform={`translate(100 ${foot + 3})`}>
            <g key={letter} className="exhibit-a-flap">
              <LetterCard letter={letter} late={late} />
            </g>
          </g>
        )}
        {won === "high" && lump !== undefined && (
          <g transform={`translate(100 ${Math.min(crown.y - 10, arms.y - 48)})`}>
            <g transform={`translate(0 -8) scale(${Math.min(0.86, 100 / shape.h, 104 / shape.w)})`}>
              <Lump of={lump} />
            </g>
            <GlassCase />
          </g>
        )}
      </Puppet>
    </div>
  );
}
