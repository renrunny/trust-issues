"use client";

/** One letter climbs out of the ashes, sooty and offended, and walks home. */

import { useRef } from "react";
import { Glove, Hose } from "@/components/cast/Character";
import type { PlayerId, TableView } from "@/hub/contract";
import { easeOut, lerp, place, ramp, useFrames } from "@/party";
import { KillerFace } from "./Case";
import { Wooden } from "./Press";
import type { BackTimes } from "./show";
import { BUCKET, CASE, COUNTER, slotX, type Spot } from "./stage";
import { LetterArt } from "./world";

/** Seconds after the hand appears: the letter pulls itself up, hops down, runs, and jumps into its slot. */
const WALK = { up: 0.3, hop: 0.62, run: 0.82, jump: 1.8, home: 2.02 } as const;
/** It is back in the case. */
export const homeAt = (times: BackTimes): number => times.rise + WALK.home;
/** From the pail to its slot. */
const stepsOf = (letter: string): number => Math.max(3, Math.round(Math.abs(LAND - slotX(letter)) / 95));
/** Seconds after the hand appears at which a foot comes down. */
export const footfalls = (letter: string): number[] => Array.from({ length: stepsOf(letter) }, (_, i) => WALK.run + ((i + 1) / stepsOf(letter)) * (WALK.jump - WALK.run));
/** The votes leave one after the other. */
const flight = (times: BackTimes, i: number, of: number) => {
  const from = times.votes + i * Math.min(0.07, 0.5 / of);
  return { from, to: from + 0.65 };
};
export const voteLands = (times: BackTimes, i: number, of: number): number => flight(times, i, of).to;
/** A note turns over in this long, and is a letter. */
const TURN = 0.22;

const SIZE = 0.6;
/** What fits through the mouth of the pail. */
const NARROW = 0.36;
const SMALL = CASE.tile / 194;
/** Where it lands on the counter. */
const FEET = COUNTER + 7;
const LAND = BUCKET.x - 82;

