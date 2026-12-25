import type { CSSProperties, ReactNode } from "react";
import { Character } from "@/components/cast/Character";
import { INK } from "@/components/cast/ink";
import { Die } from "@/games/_shared/Die";

const line = { stroke: INK, strokeWidth: 7, strokeLinejoin: "round", strokeLinecap: "round" } as const;

/** One sheet of the drawing, 400 by 300. */
function Sheet({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return (
    <svg viewBox="0 0 400 300" aria-hidden className="absolute inset-0 size-full" style={{ overflow: "visible", ...style }}>
      {children}
    </svg>
  );
}

/** A captain's cap, drawn in the box of the character who wears it. */
function Cap() {
  return (
    <svg viewBox="-24 -14 248 254" aria-hidden className="absolute top-0 left-0" style={{ width: "1.24em", height: "1.27em", overflow: "visible" }}>
      <g transform="rotate(-7 98 40)" {...line} strokeWidth={6}>
        <path d="M44 22C40 -14 74 -22 98 -22S156 -14 152 22z" fill="#fff" />
        <path d="M50 18H146V42Q98 30 50 42z" fill="#2b3a8f" />
        <path d="M52 41Q98 26 146 41Q158 56 98 54Q40 56 52 41z" fill={INK} />
        <circle cx="98" cy="8" r="11" fill="#ffcc3d" strokeWidth={5} />
      </g>
    </svg>
  );
}

/** The yacht is a die, and the captain is a rubber duck. Both float. */
export default function Tile() {
  return (
    <div className="relative size-full overflow-hidden" style={{ containerType: "inline-size", background: "linear-gradient(#0d8f9c, #5fe3d0 72%)" }}>
      <Sheet>
        <circle cx="354" cy="58" r="30" fill="#ffcc3d" {...line} />
        <path d="M-100 232Q-50 208 0 232T100 232T200 232T300 232T400 232T500 232V310H-100z" fill="#12a5a5" {...line} />
      </Sheet>
      <div className="absolute inset-0" style={{ transform: "rotate(-5deg)", transformOrigin: "48% 80%" }}>
        <Sheet>
          <path d="M142 160V14" fill="none" {...line} strokeWidth={13} />
          <path d="M142 160V18" fill="none" stroke="#d98a45" strokeWidth={5} />
          <path d="M132 26C112 78 76 116 34 138H132z" fill="#fffdf6" {...line} />
          <path d="M108 78C98 94 86 107 72 118H132V78z" fill="#ff5470" {...line} strokeWidth={5} />
          <path d="M147 12L184 24L147 38z" fill="#ffcc3d" {...line} strokeWidth={5} />
        </Sheet>
        <div className="absolute top-[6%] left-[35%] text-[41cqw] leading-none">
          {/* Without the shadow it would throw on the floor. */}
          <Character still index={21} mood="wave" style={{ clipPath: "inset(-20% -20% 11% -20%)" }} />
          <Cap />
        </div>
        <div className="absolute top-[45%] left-[27%] text-[43cqw] leading-none">
          <Die value={5} decorative style={{ display: "block" }} />
        </div>
      </div>
      <Sheet>
        <path d="M-10 268Q28 244 66 268T142 268T218 268T294 268T370 268T446 268V310H-10z" fill="#0b6f80" {...line} />
        <path d="M18 289q14 -10 28 0M172 289q14 -10 28 0M324 289q14 -10 28 0" fill="none" stroke="#5fe3d0" strokeWidth="5" strokeLinecap="round" />
      </Sheet>
    </div>
  );
}
