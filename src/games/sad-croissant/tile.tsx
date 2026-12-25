import { INK } from "@/components/cast/ink";
import { Blob } from "./Blob";

const ink = { stroke: INK, strokeWidth: 7, strokeLinejoin: "round", strokeLinecap: "round" } as const;

/** Box art: the pride of a small museum, hung not quite straight. It has seen better days. */
export default function Tile() {
  return (
    <svg viewBox="0 0 400 300" className="size-full" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <rect width="400" height="300" fill="#4f7f86" />
      <path d="M160 -20H240L372 300H28z" fill="#ffe9a8" opacity="0.22" />
      <rect y="272" width="400" height="28" fill="#2f5058" />
      <g transform="rotate(-5 200 20)">
        <path d="M120 44L200 -10L280 44" fill="none" stroke="#1d2f36" strokeWidth="6" />
        <rect x="73" y="34" width="254" height="226" rx="10" fill="#a9693a" {...ink} />
        <path d="M83 247V44H312" fill="none" stroke="#cf9459" strokeWidth="6" strokeLinecap="round" />
        <rect x="93" y="54" width="214" height="186" rx="3" fill="#fff3dc" {...ink} />
        <svg x="113" y="60" width="174" height="174">
          <Blob id="266" />
        </svg>
        {/* Its brow and its one tear, in the creature's own units: the eye is at (1, -30). */}
        <svg x="113" y="60" width="174" height="174" viewBox="-27.6 -48.1 96 96" stroke={INK} strokeLinecap="round" strokeLinejoin="round">
          <path d="M-6 -35Q-1 -38 4 -43" fill="none" strokeWidth="3.4" />
          <path d="M0 -24c4.5 5.5 5.5 11 0 12s-4.5 -6.5 0 -12z" fill="#7fd0ee" strokeWidth="2.6" />
        </svg>
      </g>
    </svg>
  );
}
