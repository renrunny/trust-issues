import { FaceArt, memberOf } from "@/components/cast/Character";
import { INK } from "@/components/cast/ink";
import { Hand } from "./hand";
import { Plate } from "./plates";

const ink = { stroke: INK, strokeWidth: 6, strokeLinejoin: "round", strokeLinecap: "round" } as const;

/** Where the table starts, and how big the two of them are behind it. */
const EDGE = 226;
const K = 1.72;
/** Plates, a little crooked. */
const TOWER = [0, 4, -4, 3, 8, 3, -4, 5, 10];

/** Box art: two people who both know that it was one finger too many, and one of them is about to help. */
export default function Tile() {
  return (
    <svg viewBox="0 0 400 300" className="size-full" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <rect width="400" height="300" fill="#3b2a4d" />
      <g fill="#46335c">
        {[14, 82, 150, 218, 286, 354].map((x) => (
          <rect key={x} x={x} width="28" height="230" />
        ))}
      </g>
      <Somebody index={1} x={60} way={1} />
      <Somebody index={5} x={348} way={-1} />
      <rect y={EDGE} width="400" height="90" fill="#fff1d6" />
      <path d={`M-10 ${EDGE}H410`} {...ink} />
      <path d="M-10 276H410" stroke="#e3c79c" strokeWidth="6" />
      <g transform="translate(196 264) scale(.92)">
        <ellipse cy="5" rx="66" ry="11" fill={INK} opacity="0.16" />
        {TOWER.map((x, i) => (
          <g key={i} transform={`translate(${x} ${-(i + 1) * 16}) rotate(${x * 0.45})`}>
            <Plate th={16} i={i} patched={i === 5 || i === 7} top={i === TOWER.length - 1} />
          </g>
        ))}
      </g>
      {/* One finger, on its way up */}
      <path d="M420 284Q318 312 302 254" fill="none" {...ink} strokeWidth="26" />
      <path d="M420 284Q318 312 302 254" fill="none" stroke={memberOf(5).limb} strokeWidth="14" strokeLinecap="round" />
      <g transform="translate(308 216) rotate(12) scale(-1.3 1.3)">
        <Hand n={1} />
      </g>
    </svg>
  );
}

/** Up to the chest behind the table, half out of the picture, with an eye on the other one. */
function Somebody({ index, x, way }: { index: number; x: number; way: 1 | -1 }) {
  const m = memberOf(index);
  return (
    <g transform={`translate(${x} ${EDGE}) scale(${way * K} ${K}) translate(-100 -176)`}>
      {m.body}
      <FaceArt member={m} mood="sly" lively={false} />
      {m.over}
    </g>
  );
}
