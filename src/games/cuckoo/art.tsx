/** What Cuckoo draws for itself: the clock, the bird in it, and lives as feathers. No hooks, so the box art can use it too. */

import type { CSSProperties, ReactNode } from "react";
import { INK } from "@/components/cast/ink";
import "./cuckoo.css";

const line = { stroke: INK, strokeWidth: 5, strokeLinejoin: "round", strokeLinecap: "round" } as const;

/* ------------------------------------------------------------------ */
/* Lives                                                               */
/* ------------------------------------------------------------------ */

function Plume({ lit }: { lit: boolean }) {
  return (
    <>
      <path d="M12 3C21 9 23 23 17 33L12 37 7 33C1 23 3 9 12 3Z" fill={lit ? "#ffb02e" : "#ffffff26"} stroke={lit ? INK : "none"} strokeWidth={2.5} strokeLinejoin="round" />
      {lit && <path d="M12 12V45M12 24 17 18M12 30 7 24" fill="none" stroke={INK} strokeWidth={2.5} strokeLinecap="round" />}
    </>
  );
}

/** One feather for every life. The one `lost` just now sails away. 1em tall. */
export function Feathers({ left, of, lost = 0 }: { left: number; of: number; lost?: number }) {
  return (
    <span role="img" aria-label={`${left} of ${of} lives left`} className="ck-lives">
      {Array.from({ length: of }, (_, i) => (
        <svg key={i} viewBox="0 0 24 46" aria-hidden>
          <Plume lit={i < left} />
          {i >= left && i < left + lost && (
            <g className="ck-moult">
              <Plume lit />
            </g>
          )}
        </svg>
      ))}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* The bird                                                            */
/* ------------------------------------------------------------------ */

/** The bird, looking right, 170 wide and 150 tall. Beak open: it always has something to say. */
export function Bird() {
  return (
    <g>
      <path d="M34 98C10 92-6 98-14 88-12 106 4 122 30 118Z" fill="#2f8fdb" {...line} />
      <path d="M52 128v18M74 130v16" fill="none" {...line} strokeWidth={6} />
      <ellipse cx="64" cy="94" rx="46" ry="38" fill="#4fb7ff" {...line} />
      <path d="M40 116C52 134 96 132 108 100 92 78 62 84 40 116Z" fill="#e4f5ff" />
      <path d="M24 86C36 70 66 76 70 96 58 112 34 110 24 86Z" fill="#2f8fdb" {...line} strokeWidth={4.5} />
      <path d="M72 18C60 6 58-6 64-14 72-10 76-4 80 4 80-8 86-16 96-18 98-8 96 4 92 14Z" fill="#2f8fdb" {...line} strokeWidth={4.5} />
      <circle cx="90" cy="46" r="36" fill="#4fb7ff" {...line} />
      <path d="M112 38 168 18C166 40 146 54 116 54Z" fill="#ffcc3d" {...line} />
      <path d="M114 54C128 54 140 50 146 46L156 78C138 82 118 74 110 62Z" fill="#8f1235" {...line} strokeWidth={4.5} />
      <path d="M110 60C122 68 138 72 156 78 142 92 116 90 104 72Z" fill="#ffb02e" {...line} strokeWidth={4.5} />
      <ellipse cx="80" cy="36" rx="13" ry="16" fill="#fff" {...line} strokeWidth={4.5} />
      <ellipse cx="108" cy="32" rx="11" ry="14.5" fill="#fff" {...line} strokeWidth={4.5} />
      <circle cx="85" cy="37" r="5.4" fill={INK} />
      <circle cx="112" cy="33" r="5" fill={INK} />
      <path d="M66 14 84 18M104 14 118 8" fill="none" {...line} />
      <circle cx="68" cy="60" r="7" fill="#ff7b92" opacity="0.75" />
    </g>
  );
}

/** A coil from (0, 0) to the right, `long` units. It stretches with its group. */
export function Spring({ long, turns = 7 }: { long: number; turns?: number }) {
  const w = long / turns;
  const d = Array.from({ length: turns }, (_, i) => `M${i * w} 13C${i * w + w * 0.1}-20 ${i * w + w * 0.9}-20 ${i * w + w} 13`).join("");
  return (
    <g fill="none" strokeLinecap="round">
      <path d={d} stroke={INK} strokeWidth="13" />
      <path d={d} stroke="#d9d3f2" strokeWidth="5.5" />
    </g>
  );
}

/* ------------------------------------------------------------------ */
/* The clock                                                           */
/* ------------------------------------------------------------------ */

const WOOD = { dark: "#5e3418", mid: "#8d5227", light: "#b87436", pale: "#d9974e" };

/** The door the bird lives behind, 64 wide and 70 tall, the middle of its sill at (0, 0). */
export function Door({ open, children }: { open?: boolean; /** Who is in the doorway. */ children?: ReactNode }) {
  const arch = "M-26 0V-34C-26-56 26-56 26-34V0Z";
  return (
    <g>
      <path d="M-34 6V-36C-34-68 34-68 34-36V6Z" fill={WOOD.pale} {...line} strokeWidth={4.5} />
      <path d={arch} fill="#1b0f2e" {...line} strokeWidth={4} />
      {children}
      {open ? (
        <path d="M-26 0V-35C-26-46-36-52-50-54V10Z" fill="#ff7a5c" {...line} strokeWidth={4} />
      ) : (
        <g>
          <path d={arch} fill="#ff7a5c" {...line} strokeWidth={4} />
          <path d="M0-14C-9-21-13-26-13-32-13-41-3-42 0-35 3-42 13-41 13-32 13-26 9-21 0-14Z" fill="#fff3cf" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
        </g>
      )}
    </g>
  );
}

/** One half of the roof: a board with a scalloped edge under it. The other half is its mirror image. */
function Roof() {
  return (
    <g>
      <path d="M180 14 26 116 40 140 180 48Z" fill="#c9553d" {...line} strokeWidth={4.5} />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <circle key={i} cx={56 + i * 23} cy={129 - i * 15.2} r="9.5" fill="#c9553d" {...line} strokeWidth={4} />
      ))}
      <path d="M180 30 40 122" stroke="#e98a63" strokeWidth="9" strokeLinecap="round" />
      <path d="M22 112C4 112-6 124-6 136 10 140 26 136 34 124Z" fill="#5fc26a" {...line} strokeWidth={4} />
      <path d="M8 128 26 118" fill="none" {...line} strokeWidth={3} />
    </g>
  );
}

