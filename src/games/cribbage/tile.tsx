import { CardFace } from "@/components/cards/CardFace";
import { FaceArt, Glove, Hose, memberOf, type Mood } from "@/components/cast/Character";
import { INK } from "@/components/cast/ink";
import { cq } from "@/hub/kit/text";
import { Skunk } from "./Skunk";

const line = { stroke: INK, strokeWidth: 5, strokeLinejoin: "round", strokeLinecap: "round" } as const;

/** Fifteen, for two, in the hands of whoever is ahead. */
const CARDS = [
  { card: "JC", left: 42, top: 2.5, turn: -12 },
  { card: "5H", left: 79.5, top: 3, turn: 11 },
] as const;

/** Somebody who is a peg from the waist down, on their way to the next hole. */
function Racer({ index, mood, colour, x, y, size, arms }: { index: number; mood: Mood; colour: string; x: number; y: number; size: number; arms: "up" | "wide" }) {
  const m = memberOf(index);
  const foot = m.legs?.y ?? 170;
  const { y: at, l, r } = m.arms;
  return (
    <g transform={`translate(${x} ${y}) scale(${size}) translate(-100 ${-foot - 62})`}>
      <path d={`M80 ${foot - 14}H120L108 ${foot + 66}H92Z`} fill={colour} {...line} />
      <path d={`M91 ${foot + 4}L97 ${foot + 54}`} stroke="#fff" strokeWidth="6" strokeLinecap="round" opacity="0.6" />
      {arms === "up" ? (
        <>
          <Hose colour={m.limb} d={`M${l} ${at}Q${l - 40} ${at - 10} ${l - 34} ${at - 58}`} />
          <Hose colour={m.limb} d={`M${r} ${at}Q${r + 40} ${at - 10} ${r + 34} ${at - 58}`} />
        </>
      ) : (
        <>
          <Hose colour={m.limb} d={`M${l} ${at}Q${l - 30} ${at + 24} ${l - 46} ${at - 6}`} />
          <Hose colour={m.limb} d={`M${r} ${at}Q${r + 30} ${at + 24} ${r + 46} ${at - 6}`} />
        </>
      )}
      {m.body}
      <FaceArt member={m} mood={mood} lively={false} />
      {m.over}
      {arms === "up" ? (
        <>
          <Glove x={l - 36} y={at - 66} flip />
          <Glove x={r + 32} y={at - 66} />
        </>
      ) : (
        <>
          <Glove x={l - 52} y={at - 10} flip turn={-30} />
          <Glove x={r + 48} y={at - 10} turn={30} />
        </>
      )}
    </g>
  );
}

const holes = (y: number, from: number, step: number, rx: number) =>
  Array.from({ length: 12 }, (_, i) => <ellipse key={i} cx={from + i * step + (i > 4 ? 12 : 0) + (i > 9 ? 12 : 0)} cy={y} rx={rx} ry={rx * 0.5} />);

/** Two pegs and a skunk, on the last few holes of the board. */
export default function Tile() {
  return (
    <div className="relative size-full overflow-hidden" style={{ containerType: "inline-size", background: "radial-gradient(80% 95% at 50% 22%, #ffd48a, #d98a3a 55%, #7d4214)" }}>
      {CARDS.map(({ card, left, top, turn }) => (
        <span key={card} className="absolute" style={{ left: `${left}%`, top: `${top}%`, fontSize: cq("18.5cqw"), transform: `rotate(${turn}deg)` }}>
          <CardFace card={card} decorative />
        </span>
      ))}
      <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden className="absolute inset-0 size-full">
        <path d="M-60 192H460V330H-60Z" fill="#e8ad62" {...line} />
        <path d="M-60 274H460V330H-60Z" fill="#9b5a22" {...line} />
        <g fill="none" stroke="#a8682a" strokeWidth="4" opacity="0.5" strokeLinecap="round">
          <path d="M-20 201Q120 206 220 200T420 203M-20 266Q110 260 230 267T420 263" />
        </g>
        <path d="M-60 215H96" stroke="#35a7ff" strokeWidth="13" />
        <path d="M-60 248H272" stroke="#ff5a3c" strokeWidth="15" />
        <g fill="#4a240c">
          {holes(215, -8, 34, 7)}
          {holes(248, -22, 37, 8.5)}
        </g>
        <Racer index={2} mood="shock" colour="#35a7ff" x={98} y={216} size={0.78} arms="wide" />
        <Racer index={0} mood="win" colour="#ff5a3c" x={272} y={250} size={0.98} arms="up" />
        <Skunk x={34} y={228} size={2.6} />
      </svg>
    </div>
  );
}
