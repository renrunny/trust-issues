/** What Ninety-Nine draws for itself: the balloon with the count on it, and the small ones that are lives. No hooks, so the box art can use it too. */

import type { CSSProperties } from "react";
import { INK } from "@/components/cast/ink";
import "./ninety-nine.css";

const line = { stroke: INK, strokeLinejoin: "round", strokeLinecap: "round" } as const;

/** Mint while there is air to spare, gold when it gets tight, coral when it is about to blow. */
const HEAT: [number, [number, number, number]][] = [
  [0, [77, 232, 176]],
  [45, [77, 232, 176]],
  [70, [255, 204, 61]],
  [88, [255, 134, 82]],
  [99, [255, 74, 102]],
];

/** The colour of a count, blended in between. Worked out here, because old iPhones can't mix colours. */
export function heat(count: number): string {
  const at = Math.max(1, HEAT.findIndex(([n]) => count <= n));
  const [from, a] = HEAT[at - 1];
  const [to, b] = HEAT[at];
  const t = Math.min(1, Math.max(0, (count - from) / (to - from)));
  return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(" ")})`;
}

/** How it takes it: calm, then nervous, then terrified. */
export const nerves = (count: number): "calm" | "tense" | "panic" => (count < 50 ? "calm" : count < 82 ? "tense" : "panic");

const BODY = "M100 6C162 6 196 50 196 104 196 160 148 198 108 206L118 224H82L92 206C52 198 4 160 4 104 4 50 38 6 100 6Z";

/** The balloon, 200 by 230, with the count on it and a face that knows what is coming. */
export function Balloon({ count, colour = heat(count) }: { count: number; colour?: string }) {
  const mood = nerves(count);
  return (
    <svg viewBox="0 0 200 230" aria-hidden className="nn-balloon-art">
      <path d={BODY} fill={colour} strokeWidth="6" {...line} />
      <path d="M22 92C24 60 42 36 66 26" fill="none" stroke="#fff" strokeOpacity="0.75" strokeWidth="9" strokeLinecap="round" />
      {mood === "panic" && <path d="M16 134 30 128M20 150 36 141M184 134 170 128M180 150 164 141" fill="none" strokeWidth="4" strokeOpacity="0.55" {...line} />}
      <text x="100" y="158" textAnchor="middle" fontSize="104" fontWeight="800" letterSpacing="-5" fontFamily="var(--ff-display), 'Arial Black', system-ui, sans-serif" fill={INK}>
        {count}
      </text>
      {/* Eyes that look at whoever is holding it. */}
      <g>
        <ellipse cx="78" cy="52" rx={mood === "calm" ? 13 : 16} ry={mood === "calm" ? 14 : 18} fill="#fff" strokeWidth="4.5" {...line} />
        <ellipse cx="122" cy="52" rx={mood === "calm" ? 13 : 16} ry={mood === "calm" ? 14 : 18} fill="#fff" strokeWidth="4.5" {...line} />
        <circle cx={mood === "panic" ? 80 : 82} cy={mood === "calm" ? 54 : 58} r={mood === "panic" ? 5 : 7} fill={INK} />
        <circle cx={mood === "panic" ? 124 : 126} cy={mood === "calm" ? 54 : 58} r={mood === "panic" ? 5 : 7} fill={INK} />
      </g>
      {mood !== "calm" && <path d="M60 32 78 24M140 32 122 24" fill="none" strokeWidth="5" {...line} />}
      {mood === "calm" && <path d="M84 178C92 188 108 188 116 178" fill="none" strokeWidth="5" {...line} />}
      {mood === "tense" && <path d="M82 182C88 175 94 189 100 182S112 175 118 182" fill="none" strokeWidth="5" {...line} />}
      {mood === "panic" && <ellipse cx="100" cy="182" rx="12" ry="9" fill="#7a1030" strokeWidth="4.5" {...line} />}
      {mood !== "calm" && <path d="M168 58C162 68 160 74 166 78 173 80 177 72 168 58Z" fill="#8fdcff" strokeWidth="3.5" {...line} />}
      {mood === "panic" && <path d="M34 66C28 76 26 82 32 86 39 88 43 80 34 66Z" fill="#8fdcff" strokeWidth="3.5" {...line} />}
    </svg>
  );
}

const TINT = ["#4de8b0", "#ffcc3d", "#ff7a66"];

/** A life, 24 by 34. */
export function Small({ i, popped }: { i: number; popped?: boolean }) {
  return popped ? (
    <path d="M12 3C17.500 3 21 7 21 12 21 17.500 16.500 21.500 12 22 7.500 21.500 3 17.500 3 12 3 7 6.500 3 12 3Z" fill="#ffffff12" stroke="#8d86b8" strokeWidth="2" strokeDasharray="3.200 3.400" />
  ) : (
    <>
      <path d="M12 33C10 30 14 28 12 25" fill="none" stroke="#c9c3ee" strokeWidth="2" strokeLinecap="round" />
      <path d="M12 2C18 2 22 6.500 22 12 22 18 17 22 13 23L14.500 26H9.500L11 23C7 22 2 18 2 12 2 6.500 6 2 12 2Z" fill={TINT[i % 3]} stroke={INK} strokeWidth="2.200" strokeLinejoin="round" />
      <path d="M6 11C6.500 8 8 6.500 10 5.800" fill="none" stroke="#fff" strokeOpacity="0.85" strokeWidth="2" strokeLinecap="round" />
    </>
  );
}

/** What a small one leaves behind for a moment. */
const Pop = () => <path className="nn-pop" d="M12 1 15 8 22 5 19 12 24 16 16 17 15 25 11 18 4 21 7 14 0 10 8 9Z" fill="#fff3c4" stroke={INK} strokeWidth="1.800" strokeLinejoin="round" />;

/** Three lives. `bang` when one goes right now. */
export function Lives({ left, of, bang }: { left: number; of: number; bang?: boolean }) {
  return (
    <span role="img" aria-label={`${left} of ${of} lives left`} className="nn-lives">
      {Array.from({ length: of }, (_, i) => (
        <svg key={i} viewBox="0 0 24 34" aria-hidden>
          {bang && i === left ? (
            <>
              <g className="nn-rag">
                <Small i={i} popped />
              </g>
              <g className="nn-goes">
                <Small i={i} />
              </g>
              <Pop />
            </>
          ) : (
            <Small i={i} popped={i >= left} />
          )}
        </svg>
      ))}
    </span>
  );
}

const HANG: Record<number, [number, number, number][]> = { 1: [[50, 34, 0]], 2: [[33, 38, -12], [67, 34, 12]], 3: [[24, 44, -20], [76, 44, 20], [50, 30, 0]] };
/** What somebody has left, all in one hand, with room to float away. As wide as whoever hangs from it. */
export function Bunch({ n }: { n: number }) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden className="nn-bunch">
      {HANG[n].map(([x, y], i) => (
        <path key={i} d={`M${x} ${y + 20}Q${(x + 50) / 2 + (x - 50) * 0.2} 84 50 112`} fill="none" stroke="#fff" strokeWidth="2" />
      ))}
      {HANG[n].map(([x, y, turn], i) => (
        <g key={i} transform={`translate(${x} ${y}) rotate(${turn}) scale(1.75) translate(-12 -13)`}>
          <path d="M12 2C18 2 22 6.500 22 12 22 18 17 22 13 23L14.500 26H9.500L11 23C7 22 2 18 2 12 2 6.500 6 2 12 2Z" fill={TINT[i]} stroke={INK} strokeWidth="1.800" strokeLinejoin="round" />
          <path d="M6 11C6.500 8 8 6.500 10 5.800" fill="none" stroke="#fff" strokeOpacity="0.85" strokeWidth="2" strokeLinecap="round" />
        </g>
      ))}
    </svg>
  );
}

/** Points round a circle, long and short in turn. */
function spikes(n: number, far: number, near: number): string {
  return Array.from({ length: n * 2 }, (_, i) => {
    const a = (Math.PI * i) / n - Math.PI / 2;
    const r = i % 2 ? near : i % 4 ? far * 0.86 : far;
    return `${i ? "L" : "M"}${(r * Math.cos(a) * 1.25).toFixed(1)} ${(r * Math.sin(a)).toFixed(1)}`;
  }).join("") + "Z";
}
const FAR = spikes(13, 100, 66);
const NEAR = spikes(13, 74, 50);

/** The bang, 260 by 210 round its middle. */
export function Blast() {
  return (
    <>
      <path d={FAR} fill="#ff5470" strokeWidth="6" {...line} />
      <path d={NEAR} fill="#ffcc3d" strokeWidth="5" {...line} />
    </>
  );
}

/** Bits of rubber, flung out from the middle. */
const BITS: [number, number, number][] = [[-128, -62, 20], [-96, -98, 70], [104, -92, -40], [136, -50, 10], [-140, 26, -30], [152, -6, 60], [-104, 78, 40], [84, -104, -20]];
export function Shreds({ colour }: { colour: string }) {
  return (
    <>
      {BITS.map(([x, y, turn], i) => (
        <g key={i} className="nn-shred" style={{ "--x": `${-x}px`, "--y": `${-y}px` } as CSSProperties}>
          <path transform={`translate(${x} ${y}) rotate(${turn})`} d={i % 2 ? "M-11-5C-4-11 6-9 11-3 6 1 9 7 1 8-2 3-9 5-11-5Z" : "M-9-8C0-10 10-4 9 4 3 3 0 10-6 7-4 2-11-1-9-8Z"} fill={colour} strokeWidth="3.500" {...line} />
        </g>
      ))}
    </>
  );
}

/** It turns round. 1em. */
export function Round({ again }: { again?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="nn-round" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      {again ? <path d="M19 12a7 7 0 1 1-2.500-5.400M17.500 2.500 17 7l-4.500-.500" /> : <path d="M4 8h12.500a3.800 3.800 0 0 1 0 7.600H5M8.500 3.500 4 8l4.500 4.500" />}
    </svg>
  );
}