export function Return({ table, times, letter, votes, killers, spots, home }: { table: TableView; times: BackTimes; letter: string; votes: Readonly<Record<PlayerId, string>>; killers: readonly PlayerId[]; spots: Readonly<Record<PlayerId, Spot>>; /** It is back in the case. */ home: boolean }) {
  const { calm } = table;
  const cast = table.seats.filter((s) => votes[s.id] && spots[s.id]).map((s) => s.id);
  const notes = useRef<(HTMLDivElement | null)[]>([]);
  const hand = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const left = useRef<SVGGElement>(null);
  const right = useRef<SVGGElement>(null);
  const face = useRef<HTMLDivElement>(null);
  const goal = slotX(letter);

  useFrames(table, (t) => {
    cast.forEach((id, i) => {
      const el = notes.current[i];
      if (!el) return;
      const { from, to } = flight(times, i, cast.length);
      const k = ramp(t, from, to);
      const spot = spots[id];
      // Where their folded note stood a moment ago.
      const [x, y] = [spot.x, COUNTER - 22];
      const over = calm ? 1 : ramp(t, times.shown + TURN / 2, times.shown + TURN);
      el.style.opacity = over > 0 && (calm ? t < times.rise : k < 1) ? "1" : "0";
      el.style.transform = calm ? place(x, y) : place(lerp(x, BUCKET.x, k), lerp(y, BUCKET.rim, k * k) - Math.sin(k * Math.PI) * 100, `rotate(${k * 300}deg) scale(${over * (1 - k * 0.3)}, ${1 - k * 0.3})`);
    });
    const s = t - times.rise;
    if (hand.current) {
      const k = easeOut(ramp(s, 0, 0.16)) * (1 - ramp(s, WALK.up + 0.1, WALK.hop));
      hand.current.style.opacity = !calm && s > 0 && s < WALK.hop ? "1" : "0";
      hand.current.style.transform = place(BUCKET.x - 26, BUCKET.rim + 56 - 60 * k);
    }
    if (body.current) {
      const climb = easeOut(ramp(s, WALK.up, WALK.hop));
      const hop = ramp(s, WALK.hop, WALK.run);
      const run = ramp(s, WALK.run, WALK.jump);
      const jump = ramp(s, WALK.jump, WALK.home);
      const stride = run > 0 && run < 1 ? run * stepsOf(letter) * Math.PI : 0;
      const x = jump > 0 ? goal : lerp(lerp(BUCKET.x, LAND, hop), goal, run);
      const y = jump > 0 ? lerp(FEET, CASE.floor, jump) - Math.sin(jump * Math.PI) * 58 : lerp(BUCKET.y + 26, BUCKET.rim + 26, climb) + (FEET - BUCKET.rim - 26) * hop - Math.sin(hop * Math.PI) * 46 - Math.abs(Math.sin(stride)) * 13;
      const lean = run > 0 && run < 1 ? -9 : 0;
      body.current.style.opacity = calm ? (s > 0 && !home ? "1" : "0") : s > WALK.up && s < WALK.home ? "1" : "0";
      body.current.style.transform = calm ? place(LAND, FEET, `scale(${SIZE})`) : place(x, y, `rotate(${lean}deg) scale(${lerp(lerp(NARROW, SIZE, hop), SMALL, jump)})`);
      if (left.current) left.current.style.transform = `translate(-38px, -52px) rotate(${Math.sin(stride) * 42}deg)`;
      if (right.current) right.current.style.transform = `translate(38px, -52px) rotate(${-Math.sin(stride) * 42}deg)`;
    }
    if (face.current) {
      // Its killer is thrown out.
      const k = ramp(s, WALK.jump + 0.1, WALK.jump + 0.7);
      face.current.style.opacity = !calm && k > 0 && k < 1 ? "1" : "0";
      face.current.style.transform = place(goal - 90 * k, CASE.floor - 20 - Math.sin(k * Math.PI * 0.72) * 210 + k * 150, `rotate(${-k * 400}deg) scale(1.3)`);
    }
  });

  return (
    <>
      {cast.map((id, i) => (
        <div key={id} ref={(el) => void (notes.current[i] = el)} className="party-at" style={{ zIndex: 40, opacity: 0 }}>
          <Wooden letter={votes[id]} size={60} />
        </div>
      ))}
      {/* It comes up inside the pail and holds on to the rim. */}
      <div style={{ position: "absolute", left: 0, top: 0, width: "90rem", height: `${(BUCKET.rim + 11) / 16}rem`, overflow: "hidden", zIndex: 28 }}>
        <div ref={hand} className="party-at" style={{ opacity: 0 }}>
          <svg viewBox="0 0 80 80" style={{ position: "absolute", left: "-2.5rem", top: "-2.4rem", width: "5rem", overflow: "visible" }} aria-hidden>
            <g transform="translate(40 40) scale(1.5)">
              <Hose colour="#c99656" d="M4 46Q8 24 0 6" />
              <Glove x={0} y={2} turn={8} />
            </g>
          </svg>
        </div>
      </div>
      <div ref={body} style={{ position: "absolute", left: 0, top: 0, zIndex: 24, opacity: 0 }}>
        <svg viewBox="-130 -310 260 320" style={{ position: "absolute", left: "-8.125rem", top: "-19.375rem", width: "16.25rem", overflow: "visible" }} aria-hidden>
          <LetterArt letter={letter} look="cross" legs={[left, right]} />
        </svg>
      </div>
      {killers.length > 0 && killers.length <= 2 && (
        <div ref={face} className="party-at" style={{ zIndex: 46, opacity: 0 }}>
          <span className="absolute grid -translate-x-1/2 -translate-y-1/2">
            <KillerFace table={table} ids={killers} size={33} />
          </span>
        </div>
      )}
    </>
  );
}
