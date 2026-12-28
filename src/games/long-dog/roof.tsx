"use client";

/**
 * What hangs from above on every phone: something dark that the whole small
 * dog and one line of words stand on. In the bar it is the rack for the
 * glasses, in the street an awning, in the yard a branch, at home the curtain.
 * And his own front door.
 */

import { memo, type ReactNode } from "react";
import { INK } from "@/components/cast/ink";
import type { PlaceName } from "./world";

const ink = { stroke: INK, strokeWidth: 4, strokeLinejoin: "round", strokeLinecap: "round" } as const;

/** What the words stand on. */
export const ROOF: Readonly<Record<PlaceName, string>> = { bar: "#1f0d1c", street: "#141035", yard: "#0a1712", home: "#4a1530" };

const Glass = ({ x }: { x: number }) => (
  <g transform={`translate(${x} 0)`}>
    <path d="M-17 1H17L4 6V17C17 19 21 29 16 42H-16C-21 29 -17 19 -4 17V6Z" fill="#7d5663" fillOpacity="0.75" stroke="#1f0d1c" strokeWidth="3.5" strokeLinejoin="round" />
    <path d="M-10 25C-13 30 -12 35 -11 38" fill="none" stroke="#d9b3a8" strokeWidth="3" strokeLinecap="round" />
  </g>
);
const Leaf = ({ x, y, turn, k = 1, fill }: { x: number; y: number; turn: number; k?: number; fill: string }) => <path transform={`translate(${x} ${y}) rotate(${turn}) scale(${k})`} d="M0 -6C16 2 18 24 0 42C-18 24 -16 2 0 -6Z" fill={fill} />;

/** y = 0 is where the words end. */
const EDGES: Readonly<Record<PlaceName, ReactNode>> = {
  bar: (
    <>
      <path d="M0 -14H390V2H0Z" fill="#6b3226" />
      <path d="M0 -10H390" stroke="#b0683f" strokeWidth="3" />
      <path d="M0 -14H390M0 2H390" stroke="#1f0d1c" strokeWidth="4" />
    </>
  ),
  street: (
    <g transform="translate(0 16)">
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <path key={i} d={`M${i * 65} -30H${(i + 1) * 65}V2C${(i + 1) * 65} 26 ${i * 65} 26 ${i * 65} 2Z`} fill={i % 2 ? "#4a3f97" : "#231b5a"} {...ink} />
      ))}
      <path d="M0 -40H390V-26H0Z" fill="#141035" />
      <path d="M0 -25H390" stroke={INK} strokeWidth="4" />
      {[[33, 26], [163, 30], [292, 24]].map(([x, y]) => (
        <path key={x} d={`M${x} ${y}c4 6 5 10 0 11s-5 -5 0 -11`} fill="#cfeaff" stroke={INK} strokeWidth="2.5" />
      ))}
    </g>
  ),
  yard: (
    <>
      <path d="M0 -30H390V-4C330 12 300 -6 240 2S150 14 96 0S30 8 0 0Z" fill="#0a1712" />
      <Leaf x={24} y={-4} turn={16} fill="#12261d" />
      <Leaf x={52} y={-6} turn={-20} k={1.1} fill="#0a1712" />
      <Leaf x={82} y={-6} turn={8} k={0.9} fill="#12261d" />
      <Leaf x={122} y={0} turn={-12} fill="#0a1712" />
      <Leaf x={150} y={2} turn={22} k={0.9} fill="#12261d" />
      <Leaf x={206} y={-2} turn={-14} k={1.05} fill="#12261d" />
      <Leaf x={236} y={-4} turn={14} k={0.9} fill="#0a1712" />
      <Leaf x={280} y={-8} turn={-8} k={1.1} fill="#0a1712" />
      <Leaf x={312} y={-6} turn={20} fill="#12261d" />
      <Leaf x={350} y={-4} turn={-16} k={1.1} fill="#0a1712" />
      <Leaf x={378} y={-6} turn={10} k={0.9} fill="#12261d" />
    </>
  ),
  home: (
    <g transform="translate(0 20)">
      {[0, 1, 2, 3, 4].map((i) => (
        <g key={i}>
          <path d={`M${i * 78} -34H${(i + 1) * 78}V0C${(i + 1) * 78 - 8} 30 ${i * 78 + 8} 30 ${i * 78} 0Z`} fill="#a43350" {...ink} />
          <path d={`M${i * 78 + 20} -30C${i * 78 + 16} -10 ${i * 78 + 22} 4 ${i * 78 + 28} 12M${i * 78 + 56} -30C${i * 78 + 60} -10 ${i * 78 + 54} 4 ${i * 78 + 50} 12`} fill="none" stroke="#7a2340" strokeWidth="4" strokeLinecap="round" />
        </g>
      ))}
      <path d="M0 -44H390V-30H0Z" fill="#4a1530" />
      <path d="M0 -30H390" stroke={INK} strokeWidth="4" />
    </g>
  ),
};

