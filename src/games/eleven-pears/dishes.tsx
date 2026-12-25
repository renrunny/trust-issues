/**
 * The menu in pictures: one flat drawing per dish, in a box of 200 x 160 with
 * the plate under y = 152. Whoever has a face sits there alive, and has opinions.
 */

import type { ReactNode } from "react";
import { INK } from "@/components/cast/ink";
import type { DishId } from "./content";
import { Beast, Bear, Bird, Both, Eyes, line, o, Pear, Person, thin, Tube } from "./figures";
import { Flag } from "./plates";
import type { FoodView } from "./rules";

const PLUM = (
  <>
    <circle cx="68" cy="110" r="42" fill="#5a2a7a" {...o} />
    <path d="M44 100c2-12 10-20 20-22" {...line} stroke="#c79be8" strokeWidth={7} />
  </>
);

const BUN = "#e8a24a";
const WOOD = "#b87440";
const STEEL = "#cfd6e4";
const BRASS = "#f0b840";
const DENIM = "#4470b8";

function Sneaker({ x, flip }: { x: number; flip?: boolean }) {
  return (
    <g transform={`translate(${x} 0)${flip ? " scale(-1 1)" : ""}`}>
      <path d="M-14 124h26c2 10 18 10 24 18 2 4 1 10-3 10h-44c-5 0-6-4-6-10z" fill="#f4553f" {...o} />
      <path d="M-16 146h52" {...line} stroke="#fff" strokeWidth={6} />
      <path d="M-16 152h49" {...line} />
      <path d="M12 130l8-4M20 135l7-4" {...thin} stroke="#fff" />
    </g>
  );
}

function Bean({ x, y, r = 0 }: { x: number; y: number; r?: number }) {
  return <path d="M-11 1c0-9 8-12 13-9s4 0 9 3 3 13-8 13S-11 8-11 1z" transform={`translate(${x} ${y}) rotate(${r})`} fill="#ec7a35" {...o} strokeWidth={3.5} />;
}

function Meatball({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r="33" fill="#8a4a2a" {...o} />
      <path d="M-29 -16C-22 -30 -10 -34 2 -33S26 -26 30 -14c-6 6-10-2-15 1s-5 12-11 9-6-12-13-9-12 4-20-3z" fill="#e8452f" {...o} strokeWidth={4} />
      <path d="M-14 12l6 3M8 16l7-3M-2 26h6" {...line} stroke="#5e2f18" strokeWidth={5} />
    </g>
  );
}

function Macaroon({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d="M-40 32c-6-6-2-12 0-14-4-8 2-14 6-16-2-8 4-14 10-14 0-8 8-12 13-10 3-8 12-10 16-4 8-4 15 2 14 9 8 0 12 7 10 13 7 2 10 9 6 16 6 3 7 14 0 20z" fill="#fff6e2" {...o} />
      <path d="M-22 -12c0-8 6-12 11-10 3-8 12-10 16-4 8-4 15 2 14 9-6 6-10-2-15 2s-8 6-12 1-8 6-14 2z" fill="#d98c36" />
      <path d="M-24 14l9 5M-6 4l8-4M10 16l9 4M-8 22l9 1M22 4l5 6" {...thin} stroke="#d3b183" strokeWidth={4} />
    </g>
  );
}

function Towel({ x, y, fill }: { x: number; y: number; fill: string }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r="30" fill={fill} {...o} />
      <path d="M22 4a18 18 0 1 1-14-22M12 4a9 9 0 1 1-9-10" {...line} strokeWidth={4} />
    </g>
  );
}