/** The clock itself, 360 by 320: a roof, a door for the bird, and a balcony to stand on. `door` replaces the closed door. */
export function Clock({ door, className, style }: { door?: ReactNode; className?: string; style?: CSSProperties }) {
  return (
    <svg viewBox="0 0 360 320" aria-hidden className={className} style={style}>
      <path d="M58 110V304H302V110L180 24Z" fill={WOOD.mid} {...line} strokeWidth={4.5} />
      <path d="M92 104V302M126 80V302M160 60V302M200 60V302M234 80V302M268 104V302" stroke={WOOD.dark} strokeWidth="3" opacity="0.55" />
      <path d="M62 122V302H76V112Z" fill="#fff" opacity="0.1" />
      <Roof />
      <g transform="translate(360 0) scale(-1 1)">
        <Roof />
      </g>
      <path d="M180 34C168 30 162 18 166 6 174 4 180 8 180 14 180 8 186 4 194 6 198 18 192 30 180 34Z" fill="#5fc26a" {...line} strokeWidth={4} />
      <g transform="translate(180 104)">{door ?? <Door />}</g>
      <path d="M2 300H358V318H2Z" fill={WOOD.pale} {...line} strokeWidth={4.5} />
      <path d="M10 306H350" stroke="#f0bd7a" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

/** Only the gable, 380 by 172, for the row of cards underneath: the bird calls them up. */
export function Gable({ open, className }: { open: boolean; className?: string }) {
  return (
    <svg viewBox="-10 -4 380 172" aria-hidden className={className}>
      <path d="M58 110V152H302V110L180 24Z" fill={WOOD.mid} {...line} strokeWidth={4.5} />
      <path d="M92 104V150M126 80V150M234 80V150M268 104V150" stroke={WOOD.dark} strokeWidth="3" opacity="0.55" />
      <Roof />
      <g transform="translate(360 0) scale(-1 1)">
        <Roof />
      </g>
      <path d="M180 34C168 30 162 18 166 6 174 4 180 8 180 14 180 8 186 4 194 6 198 18 192 30 180 34Z" fill="#5fc26a" {...line} strokeWidth={4} />
      <g transform="translate(180 140) scale(1.2)">
        <Door open={open}>
          {open && (
            <g className="ck-call">
              <g transform="translate(-22 -86) scale(0.66)">
                <Bird />
              </g>
            </g>
          )}
        </Door>
      </g>
      <path d="M34 148H326V164H34Z" fill={WOOD.pale} {...line} strokeWidth={4.5} />
      <path d="M42 154H318" stroke="#f0bd7a" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

/** A weight on its chain, a pine cone like on every clock from the Black Forest: 26 wide and 74 tall, hanging from (13, 0). */
export function Weight({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 26 74" aria-hidden className={className}>
      <path d="M13 0V30" stroke={INK} strokeWidth="6" />
      <path d="M13 0V30" stroke="#f0bd7a" strokeWidth="2.5" strokeDasharray="4 2.5" />
      <path d="M13 28C21 30 25 40 24 50 23 60 18 68 13 72 8 68 3 60 2 50 1 40 5 30 13 28Z" fill={WOOD.light} {...line} strokeWidth={3.5} />
      <path d="M4 42 13 50 22 42M3.500 53 13 61 22.500 53M8 32 13 38 18 32" fill="none" stroke={WOOD.dark} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
