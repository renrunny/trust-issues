/** Box art: the bear from above, four hands on his mattress, or nearly. */
export default function Tile() {
  const ink = { stroke: "#22143f", strokeWidth: 6, strokeLinejoin: "round", strokeLinecap: "round" } as const;
  const arm = (d: string, colour: string) => (
    <>
      <path d={d} fill="none" {...ink} strokeWidth="30" />
      <path d={d} fill="none" stroke={colour} strokeWidth="18" strokeLinecap="round" />
    </>
  );
  const glove = (x: number, y: number, turn: number) => (
    <g transform={`translate(${x} ${y}) rotate(${turn}) scale(2)`}>
      <path d="M-10 6c-6-2-8-9-3-12 3-2 6 0 7 2 0-9 3-15 8-14 3 1 3 4 3 6 4-4 9-1 9 4 5 3 4 12 0 16-6 6-18 6-24-2z" fill="#fff" {...ink} strokeWidth="3" />
      <path d="M4 -10l1 7M12 -6l-1 7" fill="none" {...ink} strokeWidth="2.2" />
    </g>
  );
  return (
    <svg viewBox="0 0 400 300" className="size-full" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <rect width="400" height="300" fill="#8fb7ff" />
      <ellipse cx="200" cy="150" rx="196" ry="150" fill="#a9c8ff" />
      {/* His mattress, a little crooked already */}
      <g transform="rotate(-5 200 150)">
        <rect x="104" y="14" width="192" height="276" rx="22" fill="#f3e6c8" {...ink} />
        <path d="M128 18V286M272 18V286" stroke="#7f9fd6" strokeWidth="6" />
        <rect x="124" y="24" width="152" height="82" rx="24" fill="#fff" {...ink} />
        {/* Him */}
        <path d="M128 276C108 226 122 150 200 146 278 150 292 226 272 276z" fill="#8a5a3c" {...ink} />
        <path d="M156 214c0 -34 20 -50 44 -50s44 16 44 50z" fill="#c99a6b" />
        <circle cx="146" cy="50" r="24" fill="#8a5a3c" {...ink} />
        <circle cx="254" cy="50" r="24" fill="#8a5a3c" {...ink} />
        <circle cx="146" cy="50" r="11" fill="#c99a6b" />
        <circle cx="254" cy="50" r="11" fill="#c99a6b" />
        <path d="M122 104C118 60 152 34 200 34s82 26 78 70c-4 40 -38 60 -78 60s-74 -20 -78 -60z" fill="#8a5a3c" {...ink} />
        <ellipse cx="200" cy="126" rx="38" ry="28" fill="#c99a6b" />
        <path d="M146 92q14 13 28 0M226 92q14 13 28 0" fill="none" {...ink} strokeWidth="7" />
        <path d="M183 106q17 -10 34 0 3 8 -6 14 -11 7 -22 0 -9 -6 -6 -14z" fill="#22143f" />
        <path d="M200 122v8M182 130q9 12 18 0 9 12 18 0" fill="none" {...ink} strokeWidth="5" />
        <path d="M104 214q24 14 48 0t48 0 48 0 48 0V268q0 22 -22 22H126q-22 0 -22 -22z" fill="#4a68b5" {...ink} />
        <path d="M107 246q46 12 93 0t93 0v20q-46 12 -93 0t-93 0z" fill="#8fb7ff" />
        <path d="M170 212q-10 -36 8 -40t18 34" fill="#8a5a3c" {...ink} />
        <path d="M230 212q10 -36 -8 -40t-18 34" fill="#8a5a3c" {...ink} />
      </g>
      {/* Three of them have him */}
      {arm("M-20 8Q40 20 84 40", "#ffcc3d")}
      {glove(98, 44, 96)}
      {arm("M420 0Q350 10 306 30", "#ff8fb0")}
      {glove(292, 34, -96)}
      {arm("M-20 296Q50 290 102 266", "#7fce3f")}
      {glove(116, 260, 66)}
      {/* One of them is still thinking about it */}
      {arm("M420 290Q400 278 376 262", "#f4553f")}
      {glove(364, 252, -52)}
    </svg>
  );
}