/** Drawn in the order of the menu. */
const DRAWN: Record<DishId, ReactNode> = {
  bears: <Bear />,
  pears: <Pear />,
  chairs: (
    <>
      <path d="M62 20v74M138 20v74" {...line} strokeWidth={16} />
      <path d="M62 20v74M138 20v74" {...line} stroke={WOOD} strokeWidth={7} />
      <path d="M58 12h84q8 0 6 12l-2 8H54l-2-8q-2-12 6-12z" fill={WOOD} {...o} />
      <path d="M60 50h80v14H60z" fill={WOOD} {...o} />
      <path d="M52 102L44 150M148 102l8 48M72 102v34M128 102v34" {...line} strokeWidth={16} />
      <path d="M52 102L44 150M148 102l8 48M72 102v34M128 102v34" {...line} stroke={WOOD} strokeWidth={7} />
      <path d="M52 84h96l12 24q0 6-8 6H48q-8 0-8-6z" fill="#d79352" {...o} />
    </>
  ),
  bees: (
    <>
      <path d="M96 56C66 40 62 6 88 4s30 26 22 50zM118 56c-4-26 14-50 36-40s14 34-14 48z" fill="#e4f3fb" {...o} />
      <path d="M160 96l26-6-22 24z" fill={INK} {...o} />
      <path d="M22 100c0-32 32-52 74-52s70 22 70 50-28 50-70 50-74-16-74-48z" fill="#ffc93c" {...o} />
      <path d="M92 48c-8 30-8 68 0 100h22c-9-32-9-68 0-99zM134 56c-6 24-6 60 0 84 8-4 14-8 19-13-5-18-5-38-1-58-5-6-11-10-18-13z" fill={INK} />
      <Eyes x={56} y={86} gap={28} r={10} look={-2} lid="#ffc93c" />
      <path d="M44 116q10-6 20 0" {...line} strokeWidth={4} />
      <path d="M44 54C38 40 30 34 20 34M62 49c0-14-4-22-12-28" {...line} strokeWidth={4} />
    </>
  ),
  peas: (
    <>
      <path d="M10 92C24 34 90 14 158 46c16 8 28 18 34 30-22 58-104 92-182 16z" fill="#3f8f3a" {...o} />
      <path d="M22 92c34-34 104-44 158-14-34 46-108 58-158 14z" fill="#2b6b2f" />
      {[58, 102, 145].map((x, i) => (
        <g key={x} transform={`translate(${x} ${[92, 87, 82][i]})`}>
          <circle r={[21, 25, 21][i]} fill="#a5d84c" {...o} />
          <path d="M-11 -4q3-8 9-10" {...line} stroke="#fff" strokeOpacity={0.7} strokeWidth={5} />
        </g>
      ))}
      <path d="M10 92c34 58 116 66 164 8 8-10 14-18 18-24-46 42-126 52-182 16z" fill="#58ad45" {...o} />
      <path d="M190 76c4-10 4-18 2-26" {...line} strokeWidth={8} />
    </>
  ),
  knees: (
    <>
      <path d="M118 50L150 128" {...line} strokeWidth={46} />
      <path d="M28 116L106 44" {...line} strokeWidth={52} />
      <path d="M118 50L150 128" {...line} stroke="#f3c08f" strokeWidth={36} />
      <path d="M34 110L108 42" {...line} stroke="#f3c08f" strokeWidth={42} />
      <path d="M4 94l48-44 42 44-44 58H26Q-2 140 4 94z" fill={DENIM} {...o} />
      <path d="M46 56l42 44" {...line} strokeWidth={4} stroke="#23407a" />
      <path d="M124 100l42-14 6 22-42 12z" fill="#fff" {...o} />
      <path d="M130 118l42-12c2 14 20 16 24 28 2 8-2 18-10 18h-54c-6 0-6-20-2-34z" fill="#ee4b3b" {...o} />
      <path d="M130 144h64" {...line} strokeWidth={4} />
      <g transform="rotate(20 110 34)">
        <rect x="80" y="20" width="58" height="26" rx="13" fill="#ff8fa0" {...o} strokeWidth={4} />
        <rect x="98" y="24" width="22" height="18" fill="#ffd6db" />
      </g>
    </>
  ),
  keys: (
    <g transform="rotate(-24 100 84)">
      <path d="M88 74h102v20h-10v20h-18V94h-12v14h-16V94H88z" fill={BRASS} {...o} />
      <path d="M50 40c30 0 46 20 46 44s-16 44-46 44S4 108 4 84s16-44 46-44zm0 24c-14 0-22 8-22 20s8 20 22 20 22-8 22-20-8-20-22-20z" fillRule="evenodd" fill={BRASS} {...o} />
      <path d="M20 66q10-14 26-15" {...line} stroke="#fff" strokeOpacity={0.7} strokeWidth={6} />
    </g>
  ),
  goats: (
    <Beast fur="#f7f1e2" light="#f0c9b8" ears="side" bare>
      <Both>
        <path d="M84 24C78 4 64-4 50 0c6 6 10 18 12 32z" fill="#b59a78" {...o} />
      </Both>
      <path d="M78 74c0-12 44-12 44 0 2 18-8 28-22 28s-24-10-22-28z" fill="#f0c9b8" {...o} />
      <path d="M90 76v4M110 76v4" {...line} strokeWidth={5} />
      <path d="M90 100l10 26 10-26z" fill="#fff" {...o} />
      <path d="M110 90c18-4 36 0 52 10l-8 34c-12-10-28-12-42-8z" fill="#fff" {...o} />
      <path d="M124 90l-3 32M140 94l-5 32M113 102l46 10M112 114l43 9" {...thin} stroke="#ff5470" />
      <path d="M110 90c18-4 36 0 52 10l-8 34c-12-10-28-12-42-8z" {...line} />
    </Beast>
  ),
  coats: (
    <>
      <path d="M100 22c-10-10 0-22 9-16 8 6-2 12-9 18z" {...line} strokeWidth={6} />
      <path d="M100 22c22 2 44 14 54 30l22 74-26 8-12-36 2 52H60l2-52-12 36-26-8 22-74c10-16 32-28 54-30z" fill="#ffcf33" {...o} />
      <path d="M100 22c-14 2-24 8-28 18l28 16 28-16c-4-10-14-16-28-18z" fill="#f0ad1c" {...o} />
      <path d="M100 56v92" {...line} strokeWidth={4} />
      <path d="M68 112h20M112 112h20" {...line} strokeWidth={4} />
      <g fill={INK}>
        <circle cx="108" cy="76" r="4.5" />
        <circle cx="108" cy="98" r="4.5" />
        <circle cx="108" cy="126" r="4.5" />
      </g>
    </>
  ),
  ghosts: (
    <>
      <path d="M44 146V72c0-36 24-62 56-62s56 26 56 62v74c-10 10-18-6-28 0s-18 10-28 2-18 6-28 0-18 8-28 0z" fill="#fdfbff" {...o} />
      <path d="M134 32c14 14 18 34 14 62-2 20-2 36-4 48 4 4 8 6 12 4V72c0-16-8-32-22-40z" fill="#c9bdf0" />
      <path d="M44 146V72c0-36 24-62 56-62s56 26 56 62v74" {...line} />
      <ellipse cx="82" cy="64" rx="10" ry="14" fill={INK} />
      <ellipse cx="118" cy="64" rx="10" ry="14" fill={INK} />
      <path d="M66 40l18 8M134 40l-18 8" {...line} strokeWidth={4} />
    </>
  ),
  boats: (
    <>
      <path d="M96 8v102" {...line} strokeWidth={9} />
      <path d="M106 14c36 20 52 50 56 84h-56z" fill="#fff" {...o} />
      <path d="M86 30C70 54 56 76 40 98h46z" fill="#ffe3b0" {...o} />
      <path d="M12 112h176c-4 24-18 40-38 40H52c-22 0-36-16-40-40z" fill="#ee4b3b" {...o} />
      <path d="M18 126h164" {...line} stroke="#fff" strokeWidth={7} />
    </>
  ),
  bats: (
    <>
      <path d="M90 58C72 30 40 20 4 30c12 16 12 36 6 58 14-8 28-4 36 10 12-10 26-8 36 6zM110 58c18-28 50-38 86-28-12 16-12 36-6 58-14-8-28-4-36 10-12-10-26-8-36 6z" fill="#6a45a8" {...o} />
      <path d="M46 98C44 72 34 50 4 30M154 98c2-26 12-48 42-68" {...thin} />
      <path d="M72 52L66 14l24 20h20l24-20-6 38c6 10 8 24 8 40 0 34-14 52-36 52S64 126 64 92c0-16 2-30 8-40z" fill="#8a62cc" {...o} />
      <Eyes y={66} gap={32} r={10.5} lid="#8a62cc" />
      <path d="M86 90h28M91 91l4 10 4-10M101 91l4 10 4-10" fill="#fff" {...o} strokeWidth={3.5} />
      <path d="M86 146v7M114 146v7" {...line} />
    </>
  ),
  mats: (
    <g transform="rotate(-5 100 90)">
      <path d="M12 46h176v96H12z" fill="#b87a45" {...o} />
      <path d="M12 58h-8M12 78h-8M12 98h-8M12 118h-8M12 134h-8M188 58h8M188 78h8M188 98h8M188 118h8M188 134h8" {...line} strokeWidth={4} />
      <path d="M26 60h148v68H26z" {...line} strokeWidth={4} stroke="#7a4a24" />
      <text x="100" y="106" textAnchor="middle" fontSize="33" fontWeight="800" fontFamily="var(--ff-display), system-ui, sans-serif" textLength="132" lengthAdjust="spacingAndGlyphs" fill={INK}>
        WELCOME
      </text>
    </g>
  ),
  cats: (
    <>
      <path d="M22 152C10 112 44 82 100 82s90 30 78 70z" fill="#99a1b5" {...o} />
      <path d="M150 100l12-8M158 112l14-5M162 126l14-3" {...line} strokeWidth={5} stroke="#66708a" />
      <Both>
        <path d="M57 46L50 4l42 20z" fill="#99a1b5" {...o} />
        <path d="M62 31l-2-14 16 9z" fill="#f3b3c0" />
      </Both>
      <ellipse cx="100" cy="62" rx="50" ry="42" fill="#99a1b5" {...o} />
      <path d="M100 22v13M86 24l3 11M114 24l-3 11" {...line} strokeWidth={5} stroke="#66708a" />
      <Eyes y={58} gap={44} r={12} look={0} down={3} lid="#99a1b5" />
      <path d="M94 76h12l-6 7z" fill="#f3839a" {...o} strokeWidth={3.5} />
      <path d="M100 84q-7 9-14 3M100 84q7 9 14 3" {...thin} />
      <path d="M58 78l-22-4M58 86l-20 4M142 78l22-4M142 86l20 4" {...thin} />
      <path d="M70 134c8-8 20-8 26 0M104 134c8-8 20-8 26 0" {...line} strokeWidth={4} />
    </>
  ),
  hats: (
    <>
      <path d="M52 132L44 24q0-12 56-12t56 12l-8 108z" fill="#2f2747" {...o} />
      <ellipse cx="100" cy="24" rx="56" ry="13" fill="#473c68" {...o} />
      <path d="M50 96q50 14 100 0l-3 30H53z" fill="#ee4b3b" {...o} />
      <path d="M10 128c18-10 34-4 42-2 30 8 66 8 96 0 8-2 24-8 42 2 2 16-34 25-90 25S8 144 10 128z" fill="#2f2747" {...o} />
      <path d="M60 46l4 40" {...line} stroke="#fff" strokeOpacity={0.4} strokeWidth={7} />
    </>
  ),
  darts: (
    <g transform="rotate(38 100 90)">
      <path d="M98 126l2 40 2-40z" fill={STEEL} {...o} />
      <path d="M89 74h22l-3 54H92z" fill={BRASS} {...o} />
      <path d="M90 90h20M91 102h18M92 114h16" {...thin} />
      <path d="M96 34h8v42h-8z" fill={INK} {...o} />
      <path d="M100-22L66-2v44l34 14 34-14V-2z" fill="#ee4b3b" {...o} />
      <path d="M100-22v78" {...line} strokeWidth={4} />
      <path d="M116-10l14 9v16l-14-8z" fill="#fff" />
    </g>
  ),
  tarts: (
    <>
      <path d="M14 92l12 48q4 12 18 12h112q14 0 18-12l12-48z" fill={BUN} {...o} />
      <path d="M40 104l7 46M62 108l5 42M86 110l2 40M114 110l-2 40M138 108l-5 42M160 104l-7 46" {...thin} />
      <path d="M6 88c-2-10 10-8 14-16s14-4 20-10 16 0 24-5 16 3 24-1 14 4 24 0 18 5 24 1 18-1 24 5 16 2 20 10 16 6 14 16-14 6-20 12-16 2-24 7-16-2-24 2-16-3-26 0-18-4-26 0-16-6-24-2-18-1-24-7S8 98 6 88z" fill="#ffd08a" {...o} />
      <ellipse cx="100" cy="83" rx="66" ry="17" fill="#d8203f" {...o} />
      <path d="M58 78q16-8 34-8" {...line} stroke="#ffb3c0" strokeWidth={6} />
    </>
  ),
  flies: (
    <>
      <path d="M82 84C70 34 34 10 14 24s4 58 60 72zM118 84c12-50 48-74 68-60s-4 58-60 72z" fill="#dff1fb" {...o} />
      <path d="M74 84C58 62 44 48 28 38M126 84c16-22 30-36 46-46" {...thin} />
      <path d="M58 112c0-26 18-40 42-40s42 14 42 40c0 28-18 40-42 40s-42-12-42-40z" fill="#4c5570" {...o} />
      <path d="M64 130q36 14 72 0" {...line} strokeWidth={4} />
      <circle cx="78" cy="58" r="25" fill="#ee4b3b" {...o} />
      <circle cx="122" cy="58" r="25" fill="#ee4b3b" {...o} />
      <path d="M61 54q3-12 14-14M105 54q3-12 14-14" {...line} stroke="#fff" strokeOpacity={0.75} strokeWidth={6} />
      <path d="M56 38l28 10M144 38l-28 10" {...line} />
      <path d="M92 90q8-6 16 0" {...line} strokeWidth={4} />
      <Tube d="M62 104Q74 126 98 112" fill="#7a86a8" w={6} />
      <Tube d="M138 104Q126 126 102 106" fill="#7a86a8" w={6} />
    </>
  ),
  fries: (
    <>
      <g fill="#ffd455" {...o}>
        <path d="M54 88L44 26l15-3 10 64zM76 86L72 6h16l3 80zM98 86l2-70h16l-3 72zM118 88l10-74 15 3-10 72zM136 90l20-56 14 5-20 56z" />
        <path d="M64 92l-2-48 14 0 2 50zM108 90l6-44 14 3-6 44z" />
      </g>
      <path d="M44 76q56 34 112 0l-13 70q-2 6-8 6H65q-6 0-8-6z" fill="#ee4b3b" {...o} />
      <path d="M62 104q38 18 76 0l-3 16q-35 16-70 0z" fill="#fff" />
    </>
  ),
  pies: (
    <>
      <path d="M22 100h156l-14 42q-4 10-14 10H50q-10 0-14-10z" fill={STEEL} {...o} />
      <path d="M12 102C8 60 48 36 100 36s92 24 88 66q-4 8-14 8H26q-10 0-14-8z" fill="#c23a52" {...o} />
      <path d="M50 46c24 14 40 34 44 62M100 36c26 16 40 40 44 70M150 46c-24 14-40 34-44 62M100 36C74 52 60 76 56 106" {...line} strokeWidth={17} />
      <path d="M50 46c24 14 40 34 44 62M100 36c26 16 40 40 44 70M150 46c-24 14-40 34-44 62M100 36C74 52 60 76 56 106" {...line} stroke="#ffcf7d" strokeWidth={9} />
      <path d="M12 102C8 60 48 36 100 36s92 24 88 66" {...line} />
      <path d="M8 102q8-10 18-2 10-10 20 0 9-10 18 0 9-10 18 0 9-10 18 0 9-10 18 0 9-10 18 0 9-10 18 0 10-10 20 0 10-8 18 2-2 12-14 12H22q-12 0-14-12z" fill="#ffc472" {...o} />
      <path d="M84 24c-10-10 8-14 0-26M116 24c-10-10 8-14 0-26" {...line} stroke="#fff" strokeOpacity={0.85} strokeWidth={6} />
    </>
  ),
  spies: (
    <Person coat="#c9a066" bare>
      <path d="M62 38c2-24 14-34 38-34s36 10 38 34z" fill="#c9a066" {...o} />
      <path d="M62 28q38 12 76 0v10q-38 12-76 0z" fill={INK} />
      <path d="M34 42c18-10 36-4 66-4s48-6 66 4c2 10-30 14-66 14S32 52 34 42z" fill="#c9a066" {...o} />
      <path d="M36 62l64 6 64-6v66l-64 8-64-8z" fill="#fffdf4" {...o} />
      <path d="M100 68v66" {...line} strokeWidth={4} />
      <circle cx="78" cy="84" r="12" fill={INK} />
      <circle cx="122" cy="84" r="12" fill={INK} />
      <circle cx="80" cy="84" r="5" fill="#fff" />
      <circle cx="124" cy="84" r="5" fill="#fff" />
      <path d="M48 106l40 4M48 118l40 4M112 110l40-4M112 122l40-4" {...thin} stroke="#9a94ad" />
      <path d="M28 98q12-6 16 4t-8 14q-12-2-8-18zM172 98q-12-6-16 4t8 14q12-2 8-18z" fill="#fff" {...o} />
    </Person>
  ),
  snakes: (
    <>
      <path d="M18 128c0-20 34-30 84-30s82 10 82 30-34 24-84 24-82-4-82-24z" fill="#3fa858" {...o} />
      <path d="M36 102c0-16 26-24 64-24s62 8 62 24-28 20-64 20-62-4-62-20z" fill="#4dbd66" {...o} />
      <path d="M58 78c0-12 18-18 42-18s40 6 40 18-18 16-40 16-42-4-42-16z" fill="#3fa858" {...o} />
      <path d="M98 74C112 58 78 50 92 30" {...line} strokeWidth={36} />
      <path d="M98 74C112 58 78 50 92 30" {...line} stroke="#4dbd66" strokeWidth={26} />
      <path d="M62 26c0-18 18-26 40-24s38 8 38 22-16 22-38 22-40-4-40-20z" fill="#4dbd66" {...o} />
      <path d="M140 30h22l10-8M162 30l10 8" {...line} strokeWidth={4.5} stroke="#ee4b3b" />
      <Eyes x={100} y={18} gap={30} r={9} lid="#4dbd66" />
      <path d="M34 130q8-8 16 0M66 136q8-8 16 0M100 138q8-8 16 0M134 136q8-8 16 0M54 104q8-7 16 0M118 106q8-7 16 0" {...line} stroke="#ffd455" strokeWidth={6} />
    </>
  ),
  steaks: (
    <>
      <path d="M30 72C22 26 74 14 112 24s72 28 74 68-34 58-82 58S42 128 40 108 32 88 30 72z" fill="#fff0dc" {...o} />
      <path d="M42 70c-4-32 36-42 68-34s62 24 62 54-28 48-66 48-48-18-50-34-12-20-14-34z" fill="#a8452f" {...o} strokeWidth={4} />
      <path d="M62 60l40 0M58 84l66-26M64 104l90-36M78 122l84-34M106 130l52-21" {...line} stroke="#5e2018" strokeWidth={7} />
      <path d="M84 36c20 2 34 6 34 18s-10 12-8 30-12 24-20 16-2-30-6-42-14-22 0-22z" fill="#fff0dc" {...o} strokeWidth={4} />
    </>
  ),
  lambs: (
    <>
      <path d="M62 116v34M84 118v32M130 118v32M152 116v34" {...line} strokeWidth={14} />
      <path d="M44 122c-18-2-26-18-18-32-8-16 4-32 20-30 4-18 26-24 40-14 12-14 34-14 44 0 16-8 34 0 38 14 18-2 28 14 20 30 8 14 0 30-18 32-8 12-28 12-38 2-14 10-32 10-44 0-12 8-34 10-44-2z" fill="#fffaf0" {...o} />
      <path d="M70 92q8-8 16 0M106 100q8-8 16 0M134 84q8-8 16 0" {...line} strokeWidth={4} stroke="#cfc3d8" />
      <path d="M26 52C10 44 2 48-2 58c8 8 20 8 30 4zM86 52c16-8 24-4 28 6-8 8-20 8-30 4z" fill="#39324f" {...o} />
      <path d="M28 54c0-22 12-32 28-32s28 10 28 32c0 30-10 48-28 48S28 84 28 54z" fill="#39324f" {...o} />
      <path d="M32 34c-6-16 8-24 16-16 4-10 18-8 20 0 10-4 18 6 12 16-8 8-16 2-22 0-8 6-18 6-26 0z" fill="#fffaf0" {...o} />
      <Eyes x={56} y={58} gap={26} r={8.5} look={2} lid="#39324f" />
      <path d="M50 84q6-4 12 0" {...line} strokeWidth={4} stroke="#fff" />
    </>
  ),
  lamps: (
    <>
      <path d="M42 84L14 150h150l-32-52z" fill="#ffe58a" opacity="0.55" />
      <path d="M100 74v62" {...line} strokeWidth={15} />
      <path d="M100 74v62" {...line} stroke={BRASS} strokeWidth={6} />
      <path d="M62 152c0-14 16-22 38-22s38 8 38 22z" fill={BRASS} {...o} />
      <g transform="rotate(13 100 50)">
        <path d="M74 6h52l28 74H46z" fill="#ff8a5c" {...o} />
        <path d="M46 80q54 14 108 0" fill="#fff3b8" {...o} />
        <path d="M80 20l-14 46" {...line} stroke="#fff" strokeOpacity={0.6} strokeWidth={7} />
      </g>
    </>
  ),
  muffins: (
    <>
      <path d="M46 84h108l-14 60q-2 8-10 8H70q-8 0-10-8z" fill="#7fb0e8" {...o} />
      <path d="M66 90l8 60M88 92l3 60M112 92l-3 60M134 90l-8 60" {...thin} />
      <path d="M46 92C22 90 22 62 44 58 44 28 68 10 100 10s56 18 56 48c22 4 22 32-2 34-10 8-22-2-30 0s-16 8-26 2-18 4-26 0-16 6-26-2z" fill="#e0a052" {...o} />
      <g fill="#3a4c9c" {...o} strokeWidth={4}>
        <circle cx="74" cy="42" r="9" />
        <circle cx="112" cy="30" r="9" />
        <circle cx="132" cy="58" r="9" />
        <circle cx="94" cy="66" r="9" />
        <circle cx="58" cy="70" r="7" />
      </g>
    </>
  ),
  puffins: (
    <Bird coat="#2d2a45" wing="#2d2a45">
      <path d="M100 74c22 0 36 16 36 36s-14 34-36 34-36-14-36-34 14-36 36-36z" fill="#fff" />
      <path d="M100 26c26-4 38 12 36 30s-20 26-36 24-34-6-36-24 10-34 36-30z" fill="#fff" />
      <Eyes y={44} gap={42} r={9} lid="#fff" />
      <path d="M100 38c18 0 26 14 22 24-6 10-14 16-22 22-8-6-16-12-22-22-4-10 4-24 22-24z" fill="#ff8a2b" {...o} />
      <path d="M84 48q16 10 32 0" {...line} stroke="#ffd455" strokeWidth={6} />
      <path d="M79 62h42" {...line} strokeWidth={4} />
    </Bird>
  ),
  parrots: (
    <Bird coat="#e23b3b" wing="#3a7be0" behind={<path d="M84 130l-16 26M100 134v24M116 130l16 26" {...line} strokeWidth={15} stroke="#ffcf33" />}>
      <path d="M78 22C68 6 74-2 82-6c0 8 4 12 10 14 0-10 6-16 14-18-4 10 2 18 6 28" fill="#ffcf33" {...o} />
      <path d="M100 86c18 0 28 12 28 28s-10 28-28 28-28-12-28-28 10-28 28-28z" fill="#ffcf33" />
      <Eyes y={42} gap={44} r={12} look={0} />
      <path d="M100 42c20 0 26 16 20 30-6-6-12-8-20-8s-14 2-20 8c-6-14 0-30 20-30z" fill="#f2ece0" {...o} />
      <path d="M86 74c8-6 20-6 28 0 0 12-6 18-14 18s-14-6-14-18z" fill="#7a1030" {...o} />
      <path d="M94 84q6-6 12 0" {...line} stroke="#ff7b92" strokeWidth={6} />
    </Bird>
  ),
  pirates: (
    <Person coat="#39406a" skin="#e2a06c" bare>
      <path d="M62 58c-4-36 14-50 38-50s42 14 38 50q-38-16-76 0z" fill="#e23b3b" {...o} />
      <path d="M136 48l24-6-10 14 12 10-26-2z" fill="#e23b3b" {...o} />
      <g fill="#fff">
        <circle cx="82" cy="28" r="5" />
        <circle cx="106" cy="22" r="5" />
        <circle cx="122" cy="38" r="5" />
      </g>
      <path d="M66 52l70 20" {...line} strokeWidth={5} />
      <ellipse cx="116" cy="70" rx="13" ry="12" fill={INK} />
      <circle cx="83" cy="70" r="9" fill="#fff" {...o} strokeWidth={4} />
      <circle cx="85" cy="71" r="4" fill={INK} />
      <path d="M72 88c10-8 20-6 28 0 8-6 18-8 28 0-2 22-14 32-28 32S74 110 72 88z" fill="#3c2415" {...o} />
      <path d="M92 98h16" {...line} stroke="#fff" strokeWidth={5} />
      <path d="M44 150V124" {...line} strokeWidth={26} />
      <path d="M44 150V126" {...line} stroke={BRASS} strokeWidth={16} />
      <path d="M44 122V88" {...line} strokeWidth={13} />
      <path d="M44 122V88" {...line} stroke={STEEL} strokeWidth={5} />
      <ellipse cx="44" cy="74" rx="14" ry="19" fill={STEEL} {...o} />
    </Person>
  ),
  carrots: (
    <g transform="rotate(48 100 84)">
      <path d="M92 40C76 26 62 8 70-14c10 4 16 14 20 26-2-18 4-32 12-40 8 8 12 22 10 40 4-10 10-20 20-24 6 18-6 40-20 52z" fill="#58ad45" {...o} />
      <path d="M100 178C84 146 62 96 66 58c2-18 16-24 34-24s32 6 34 24c4 38-18 88-34 120z" fill="#ff8a2b" {...o} />
      <path d="M67 66h20M134 78h-20M74 104h18M124 116h-14M88 138h10" {...line} strokeWidth={4} />
      <path d="M80 50q4-6 12-7" {...line} stroke="#fff" strokeOpacity={0.6} strokeWidth={6} />
    </g>
  ),
  burgers: (
    <>
      <path d="M24 126h152v8q0 18-18 18H42q-18 0-18-18z" fill={BUN} {...o} />
      <path d="M18 104q0-10 12-10h140q12 0 12 10v8q0 12-12 12H30q-12 0-12-12z" fill="#6e3a24" {...o} />
      <path d="M36 92h128l-30 26z" fill="#ffcf33" {...o} strokeWidth={4} />
      <path d="M12 86c10-10 20 6 30-2s20 8 32 0 20 8 30 0 20 6 30 0 18 6 28 0 16-2 26 2c-2 14-12 6-22 10s-18-4-28 2-20-4-30 2-20-6-30 0-20-4-32 0-32 2-34-14z" fill="#7cc24a" {...o} />
      <path d="M22 80C20 38 54 12 100 12s80 26 78 68q-2 6-10 6H32q-8 0-10-6z" fill={BUN} {...o} />
      <g fill="#fff3d8" {...o} strokeWidth={3}>
        <ellipse cx="70" cy="40" rx="7" ry="4.5" transform="rotate(-20 70 40)" />
        <ellipse cx="102" cy="30" rx="7" ry="4.5" />
        <ellipse cx="134" cy="42" rx="7" ry="4.5" transform="rotate(24 134 42)" />
        <ellipse cx="88" cy="58" rx="7" ry="4.5" transform="rotate(12 88 58)" />
        <ellipse cx="120" cy="60" rx="7" ry="4.5" transform="rotate(-14 120 60)" />
      </g>
    </>
  ),
  burglars: (
    <Person coat="#fff" bare behind={<path d="M150 152c-22-8-20-44 0-56-6-8-4-14 4-16 12-4 20 2 18 12 26 14 30 52 8 60z" fill="#c9a066" {...o} />}>
      <path d="M52 113q48 18 96 0l9 11q-57 20-114 0zM36 136q64 22 128 0l3 14q-67 18-134 0z" fill={INK} />
      <path d="M64 58C62 26 76 12 100 12s38 14 36 46q-36-12-72 0z" fill="#2f2747" {...o} />
      <path d="M62 52q38-12 76 0v12q-38-12-76 0z" fill="#473c68" {...o} strokeWidth={4} />
      <path d="M64 66q36-8 72 0v14q-18 8-36-2-18 10-36 2z" fill={INK} />
      <circle cx="84" cy="73" r="6.5" fill="#fff" />
      <circle cx="116" cy="73" r="6.5" fill="#fff" />
      <circle cx="87" cy="73" r="3" fill={INK} />
      <circle cx="119" cy="73" r="3" fill={INK} />
      <path d="M88 98q14 8 24-4" {...line} strokeWidth={4} />
    </Person>
  ),
  robots: (
    <>
      <path d="M100 26V8" {...line} />
      <circle cx="100" cy="6" r="8" fill="#ff5470" {...o} />
      <path d="M50 152v-34q0-12 12-12h76q12 0 12 12v34z" fill="#8fb4c8" {...o} />
      <circle cx="100" cy="130" r="9" fill="#ee4b3b" {...o} strokeWidth={4} />
      <path d="M68 122h14M68 134h14M118 122h14M118 134h14" {...line} strokeWidth={4} />
      <path d="M36 50h16v24H36zM148 50h16v24h-16z" fill="#6c8ea4" {...o} />
      <path d="M50 38q0-12 12-12h76q12 0 12 12v50q0 12-12 12H62q-12 0-12-12z" fill={STEEL} {...o} />
      <Eyes y={54} gap={42} r={12} look={0} lid={STEEL} />
      <path d="M78 78h44v12H78zM89 78v12M100 78v12M111 78v12" fill="#fff" {...o} strokeWidth={3.5} />
    </>
  ),
  rowboats: (
    <>
      <path d="M20 40l72 74M180 40l-72 74" {...line} strokeWidth={15} />
      <path d="M20 40l72 74M180 40l-72 74" {...line} stroke="#e8c07a" strokeWidth={6} />
      <path d="M8 14c14-4 28 6 30 26L22 54C6 48-2 26 8 14zM192 14c-14-4-28 6-30 26l16 14c16-6 24-28 14-40z" fill="#e8c07a" {...o} />
      <path d="M6 84q94 26 188 0-6 44-42 68H48Q12 128 6 84z" fill="#a0602f" {...o} />
      <path d="M16 110q84 20 168 0M30 132q70 14 140 0" {...line} strokeWidth={4} />
      <path d="M6 84q94 26 188 0l-2 12q-92 26-184 0z" fill="#d79352" {...o} />
    </>
  ),
  bagels: (
    <>
      <path d="M12 92c0-36 38-62 88-62s88 26 88 62-38 60-88 60-88-24-88-60z" fill="#d98f3f" {...o} />
      <path d="M22 80c4-26 38-42 78-42s74 16 78 42" {...line} stroke="#f4bd72" strokeWidth={12} />
      <ellipse cx="100" cy="86" rx="32" ry="17" fill="#fdf3e0" {...o} />
      <path d="M70 80c8-10 52-10 60 0" {...line} strokeWidth={9} stroke="#a86a2b" />
      <path d="M68 86a32 17 0 0 1 64 0" {...line} />
      <g fill={INK}>
        {[[46, 74], [40, 96], [58, 114], [84, 122], [112, 124], [138, 116], [158, 98], [154, 76], [134, 60], [104, 54], [74, 58], [58, 92], [98, 138], [142, 88], [122, 108], [74, 134]].map(([x, y]) => (
          <ellipse key={`${x}:${y}`} cx={x} cy={y} rx="3.6" ry="2.6" />
        ))}
      </g>
    </>
  ),
  beagles: (
    <Beast fur="#fff8ea" light="#fff" ears="long" earFur="#9a5b2f">
      <path d="M58 56C56 34 74 20 92 19l3 44c-8 8-32 6-37-7z" fill="#9a5b2f" />
      <path d="M142 56c2-22-16-36-34-37l-3 44c8 8 32 6 37-7z" fill="#9a5b2f" />
      <Eyes y={52} lid="#9a5b2f" />
      <ellipse cx="100" cy="72" rx="11" ry="8" fill={INK} />
      <path d="M66 100q34 14 68 0l-3 11q-31 12-62 0z" fill="#e23b3b" {...o} strokeWidth={4} />
      <circle cx="100" cy="116" r="8" fill={BRASS} {...o} strokeWidth={4} />
    </Beast>
  ),
  owls: (
    <Bird coat="#8a5a36" wing="#6b4225">
      <path d="M58 40L52 4l32 16zM142 40l6-36-32 16z" fill="#8a5a36" {...o} />
      <path d="M100 92c20 0 30 10 30 26s-12 26-30 26-30-10-30-26 10-26 30-26z" fill="#e8c690" />
      <path d="M84 112q6 7 12 0M104 112q6 7 12 0M94 126q6 7 12 0" {...thin} />
      <circle cx="74" cy="56" r="29" fill="#ffe08a" {...o} />
      <circle cx="126" cy="56" r="29" fill="#ffe08a" {...o} />
      <circle cx="76" cy="57" r="14" fill={INK} />
      <circle cx="124" cy="57" r="14" fill={INK} />
      <circle cx="71" cy="51" r="5" fill="#fff" />
      <circle cx="119" cy="51" r="5" fill="#fff" />
      <path d="M90 74h20l-10 18z" fill="#ff9d3c" {...o} />
    </Bird>
  ),
  towels: (
    <>
      <Towel x={62} y={120} fill="#fff" />
      <Towel x={138} y={120} fill="#fff" />
      <Towel x={100} y={66} fill="#8fd3df" />
    </>
  ),
  eggs: (
    <>
      <path d="M12 118c-10-26 22-30 32-48s34-14 54-22 40 4 50 20 38 8 42 34-20 26-34 36-34 14-60 12-28 2-46-4S18 136 12 118z" fill="#fffdf4" {...o} />
      <path d="M30 128c18 14 40 14 64 14s50 2 68-10" {...line} strokeWidth={5} stroke="#d9d0e2" />
      <circle cx="96" cy="94" r="34" fill="#ffb92e" {...o} />
      <path d="M76 88q4-14 16-16" {...line} stroke="#fff" strokeOpacity={0.8} strokeWidth={8} />
    </>
  ),
  legs: (
    <>
      <path d="M116 6C112 50 88 84 70 128" {...line} strokeWidth={34} />
      <path d="M116 6C112 50 88 84 70 128" {...line} stroke="#f3c08f" strokeWidth={24} />
      <path d="M84 6C88 50 112 84 130 128" {...line} strokeWidth={34} />
      <path d="M84 6C88 50 112 84 130 128" {...line} stroke="#f3c08f" strokeWidth={24} />
      <path d="M52 104l34 12-6 16-34-10zM148 104l-34 12 6 16 34-10z" fill="#fff" {...o} />
      <path d="M52 0h96v26q-24 12-48-2-24 14-48 2z" fill={DENIM} {...o} />
      <Sneaker x={62} flip />
      <Sneaker x={138} />
    </>
  ),
  sausages: (
    <>
      <path d="M6 66c4 6 8 8 12 10M182 76c4-2 8-4 12-10" {...line} strokeWidth={6} />
      <g fill="#c8553a" {...o}>
        <path d="M16 74c-10 26 4 58 26 66s30-14 24-32-14-46-26-50-20 6-24 16z" />
        <path d="M184 74c10 26-4 58-26 66s-30-14-24-32 14-46 26-50 20 6 24 16z" />
        <path d="M58 118c0-18 18-22 42-22s42 4 42 22-18 28-42 28-42-10-42-28z" />
      </g>
      <path d="M28 78c-4 10-3 22 1 32M170 76c6 10 5 24 2 34M76 112c10-5 26-6 38-4" {...line} stroke="#ffb59a" strokeWidth={7} />
    </>
  ),
  ostriches: (
    <>
      <path d="M126 112v38M148 112v38M118 152h14M140 152h14" {...line} strokeWidth={6} />
      <path d="M84 72c4-34 34-50 60-46s50 24 48 52-24 48-56 46-56-22-52-52z" fill="#2f2747" {...o} />
      <path d="M182 46c10-4 16-14 14-24-12 0-20 4-26 12M186 60c8 2 14-2 18-10" fill="#fff" {...o} />
      <path d="M118 78q14-14 32 0M132 96q12-10 26 0" {...line} strokeWidth={4} stroke="#6d6494" />
      <path d="M96 66C66 20 38 40 42 104" {...line} strokeWidth={22} />
      <path d="M96 66C66 20 38 40 42 104" {...line} stroke="#f3b3a0" strokeWidth={12} />
      <path d="M8 152c0-34 10-52 34-54s36 20 40 54z" fill="#fff" {...o} />
      <path d="M22 150c0-20 4-30 12-38M60 150c0-18-2-28-8-36" {...thin} stroke="#ff5470" strokeWidth={5} />
      <path d="M8 152c0-34 10-52 34-54s36 20 40 54z" {...line} />
    </>
  ),
  meatballs: (
    <>
      <path d="M8 142c-2-12 20-16 92-16s94 4 92 16-24 12-92 12-90 0-92-12z" fill="#e8452f" {...o} />
      <Meatball x={60} y={106} />
      <Meatball x={140} y={106} />
      <Meatball x={100} y={52} />
    </>
  ),
  beachballs: (
    <>
      <circle cx="100" cy="80" r="70" fill="#fff" />
      <path d="M100 18C66 24 40 50 32 96a70 70 0 0 0 26 40c0-46 14-90 42-118z" fill="#ee4b3b" {...o} strokeWidth={4} />
      <path d="M100 18c30 16 46 60 44 118a70 70 0 0 0 25-44c-6-40-30-68-69-74z" fill="#3a7be0" {...o} strokeWidth={4} />
      <path d="M100 18c-14 44-12 90-4 132a70 70 0 0 0 48-14c2-58-14-102-44-118z" fill="#ffcf33" {...o} strokeWidth={4} />
      <circle cx="100" cy="80" r="70" {...line} />
      <circle cx="100" cy="18" r="10" fill="#fff" {...o} />
      <path d="M46 66q6-20 22-30" {...line} stroke="#fff" strokeOpacity={0.75} strokeWidth={8} />
    </>
  ),
  pigs: (
    <Beast fur="#ff9fb2" light="#ffc3cf" ears="pointy" bare>
      <ellipse cx="100" cy="74" rx="20" ry="15" fill="#ff7b95" {...o} />
      <ellipse cx="93" cy="74" rx="3.5" ry="5.5" fill={INK} />
      <ellipse cx="107" cy="74" rx="3.5" ry="5.5" fill={INK} />
      <path d="M60 98q40 20 80 0l-2 12-16 4-22 34-22-34-16-4z" fill="#fff" {...o} />
      <path d="M100 112v26" {...thin} stroke="#cfc3d8" />
    </Beast>
  ),
  wigs: (
    <>
      <path d="M100 106v30" {...line} strokeWidth={15} />
      <path d="M100 106v30" {...line} stroke={WOOD} strokeWidth={6} />
      <path d="M64 152q0-18 36-18t36 18z" fill={WOOD} {...o} />
      <path d="M72 70c0-20 56-20 56 0 2 26-10 42-28 42s-30-16-28-42z" fill="#d9b98a" {...o} />
      <path d="M56 78C38 60 44 34 62 30 62 8 84-2 100 4c16-6 38 4 38 26 18 4 24 30 6 48-8-18-20-26-44-26S64 60 56 78z" fill="#f4eefb" {...o} />
      <g fill="#f4eefb" {...o}>
        <ellipse cx="54" cy="86" rx="17" ry="11" />
        <ellipse cx="146" cy="86" rx="17" ry="11" />
        <ellipse cx="50" cy="108" rx="17" ry="11" />
        <ellipse cx="150" cy="108" rx="17" ry="11" />
      </g>
      <path d="M46 86h14M138 86h14M42 108h14M142 108h14M74 28q10-10 20 0M108 28q10-10 20 0M88 14q12-8 22 0" {...thin} />
    </>
  ),
  figs: (
    <>
      <path d="M72 22c-2-8 0-14 6-18l8 6c-4 6-2 12 2 18 24 14 44 44 40 78-4 30-24 46-48 46s-48-16-52-46c-4-36 20-68 44-84z" fill="#6b3a7e" {...o} />
      <path d="M64 44C46 62 38 84 40 104M84 40v30M104 54c8 12 12 24 12 38" {...line} strokeWidth={4} stroke="#4a2458" />
      <path d="M150 68c24 10 42 32 40 54s-20 30-44 30-44-10-46-30 22-46 50-54z" fill="#8a4c9e" {...o} />
      <path d="M149 82c18 8 30 24 28 38s-14 20-32 20-30-6-32-20 18-32 36-38z" fill="#ffe0c8" />
      <path d="M148 94c12 6 20 16 18 26s-10 12-20 12-18-4-20-12 12-22 22-26z" fill="#e2486b" />
      <path d="M138 112v3M146 106v3M154 112v3M142 122v3M152 122v3" {...line} stroke="#ffe08a" strokeWidth={4} />
    </>
  ),
  plums: (
    <>
      <g transform="translate(64 -6) scale(1.05)">{PLUM}</g>
      <g transform="translate(-8 -2)">{PLUM}</g>
      <path d="M62 68c4-22 18-38 40-48 14 12 28 26 34 44" {...line} strokeWidth={6} />
      <path d="M102 20c16-16 38-14 48-2-14 14-34 14-48 2z" fill="#4f9a3a" {...o} />
    </>
  ),
  drums: (
    <>
      <path d="M20 66v56c0 18 36 30 80 30s80-12 80-30V66z" fill="#e23b3b" {...o} />
      <path d="M24 78l24 56 26-46 26 60 26-60 26 46 24-56" {...line} stroke="#fff" strokeWidth={5} />
      <ellipse cx="100" cy="62" rx="82" ry="26" fill={BRASS} {...o} />
      <ellipse cx="100" cy="60" rx="70" ry="19" fill="#fffaf0" {...o} strokeWidth={4} />
      <path d="M116 62L42 4M84 64l76-60" {...line} strokeWidth={15} />
      <path d="M116 62L42 4M84 64l76-60" {...line} stroke="#e8c07a" strokeWidth={6} />
      <circle cx="116" cy="62" r="8" fill="#e8c07a" {...o} />
      <circle cx="84" cy="64" r="8" fill="#e8c07a" {...o} />
    </>
  ),
  thumbs: (
    <>
      <path d="M84 152V76C62 60 64 8 92 6s28 26 24 52h26c18 0 22 20 12 28 10 8 8 22-2 26 6 10 2 22-10 24 0 10-8 16-20 16z" fill="#fff" {...o} />
      <path d="M154 86h-26M152 112h-26M142 136h-20" {...line} strokeWidth={4} />
      <path d="M84 92c-14-2-28 0-34 6v54h34z" fill="#3a7be0" {...o} />
      <path d="M82 18q6-8 14-4 6 6 4 16-10 4-20-2z" fill="#e7def5" {...o} strokeWidth={3.5} />
    </>
  ),
  tunas: (
    <>
      <path d="M150 88c18-10 34-30 44-52 8 18 4 38-10 54 10 14 18 28 16 42-22-4-40-16-52-32z" fill="#4f7fb0" {...o} />
      <path d="M92 48c6-18 18-26 34-28 0 14 2 26 8 36z" fill="#4f7fb0" {...o} />
      <path d="M4 94c16-34 52-50 88-48s56 22 68 44c-14 24-36 46-70 46S20 124 4 94z" fill="#8fb8d8" {...o} />
      <path d="M12 98c38 14 104 12 144-8-14 22-34 42-66 42S28 122 12 98z" fill="#eef4f8" />
      <path d="M4 94c16-34 52-50 88-48s56 22 68 44c-14 24-36 46-70 46S20 124 4 94z" {...line} />
      <path d="M62 64c10 14 10 38-2 54" {...line} strokeWidth={4} />
      <path d="M86 102c14 0 22 8 24 20-14 2-24-4-24-20z" fill="#4f7fb0" {...o} />
      <circle cx="38" cy="82" r="11" fill="#fff" {...o} strokeWidth={4} />
      <circle cx="37" cy="84" r="5" fill={INK} />
      <path d="M26 79a12 12 0 0 1 24 0z" fill="#8fb8d8" {...o} strokeWidth={4} />
      <path d="M10 102q10-4 18 2" {...line} strokeWidth={4} />
    </>
  ),
  tubas: (
    <>
      <path d="M128 60v54q0 26-34 26t-34-28 32-28 30 22" {...line} strokeWidth={30} />
      <path d="M128 60v54q0 26-34 26t-34-28 32-28 30 22" {...line} stroke={BRASS} strokeWidth={20} />
      <path d="M92 86V50q0-12-12-12H42" {...line} strokeWidth={16} />
      <path d="M92 86V50q0-12-12-12H42" {...line} stroke={BRASS} strokeWidth={7} />
      <path d="M34 28h12v20H34z" fill={STEEL} {...o} />
      <path d="M78 14c24 14 36 34 38 58h24c2-24 14-44 38-58z" fill={BRASS} {...o} />
      <ellipse cx="128" cy="14" rx="52" ry="14" fill="#a86a1c" {...o} />
      <path d="M76 100v28M90 100v28M104 100v28" {...line} strokeWidth={11} />
      <path d="M76 100v28M90 100v28M104 100v28" {...line} stroke={STEEL} strokeWidth={4} />
    </>
  ),
  balloons: (
    <>
      <path d="M52 82q8 40 46 68M102 74v76M152 82q-10 40-50 68" {...line} strokeWidth={4} />
      <g {...o}>
        <path d="M52 86l-8 10h16zM52 14c20 0 32 14 32 34S68 86 52 86 20 68 20 48s12-34 32-34z" fill="#ee4b3b" />
        <path d="M150 86l-8 10h16zM150 14c20 0 32 14 32 34s-16 38-32 38-32-18-32-38 12-34 32-34z" fill="#3a7be0" />
        <path d="M101 74l-8 10h16zM101-6c22 0 34 16 34 38s-18 42-34 42-34-20-34-42S79-6 101-6z" fill="#ffcf33" />
      </g>
      <path d="M34 42q2-12 12-16M132 42q2-12 12-16M82 24q3-12 12-17" {...line} stroke="#fff" strokeOpacity={0.75} strokeWidth={7} />
    </>
  ),
  baboons: (
    <Beast fur="#8c7045" light="#c9ad78" ears="round" cross bare>
      <path d="M82 40c0-12 36-12 36 0l6 40c4 20-8 26-24 26s-28-6-24-26z" fill="#e8553f" {...o} />
      <Both>
        <path d="M88 48c-10 4-16 20-14 36 4 8 10 8 12 2z" fill="#58a0e8" {...o} strokeWidth={4} />
      </Both>
      <Eyes y={36} gap={30} r={9} lid="#8c7045" />
      <path d="M94 88v4M106 88v4" {...line} />
    </Beast>
  ),
  raccoons: (
    <Beast
      fur="#8b93a6"
      light="#e6e9f0"
      ears="pointy"
      behind={
        <>
          <Tube d="M140 144C176 148 190 120 180 88" fill="#8b93a6" w={24} />
          <path d="M156 136l10 20M172 122l22 8M170 104l24 2" {...line} strokeWidth={10} />
        </>
      }
    >
      <path d="M56 56c4-16 24-20 44-8 20-12 40-8 44 8 0 14-12 18-24 14-8-2-14-6-20-6s-12 4-20 6c-12 4-24 0-24-14z" fill={INK} />
      <Eyes y={52} gap={38} r={9} />
      <ellipse cx="100" cy="72" rx="9" ry="6.5" fill={INK} />
      <path d="M80 86l-20 4M120 86l20 4" {...thin} />
    </Beast>
  ),
  macaroons: (
    <>
      <Macaroon x={54} y={120} />
      <Macaroon x={146} y={120} />
      <Macaroon x={100} y={72} />
    </>
  ),
  mittens: (
    <>
      <path d="M50 36C60-6 140-6 150 36" {...line} strokeWidth={6} />
      <Both>
        <path d="M26 60h44c8 14 10 30 8 46-6 26-16 40-34 40S14 130 14 108C6 104 0 92 4 82s14-8 18-2z" fill="#e23b3b" {...o} />
        <path d="M24 34h50v28H24z" fill="#fff" {...o} />
        <path d="M36 36v24M49 36v24M62 36v24" {...thin} stroke="#cfc3d8" />
        <path d="M32 92l14 12 14-12M32 108l14 12 14-12" {...line} stroke="#fff" strokeWidth={5} />
      </Both>
    </>
  ),
  kittens: (
    <Beast fur="#ff9c46" light="#ffe3bd" ears="pointy" lookUp behind={<Tube d="M140 144c30 4 42-20 28-44" fill="#ff9c46" w={11} />}>
      <path d="M100 20v14M86 23l4 11M114 23l-4 11" {...line} stroke="#c9631c" strokeWidth={6} />
      <path d="M58 74l-22-4M58 82l-20 6M142 74l22-4M142 82l20 6" {...thin} />
      <path d="M94 66h12l-6 8z" fill="#ff7b95" {...o} strokeWidth={3} />
    </Beast>
  ),
  lobsters: (
    <>
      <path d="M78 58C70 32 50 22 28 22M122 58c8-26 28-36 50-36" {...line} strokeWidth={3.5} />
      <Tube d="M68 96C44 92 34 80 36 60" fill="#e23b3b" w={12} />
      <Tube d="M132 96c24-4 34-16 32-36" fill="#e23b3b" w={12} />
      <Both>
        <path d="M34 66C10 60 2 30 18 6c6 10 12 16 18 20 2-10 8-18 18-20 10 26 4 54-20 60z" fill="#ff5a4a" {...o} />
        <path d="M66 118l-32 8M68 132l-28 18" {...line} strokeWidth={6} />
      </Both>
      <path d="M100 46c22 0 34 18 34 46s-12 60-34 60-34-32-34-60 12-46 34-46z" fill="#ff5a4a" {...o} />
      <path d="M70 110q30 12 60 0M74 126q26 10 52 0M82 140q18 6 36 0" {...line} strokeWidth={4} />
      <path d="M86 52V38M114 52V38" {...line} />
      <Eyes y={36} gap={30} r={9} lid="#ff5a4a" />
      <path d="M92 76h16" {...line} strokeWidth={4} />
    </>
  ),
  mobsters: (
    <Person coat="#3b3f66" skin="#e2a06c">
      <path d="M52 116v34M70 108v42M130 108v42M148 116v34" {...thin} stroke="#aeb6e0" />
      <path d="M82 110l18 42 18-42z" fill="#fff" {...o} />
      <path d="M94 116h12l4 30-10 6-10-6z" fill="#e23b3b" {...o} strokeWidth={4} />
      <path d="M64 44C62 14 78 6 88 8q12 6 24 0c10-2 26 6 24 36z" fill="#3b3f66" {...o} />
      <path d="M64 32q36 10 72 0v12q-36 10-72 0z" fill={INK} />
      <path d="M36 50c16-12 36-6 64-6s48-6 64 6c-4 12-34 10-64 10S40 62 36 50z" fill="#3b3f66" {...o} />
      <path d="M106 92l34-8" {...line} strokeWidth={4} />
      <path d="M122 88l18-4" {...line} strokeWidth={2} stroke="#ffe08a" />
    </Person>
  ),
  pickles: (
    <>
      <path d="M152 152L104 86" {...line} strokeWidth={14} />
      <path d="M152 152L104 86" {...line} stroke={STEEL} strokeWidth={5} />
      <path d="M118 96l10-30M104 92l-8-34M104 104L70 92" {...line} strokeWidth={8} />
      <g transform="rotate(-30 92 72)">
        <path d="M14 72c0-26 30-34 78-34s80 10 80 34-32 34-80 34-78-10-78-34z" fill="#6cae3c" {...o} />
        <path d="M30 88c30 14 92 16 128 0" {...line} stroke="#47842a" strokeWidth={8} />
        <g fill="#47842a">
          <circle cx="48" cy="66" r="5.5" />
          <circle cx="78" cy="80" r="5.5" />
          <circle cx="104" cy="62" r="5.5" />
          <circle cx="138" cy="76" r="5.5" />
          <circle cx="72" cy="54" r="4.5" />
          <circle cx="128" cy="54" r="4.5" />
        </g>
        <path d="M34 62q8-10 24-13" {...line} stroke="#fff" strokeOpacity={0.6} strokeWidth={6} />
      </g>
    </>
  ),
  nickels: (
    <>
      <path d="M36 88a68 68 0 0 1 136 0 68 68 0 0 1-136 0z" fill="#8f99ae" {...o} />
      <circle cx="96" cy="82" r="68" fill={STEEL} {...o} />
      <circle cx="96" cy="82" r="54" {...line} strokeWidth={4} stroke="#8f99ae" />
      <text x="96" y="112" textAnchor="middle" fontSize="84" fontWeight="800" fontFamily="var(--ff-display), system-ui, sans-serif" fill={INK}>
        5
      </text>
      <path d="M50 60q8-18 24-25" {...line} stroke="#fff" strokeOpacity={0.9} strokeWidth={8} />
    </>
  ),
  noodles: (
    <>
      <path d="M14 134c-4-22 14-30 24-44s14-34 38-42 50-6 68 10 18 30 28 40 24 18 16 34-34 20-88 20-82-4-86-18z" fill="#ffd879" {...o} />
      <path d="M32 126c20 14 40-2 32-18s-30-8-20 8 50 20 66 4-2-34-20-26-10 34 14 36 50-10 46-28-28-14-30 2 22 26 46 16M60 80c10-22 46-26 58-10s-8 26-20 16M122 66c14-6 30 6 28 20" {...line} strokeWidth={5} stroke="#c98a24" />
      <path d="M164 112C196 100 200 126 192 172" {...line} strokeWidth={17} />
      <path d="M164 112C196 100 200 126 192 172" {...line} stroke="#ffd879" strokeWidth={8} />
    </>
  ),
  poodles: (
    <>
      <path d="M152 112l20-32" {...line} strokeWidth={9} />
      <path d="M160 74c-10-14 2-28 14-24 6-10 24-4 22 8 10 6 6 22-6 22-6 10-26 8-30-6z" fill="#fff" {...o} />
      <path d="M66 116v34M88 118v32M124 118v32M144 116v34" {...line} strokeWidth={15} />
      <path d="M66 116v34M88 118v32M124 118v32M144 116v34" {...line} stroke="#fff" strokeWidth={6} />
      <g fill="#fff" {...o}>
        <path d="M50 146c-4-14 12-20 20-14s14 12 6 20H54zM114 146c-4-14 12-20 20-14s14 12 6 20h-22z" />
        <path d="M60 116c-16-4-18-24-6-32 4-18 28-20 38-10 14-10 32-2 34 10 18-2 32 10 26 26s-22 18-32 12c-14 10-28 8-34 0-8 4-18 0-26-6z" />
        <path d="M44 58C30 60 14 56 4 46L2 34c12 0 24-2 34-6 16-6 32 2 34 14s-10 16-26 16z" />
        <path d="M46 36C36 22 46 6 60 8 66-4 88-2 92 10c14 0 18 16 8 24 8 12-2 26-16 24-8 10-26 4-28-8-8 0-12-8-10-14z" />
      </g>
      <ellipse cx="5" cy="37" rx="7" ry="6" fill={INK} />
      <path d="M26 36q8 6 14-1" {...line} strokeWidth={4} />
      <path d="M54 70l34 6" {...line} strokeWidth={9} stroke="#ff5470" />
    </>
  ),
  forks: (
    <g transform="rotate(-14 100 92)">
      <path d="M62 82h110q22 0 22 12t-22 12H62z" fill={STEEL} {...o} />
      <path d="M-6 58h62q26 0 26 36t-26 36H-6q-6 0-6-7t6-7h40v-9H-6q-6 0-6-6.5t6-6.5h40v-9H-6q-6 0-6-7t6-7h40V72H-6q-6 0-6-7t6-7z" fill={STEEL} {...o} />
      <path d="M96 90h74" {...line} stroke="#fff" strokeWidth={6} />
    </g>
  ),
  storks: (
    <>
      <path d="M118 108v42M102 152h32" {...line} stroke="#e8722c" strokeWidth={7} />
      <path d="M128 106c14 6 16 18 0 26" {...line} stroke="#e8722c" strokeWidth={7} />
      <path d="M78 82c10-22 40-26 64-14 16 8 34 12 52 10-8 24-34 38-64 38s-58-10-52-34z" fill="#fff" {...o} />
      <path d="M120 78c26-2 50 2 74 0-10 24-34 34-58 34 0-10-8-22-16-34z" fill="#2f2747" {...o} />
      <path d="M92 86C68 74 98 46 76 28" {...line} strokeWidth={24} />
      <path d="M92 86C68 74 98 46 76 28" {...line} stroke="#fff" strokeWidth={14} />
      <path d="M62 20L-2 50l66-10z" fill="#ee4b3b" {...o} />
      <circle cx="72" cy="26" r="19" fill="#fff" {...o} />
      <circle cx="68" cy="25" r="4.5" fill={INK} />
      <path d="M58 17l18 4" {...line} strokeWidth={4} />
    </>
  ),
  beans: (
    <>
      <path d="M38 32q0-16 62-16t62 16v102q0 18-62 18t-62-18z" fill={STEEL} {...o} />
      <ellipse cx="100" cy="34" rx="62" ry="17" fill="#b5491c" {...o} />
      <Bean x={66} y={32} r={-10} />
      <Bean x={92} y={38} r={20} />
      <Bean x={118} y={30} r={-6} />
      <Bean x={138} y={37} r={30} />
      <Bean x={92} y={24} r={8} />
      <path d="M156 24c20-26 40-14 38 6-4 12-22 14-34 8" fill="#e8edf5" {...o} />
      <path d="M38 62q62 20 124 0v58q-62 20-124 0z" fill="#3f8f6a" {...o} />
      <g transform="translate(100 98) scale(1.5)">
        <Bean x={0} y={0} />
      </g>
    </>
  ),
  jeans: (
    <>
      <path d="M52 6h96l20 146h-46l-20-92h-4l-20 92H32z" fill={DENIM} {...o} />
      <path d="M50 24h100" {...line} strokeWidth={4} />
      <path d="M54 26q4 22-6 26M146 26q-4 22 6 26" {...line} strokeWidth={4} />
      <path d="M100 26v34M100 50q10-2 10-22" {...line} strokeWidth={4} />
      <path d="M36 134h42M164 134h-42M58 42L46 128M142 42l12 86" {...thin} stroke="#ffa34d" strokeDasharray="8 7" strokeWidth={4} />
      <path d="M34 142h44l-2 10H32zM122 142h44l2 10h-46z" fill="#86aee6" {...o} strokeWidth={4} />
      <circle cx="100" cy="15" r="5" fill={BRASS} {...o} strokeWidth={3} />
    </>
  ),
  vampires: (
    <Person coat="#241b3a" skin="#e4e9f2" bare behind={<path d="M20 152C26 104 34 76 24 50c26 4 44 18 76 18s50-14 76-18c-10 26-2 54 4 102z" fill="#c22340" {...o} />}>
      <path d="M100 116l-14 14 14 22 14-22z" fill="#fff" {...o} />
      <path d="M64 70c-2-40 12-58 36-58s38 18 36 58c-6-14-12-22-20-26l-16 18-16-18c-8 4-14 12-20 26z" fill="#241b3a" {...o} />
      <Eyes y={72} gap={30} r={8.5} lid="#e4e9f2" />
      <path d="M84 92q16 10 32 0" {...line} strokeWidth={4} />
      <path d="M89 95l3 9 4-7M111 95l-3 9-4-7" fill="#fff" {...o} strokeWidth={3} />
    </Person>
  ),
  campfires: (
    <>
      <path d="M100 0c10 24 44 42 44 84 0 28-18 44-44 44s-44-16-44-44c0-18 8-28 16-38 2 10 6 14 12 16C80 40 88 18 100 0z" fill="#ff8a2b" {...o} />
      <path d="M102 58c6 14 18 22 18 40 0 16-8 24-20 24s-20-8-20-24c0-16 16-24 22-40z" fill="#ffe08a" />
      <path d="M24 146L160 116M176 146L40 116" {...line} strokeWidth={28} />
      <path d="M24 146L160 116" {...line} stroke="#8a5232" strokeWidth={18} />
      <path d="M176 146L40 116" {...line} stroke={WOOD} strokeWidth={18} />
      <path d="M196 66l-44 14" {...line} strokeWidth={6} />
      <path d="M130 68l26-6q6 0 7 5l4 14q0 6-5 7l-24 6q-6 0-7-5l-4-14q0-6 3-7z" fill="#fff" {...o} />
    </>
  ),
  soups: (
    <>
      <path d="M12 84h176c0 38-26 58-52 60v8H64v-8C38 142 12 122 12 84z" fill="#fff" {...o} />
      <path d="M26 116q74 24 148 0" {...line} stroke="#7fb0e8" strokeWidth={7} />
      <ellipse cx="100" cy="84" rx="88" ry="21" fill="#fff" {...o} />
      <ellipse cx="100" cy="86" rx="72" ry="14" fill="#e23b3b" {...o} strokeWidth={4} />
      <path d="M66 56c-14-14 12-20 0-38M100 56c-14-14 12-22 0-44M134 56c-14-14 12-20 0-38" {...line} stroke="#fff" strokeOpacity={0.9} strokeWidth={7} />
    </>
  ),
  suits: (
    <>
      <path d="M58 24l42-14 42 14 28 22 10 88-30 4-6-44 4 58H52l4-58-6 44-30-4 10-88z" fill="#2f4378" {...o} />
      <path d="M72 18l28 74 28-74-28-8z" fill="#fff" {...o} />
      <path d="M92 30h16l-3 12 9 36-14 16-14-16 9-36z" fill="#e23b3b" {...o} strokeWidth={4} />
      <path d="M72 18L56 50l16 6-6 10 34 40 34-40-6-10 16-6-16-32M100 106v46" {...line} />
      <circle cx="108" cy="126" r="4.5" fill={BRASS} />
      <path d="M126 84h18" {...line} strokeWidth={4} />
    </>
  ),
  tomatoes: (
    <>
      <path d="M14 92c0-42 34-62 60-56 14-6 38-6 52 0 26-6 60 14 60 56s-36 60-86 60S14 134 14 92z" fill="#ee4433" {...o} />
      <path d="M170 62c8 40-18 72-64 84 46 0 76-20 76-54 0-12-4-22-12-30z" fill="#b8261f" opacity="0.7" />
      <path d="M100 40l-34 8 16-16-30-6 34-6 8-16 12 14 36-4-20 16 24 18-30-6z" fill="#58ad45" {...o} />
      <path d="M36 88q2-20 16-28" {...line} stroke="#fff" strokeOpacity={0.7} strokeWidth={8} />
      <path d="M102 20l4-18" {...line} strokeWidth={8} />
    </>
  ),
  tornadoes: (
    <>
      <path d="M14 22c0-14 34-22 86-22s88 8 88 22c0 16-22 22-28 34s-4 16-14 26-6 18-18 28 0 18-10 28-16 16-26 14c12-10 0-22-6-32s-4-18-18-26-6-18-20-30-34-24-34-42z" fill="#a3a9bd" {...o} />
      <path d="M24 30c30 18 116 18 152 0M48 58c30 14 82 12 106-2M66 84c22 12 54 10 74-4M82 110c14 8 32 6 42-2" {...line} strokeWidth={5} stroke="#6b7390" />
      <g transform="translate(104 58) rotate(-20)">
        <path d="M-16 8v10M-6 10v9M12 10v9M20 7v10" {...line} strokeWidth={5} />
        <path d="M-22 -8h42q8 0 8 9t-8 9h-42q-6 0-6-9t6-9z" fill="#fff" {...o} strokeWidth={4} />
        <path d="M-6 -8c0 8 12 8 14 0zM12 10c0-6 8-8 14-4-1 3-3 4-6 4z" fill={INK} />
        <path d="M-24 -12c-14-4-20 4-18 12s14 8 20 2z" fill="#fff" {...o} strokeWidth={4} />
        <circle cx="-34" cy="-5" r="2.5" fill={INK} />
        <path d="M-26 -13l-2 -9M-20 -10l4 -8" {...line} strokeWidth={4} />
      </g>
    </>
  ),
  cards: (
    <g transform="rotate(-6 100 80)">
      <path d="M54 4h92q12 0 12 12v126q0 12-12 12H54q-12 0-12-12V16Q42 4 54 4z" fill="#fff" {...o} />
      <text x="60" y="38" textAnchor="middle" fontSize="30" fontWeight="800" fontFamily="var(--ff-display), system-ui, sans-serif" fill="#e23b3b">
        Q
      </text>
      <path d="M60 58c-10-8-12-12-10-16s8-3 10 2c2-5 8-6 10-2s0 8-10 16zM140 118c-10-8-12-12-10-16s8-3 10 2c2-5 8-6 10-2s0 8-10 16z" fill="#e23b3b" />
      <path d="M62 146c2-28 16-38 38-38s36 10 38 38z" fill="#e23b3b" {...o} strokeWidth={4} />
      <path d="M72 104c-6-30-4-56 28-56s34 26 28 56z" fill="#ffcf33" {...o} strokeWidth={4} />
      <path d="M80 72c0-14 40-14 40 0v14c0 16-8 26-20 26s-20-10-20-26z" fill="#f3c08f" {...o} strokeWidth={4} />
      <path d="M76 50L72 22l16 14 12-18 12 18 16-14-4 28z" fill={BRASS} {...o} strokeWidth={4} />
      <Eyes y={80} gap={20} r={6} lid="#f3c08f" look={2} />
      <path d="M94 100h12" {...line} strokeWidth={3.5} />
    </g>
  ),
  guards: (
    <Person coat="#e23b3b" bare>
      <path d="M100 116v36" {...line} strokeWidth={4} />
      <circle cx="110" cy="128" r="4.5" fill={BRASS} />
      <circle cx="110" cy="144" r="4.5" fill={BRASS} />
      <path d="M36 128q22-14 34-20l6 14-34 18zM164 128q-22-14-34-20l-6 14 34 18z" fill={BRASS} {...o} strokeWidth={4} />
      <path d="M58 76C48 20 66-14 100-14s52 34 42 90c-26 12-58 12-84 0z" fill="#2a2440" {...o} />
      <path d="M74 10c-6 14-8 30-6 44M92 2c-3 8-4 16-4 24" {...line} strokeWidth={5} stroke="#6d6494" />
      <path d="M68 78c4 30 60 30 64 0" {...line} stroke={BRASS} strokeWidth={6} />
      <path d="M94 88h12v8H94z" fill="#e39a72" />
      <path d="M88 104h24" {...line} strokeWidth={4} />
    </Person>
  ),
  cups: (
    <>
      <path d="M142 62c30-14 52 0 48 20s-30 26-56 22" {...line} strokeWidth={21} />
      <path d="M142 62c30-14 52 0 48 20s-30 26-56 22" {...line} stroke="#fff" strokeWidth={11} />
      <path d="M8 136q92 18 184 0-8 16-40 16H48q-32 0-40-16z" fill="#3a7be0" {...o} />
      <path d="M24 44h128c0 56-14 88-46 94H70C38 132 24 100 24 44z" fill="#fff" {...o} />
      <path d="M28 74q60 16 120 0l-3 16q-57 14-114 0z" fill="#3a7be0" />
      <ellipse cx="88" cy="44" rx="64" ry="16" fill="#3a7be0" {...o} />
      <ellipse cx="88" cy="46" rx="48" ry="9" fill="#cfe0fa" {...o} strokeWidth={4} />
    </>
  ),
  cubs: (
    <Beast
      fur="#ffc63f"
      light="#fff0c0"
      ears="round"
      lookUp
      behind={
        <>
          <Tube d="M140 146C180 146 188 116 172 84" fill="#ffc63f" w={11} />
          <path d="M172 90c-18-8-18-32 0-44 16 14 18 36 0 44z" fill="#a85a1c" {...o} />
        </>
      }
    >
      <path d="M88 24q4-16 12-20 2 8 10 6 6 6 2 16" fill="#a85a1c" {...o} strokeWidth={4} />
      <path d="M54 146c0-14 34-14 34 0v6H54z" fill="#ffc63f" {...o} />
      <path d="M66 142v8M76 142v8" {...thin} />
    </Beast>
  ),
  mummies: (
    <>
      <path d="M36 152c-2-30 20-46 34-50-6-10-10-24-10-40 0-34 16-52 40-52s40 18 40 52c0 16-4 30-10 40 14 4 36 20 34 50z" fill="#f2e8d0" {...o} />
      <path d="M66 36l66-14M62 88l76-20M70 104l66-18M46 124l106-24M38 142l122-26M80 152l82-18" {...line} strokeWidth={4} />
      <path d="M61 50q40 14 78-6v22q-38 14-77 4z" fill={INK} />
      <circle cx="112" cy="56" r="11" fill="#fff" />
      <circle cx="114" cy="57" r="5" fill={INK} />
      <path d="M150 128c30-6 36 14 24 26s2 26 22 20" {...line} strokeWidth={17} />
      <path d="M150 128c30-6 36 14 24 26s2 26 22 20" {...line} stroke="#f2e8d0" strokeWidth={8} />
    </>
  ),
  puppies: (
    <Beast fur="#fff8ea" light="#fff" ears="long" earFur="#8a5232" bare behind={<Tube d="M142 140c22 0 34-14 32-34" fill="#fff8ea" w={11} />}>
      <path d="M143 56c1-18-10-32-26-36-10 12-14 38 0 48 10 4 24 0 26-12z" fill="#8a5232" />
      <Eyes y={50} gap={36} r={11} look={0} down={-1} />
      <path d="M92 84h18v14q0 10-9 10t-9-10z" fill="#ff7b95" {...o} strokeWidth={4} />
      <path d="M80 80q10 10 20 0 10 10 20 0" {...line} strokeWidth={4} />
      <ellipse cx="100" cy="70" rx="11" ry="8" fill={INK} />
    </Beast>
  ),
};

