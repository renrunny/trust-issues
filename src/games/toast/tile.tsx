import { INK } from "@/components/cast/ink";
import { Bust, Grip } from "./folk";
import { fitOf } from "./stage";

const line = { stroke: INK, strokeWidth: 8, strokeLinejoin: "round", strokeLinecap: "round" } as const;

/** Box art: the most pleased slice of toast in the world, one second too early. */
export default function Tile() {
  const fit = fitOf(2, 4, 176, 252);
  return (
    <svg viewBox="0 0 400 300" className="size-full" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <rect width="400" height="300" fill="#ff6f61" />
      {/* The wall behind the buffet, and the heat over the wires */}
      <path d="M0 84H400M0 168H400M66 0V84M200 0V84M334 0V84M0 84V168M133 84V168M267 84V168M400 84V168M66 168V252M334 168V252" stroke="#e6584f" strokeWidth="5" fill="none" />
      <path d="M4 246C12 150 42 66 158 62S304 150 312 246z" fill="#ffd27a" opacity="0.55" />
      <path d="M-20 214H420V300H-20z" fill="#d5f3e4" {...line} />
      <path d="M14 246C14 232 24 228 38 228H278C292 228 302 232 302 246z" fill="#ff5470" {...line} strokeWidth="6" />
      <path d="M330 246C330 232 340 228 354 228H420V246z" fill="#2f2533" {...line} strokeWidth="6" />
      <g transform="translate(158 246)">
        <Bust index={2} looks={["five"]} fit={fit} />
      </g>
      <path d="M-20 244H420V330H-20z" fill="#7fd3b2" {...line} />
      <path d="M-20 286H420V330H-20z" fill="#56ab8b" />
      <path d="M66 260H250M290 260h20" stroke="#e4fff4" strokeWidth="8" strokeLinecap="round" />
      {([-1, 1] as const).map((side) => (
        <g key={side} transform={`translate(${158 + side * 118} 248) scale(2)`}>
          <Grip side={side} />
        </g>
      ))}
      {/* Somebody's finger */}
      <g transform="translate(262 98) rotate(41) scale(0.94)">
        <path d="M-22 -176L-30 -290H122L112 -176z" fill="#6c4df0" {...line} />
        <path d="M27 -92C29 -68 64 -68 64 -94C67 -72 99 -74 98 -102C103 -84 130 -90 127 -118V-150C127 -170 118 -182 100 -182H-4C-22 -182 -34 -172 -42 -160C-62 -138 -62 -104 -42 -100C-34 -98 -29 -104 -27 -112V-22C-27 14 27 14 27 -22z" fill="#fff" {...line} />
        <path d="M64 -94V-124M98 -102V-130M27 -92V-112M-27 -112C-24 -122 -20 -128 -12 -132" fill="none" {...line} strokeWidth="6.5" />
        <path d="M-12 -20C-10 -8 10 -8 12 -20" fill="none" {...line} strokeWidth="5" />
      </g>
    </svg>
  );
}
