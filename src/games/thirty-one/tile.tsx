import { CardFace } from "@/components/cards/CardFace";
import { INK } from "@/components/cast/ink";
import { Fist } from "./art";

const CARDS = [
  { card: "KH", left: 5.5, top: 28, turn: -22 },
  { card: "AH", left: 22, top: 5, turn: -7 },
  { card: "QH", left: 45.5, top: 3, turn: 11 },
];

/** Somebody knocks so hard that the whole hand jumps. It was a 31, too. */
export default function Tile() {
  return (
    <div className="relative size-full overflow-hidden" style={{ containerType: "inline-size", background: "radial-gradient(75% 95% at 66% 78%, #d9c9ff, #8a68ee 42%, #40299a)" }}>
      <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 size-full" aria-hidden>
        <path d="M-10 232Q200 216 410 232V310H-10z" fill="#ff9f45" stroke={INK} strokeWidth="7" />
        <path d="M-10 274Q200 258 410 274V310H-10z" fill="#c9622a" stroke={INK} strokeWidth="5" />
        {/* The bang, all round the knuckles. */}
        <path d="M268 172l14 26 34-26-2 30 48-10-22 28 40 14-42 12 24 22-46-4-8 22-34-18-28 20-10-24-46 8 20-26-42-10 40-14-26-26 46 6z" fill="#ffe14d" stroke={INK} strokeWidth="6" strokeLinejoin="round" />
      </svg>
      {CARDS.map(({ card, left, top, turn }) => (
        <div key={card} className="absolute text-[23cqw]" style={{ left: `${left}%`, top: `${top}%`, transform: `rotate(${turn}deg)` }}>
          <CardFace card={card} decorative />
        </div>
      ))}
      <Fist arm={90} className="absolute right-[13.5%] bottom-[18%] origin-bottom rotate-[20deg] text-[41cqw]" />
    </div>
  );
}
