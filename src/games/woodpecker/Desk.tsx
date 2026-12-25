"use client";

/**
 * The performer's place: a table with a crate on it, which turns out to be a
 * piano with an instrument in it. All the parts are here from the start; a
 * scene moves them with `unfold`, `unwrap` and `pop`.
 */

import type { ReactNode } from "react";
import { bounce, easeBack, easeInOut, easeOut, ramp } from "@/party";
import { ERUPTION } from "./timing";
import type { VoiceId } from "./instruments";
import { Noise } from "./Noise";
import { BrassFeet, Cloth, CrateBox, DESK, Lid, Logs, PianoCase, Slab, Tag } from "./props";
import { current } from "./stage";

const unit = (n: number) => `${n / 16}rem`;

type Find = (name: string) => HTMLElement | undefined;

/** A drawing of its own, so that it can move without anything being painted again. `box` and `pivot` are in scene units, and so is what is in it. */
export function Piece({ name, box: [x, y, w, h], pivot, z, children, className }: { name?: string; box: readonly [number, number, number, number]; pivot?: readonly [number, number]; z?: number; children: ReactNode; className?: string }) {
  return (
    <svg
      data-m={name}
      viewBox={`${x} ${y} ${w} ${h}`}
      className={`woodpecker-piece ${className ?? ""}`}
      style={{ left: unit(x), top: unit(y), width: unit(w), height: unit(h), zIndex: z, ...(pivot ? { transformOrigin: `${((pivot[0] - x) / w) * 100}% ${((pivot[1] - y) / h) * 100}%` } : {}) }}
      aria-hidden
    >
      {children}
    </svg>
  );
}

/** Stands behind the instrument. */
export const DeskBack = () => (
  <Piece name="lid" box={[330, 250, 186, 150]} pivot={[420, 392]}>
    <Lid />
  </Piece>
);

/** The well is where the crate stands and where the instrument hides: whatever sinks below the edge of the case is gone. */
const WELL = { x: 300, y: -90, w: 236, h: 530 } as const;
/** How far an instrument is sunk while it waits for its next note: just its eyes look out. */
const LOW = 74;

export function DeskFront({ voice, crate }: { voice: VoiceId | null; crate: boolean }) {
  return (
    <>
      <Piece name="logs" box={[150, 404, 350, 74]} pivot={[322, 476]}>
        <Logs />
      </Piece>
      <Piece name="slab" box={[140, 374, 364, 50]} pivot={[322, 400]}>
        <Slab />
      </Piece>
      <Piece name="feet" box={[150, 440, 350, 50]} pivot={[322, 442]}>
        <BrassFeet />
      </Piece>
      <div className="woodpecker-well" style={{ left: unit(WELL.x), top: unit(WELL.y), width: unit(WELL.w), height: unit(WELL.h) }}>
        <div className="woodpecker-in-well" style={{ left: unit(DESK.crate - WELL.x), top: unit(DESK.top - WELL.y) }}>
          {voice && (
            <div data-m="noise" className="woodpecker-moves">
              {/* A little to the left: the titles hang right beside it, and some of these have a beak or a spout. */}
              <div style={{ position: "absolute", left: "-5.575rem", bottom: "-0.5rem", fontSize: "9.4rem" }}>
                <Noise voice={voice} />
              </div>
            </div>
          )}
          {crate && (
            <div data-m="box" className="woodpecker-moves">
              <Piece box={[-52, -72, 104, 76]}>
                <CrateBox />
              </Piece>
            </div>
          )}
        </div>
      </div>
      <Piece name="case" box={[136, 378, 380, 76]} pivot={[322, 392]}>
        <PianoCase />
      </Piece>
      {/* Not in the well: a cloth flies further than that. */}
      {crate && (
        <div data-m="cloth" className="woodpecker-moves" style={{ left: unit(DESK.crate), top: unit(DESK.top) }}>
          <div className="woodpecker-breathing">
            <Piece box={[-60, -112, 120, 100]}>
              <Cloth />
            </Piece>
            <Piece box={[-56, -40, 40, 70]}>
              <g transform="translate(-40 -34) rotate(8)">
                <Tag />
              </g>
            </Piece>
          </div>
        </div>
      )}
    </>
  );
}

