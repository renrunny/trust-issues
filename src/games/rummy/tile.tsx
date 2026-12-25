import type { Card } from "@/cards/cards";
import { CardFace } from "@/components/cards/CardFace";
import { FaceArt, Glove, Hose, type Mood } from "@/components/cast/Character";
import { line } from "@/components/cast/ink";
import { cq } from "@/hub/kit/text";

const LIMB = "#ff7b8f";
/** Where the feet and hands are, at two moments of a run. Drawn on a card of 200 by 280. */
const STRIDES = [
  { back: "M64 262Q62 312 22 320", heel: [18, 322, 74], front: "M132 262Q182 288 176 338", toe: [176, 344, 0], arm: "M190 150Q240 164 238 116", hand: [238, 106, 8], rear: "M14 150Q-34 160-34 206", fist: [-34, 212, 190] },
  { back: "M70 262Q48 300 44 336", heel: [42, 342, 30], front: "M130 262Q170 278 172 326", toe: [174, 332, -18], arm: "M190 160Q236 190 254 150", hand: [258, 142, 24], rear: "M12 146Q-24 138-44 176", fist: [-46, 182, 200] },
] as const;

function Shoe({ at: [x, y, turn] }: { at: readonly [number, number, number] }) {
  return <path d="M-19 14c-5-16 3-31 19-30 13 1 17 9 28 12 13 3 20 8 20 18z" fill="#ffcc3d" {...line} strokeWidth={6} transform={`translate(${x} ${y}) rotate(${turn})`} />;
}

/** A card with legs, and a face where its heart is. */
function Runner({ card, stride, mood, x, y, lean }: { card: Card; stride: 0 | 1; mood: Mood; x: number; y: number; lean: number }) {
  const { back, heel, front, toe, arm, hand, rear, fist } = STRIDES[stride];
  return (
    <div className="absolute h-[1.4em] w-[1em] text-[25.5cqw]" style={{ left: cq(`${x}cqw`), top: cq(`${y}cqw`), transform: `rotate(${lean}deg)` }}>
      <svg viewBox="0 0 200 280" aria-hidden className="absolute inset-0 size-full overflow-visible">
        <Hose colour={LIMB} d={rear} />
        <Glove x={fist[0]} y={fist[1]} turn={fist[2]} />
        <Hose colour={LIMB} d={back} />
        <Shoe at={heel} />
        <Hose colour={LIMB} d={front} />
        <Shoe at={toe} />
        <Hose colour={LIMB} d={arm} />
        <Glove x={hand[0]} y={hand[1]} turn={hand[2]} />
      </svg>
      <CardFace card={card} decorative className="relative" />
      <svg viewBox="0 0 200 280" aria-hidden className="absolute inset-0 size-full overflow-visible">
        <FaceArt member={{ face: { x: 128, y: 186, s: 1.05 }, limb: LIMB }} mood={mood} lively={false} />
      </svg>
    </div>
  );
}

/** Three in a row, and all of them hearts: that is a run. */
export default function Tile() {
  return (
    <div className="relative size-full overflow-hidden" style={{ containerType: "inline-size", background: "radial-gradient(90% 80% at 50% 30%, #7fdcff, #2b83d6 90%)" }}>
      <svg viewBox="0 0 400 300" aria-hidden className="absolute inset-0 size-full">
        <path d="M-10 250Q200 230 410 250V310H-10Z" fill="#ff8a5c" {...line} strokeWidth={7} />
        <path d="M-10 283Q200 263 410 283" fill="none" stroke="#fff8ec" strokeWidth={5} strokeDasharray="34 20" />
        <g stroke="#fff" strokeWidth={7} strokeLinecap="round" opacity={0.75}>
          <path d="M4 34h52M-4 62h34M66 20h30" />
        </g>
        <g fill="#fff8ec" {...line} strokeWidth={6}>
          <path d="M10 250c-14 0-16-18-3-20 1-13 20-14 24-3 14-3 18 14 7 19-6 6-20 7-28 4z" />
        </g>
      </svg>
      <Runner card="5H" stride={0} mood="shock" x={7} y={20} lean={9} />
      <Runner card="6H" stride={1} mood="happy" x={37} y={13.5} lean={6} />
      <Runner card="7H" stride={0} mood="win" x={67} y={19} lean={9} />
    </div>
  );
}
