import { CardFace } from "@/components/cards/CardFace";
import { Character } from "@/components/cast/Character";
import { INK } from "@/components/cast/ink";
import { Cloth } from "./art";

const line = { stroke: INK, strokeWidth: 6, strokeLinejoin: "round", strokeLinecap: "round" } as const;

/** Somebody has just sunk a king, which counts nothing. The ball never even got a turn. */
export default function Tile() {
  return (
    <div className="relative size-full overflow-hidden" style={{ containerType: "inline-size", background: "linear-gradient(#8fd6ff, #d6f1ff 60%)" }}>
      <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden className="absolute inset-0 size-full">
        <path d="M-80 176C20 116 130 104 250 118S440 150 480 172V460H-80Z" fill="#37a866" {...line} />
        <path d="M-80 236C40 172 190 160 300 176S440 206 480 230V460H-80Z" fill="#5fd38d" />
        <path d="M118 226V6" {...line} strokeWidth={17} />
        <path d="M118 226V6" {...line} stroke="#fff" strokeWidth={6} />
        <g transform="translate(118 14) scale(1.75)">
          <Cloth words="0" red />
        </g>
        <ellipse cx="134" cy="240" rx="98" ry="27" fill={INK} />
      </svg>
      {/* The card stands in the hole: the green in front of it hides its lower half. */}
      <span className="absolute top-[34%] left-[17%] -rotate-6 text-[33cqw]">
        <CardFace card="KH" decorative />
      </span>
      <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden className="absolute inset-0 size-full">
        <path d="M36 240C38 276 230 276 232 240C300 250 480 240 480 240V460H-80V240C-20 246 36 240 36 240Z" fill="#5fd38d" />
        <path d="M36 240C38 276 230 276 232 240" fill="none" {...line} />
        <ellipse cx="206" cy="289" rx="20" ry="5" fill="#22143f" opacity="0.25" />
        <circle cx="203" cy="275" r="14" fill="#fff" stroke={INK} strokeWidth="5" />
      </svg>
      <div className="absolute right-[-3%] bottom-[-3%] text-[48cqw]">
        <Character still index={14} mood="shock" flip />
      </div>
    </div>
  );
}
