/** Plates, lids and little flags. Drawn in the units of a dish: 200 x 160, with the plate under y = 152. */

import type { ReactNode } from "react";
import { INK } from "@/components/cast/ink";
import { o } from "./figures";

export function Plate() {
  return (
    <>
      <ellipse cx="100" cy="152" rx="120" ry="22" fill="#fffaf0" {...o} />
      <ellipse cx="100" cy="150" rx="84" ry="12" fill="none" stroke="#d9cbb4" strokeWidth="4" />
    </>
  );
}

/** The picture of this game. Its knob is at (100, -14). */
export function Lid() {
  const dome = "M-14 146C-14 50 36 0 100 0s114 50 114 146z";
  return (
    <>
      <path d={dome} fill="#cdd5e4" />
      <path d="M150 12c40 24 64 70 64 134h-52c6-46 4-92-12-134z" fill="#9ba6bf" />
      <path d="M18 120c4-44 24-76 52-92" fill="none" stroke="#fff" strokeWidth="13" strokeLinecap="round" />
      <path d={dome} fill="none" {...o} />
      <path d="M-20 140H220q6 0 6 7t-6 7H-20q-6 0-6-7t6-7z" fill="#e6eaf2" {...o} />
      <circle cx="100" cy="-11" r="13" fill="#e6eaf2" {...o} />
    </>
  );
}

/** The number, on a toothpick. Always the same size, always in front. */
export function Flag({ sign }: { sign: string }) {
  return (
    <>
      <path d="M200 150V36" {...o} strokeWidth={9} />
      <path d="M200 150V40" stroke="#ffd98f" strokeWidth="3" />
      <path d="M200 34h80l-10 23 10 23h-80z" fill="#fff" {...o} />
      <text x="235" y="69" textAnchor="middle" fontSize={sign.length > 3 ? 25 : 34} fontWeight="800" fontFamily="var(--ff-display), system-ui, sans-serif" fill={INK}>
        {sign}
      </text>
    </>
  );
}

/** A picture in dish units, `w` scene units for the width of a plate. Its (0, 0) is the middle of the plate. */
export function Tray({ w, children }: { w: number; children: ReactNode }) {
  return (
    <svg viewBox="-20 0 240 172" className="eleven-pears-tray" style={{ width: `${w / 16}rem`, height: `${(w * 172) / 240 / 16}rem`, marginLeft: `${-w / 32}rem`, marginTop: `${(-w * 152) / 240 / 16}rem` }} aria-hidden>
      {children}
    </svg>
  );
}
