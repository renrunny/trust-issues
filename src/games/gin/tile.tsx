import { CardFace } from "@/components/cards/CardFace";
import { FaceArt, Glove, Hose, memberOf } from "@/components/cast/Character";
import { INK } from "@/components/cast/ink";
import { cq } from "@/hub/kit/text";
import { GlassArt } from "./Glass";

const line = { stroke: INK, strokeWidth: 5, strokeLinejoin: "round", strokeLinecap: "round" } as const;

/** Not one card loose. */
const RUN = [
  { card: "7H", left: 3, top: 43, turn: -19 },
  { card: "8H", left: 12, top: 38, turn: -5 },
  { card: "9H", left: 21.5, top: 41, turn: 9 },
] as const;

const WHO = 20;

/** Somebody with a run in one hand and a full glass in the other. */
export default function Tile() {
  const m = memberOf(WHO);
  const { y: at, l, r } = m.arms;
  return (
    <div className="relative size-full overflow-hidden" style={{ containerType: "inline-size", background: "radial-gradient(85% 95% at 50% 20%, #a9f0d6, #3aa585 55%, #0d4a3d)" }}>
      <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden className="absolute inset-0 size-full">
        <ellipse cx="200" cy="300" rx="300" ry="82" fill="#14705a" {...line} />
        <ellipse cx="200" cy="305" rx="272" ry="70" fill="#1c8b70" />
        <g transform="translate(216 262) scale(1.3) translate(-100 -170)">
          <Hose colour={m.limb} d={`M${l} ${at}Q${l - 22} ${at + 30} ${l - 46} ${at + 16}`} />
          {m.body}
          <FaceArt member={m} mood="win" lively={false} />
          {m.over}
        </g>
        <g transform="translate(286 62) scale(1.72) rotate(7)">
          <GlassArt level={1} id="gintile" />
        </g>
        <g transform="translate(216 262) scale(1.3) translate(-100 -170)">
          <Hose colour={m.limb} d={`M${r - 6} ${at}Q${r + 26} ${at + 24} ${r + 32} ${at - 14}`} />
          <Glove x={r + 32} y={at - 22} />
        </g>
      </svg>
      {RUN.map(({ card, left, top, turn }) => (
        <span key={card} className="absolute" style={{ left: `${left}%`, top: `${top}%`, fontSize: cq("21cqw"), transform: `rotate(${turn}deg)` }}>
          <CardFace card={card} decorative />
        </span>
      ))}
      {/* The thumb goes over the cards. */}
      <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden className="absolute inset-0 size-full">
        <g transform="translate(108 246) scale(1.3)">
          <Glove x={0} y={0} flip turn={-52} />
        </g>
      </svg>
    </div>
  );
}
