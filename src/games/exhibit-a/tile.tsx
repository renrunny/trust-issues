/** Box art: a judge who has seen a lot, and the evidence. */
export default function Tile() {
  const ink = { stroke: "#22143f", strokeWidth: 6, strokeLinejoin: "round", strokeLinecap: "round" } as const;
  return (
    <svg viewBox="0 0 400 300" className="size-full" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <rect width="400" height="300" fill="#a0d468" />
      <path d="M262 0H352L400 216H214z" fill="#c4ea94" />
      {/* The judge */}
      <path d="M70 230V126q0 -78 68 -78t68 78v104z" fill="#aab4d4" {...ink} />
      <path d="M73 186h130v20h-130z" fill="#34c3a0" />
      <path d="M73 204h130v14h-130z" fill="#a78bfa" />
      <path d="M70 230V126q0 -78 68 -78t68 78v104" fill="none" {...ink} />
      <circle cx="112" cy="128" r="23" fill="#fff" {...ink} />
      <circle cx="166" cy="128" r="23" fill="#fff" {...ink} />
      <circle cx="122" cy="135" r="9" fill="#22143f" />
      <circle cx="176" cy="135" r="9" fill="#22143f" />
      <path d="M88 126a24 24 0 0 1 48 0z" fill="#8f9ac0" {...ink} />
      <path d="M142 126a24 24 0 0 1 48 0z" fill="#8f9ac0" {...ink} />
      <path d="M121 150h38l-19 32z" fill="#ff9f43" {...ink} />
      <path d="M124 188h15l-4 34h-22zM140 188h15l11 34h-22z" fill="#fff" {...ink} strokeWidth="5" />
      {/* The wig */}
      <path d="M66 96q-14 -62 72 -68t74 66q-20 8 -34 -8q-20 10 -40 0q-20 10 -38 0q-12 18 -34 10z" fill="#fff9ec" {...ink} />
      <rect x="46" y="86" width="40" height="28" rx="14" fill="#fff9ec" {...ink} />
      <rect x="46" y="114" width="40" height="28" rx="14" fill="#fff9ec" {...ink} />
      <rect x="192" y="86" width="40" height="28" rx="14" fill="#fff9ec" {...ink} />
      <rect x="192" y="114" width="40" height="28" rx="14" fill="#fff9ec" {...ink} />
      <path d="M100 54q14 -12 30 0M146 52q14 -12 30 2" fill="none" stroke="#cfc6b8" strokeWidth="6" strokeLinecap="round" />
      {/* The evidence */}
      <path d="M307 170V38" fill="none" {...ink} strokeWidth="26" />
      <path d="M307 170V38" fill="none" stroke="#e8b36b" strokeWidth="14" strokeLinecap="round" />
      <path d="M254 222q-2 -56 34 -62q0 -10 19 -10t19 10q36 6 34 62z" fill="#e0304c" {...ink} />
      <path d="M272 206q2 -26 16 -30" fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth="8" strokeLinecap="round" />
      <path d="M313 92Q336 88 344 104" fill="none" {...ink} strokeWidth="5" />
      <path d="M336 104l20 -8l24 14v34h-44z" fill="#fff1d6" {...ink} strokeWidth="5" />
      <path d="M346 122h24M346 132h16" stroke="#b9ab93" strokeWidth="5" strokeLinecap="round" />
      {/* The bench */}
      <path d="M-20 238H420V320H-20z" fill="#8a5a35" {...ink} />
      <path d="M-20 216H420V242H-20z" fill="#b57a49" {...ink} />
      <path d="M24 262H376V320H24z" fill="#74492d" stroke="#5e3a24" strokeWidth="5" />
    </svg>
  );
}
