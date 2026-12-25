import { CardFace } from "@/components/cards/CardFace";
import { INK } from "@/components/cast/ink";
import { cq } from "@/hub/kit/text";
import { Faller } from "./art";

const line = { stroke: INK, strokeWidth: 6, strokeLinejoin: "round" } as const;

/** Flying up past them: where, at what angle and how big. */
const CARDS = [
  { card: "QH", left: 6, top: 5, turn: -15, size: 20 },
  { card: "KS", left: 74, top: 3, turn: 14, size: 20 },
] as const;

/** One of the two doors, hanging by its hinge: three boards. */
function Door() {
  return (
    <g transform="translate(76 196) rotate(12)">
      {["#f4bb74", "#e39f52", "#f0b063"].map((wood, i) => (
        <g key={wood}>
          <path d={`M-27 ${i * 40}h54v40h-54Z`} fill={wood} {...line} />
          <path d={`M-14 ${i * 40 + 14}h22M-4 ${i * 40 + 27}h18`} stroke="#b06a2c" strokeWidth="4" strokeLinecap="round" />
        </g>
      ))}
      <path d="M-13 -12h26v24h-26Z" fill="#cfc8ee" {...line} strokeWidth={5} />
    </g>
  );
}

/** Somebody said "two queens". Somebody else said "Lie!". */
export default function Tile() {
  return (
    <div className="relative size-full overflow-hidden" style={{ containerType: "inline-size", background: "#1a0f3d" }}>
      <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden className="absolute inset-0 size-full">
        <path d="M-60 -60H460V180H-60Z" fill="#a04fe0" />
        <path d="M130 -60H270L330 180H70Z" fill="#e6bdff" opacity="0.75" />
        {/* Going down, fast. */}
        <path d="M172 -20V30M228 -20V20M146 -20V52M256 -20V56" stroke="#fff" strokeWidth="7" strokeLinecap="round" opacity="0.85" />
        <path d="M-60 158H92V192H-60ZM460 158H308V192H460Z" fill="#6f3fc0" {...line} />
        <Door />
        <g transform="translate(400 0) scale(-1 1)">
          <Door />
        </g>
      </svg>
      {CARDS.map(({ card, left, top, turn, size }) => (
        <span key={card} className="absolute" style={{ left: `${left}%`, top: `${top}%`, fontSize: cq(`${size}cqw`), transform: `rotate(${turn}deg)` }}>
          <CardFace card={card} decorative />
        </span>
      ))}
      <Faller index={8} className="absolute top-[13%] left-1/2 -translate-x-1/2 rotate-6 text-[57cqw]" />
    </div>
  );
}
