"use client";

/** The six frames. They hang in a row, and one at a time they come down to the middle. Every frame is the same element all evening, so it really moves. */

import { Avatar, cx, ems } from "@/hub/kit";
import { rem } from "./bits";
import type { Picture } from "./museum";
import { FRAME, inRow, type Hang } from "./stage";
import { Frame, Lamp, Sheet } from "./world";

export interface Slot {
  hang: Hang;
  /** On the wall, or out of the picture. */
  shown: boolean;
  /** Under a dust sheet. "off" is on its way to the floor. */
  sheet: "on" | "off" | null;
  /** Written on the sheet. */
  mark?: string;
  lamp: boolean;
  /** Next in line. */
  glow: boolean;
  /** Printed where the picture will be. */
  words?: string;
  /** Smaller words there: what to have ready. */
  tag?: string;
  picture?: Picture;
  /** Whose fault the picture is: a face on the corner. */
  by?: number;
  plate?: string;
  /** Hangs crooked, in degrees. */
  tilt: number;
  /** From one nail, as it does when it is being admired. */
  nail: boolean;
  /** Swings onto the wall. */
  swing?: boolean;
}

/** How many lines this takes on a brass plate, in rem of type and room. */
function lines(text: string, size: number, room: number): number {
  let n = 1;
  let used = 0;
  for (const word of text.split(" ")) {
    const wide = ems(word) * size;
    if (used > 0 && used + 0.33 * size + wide > room) {
      n++;
      used = wide;
    } else used += (used > 0 ? 0.33 * size : 0) + wide;
    if (wide <= room) continue;
    // Longer than any line: it goes on in the next one, and every line may end a letter short.
    n += Math.ceil(wide / (room - size)) - 1;
    used = room;
  }
  return n;
}
const ROOM = 10.7;
/** The last frame is wider, and so is its plate. */
const roomFor = (i: number): number => (i === 5 ? 12.4 : ROOM);
/** Two lines and whole words if it can be done, and never smaller than what can be read from the couch. */
const plateSize = (text: string, room = ROOM): number => [1.55, 1.48, 1.4].find((size) => lines(text, size, room) <= 2 && Math.max(...text.split(" ").map(ems)) * size <= room) ?? 1.4;

const linesOn = (s: Slot | undefined, i: number): number => (s?.plate ? lines(s.plate, plateSize(s.plate, roomFor(i)), roomFor(i)) : 0);
/** In a row all plates are as tall as the wordiest: one, two or three lines. The last one is on its own. */
export const plateLines = (slots: readonly Slot[]): number => Math.max(1, ...slots.slice(0, 5).map(linesOn));

export function Gallery({ slots, away }: { slots: readonly Slot[]; away?: boolean }) {
  const tall = plateLines(slots);
  return (
    <div className="potato-fades absolute inset-0" data-away={away ? "" : undefined} style={{ zIndex: 3 }}>
      {slots.map((s, i) => {
        const { x, y, k } = s.hang;
        const home = inRow(i);
        const row = s.hang.y === home.y && s.hang.x === home.x;
        return (
          <div key={i} className="contents">
            <div className="potato-frame" data-shown={s.shown ? "" : undefined} data-front={row ? undefined : ""} style={{ transform: `translate(${rem(x)},${rem(s.shown ? y : y - 60)}) translate(-50%,-50%) scale(${k})` }}>
              <div className={cx("potato-swing", s.swing && "potato-swings")} style={{ transform: `rotate(${s.tilt}deg)` }}>
                {s.nail && (
                  <svg viewBox="0 0 168 40" className="potato-cord" aria-hidden>
                    <path d="M30 40L84 15L138 40" fill="none" stroke="#22143f" strokeWidth="5" strokeLinejoin="round" />
                    <path d="M30 40L84 15L138 40" fill="none" stroke="#e8c79a" strokeWidth="1.8" strokeLinejoin="round" />
                    <circle cx="84" cy="15" r="4.5" fill="#e8b84a" stroke="#22143f" strokeWidth="3" />
                  </svg>
                )}
                {row && <Lamp on={s.lamp} />}
                {s.glow && <span className="potato-halo" />}
                <Frame of={s.picture} mat={s.words ? "#f3e6c9" : s.lamp ? "#2c5f57" : "#17383a"} />
                {s.words && <span className="potato-canvas font-display">{s.words}</span>}
                {s.tag && (
                  <span className="potato-canvas potato-need" style={{ fontSize: `${1.4 / k}rem` }}>
                    {s.tag}
                  </span>
                )}
                {s.sheet && (
                  <div className="potato-sheet" data-off={s.sheet === "off" ? "" : undefined} style={{ "--i": i } as React.CSSProperties}>
                    <Sheet>
                      {s.mark && (
                        <text x="84" y="82" textAnchor="middle" fontSize="62" fontWeight="800" fill="#22143f" opacity=".8" fontFamily="var(--ff-display), sans-serif">
                          {s.mark}
                        </text>
                      )}
                    </Sheet>
                  </div>
                )}
                {row && s.by !== undefined && <Avatar index={s.by} mood="happy" className="potato-by" style={{ fontSize: `${1.35 / k}rem` }} />}
              </div>
            </div>
            {s.plate && (
              <span className="potato-brass potato-plate" data-shown={s.shown && row ? "" : undefined} style={{ left: rem(home.x), top: rem(home.y + (FRAME.h / 2) * home.k + (s.sheet ? 21 : 7)), fontSize: `${plateSize(s.plate, roomFor(i))}rem`, height: `${[2.4, 2.4, 3.75, 5.1][i < 5 ? tall : linesOn(s, i)]}rem`, width: i === 5 ? "13.4rem" : undefined }}>
                <span key={s.plate} className="potato-flip">
                  {s.plate}
                </span>
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
