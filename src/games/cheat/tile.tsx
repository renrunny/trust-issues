import { CardBack, CardFace } from "@/components/cards/CardFace";
import { FaceArt, Glove, Hose, memberOf } from "@/components/cast/Character";
import { INK } from "@/components/cast/ink";

const line = { stroke: INK, strokeWidth: 5, strokeLinejoin: "round", strokeLinecap: "round" } as const;

/** Behind their back: how each card leans. */
const HIDDEN = [
  { card: "2S", turn: 16 },
  { card: "9D", turn: 37 },
  { card: "JC", turn: 58 },
  { card: "AH", turn: 79 },
] as const;

/** One hand on the heart, the other one out of sight. */
function Liar() {
  const snake = memberOf(22);
  return (
    <svg viewBox="0 0 200 240" aria-hidden className="absolute top-[12%] left-[8%] h-[108%] overflow-visible">
      <Hose colour={snake.limb} d="M126 130Q166 136 170 112" />
      {snake.body}
      {/* Looking the other way. */}
      <g transform="translate(200 0) scale(-1 1)">
        <FaceArt member={snake} mood="sly" lively={false} />
      </g>
      <Hose colour={snake.limb} d="M74 128Q26 146 84 142" />
      <g transform="translate(94 138) rotate(66) scale(1.25)">
        <Glove x={0} y={0} />
      </g>
      <ellipse cx="100" cy="6" rx="38" ry="10" fill="none" stroke={INK} strokeWidth="15" />
      <ellipse cx="100" cy="6" rx="38" ry="10" fill="none" stroke="#ffe45c" strokeWidth="7" />
    </svg>
  );
}

/** "Two aces", said with a hand on the heart. */
export default function Tile() {
  return (
    <div className="relative size-full overflow-hidden" style={{ containerType: "inline-size", background: "radial-gradient(75% 95% at 38% 40%, #ffc46b, #ff8a3d 55%, #d9502a)" }}>
      {HIDDEN.map(({ card, turn }) => (
        <span key={card} className="absolute top-[17%] left-[50%] origin-[50%_120%] text-[23cqw]" style={{ transform: `rotate(${turn}deg)` }}>
          <CardFace card={card} decorative />
        </span>
      ))}
      <Liar />
      <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden className="absolute inset-0 size-full">
        <path d="M-60 262Q200 236 460 262V360H-60Z" fill="#7a2f1c" {...line} strokeWidth={6} />
      </svg>
      <span className="absolute top-[84%] left-[60%] rotate-[68deg] text-[20cqw]">
        <CardBack />
      </span>
    </div>
  );
}
