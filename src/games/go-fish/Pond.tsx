/** The pond on the TV: the water, what grows round it, and the cards that swim in it. */

import type { CSSProperties } from "react";
import { CardBack } from "@/components/cards/CardFace";
import { INK } from "@/components/cast/ink";
import { cx } from "@/components/ui";
import { berth, HEIGHT, shore, WIDTH, type Pool } from "./layout";
import "./go-fish.css";

const line = { stroke: INK, strokeWidth: 3.2, strokeLinejoin: "round", strokeLinecap: "round" } as const;

/** The shore and the water, painted once and never touched again. */
export function Pond({ pond }: { pond: Pool }) {
  const { x, y, rx, ry } = pond;
  const at = (dx: number, dy: number) => `translate(${x + dx * rx} ${y + dy * ry})`;
  return (
    <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="none" aria-hidden className="absolute inset-0 size-full overflow-visible">
      <defs>
        <radialGradient id="gf-water" cx="50%" cy="38%" r="68%">
          <stop offset="0" stopColor="#4cc9f0" />
          <stop offset="0.55" stopColor="#2496cc" />
          <stop offset="1" stopColor="#155f97" />
        </radialGradient>
        <linearGradient id="gf-grass" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5fc87f" />
          <stop offset="1" stopColor="#2f8f5b" />
        </linearGradient>
        <radialGradient id="gf-ground">
          <stop offset="0.55" stopColor="#1f7a57" stopOpacity="0.55" />
          <stop offset="1" stopColor="#1f7a57" stopOpacity="0" />
        </radialGradient>
        <clipPath id="gf-inside">
          <path d={shore(pond)} />
        </clipPath>
      </defs>
      <ellipse cx={x} cy={y + 8} rx={rx * 1.75} ry={ry * 1.5} fill="url(#gf-ground)" />
      <path d={shore({ ...pond, y: y + 9 }, 19)} fill={INK} />
      <path d={shore(pond, 18)} fill="url(#gf-grass)" {...line} strokeWidth={5} />
      <path d={shore(pond, 6)} fill="#f0d9a2" {...line} />
      <path d={shore(pond)} fill="url(#gf-water)" {...line} />
      <g clipPath="url(#gf-inside)" fill="none" strokeLinecap="round">
        {/* The bank throws a shadow on the water below it. */}
        <path d={shore({ ...pond, y: y + 9 }, 5)} stroke="#0b3f70" strokeOpacity="0.45" strokeWidth="18" />
        <g stroke="#fff" strokeOpacity="0.32" strokeWidth="3">
          <path d="M-22 0q11-7 22 0t22 0" transform={at(-0.5, -0.45)} />
          <path d="M-15 0q8-5 15 0t15 0" transform={at(0.46, -0.62)} />
          <path d="M-22 0q11-7 22 0t22 0" transform={at(0.6, 0.3)} />
          <path d="M-15 0q8-5 15 0t15 0" transform={at(-0.62, 0.34)} />
          <path d="M-15 0q8-5 15 0t15 0" transform={at(0.1, 0.78)} />
        </g>
      </g>
      <Lily at={at(-0.72, -0.5)} flower />
      <Lily at={at(0.8, 0.12)} scale={0.8} />
      <Lily at={at(0.55, 0.72)} flower />
      <Lily at={at(-0.5, 0.8)} scale={0.85} />
      <Reeds at={at(-0.34, -0.98)} />
      <Reeds at={at(0.32, -1)} flip />
      <Reeds at={at(0.86, 0.72)} />
      <Stones at={at(0.02, 1.08)} />
      <Stones at={at(-0.97, 0.36)} flip />
    </svg>
  );
}

