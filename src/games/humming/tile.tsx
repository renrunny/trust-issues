import { INK } from "@/components/cast/ink";
import { Figure } from "./figure";
import { THINGS } from "./things";

const quiet = { on: false, broken: false, gag: false, free: false };

/** Box art: one of them is still humming, and everybody has noticed. */
export default function Tile() {
  const { fridge } = THINGS;
  return (
    <svg viewBox="0 0 400 300" className="size-full" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <rect width="400" height="300" fill="#521c37" />
      {[8, 74, 138, 236, 300, 366].map((x) => (
        <path key={x} d={`M${x} 0C${x + 7} 80 ${x - 6} 160 ${x + 2} 236h26C${x + 20} 160 ${x + 34} 80 ${x + 26} 0z`} fill="#421529" />
      ))}
      <rect y="232" width="400" height="68" fill="#96602f" />
      <path d="M0 232H400" stroke={INK} strokeWidth="5" />
      {/* The others, who have let go */}
      <g transform="translate(52 306) scale(1.02)">
        <Figure index={8} seat={{ x: 0, y: 0, f: 1, legs: "stand" }} arms="hips" mood="sly" lively={false} />
      </g>
      <g transform="translate(350 306) scale(1.02)">
        <Figure index={14} seat={{ x: 0, y: 0, f: 1, legs: "stand" }} arms="hips" mood="sly" left lively={false} />
      </g>
      <rect width="400" height="300" fill="#12050e" opacity="0.62" />
      {/* The one who hasn't */}
      <path d="M176 0L92 288H308L224 0z" fill="#ffdc93" opacity="0.26" />
      <ellipse cx="200" cy="288" rx="108" ry="14" fill="#ffdc93" opacity="0.85" />
      <g transform="translate(200 287) scale(1.1)">
        {fridge.Back?.({ ...quiet, on: true })}
        <Figure index={21} seat={fridge.seat} arms={fridge.arms} mood="shock" lively={false} />
        <g fill="none" stroke="#fff1d6" strokeWidth="6" strokeLinecap="round">
          <path d="M-68 -66q-9 22 0 44M-84 -76q-14 32 0 64M68 -66q9 22 0 44M84 -76q14 32 0 64" />
        </g>
      </g>
    </svg>
  );
}
