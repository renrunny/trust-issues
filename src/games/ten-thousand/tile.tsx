import { Character } from "@/components/cast/Character";
import { INK } from "@/components/cast/ink";
import { Die } from "@/games/_shared/Die";
import { cq } from "@/hub/kit/text";
import { Flame } from "./art";

/** Bottom row first. All ones and fives: that is what makes them so hot. */
const DICE = [
  { value: 5, left: 3, bottom: 7, turn: -5 },
  { value: 1, left: 21, bottom: 5, turn: 4 },
  { value: 5, left: 39, bottom: 7, turn: -3 },
  { value: 1, left: 12, bottom: 29, turn: 8 },
  { value: 5, left: 30.5, bottom: 28.5, turn: -7 },
  { value: 1, left: 21, bottom: 52, turn: -4 },
];

const FIRE = [
  { left: -5, bottom: 12, size: 30, turn: -10 },
  { left: 39, bottom: 14, size: 28, turn: 12 },
  { left: 1, bottom: 34, size: 34, turn: -6 },
  { left: 29, bottom: 34, size: 34, turn: 8 },
  { left: 11, bottom: 46, size: 42, turn: 0 },
];

/** Six dice on fire, and the one who should never have come near them. */
export default function Tile() {
  return (
    <div className="relative size-full overflow-hidden" style={{ containerType: "inline-size", background: "radial-gradient(80% 105% at 32% 62%, #ffb52e, #d9561f 38%, #7a2350 68%, #3a1a5c)" }}>
      <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 size-full" aria-hidden>
        <path d="M-10 262Q200 248 410 262V310H-10z" fill="#5a2140" stroke={INK} strokeWidth="6" />
        {/* It is melting already. */}
        <path d="M236 284c4-12 26-10 40-13 22-4 58-4 78 1 16 3 34 4 32 13-3 10-30 9-46 9-26 1-62 2-84-1-10-1-22-2-20-9z" fill="#8fdcff" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
        <path d="M262 281c10-4 26-5 40-5" fill="none" stroke="#fff" strokeOpacity="0.8" strokeWidth="5" strokeLinecap="round" />
      </svg>
      {FIRE.map((f, i) => (
        <span key={i} className="absolute leading-none" style={{ left: `${f.left}%`, bottom: `${f.bottom}%`, fontSize: cq(`${f.size}cqw`), transform: `rotate(${f.turn}deg)` }}>
          <Flame style={{ display: "block" }} />
        </span>
      ))}
      {DICE.map((d, i) => (
        <span key={i} className="absolute text-[17.5cqw] leading-none" style={{ left: `${d.left}%`, bottom: `${d.bottom}%`, transform: `rotate(${d.turn}deg)` }}>
          <Die decorative value={d.value} style={{ display: "block" }} />
        </span>
      ))}
      <div className="absolute right-[-3%] bottom-[5%] rotate-6 text-[46cqw] leading-none">
        <Character still index={29} mood="shock" />
      </div>
    </div>
  );
}
