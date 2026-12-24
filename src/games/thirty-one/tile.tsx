import { CardFace } from "@/components/cards/CardFace";
import { INK } from "@/components/cast/ink";
import { Fist } from "./art";

const CARDS = [
  { card: "KH", left: 2, top: 26, turn: -27 },
  { card: "AH", left: 21, top: 5, turn: -9 },
  { card: "QH", left: 45, top: 3, turn: 14 },
];

/** Somebody knocks so hard that the whole hand jumps. It was a 31, too. */
export default function Tile() {
  return (
    <div className="relative size-full overflow-hidden" style={{ containerType: "inline-size", background: "radial-gradient(70% 90% at 60% 62%, #c3b0ff, #7a5ce0 45%, #3b2590)" }}>
      <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 size-full" aria-hidden>
        {/* The bang, all round the knuckles. */}
        <g fill="#ffcc3d" stroke={INK} strokeWidth="5" strokeLinejoin="round">
          <path d="M262 150l22 46 38-38-6 52 60-14-40 40H176l-38-32 52 4-22-50 48 36z" />
        </g>
        <path d="M-10 236Q200 222 410 236V310H-10z" fill="#e8843c" stroke={INK} strokeWidth="6" />
        <path d="M-10 262Q200 248 410 262V310H-10z" fill="#b9582a" />
      </svg>
      {CARDS.map(({ card, left, top, turn }) => (
        <div key={card} className="absolute text-[23cqw]" style={{ left: `${left}%`, top: `${top}%`, transform: `rotate(${turn}deg)` }}>
          <CardFace card={card} decorative />
        </div>
      ))}
      <Fist arm={90} className="absolute right-[13%] bottom-[17%] origin-bottom rotate-[24deg] text-[44cqw]" />
    </div>
  );
}