/** How far down that hangs. On a small phone it is less, because there are heads: around which height, and by how much. */
const HANGS: Readonly<Record<PlaceName, number>> = { bar: 4, street: 36, yard: 36, home: 44 };
const LESS: Readonly<Record<PlaceName, readonly [number, number]>> = { bar: [0, 1], street: [-9, 0.5], yard: [0, 0.62], home: [-10, 0.7] };
/** The same in points below where the words end. */
export function hang(name: PlaceName, tight: boolean): number {
  const [y, k] = LESS[name];
  return tight ? y + (HANGS[name] - y) * k : HANGS[name];
}

/** Its lower edge, as wide as the phone. */
export const RoofEdge = memo(function RoofEdge({ name, tight }: { name: PlaceName; tight: boolean }) {
  const [y, k] = LESS[name];
  return (
    <svg className="long-dog-edge" viewBox="0 -60 390 120" preserveAspectRatio="none" aria-hidden>
      <g transform={tight ? `translate(0 ${y * (1 - k)}) scale(1 ${k})` : undefined}>{EDGES[name]}</g>
      {/* None where somebody's hat is */}
      {name === "bar" && !tight && [28, 74, 120, 166].map((x) => <Glass key={x} x={x} />)}
    </svg>
  );
});

/* ------------------------------------------------------------------ */
/* His own front door                                                  */
/* ------------------------------------------------------------------ */

/**
 * (0, 0) is the foot of the wall that he comes to, on his ground. Inside is on
 * the left. The door opens against the wall behind him.
 */
export const Door = memo(function Door({ leaf, glow }: { leaf: (el: SVGGElement | null) => void; glow: (el: SVGGElement | null) => void }) {
  return (
    <svg className="long-dog-prop" viewBox="0 0 10 10" aria-hidden>
      <g ref={glow} opacity="0">
        <path d="M-60 4L40 4L300 34L240 74L-60 60Z" fill="#ffe9a0" fillOpacity="0.55" />
        <path d="M-120 4V-296H22V4Z" fill="#ffd879" />
        <path d="M-120 4V-296H0V4Z" fill="#ffeab0" />
      </g>
      {/* The door itself, on its far hinge */}
      <g ref={leaf}>
        <path d="M22 0V-286H108V0Z" fill="#b8384a" {...ink} />
        <path d="M38 -268H92V-190H38Z" fill="#ffe08a" {...ink} strokeWidth="3" />
        <path d="M65 -268V-190M38 -229H92" {...ink} strokeWidth="3" />
        <path d="M38 -166H92V-96H38ZM38 -78H92V-22H38Z" fill="#9c2c40" {...ink} strokeWidth="3" />
        <circle cx="34" cy="-134" r="6" fill="#ffd25a" {...ink} strokeWidth="3" />
      </g>
      {/* The wall, cut through, with a roof over the step and the lamp under it */}
      <path d="M-120 -900H22V-296H-120Z" fill="#8a5a4a" {...ink} />
      <path d="M22 -880V-296" {...ink} strokeWidth="5" />
      <path d="M-20 -640H22M-60 -560H22M-20 -480H22M-60 -400H22" stroke="#6d4338" strokeWidth="4" />
      <path d="M22 -350L150 -322V-306H22Z" fill="#c9543f" {...ink} />
      <path d="M64 -306V-292" {...ink} strokeWidth="5" />
      <path d="M46 -292H82L88 -262H40Z" fill="#ffe08a" {...ink} />
      <path d="M-120 4H34V18H-120Z" fill="#a9703c" {...ink} />
    </svg>
  );
});

/** The same, from the far end of the yard: one yellow light. */
export const FarDoor = memo(function FarDoor() {
  return (
    <svg className="long-dog-prop" viewBox="0 0 10 10" aria-hidden>
      <path d="M-62 0V-84H62V0Z" fill="#26382c" {...ink} />
      <path d="M-78 -78L0 -132L78 -78Z" fill="#1a2a22" {...ink} />
      <path d="M-22 0V-56H22V0Z" fill="#ffd25a" {...ink} />
      <path d="M-14 0V-48H14V0Z" fill="#fff0b0" />
      <path d="M-34 -58h12l3 13h-18z" fill="#fff0b0" {...ink} strokeWidth="3" />
      <path d="M-26 2H26L54 22H-54Z" fill="#ffd25a" fillOpacity="0.4" />
    </svg>
  );
});

/** Side curtains and a sill: he is indoors, and we are not. */
export const WindowFrame = memo(function WindowFrame() {
  return (
    <svg className="long-dog-frame" viewBox="0 -900 390 900" preserveAspectRatio="xMidYMax slice" aria-hidden>
      <path d="M-6 -900H11V0H-6ZM379 -900H396V0H379Z" fill="#f3e3c4" {...ink} />
      <path d="M-20 -30H410V20H-20Z" fill="#f3e3c4" {...ink} />
      <path d="M-20 -21H410" stroke="#fffaf0" strokeWidth="5" />
      <path d="M10 -900H26C48 -640 42 -360 14 -230L10 -226ZM380 -900H364C342 -640 348 -360 376 -230L380 -226Z" fill="#a43350" {...ink} />
      <path d="M18 -880C28 -640 26 -400 18 -270M372 -880C362 -640 364 -400 372 -270" fill="none" stroke="#7a2340" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
});
