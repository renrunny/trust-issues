/** One blob, drawn from its number. No state and no effects, so it can stand anywhere: phones, frames, the box art. */

import type { CSSProperties } from "react";
import { drawing, OUTLINE, type BlobId } from "./blobs";

export const DOUGH = "#f4b266";
const INK = "#22143f";
const HAT_BLUE = "#4f6bd8";

/**
 * Fills its box and keeps its proportions, standing on the bottom edge. Give
 * the box a size; 90 points is the smallest at which two people still agree
 * on what they are looking at.
 */
export function Blob({ id, className, style, title }: { id: BlobId; className?: string; style?: CSSProperties; /** For screen readers: its name, if it has one. */ title?: string }) {
  const b = drawing(id);
  // Every blob is shown at nearly the same scale, so that long legs look long.
  const side = Math.max(96, b.box.w, b.box.h);
  const view = `${b.box.x + b.box.w / 2 - side / 2} ${b.box.y + b.box.h / 2 - side / 2} ${side} ${side}`;
  const soft = { strokeLinecap: "round", strokeLinejoin: "round" } as const;
  return (
    <svg viewBox={view} className={className} style={style} role={title ? "img" : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      <g stroke={INK} {...soft}>
        {b.base.map((s, i) => (
          <path key={i} d={s.d} fill={s.w ? "none" : INK} strokeWidth={s.w + OUTLINE * 2} />
        ))}
      </g>
      <g stroke={DOUGH} {...soft}>
        {b.base.map((s, i) => (
          <path key={i} d={s.d} fill={s.w ? "none" : DOUGH} strokeWidth={s.w} />
        ))}
      </g>
      <g stroke={INK} fill="none" {...soft}>
        {b.ink.map((s, i) => (
          <path key={i} d={s.d} strokeWidth={s.w} />
        ))}
      </g>
      {b.over.map((s, i) => (
        <g key={i} {...soft}>
          <path d={s.d} fill={s.w ? "none" : DOUGH} stroke={INK} strokeWidth={s.w + 7} />
          <path d={s.d} fill={s.w ? "none" : DOUGH} stroke={DOUGH} strokeWidth={s.w} />
        </g>
      ))}
      {b.dark.map((d, i) => (
        <path key={i} d={d} fill={INK} />
      ))}
      {b.eye && <circle cx={b.eye.x} cy={b.eye.y} r={3.9} fill={INK} />}
      {b.hat && <path d={b.hat} fill={HAT_BLUE} stroke={INK} strokeWidth={OUTLINE} {...soft} />}
    </svg>
  );
}
