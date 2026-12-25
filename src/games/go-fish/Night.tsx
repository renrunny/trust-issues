/** What lies round the pond: a meadow on a summer night. Painted behind the whole TV, so it is dark enough for the hub's own bar. */

import { INK } from "@/components/cast/ink";

/** Where the grass stands in tufts, in the corners the table leaves free. */
const TUFTS = [
  [96, 470],
  [1490, 520],
  [30, 850],
  [1575, 838],
  [250, 236],
  [1330, 240],
];

/** Above what is written there. */
const STARS = Array.from({ length: 34 }, (_, i) => [(i * 397 + 60) % 1600, (i * 53) % 82]).filter(([x]) => x > 190);

const FIREFLIES = [
  [70, 392],
  [392, 170],
  [1240, 190],
  [1530, 430],
  [330, 846],
  [1290, 850],
  [470, 214],
];

export function Night() {
  return (
    <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full">
      <defs>
        <linearGradient id="gf-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#120f33" />
          <stop offset="1" stopColor="#1d3a63" />
        </linearGradient>
        <radialGradient id="gf-meadow" cx="50%" cy="50%" r="62%">
          <stop offset="0" stopColor="#1f7a57" />
          <stop offset="0.6" stopColor="#14503f" />
          <stop offset="1" stopColor="#0c2c30" />
        </radialGradient>
      </defs>
      <rect width="1600" height="230" fill="url(#gf-sky)" />
      <g fill="#fff" opacity="0.7">
        {STARS.map(([x, y], i) => (
          <circle key={x} cx={x} cy={y} r={i % 4 ? 1.6 : 2.8} />
        ))}
      </g>
      <path d="M0 146C90 92 170 100 250 134 330 84 450 78 540 128 640 96 720 104 800 132 900 88 1000 92 1080 130 1180 80 1290 84 1370 130 1450 100 1540 104 1600 138V260H0Z" fill="#153a4a" />
      <path d="M0 176C260 132 520 146 800 162 1080 146 1340 132 1600 176V900H0Z" fill="url(#gf-meadow)" />
      <g fill="none" stroke="#2f8f5b" strokeWidth="6" strokeLinecap="round" opacity="0.75">
        {TUFTS.map(([x, y]) => (
          <path key={x} d={`M${x} ${y}q-3-16-14-24M${x + 6} ${y}q0-20 3-34M${x + 12} ${y}q4-14 14-20`} />
        ))}
      </g>
      <g fill="#ffe58a">
        {FIREFLIES.map(([x, y], i) => (
          <g key={x} className="gf-firefly" style={{ animationDelay: `${i * -0.9}s` }}>
            <circle cx={x} cy={y} r="13" opacity="0.22" />
            <circle cx={x} cy={y} r="4" stroke={INK} strokeWidth="1" />
          </g>
        ))}
      </g>
    </svg>
  );
}
