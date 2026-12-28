import { INK } from "@/components/cast/ink";

/** Whoever loses badly ends up on the wrong side of this one. */
export function Skunk({ x = 0, y = 0, size = 1 }: { x?: number; y?: number; size?: number }) {
  const line = { stroke: INK, strokeWidth: 1.6, strokeLinejoin: "round", strokeLinecap: "round" } as const;
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`}>
      <path d="M-9 8C-20 8-21-6-15-12-9-18 1-14-3-8-6-4-9-2-5 3Z" fill="#2b2440" {...line} />
      <path d="M-10 5C-16 3-17-4-13-9-10-13-5-13-6-10-9-7-11-3-7 3Z" fill="#fff" />
      <path d="M-9 9C-9 1-1-1 5 1L9 9Z" fill="#2b2440" {...line} />
      <path d="M-6 3.5C-2 0 3 0 6 2" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M3-1C2-6 7-8 11-6 15-5 18 0 17 2 15 5 5 5 3-1Z" fill="#2b2440" {...line} />
      <path d="M5-5.5C8-5 13-3 16 1" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="9" cy="0" r="1.7" fill="#fff" />
      <circle cx="9.5" cy="0.2" r="0.9" fill={INK} />
      <circle cx="17.2" cy="1.8" r="1.4" fill="#ff8fa3" />
      <path d="M-4 9v3M5 9v3" {...line} strokeWidth={2.6} />
    </g>
  );
}