function Lily({ at, scale = 1, flower }: { at: string; scale?: number; flower?: boolean }) {
  return (
    <g transform={`${at} scale(${scale})`}>
      <path d="M0 0 22-7C20-16 10-20-2-19-17-18-27-10-26 1-25 12-12 17 1 16 14 15 24 9 24 1Z" fill="#46b46b" {...line} />
      <path d="M0 0-14-9M0 0-15 6M0 0 2 10" fill="none" stroke="#1f7a4a" strokeWidth="2.4" strokeLinecap="round" />
      {flower && (
        <g transform="translate(-7 -4)">
          <path d="M0 3C-9 3-13-4-12-9-7-9-3-6 0-2 3-6 7-9 12-9 13-4 9 3 0 3Z" fill="#ff9ac8" {...line} strokeWidth={2.6} />
          <path d="M0 3C-5-1-5-9 0-14 5-9 5-1 0 3Z" fill="#ffd3e6" {...line} strokeWidth={2.6} />
        </g>
      )}
    </g>
  );
}

function Reeds({ at, flip }: { at: string; flip?: boolean }) {
  return (
    <g transform={`${at} scale(${flip ? -1 : 1} 1)`}>
      <g fill="none" strokeLinecap="round">
        {["M0 8Q-3-14-12-34", "M3 8Q5-20 2-48", "M7 8Q14-10 21-26"].map((d) => (
          <g key={d}>
            <path d={d} stroke={INK} strokeWidth="7.5" />
            <path d={d} stroke="#3aa564" strokeWidth="3" />
          </g>
        ))}
      </g>
      <rect x="-4" y="-58" width="11" height="22" rx="5.5" fill="#a26a3c" transform="rotate(3)" {...line} strokeWidth={2.8} />
      <rect x="-20" y="-45" width="10" height="19" rx="5" fill="#8a5530" transform="rotate(-6)" {...line} strokeWidth={2.8} />
    </g>
  );
}

function Stones({ at, flip }: { at: string; flip?: boolean }) {
  return (
    <g transform={`${at} scale(${flip ? -1 : 1} 1)`} {...line}>
      <path d="M-20 6C-22-6-12-13-2-11 9-9 12-1 10 6Z" fill="#a9a3cf" />
      <path d="M6 7C5-1 11-6 18-4 25-2 27 3 25 7Z" fill="#c9c4e6" />
    </g>
  );
}

/** A card with a tail: the house keeps its fish in uniform. */
export function FishCard({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <span aria-hidden className={cx("gf-fishcard", className)} style={style}>
      <svg viewBox="0 0 200 340" className="absolute inset-0 overflow-visible" style={{ width: "1em", height: "1.7em" }}>
        <g fill="#ff9d3c" stroke={INK} strokeWidth="9" strokeLinejoin="round">
          <path className="gf-tail" d="M100 262C120 290 150 296 170 346 140 344 118 336 100 316 82 336 60 344 30 346 50 296 80 290 100 262Z" />
          <path d="M192 120C224 128 240 150 240 182 220 176 204 172 192 172Z" />
          <path d="M8 120C-24 128-40 150-40 182-20 176-4 172 8 172Z" />
        </g>
      </svg>
      <CardBack className="relative" />
    </span>
  );
}

/** Everything that still swims. The next one to be fished is always the last. */
export function Shoal({ n, most, pond, arriving }: { n: number; most: number; pond: Pool; /** They are only just being let in. */ arriving: boolean }) {
  // The more there were, the smaller they are.
  const size = Math.sqrt((pond.rx * pond.ry) / most) / 10;
  return (
    <div role="img" aria-label={`${n} cards in the pond`} className="gf-shoal" data-arriving={arriving ? "" : undefined} style={{ fontSize: `${(size * 0.74).toFixed(2)}rem` }}>
      {Array.from({ length: n }, (_, i) => {
        const at = berth(i, most, pond);
        return (
          <span key={i} className="gf-fish" style={{ left: `${(at.x / WIDTH) * 100}%`, top: `${(at.y / HEIGHT) * 100}%`, "--turn": `${at.turn}deg`, "--i": i } as CSSProperties}>
            <FishCard />
          </span>
        );
      })}
    </div>
  );
}
