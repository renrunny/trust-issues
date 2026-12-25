import { FaceArt, Glove, memberOf } from "@/components/cast/Character";
import { INK } from "@/components/cast/ink";
import { FlatChip } from "./chips";

const line = { stroke: INK, strokeWidth: 5, strokeLinejoin: "round", strokeLinecap: "round" } as const;

const duck = memberOf(21);

/** The wall: where each tower stands, its colour, and how many chips stick up into the picture. */
const TOWERS = [
  [44, "#ff5470", "#fff", 7],
  [356, "#ffcc3d", "#fff", 7],
  [122, "#fffdf6", "#7a5cff", 5],
  [278, "#62d2ff", "#fff", 5],
  [200, "#9d8cff", "#fff", 4],
  [84, "#ffcc3d", "#fff", 3],
  [162, "#ff5470", "#fff", 2],
  [240, "#fffdf6", "#7a5cff", 2],
  [318, "#9d8cff", "#fff", 3],
] as const;

/** One side of the sunglasses, and the card that can be seen in it. */
function Lens({ side, rank }: { side: -1 | 1; rank: string }) {
  return (
    <g transform={`translate(${side * 22} -3)`}>
      <path d="M-20-17Q0-21 20-17Q23-15 21 4Q17 20 0 20T-21 4Q-23-15-20-17Z" fill="#171029" {...line} strokeWidth={4} />
      <g transform={`rotate(${side * 7})`}>
        <rect x="-11" y="-14" width="22" height="29" rx="3.5" fill="#fffdf6" />
        <text y="10" textAnchor="middle" fontSize="27" fontWeight="800" fontFamily="var(--ff-display), 'Arial Black', system-ui, sans-serif" fill="#d9203f">
          {rank}
        </text>
      </g>
      <path d="M-16-10L-10-16M13 13L19 5" stroke="#fff" strokeOpacity="0.6" strokeWidth="3.5" strokeLinecap="round" />
    </g>
  );
}

/** Nobody can read his face behind those glasses. His cards, on the other hand: a seven and a two. */
export default function Tile() {
  return (
    <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMax slice" className="block size-full" style={{ background: "#0f5a3c" }} aria-hidden>
      <rect x="-200" y="-200" width="800" height="700" fill="#17885a" />
      <circle cx="200" cy="120" r="170" fill="#37c978" opacity="0.6" />
      <circle cx="200" cy="120" r="118" fill="#a5f5b8" opacity="0.45" />
      <g transform="translate(200 116) scale(1.95) translate(-98 -78)">
        {duck.body}
        <FaceArt member={duck} mood="shock" lively={false} />
        <g transform="translate(98 77) rotate(-3)">
          <path d="M-42-10L-54-14M42-10L54-14" {...line} strokeWidth={6} />
          <path d="M-8-10Q0-15 8-10" fill="none" {...line} strokeWidth={6} />
          <Lens side={-1} rank="7" />
          <Lens side={1} rank="2" />
        </g>
      </g>
      <g fill="#62d2ff" {...line}>
        <path d="M331 38c14 18 15 34 0 36s-17-16 0-36z" />
        <path d="M66 62c12 15 13 28 0 30s-14-13 0-30z" />
        <path d="M357 98c10 12 11 23 0 25s-12-11 0-25z" />
      </g>
      {TOWERS.map(([x, tone, mark, count], i) => (
        <g key={x} transform={`translate(${x} ${i < 5 ? 286 : 318}) scale(2.15)`}>
          {Array.from({ length: count + 2 }, (_, k) => (
            <FlatChip key={k} x={0} y={-k * 7.4 + 8} tone={tone} mark={mark} />
          ))}
        </g>
      ))}
      <g transform="translate(100 196) scale(1.7)">
        <Glove x={0} y={0} turn={-14} flip />
      </g>
      <g transform="translate(300 196) scale(1.7)">
        <Glove x={0} y={0} turn={14} />
      </g>
    </svg>
  );
}