/** Table (0) or piano (1), or somewhere in between for just over half a second. */
export function unfold(el: Find, k: number, calm: boolean): void {
  const set = (name: string, transform: string, on: boolean) => {
    const e = el(name);
    if (!e) return;
    e.style.transform = calm ? "none" : transform;
    e.style.opacity = calm ? `${name === "logs" || name === "slab" ? 1 - k : k}` : on ? "1" : "0";
  };
  const wood = easeInOut(ramp(k, 0, 0.4));
  set("logs", `scaleY(${(1 - wood).toFixed(3)})`, k < 0.4);
  set("slab", `scaleY(${(1 - ramp(k, 0.2, 0.42) * 0.9).toFixed(3)})`, k < 0.42);
  set("case", `scaleY(${easeBack(ramp(k, 0.3, 0.75)).toFixed(3)})`, k > 0.3);
  set("feet", `scaleY(${bounce(ramp(k, 0.55, 1)).toFixed(3)})`, k > 0.55);
  set("lid", `scaleY(${easeBack(ramp(k, 0.3, 0.9)).toFixed(3)})`, k > 0.3);
}

/** The cloth comes off, up and out over the top, clear of everybody's face. `since`: seconds since the first note, negative before it. */
export function unwrap(el: Find, since: number, twitch: number, calm: boolean): void {
  const cloth = el("cloth");
  if (cloth) {
    const k = ramp(since, 0, ERUPTION.cloth);
    cloth.style.opacity = since < 0 ? "1" : calm ? `${1 - ramp(since, 0, 0.4)}` : k < 1 ? "1" : "0";
    cloth.style.transform = calm ? "none" : since < 0 ? `translateY(${(-twitch * 0.5).toFixed(3)}rem) rotate(${(twitch * 3).toFixed(2)}deg)` : `translate(${(5 * k).toFixed(3)}rem, ${(-34 * k).toFixed(3)}rem) rotate(${(75 * easeOut(k)).toFixed(1)}deg)`;
  }
  const box = el("box");
  if (box) {
    box.style.transform = calm ? "none" : `translateY(${(since < 0 ? 0 : ramp(since, 0.02, 0.24) ** 2 * 8.5).toFixed(3)}rem)`;
    box.style.opacity = since >= (calm ? 0.2 : 0.3) ? "0" : "1";
  }
}

export interface Notes {
  /** When each one sounds, in seconds on the playhead. */
  at: readonly number[];
  long: readonly number[];
  note: readonly number[];
}

/** How far over the edge of the case the lowest note takes it, and how much each semitone adds. */
const FIRST = 34;
const STEP = 12;
const HIGHEST = 168;

/**
 * The instrument comes up for every note, higher for higher ones, mouth open
 * for as long as it sounds. Without `notes` it stands in the open and holds
 * whatever the room is hearing from the phone.
 */
export function pop(el: Find, notes: Notes | null, t: number, since: number, calm: boolean): void {
  const noise = el("noise");
  if (!noise) return;
  const svg = noise.querySelector(".woodpecker-noise");
  if (since < 0) {
    noise.style.opacity = "0";
    return;
  }
  noise.style.opacity = "1";
  const jump = calm ? 1 : easeBack(ramp(since, 0, 0.3));
  if (!notes?.at.length) {
    const sway = calm ? 0 : Math.sin(since * 7) * 2.2;
    noise.style.transform = `translateY(${unit(LOW - jump * (LOW + 26))}) rotate(${sway.toFixed(2)}deg)`;
    svg?.toggleAttribute("data-open", true);
    return;
  }
  const low = Math.min(...notes.note);
  const step = Math.min(STEP, (HIGHEST - FIRST) / Math.max(1, Math.max(...notes.note) - low));
  const height = (i: number) => (calm ? FIRST + 20 : FIRST + (notes.note[i] - low) * step);
  const i = current(notes.at, t);
  let up = -LOW;
  let open = false;
  if (i >= 0) {
    const end = notes.at[i] + notes.long[i];
    const held = i > 0 && notes.at[i] - (notes.at[i - 1] + notes.long[i - 1]) < 0.22;
    const from = held ? Math.min(height(i), height(i - 1)) - 24 : -LOW;
    const next = notes.at[i + 1] ?? Infinity;
    const to = next - end < 0.22 ? Math.min(height(i), height(i + 1)) - 24 : -LOW;
    up = calm ? height(i) : from + (height(i) - from) * easeOut(ramp(t, notes.at[i], notes.at[i] + 0.1));
    if (t > end) up += ((calm ? up : to) - up) * easeInOut(ramp(t, end, Math.min(next, end + 0.24)));
    open = t < end - 0.02;
  }
  noise.style.transform = `translateY(${unit(-up)})`;
  svg?.toggleAttribute("data-open", open);
}
