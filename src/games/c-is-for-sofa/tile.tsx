/** Box art: a couch, an onion and a lamp, framed like old masters. Say it out loud. */
export default function Tile() {
  const ink = { stroke: "#22143f", strokeWidth: 6, strokeLinejoin: "round", strokeLinecap: "round" } as const;
  return (
    <svg viewBox="0 0 400 300" className="size-full" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <rect width="400" height="300" fill="#5aa9e6" />
      <rect y="236" width="400" height="64" fill="#2f4f6e" />
      <path d="M0 236H400" {...ink} />

      {/* The couch hangs crooked */}
      <g transform="rotate(-9 80 40)">
        <path d="M80 62V40" fill="none" {...ink} />
        <rect x="18" y="62" width="124" height="150" rx="6" fill="#ffcc3d" {...ink} />
        <rect x="33" y="77" width="94" height="120" fill="#fbf3e2" {...ink} strokeWidth="5" />
        <path d="M52 176v9M108 176v9" {...ink} />
        <path d="M46 142v-13q0 -14 14 -14h40q14 0 14 14v13z" fill="#ff6f61" {...ink} strokeWidth="5" />
        <path d="M40 143q0 -9 8 -9t8 9v10h48v-10q0 -9 8 -9t8 9v33H40z" fill="#ff6f61" {...ink} strokeWidth="5" />
        <path d="M56 153h48" {...ink} strokeWidth="5" />
      </g>

      {/* The onion */}
      <path d="M200 48V26" fill="none" {...ink} />
      <rect x="146" y="48" width="108" height="150" rx="6" fill="#ffcc3d" {...ink} />
      <rect x="160" y="62" width="80" height="122" fill="#fbf3e2" {...ink} strokeWidth="5" />
      <path d="M194 97q-1 -13 -9 -20M200 97V75M206 97q1 -12 10 -17" fill="none" stroke="#22143f" strokeWidth="11" strokeLinecap="round" />
      <path d="M194 97q-1 -13 -9 -20M200 97V75M206 97q1 -12 10 -17" fill="none" stroke="#7fbf4d" strokeWidth="4" strokeLinecap="round" />
      <path d="M200 95c5 10 31 14 31 41c0 20 -14 30 -31 30s-31 -10 -31 -30c0 -27 26 -31 31 -41z" fill="#a46bd1" {...ink} strokeWidth="5" />
      <path d="M194 116q-13 10 -12 24t10 19M206 116q13 10 12 24t-10 19" fill="none" stroke="#22143f" strokeWidth="3.500" strokeLinecap="round" />

      {/* The lamp */}
      <path d="M322 62V40" fill="none" {...ink} />
      <rect x="268" y="62" width="108" height="150" rx="6" fill="#ffcc3d" {...ink} />
      <rect x="282" y="76" width="80" height="122" fill="#fbf3e2" {...ink} strokeWidth="5" />
      <path d="M322 134v43" {...ink} strokeWidth="7" />
      <path d="M302 183q20 -13 40 0z" fill="#22143f" {...ink} strokeWidth="5" />
      <path d="M308 94h28l14 41h-56z" fill="#3fbf9b" {...ink} strokeWidth="5" />
    </svg>
  );
}
