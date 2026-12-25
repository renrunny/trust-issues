/** Box art: it is very late, she is fast asleep, and one of her eyes isn't. */
export default function Tile() {
  const ink = { stroke: "#22143f", strokeWidth: 7, strokeLinejoin: "round", strokeLinecap: "round" } as const;
  const tuft = "M-126 -236C-150 -284 -152 -322 -138 -346C-112 -326 -78 -308 -58 -286Z";
  const lid = "M-62 -150H62V20Q0 46 -62 20Z";
  return (
    <svg viewBox="0 0 400 300" className="size-full" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <defs>
        <clipPath id="shushing-tile-eye">
          <circle r="47" />
        </clipPath>
      </defs>
      <rect width="400" height="300" fill="#1f3a40" />
      <circle cx="70" cy="190" r="190" fill="#e9a77d" opacity=".16" />
      <circle cx="66" cy="196" r="112" fill="#e9a77d" opacity=".2" />
      {/* Mrs. Pellet */}
      <g transform="translate(243 349) rotate(-7 0 -140)">
        <path d="M-120 20C-130 -80 -100 -140 0 -140S130 -80 120 20Z" fill="#7fa88f" {...ink} />
        <path d={tuft} transform="rotate(-20 -96 -262)" fill="#a96f42" {...ink} />
        <path d={tuft} transform="scale(-1 1) rotate(-20 -96 -262)" fill="#a96f42" {...ink} />
        <path d="M-142 -206C-144 -274 -92 -308 0 -308S144 -274 142 -206C140 -142 82 -104 0 -104S-140 -142 -142 -206Z" fill="#a96f42" {...ink} />
        <path d="M0 -276C28 -300 124 -290 128 -210C130 -142 62 -112 0 -122C-62 -112 -130 -142 -128 -210C-124 -290 -28 -300 0 -276Z" fill="#f4dfb6" {...ink} strokeWidth="6" />
        <g transform="translate(-57 -206)">
          <g clipPath="url(#shushing-tile-eye)">
            <circle r="47" fill="#ffd23f" />
            <circle cx="-9" cy="6" r="20" fill="#22143f" />
            <path d="M-62 62H62V34Q0 54 -62 34Z" fill="#cf9259" {...ink} strokeWidth="6" />
            <path d={lid} transform="translate(0 -30)" fill="#cf9259" {...ink} />
          </g>
          <circle r="47" fill="none" {...ink} strokeWidth="8" />
        </g>
        <g transform="translate(57 -206)">
          <g clipPath="url(#shushing-tile-eye)">
            <circle r="47" fill="#cf9259" />
            <path d="M-62 14Q0 42 62 14" fill="none" {...ink} />
          </g>
          <circle r="47" fill="none" {...ink} strokeWidth="8" />
        </g>
        <path d="M-126 -256Q-84 -286 -16 -262Q-70 -272 -120 -238Z" fill="#7d4c2c" {...ink} strokeWidth="6" />
        <path d="M128 -262Q84 -290 16 -250Q70 -268 122 -246Z" fill="#7d4c2c" {...ink} strokeWidth="6" />
        <path d="M-19 -177Q0 -192 19 -177Q16 -155 0 -143Q-16 -155 -19 -177Z" fill="#e8973a" {...ink} strokeWidth="6" />
      </g>
      {/* The only lamp there is, and her desk */}
      <path d="M36 190L-10 252H150L102 190z" fill="#ffd9a3" opacity=".5" />
      <path d="M68 250V190" {...ink} strokeWidth="16" />
      <path d="M68 250V190" stroke="#ffcc3d" strokeWidth="6" />
      <path d="M38 252q3 -16 30 -16t30 16z" fill="#ffcc3d" {...ink} />
      <path d="M10 194L34 130Q68 121 102 130L126 194Q68 208 10 194z" fill="#d98cb3" {...ink} />
      <path d="M36 180L49 144" stroke="#fff" strokeOpacity=".5" strokeWidth="9" strokeLinecap="round" />
      <rect x="-20" y="250" width="440" height="70" fill="#8a573e" {...ink} />
      <path d="M0 274H400" stroke="#22143f" strokeWidth="6" opacity=".35" />
      {/* One wing under her chin */}
      <path d="M306 254C300 226 304 200 322 196C330 190 340 196 340 206C350 202 358 210 354 222C360 232 358 244 356 254Z" fill="#a96f42" {...ink} />
    </svg>
  );
}
