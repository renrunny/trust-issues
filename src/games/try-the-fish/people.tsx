"use client";

/** The players at work: whoever serves wears a bow tie and carries a tray, whoever eats has a napkin and is ready. */

import { useMemo, type ReactNode } from "react";
import { Character, Glove, Hose, type Costume, type Mood } from "@/components/cast/Character";
import { INK, type Member } from "@/components/cast/ink";
import { at, u } from "./scene";
import type { Stand } from "./stage";
import { CLOTH, WARM } from "./world";

const ink = { stroke: INK, strokeWidth: 4.5, strokeLinejoin: "round", strokeLinecap: "round" } as const;

/** Below the mouth, whoever they are. Some of them are all face. */
const neck = (m: Member) => ({ x: m.face.x, y: Math.min(m.face.y + 49 * m.face.s, 188), s: Math.min(1.05, m.face.s) });

function BowTie({ m }: { m: Member }) {
  const { x, y, s } = neck(m);
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M-3 0C-14 -14 -28 -14 -30 -8C-27 -2 -27 4 -30 10C-28 16 -14 14 -3 2zM3 0C14 -14 28 -14 30 -8C27 -2 27 4 30 10C28 16 14 14 3 2z" fill={WARM.red} {...ink} />
      <path d="M-7 -6H7L6 8H-6z" fill={WARM.red} {...ink} strokeWidth={4} />
    </g>
  );
}

function Napkin({ m }: { m: Member }) {
  const { x, y, s } = neck(m);
  return (
    <g transform={`translate(${x} ${y - 4}) scale(${s})`}>
      <path d="M-32 -8C-14 2 14 2 32 -8C34 14 22 38 0 52C-22 38 -34 14 -32 -8z" fill="#fffaf0" {...ink} />
      <path d="M-26 6C-12 14 12 14 26 6M-10 22Q-4 34 0 42" fill="none" stroke={CLOTH.shade} strokeWidth="3.5" strokeLinecap="round" />
    </g>
  );
}

/** Tray under one arm, towel over the other. Has seen everything. */
const serving = (m: Member): Costume => {
  const { y, l, r } = m.arms;
  return {
    arms: {
      back: (
        <>
          <ellipse cx={l - 14} cy={y + 14} rx="31" ry="42" transform={`rotate(12 ${l - 14} ${y + 14})`} fill="#b9ccd2" {...ink} />
          <path d={`M${l - 32} ${y + 2}q2 -14 12 -20`} fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
        </>
      ),
      front: (
        <>
          <Hose colour={m.limb} d={`M${l + 4} ${y}Q${l - 26} ${y + 14} ${l - 14} ${y + 40}`} />
          <Glove x={l - 13} y={y + 42} turn={150} flip />
          <Hose colour={m.limb} d={`M${r - 4} ${y}Q${r + 26} ${y + 20} ${r - 14} ${y + 34}`} />
          <path d={`M${r - 14} ${y + 24}C${r - 2} ${y + 18} ${r + 10} ${y + 14} ${r + 17} ${y + 15}L${r + 22} ${y + 56}C${r + 10} ${y + 62} ${r - 2} ${y + 60} ${r - 10} ${y + 66}z`} fill="#fffaf0" {...ink} />
          <path d={`M${r + 2} ${y + 28}l3 26`} fill="none" stroke={CLOTH.shade} strokeWidth="3.5" strokeLinecap="round" />
          <Glove x={r - 20} y={y + 34} turn={-84} />
        </>
      ),
    },
    mask: <BowTie m={m} />,
  };
};

/** Fork and knife, points up, on the table. */
const waiting = (m: Member): Costume => {
  const { y, l, r } = m.arms;
  const low = 166;
  const [a, b] = [Math.min(l - 6, 58), Math.max(r + 6, 142)];
  return {
    arms: {
      back: null,
      front: (
        <>
          <Hose colour={m.limb} d={`M${l + 4} ${y}Q${a - 18} ${(y + low) / 2 + 6} ${a} ${low}`} />
          <Hose colour={m.limb} d={`M${r - 4} ${y}Q${b + 18} ${(y + low) / 2 + 6} ${b} ${low}`} />
          <path d={`M${a - 4} ${low + 8}V${low - 38}M${a - 13} ${low - 58}V${low - 46}Q${a - 13} ${low - 37} ${a - 4} ${low - 37}T${a + 5} ${low - 46}V${low - 58}M${a - 4} ${low - 58}V${low - 40}`} fill="none" stroke={INK} strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
          <path d={`M${a - 4} ${low + 8}V${low - 38}M${a - 13} ${low - 58}V${low - 46}Q${a - 13} ${low - 37} ${a - 4} ${low - 37}T${a + 5} ${low - 46}V${low - 58}M${a - 4} ${low - 58}V${low - 40}`} fill="none" stroke="#dbe7ea" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
          <path d={`M${b} ${low + 8}V${low - 20}C${b - 1} ${low - 44} ${b + 4} ${low - 60} ${b + 12} ${low - 64}C${b + 16} ${low - 48} ${b + 14} ${low - 32} ${b + 8} ${low - 20}V${low + 8}z`} fill="#dbe7ea" {...ink} strokeWidth={3.6} />
          <Glove x={a - 2} y={low} turn={-8} flip />
          <Glove x={b + 2} y={low} turn={8} />
        </>
      ),
    },
    mask: <Napkin m={m} />,
  };
};

const armless = (m: Member): Costume => ({ arms: { back: null, front: null }, mask: <BowTie m={m} /> });

const shown = { waiter: (m: Member): Costume => ({ mask: <BowTie m={m} /> }), guest: (m: Member): Costume => ({ mask: <Napkin m={m} /> }) };

/** Behind the table or behind a tray, with 1em for 200 units. In a quiet mood they hold what belongs to the job, in all others their hands say it. */
export function Player({ index, job, mood = "deadpan", bare, flip, still }: { index: number; job: "waiter" | "guest"; mood?: Mood; /** The scene draws the arms. */ bare?: boolean; flip?: boolean; still?: boolean }) {
  const quiet = mood === "deadpan" || mood === "idle";
  const costume = useMemo(() => (bare ? armless : quiet ? (job === "waiter" ? serving : waiting) : shown[job]), [bare, quiet, job]);
  return <Character index={index} mood={mood} flip={flip} still={still} costume={costume} />;
}

/** Puts one of them into the scene: `stand` is the middle of their feet. */
export function Figure({ stand, children, testid }: { stand: Stand; children: ReactNode; testid?: string }) {
  return (
    <div className="try-the-fish-figure" data-testid={testid} style={{ transform: at(stand.x, stand.y), fontSize: u(200 * stand.k) }}>
      <div>{children}</div>
    </div>
  );
}
