import { CardFace } from "@/components/cards/CardFace";
import { memberOf } from "@/components/cast/Character";
import { INK } from "@/components/cast/ink";
import { Bucked } from "./art";

/** The floor. */
const PLANKS = [48, 118, 188, 258, 328] as const;

/** Stayed in with one jack too few. The cactus should have known. */
export default function Tile() {
  return (
    <div className="relative size-full overflow-hidden" style={{ containerType: "size", background: "radial-gradient(75% 90% at 45% 38%, #ffd27a, #ff9447 52%, #c4522a)" }}>
      <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden className="absolute inset-0 size-full">
        <g stroke="#fff" strokeWidth="26" opacity="0.16">
          <path d="M170 150-40-60M170 150 60-120M170 150 200-120M170 150 340-100M170 150 480-20M170 150 520 130M170 150-120 80" />
        </g>
        <path d="M-60 236H460V360H-60Z" fill="#8a4522" stroke={INK} strokeWidth="6" />
        <path d={PLANKS.map((x) => `M${x} 240 ${x - (200 - x) * 0.4} 310`).join("")} stroke="#5d2a12" strokeWidth="5" fill="none" />
      </svg>
      <span className="absolute top-[7%] right-[24%] rotate-[-14deg] text-[min(21cqw,28cqh)]">
        <CardFace card="JH" decorative />
      </span>
      <span className="absolute top-[12%] right-[4%] rotate-[17deg] text-[min(21cqw,28cqh)]">
        <CardFace card="JD" decorative />
      </span>
      <Bucked still members={[memberOf(3)]} className="absolute bottom-[1%] left-[2%] text-[min(86cqw,112cqh)]" />
    </div>
  );
}
