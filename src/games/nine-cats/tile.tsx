/** The box: nine cats on a fence at two in the morning, a window with the light on, and a shoe on its way. */

import { INK } from "@/components/cast/ink";

const LIGHT = "#ffd25a";
const PAPER = "#fff1d6";
const line = { stroke: INK, strokeWidth: 6, strokeLinejoin: "round", strokeLinecap: "round" } as const;

/** How wide and how high each of them sits, and how far its head leans. The sixth one is a raccoon. */
const CATS = [
  { x: 24, w: 1, h: 1.05, tilt: 0 },
  { x: 68, w: 1.2, h: 0.86, tilt: 4 },
  { x: 113, w: 0.92, h: 1.16, tilt: -3 },
  { x: 156, w: 1.1, h: 0.94, tilt: 0 },
  { x: 200, w: 0.95, h: 1.08, tilt: 0 },
  { x: 244, w: 1.22, h: 0.88, tilt: 0, mask: true },
  { x: 289, w: 0.94, h: 1.12, tilt: 3 },
  { x: 332, w: 1.16, h: 0.9, tilt: -4 },
  { x: 377, w: 1, h: 1.04, tilt: 0 },
];
const FUR = "#170f33";
const EDGE = "#7a68c4";

function Cat({ x, w, h, tilt, mask }: { x: number; w: number; h: number; tilt: number; mask?: boolean }) {
  // They all look at the shoe.
  const look = Math.max(-3.4, Math.min(3.4, (214 - x) / 34));
  return (
    <g transform={`translate(${x} 236)`}>
      <path d={`M${10 * w} -8C${24 * w} -2 ${15 * w} 16 ${20 * w} 32`} fill="none" stroke={FUR} strokeWidth="8" strokeLinecap="round" />
      <path d="M-12 -40C-21 -28 -22 -12 -20 0Q0 6 20 0C22 -12 21 -28 12 -40z" fill={FUR} stroke={EDGE} strokeWidth="2.5" transform={`scale(${w} ${h})`} />
      <g transform={`translate(0 ${-42 * h}) rotate(${tilt})`}>
        <path d={mask ? "M-20 -14C-25 -28 -18 -35 -10 -31Q0 -34 10 -31C18 -35 25 -28 20 -14C20 0 10 7 0 7S-20 0 -20 -14z" : "M-20 -13L-19 -40L-8 -30Q0 -32 8 -30L19 -40L20 -13C20 0 10 7 0 7S-20 0 -20 -13z"} fill={FUR} stroke={EDGE} strokeWidth="2.5" strokeLinejoin="round" />
        {mask && <path d="M-17 -20Q0 -33 17 -20Q8 -25 0 -17Q-8 -25 -17 -20zM-11 -3Q0 -9 11 -3Q6 4 0 4T-11 -3z" fill="#a79ad0" />}
        <circle cx="-8.500" cy="-13" r="7.200" fill={LIGHT} />
        <circle cx="8.500" cy="-13" r="7.200" fill={LIGHT} />
        <ellipse cx={-8.5 + look} cy="-15.500" rx="2.700" ry="4.800" fill={INK} />
        <ellipse cx={8.5 + look} cy="-15.500" rx="2.700" ry="4.800" fill={INK} />
      </g>
    </g>
  );
}

export default function Tile() {
  return (
    <svg viewBox="0 0 400 300" className="size-full" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <path d="M-10 -10H410V310H-10z" fill="#74405c" />
      <g fill="#653451">
        <path d="M14 26h34v14H14zM54 24h30v14H54zM34 44h36v14H34zM330 58h36v14h-36zM350 78h40v14h-40zM22 120h32v14H22zM332 146h30v14h-30zM368 144h30v14h-30z" />
      </g>
      {/* The light on the wall, and the window it comes from */}
      <path d="M78 -10L30 240H382L332 -10z" fill={LIGHT} opacity="0.2" />
      <path d="M100 -8H306V146H100z" fill={LIGHT} {...line} />
      <path d="M100 98Q203 74 306 98V146H100z" fill="#ffbf45" />
      <path d="M100 -8H306V26H100z" fill="#e5a54c" {...line} />
      <path d="M100 4H306M100 15H306" stroke="#b9782f" strokeWidth="3.500" />
      <path d="M90 -10h13V148H90zM303 -10h13V148h-13z" fill="#9c86bb" {...line} />
      <path d="M80 146H326V168H80z" fill="#cdb9de" {...line} />

      {/* The shoe */}
      <path d="M300 54q22 -12 40 -8M306 78q24 -8 44 2M296 32q14 -14 32 -18" fill="none" stroke={PAPER} strokeWidth="7" strokeLinecap="round" />
      <g transform="translate(206 84) rotate(-24) scale(-1.5 1.5)">
        <path d="M-50 21V32q0 4 5 4H44q9 0 9 -9q0 -5 -5 -7z" fill="#6d4aa8" {...line} strokeWidth="4.200" />
        <path d="M-49 22C-52 4 -50 -16 -44 -30q12 -7 27 -3C-14 -23 -8 -14 4 -9C18 -4 44 -1 50 21z" fill="#c79bff" {...line} strokeWidth="4.200" />
        <path d="M-19 -33C-10 -45 4 -40 2 -30C1 -24 3 -14 6 -9C-6 -13 -15 -22 -19 -33z" fill="#e7d2ff" {...line} strokeWidth="3.600" />
        <path d="M-13 -22L4 -26M-8 -14L9 -18M-1 -8L15 -13" stroke={PAPER} strokeWidth="5" strokeLinecap="round" />
      </g>

      {/* The fence, and who has come */}
      <path d="M-10 236H410V310H-10z" fill="#7b4527" />
      {Array.from({ length: 10 }, (_, i) => (
        <path key={i} d={`M${-6 + i * 42} 310V${236 + ((i * 5) % 7) - 3}l42 ${(i % 3) * 2 - 2}V310z`} fill={["#a9693f", "#9d5f39", "#b27247"][i % 3]} {...line} strokeWidth="5" />
      ))}
      {CATS.map((cat) => (
        <Cat key={cat.x} {...cat} />
      ))}
    </svg>
  );
}
