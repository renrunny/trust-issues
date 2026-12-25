/** Box art: the last letter of the alphabet that everybody needs, and it can smell something. */
export default function Tile() {
  const ink = { stroke: "#22143f", strokeWidth: 6, strokeLinejoin: "round", strokeLinecap: "round" } as const;
  return (
    <svg viewBox="0 0 400 300" className="size-full" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <rect width="400" height="300" fill="#35508f" />
      <path d="M150 0L34 244H366L250 0z" fill="#5c7cc0" />
      <rect y="240" width="400" height="60" fill="#8a5633" />
      <path d="M0 240H400" {...ink} />
      {/* What became of the others */}
      <g {...ink}>
        <path d="M10 250q6 -20 22 -16q8 -16 24 -6q18 -4 22 22z" fill="#6d6577" />
        <path d="M322 250q4 -24 22 -20q10 -14 24 -2q18 0 22 22z" fill="#6d6577" />
      </g>
      <g transform="translate(16 24) scale(.92)">
        {/* The fire has found it */}
        <path d="M260 92C236 92 226 76 230 58C232 44 240 38 240 22C250 28 254 36 254 44C260 32 256 14 268 -2C270 16 284 26 286 42C290 38 290 32 288 26C298 38 300 50 298 62C294 82 280 92 260 92z" fill="#ff6b4a" {...ink} />
        <path d="M262 90C250 90 244 80 246 70C248 62 254 58 256 48C264 54 268 60 268 66C272 62 273 58 272 54C280 62 282 70 280 78C277 87 270 90 262 90z" fill="#ffcc3d" />
        {/* The E */}
        <g transform="rotate(-3 200 264)">
          <rect x="112" y="84" width="180" height="180" rx="16" fill="#e3b77c" {...ink} strokeWidth="8" />
          <path d="M116 238H288V250Q288 261 277 261H127Q116 261 116 250z" fill="#bd8848" />
          <path d="M129 128V176" stroke="#fff" strokeOpacity=".5" strokeWidth="8" strokeLinecap="round" />
          <path d="M156 118H250V146H188V158H240V184H188V196H250V224H156z" fill="#22143f" />
          {/* It looks where the heat comes from, without moving its head */}
          <ellipse cx="162" cy="76" rx="29" ry="33" fill="#fff" {...ink} />
          <ellipse cx="222" cy="76" rx="29" ry="33" fill="#fff" {...ink} />
          <circle cx="177" cy="66" r="10" fill="#22143f" />
          <circle cx="237" cy="66" r="10" fill="#22143f" />
          <path d="M132 40q14 -20 38 -16M254 34q-16 -16 -36 -10" fill="none" {...ink} strokeWidth="7" />
          <path d="M102 96c11 15 13 28 0 32s-13 -17 0 -32z" fill="#62d2ff" {...ink} strokeWidth="5" />
        </g>
      </g>
    </svg>
  );
}
