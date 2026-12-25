"use client";

/**
 * The cow. She has nothing to do with any of this.
 *
 * Drawn in figure units like the cast (200 is as wide as a person), standing
 * on (0, 0). Everything about her says that she'd rather be chewing: she looks
 * straight at us, whatever happens, and she never hurries.
 */

import { INK } from "@/components/cast/ink";

const ink = { stroke: INK, strokeWidth: 5, strokeLinejoin: "round", strokeLinecap: "round" } as const;
const HIDE = "#fffaf0";
const SPOT = "#43326b";
const PINK = "#ffb0bd";
const HORN = "#f3dfae";

/** Her face, around its own middle. Reaches from -88 to 88 and from -76 to 60. */
export function CowHead({ still }: { still?: boolean }) {
  return (
    <g>
      <g fill={HIDE} {...ink}>
        <path d="M-34 -30C-52 -46 -80 -42 -88 -28C-80 -10 -54 -6 -36 -12z" fill={SPOT} />
        <path d="M34 -30C52 -46 80 -42 88 -28C80 -10 54 -6 36 -12z" />
      </g>
      <path d="M50 -28q16 -5 26 0q-10 9 -24 8z" fill={PINK} />
      <path d="M-50 -28q-16 -5 -26 0q10 9 24 8z" fill={PINK} opacity="0.75" />
      <path d="M-20 -46C-32 -50 -38 -62 -34 -76C-24 -72 -12 -64 -8 -50zM20 -46C32 -50 38 -62 34 -76C24 -72 12 -64 8 -50z" fill={HORN} {...ink} />
      <path d="M-38 -26C-40 -60 40 -60 38 -26C38 -6 34 6 36 24C38 42 -38 42 -36 24C-34 6 -38 -6 -38 -26z" fill={HIDE} />
      <path d="M-38 -26C-40 -46 -20 -52 -4 -51C4 -36 -2 -14 -12 -2C-20 6 -30 6 -36 4C-36 -6 -38 -14 -38 -26z" fill={SPOT} />
      <path d="M-38 -26C-40 -60 40 -60 38 -26C38 -6 34 6 36 24C38 42 -38 42 -36 24C-34 6 -38 -6 -38 -26z" fill="none" {...ink} />
      {/* Jaw and breakfast */}
      <g className={still ? undefined : "cow-chew"}>
        <path d="M-27 34C-27 66 27 66 27 34z" fill="#f08ea1" {...ink} />
        <path d="M18 47C34 50 46 44 58 34" fill="none" stroke={INK} strokeWidth="9" strokeLinecap="round" />
        <path d="M18 47C34 50 46 44 58 34" fill="none" stroke="#7ccf6a" strokeWidth="4" strokeLinecap="round" />
        <circle cx="61" cy="31" r="9" fill="#fff" {...ink} strokeWidth={4} />
        <circle cx="61" cy="31" r="3" fill="#ffcc3d" />
      </g>
      <path d="M-43 26C-43 4 43 4 43 26C43 50 -43 50 -43 26z" fill={PINK} {...ink} />
      <path d="M-20 18q5 -5 9 1M20 18q-5 -5 -9 1" fill="none" {...ink} strokeWidth={6} />
      {/* Half shut, and looking at you. */}
      {([-1, 1] as const).map((side) => (
        <g key={side} transform={`translate(${side * 18} -17)`}>
          <ellipse rx="12" ry="13.5" fill="#fff" {...ink} strokeWidth={4.5} />
          <circle cy="3.5" r="6.4" fill={INK} />
          <circle cx="-2.2" cy="1.4" r="2" fill="#fff" />
          <path d="M-14 0a14 15 0 0 1 28 0z" fill={side < 0 ? "#8a76b8" : "#e6dcf2"} {...ink} strokeWidth={4.5} />
          <path d={`M${side * 13} -1l${side * 7} -4`} {...ink} strokeWidth={4} />
        </g>
      ))}
      <path d="M-15 -52C-14 -64 -4 -60 -2 -66C2 -58 12 -62 13 -51C10 -40 4 -46 0 -38C-4 -46 -12 -42 -15 -52z" fill={SPOT} {...ink} strokeWidth={4.5} />
    </g>
  );
}

/** All of her: about 250 across and 214 to the tip of her horns. She faces the way she is going, and looks at us. */
export function CowArt({ still }: { still?: boolean }) {
  return (
    <g>
      <g className={still ? undefined : "cow-tail"} style={{ transformOrigin: "-104px -122px" }}>
        <path d="M-104 -122Q-132 -118 -128 -72" fill="none" stroke={INK} strokeWidth="14" strokeLinecap="round" />
        <path d="M-104 -122Q-132 -118 -128 -72" fill="none" stroke={HIDE} strokeWidth="6" strokeLinecap="round" />
        <path d="M-128 -76C-142 -62 -138 -46 -126 -40C-116 -48 -116 -64 -128 -76z" fill={SPOT} {...ink} />
      </g>
      {/* The far legs */}
      <g fill="#d9cfe6" {...ink}>
        <path d="M-72 -62h22v58h-22zM26 -62h22v58h-22z" />
        <path d="M-72 -16h22v13h-22zM26 -16h22v13h-22z" fill={INK} />
      </g>
      <path d="M-48 -52C-48 -30 -10 -30 -10 -52z" fill={PINK} {...ink} />
      <path d="M-108 -110C-110 -142 -88 -150 -52 -146C-14 -142 14 -152 54 -146C86 -142 96 -118 94 -88C92 -58 78 -48 44 -48H-70C-98 -48 -106 -74 -108 -110z" fill={HIDE} />
      <path d="M-108 -110C-110 -142 -88 -150 -58 -146.5C-52 -124 -66 -100 -84 -92C-94 -88 -102 -88 -105.5 -88zM-22 -144.5C0 -146.5 18 -149 38 -147.5C46 -128 34 -100 10 -98C-16 -96 -30 -120 -22 -144.5zM-46 -48C-50 -64 -34 -78 -14 -74C2 -70 8 -58 4 -48z" fill={SPOT} />
      <path d="M-108 -110C-110 -142 -88 -150 -52 -146C-14 -142 14 -152 54 -146C86 -142 96 -118 94 -88C92 -58 78 -48 44 -48H-70C-98 -48 -106 -74 -108 -110z" fill="none" {...ink} />
      {/* The near legs */}
      <g fill={HIDE} {...ink}>
        <path d="M-104 -72v70h26v-54M56 -56v54h26v-70" />
        <path d="M-104 -16h26v16h-26zM56 -16h26v16h-26z" fill={INK} />
      </g>
      {/* Her bell, on a ribbon somebody was proud of */}
      <path d="M46 -104Q58 -72 92 -78" fill="none" stroke={INK} strokeWidth="19" />
      <path d="M46 -104Q58 -72 92 -78" fill="none" stroke="#b98cff" strokeWidth="10" />
      <circle cx="75" cy="-42" r="5" fill={INK} />
      <path d="M62 -46C62 -50 65 -52 65 -60C65 -78 87 -78 87 -60C87 -52 90 -50 90 -46z" fill="#ffcc3d" {...ink} />
      <g transform="translate(84 -138)">
        <CowHead still={still} />
      </g>
    </g>
  );
}
