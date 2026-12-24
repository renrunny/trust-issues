/** Box art: the last person on the rope, having the time of their life. */
export default function Tile() {
  const ink = { stroke: "#22143f", strokeWidth: 6, strokeLinejoin: "round", strokeLinecap: "round" } as const;
  return (
    <svg viewBox="0 0 400 300" className="size-full" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <rect width="400" height="300" fill="#ffad7d" />
      <circle cx="120" cy="150" r="52" fill="#ffe2a8" />
      <path d="M0 176q90 -44 200 -10t200 -16v60H0z" fill="#6d4b97" />
      <rect y="186" width="400" height="114" fill="#2580a0" />
      <g fill="#bfeaf0" opacity=".4">
        <rect x="24" y="214" width="70" height="6" rx="3" />
        <rect x="250" y="246" width="96" height="7" rx="3" />
        <rect x="70" y="270" width="60" height="7" rx="3" />
      </g>
      {/* The rope, straight as a die */}
      <path d="M400 150L262 178" {...ink} strokeWidth="11" />
      <path d="M400 150L262 178" stroke="#fff1d6" strokeWidth="5" />
      {/* Somebody on skis */}
      <g transform="rotate(-14 190 200)">
        <path d="M262 172Q236 150 214 168" fill="none" {...ink} strokeWidth="18" />
        <path d="M262 172Q236 150 214 168" fill="none" stroke="#7fce3f" strokeWidth="8" />
        <path d="M150 250V214M190 250V214" fill="none" {...ink} strokeWidth="18" />
        <path d="M150 250V214M190 250V214" fill="none" stroke="#7fce3f" strokeWidth="8" />
        <path d="M134 130q0 -44 38 -44t38 44v58q0 34 -38 34t-38 -34z" fill="#86cf4a" {...ink} />
        <path d="M150 112v46" stroke="#fff" strokeOpacity=".55" strokeWidth="8" strokeLinecap="round" />
        <circle cx="160" cy="132" r="13" fill="#fff" {...ink} strokeWidth="5" />
        <circle cx="190" cy="132" r="13" fill="#fff" {...ink} strokeWidth="5" />
        <circle cx="164" cy="132" r="5" fill="#22143f" />
        <circle cx="194" cy="132" r="5" fill="#22143f" />
        <path d="M156 160q18 24 36 0z" fill="#8c1d3f" {...ink} strokeWidth="5" />
        <path d="M118 262H226q14 0 20 -14" fill="none" {...ink} strokeWidth="18" />
        <path d="M118 262H226q14 0 20 -14" fill="none" stroke="#ffcc3d" strokeWidth="8" strokeLinecap="round" />
      </g>
      {/* Somebody holding on to them, in a manner of speaking */}
      <path d="M138 196Q104 160 74 178" fill="none" {...ink} strokeWidth="18" />
      <path d="M138 196Q104 160 74 178" fill="none" stroke="#9d8cff" strokeWidth="8" />
      <path d="M0 236q44 -50 96 -34q-20 34 -96 58z" fill="#e9fbff" opacity=".9" />
    </svg>
  );
}
