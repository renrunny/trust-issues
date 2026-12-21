/** The Rat, drawn to match the cast. Sizes with the font: 1.3em wide, 1em tall. */

import type { CSSProperties } from "react";
import { INK } from "./members";

const line = { stroke: INK, strokeWidth: 5, strokeLinejoin: "round", strokeLinecap: "round" } as const;

export function Rat({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <svg viewBox="0 0 208 160" aria-hidden className={className} style={{ width: "1.3em", height: "1em", display: "inline-block", overflow: "visible", ...style }}>
      <ellipse cx="104" cy="152" rx="76" ry="7" fill="#000" opacity="0.32" />
      <path d="M168 128c26 6 34-10 24-24s-4-30 12-28" fill="none" {...line} strokeWidth={15} />
      <path d="M168 128c26 6 34-10 24-24s-4-30 12-28" fill="none" {...line} stroke="#ff9db0" strokeWidth={6} />
      {/* A trench coat, collar up. */}
      <path d="M40 146c-4-46 20-78 66-78s76 30 72 78z" fill="#a9a3c9" {...line} />
      <path d="M128 72c30 8 48 34 46 74h-26c8-30 2-54-20-74z" fill="#6d6697" opacity=".55" />
      <path d="M66 146c-2-26 6-44 18-56l22 18 20-20c14 14 20 32 18 58z" fill="#d8a860" {...line} />
      <path d="M105 108v38" {...line} />
      <circle cx="117" cy="122" r="3.6" fill={INK} />
      <circle cx="117" cy="136" r="3.6" fill={INK} />
      {/* Ears, head, a hat pulled low. */}
      <circle cx="54" cy="44" r="20" fill="#a9a3c9" {...line} />
      <circle cx="54" cy="44" r="10" fill="#ff9db0" />
      <circle cx="136" cy="40" r="20" fill="#a9a3c9" {...line} />
      <circle cx="136" cy="40" r="10" fill="#ff9db0" />
      <path d="M94 36c30 0 46 18 44 40-2 20-24 28-50 28-28 0-60-8-76-18-6-4-6-10 0-14 14-8 28-10 38-18s24-18 44-18z" fill="#c3bedd" {...line} />
      <circle cx="13" cy="79" r="8.5" fill="#ff5470" {...line} strokeWidth={4} />
      <path d="M34 92c12 6 24 6 32 0" fill="none" {...line} strokeWidth={4.5} />
      <path d="M46 93v9h9v-7" fill="#fff" {...line} strokeWidth={3.5} />
      <g>
        <ellipse cx="74" cy="64" rx="11" ry="12" fill="#fff" {...line} strokeWidth={4} />
        <ellipse cx="102" cy="64" rx="11" ry="12" fill="#fff" {...line} strokeWidth={4} />
        <circle cx="78" cy="67" r="4.6" fill={INK} />
        <circle cx="106" cy="67" r="4.6" fill={INK} />
        <path d="M61 57c8-6 18-6 27 0M89 57c8-6 18-6 27 0" fill="none" {...line} strokeWidth={5} />
      </g>
      <path d="M58 44c4-28 18-38 38-38s36 10 38 36z" fill="#3b3180" {...line} />
      <path d="M59 40c22-8 52-10 74-3l1 9c-24-6-52-5-76 3z" fill="#ff5470" {...line} strokeWidth={4} />
      <path d="M36 50c32-16 84-18 118-6 6 3 4 9-2 8-34-6-76-4-110 6-7 2-12-5-6-8z" fill="#3b3180" {...line} />
      <path d="M40 80l-26-10M40 86l-30 6M44 90l-20 16" {...line} strokeWidth={3} />
    </svg>
  );
}