/** One dish, in a box of 200 x 160. */
export function Dish({ id }: { id: DishId }) {
  return <>{DRAWN[id]}</>;
}

/** Where the rest of the portion peeks out from behind the big one: the middle of its feet. Nobody has to count, there is a flag for that. */
const HEAP: readonly (readonly [number, number])[] = [
  [24, 142], [176, 142], [60, 62], [142, 60], [100, 30],
  [-14, 146], [214, 146], [8, 98], [192, 98],
  [40, 24], [160, 22], [100, -14], [66, -30], [136, -32],
];
const SMALL = 0.58;

/** A dish and as many more of it as the number asks for. A thousand of them have to squeeze a little. `bare` leaves the flag to somebody else. */
export function Food({ food, bare }: { food: FoodView; bare?: boolean }) {
  const more = HEAP.slice(0, food.number.pile)
    .map(([x, y]) => ({ x, y }))
    .sort((a, b) => a.y - b.y);
  return (
    <>
      <g transform={more.length > 10 ? "translate(94 152) scale(.82) translate(-100 -152)" : undefined}>
        {more.map(({ x, y }) => (
          <g key={`${x}:${y}`} transform={`translate(${x} ${y}) scale(${SMALL}) translate(-100 -152)`}>
            <Dish id={food.dish.id} />
          </g>
        ))}
        <Dish id={food.dish.id} />
      </g>
      {!bare && <Flag sign={food.number.sign} />}
    </>
  );
}
