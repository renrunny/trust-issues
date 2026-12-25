/** Grandma's plates: whole, mended, and in pieces. */

import { memo } from "react";
import { INK } from "@/components/cast/ink";
import { crooked, PLATE, thickness } from "./stage";

const BLUE = "#6db4dc";
const thin = { fill: "none", stroke: INK, strokeWidth: 3.2, strokeLinejoin: "round", strokeLinecap: "round" } as const;

/** What has been done to a plate to keep it going. `i` makes each one its own kind of sorry. */
function Mending({ i, th }: { i: number; th: number }) {
  const { rx } = PLATE;
  const s = Math.min(1, th / 15);
  const kind = i % 3;
  return (
    <g>
      <path d={`M${-34 + (i % 4) * 9} ${5 * s}l5 ${3 * s}l-4 ${3.5 * s}l7 ${4 * s}`} {...thin} strokeWidth="2.6" />
      {kind !== 1 && (
        <g transform={`translate(${kind ? 30 : -4} ${9 * s}) rotate(${kind ? -14 : 9}) scale(1 ${s})`}>
          <rect x="-15" y="-7" width="30" height="14" fill="#e9c884" stroke={INK} strokeWidth="2.6" strokeLinejoin="round" />
        </g>
      )}
      {kind === 1 && (
        <g fill="none" strokeLinecap="round" transform={`translate(${rx - 5} 3) scale(1 ${Math.max(0.6, s)})`}>
          <path d="M0 -4c24 -9 28 14 2 13" stroke={INK} strokeWidth="11" />
          <path d="M0 -4c24 -9 28 14 2 13" stroke="#fff" strokeWidth="4.5" />
        </g>
      )}
    </g>
  );
}

/** One plate, its rim around (0, 0). `th` is how much of it can be seen under the next one. */
export function Plate({ th = 15, patched, i = 0, top = true }: { th?: number; patched?: boolean; i?: number; top?: boolean }) {
  const { rx, ry } = PLATE;
  const w = Math.max(2.6, Math.min(4.6, th * 0.3));
  return (
    <g>
      <path d={`M${-rx} 0A${rx} ${ry} 0 0 1 ${rx} 0Q${rx - 4} ${ry * 0.9} ${rx * 0.52} ${ry + th * 0.42}Q0 ${ry + th * 0.72} ${-rx * 0.52} ${ry + th * 0.42}Q${-rx + 4} ${ry * 0.9} ${-rx} 0z`} fill="#fff" stroke={INK} strokeWidth={w} strokeLinejoin="round" />
      <path d={`M${-rx + 5} 2.5A${rx - 5} ${ry - 1} 0 0 0 ${rx - 5} 2.5`} fill="none" stroke={BLUE} strokeWidth={Math.max(2.4, th * 0.3)} strokeLinecap="round" />
      {top && (
        <>
          <ellipse rx={rx - 3} ry={ry - 2} fill="#fff" />
          <ellipse rx={rx - 7} ry={ry - 3.4} fill="none" stroke={BLUE} strokeWidth="3.6" />
          <ellipse cy="1" rx={rx - 24} ry={ry - 7.4} fill="#eef3fa" />
          <ellipse rx={rx} ry={ry} fill="none" stroke={INK} strokeWidth={w} />
        </>
      )}
      {patched && <Mending i={i} th={th} />}
    </g>
  );
}

/** The whole tower on its foot at (0, 0). The top `patched` plates have a past. */
export const Tower = memo(function Tower({ plates, patched }: { plates: number; patched: number }) {
  const th = thickness(plates);
  return (
    <svg viewBox="0 0 16 16" className="forty-prop" aria-hidden>
      {plates > 0 && <ellipse cy="4" rx="66" ry="11" fill={INK} opacity="0.16" />}
      {Array.from({ length: plates }, (_, i) => (
        <g key={i} transform={`translate(${crooked(i)} ${-(i + 1) * th + 2}) rotate(${crooked(i) * 0.35})`}>
          <Plate th={th} patched={i >= plates - patched} i={i} top={i === plates - 1} />
        </g>
      ))}
    </svg>
  );
});

/** What is left of one. */
export const SHARDS = ["M-14 -5L6 -9L12 5L-8 8z", "M-8 -8L10 -4L4 9z", "M-10 0L2 -9L11 2L-2 8z", "M-7 -6L8 -7L9 6z", "M-9 -3L4 -8L7 5L-6 7z"] as const;
