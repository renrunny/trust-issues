import { Character } from "@/components/cast/Character";
import { INK } from "@/components/cast/ink";
import { cq } from "@/hub/kit/text";

/** Along the row, up, and towards us. */
type Point = readonly [number, number, number];

/** The size of a tile: how thick, how high, how wide. */
const THICK = 0.36;
const HIGH = 2;
const WIDE = 1.04;
/** From one tile to the next. */
const STEP = 1.14;
const TONES = ["#1b1330", "#2f7de1", "#1f9d62", "#d9203f", "#7a4be0", "#e07a12", "#0f8f9c"];
const TILES = [
  [6, 4],
  [3, 5],
  [5, 2],
  [4, 6],
];

/** The camera stands to the left of the row and a little above it: how far it has turned and how far it looks down. */
const TURN = 0.62;
const TILT = 0.3;
const FAR = 7;
const ZOOM = 700;
/** Where the row begins in the picture. */
const FROM = [-22, 294] as const;

function seen([x, y, z]: Point): string {
  const across = x * Math.cos(TURN) + z * Math.sin(TURN);
  const away = x * Math.sin(TURN) - z * Math.cos(TURN);
  const up = y * Math.cos(TILT) + away * Math.sin(TILT);
  const size = ZOOM / (FAR + away * Math.cos(TILT) - y * Math.sin(TILT));
  return `${(FROM[0] + across * size).toFixed(1)} ${(FROM[1] - up * size).toFixed(1)}`;
}

const shape = (points: readonly Point[]): string => `M${points.map(seen).join("L")}Z`;

const DOTS: Record<number, ReadonlyArray<readonly [number, number]>> = {
  1: [[0, 0]],
  2: [[-1, 1], [1, -1]],
  3: [[-1, 1], [0, 0], [1, -1]],
  4: [[-1, 1], [1, 1], [-1, -1], [1, -1]],
  5: [[-1, 1], [1, 1], [0, 0], [-1, -1], [1, -1]],
  6: [[-1, 1], [1, 1], [-1, 0], [1, 0], [-1, -1], [1, -1]],
};

/** How far each tile has toppled: the last one has only just been touched, and every other one leans on the next. */
const LEANS = TILES.reduceRight<number[]>((after, _, i) => {
  if (i === TILES.length - 1) return [0.2];
  const next = after[0];
  return [next + Math.asin((STEP * Math.cos(next) - THICK) / HIGH), ...after];
}, []);

function Toppling({ i }: { i: number }) {
  const lean = LEANS[i];
  // It turns over its lower front edge.
  const at = (thick: number, high: number, wide: number): Point => {
    const t = thick - THICK;
    return [i * STEP + high * Math.sin(lean) + t * Math.cos(lean), high * Math.cos(lean) - t * Math.sin(lean), wide];
  };
  const round = (wide: number, high: number, r: number) =>
    Array.from({ length: 12 }, (_, k) => at(0, high + Math.sin((k * Math.PI) / 6) * r, wide - Math.cos((k * Math.PI) / 6) * r));
  const w = WIDE / 2;
  const line = { stroke: INK, strokeWidth: 5, strokeLinejoin: "round", strokeLinecap: "round" } as const;
  return (
    <g>
      <path d={shape([at(0, 0, w), at(0, HIGH, w), at(THICK, HIGH, w), at(THICK, 0, w)])} fill="#cfc6dd" {...line} />
      <path d={shape([at(0, HIGH, w), at(0, HIGH, -w), at(THICK, HIGH, -w), at(THICK, HIGH, w)])} fill="#e9e3f1" {...line} />
      <path d={shape([at(0, 0, w), at(0, HIGH, w), at(0, HIGH, -w), at(0, 0, -w)])} fill="#fffdf6" {...line} />
      {/* Of the last one there would be no more than a speck to see. */}
      {i < TILES.length - 1 && <path d={`M${seen(at(0, HIGH / 2, -w * 0.72))}L${seen(at(0, HIGH / 2, w * 0.72))}`} {...line} strokeWidth={4} />}
      {TILES[i].map((n, half) =>
        DOTS[n].map(([x, y]) => <path key={`${half}${x}${y}`} d={shape(round(x * 0.27, HIGH * (half ? 0.25 : 0.75) + y * 0.27, 0.115))} fill={TONES[n]} />),
      )}
    </g>
  );
}

/** Everybody at the table saw it coming, except for the egg. */
export default function Tile() {
  return (
    <div className="relative size-full overflow-hidden" style={{ containerType: "inline-size", background: "radial-gradient(75% 85% at 70% 28%, #f0f6ff, #a8c5ff 55%, #6f93e6)" }}>
      <svg viewBox="0 0 400 300" aria-hidden className="absolute inset-0 size-full">
        <path d="M-10 196Q200 178 410 190V310H-10Z" fill="#3d63c4" />
      </svg>
      <div className="absolute" style={{ left: "59%", top: "24%", fontSize: cq("40cqw") }}>
        <Character still index={6} mood="shock" />
      </div>
      <svg viewBox="0 0 400 300" aria-hidden className="absolute inset-0 size-full">
        <path d={shape([[-1, 0, 0.62], [4.7, 0, 0.62], [4.5, 0, -0.5], [-1, 0, -0.5]])} fill={INK} opacity="0.28" />
        {TILES.map((_, i) => TILES.length - 1 - i).map((i) => (
          <Toppling key={i} i={i} />
        ))}
        <path d="M196 34Q242 32 276 62M150 62Q168 48 188 48M232 14Q276 14 304 44" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" />
      </svg>
    </div>
  );
}
