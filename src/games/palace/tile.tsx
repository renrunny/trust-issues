import type { CSSProperties } from "react";
import { CardFace } from "@/components/cards/CardFace";
import { Character } from "@/components/cast/Character";
import { INK } from "@/components/cast/ink";
import { Flame, proud } from "./art";

/** Behind the wall it is evening. */
const TEETH = [-18, 44, 106, 168, 230, 292, 354] as const;

/** In widths of the figure, whatever the size of the thing itself. */
const at = (left: number, top: number, turn: number, size: number, more?: CSSProperties): CSSProperties => ({ position: "absolute", left: `${(left / size).toFixed(3)}em`, top: `${(top / size).toFixed(3)}em`, fontSize: `${size}em`, transform: `rotate(${turn}deg)`, ...more });

/** King of the castle, blindfolded, and sure that this is a good one. */
export default function Tile() {
  return (
    <div className="relative size-full overflow-hidden" style={{ containerType: "size", background: "radial-gradient(80% 90% at 66% 34%, #ffc46b, #e2679a 40%, #5a3aa8 82%)" }}>
      <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMax slice" aria-hidden className="absolute inset-0 size-full">
        <g stroke={INK} strokeWidth="6" strokeLinejoin="round">
          <path d="M22 92V44" fill="none" />
          <path d="M23 46 62 58 23 72Z" fill="#ffcc3d" />
          <path d="M-46 176 22 88 90 176Z" fill="#ff5470" />
          <path d="M-34 172H78V320H-34Z" fill="#a78bf5" />
          <path d="M10 226V206C10 196 16 191 23 191S36 196 36 206V226Z" fill="#1a1138" strokeWidth="5" />
          {TEETH.map((x) => (
            <path key={x} d={`M${x} 262V230H${x + 34}V262Z`} fill="#8f78dd" />
          ))}
          <path d="M-20 256H420V340H-20Z" fill="#8f78dd" />
        </g>
        <path d="M44 280H84M214 286H262M330 276H372" stroke="#b79bff" strokeWidth="8" strokeLinecap="round" />
      </svg>
      <div className="absolute bottom-[4%] left-1/2 text-[min(62cqw,82cqh)]" style={{ width: "1.24em", height: "1.05em", marginLeft: "-0.72em" }}>
        <span style={at(0.96, -0.13, -8, 0.24)}>
          <Flame />
        </span>
        <span style={at(1.17, -0.08, 14, 0.24)}>
          <Flame />
        </span>
        <span style={at(1.03, -0.2, 5, 0.32)}>
          <Flame />
        </span>
        <span style={at(0.96, 0.05, 11, 0.36)}>
          <CardFace card="TS" decorative />
        </span>
        <span style={at(1.23, 0.0, 8, 0.17)}>
          <Flame />
        </span>
        <Character still index={29} mood="happy" costume={proud} style={{ position: "absolute", left: 0, top: 0 }} />
      </div>
    </div>
  );
}
