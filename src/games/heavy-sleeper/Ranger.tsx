/** A park ranger. There are several, or possibly one who is very quick. Nothing has ever surprised them. */

import { INK } from "@/components/cast/ink";
import { WARM } from "./world";

const ink = { stroke: INK, strokeWidth: 5, strokeLinejoin: "round", strokeLinecap: "round" } as const;
export const UNIFORM = "#7d8a55";
const UNIFORM_DARK = "#5f6b40";
const HAT = "#b08a55";

/** Where the arms start, in the units of a figure: 200 wide, feet at 222. */
export const RANGER_SHOULDER = { l: { x: 66, y: 142 }, r: { x: 134, y: 142 } } as const;

export function Ranger({ lantern, size }: { lantern?: boolean; size: string }) {
  return (
    <svg viewBox="0 0 200 228" style={{ width: "1em", height: "1.14em", overflow: "visible", display: "block", fontSize: size }} aria-hidden>
      <path d="M84 184V212M116 184V212" stroke={INK} strokeWidth="20" strokeLinecap="round" />
      <path d="M84 184V212M116 184V212" stroke={UNIFORM_DARK} strokeWidth="11" strokeLinecap="round" />
      <path d="M66 222c-2-10 6-15 18-15 10 0 14 6 14 15zM102 222c0-9 4-15 14-15 12 0 20 5 18 15z" fill="#4a2f22" {...ink} strokeWidth="4" />
      <path d="M62 188V132c0-26 14-42 38-42s38 16 38 42v56q-38 14-76 0z" fill={UNIFORM} {...ink} />
      <path d="M62 166q38 12 76 0v13q-38 12-76 0z" fill="#4a2f22" />
      <path d="M94 168h13v12H94z" fill="#ffcc3d" />
      <path d="M122 138l9 4-2 11-7 5-7-5-2-11z" fill="#ffcc3d" {...ink} strokeWidth="3" />
      {/* Head: mostly moustache */}
      <path d="M68 96c0-26 12-40 32-40s32 14 32 40c0 20-12 30-32 30S68 116 68 96z" fill="#e8b98f" {...ink} />
      <path d="M100 98c-10-12-34-6-40 12 14-2 26 6 40-2 14 8 26 0 40 2-6-18-30-24-40-12z" fill="#5d3a26" {...ink} strokeWidth="4" />
      <ellipse cx="100" cy="95" rx="8" ry="7" fill="#d59f76" {...ink} strokeWidth="4" />
      {/* The hat is level at all times */}
      <path d="M68 66C66 38 78 28 88 30q12 5 24 0c10-2 22 8 20 36z" fill={HAT} {...ink} />
      <path d="M68 58h64v10H68z" fill="#5d3a26" />
      <path d="M40 74q0-10 14-10h92q14 0 14 10-60 14-120 0z" fill={HAT} {...ink} />
      {/* Held up, clear of the name tag next to it */}
      {lantern && (
        <g transform="translate(168 112)">
          <circle cy="26" r="52" fill={WARM} opacity="0.16" />
          <path d="M-34 34Q-8 34 0 -4" fill="none" stroke={INK} strokeWidth="16" strokeLinecap="round" />
          <path d="M-34 34Q-8 34 0 -4" fill="none" stroke={UNIFORM} strokeWidth="8" strokeLinecap="round" />
          <path d="M-9 8q9 -22 18 0" fill="none" {...ink} strokeWidth="4" />
          <path d="M-13 10H13L16 44H-16z" fill={WARM} {...ink} strokeWidth="4.5" />
          <path d="M-15 8H15M-18 46H18" {...ink} strokeWidth="8" />
        </g>
      )}
    </svg>
  );
}
