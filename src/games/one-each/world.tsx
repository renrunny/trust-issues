"use client";

/** The stage of a small town hall, ten chairs that were never bought together, and the lamps above them. */

import { memo, type ReactNode } from "react";
import { INK } from "@/components/cast/ink";
import { ems, Portrait } from "@/hub/kit";
import { Paint, Place } from "@/party";

const ink = { stroke: INK, strokeWidth: 5, strokeLinejoin: "round", strokeLinecap: "round" } as const;
const thin = { ...ink, strokeWidth: 3.5 } as const;

/* ------------------------------------------------------------------ */
/* The hall                                                            */
/* ------------------------------------------------------------------ */

/** Where the wall ends and the boards begin. */
const BOARDS = 340;
/** The edge of the stage. The hub's row of players sits on what is below. */
const EDGE = 538;

/** Lamps and signs hang from here, behind the valance. The hub's top line lies on it. */
export const RAIL = -8;

const CURTAIN = { cloth: "#8f3b3f", fold: "#742c34", light: "#a3484a" } as const;

/** One side of the curtain, pulled so far aside that nobody has to stand on it. The right one is its mirror image. */
function Drape() {
  return (
    <g>
      <path d="M-700 -90H108Q92 50 48 150Q20 214 -4 262Q18 390 10 566H-700z" fill={CURTAIN.cloth} {...ink} />
      <g fill={CURTAIN.fold}>
        <path d="M66 -90Q50 60 8 158Q-10 206 -20 258H-36Q-4 160 10 80Q24 0 28 -90z" />
        <path d="M-10 -90Q-22 90 -58 258H-700V-90z" />
      </g>
      <g fill={CURTAIN.fold}>
        <path d="M-8 280Q6 400 0 563H-14Q-8 400 -22 280z" />
        <path d="M-36 280Q-22 400 -28 563H-700V280z" />
      </g>
      <path d="M90 -90Q74 46 36 138" fill="none" stroke={CURTAIN.light} strokeWidth="5" strokeLinecap="round" />
      {/* The rope that holds it. */}
      <path d="M-700 252H-10Q8 250 10 264T-10 278H-700z" fill="#c9803f" {...ink} />
      <path d="M-46 254l10 22M-26 254l10 22M-6 255l7 17" {...thin} opacity="0.5" />
    </g>
  );
}

/** Ten minutes before something, in a small town. Nothing in it moves, so it is painted once. */
export const Hall = memo(function Hall() {
  return (
    <Place sky="#1c3843" ground="#241726">
      <Paint>
        {/* The wall, and dark boards below it. */}
        <rect x="-700" y="-90" width="2620" height="440" fill="#23434f" />
        <g stroke="#1e3a45" strokeWidth="3">
          {Array.from({ length: 13 }, (_, i) => (
            <path key={i} d={`M${i * 101 + 2} -90V262`} />
          ))}
        </g>
        <rect x="-700" y="262" width="2620" height="80" fill="#17303a" />
        <g fill="#1d3944">
          {Array.from({ length: 27 }, (_, i) => (
            <rect key={i} x={-690 + i * 97} y="280" width="78" height="46" rx="3" />
          ))}
        </g>
        <rect x="-700" y="258" width="2620" height="10" fill="#2f5866" />
        <path d="M-700 256H1920" stroke={INK} strokeWidth="4" />
        {/* The floor. */}
        <rect x="-700" y={BOARDS} width="2620" height={EDGE - BOARDS} fill="#b57d42" />
        <path d={`M-700 ${BOARDS}H1920`} stroke={INK} strokeWidth="5" />
        <rect x="-700" y={BOARDS + 3} width="2620" height="13" fill="#8d5e33" />
        <g stroke="#996735" strokeWidth="4">
          {Array.from({ length: 31 }, (_, i) => {
            const x = -300 + i * 60.6;
            return <path key={i} d={`M${x} ${BOARDS + 16}L${608 + (x - 608) * 1.42} ${EDGE}`} />;
          })}
        </g>
        <g stroke="#996735" strokeWidth="4" strokeLinecap="round">
          <path d="M250 414h64M700 382h52M948 470h70M420 506h74M96 392h48M1090 402h54" />
        </g>
        {/* The edge of the stage, and the dark below it. */}
        <rect x="-700" y={EDGE} width="2620" height="13" fill="#d39a58" />
        <rect x="-700" y={EDGE + 13} width="2620" height="420" fill="#241726" />
        <path d={`M-700 ${EDGE}H1920M-700 ${EDGE + 13}H1920`} stroke={INK} strokeWidth="4" />
        <Drape />
        <g transform="translate(1216 0) scale(-1 1)">
          <Drape />
        </g>
        {/* The valance, with a fringe that has seen better years. */}
        <path d={`M-700 -200H1920V-14${Array.from({ length: 20 }, () => "q-65.5 26 -131 0").join("")}z`} fill={CURTAIN.fold} {...ink} />
        <path d={`M1920 -26${Array.from({ length: 20 }, () => "q-65.5 26 -131 0").join("")}`} fill="none" stroke="#c9803f" strokeWidth="5" />
      </Paint>
    </Place>
  );
});

