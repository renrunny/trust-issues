/** The box: everybody runs left. Kevin runs right. */

import { INK } from "@/components/cast/ink";
import { KevinArt, SheepArt } from "./animals";

const ink = { stroke: INK, strokeWidth: 7, strokeLinejoin: "round", strokeLinecap: "round" } as const;

export default function Tile() {
  return (
    <svg viewBox="0 0 400 300" className="size-full" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <rect width="400" height="300" fill="#7bd66f" />
      <path d="M-10 -10H410V62C300 84 120 44 -10 72z" fill="#2f7d4f" {...ink} />
      <g strokeLinecap="round">
        <path d="M-10 92H410M-10 116H410" stroke={INK} strokeWidth="19" />
        <path d="M-10 92H410M-10 116H410" stroke="#dba066" strokeWidth="9" />
        {[38, 146, 254, 362].map((x) => (
          <rect key={x} x={x - 11} y="68" width="22" height="66" rx="6" fill="#dba066" {...ink} />
        ))}
      </g>
      <path d="M-10 214H410V300H-10z" fill="#69c45f" />
      {[
        [152, 186],
        [48, 206],
        [390, 186],
      ].map(([x, y], i) => (
        <g key={x} transform={`translate(${x} ${y}) scale(1.35) rotate(4)`}>
          <SheepArt pose={i % 2 ? 2 : 1} />
        </g>
      ))}
      <g transform="translate(256 285) scale(1.88) rotate(7)">
        <KevinArt mood="joy" pose={1} />
      </g>
    </svg>
  );
}
