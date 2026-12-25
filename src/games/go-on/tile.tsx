/** Box art: a speech that has got rather long, and what is on its way because of that. */
export default function Tile() {
  const ink = { stroke: "#22143f", strokeWidth: 6, strokeLinejoin: "round", strokeLinecap: "round" } as const;
  const crook = "M-20 128H62a30 30 0 0 0 0 -60q-24 0 -26 20";
  const arm = "M158 156Q138 192 106 174M238 158Q276 160 288 122";
  const paper = "M182 236H216C216 252 226 256 246 256H420V288H226C196 288 182 268 182 236z";
  return (
    <svg viewBox="0 0 400 300" className="size-full" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <rect width="400" height="300" fill="#2f8f88" />
      <g fill="#277c78">
        <path d="M22 0q14 110 0 226h30q12 -116 -4 -226z" />
        <path d="M318 0q-12 110 2 226h26q-10 -116 0 -226z" />
        <path d="M376 0q10 110 -2 226h34V0z" />
      </g>
      <rect y="224" width="400" height="76" fill="#b0763f" />
      {/* The light */}
      <path d="M168 0H228L322 258H74z" fill="#ffe7b0" opacity="0.32" />
      <ellipse cx="198" cy="262" rx="126" ry="20" fill="#ffe7b0" opacity="0.4" />
      <path d="M0 224H400" {...ink} />
      {/* Somebody in full flow */}
      <path d={arm} fill="none" {...ink} strokeWidth="19" />
      <path d={arm} fill="none" stroke="#ff9d5c" strokeWidth="8" strokeLinecap="round" />
      {[
        [103, 171],
        [289, 114],
      ].map(([x, y]) => (
        <circle key={x} cx={x} cy={y} r="13" fill="#fff" {...ink} />
      ))}
      <path d="M144 220V104q0 -62 54 -62t54 62V220z" fill="#ff9d5c" {...ink} />
      <path d="M162 116q0 -40 20 -50" fill="none" stroke="#fff" strokeOpacity="0.55" strokeWidth="8" strokeLinecap="round" />
      <path d="M198 42q-4 -20 14 -26" fill="none" {...ink} strokeWidth="8" />
      <circle cx="180" cy="98" r="16" fill="#fff" {...ink} strokeWidth="5" />
      <circle cx="219" cy="98" r="16" fill="#fff" {...ink} strokeWidth="5" />
      <circle cx="186" cy="97" r="6.5" fill="#22143f" />
      <circle cx="225" cy="97" r="6.5" fill="#22143f" />
      <path d="M176 128q24 -7 48 0q0 34 -24 34t-24 -34z" fill="#8c1d3f" {...ink} strokeWidth="5" />
      <path d="M187 154q13 -10 26 0q-13 11 -26 0z" fill="#ff7b8f" />
      {/* What everybody can see except them */}
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d={crook} stroke="#22143f" strokeWidth="27" />
        <path d={crook} stroke="#f0cf97" strokeWidth="15" />
        <path d={crook} stroke="#fdeccb" strokeWidth="4" transform="translate(-1 -3)" />
      </g>
      {/* The lectern, and all of the speech so far */}
      <path d="M136 200H260L252 284H144z" fill="#c1864d" {...ink} />
      <path d="M124 186H272V206H124z" fill="#dba566" {...ink} />
      <path d={paper} fill="#fbf3df" {...ink} />
      <path d="M250 288v-13M276 288v-13M302 288v-22M328 288v-13M354 288v-13M380 288v-22" {...ink} strokeOpacity="0.55" strokeWidth="5" strokeLinecap="butt" />
      <path d="M174 235H224" {...ink} strokeWidth="11" />
    </svg>
  );
}