/** Between two sets the curtain closes and opens again. Whatever changes, changes behind it. */
export function Curtain() {
  const folds = [0, 1, 2, 3, 4, 5, 6, 7, 8];
  return (
    <>
      {(["left", "right"] as const).map((side) => (
        <div key={side} className="one-curtain" data-side={side} aria-hidden>
          <svg viewBox="0 0 900 960" preserveAspectRatio="none">
            <rect width="900" height="960" fill={CURTAIN.cloth} />
            {folds.map((i) => (
              <path key={i} d={`M${34 + i * 100} -5Q${20 + i * 100} 480 ${40 + i * 100} 965H${74 + i * 100}Q${58 + i * 100} 480 ${70 + i * 100} -5z`} fill={CURTAIN.fold} />
            ))}
            <path d="M888 -5V965" stroke={INK} strokeWidth="9" />
          </svg>
        </div>
      ))}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Lamps                                                               */
/* ------------------------------------------------------------------ */

export type Light =
  | "off"
  /** Somebody has sat down there, or nobody has needed it yet. */
  | "low"
  /** Look here. */
  | "lit"
  | "gold"
  | "coral"
  | "mint";

/** What a lamp throws on the wall and the floor. It lies behind the chair, and changes by fading. `drop` is from its rim to the floor. */
export function Beam({ light, drop, k }: { light: Light; drop: number; k: number }) {
  const w = 86 * k;
  return (
    <svg viewBox="0 0 16 16" className="one-prop one-beam" data-light={light} aria-hidden>
      <path d={`M${-26 * k} 0H${26 * k}L${w} ${drop}H${-w}z`} className="one-cone" />
      <ellipse cy={drop} rx={w * 1.06} ry={20 * k} className="one-pool" />
    </svg>
  );
}

/** A tin shade on a cord, which hangs from 0. Its rim is at `drop`. */
export function Lamp({ light, k, drop }: { light: Light; k: number; drop: number }) {
  return (
    <svg viewBox="0 0 16 16" className="one-prop" data-light={light} aria-hidden>
      <path d={`M0 0V${drop - 36 * k}`} stroke={INK} strokeWidth="4" />
      <g transform={`translate(0 ${drop}) scale(${k})`}>
        <ellipse rx="22" ry="8" cy="3" className="one-bulb" stroke={INK} strokeWidth="4" />
        <path d="M-9 -40H9V-30Q34 -22 38 2H-38Q-34 -22 -9 -30z" fill="#6f8c96" {...ink} strokeWidth="4.5" />
        <path d="M8 -27Q27 -20 31 -2H18Q16 -16 8 -27z" fill="#54707b" />
      </g>
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Signs                                                               */
/* ------------------------------------------------------------------ */

/** Type on a sign never gets smaller than this, in rem. Only the longest names in a crowd come close. */
const SMALLEST = 1.12;

/** The size at which a label fits a sign `room` scene units wide, on one line or on two. */
function fitSign(label: string, room: number, most: number, lines: 1 | 2 = 2): { size: number; lines: 1 | 2 } {
  // Without its padding and its edges.
  const wide = room / 16 - 1.6;
  const one = Math.min(most, wide / (ems(label) * 1.02));
  const words = label.split(" ");
  if (lines === 1 || one >= most * 0.86 || words.length < 2) return { size: Math.max(SMALLEST, one), lines: 1 };
  const half = Math.min(...words.slice(1).map((_, i) => Math.max(ems(words.slice(0, i + 1).join(" ")), ems(words.slice(i + 1).join(" ")))));
  const two = Math.min(most * 0.88, wide / (half * 1.02));
  return two > one ? { size: Math.max(SMALLEST, two), lines: 2 } : { size: one, lines: 1 };
}

/** Cardboard with a name on it. `face` is for sets about the people here. It goes when the name would get too small beside it. */
export function Card({ label, room, most = 1.9, lines: allowed, gold, corner, face, strings }: { label: string; room: number; most?: number; /** At most. */ lines?: 1 | 2; gold?: boolean; /** Small, in the corner: what it pays. */ corner?: ReactNode; face?: number; /** Hangs from something this far above, in scene units. */ strings?: number }) {
  const beside = fitSign(label, room - 40, most, allowed);
  const faced = face !== undefined && beside.size >= 1.4;
  const { size, lines } = faced ? beside : fitSign(label, room, most, allowed);
  return (
    <div className="one-card" data-gold={gold ? "" : undefined} data-lines={lines} style={{ fontSize: `${size}rem`, maxWidth: `${room / 16}rem` }}>
      {strings ? (
        <svg viewBox="0 0 100 10" preserveAspectRatio="none" className="one-strings" style={{ height: `${strings / 16}rem` }} aria-hidden>
          <path d="M8 10L36 0M92 10L64 0" stroke={INK} strokeWidth="3" vectorEffect="non-scaling-stroke" />
        </svg>
      ) : null}
      {faced && (
        <span className="one-face">
          <Portrait index={face} mood="happy" />
        </span>
      )}
      <span>{label}</span>
      {corner && <b className="one-corner">{corner}</b>}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* The count                                                           */
/* ------------------------------------------------------------------ */

/** Drum, drum, drum, and an open mouth, which wakes up on the third. `n` is how many have been. Readable without any sound. */
export function Marks({ n }: { n: number }) {
  return (
    <svg viewBox="-300 -70 600 140" className="one-marks" aria-hidden>
      {[0, 1, 2].map((i) => (
        <g key={i} transform={`translate(${-210 + i * 140} 0)`}>
          {n > i ? <circle r="50" fill="#ffe2a0" stroke={INK} strokeWidth="7" className={n === i + 1 ? "one-hit" : undefined} /> : <circle r="46" fill="#16222e" stroke="#ffe2a0" strokeWidth="5" strokeOpacity="0.55" />}
        </g>
      ))}
      <g transform={`translate(216 0) scale(${n > 2 ? 0.5 : 0.42})`} opacity={n > 2 ? 1 : 0.45}>
        <g key={n > 2 ? "now" : "soon"} className={n > 2 ? "one-hit" : undefined}>
          <Mouth />
        </g>
      </g>
    </svg>
  );
}

/** What everybody in the room should have at this moment. 250 units wide and high, around its middle. */
export function Mouth() {
  const lips = "M-96 -96Q0 -128 96 -96Q128 -10 92 74Q62 128 0 128T-92 74Q-128 -10 -96 -96z";
  return (
    <g>
      <path d={lips} fill="#7a1030" stroke="#ffe2a0" strokeWidth="9" strokeLinejoin="round" />
      <path d="M-68 92Q-60 26 -26 34Q0 44 26 34Q60 26 68 92Q40 121 0 121T-68 92z" fill="#ff7b92" />
      <path d="M-91 -91Q0 -120 91 -91Q96 -76 98 -58Q0 -84 -98 -58Q-96 -76 -91 -91z" fill="#fff8ec" />
      <path d="M0 -70V-34" stroke="#c23a5c" strokeWidth="15" strokeLinecap="round" />
    </g>
  );
}

/* ------------------------------------------------------------------ */
/* What moves into empty chairs                                        */
/* ------------------------------------------------------------------ */

/** Sits on the seat, feet at 0. */
function Pigeon() {
  return (
    <g>
      <path d="M-8 -6V0M6 -6V0" {...thin} stroke="#ff9d3c" strokeWidth="5" />
      <path d="M-34 -8L-58 -18L-34 -28Q-26 -46 0 -44L6 -62Q10 -78 26 -76T40 -56Q38 -44 36 -30Q32 -4 0 -4Q-22 -4 -34 -8z" fill="#8f9bb8" {...ink} strokeWidth="4.5" />
      <path d="M8 -50Q24 -42 38 -50L36 -38Q22 -32 6 -40z" fill="#5fb59a" />
      <path d="M-30 -20Q-14 -36 8 -28Q0 -10 -18 -12z" fill="#6f7a99" {...thin} />
      <path d="M40 -64l14 6l-15 5z" fill="#ff9d3c" {...thin} />
      <circle cx="29" cy="-64" r="6.5" fill="#fff" {...thin} strokeWidth="3" />
      <circle cx="31" cy="-64" r="2.8" fill={INK} />
    </g>
  );
}

function Plant() {
  return (
    <g>
      <g fill="#5fa35a" {...ink} strokeWidth="4.5">
        <path d="M0 -36Q-44 -52 -46 -92Q-10 -84 0 -36z" />
        <path d="M0 -36Q44 -56 42 -98Q8 -84 0 -36z" />
        <path d="M0 -34Q-18 -80 2 -112Q22 -78 0 -34z" />
      </g>
      <path d="M-24 -38H24L18 0H-18z" fill="#c8643c" {...ink} strokeWidth="4.5" />
      <path d="M-28 -42H28V-30H-28z" fill="#dd7a50" {...ink} strokeWidth="4.5" />
    </g>
  );
}

/** From the middle of the game on, an empty chair is not quite empty. The third time the pigeon has settled in. */
export function Lodger({ which }: { which: number }) {
  if (which === 1) return <Plant />;
  if (which === 0) return <Pigeon />;
  return (
    <>
      <g transform="translate(-4 -14)">
        <Pigeon />
      </g>
      <path d="M-50 -24Q-46 2 0 2T50 -24Q30 -14 0 -14T-50 -24z" fill="#d9a45c" {...ink} strokeWidth="4.5" />
      <path d="M-52 -20l-10 -7M-34 -8l24 5M4 -3l28 -7M50 -20l11 -8M16 -12l12 7" {...thin} />
      <path d="M24 -18a10 12 0 0 1 20 -3z" fill="#fff8ec" {...thin} />
    </>
  );
}

/** On the chair that stayed empty last time, from the corner of its seat. */
export function Cobweb({ seat }: { seat: number }) {
  return (
    <g transform={`translate(8 ${82 - seat})`} fill="none" stroke="#eef3f4" strokeWidth="3" strokeLinecap="round" opacity="0.85">
      <path d="M-46 -78L-8 -34M-46 -78L-46 -22M-46 -78L8 -78" />
      <path d="M-46 -58Q-34 -58 -32 -62T-26 -78M-46 -40Q-26 -42 -20 -48T-8 -78M-46 -24Q-14 -30 -8 -36T8 -76" />
    </g>
  );
}

/** Something drawn around its own (0, 0), placed on the scene by its parent. */
export function Prop({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 16 16" className="one-prop" aria-hidden>
      {children}
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Chairs                                                              */
/* ------------------------------------------------------------------ */

interface Seating {
  /** Height of the seat above the floor. */
  seat: number;
  art: ReactNode;
}

/**
 * Drawn around the middle of their feet, y up is negative, for somebody 165
 * scene units wide. Chair number i is the same one all night.
 */
export const CHAIRS: readonly Seating[] = [
  {
    // Kitchen chair
    seat: 82,
    art: (
      <>
        <path d="M-46 -80L-52 0M46 -80L52 0" {...ink} strokeWidth="15" />
        <path d="M-46 -80L-52 -1M46 -80L52 -1" stroke="#f1e3c6" strokeWidth="6" strokeLinecap="round" />
        <path d="M-44 -36H44" {...ink} strokeWidth="13" />
        <path d="M-44 -36H44" stroke="#dcc79f" strokeWidth="5" />
        {[-48, -24, 0, 24, 48].map((x) => (
          <g key={x}>
            <path d={`M${x * 0.92} -84L${x} -178`} {...ink} strokeWidth="13" />
            <path d={`M${x * 0.92} -84L${x} -178`} stroke="#f1e3c6" strokeWidth="5" />
          </g>
        ))}
        <path d="M-60 -194Q0 -212 60 -194L57 -168Q0 -184 -57 -168z" fill="#f1e3c6" {...ink} />
        <path d="M-55 -92H55Q64 -92 64 -83T55 -74H-55Q-64 -74 -64 -83T-55 -92z" fill="#f1e3c6" {...ink} />
      </>
    ),
  },
  {
    // Wing chair
    seat: 78,
    art: (
      <>
        <path d="M-52 0L-46 -18M52 0L46 -18" {...ink} strokeWidth="14" />
        <path d="M-58 -30V-150Q-62 -204 -30 -206H30Q62 -204 58 -150V-30z" fill="#7d5a8c" {...ink} />
        <path d="M-58 -112Q-78 -128 -70 -160Q-64 -186 -52 -176M58 -112Q78 -128 70 -160Q64 -186 52 -176" fill="#6b4a7a" {...ink} />
        <path d="M-24 -176h.1M24 -176h.1M0 -154h.1M-28 -132h.1M28 -132h.1" stroke="#4e3459" strokeWidth="9" strokeLinecap="round" />
        <path d="M-52 -92H52V-60H-52z" fill="#8f6b9e" {...ink} />
        <path d="M-50 -62H50V-14H-50z" fill="#6b4a7a" {...ink} />
        <path d="M-46 -12V-86Q-46 -108 -64 -108T-82 -86V-12zM46 -12V-86Q46 -108 64 -108T82 -86V-12z" fill="#7d5a8c" {...ink} />
      </>
    ),
  },
  {
    // Upturned bucket
    seat: 74,
    art: (
      <>
        <path d="M-38 -74H38L54 0H-54z" fill="#9fb3ba" {...ink} />
        <path d="M14 -70H34L48 -4H22z" fill="#7d939c" />
        <path d="M-49 -24H49" {...thin} opacity="0.5" />
        <path d="M-56 -6H56V4H-56z" fill="#b9c9ce" {...ink} />
        <ellipse cy="-74" rx="38" ry="7" fill="#c6d4d8" {...ink} />
        {/* The handle has swung down in front. */}
        <path d="M-54 -14Q0 26 54 -14" fill="none" {...ink} strokeWidth="4" />
        <path d="M-15 5H15" {...ink} strokeWidth="13" />
        <path d="M-15 5H15" stroke="#d9a45c" strokeWidth="5" strokeLinecap="round" />
        <circle cx="-54" cy="-14" r="4" fill={INK} />
        <circle cx="54" cy="-14" r="4" fill={INK} />
      </>
    ),
  },
  {
    // Lawn chair
    seat: 76,
    art: (
      <>
        <path d="M-60 -92L52 0M60 -92L-52 0" {...ink} strokeWidth="13" />
        <path d="M-60 -92L52 0M60 -92L-52 0" stroke="#e8eef0" strokeWidth="5" />
        <path d="M-46 -186H46V-76H-46z" fill="#f6f0df" {...ink} />
        {[-34, -8, 18].map((x) => (
          <path key={x} d={`M${x} -184h15V-78h-15z`} fill="#4fae9d" />
        ))}
        <path d="M-46 -164H46M-46 -138H46M-46 -112H46" stroke="#f6f0df" strokeWidth="9" opacity="0.75" />
        <path d="M-52 -194H52V-74H-52z" fill="none" {...ink} strokeWidth="13" />
        <path d="M-52 -194H52V-74H-52z" fill="none" stroke="#e8eef0" strokeWidth="5" />
        <path d="M-54 -84H54V-68H-54z" fill="#4fae9d" {...ink} />
        <path d="M-80 -118H-50M50 -118H80" {...ink} strokeWidth="18" />
        <path d="M-80 -118H-50M50 -118H80" stroke="#f6f0df" strokeWidth="8" strokeLinecap="round" />
      </>
    ),
  },
  {
    // Beanbag
    seat: 58,
    art: (
      <>
        <path d="M-78 -8Q-96 -52 -58 -88Q-40 -128 0 -128T58 -88Q96 -52 78 -8Q60 4 0 4T-78 -8z" fill="#d9713c" {...ink} />
        <path d="M40 -112Q92 -66 72 -8Q56 2 24 3Q70 -44 40 -112z" fill="#b4532a" />
        <path d="M0 -126Q-30 -84 -34 -44M0 -126Q22 -90 26 -62" fill="none" {...thin} opacity="0.55" />
        <path d="M-50 -62Q0 -40 50 -62" fill="none" {...thin} opacity="0.55" />
      </>
    ),
  },
  {
    // Piano stool
    seat: 80,
    art: (
      <>
        <path d="M0 -60V-22M0 -26L-44 0M0 -26L44 0M0 -26V2" {...ink} strokeWidth="16" />
        <path d="M0 -60V-22M0 -26L-44 -1M0 -26L44 -1M0 -26V1" stroke="#5a3b46" strokeWidth="7" strokeLinecap="round" />
        <path d="M-8 -56h16M-8 -46h16" stroke="#c9a06a" strokeWidth="5" />
        <path d="M-50 -76H50V-60Q0 -52 -50 -60z" fill="#5a3b46" {...ink} />
        <path d="M-54 -74Q-56 -92 0 -92T54 -74Q0 -66 -54 -74z" fill="#c2474f" {...ink} />
      </>
    ),
  },
  {
    // Folding chair
    seat: 80,
    art: (
      <>
        <path d="M-46 -186L-50 0M46 -186L50 0M-34 -78L-58 0M34 -78L58 0" {...ink} strokeWidth="13" />
        <path d="M-46 -186L-50 0M46 -186L50 0M-34 -78L-58 0M34 -78L58 0" stroke="#aab8c0" strokeWidth="5" strokeLinecap="round" />
        <path d="M-48 -190H48L46 -140H-46z" fill="#8a9aa6" {...ink} />
        <path d="M-32 -166H32" {...thin} opacity="0.5" />
        <path d="M-52 -90H52L58 -72H-58z" fill="#8a9aa6" {...ink} />
      </>
    ),
  },
  {
    // School chair
    seat: 80,
    art: (
      <>
        <path d="M-36 -76L-50 0M36 -76L50 0M-40 -150V-80M40 -150V-80" {...ink} strokeWidth="13" />
        <path d="M-36 -76L-50 0M36 -76L50 0M-40 -150V-80M40 -150V-80" stroke="#dfe6ea" strokeWidth="5" strokeLinecap="round" />
        <path d="M-52 -176Q0 -194 52 -176L48 -122Q0 -132 -48 -122z" fill="#4f86c6" {...ink} />
        <path d="M-14 -168H14" {...thin} opacity="0.5" />
        <path d="M-56 -90Q0 -100 56 -90L52 -70Q0 -78 -52 -70z" fill="#4f86c6" {...ink} />
      </>
    ),
  },
  {
    // Step stool
    seat: 82,
    art: (
      <>
        <path d="M-40 -78L-54 0M40 -78L54 0" {...ink} strokeWidth="17" />
        <path d="M-40 -78L-54 -1M40 -78L54 -1" stroke="#d9a45c" strokeWidth="8" strokeLinecap="round" />
        <path d="M-60 -44H60V-28H-60z" fill="#d9a45c" {...ink} />
        <path d="M-54 -92H54V-74H-54z" fill="#e6b672" {...ink} />
        <path d="M-30 -83H6M-34 -36H-4" {...thin} opacity="0.4" />
      </>
    ),
  },
  {
    // Throne
    seat: 84,
    art: (
      <>
        <path d="M-60 -70V-168L-76 -204L-44 -190L-24 -222L0 -196L24 -222L44 -190L76 -204L60 -168V-70z" fill="#e7b93c" {...ink} />
        <path d="M-40 -78V-160Q0 -184 40 -160V-78z" fill="#8b2f4a" {...ink} />
        <path d="M-60 -94H60V-72H-60z" fill="#a83c5a" {...ink} />
        <path d="M-62 -74H62V0H42Q40 -44 0 -44T-42 0H-62z" fill="#e7b93c" {...ink} />
        <path d="M-84 -122H-52V-70H-84zM52 -122H84V-70H52z" fill="#e7b93c" {...ink} />
        <path d="M-72 -70V-4M72 -70V-4" {...ink} strokeWidth="15" />
        <path d="M-72 -70V-5M72 -70V-5" stroke="#c8952a" strokeWidth="6" strokeLinecap="round" />
        {/* It is cardboard. The star has been glued back on. */}
        <path d="M0 -218l5 10 11 1 -8 8 2 11 -10 -5 -10 5 2 -11 -8 -8 11 -1z" fill="#f7efd8" {...thin} transform="rotate(14 0 -204)" />
      </>
    ),
  },
];
